import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { WINGMAN_REFERRAL_MIN_DURATION_MINUTES } from '@/lib/loyalty/loyalty-rules';
import { queryWixExtendedBookings } from './bookings-reader';
import { packageIdForWixService } from './catalog';
import { fetchManagedWixApi } from './managed-app-auth';

const WIX_CONTACTS_BASE_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const WIX_ORDERS_SEARCH_URL = 'https://www.wixapis.com/ecom/v1/orders/search';
const WIX_COUPONS_CREATE_URL = 'https://www.wixapis.com/stores/v2/coupons';
const WIX_COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const WINGMAN_COUPON_BATCH_SIZE = 50;
const WINGMAN_COUPON_NAME_RE = /Wingman ref:([A-Za-z0-9_-]+)/i;
const DUPLICATE_COUPON_CODE_RE = /duplicate|already\s*exists|unique|conflict/i;
const createCouponResponseSchema = z.object({ id: z.string().optional(), coupon: z.unknown().optional() }).loose();
const wingmanCouponsQuerySchema = z.object({
  coupons: z.array(z.object({ id: z.string().optional(), _id: z.string().optional(), numberOfUsages: z.number().optional() }).loose()).default([]),
  totalResults: z.number().int().nonnegative().optional(),
}).loose();

export interface ParsedWixContact { emails: string[]; phones: string[]; primaryEmail?: string; fullName?: string; }

const wixContactSchema = z.object({
  primaryInfo: z.object({ email: z.string().optional(), phone: z.string().optional() }).loose().optional(),
  primaryEmail: z.object({ email: z.string().optional() }).loose().optional(),
  info: z.object({
    name: z.object({ first: z.string().optional(), last: z.string().optional() }).loose().optional(),
    emails: z.object({ items: z.array(z.object({ email: z.string().optional() }).loose()).default([]) }).loose().optional(),
    phones: z.object({ items: z.array(z.object({ phone: z.string().optional(), e164Phone: z.string().optional() }).loose()).default([]) }).loose().optional(),
  }).loose().optional(),
}).loose();

const contactResponseSchema = z.object({ contact: wixContactSchema.optional() }).loose();

const referralOrderLineItemSchema = z.object({
  serviceId: z.string().optional(),
  bookingId: z.string().optional(),
  bookingEndDate: z.string().optional(),
  endDate: z.string().optional(),
  slot: z.object({ endDate: z.string().optional() }).optional(),
  catalogReference: z.object({
    catalogItemId: z.string().optional(),
    options: z.object({
      bookingId: z.string().optional(),
      bookingEndDate: z.string().optional(),
      endDate: z.string().optional(),
      slot: z.object({ endDate: z.string().optional() }).optional(),
    }).optional(),
  }).optional(),
});

const wixReferralOrderSchema = z.object({
  id: z.string().optional(), _id: z.string().optional(), status: z.string().optional(), paymentStatus: z.string().optional(),
  purchasedDate: z.string().optional(), createdDate: z.string().optional(), _createdDate: z.string().optional(),
  buyerInfo: z.object({ contactId: z.string().optional(), email: z.string().optional() }).optional(),
  billingInfo: z.object({ contactDetails: z.object({ phone: z.string().optional() }).optional() }).optional(),
  coupon: z.object({ name: z.string().optional(), code: z.string().optional() }).optional(),
  appliedDiscounts: z.array(z.object({ name: z.string().optional(), coupon: z.object({ name: z.string().optional(), code: z.string().optional() }).optional() })).default([]),
  lineItems: z.array(referralOrderLineItemSchema).default([]),
});

export type WixReferralOrder = z.infer<typeof wixReferralOrderSchema>;

const pagingSchema = z.object({ hasNext: z.boolean().optional(), cursors: z.object({ next: z.string().optional() }).loose().optional() }).loose().optional();
const ordersSearchResponseSchema = z.object({ orders: z.array(wixReferralOrderSchema).default([]), metadata: pagingSchema, pagingMetadata: pagingSchema }).loose();

/** Canonicalizes email aliases: strips `+tag` on all domains and removes Gmail dots (`googlemail.com` -> `gmail.com`). */
export function canonicalizeReferralEmail(rawEmail: string): string {
  const normalized = normalizeMemberEmail(rawEmail);
  const atIdx = normalized.lastIndexOf('@');
  if (atIdx <= 0) return normalized;
  let local = normalized.slice(0, atIdx);
  let domain = normalized.slice(atIdx + 1);
  const plusIdx = local.indexOf('+');
  if (plusIdx > 0) local = local.slice(0, plusIdx);
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    domain = 'gmail.com';
    local = local.replaceAll('.', '');
  }
  return `${local}@${domain}`;
}

export function phoneDigitVariants(phone: string): string[] {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return [];
  const variants = new Set<string>([digits]);
  const no00 = digits.startsWith('00972') && digits.length >= 13 ? digits.slice(2) : digits;
  const israelBody =
    no00.startsWith('9720') && no00.length >= 12
      ? no00.slice(4)
      : no00.startsWith('972') && no00.length >= 11
        ? no00.slice(3)
        : null;
  if (israelBody) {
    variants.add(`972${israelBody}`);
    variants.add(`0${israelBody}`);
  } else if (digits.startsWith('0') && (digits.length === 9 || digits.length === 10)) {
    variants.add(`972${digits.slice(1)}`);
  }
  return [...variants];
}

export function canonicalPhoneDigits(phone: string): string {
  const variants = phoneDigitVariants(phone);
  if (variants.length === 0) return '';
  return variants.find((v) => v.startsWith('972') && !v.startsWith('9720') && v.length >= 11) ?? variants[0]!;
}

export function buildReferralPhoneQueryCandidates(phone: string): string[] {
  const trimmed = phone.trim();
  const candidates = new Set<string>();
  if (trimmed) candidates.add(trimmed);
  for (const digits of phoneDigitVariants(phone)) {
    candidates.add(digits);
    if (digits.startsWith('972') && !digits.startsWith('9720') && digits.length >= 11) candidates.add(`+${digits}`);
    else if (trimmed.startsWith('+') && digits.length >= 8) candidates.add(`+${digits}`);
  }
  return [...candidates];
}

export function callManagedWixReferralApi(
  url: string,
  method: 'GET' | 'POST',
  body: unknown | undefined,
  readOnly: boolean,
  onError: (status: number, message: string) => Error,
  timeoutMs?: number
): Promise<Response> {
  return fetchManagedWixApi(url, { method, body, readOnly, ...(timeoutMs !== undefined ? { timeoutMs } : {}), onError });
}

export async function fetchWixReferralContact(
  contactId: string,
  onError: (status: number, message: string) => Error
): Promise<ParsedWixContact | null> {
  const response = await callManagedWixReferralApi(`${WIX_CONTACTS_BASE_URL}/${encodeURIComponent(contactId)}`, 'GET', undefined, true, onError);
  if (response.status === 404) { await cancelResponseBody(response); return null; }
  if (!response.ok) { await cancelResponseBody(response); throw onError(response.status, `Wix Contacts API returned HTTP ${response.status}.`); }
  const parsed = contactResponseSchema.safeParse(await response.json());
  const c = parsed.success ? parsed.data.contact : undefined;
  if (!c) return null;
  const emails = new Set<string>();
  const primaryEmail = c.primaryInfo?.email?.trim() || c.primaryEmail?.email?.trim();
  if (primaryEmail) emails.add(normalizeMemberEmail(primaryEmail));
  for (const item of c.info?.emails?.items ?? []) {
    if (item.email?.trim()) emails.add(normalizeMemberEmail(item.email));
  }
  const phones = new Set<string>();
  const addPhone = (raw?: string) => {
    if (!raw) return;
    for (const v of phoneDigitVariants(raw)) phones.add(v);
  };
  addPhone(c.primaryInfo?.phone);
  for (const item of c.info?.phones?.items ?? []) {
    addPhone(item.e164Phone);
    addPhone(item.phone);
  }
  const fullName = [c.info?.name?.first?.trim(), c.info?.name?.last?.trim()].filter(Boolean).join(' ') || undefined;
  return { emails: [...emails], phones: [...phones], ...(primaryEmail ? { primaryEmail } : {}), ...(fullName ? { fullName } : {}) };
}

const referralBookingEntrySchema = z.object({
  booking: z.object({
    id: z.string().optional(), status: z.string().optional(), endDate: z.string().optional(), startDate: z.string().optional(),
    bookedEntity: z.object({ slot: z.object({ serviceId: z.string().optional() }).loose().optional() }).loose().optional(),
    contactDetails: z.object({ contactId: z.string().optional(), email: z.string().optional(), phone: z.string().optional() }).loose().optional(),
  }).loose().optional(),
}).loose();

export interface ResolvedReferralBooking { serviceId?: string; startDate?: string; endDate?: string; contactId?: string; email?: string; phone?: string; }

export async function sha256Hex12(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createWixWingmanCoupon(
  specification: Record<string, unknown>,
  onError: (status: number, message: string) => Error,
  onDuplicate?: () => Error
): Promise<void> {
  const response = await callManagedWixReferralApi(WIX_COUPONS_CREATE_URL, 'POST', { specification }, false, onError);
  if (!response.ok) {
    if (onDuplicate && (response.status === 400 || response.status === 409)) {
      const errText = await response.text().catch(() => '');
      if (response.status === 409 || DUPLICATE_COUPON_CODE_RE.test(errText)) throw onDuplicate();
    } else {
      await cancelResponseBody(response);
    }
    throw onError(response.status, `Wix coupon creation returned HTTP ${response.status}.`);
  }
  try { createCouponResponseSchema.parse(await response.json()); } catch { throw onError(502, 'Wix coupon creation returned a malformed payload.'); }
}

export function extractReferralBookingLookupId(item: WixReferralOrder['lineItems'][number]): string | undefined {
  const explicitBookingId = item.bookingId?.trim() || item.catalogReference?.options?.bookingId?.trim();
  if (explicitBookingId) return explicitBookingId;
  const catalogItemId = item.catalogReference?.catalogItemId?.trim();
  if (catalogItemId && !packageIdForWixService(catalogItemId)) return catalogItemId;
  const serviceId = item.serviceId?.trim();
  if (serviceId && !packageIdForWixService(serviceId)) return serviceId;
  return undefined;
}

export async function resolveReferralOrderBookings(
  orders: readonly WixReferralOrder[]
): Promise<Map<string, ResolvedReferralBooking>> {
  const unresolved = new Set<string>();
  for (const order of orders) {
    for (const item of order.lineItems) {
      const lookupId = extractReferralBookingLookupId(item);
      if (lookupId) unresolved.add(lookupId);
    }
  }
  const ids = [...unresolved];
  const resolved = new Map<string, ResolvedReferralBooking>();
  if (ids.length === 0) return resolved;

  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const { extendedBookings } = await queryWixExtendedBookings({ 'booking.id': { $in: chunk } }, 100, 1);
    for (const raw of extendedBookings) {
      const parsed = referralBookingEntrySchema.safeParse(raw);
      const b = parsed.success ? parsed.data.booking : undefined;
      const id = b?.id?.trim();
      if (!id || b?.status?.trim().toUpperCase() !== 'CONFIRMED') continue;
      const serviceId = b.bookedEntity?.slot?.serviceId?.trim();
      const startDate = b.startDate?.trim();
      const endDate = b.endDate?.trim();
      const contactId = b.contactDetails?.contactId?.trim();
      const email = b.contactDetails?.email?.trim();
      const phone = b.contactDetails?.phone?.trim();
      resolved.set(id, {
        ...(serviceId ? { serviceId } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
        ...(contactId ? { contactId } : {}),
        ...(email ? { email } : {}),
        ...(phone ? { phone } : {}),
      });
    }
  }
  return resolved;
}

/** Queries Wix Coupons V2 for Wingman referral coupons that have been redeemed at least once (`numberOfUsages > 0`). */
export async function queryUsedWingmanCouponIds(
  onError: (status: number, message: string) => Error,
  options?: { maxPages?: number; strict?: boolean; sinceIso?: string }
): Promise<string[]> {
  const maxPages = options?.maxPages ?? 20;
  const strict = options?.strict === true;
  const sinceMs = options?.sinceIso?.trim() ? Date.parse(options.sinceIso.trim()) : NaN;
  const cutoffMs = Number.isFinite(sinceMs) ? sinceMs - 90 * 86_400_000 : undefined;
  const filter = JSON.stringify({ 'specification.name': { $contains: 'Wingman ref:' }, ...(cutoffMs !== undefined ? { dateCreated: { $gte: cutoffMs } } : {}) });
  const sort = JSON.stringify([{ dateCreated: 'desc' }]);
  const usedIds = new Set<string>();
  const deadlineMs = Date.now() + AVAILABILITY_TOTAL_TIMEOUT_MS;
  let offset = 0;
  let truncated = false;
  for (let page = 0; page < maxPages; page += 1) {
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) throw onError(504, 'Wix Coupons query exceeded the total read deadline.');
    const res = await callManagedWixReferralApi(
      WIX_COUPONS_QUERY_URL, 'POST', { query: { filter, sort, paging: { limit: 100, offset } } }, true, onError, Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs)
    );
    if (!res.ok) { await cancelResponseBody(res); throw onError(res.status, `Wix Coupons query returned HTTP ${res.status}.`); }
    const parsed = wingmanCouponsQuerySchema.parse(await res.json());
    for (const c of parsed.coupons) {
      const id = (c.id ?? c._id ?? '').trim();
      if (id && (c.numberOfUsages === undefined || c.numberOfUsages > 0)) usedIds.add(id);
    }
    offset += parsed.coupons.length;
    const hasMore = parsed.coupons.length === 100 && (parsed.totalResults === undefined || offset < parsed.totalResults);
    if (!hasMore) { truncated = false; break; }
    if (page === maxPages - 1) { truncated = true; break; }
  }
  if (truncated && strict) throw onError(502, `Wix Coupons query exceeded the safe ${maxPages}-page limit.`);
  return [...usedIds];
}

export async function searchPaidWixOrders(
  onError: (status: number, message: string) => Error,
  optionsOrMaxPages: number | { maxPages?: number; strict?: boolean; sinceIso?: string; couponIds?: readonly string[] } = 20
): Promise<WixReferralOrder[]> {
  const maxPages = typeof optionsOrMaxPages === 'number' ? optionsOrMaxPages : (optionsOrMaxPages.maxPages ?? 20);
  const strict = typeof optionsOrMaxPages === 'object' && optionsOrMaxPages.strict === true;
  const sinceIso = typeof optionsOrMaxPages === 'object' ? optionsOrMaxPages.sinceIso?.trim() : undefined;
  const rawCouponIds = typeof optionsOrMaxPages === 'object' ? optionsOrMaxPages.couponIds : undefined;
  const batches: Array<string[] | undefined> = [];
  if (rawCouponIds !== undefined) {
    const unique = [...new Set(rawCouponIds.map((id) => id.trim()).filter(Boolean))];
    if (unique.length === 0) return [];
    for (let i = 0; i < unique.length; i += WINGMAN_COUPON_BATCH_SIZE) batches.push(unique.slice(i, i + WINGMAN_COUPON_BATCH_SIZE));
  } else {
    batches.push(undefined);
  }
  const collected: WixReferralOrder[] = [];
  const seenOrderIds = new Set<string>();
  const deadlineMs = Date.now() + AVAILABILITY_TOTAL_TIMEOUT_MS;
  for (const batch of batches) {
    const filter: Record<string, unknown> = {
      paymentStatus: { $eq: 'PAID' },
      ...(batch ? { 'appliedDiscounts.coupon.id': { $hasSome: batch } } : {}),
      ...(sinceIso ? { createdDate: { $gte: sinceIso } } : {}),
    };
    let cursor: string | undefined;
    let truncated = false;
    for (let page = 0; page < maxPages; page += 1) {
      const remainingMs = deadlineMs - Date.now();
      if (remainingMs <= 0) throw onError(504, 'Wix Orders search exceeded the total read deadline.');
      const search = cursor
        ? { cursorPaging: { limit: 100, cursor } }
        : { filter, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 100 } };
      const res = await callManagedWixReferralApi(WIX_ORDERS_SEARCH_URL, 'POST', { search }, true, onError, Math.min(UPSTREAM_READ_TIMEOUT_MS, remainingMs));
      if (!res.ok) { await cancelResponseBody(res); throw onError(res.status, `Wix Orders search returned HTTP ${res.status}.`); }
      const parsed = ordersSearchResponseSchema.parse(await res.json());
      for (const order of parsed.orders) {
        const oid = (order.id ?? order._id ?? '').trim();
        if (oid && seenOrderIds.has(oid)) continue;
        if (oid) seenOrderIds.add(oid);
        collected.push(order);
      }
      const paging = parsed.metadata ?? parsed.pagingMetadata;
      const hasMore = Boolean(paging?.hasNext && paging.cursors?.next);
      if (!hasMore) { truncated = false; break; }
      if (page === maxPages - 1) { truncated = true; break; }
      cursor = paging?.cursors?.next;
    }
    if (truncated && strict) throw onError(502, `Wix Orders search exceeded the safe ${maxPages}-page limit.`);
  }
  return collected;
}

/** Finds paid orders matching redeemed Wingman coupons via indexed `appliedDiscounts.coupon.id`, avoiding full-table order scans. */
export async function searchUsedWingmanPaidOrders(
  onError: (status: number, message: string) => Error,
  options?: { maxPages?: number; strict?: boolean; sinceIso?: string }
): Promise<WixReferralOrder[]> {
  const couponIds = await queryUsedWingmanCouponIds(onError, options);
  if (couponIds.length === 0) return [];
  return searchPaidWixOrders(onError, { ...options, couponIds });
}

export function extractReferrerContactId(order: WixReferralOrder): string | null {
  const candidates = [order.coupon?.name, ...order.appliedDiscounts.flatMap((d) => [d.coupon?.name, d.name])];
  for (const name of candidates) {
    const match = name ? WINGMAN_COUPON_NAME_RE.exec(name) : null;
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

export function isIneligibleReferralOrderStatus(order: WixReferralOrder): boolean {
  const status = order.status?.trim().toUpperCase();
  const paymentStatus = order.paymentStatus?.trim().toUpperCase();
  return status === 'CANCELED' || status === 'CANCELLED' || status === 'REFUNDED' || paymentStatus !== 'PAID';
}

export function resolveReferralOrderCompletionMs(
  order: WixReferralOrder,
  resolvedBookings: ReadonlyMap<string, ResolvedReferralBooking>
): number {
  let latestSlotEnd = NaN;
  for (const item of order.lineItems) {
    const lookupId = extractReferralBookingLookupId(item);
    const raw = lookupId
      ? resolvedBookings.get(lookupId)?.endDate
      : (item.catalogReference?.options?.slot?.endDate ??
        item.catalogReference?.options?.bookingEndDate ??
        item.catalogReference?.options?.endDate ??
        item.slot?.endDate ??
        item.bookingEndDate ??
        item.endDate);
    const ms = raw ? Date.parse(raw) : NaN;
    if (Number.isFinite(ms) && (!Number.isFinite(latestSlotEnd) || ms > latestSlotEnd)) latestSlotEnd = ms;
  }
  return latestSlotEnd;
}

export function meetsWingmanMinFlightDuration(
  order: WixReferralOrder,
  resolvedBookings: ReadonlyMap<string, ResolvedReferralBooking>
): boolean {
  const durations: number[] = [];
  for (const item of order.lineItems) {
    const rawId = item.catalogReference?.catalogItemId?.trim() || item.serviceId?.trim();
    const directPkgId = rawId ? packageIdForWixService(rawId) : null;
    const lookupId = extractReferralBookingLookupId(item);
    const resolvedServiceId = !directPkgId && lookupId ? resolvedBookings.get(lookupId)?.serviceId : undefined;
    const pkgId = directPkgId ?? (resolvedServiceId ? packageIdForWixService(resolvedServiceId) : null);
    const pkg = pkgId ? SIMULATOR_PACKAGES.find((p) => p.id === pkgId) : undefined;
    if (pkg) durations.push(pkg.durationMinutes);
  }
  return durations.length > 0 && durations.some((mins) => mins >= WINGMAN_REFERRAL_MIN_DURATION_MINUTES);
}
