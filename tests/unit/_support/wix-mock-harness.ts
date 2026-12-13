import { vi } from 'vitest';
import { resetLoyaltyCouponIdempotencyForTests, resetLoyaltyRewardCacheForTests } from '@/lib/wix/loyalty-coupon-convert';
import { resetWingmanReferralReadCacheForTests } from '@/lib/wix/loyalty-referral';
import { resetWingmanContactLabelCacheForTests } from '@/lib/wix/loyalty-referral-contacts';
import type { WixOrderWebhookEvent } from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { resetPromoTraceabilityCachesForTests } from '@/lib/wix/promo-traceability-ledger';

export const MANAGED_WIX_TEST_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
} as const;

export function stubManagedWixEnv(overrides: Record<string, string> = {}): void {
  for (const [key, value] of Object.entries({ ...MANAGED_WIX_TEST_ENV, ...overrides })) {
    vi.stubEnv(key, value);
  }
}

export function resetLoyaltyTestCaches(): void {
  resetManagedWixAppAuthForTests();
  resetPromoTraceabilityCachesForTests();
  resetLoyaltyRewardCacheForTests();
  resetWingmanReferralReadCacheForTests();
  resetWingmanContactLabelCacheForTests();
  resetLoyaltyCouponIdempotencyForTests();
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

export function encodeBase64Url(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input);
  return bytes.toString('base64').replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function computeHmacBytes(data: string, secret: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(data)));
}

export async function signHmacBase64Url(data: string, secret: string): Promise<string> {
  return encodeBase64Url(await computeHmacBytes(data, secret));
}

export async function signHmacHex(data: string, secret: string): Promise<string> {
  return Array.from(await computeHmacBytes(data, secret), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signRawClaimPayload(payload: Record<string, unknown>, secret: string): Promise<string> {
  const encoded = encodeBase64Url(JSON.stringify(payload));
  return `${encoded}.${await signHmacBase64Url(encoded, secret)}`;
}

export async function signCliOrderWebhook(rawBody: string, secret: string, timestampSec: number): Promise<Record<string, string>> {
  return {
    'x-simdream-webhook-timestamp': String(timestampSec),
    'x-simdream-webhook-signature': await signHmacBase64Url(`${timestampSec}.${rawBody}`, secret),
  };
}

export interface WixMockCall {
  url: string;
  pathname: string;
  method: string;
  headers: Record<string, string>;
  rawBody?: string;
  body?: unknown;
}

export type WixRouteHandler = (call: WixMockCall) => Response | unknown | Promise<Response | unknown>;
export type WixRouteValue = Response | WixRouteHandler | Record<string, unknown> | unknown[];

export interface WixCustomRoute {
  match: string | RegExp | ((call: WixMockCall) => boolean);
  method?: string;
  handle: WixRouteValue;
}

export interface WixMockRouterConfig {
  oauthToken?: string | WixRouteValue;
  loyaltyAccount?: Record<string, unknown> | Array<Record<string, unknown>> | null | WixRouteValue;
  loyaltyAccountCreate?: WixRouteValue;
  loyaltyAccountById?: WixRouteValue;
  loyaltyTransactions?: Array<Record<string, unknown>> | WixRouteValue;
  adjustPoints?: WixRouteValue;
  earnPoints?: WixRouteValue;
  loyaltyProgram?: WixRouteValue;
  loyaltyRewards?: WixRouteValue;
  loyaltyCouponsQuery?: Array<Record<string, unknown>> | WixRouteValue;
  loyaltyCouponsCreate?: WixRouteValue;
  loyaltyMyCoupons?: WixRouteValue;
  loyaltyRedeemCoupon?: WixRouteValue;
  extendedBookings?: Array<Record<string, unknown>> | WixRouteValue;
  pricingPlanOrders?: Array<Record<string, unknown>> | WixRouteValue;
  ordersSearch?: Array<Record<string, unknown>> | WixRouteValue;
  orderPayments?: WixRouteValue;
  contactsQuery?: Array<Record<string, unknown>> | WixRouteValue;
  contactExtendedFields?: Array<Record<string, unknown>> | WixRouteValue;
  contactById?: WixRouteValue;
  contactPatch?: WixRouteValue;
  contactCreate?: WixRouteValue;
  couponsQuery?: Array<Record<string, unknown>> | WixRouteValue;
  couponsCreate?: WixRouteValue;
  giftCardsQuery?: Array<Record<string, unknown>> | WixRouteValue;
  giftCardsGet?: Array<Record<string, unknown>> | WixRouteValue;
  giftCardsCreate?: WixRouteValue;
  giftCardSendEmail?: WixRouteValue;
  giftCardDisable?: WixRouteValue;
  cmsQuery?: WixRouteValue;
  cmsSave?: WixRouteValue;
  inMemoryCms?: boolean | Array<{ id: string; data: Record<string, unknown> }>;
  referrals?: WixRouteValue;
  routes?: WixCustomRoute[];
  fallback?: (call: WixMockCall) => Response | Promise<Response>;
}

export interface WixMockRouter {
  fetch: ReturnType<typeof vi.fn>;
  calls: WixMockCall[];
  cmsStore: Array<{ id: string; data: Record<string, unknown> }>;
  callsFor: (pattern: string | RegExp, method?: string) => WixMockCall[];
  bodiesFor: <T = Record<string, unknown>>(pattern: string | RegExp, method?: string) => T[];
}

function normalizeHeaders(headersInit?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headersInit) return out;
  if (headersInit instanceof Headers) headersInit.forEach((v, k) => { out[k.toLowerCase()] = v; });
  else if (Array.isArray(headersInit)) for (const [k, v] of headersInit) out[k.toLowerCase()] = v;
  else for (const [k, v] of Object.entries(headersInit)) out[k.toLowerCase()] = v;
  return out;
}

async function resolveValue(value: WixRouteValue, call: WixMockCall, wrapArray?: string, wrapObj?: string): Promise<Response> {
  if (value instanceof Response) return value;
  if (typeof value === 'function') {
    const out = await value(call);
    return out instanceof Response ? out : jsonResponse(out);
  }
  if (Array.isArray(value)) return jsonResponse(wrapArray ? { [wrapArray]: value } : value);
  if (wrapObj && !(wrapObj in value)) return jsonResponse({ [wrapObj]: [value] });
  return jsonResponse(value);
}

const matchesPattern = (url: string, pattern: string | RegExp): boolean =>
  typeof pattern === 'string' ? url.includes(pattern) : pattern.test(url);

type RouteSpec = [
  keyof WixMockRouterConfig,
  (pathname: string, method: string) => boolean,
  string?,
  string?,
];

const BUILTIN_ROUTES: RouteSpec[] = [
  ['loyaltyAccountCreate', (p, m) => p.endsWith('/loyalty-accounts/v1/accounts') && m === 'POST'],
  ['loyaltyAccountById', (p, m) => m === 'GET' && p.includes('/loyalty-accounts/v1/accounts/') && !p.endsWith('/query')],
  ['loyaltyTransactions', (p) => p.endsWith('/loyalty-transactions/v1/loyalty-transactions/query'), 'loyaltyTransactions'],
  ['adjustPoints', (p) => p.endsWith('/adjust-points')],
  ['earnPoints', (p) => p.endsWith('/earn-points')],
  ['loyaltyProgram', (p) => p.endsWith('/loyalty-programs/v1/program')],
  ['loyaltyRewards', (p) => p.endsWith('/loyalty-rewards/v1/rewards')],
  ['loyaltyCouponsQuery', (p) => p.endsWith('/loyalty-coupons/v1/coupons/query'), 'loyaltyCoupons'],
  ['loyaltyMyCoupons', (p) => p.endsWith('/loyalty-coupons/v1/coupons/my-coupons')],
  ['loyaltyRedeemCoupon', (p) => p.endsWith('/loyalty-coupons/v1/coupons/redeem-my-coupon')],
  ['loyaltyCouponsCreate', (p, m) => p.endsWith('/loyalty-coupons/v1/coupons') && m === 'POST'],
  ['extendedBookings', (p) => p.endsWith('/extended-bookings/query'), 'extendedBookings'],
  ['pricingPlanOrders', (p) => p.endsWith('/pricing-plans/v2/orders'), 'orders'],
  ['ordersSearch', (p) => p.endsWith('/ecom/v1/orders/search'), 'orders'],
  ['orderPayments', (p) => p.includes('/ecom/v1/payments/orders/')],
  ['contactsQuery', (p) => p.endsWith('/contacts/v4/contacts/query'), 'contacts'],
  ['contactExtendedFields', (p) => p.endsWith('/contacts/v4/extended-fields/query'), 'fields'],
  ['contactCreate', (p, m) => p.endsWith('/contacts/v4/contacts') && m === 'POST'],
  ['contactById', (p, m) => m === 'GET' && p.includes('/contacts/v4/contacts/') && !p.endsWith('/query')],
  ['contactPatch', (p, m) => m === 'PATCH' && p.includes('/contacts/v4/contacts/') && !p.endsWith('/query')],
  ['couponsQuery', (p) => p.endsWith('/stores/v2/coupons/query'), 'coupons'],
  ['couponsCreate', (p, m) => p.endsWith('/stores/v2/coupons') && m === 'POST'],
  ['giftCardsQuery', (p) => p.endsWith('/gift-cards/v1/gift-cards/query'), 'giftCards'],
  ['giftCardsGet', (p, m) => m === 'GET' && p.endsWith('/gift-cards/v1/gift-cards'), 'giftCards'],
  ['giftCardSendEmail', (p) => p.includes('/gift-cards/v1/gift-cards/') && p.endsWith('/send-email')],
  ['giftCardDisable', (p) => p.includes('/gift-cards/v1/gift-cards/') && p.endsWith('/disable')],
  ['giftCardsCreate', (p, m) => p.endsWith('/gift-cards/v1/gift-cards') && m === 'POST'],
  ['referrals', (p) => /\/referral[-_s]/.test(p)],
];

export function createWixMockRouter(config: WixMockRouterConfig = {}): WixMockRouter {
  const calls: WixMockCall[] = [];
  const cmsStore: Array<{ id: string; data: Record<string, unknown> }> = Array.isArray(config.inMemoryCms)
    ? config.inMemoryCms.map((row) => ({ id: row.id, data: { ...row.data } }))
    : [];
  let cmsSeq = 0;

  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const pathname = url.startsWith('http') ? new URL(url).pathname : url.split('?')[0];
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const rawBody = typeof init?.body === 'string' ? init.body : undefined;
    let body: unknown;
    if (rawBody !== undefined) {
      try { body = JSON.parse(rawBody); } catch { body = rawBody; }
    }
    const call: WixMockCall = { url, pathname, method, headers: normalizeHeaders(init?.headers), rawBody, body };
    calls.push(call);

    for (const route of config.routes ?? []) {
      if (route.method && route.method.toUpperCase() !== method) continue;
      if (typeof route.match === 'function' ? route.match(call) : matchesPattern(url, route.match)) {
        return resolveValue(route.handle, call);
      }
    }

    if (pathname.endsWith('/oauth2/token')) {
      const tok = config.oauthToken ?? 'test-wix-app-token';
      return typeof tok === 'string' ? jsonResponse({ access_token: tok, expires_in: 3600 }) : resolveValue(tok, call);
    }
    if (pathname.endsWith('/loyalty-accounts/v1/accounts/query') && config.loyaltyAccount !== undefined) {
      if (config.loyaltyAccount === null) return jsonResponse({ loyaltyAccounts: [] });
      return resolveValue(config.loyaltyAccount, call, 'loyaltyAccounts', 'loyaltyAccounts');
    }

    for (const [key, match, wrapArray, wrapObj] of BUILTIN_ROUTES) {
      const val = config[key];
      if (val !== undefined && match(pathname, method)) {
        return resolveValue(val as WixRouteValue, call, wrapArray, wrapObj);
      }
    }

    if (pathname.endsWith('/wix-data/v2/items/query')) {
      if (config.cmsQuery !== undefined) return resolveValue(config.cmsQuery, call);
      if (config.inMemoryCms) {
        const filter = (call.body as { query?: { filter?: Record<string, { $eq?: unknown }> } })?.query?.filter ?? {};
        const dataItems = cmsStore.filter((row) => Object.entries(filter).every(([k, c]) => row.data[k] === c.$eq));
        return jsonResponse({ dataItems });
      }
    }
    if (pathname.endsWith('/wix-data/v2/items/save')) {
      if (config.cmsSave !== undefined) return resolveValue(config.cmsSave, call);
      if (config.inMemoryCms) {
        const payload = call.body as { dataItem: { id?: string; data: Record<string, unknown> } };
        const id = payload.dataItem.id ?? `item-${++cmsSeq}`;
        const idx = cmsStore.findIndex((r) => r.id === id);
        const storedRow = { id, data: { _id: id, _createdDate: '2026-12-12T10:00:00Z', ...payload.dataItem.data } };
        if (idx >= 0) cmsStore[idx] = storedRow;
        else cmsStore.push(storedRow);
        return jsonResponse({ dataItem: storedRow });
      }
    }
    if (config.fallback) return config.fallback(call);
    throw new Error(`Unexpected Wix fetch: ${method} ${url}`);
  });

  vi.stubGlobal('fetch', fetchMock);
  const callsFor = (pattern: string | RegExp, method?: string) =>
    calls.filter((c) => matchesPattern(c.url, pattern) && (!method || c.method === method.toUpperCase()));

  return {
    fetch: fetchMock,
    calls,
    cmsStore,
    callsFor,
    bodiesFor: <T = Record<string, unknown>>(pattern: string | RegExp, method?: string) =>
      callsFor(pattern, method).map((c) => c.body as T),
  };
}

export function makeLoyaltyAccount(
  input: { id?: string; contactId?: string; balance?: number; earned?: number; revision?: number | string; tier?: { id?: string; name?: string; points?: number }; lastActivityDate?: string } = {}
): Record<string, unknown> {
  const { id = 'acc-1', contactId = 'contact-1', balance = 0, earned = balance, revision = 1, tier, lastActivityDate } = input;
  return { id, contactId, revision, points: { balance, earned }, ...(tier ? { tier } : {}), ...(lastActivityDate ? { lastActivityDate } : {}) };
}

export function makeLoyaltyTx(
  input: { id?: string; type?: string; amount?: number; createdDate?: string; description?: string } = {}
): Record<string, unknown> {
  return {
    id: input.id ?? 'tx-1',
    type: input.type ?? 'ADJUST',
    amount: input.amount ?? 0,
    createdDate: input.createdDate ?? '2026-11-10T10:00:00.000Z',
    description: input.description ?? '',
  };
}

export function makeExtendedBooking(
  input: { id?: string; serviceId?: string; status?: string; startDate?: string; endDate?: string; paymentState?: string; paidAmount?: number | string; selectedPaymentOption?: string; planOrderId?: string; orderPrice?: number | string } = {}
): Record<string, unknown> {
  const { id = 'bk-1', serviceId = '', status = 'CONFIRMED', startDate = '2026-10-01T10:00:00.000Z', endDate = '2026-10-01T11:00:00.000Z', paymentState = 'PAID', paidAmount, selectedPaymentOption, planOrderId, orderPrice } = input;
  return {
    ...(orderPrice !== undefined ? { order: { totalPrice: { amount: String(orderPrice) } } } : {}),
    booking: {
      id,
      status,
      startDate,
      endDate,
      ...(selectedPaymentOption ? { selectedPaymentOption } : {}),
      bookedEntity: { slot: { serviceId, startDate, endDate }, ...(planOrderId ? { planOrderId } : {}) },
      paymentDetails: {
        state: paymentState,
        ...(planOrderId ? { planOrderId } : {}),
        ...(paidAmount !== undefined ? { balance: { finalPrice: { amount: String(paidAmount) } } } : {}),
      },
    },
  };
}

export function makeOrderEvent(overrides: Partial<WixOrderWebhookEvent> = {}): WixOrderWebhookEvent {
  return {
    eventType: 'order_paid',
    orderId: 'order-1',
    contactId: 'contact-1',
    appliedCouponCodes: [],
    hasAnyDiscount: false,
    lineItems: [],
    ...overrides,
  };
}

export function makeContact(
  input: { id?: string; revision?: number; email?: string; phone?: string; first?: string; last?: string; extendedFields?: Record<string, unknown> } = {}
): Record<string, unknown> {
  const { id = 'contact-1', revision = 1, email, phone, first, last, extendedFields } = input;
  return {
    id,
    revision,
    info: {
      ...(first || last ? { name: { ...(first ? { first } : {}), ...(last ? { last } : {}) } } : {}),
      ...(email ? { emails: { items: [{ email, primary: true }] } } : {}),
      ...(phone ? { phones: { items: [{ phone, e164Phone: phone, primary: true }] } } : {}),
      ...(extendedFields ? { extendedFields: { items: extendedFields } } : {}),
    },
  };
}
