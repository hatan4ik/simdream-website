import { vi } from 'vitest';
import { createFakeEventTarget } from './react-hook-harness';
import { resetLoyaltyCouponIdempotencyForTests, resetLoyaltyRewardCacheForTests } from '@/lib/wix/loyalty-coupon-convert';
import { resetWingmanReferralReadCacheForTests } from '@/lib/wix/loyalty-referral';
import { resetWingmanContactLabelCacheForTests } from '@/lib/wix/loyalty-referral-contacts';
import type { WixOrderWebhookEvent } from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { resetPromoTraceabilityCachesForTests } from '@/lib/wix/promo-traceability-contacts';

export const MANAGED_WIX_TEST_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
} as const;

export function stubNoopFetch() {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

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

export interface WixMockCall { url: string; pathname: string; method: string; headers: Record<string, string>; rawBody?: string; body?: unknown; signal?: AbortSignal | null; }
export type WixRouteHandler = (call: WixMockCall) => Response | unknown | Promise<Response | unknown>;
export type WixRouteValue = Response | WixRouteHandler | Record<string, unknown> | unknown[];
export interface WixCustomRoute { match: string | RegExp | ((call: WixMockCall) => boolean); method?: string; handle: WixRouteValue; }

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
  bookingsTimeSlots?: WixRouteValue;
  bookingsCreate?: WixRouteValue;
  cartsV2?: WixRouteValue;
  membersMy?: WixRouteValue;
  blogPosts?: WixRouteValue;
  plansQuery?: WixRouteValue;
  redirectSession?: WixRouteValue;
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
  giftCardsSearch?: Array<Record<string, unknown>> | WixRouteValue;
  giftCardsGet?: Array<Record<string, unknown>> | WixRouteValue;
  giftCardsCreate?: WixRouteValue;
  giftCardSendEmail?: WixRouteValue;
  giftCardDisable?: WixRouteValue;
  cmsQuery?: WixRouteValue;
  cmsInsert?: WixRouteValue;
  cmsSave?: WixRouteValue;
  inMemoryCms?: boolean | Array<{ id: string; data: Record<string, unknown> }>;
  referrals?: WixRouteValue;
  routes?: WixCustomRoute[];
  fallback?: (call: WixMockCall) => Response | Promise<Response>;
}

export interface WixMockRouter { fetch: ReturnType<typeof vi.fn>; calls: WixMockCall[]; cmsStore: Array<{ id: string; data: Record<string, unknown> }>; callsFor: (pattern: string | RegExp, method?: string) => WixMockCall[]; bodiesFor: <T = Record<string, unknown>>(pattern: string | RegExp, method?: string) => T[]; }
export interface WixBrowserClientMock { client: { fetchWithAuth: (input: string | URL | Request, init?: RequestInit) => Promise<Response> }; calls: WixMockCall[]; callsFor: (pattern: string | RegExp, method?: string) => WixMockCall[]; bodiesFor: <T = Record<string, unknown>>(pattern: string | RegExp, method?: string) => T[]; }

function normalizeHeaders(headersInit?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headersInit) return out;
  if (headersInit instanceof Headers) headersInit.forEach((v, k) => { out[k.toLowerCase()] = v; });
  else if (Array.isArray(headersInit)) for (const [k, v] of headersInit) out[k.toLowerCase()] = v;
  else for (const [k, v] of Object.entries(headersInit)) out[k.toLowerCase()] = v;
  return out;
}

function recordCall(input: string | URL | Request, init?: RequestInit): WixMockCall {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const pathname = url.startsWith('http') ? new URL(url).pathname : url.split('?')[0];
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const rawBody = typeof init?.body === 'string' ? init.body : undefined;
  let body: unknown;
  if (rawBody !== undefined) {
    try { body = JSON.parse(rawBody); } catch { body = rawBody; }
  }
  return { url, pathname, method, headers: normalizeHeaders(init?.headers), rawBody, body, signal: init?.signal };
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

const buildInspectors = (calls: WixMockCall[]) => {
  const callsFor = (pattern: string | RegExp, method?: string) =>
    calls.filter((c) => matchesPattern(c.url, pattern) && (!method || c.method === method.toUpperCase()));
  return {
    callsFor,
    bodiesFor: <T = Record<string, unknown>>(pattern: string | RegExp, method?: string) =>
      callsFor(pattern, method).map((c) => c.body as T),
  };
};

type RouteSpec = [keyof WixMockRouterConfig, (pathname: string, method: string) => boolean, string?, string?];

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
  ['bookingsTimeSlots', (p) => p.endsWith('/service-availability/v2/time-slots') || p.endsWith('/service-availability/v2/time-slots/get')],
  ['bookingsCreate', (p, m) => p.endsWith('/bookings/v2/bookings') && m === 'POST'],
  ['cartsV2', (p) => p.includes('/ecom/v2/carts')],
  ['membersMy', (p) => p.endsWith('/members/v1/members/my')],
  ['blogPosts', (p) => p.endsWith('/blog/v3/posts/query')],
  ['plansQuery', (p) => p.endsWith('/pricing-plans/v3/plans/query')],
  ['redirectSession', (p) => p.endsWith('/redirect-session')],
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
  ['giftCardsSearch', (p) => p.endsWith('/gift-cards/v1/gift-cards/search'), 'giftCards'],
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
    const call = recordCall(input, init);
    calls.push(call);
    const { url, pathname, method } = call;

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
      if (val !== undefined && match(pathname, method)) return resolveValue(val as WixRouteValue, call, wrapArray, wrapObj);
    }

    if (pathname.endsWith('/wix-data/v2/items/query')) {
      if (config.cmsQuery !== undefined) return resolveValue(config.cmsQuery, call);
      if (config.inMemoryCms) {
        const q = (call.body as { query?: { filter?: Record<string, { $eq?: unknown; $in?: unknown[]; $gte?: unknown; $lte?: unknown }>; paging?: { limit?: number; offset?: number }; cursorPaging?: { limit?: number; cursor?: string } } })?.query;
        const filter = q?.filter ?? {};
        const toComparable = (v: unknown): number | null => {
          if (typeof v === 'number') return v;
          const raw = v && typeof v === 'object' && '$date' in v ? (v as { $date?: unknown }).$date : v;
          const ms = typeof raw === 'string' ? Date.parse(raw) : NaN;
          return Number.isFinite(ms) ? ms : null;
        };
        const matched = cmsStore.filter((row) =>
          Object.entries(filter).every(([k, c]) => {
            const val = row.data[k];
            if (Array.isArray(c.$in)) return c.$in.includes(val);
            if (c.$gte !== undefined || c.$lte !== undefined) {
              const lhs = toComparable(val);
              if (lhs === null) return false;
              if (c.$gte !== undefined && (toComparable(c.$gte) ?? Infinity) > lhs) return false;
              if (c.$lte !== undefined && lhs > (toComparable(c.$lte) ?? -Infinity)) return false;
              return true;
            }
            return val === c.$eq;
          })
        );
        const start = q?.cursorPaging?.cursor ? Number(q.cursorPaging.cursor) || 0 : (q?.paging?.offset ?? 0);
        const limit = q?.cursorPaging?.limit ?? q?.paging?.limit;
        const page = typeof limit === 'number' && limit > 0 ? matched.slice(start, start + limit) : matched.slice(start);
        const nextIdx = start + page.length;
        const hasNext = typeof limit === 'number' && limit > 0 && nextIdx < matched.length;
        return jsonResponse({ dataItems: page, pagingMetadata: { count: page.length, hasNext, ...(hasNext ? { cursors: { next: String(nextIdx) } } : {}) } });
      }
      if (!config.fallback) return jsonResponse({ dataItems: [] });
    }
    if (pathname.endsWith('/wix-data/v2/items') && method === 'POST') {
      if (config.cmsInsert !== undefined) return resolveValue(config.cmsInsert, call);
      if (config.inMemoryCms) {
        const payload = call.body as { dataItem: { id?: string; data: Record<string, unknown> } };
        const id = payload.dataItem.id ?? `item-${++cmsSeq}`;
        if (cmsStore.some((r) => r.id === id)) {
          return jsonResponse({ message: 'Item already exists', details: { applicationError: { code: 'WDE0074' } } }, 409);
        }
        const storedRow = { id, data: { _id: id, _createdDate: '2026-12-12T10:00:00Z', ...payload.dataItem.data } };
        cmsStore.push(storedRow);
        return jsonResponse({ dataItem: storedRow });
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
  return { fetch: fetchMock, calls, cmsStore, ...buildInspectors(calls) };
}

export function createWixBrowserClientMock(
  replies: Array<Response | Record<string, unknown>> | WixRouteHandler,
  exhaustedMessage = 'unexpected Wix request'
): WixBrowserClientMock {
  const calls: WixMockCall[] = [];
  const queue = Array.isArray(replies) ? [...replies] : null;
  const fetchWithAuth = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const call = recordCall(input, init);
    calls.push(call);
    if (queue) {
      const next = queue.shift();
      if (!next) throw new Error(exhaustedMessage);
      return next instanceof Response ? next : jsonResponse(next);
    }
    return resolveValue(replies as WixRouteHandler, call);
  };
  return { client: { fetchWithAuth }, calls, ...buildInspectors(calls) };
}

export function makeLoyaltyAccount(
  input: { id?: string; contactId?: string; memberId?: string; balance?: number; earned?: number; revision?: number | string; tier?: { id?: string; name?: string; points?: number }; lastActivityDate?: string } = {}
): Record<string, unknown> {
  const { id = 'acc-1', contactId = 'contact-1', memberId, balance = 0, earned = balance, revision = 1, tier, lastActivityDate } = input;
  return { id, contactId, ...(memberId ? { memberId } : {}), revision, points: { balance, earned }, ...(tier ? { tier } : {}), ...(lastActivityDate ? { lastActivityDate } : {}) };
}

export function makeExtendedBooking(
  input: {
    id?: string;
    serviceId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    createdDate?: string;
    _createdDate?: string;
    paymentState?: string;
    paidAmount?: number | string;
    wixPayAmount?: number | string;
    selectedPaymentOption?: string;
    planOrderId?: string;
    payPlanOrderId?: string;
    orderPrice?: number | string;
    bookingPrice?: number | string;
    claimFieldId?: string;
    claimToken?: string;
    bookedAddOns?: Array<{ id: string; quantity?: number }>;
    contactDetails?: Record<string, unknown>;
    resource?: Record<string, unknown>;
  } = {}
): Record<string, unknown> {
  const { id = 'bk-1', serviceId = '', status = 'CONFIRMED', selectedPaymentOption, planOrderId, payPlanOrderId, orderPrice, bookingPrice, claimFieldId, claimToken, bookedAddOns, contactDetails, resource } = input;
  const startDate = input.startDate ?? (input.createdDate || input._createdDate || claimToken || bookingPrice !== undefined ? undefined : '2026-10-01T10:00:00.000Z');
  const endDate = input.endDate ?? (input.startDate === undefined && startDate ? '2026-10-01T11:00:00.000Z' : undefined);
  const paymentDetails: Record<string, unknown> = {};
  if (input.paymentState) paymentDetails.state = input.paymentState;
  if (payPlanOrderId ?? planOrderId) paymentDetails.planOrderId = payPlanOrderId ?? planOrderId;
  if (input.paidAmount !== undefined) paymentDetails.balance = { finalPrice: { amount: String(input.paidAmount) } };
  if (input.wixPayAmount !== undefined) paymentDetails.wixPayDetails = { orderAmount: String(input.wixPayAmount) };
  const order: Record<string, unknown> = {};
  if (orderPrice !== undefined) order.totalPrice = { amount: String(orderPrice) };
  if (bookingPrice !== undefined) order.bookingPrice = { amount: String(bookingPrice) };
  return {
    ...(Object.keys(order).length > 0 ? { order } : {}),
    booking: {
      id, status,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(input.createdDate ? { createdDate: input.createdDate } : {}),
      ...(input._createdDate ? { _createdDate: input._createdDate } : {}),
      ...(selectedPaymentOption ? { selectedPaymentOption } : {}),
      ...(contactDetails ? { contactDetails } : {}),
      bookedEntity: { slot: { serviceId, ...(startDate ? { startDate } : {}), ...(endDate ? { endDate } : {}), ...(resource ? { resource } : {}) }, ...(planOrderId ? { planOrderId } : {}) },
      ...(Object.keys(paymentDetails).length > 0 ? { paymentDetails } : {}),
      ...(bookedAddOns ? { bookedAddOns } : {}),
      ...(claimToken && claimFieldId ? { additionalFields: [{ id: claimFieldId, value: claimToken }] } : {}),
    },
  };
}

export function makeOrderEvent(overrides: Partial<WixOrderWebhookEvent> = {}): WixOrderWebhookEvent {
  return { eventType: 'order_paid', orderId: 'order-1', contactId: 'contact-1', appliedCouponCodes: [], hasAnyDiscount: false, lineItems: [], ...overrides };
}

export function makeGoogleReview(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { author_name: 'Ari', rating: 5, relative_time_description: 'a day ago', text: 'Great flight simulator experience.', time: Date.parse('2026-11-01T10:00:00Z') / 1000, language: 'en', original_language: 'en', translated: false, ...overrides };
}

export function makeFakeBrowser(initialStorage: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initialStorage));
  const events = createFakeEventTarget<Event | undefined>();
  const sessionStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
  };
  const window = {
    location: { href: 'https://simdream.co.il/dashboard', origin: 'https://simdream.co.il', assign: vi.fn() },
    sessionStorage,
    addEventListener: events.addEventListener,
    removeEventListener: events.removeEventListener,
    dispatchEvent: vi.fn((event: Event) => {
      events.dispatch(event.type, event);
      return true;
    }),
  };
  return { store, listeners: events.listeners, sessionStorage, window };
}
