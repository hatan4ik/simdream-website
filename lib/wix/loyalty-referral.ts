import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  WELCOME_JUMPSEAT_MIN_ORDER_ILS,
  WINGMAN_ANNUAL_CAP,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  WINGMAN_REFERRER_GIFTCARD_ILS,
  WINGMAN_SETTLEMENT_DELAY_HOURS,
} from '@/lib/loyalty/loyalty-rules';
import { queryWixExtendedBookings } from './bookings-reader';
import { packageIdForWixService } from './catalog';
import { issueWingmanReferrerGiftCard, queryWixGiftCardsSince, WixGiftCardIssueError } from './gift-card-issuer';
import { getWixLoyaltyAccountByContactId, resolveMemberCrewClubSnapshot, type WixLoyaltyTransaction } from './loyalty';
import { getWixLoyaltyReferralSecret } from './loyalty-config';
import { sendWingmanGiftCardEmail } from './loyalty-referral-email';
import { issueWingmanReferralCode, verifyWingmanReferralCode } from './loyalty-referral-token';
import {
  callManagedWixReferralApi,
  fetchWixReferralContact,
  phoneDigitVariants,
  searchPaidWixOrders,
  type ParsedWixContact,
  type WixReferralOrder,
} from './loyalty-referral-wix';

const WIX_COUPONS_CREATE_URL = 'https://www.wixapis.com/stores/v2/coupons';
const COUPON_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const COUPON_RANDOM_LENGTH = 8;
const WINGMAN_COUPON_NAME_RE = /Wingman ref:([A-Za-z0-9_-]+)/i;
const WINGMAN_GC_ORDER_TAG_RE = /\[wingman-gc:([^\]\s]+)\]/i;
const WINGMAN_GC_REF_TAG_RE = /\[ref:([^\]\s]+)\]/i;

export type WingmanReferralErrorCode = 'self-referral' | 'existing-customer' | 'invalid-code' | 'annual-cap' | 'upstream';

const DEFAULT_ERROR_MESSAGES: Record<WingmanReferralErrorCode, string> = {
  'invalid-code': 'Invalid or unrecognized Wingman referral code.',
  'self-referral': 'You cannot claim your own Wingman referral code.',
  'existing-customer': 'Wingman referral discounts are for first-time SimDream pilots only.',
  'annual-cap': 'This Wingman referral code has reached its annual reward limit.',
  upstream: 'Wingman referral service is temporarily unavailable.',
};

export class WingmanReferralError extends Error {
  constructor(
    readonly code: WingmanReferralErrorCode,
    readonly status: number,
    message?: string
  ) {
    super(message ?? DEFAULT_ERROR_MESSAGES[code]);
    this.name = 'WingmanReferralError';
  }
}

export interface MemberWingmanReferralStatus {
  unlocked: boolean;
  referralCode: string | null;
  annualRewardedCount: number;
  pendingCount: number;
  annualCap: number;
  friendDiscountIls: number;
  referrerGiftCardIls: number;
  minFlightMinutes: number;
}

export interface ClaimWingmanFriendCouponResult {
  code: string;
  discountIls: number;
  minOrderIls: number;
}

export interface SettledWingmanReferralEntry {
  orderId: string;
  referrerContactId: string;
  giftCardId: string;
  code: string;
  amountIls: number;
}

export interface SettleWingmanReferralsResult {
  inspectedCount: number;
  issuedCount: number;
  skippedCount: number;
  issued: SettledWingmanReferralEntry[];
}

const createCouponResponseSchema = z.object({ id: z.string().optional(), coupon: z.unknown().optional() }).loose();
const upstreamError = (status: number, message: string) => new WingmanReferralError('upstream', status, message);

function generateWingmanCouponCode(): string {
  const bytes = new Uint8Array(COUPON_RANDOM_LENGTH);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (const byte of bytes) suffix += COUPON_ALPHABET[byte & 31];
  return `WINGMAN-${suffix}`;
}

function countAnnualWingmanTransactions(transactions: readonly WixLoyaltyTransaction[], year: number): number {
  let count = 0;
  for (const tx of transactions) {
    if (!tx.description.includes('[wingman-gc:')) continue;
    const ms = Date.parse(tx.createdAt);
    if (Number.isFinite(ms) && new Date(ms).getUTCFullYear() === year) count += 1;
  }
  return count;
}

/** Returns a verified member's Wingman referral unlock status, signed code, and annual cap state. */
export async function getMemberWingmanReferralStatus(input: {
  memberId: string;
  contactId?: string;
  now?: Date;
}): Promise<MemberWingmanReferralStatus> {
  const now = input.now ?? new Date();
  const currentYear = now.getUTCFullYear();
  const snapshot = await resolveMemberCrewClubSnapshot({ id: input.memberId, contactId: input.contactId }, now);
  const unlocked = snapshot.qualifyingFlights24m >= 1 || snapshot.totalEarnedIls > 0;
  const txAnnualCount = countAnnualWingmanTransactions(snapshot.recentTransactions, currentYear);
  const secret = getWixLoyaltyReferralSecret();
  const trimmedContactId = input.contactId?.trim();

  let annualRewardedCount = txAnnualCount;
  let pendingCount = 0;

  if (unlocked && trimmedContactId) {
    const yearStartIso = new Date(Date.UTC(currentYear, 0, 1)).toISOString();
    const [existingCards, orders] = await Promise.all([
      queryWixGiftCardsSince(yearStartIso).catch(() => []),
      searchPaidWixOrders(upstreamError).catch(() => []),
    ]);

    const issuedOrderIds = new Set<string>();
    const targetContactLower = trimmedContactId.toLowerCase();
    let gcAnnualCount = 0;
    for (const card of existingCards) {
      const msg = card.personalizedMessage ?? '';
      const orderMatch = WINGMAN_GC_ORDER_TAG_RE.exec(msg);
      if (orderMatch?.[1]) issuedOrderIds.add(orderMatch[1]);
      const refMatch = WINGMAN_GC_REF_TAG_RE.exec(msg);
      if (refMatch?.[1]?.toLowerCase() === targetContactLower) gcAnnualCount += 1;
    }
    annualRewardedCount = Math.max(txAnnualCount, gcAnnualCount);

    const seenPendingOrderIds = new Set<string>();
    for (const order of orders) {
      const orderId = (order.id ?? order._id ?? '').trim();
      const status = order.status?.trim().toUpperCase();
      const paymentStatus = order.paymentStatus?.trim().toUpperCase();
      const ineligibleStatus =
        status === 'CANCELED' || status === 'CANCELLED' || status === 'REFUNDED' || paymentStatus !== 'PAID';
      if (
        !orderId ||
        ineligibleStatus ||
        seenPendingOrderIds.has(orderId) ||
        extractReferrerContactId(order) !== trimmedContactId ||
        order.buyerInfo?.contactId?.trim() === trimmedContactId ||
        !meetsMinFlightDuration(order) ||
        issuedOrderIds.has(orderId) ||
        snapshot.recentTransactions.some((tx) => tx.description.includes(`[wingman-gc:${orderId}]`))
      ) {
        continue;
      }
      seenPendingOrderIds.add(orderId);
      pendingCount += 1;
    }
  }

  const referralCode =
    unlocked && trimmedContactId && secret
      ? await issueWingmanReferralCode({ contactId: trimmedContactId, memberId: input.memberId, secret })
      : null;
  return {
    unlocked,
    referralCode,
    annualRewardedCount,
    pendingCount,
    annualCap: WINGMAN_ANNUAL_CAP,
    friendDiscountIls: WINGMAN_FRIEND_PROMO_ILS,
    referrerGiftCardIls: WINGMAN_REFERRER_GIFTCARD_ILS,
    minFlightMinutes: WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  };
}

/** Verifies a Wingman referral code, blocks self-referrals & existing pilots, and mints a ₪50 Bookings coupon. */
export async function claimWingmanFriendCoupon(input: {
  referralCode: string;
  friendEmail: string;
  friendPhone: string;
  secret: string;
}): Promise<ClaimWingmanFriendCouponResult> {
  const verified = await verifyWingmanReferralCode(input.referralCode, input.secret);
  if (!verified) throw new WingmanReferralError('invalid-code', 400);

  const referrerContact = await fetchWixReferralContact(verified.contactId, upstreamError);
  if (!referrerContact) throw new WingmanReferralError('invalid-code', 400);

  const normalizedFriendEmail = normalizeMemberEmail(input.friendEmail);
  const friendPhones = phoneDigitVariants(input.friendPhone);
  if (
    referrerContact.emails.includes(normalizedFriendEmail) ||
    friendPhones.some((variant) => referrerContact.phones.includes(variant))
  ) {
    throw new WingmanReferralError('self-referral', 409);
  }

  let priorBookings: unknown[];
  try {
    const result = await queryWixExtendedBookings(
      { $and: [{ 'booking.contactDetails.email': { $eq: normalizedFriendEmail } }, { 'booking.status': { $eq: 'CONFIRMED' } }] },
      10,
      1
    );
    priorBookings = result.extendedBookings;
  } catch {
    throw new WingmanReferralError('upstream', 503, 'Could not verify pilot flight history.');
  }
  if (priorBookings.length > 0) throw new WingmanReferralError('existing-customer', 409);

  const code = generateWingmanCouponCode();
  const response = await callManagedWixReferralApi(
    WIX_COUPONS_CREATE_URL,
    'POST',
    {
      specification: {
        name: `Wingman ref:${verified.contactId}`,
        code,
        moneyOffAmount: WINGMAN_FRIEND_PROMO_ILS,
        minimumSubtotal: WELCOME_JUMPSEAT_MIN_ORDER_ILS,
        usageLimit: 1,
        limitPerCustomer: 1,
        limitedToOneItem: false,
        active: true,
        scope: { namespace: 'bookings' },
      },
    },
    false,
    upstreamError
  );
  if (!response.ok) throw new WingmanReferralError('upstream', response.status, `Wix coupon creation returned HTTP ${response.status}.`);
  try {
    createCouponResponseSchema.parse(await response.json());
  } catch {
    throw new WingmanReferralError('upstream', 502, 'Wix coupon creation returned a malformed payload.');
  }
  return { code, discountIls: WINGMAN_FRIEND_PROMO_ILS, minOrderIls: WELCOME_JUMPSEAT_MIN_ORDER_ILS };
}

function extractReferrerContactId(order: WixReferralOrder): string | null {
  const candidates = [order.coupon?.name, ...order.appliedDiscounts.flatMap((d) => [d.coupon?.name, d.name])];
  for (const name of candidates) {
    const match = name ? WINGMAN_COUPON_NAME_RE.exec(name) : null;
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

function resolveCompletionMs(order: WixReferralOrder): number {
  let latestSlotEnd = NaN;
  for (const item of order.lineItems) {
    const raw =
      item.catalogReference?.options?.slot?.endDate ??
      item.catalogReference?.options?.bookingEndDate ??
      item.catalogReference?.options?.endDate ??
      item.slot?.endDate ??
      item.bookingEndDate ??
      item.endDate;
    const ms = raw ? Date.parse(raw) : NaN;
    if (Number.isFinite(ms) && (!Number.isFinite(latestSlotEnd) || ms > latestSlotEnd)) latestSlotEnd = ms;
  }
  return Number.isFinite(latestSlotEnd)
    ? latestSlotEnd
    : Date.parse(order.purchasedDate ?? order.createdDate ?? order._createdDate ?? '');
}

function meetsMinFlightDuration(order: WixReferralOrder): boolean {
  const durations: number[] = [];
  for (const item of order.lineItems) {
    const serviceId = item.catalogReference?.catalogItemId?.trim() || item.serviceId?.trim();
    const pkgId = serviceId ? packageIdForWixService(serviceId) : null;
    const pkg = pkgId ? SIMULATOR_PACKAGES.find((p) => p.id === pkgId) : undefined;
    if (pkg) durations.push(pkg.durationMinutes);
  }
  return durations.length === 0 || durations.some((mins) => mins >= WINGMAN_REFERRAL_MIN_DURATION_MINUTES);
}

/** Settles eligible paid Wingman referral orders >= 24h after completion by minting a ₪100 Wix Gift Card. */
export async function settleEligibleWingmanReferrals(options?: { now?: Date }): Promise<SettleWingmanReferralsResult> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const delayMs = WINGMAN_SETTLEMENT_DELAY_HOURS * 60 * 60 * 1000;
  const currentYear = now.getUTCFullYear();
  const yearStartIso = new Date(Date.UTC(currentYear, 0, 1)).toISOString();

  const [existingCards, orders] = await Promise.all([
    queryWixGiftCardsSince(yearStartIso),
    searchPaidWixOrders(upstreamError),
  ]);

  const issuedOrderIds = new Set<string>();
  const annualGcCount = new Map<string, number>();
  for (const card of existingCards) {
    const msg = card.personalizedMessage ?? '';
    const orderMatch = WINGMAN_GC_ORDER_TAG_RE.exec(msg);
    if (orderMatch?.[1]) issuedOrderIds.add(orderMatch[1]);
    const refMatch = WINGMAN_GC_REF_TAG_RE.exec(msg);
    if (refMatch?.[1]) annualGcCount.set(refMatch[1], (annualGcCount.get(refMatch[1]) ?? 0) + 1);
  }

  const loyaltyCache = new Map<string, Awaited<ReturnType<typeof getWixLoyaltyAccountByContactId>>>();
  const contactCache = new Map<string, ParsedWixContact | null>();
  const issued: SettledWingmanReferralEntry[] = [];
  let inspectedCount = 0;
  let skippedCount = 0;

  for (const order of orders) {
    inspectedCount += 1;
    const orderId = (order.id ?? order._id ?? '').trim();
    const status = order.status?.trim().toUpperCase();
    const paymentStatus = order.paymentStatus?.trim().toUpperCase();
    const referrerContactId = extractReferrerContactId(order);
    const completionMs = resolveCompletionMs(order);
    const ineligibleStatus =
      status === 'CANCELED' || status === 'CANCELLED' || status === 'REFUNDED' || paymentStatus !== 'PAID';

    if (
      !orderId ||
      !referrerContactId ||
      ineligibleStatus ||
      order.buyerInfo?.contactId?.trim() === referrerContactId ||
      !meetsMinFlightDuration(order) ||
      !Number.isFinite(completionMs) ||
      nowMs - completionMs < delayMs ||
      issuedOrderIds.has(orderId)
    ) {
      skippedCount += 1;
      continue;
    }

    if (!loyaltyCache.has(referrerContactId)) {
      loyaltyCache.set(referrerContactId, await getWixLoyaltyAccountByContactId(referrerContactId));
    }
    const loyaltyAccount = loyaltyCache.get(referrerContactId) ?? null;
    const txAlreadyIssued = loyaltyAccount?.transactions.some((tx) => tx.description.includes(`[wingman-gc:${orderId}]`)) ?? false;
    const txAnnual = loyaltyAccount ? countAnnualWingmanTransactions(loyaltyAccount.transactions, currentYear) : 0;
    const effectiveAnnual = Math.max(annualGcCount.get(referrerContactId) ?? 0, txAnnual);
    if (txAlreadyIssued || effectiveAnnual >= WINGMAN_ANNUAL_CAP) {
      skippedCount += 1;
      continue;
    }

    if (!contactCache.has(referrerContactId)) {
      contactCache.set(referrerContactId, await fetchWixReferralContact(referrerContactId, upstreamError).catch(() => null));
    }
    const referrerContact = contactCache.get(referrerContactId);
    try {
      const minted = await issueWingmanReferrerGiftCard({
        referrerContactId,
        friendOrderId: orderId,
        amountIls: WINGMAN_REFERRER_GIFTCARD_ILS,
        ...(referrerContact?.primaryEmail ? { recipientEmail: referrerContact.primaryEmail } : {}),
        ...(referrerContact?.fullName ? { recipientName: referrerContact.fullName } : {}),
      });
      issuedOrderIds.add(orderId);
      annualGcCount.set(referrerContactId, effectiveAnnual + 1);
      if (referrerContact?.primaryEmail) {
        await sendWingmanGiftCardEmail({
          recipientEmail: referrerContact.primaryEmail,
          ...(referrerContact.fullName ? { recipientName: referrerContact.fullName } : {}),
          code: minted.code,
          amountIls: minted.amountIls,
          friendOrderId: orderId,
        }).catch(() => false);
      }
      issued.push({ orderId, referrerContactId, ...minted });
    } catch (error) {
      if (error instanceof WixGiftCardIssueError) {
        throw new WingmanReferralError('upstream', error.status ?? 503, error.message);
      }
      throw error;
    }
  }

  return { inspectedCount, issuedCount: issued.length, skippedCount, issued };
}
