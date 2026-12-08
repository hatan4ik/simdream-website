import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { WINGMAN_REFERRAL_MIN_DURATION_MINUTES } from '@/lib/loyalty/loyalty-rules';
import { queryWixExtendedBookings } from './bookings-reader';
import { packageIdForWixService } from './catalog';
import {
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  WixManagedAppAuthError,
} from './managed-app-auth';

const WIX_CONTACTS_BASE_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const WIX_ORDERS_SEARCH_URL = 'https://www.wixapis.com/ecom/v1/orders/search';
const WIX_COUPONS_CREATE_URL = 'https://www.wixapis.com/stores/v2/coupons';
const WIX_COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const WINGMAN_COUPON_NAME_RE = /Wingman ref:([A-Za-z0-9_-]+)/i;
const createCouponResponseSchema = z.object({ id: z.string().optional(), coupon: z.unknown().optional() }).loose();

export interface ParsedWixContact {
  emails: string[];
  phones: string[];
  primaryEmail?: string;
  fullName?: string;
}

const wixContactSchema = z
  .object({
    primaryInfo: z.object({ email: z.string().optional(), phone: z.string().optional() }).loose().optional(),
    primaryEmail: z.object({ email: z.string().optional() }).loose().optional(),
    info: z
      .object({
        name: z.object({ first: z.string().optional(), last: z.string().optional() }).loose().optional(),
        emails: z.object({ items: z.array(z.object({ email: z.string().optional() }).loose()).default([]) }).loose().optional(),
        phones: z
          .object({ items: z.array(z.object({ phone: z.string().optional(), e164Phone: z.string().optional() }).loose()).default([]) })
          .loose()
          .optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

const contactResponseSchema = z.object({ contact: wixContactSchema.optional() }).loose();

export const wixReferralOrderSchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    status: z.string().optional(),
    paymentStatus: z.string().optional(),
    purchasedDate: z.string().optional(),
    createdDate: z.string().optional(),
    _createdDate: z.string().optional(),
    buyerInfo: z.object({ contactId: z.string().optional(), email: z.string().optional() }).loose().optional(),
    coupon: z.object({ name: z.string().optional(), code: z.string().optional() }).loose().optional(),
    appliedDiscounts: z
      .array(
        z.object({ name: z.string().optional(), coupon: z.object({ name: z.string().optional(), code: z.string().optional() }).loose().optional() }).loose()
      )
      .default([]),
    lineItems: z
      .array(
        z
          .object({
            serviceId: z.string().optional(),
            bookingEndDate: z.string().optional(),
            endDate: z.string().optional(),
            slot: z.object({ endDate: z.string().optional() }).loose().optional(),
            catalogReference: z
              .object({
                catalogItemId: z.string().optional(),
                options: z
                  .object({ bookingEndDate: z.string().optional(), endDate: z.string().optional(), slot: z.object({ endDate: z.string().optional() }).loose().optional() })
                  .loose()
                  .optional(),
              })
              .loose()
              .optional(),
          })
          .loose()
      )
      .default([]),
  })
  .loose();

export type WixReferralOrder = z.infer<typeof wixReferralOrderSchema>;

const ordersSearchResponseSchema = z
  .object({
    orders: z.array(wixReferralOrderSchema).default([]),
    metadata: z.object({ hasNext: z.boolean().optional(), cursors: z.object({ next: z.string().optional() }).loose().optional() }).loose().optional(),
    pagingMetadata: z.object({ hasNext: z.boolean().optional(), cursors: z.object({ next: z.string().optional() }).loose().optional() }).loose().optional(),
  })
  .loose();

export function phoneDigitVariants(phone: string): string[] {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return [];
  const variants = new Set<string>([digits]);
  if (digits.startsWith('972') && digits.length >= 11) {
    variants.add(`0${digits.slice(3)}`);
  } else if (digits.startsWith('0') && (digits.length === 9 || digits.length === 10)) {
    variants.add(`972${digits.slice(1)}`);
  }
  return [...variants];
}

export async function callManagedWixReferralApi(
  url: string,
  method: 'GET' | 'POST',
  body: unknown | undefined,
  readOnly: boolean,
  onError: (status: number, message: string) => Error,
  forceRefresh = false
): Promise<Response> {
  const creds = getManagedWixAppCredentials();
  if (!creds) throw onError(503, 'Wix managed app credentials are required.');
  let token: string;
  try {
    token = await getManagedWixAppToken(creds, forceRefresh);
  } catch (error) {
    throw onError(error instanceof WixManagedAppAuthError && error.status ? error.status : 503, 'Wix authentication failed.');
  }
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { Authorization: token, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(readOnly ? { signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS) } : {}),
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    throw onError(timedOut ? 504 : 502, timedOut ? 'Wix upstream read timed out.' : 'Wix upstream request failed.');
  }
  if (response.status === 401 && !forceRefresh) {
    invalidateManagedWixAppToken();
    return callManagedWixReferralApi(url, method, body, readOnly, onError, true);
  }
  return response;
}

export async function fetchWixReferralContact(
  contactId: string,
  onError: (status: number, message: string) => Error
): Promise<ParsedWixContact | null> {
  const response = await callManagedWixReferralApi(`${WIX_CONTACTS_BASE_URL}/${encodeURIComponent(contactId)}`, 'GET', undefined, true, onError);
  if (response.status === 404) return null;
  if (!response.ok) throw onError(response.status, `Wix Contacts API returned HTTP ${response.status}.`);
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

const couponsQueryResponseSchema = z.object({ coupons: z.array(z.unknown()).default([]) }).loose();

const referralBookingEntrySchema = z
  .object({
    booking: z
      .object({
        id: z.string().optional(),
        endDate: z.string().optional(),
        startDate: z.string().optional(),
        bookedEntity: z.object({ slot: z.object({ serviceId: z.string().optional() }).loose().optional() }).loose().optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export interface ResolvedReferralBooking {
  serviceId?: string;
  endDate?: string;
}

export async function sha256Hex12(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hasExistingWingmanCouponForEmailTag(
  emailTag: string,
  onError: (status: number, message: string) => Error
): Promise<boolean> {
  const filter = JSON.stringify({ 'specification.name': { $contains: `[friend:${emailTag}]` } });
  const res = await callManagedWixReferralApi(
    WIX_COUPONS_QUERY_URL,
    'POST',
    { query: { filter, paging: { limit: 1 } } },
    true,
    onError
  );
  if (!res.ok) throw onError(res.status, `Wix Coupons query returned HTTP ${res.status}.`);
  const parsed = couponsQueryResponseSchema.parse(await res.json());
  return parsed.coupons.length > 0;
}

export async function createWixWingmanCoupon(
  specification: Record<string, unknown>,
  onError: (status: number, message: string) => Error
): Promise<void> {
  const response = await callManagedWixReferralApi(
    WIX_COUPONS_CREATE_URL,
    'POST',
    { specification },
    false,
    onError
  );
  if (!response.ok) throw onError(response.status, `Wix coupon creation returned HTTP ${response.status}.`);
  try {
    createCouponResponseSchema.parse(await response.json());
  } catch {
    throw onError(502, 'Wix coupon creation returned a malformed payload.');
  }
}

export async function resolveReferralOrderBookings(
  orders: readonly WixReferralOrder[]
): Promise<Map<string, ResolvedReferralBooking>> {
  const unresolved = new Set<string>();
  for (const order of orders) {
    for (const item of order.lineItems) {
      const itemId = item.catalogReference?.catalogItemId?.trim() || item.serviceId?.trim();
      if (itemId && !packageIdForWixService(itemId)) {
        unresolved.add(itemId);
      }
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
      if (!id) continue;
      const serviceId = b?.bookedEntity?.slot?.serviceId?.trim();
      const endDate = b?.endDate?.trim() || b?.startDate?.trim();
      resolved.set(id, { ...(serviceId ? { serviceId } : {}), ...(endDate ? { endDate } : {}) });
    }
  }
  return resolved;
}

export async function searchPaidWixOrders(
  onError: (status: number, message: string) => Error,
  optionsOrMaxPages: number | { maxPages?: number; strict?: boolean } = 20
): Promise<WixReferralOrder[]> {
  const maxPages = typeof optionsOrMaxPages === 'number' ? optionsOrMaxPages : (optionsOrMaxPages.maxPages ?? 20);
  const strict = typeof optionsOrMaxPages === 'object' && optionsOrMaxPages.strict === true;
  const collected: WixReferralOrder[] = [];
  let cursor: string | undefined;
  let truncated = false;
  for (let page = 0; page < maxPages; page += 1) {
    const search = cursor
      ? { cursorPaging: { limit: 100, cursor } }
      : { filter: { paymentStatus: { $eq: 'PAID' } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 100 } };
    const res = await callManagedWixReferralApi(WIX_ORDERS_SEARCH_URL, 'POST', { search }, true, onError);
    if (!res.ok) throw onError(res.status, `Wix Orders search returned HTTP ${res.status}.`);
    const parsed = ordersSearchResponseSchema.parse(await res.json());
    collected.push(...parsed.orders);
    const paging = parsed.metadata ?? parsed.pagingMetadata;
    const hasMore = Boolean(paging?.hasNext && paging.cursors?.next);
    if (!hasMore) {
      truncated = false;
      break;
    }
    if (page === maxPages - 1) {
      truncated = true;
      break;
    }
    cursor = paging?.cursors?.next;
  }
  if (truncated && strict) {
    throw onError(502, `Wix Orders search exceeded the safe ${maxPages}-page limit.`);
  }
  return collected;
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
    const itemId = item.catalogReference?.catalogItemId?.trim() || item.serviceId?.trim();
    const raw =
      item.catalogReference?.options?.slot?.endDate ??
      item.catalogReference?.options?.bookingEndDate ??
      item.catalogReference?.options?.endDate ??
      item.slot?.endDate ??
      item.bookingEndDate ??
      item.endDate ??
      (itemId ? resolvedBookings.get(itemId)?.endDate : undefined);
    const ms = raw ? Date.parse(raw) : NaN;
    if (Number.isFinite(ms) && (!Number.isFinite(latestSlotEnd) || ms > latestSlotEnd)) latestSlotEnd = ms;
  }
  return Number.isFinite(latestSlotEnd)
    ? latestSlotEnd
    : Date.parse(order.purchasedDate ?? order.createdDate ?? order._createdDate ?? '');
}

export function meetsWingmanMinFlightDuration(
  order: WixReferralOrder,
  resolvedBookings: ReadonlyMap<string, ResolvedReferralBooking>
): boolean {
  const durations: number[] = [];
  for (const item of order.lineItems) {
    const rawId = item.catalogReference?.catalogItemId?.trim() || item.serviceId?.trim();
    const directPkgId = rawId ? packageIdForWixService(rawId) : null;
    const resolvedServiceId = !directPkgId && rawId ? resolvedBookings.get(rawId)?.serviceId : undefined;
    const pkgId = directPkgId ?? (resolvedServiceId ? packageIdForWixService(resolvedServiceId) : null);
    const pkg = pkgId ? SIMULATOR_PACKAGES.find((p) => p.id === pkgId) : undefined;
    if (pkg) durations.push(pkg.durationMinutes);
  }
  return durations.length > 0 && durations.some((mins) => mins >= WINGMAN_REFERRAL_MIN_DURATION_MINUTES);
}
