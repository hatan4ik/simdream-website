import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  getManagedWixAppCredentials,
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  WixManagedAppAuthError,
} from './managed-app-auth';

const WIX_CONTACTS_BASE_URL = 'https://www.wixapis.com/contacts/v4/contacts';
const WIX_ORDERS_SEARCH_URL = 'https://www.wixapis.com/ecom/v1/orders/search';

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

export async function searchPaidWixOrders(
  onError: (status: number, message: string) => Error,
  maxPages = 5
): Promise<WixReferralOrder[]> {
  const collected: WixReferralOrder[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < maxPages; page += 1) {
    const search = cursor
      ? { cursorPaging: { limit: 100, cursor } }
      : { filter: { paymentStatus: { $eq: 'PAID' } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 100 } };
    const res = await callManagedWixReferralApi(WIX_ORDERS_SEARCH_URL, 'POST', { search }, true, onError);
    if (!res.ok) throw onError(res.status, `Wix Orders search returned HTTP ${res.status}.`);
    const parsed = ordersSearchResponseSchema.parse(await res.json());
    collected.push(...parsed.orders);
    const paging = parsed.metadata ?? parsed.pagingMetadata;
    if (!paging?.hasNext || !paging.cursors?.next) break;
    cursor = paging.cursors.next;
  }
  return collected;
}
