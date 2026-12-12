import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { queryWixExtendedBookings } from './bookings-reader';
import { findWixReferralContactsByPhone } from './loyalty-referral-contacts';
import {
  buildReferralPhoneQueryCandidates,
  canonicalizeReferralEmail,
  extractReferralBookingLookupId,
  phoneDigitVariants,
  type ParsedWixContact,
  type ResolvedReferralBooking,
  type WixReferralOrder,
} from './loyalty-referral-wix';

const priorBookingSchema = z
  .object({
    booking: z
      .object({
        id: z.string().optional(),
        _id: z.string().optional(),
        status: z.string().optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        createdDate: z.string().optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

function collectOrderBookingEntries(
  order: WixReferralOrder,
  resolvedBookings: ReadonlyMap<string, ResolvedReferralBooking>
): { bookingIds: Set<string>; entries: ResolvedReferralBooking[] } {
  const bookingIds = new Set<string>();
  const entries: ResolvedReferralBooking[] = [];
  for (const item of order.lineItems) {
    const id = extractReferralBookingLookupId(item);
    if (!id) continue;
    bookingIds.add(id);
    const resolved = resolvedBookings.get(id);
    if (resolved) entries.push(resolved);
  }
  return { bookingIds, entries };
}

function collectBuyerIdentities(
  order: WixReferralOrder,
  buyerContact: ParsedWixContact | null | undefined,
  entries: readonly ResolvedReferralBooking[]
): { emails: string[]; canonicalEmails: string[]; phones: string[]; rawPhones: string[]; contactId?: string } {
  const emails = new Set<string>();
  const canonicalEmails = new Set<string>();
  const phones = new Set<string>();
  const rawPhones = new Set<string>();

  const addEmail = (raw?: string) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;
    emails.add(normalizeMemberEmail(trimmed));
    canonicalEmails.add(canonicalizeReferralEmail(trimmed));
  };
  const addPhone = (raw?: string) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;
    rawPhones.add(trimmed);
    for (const v of phoneDigitVariants(trimmed)) phones.add(v);
  };

  addEmail(order.buyerInfo?.email);
  addPhone(order.billingInfo?.contactDetails?.phone);
  for (const e of buyerContact?.emails ?? []) addEmail(e);
  for (const p of buyerContact?.phones ?? []) addPhone(p);
  for (const entry of entries) {
    addEmail(entry.email);
    addPhone(entry.phone);
  }
  const contactId = order.buyerInfo?.contactId?.trim() || entries.find((e) => e.contactId)?.contactId;
  return { emails: [...emails], canonicalEmails: [...canonicalEmails], phones: [...phones], rawPhones: [...rawPhones], ...(contactId ? { contactId } : {}) };
}

/** True when the Wingman order buyer's email or phone matches the referrer's contact details. */
export function buyerMatchesReferrerContact(
  order: WixReferralOrder,
  referrerContact: ParsedWixContact | null | undefined,
  buyerContact: ParsedWixContact | null | undefined,
  resolvedBookings: ReadonlyMap<string, ResolvedReferralBooking>
): boolean {
  if (!referrerContact) return false;
  const { entries } = collectOrderBookingEntries(order, resolvedBookings);
  const buyer = collectBuyerIdentities(order, buyerContact, entries);
  const refCanonicalEmails = new Set(referrerContact.emails.map(canonicalizeReferralEmail));
  if (
    buyer.emails.some((email) => referrerContact.emails.includes(email)) ||
    buyer.canonicalEmails.some((email) => refCanonicalEmails.has(email))
  ) {
    return true;
  }
  return buyer.phones.some((phone) => referrerContact.phones.includes(phone));
}

const eqOrIn = (field: string, vals: string[]) => (vals.length === 1 ? { [field]: { $eq: vals[0] } } : { [field]: { $in: vals } });

/**
 * Checks Wix Bookings Reader for any prior CONFIRMED booking belonging to the Wingman order's
 * buyer before this referral booking, guarding against existing customers or self-referrals
 * who claimed a coupon under a throwaway email and booked under their real account.
 */
export async function hasBuyerPriorConfirmedBooking(input: {
  order: WixReferralOrder;
  buyerContact: ParsedWixContact | null | undefined;
  resolvedBookings: ReadonlyMap<string, ResolvedReferralBooking>;
  completionMs: number;
}): Promise<boolean> {
  const { bookingIds, entries } = collectOrderBookingEntries(input.order, input.resolvedBookings);
  const buyer = collectBuyerIdentities(input.order, input.buyerContact, entries);
  const emailCandidates = [...new Set([...buyer.canonicalEmails, ...buyer.emails])];
  const phoneCandidates = [...new Set(buyer.rawPhones.flatMap(buildReferralPhoneQueryCandidates))];

  const phoneContacts =
    phoneCandidates.length > 0
      ? await findWixReferralContactsByPhone(phoneCandidates)
      : { contactIds: [], hasWingmanReferredLabel: false };
  const contactIds = [...new Set([...(buyer.contactId ? [buyer.contactId] : []), ...phoneContacts.contactIds])];

  const filters: Array<Record<string, unknown>> = [];
  if (contactIds.length > 0) filters.push(eqOrIn('booking.contactDetails.contactId', contactIds));
  if (emailCandidates.length > 0) filters.push(eqOrIn('booking.contactDetails.email', emailCandidates));
  if (filters.length === 0) return false;

  const startTimes = entries
    .map((entry) => (entry.startDate ? Date.parse(entry.startDate) : NaN))
    .filter(Number.isFinite);
  const orderPurchasedMs = Date.parse(input.order.purchasedDate ?? input.order.createdDate ?? input.order._createdDate ?? '');
  const wingmanStartMs =
    startTimes.length > 0
      ? Math.min(...startTimes)
      : Number.isFinite(orderPurchasedMs)
        ? Math.min(orderPurchasedMs, input.completionMs)
        : input.completionMs;

  const responses = await Promise.all(
    filters.map((identityClause) =>
      queryWixExtendedBookings(
        { $and: [identityClause, { 'booking.status': { $eq: 'CONFIRMED' } }] },
        20,
        1,
        { allowTruncated: true }
      )
    )
  );

  for (const res of responses) {
    for (const raw of res.extendedBookings) {
      const parsed = priorBookingSchema.safeParse(raw);
      const b = parsed.success ? parsed.data.booking : undefined;
      if (!b || b.status?.trim().toUpperCase() !== 'CONFIRMED') continue;
      const bid = (b.id ?? b._id ?? '').trim();
      if (bid && bookingIds.has(bid)) continue;
      const bEndMs = b.endDate ? Date.parse(b.endDate) : NaN;
      const bStartMs = b.startDate ? Date.parse(b.startDate) : NaN;
      // If the order had no explicit bookingId, skip a booking whose endDate equals this Wingman order's completion.
      if (bookingIds.size === 0 && Number.isFinite(bEndMs) && bEndMs === input.completionMs) continue;
      const refMs = Number.isFinite(bStartMs) ? bStartMs : Number.isFinite(bEndMs) ? bEndMs : Date.parse(b.createdDate ?? '');
      if (Number.isFinite(refMs) && refMs < wingmanStartMs) return true;
    }
  }
  return false;
}
