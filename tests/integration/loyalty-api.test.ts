import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { exportSPKI, generateKeyPair } from 'jose';
import type { VerifiedMemberIdentity } from '@/lib/utils';
import { verifyPromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { WIX_GIFT_CERTIFICATE_PRODUCT_IDS, wixServiceIdFor } from '@/lib/wix/catalog';
import { formatLoyaltyHoldDescription, LOYALTY_HOLD_TTL_MS } from '@/lib/wix/loyalty-hold-reconcile';
import { issueWingmanReferralCode } from '@/lib/wix/loyalty-referral-token';
import { loadApp, type LoadAppOptions } from '../support/app';
import { apiRequest, bearer, readJson, TEST_ORIGIN } from '../support/http';
import {
  LOYALTY_CLAIM_FIELD_ID as CLAIM_FIELD_ID,
  LOYALTY_DEFAULT_APP_ID as WEBHOOK_APP_ID,
  expectedGcTag,
  healthRouter,
  makePricingProviderEnv,
  mkLoyaltyClaim,
  resetLoyaltyTestCachesDynamic,
  signOrderWebhook,
  wingmanOrder,
} from '../unit/_support/loyalty-fixtures';
import {
  createWixMockRouter,
  jsonResponse,
  makeLoyaltyAccount,
  MANAGED_WIX_TEST_ENV,
  signCliOrderWebhook,
  stubManagedWixEnv,
  stubNoopFetch,
  type WixMockRouterConfig,
} from '../unit/_support/wix-mock-harness';
import { stubFetchRoutes, stubFetchSequence } from '../unit/_support/fetch-stub';

const PRIVATE_NO_STORE = 'private, no-store';
const CLAIM_SECRET = 'crew-club-integration-secret-longer-than-thirty-two-bytes';
const REFERRAL_SECRET = 'crew-club-phase2-referral-secret-exceeding-32-bytes-len';
const CRON_SECRET = 'crew-club-cron-secret-that-exceeds-thirty-two-bytes-length';
const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;

const PRICING_PROVIDER_ENV = makePricingProviderEnv({ claimSecret: CLAIM_SECRET });
const LOYALTY_MEMBERS: Record<string, VerifiedMemberIdentity> = {
  'tok-captain': { id: 'member-captain-1', contactId: 'contact-captain-1', email: 'captain@pilots.test', emailVerified: true, fullName: 'Captain Dana' },
  'tok-nocontact': { id: 'member-no-contact', email: 'nocontact@pilots.test', emailVerified: true, fullName: 'No Contact' },
  'tok-unverified': { id: 'member-unverified', contactId: 'contact-unverified', email: 'unverified@pilots.test', emailVerified: false },
};
const VALID_OFFPEAK_CLAIM = { packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', redeemIls: 200, email: 'captain@pilots.test', phone: '050-1234567' };
const VALID_UPGRADE_CLAIM = { packageId: 'pkg-ultimate-90', flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'offpeak_plus_30m', email: 'captain@pilots.test', phone: '050-1234567' };
const CROSS_ORIGIN_HEADERS = { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' };
const REWARDS_PAYLOAD = {
  rewards: [
    { id: 'rwd-int-flight-200', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } } },
    { id: 'rwd-int-plan-800', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'pricingPlans' }, fixedAmount: { amount: 800 } } },
  ],
};

let webhookPrivateKey: CryptoKey;
let webhookPublicPem: string;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  webhookPrivateKey = pair.privateKey;
  webhookPublicPem = await exportSPKI(pair.publicKey);
});

async function loadSharedApp(options: Omit<LoadAppOptions, 'reuseModules'> = {}) {
  vi.unstubAllEnvs();
  const app = await loadApp({ ...options, reuseModules: true });
  await resetLoyaltyTestCachesDynamic();
  return app;
}

const loadLoyaltyApp = (
  extraEnv: Record<string, string> = {},
  options: Omit<LoadAppOptions, 'reuseModules' | 'env'> = {}
) =>
  loadSharedApp({
    members: LOYALTY_MEMBERS,
    ...options,
    env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', ...extraEnv },
  });

const muteConsoleError = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);

const webhookEnv = (extra: Record<string, string> = {}): Record<string, string> => ({
  ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true',
  WIX_LOYALTY_WEBHOOK_APP_ID: WEBHOOK_APP_ID, WIX_LOYALTY_WEBHOOK_PUBLIC_KEY: webhookPublicPem, ...extra,
});
const signWh = (data: Record<string, unknown>) => signOrderWebhook(data, webhookPrivateKey, { aud: WEBHOOK_APP_ID });

async function loadRouteHandler(path: string): Promise<(req: Request) => Promise<Response>> {
  switch (path) {
    case '/api/loyalty/account': return (await import('@/app/api/loyalty/account/route')).GET;
    case '/api/loyalty/convert-coupon': return (await import('@/app/api/loyalty/convert-coupon/route')).POST;
    case '/api/wix/loyalty/claim': return (await import('@/app/api/wix/loyalty/claim/route')).POST;
    case '/api/wix/loyalty/webhooks/order-paid': return (await import('@/app/api/wix/loyalty/webhooks/order-paid/route')).POST;
    case '/api/wix/loyalty/webhooks/order-reversed': return (await import('@/app/api/wix/loyalty/webhooks/order-reversed/route')).POST;
    case '/api/wix/loyalty/reconcile-holds': return (await import('@/app/api/wix/loyalty/reconcile-holds/route')).POST;
    case '/api/loyalty/referral': return (await import('@/app/api/loyalty/referral/route')).GET;
    case '/api/loyalty/referral/claim': return (await import('@/app/api/loyalty/referral/claim/route')).POST;
    case '/api/wix/loyalty/referrals/settle': return (await import('@/app/api/wix/loyalty/referrals/settle/route')).POST;
    case '/api/wix/loyalty/sweep': return (await import('@/app/api/wix/loyalty/sweep/route')).POST;
    case '/api/wix/loyalty/health': return (await import('@/app/api/wix/loyalty/health/route')).GET;
    case '/api/loyalty/convert-gift-card': return (await import('@/app/api/loyalty/convert-gift-card/route')).POST;
    case '/api/loyalty/claim-social': return (await import('@/app/api/loyalty/claim-social/route')).POST;
    case '/api/loyalty/guest-benefits': return (await import('@/app/api/loyalty/guest-benefits/route')).POST;
    default: throw new Error(`Unknown route: ${path}`);
  }
}

async function postLoyalty<T = Record<string, unknown>>(
  path: string,
  body?: unknown,
  tokenOrHeaders: string | Record<string, string> = {}
) {
  const handler = await loadRouteHandler(path);
  const hdrs = typeof tokenOrHeaders === 'string' ? bearer(tokenOrHeaders) : tokenOrHeaders;
  return readJson<T>(await handler(apiRequest(path, { method: 'POST', ...(body !== undefined ? { body } : {}), headers: { origin: TEST_ORIGIN, ...hdrs } })));
}

async function getLoyalty<T = Record<string, unknown>>(path: string, token = 'tok-captain') {
  const handler = await loadRouteHandler(path.split('?')[0]!);
  return readJson<T>(await handler(apiRequest(path, { headers: bearer(token) })));
}

function mountMemberLoyalty(overrides: WixMockRouterConfig = {}, accOverrides: Parameters<typeof makeLoyaltyAccount>[0] = {}) {
  return createWixMockRouter({
    loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', contactId: 'contact-captain-1', revision: 3, balance: 2500, ...accOverrides }),
    loyaltyTransactions: [], extendedBookings: [], pricingPlanOrders: [],
    loyaltyMyCoupons: { loyaltyCoupons: [] }, loyaltyCouponsQuery: [], loyaltyRewards: REWARDS_PAYLOAD,
    ...overrides,
  });
}

const MOCKED_MODULES = [
  '@/lib/auth/request-auth', '@/lib/wix/loyalty', '@/lib/wix/loyalty-coupon-convert',
  '@/lib/wix/loyalty-gift-card-convert', '@/lib/wix/loyalty-health', '@/lib/wix/loyalty-hold-reconcile',
  '@/lib/wix/loyalty-referral', '@/lib/wix/loyalty-settlement', '@/lib/wix/wix-referral-program', '@/lib/wix/birthday-pricing-server',
];

afterEach(async () => {
  await resetLoyaltyTestCachesDynamic();
  for (const mod of MOCKED_MODULES) vi.doUnmock(mod);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// 1. Shared Security, Flag, Content-Type & Rate-Limit Matrices
describe('Loyalty API shared security, flag, validation & rate-limit contracts', () => {
  it.each([
    ['/api/loyalty/convert-coupon', { amountIls: 100 }], ['/api/wix/loyalty/claim', VALID_OFFPEAK_CLAIM],
    ['/api/wix/loyalty/reconcile-holds', {}], ['/api/loyalty/referral/claim', { referralCode: 'x', friendEmail: 'f@test.com', friendPhone: '052-111-2233' }],
    ['/api/loyalty/convert-gift-card', { amountIls: 200 }], ['/api/loyalty/claim-social', { channel: 'youtube' }], ['/api/loyalty/guest-benefits', { email: 'pilot@example.com' }],
  ])('blocks cross-origin CSRF on POST %s with 403 + private, no-store', async (path, body) => {
    await loadLoyaltyApp({ ...PRICING_PROVIDER_ENV, WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET, WIX_LOYALTY_CRON_SECRET: CRON_SECRET });
    const handler = await loadRouteHandler(path);
    const res = await readJson<{ error: string }>(await handler(apiRequest(path, { method: 'POST', body, headers: CROSS_ORIGIN_HEADERS })));
    expect(res.status).toBe(403);
    expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it.each([
    { path: '/api/loyalty/account', method: 'GET' as const, body: undefined, checkCopy: false },
    { path: '/api/loyalty/convert-coupon', method: 'POST' as const, body: { amountIls: 200 }, checkCopy: true },
    { path: '/api/wix/loyalty/claim', method: 'POST' as const, body: VALID_OFFPEAK_CLAIM, checkCopy: true },
    { path: '/api/wix/loyalty/reconcile-holds', method: 'POST' as const, body: undefined, checkCopy: false },
    { path: '/api/loyalty/referral', method: 'GET' as const, body: undefined, checkCopy: false },
    { path: '/api/loyalty/convert-gift-card', method: 'POST' as const, body: { amountIls: 200 }, checkCopy: false },
  ])('enforces member auth (401/403 + Flight Points copy) on $method $path', async ({ path, method, body, checkCopy }) => {
    await loadLoyaltyApp({ ...PRICING_PROVIDER_ENV, WIX_LOYALTY_CRON_SECRET: CRON_SECRET });
    const handler = await loadRouteHandler(path);
    const originHeaders: Record<string, string> = method === 'POST' ? { origin: TEST_ORIGIN } : {};
    const unauth = await readJson<{ error: string }>(await handler(apiRequest(path, { method, ...(body ? { body } : {}), headers: originHeaders })));
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    if (path === '/api/wix/loyalty/reconcile-holds') expect((await handler(apiRequest(path, { method, headers: { ...originHeaders, authorization: 'Basic abc' } }))).status).toBe(401);
    const unverified = await readJson<{ error: string }>(await handler(apiRequest(path, { method, ...(body ? { body } : {}), headers: { ...originHeaders, ...bearer('tok-unverified') } })));
    expect(unverified.status).toBe(403);
    expect(unverified.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    if (checkCopy) { expect(unverified.body.error).toContain('Flight Points'); expect(unverified.body.error).not.toContain('Flight Credits'); }
  });

  it.each<{ path: string; method: 'GET' | 'POST'; env: Record<string, string>; headers?: Record<string, string>; body?: Record<string, unknown>; rawBody?: string; expectedStatus: number; expectedBody?: Record<string, unknown> }>([
    { path: '/api/loyalty/account', method: 'GET', env: { WIX_LOYALTY_ENABLED: 'false' }, headers: bearer('tok-captain'), expectedStatus: 200, expectedBody: { enabled: false } },
    { path: '/api/loyalty/referral', method: 'GET', env: { WIX_LOYALTY_ENABLED: 'false' }, headers: bearer('tok-captain'), expectedStatus: 200, expectedBody: { enabled: false } },
    { path: '/api/loyalty/guest-benefits', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false' }, headers: { origin: TEST_ORIGIN }, body: { email: 'pilot@example.com' }, expectedStatus: 200, expectedBody: { hasBenefits: false, benefitKinds: [] } },
    { path: '/api/loyalty/convert-coupon', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, body: { amountIls: 200 }, expectedStatus: 503 },
    { path: '/api/wix/loyalty/claim', method: 'POST', env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'false' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, body: VALID_OFFPEAK_CLAIM, expectedStatus: 503 },
    { path: '/api/wix/loyalty/claim', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'true', WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'false' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, body: VALID_OFFPEAK_CLAIM, expectedStatus: 503 },
    { path: '/api/wix/loyalty/webhooks/order-paid', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false' }, rawBody: 'jwt', expectedStatus: 503 },
    { path: '/api/wix/loyalty/webhooks/order-paid', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_WEBHOOK_APP_ID: '', WIX_LOYALTY_WEBHOOK_PUBLIC_KEY: '', WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: '', WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: '', WIX_BIRTHDAY_CLAIM_SECRET: '' }, rawBody: 'jwt', expectedStatus: 503 },
    { path: '/api/wix/loyalty/webhooks/order-reversed', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false' }, rawBody: 'jwt', expectedStatus: 503 },
    { path: '/api/wix/loyalty/reconcile-holds', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: bearer(CRON_SECRET), body: { contactId: 'contact-target-99' }, expectedStatus: 503 },
    { path: '/api/wix/loyalty/reconcile-holds', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, expectedStatus: 503 },
    { path: '/api/loyalty/referral/claim', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET }, headers: { origin: TEST_ORIGIN }, body: { referralCode: 'CREW-REF-x', friendEmail: 'f@test.com', friendPhone: '052-111-2233' }, expectedStatus: 503 },
    { path: '/api/loyalty/referral/claim', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: '', WIX_BIRTHDAY_CLAIM_SECRET: '' }, headers: { origin: TEST_ORIGIN }, body: { referralCode: 'CREW-REF-x', friendEmail: 'f@test.com', friendPhone: '052-111-2233' }, expectedStatus: 503 },
    { path: '/api/wix/loyalty/referrals/settle', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: bearer(CRON_SECRET), expectedStatus: 503 },
    { path: '/api/wix/loyalty/referrals/settle', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: '' }, headers: bearer(CRON_SECRET), expectedStatus: 503 },
    { path: '/api/wix/loyalty/sweep', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: bearer(CRON_SECRET), expectedStatus: 503 },
    { path: '/api/wix/loyalty/sweep', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: '' }, headers: bearer(CRON_SECRET), expectedStatus: 503 },
    { path: '/api/wix/loyalty/health', method: 'GET', env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: '' }, headers: bearer(CRON_SECRET), expectedStatus: 503 },
    { path: '/api/loyalty/convert-gift-card', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, body: { amountIls: 200 }, expectedStatus: 503 },
  ])('handles feature-flag/unconfigured fail-closed behavior on $method $path -> $expectedStatus', async ({ path, method, env, headers, body, rawBody, expectedStatus, expectedBody }) => {
    await loadSharedApp({ members: LOYALTY_MEMBERS, env });
    const handler = await loadRouteHandler(path);
    const res = await readJson<Record<string, unknown>>(await handler(apiRequest(path, { method, headers, ...(rawBody !== undefined ? { rawBody } : body !== undefined ? { body } : {}) })));
    expect(res.status).toBe(expectedStatus);
    expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    if (expectedBody) expect(res.body).toEqual(expectedBody);
  });

  it.each([
    { path: '/api/loyalty/convert-coupon', headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, checkBadJson: true },
    { path: '/api/wix/loyalty/claim', headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, checkBadJson: false },
    { path: '/api/wix/loyalty/reconcile-holds', headers: bearer(CRON_SECRET), checkBadJson: false },
    { path: '/api/loyalty/referral/claim', headers: { origin: TEST_ORIGIN }, checkBadJson: false },
    { path: '/api/loyalty/convert-gift-card', headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, checkBadJson: true },
    { path: '/api/loyalty/guest-benefits', headers: { origin: TEST_ORIGIN }, checkBadJson: false },
  ])('rejects non-JSON Content-Type (415) and malformed JSON (400) on POST $path', async ({ path, headers, checkBadJson }) => {
    await loadLoyaltyApp({ ...PRICING_PROVIDER_ENV, WIX_LOYALTY_CRON_SECRET: CRON_SECRET, WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET });
    const handler = await loadRouteHandler(path);
    const nonJson = await handler(apiRequest(path, { method: 'POST', rawBody: '{}', headers: { ...headers, 'content-type': 'text/plain' } }));
    expect(nonJson.status).toBe(415);
    expect(nonJson.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    if (checkBadJson) expect((await handler(apiRequest(path, { method: 'POST', rawBody: '{bad', headers: { ...headers, 'content-type': 'application/json' } }))).status).toBe(400);
  });

  it.each<{ path: string; method: 'GET' | 'POST'; limit: number; okStatus: number; env: Record<string, string>; headers: Record<string, string>; bodyFor?: (i: number) => Record<string, unknown>; ip: string }>([
    { path: '/api/loyalty/account', method: 'GET', limit: 30, okStatus: 200, env: { WIX_LOYALTY_ENABLED: 'false' }, headers: bearer('tok-captain'), ip: '203.0.113.42' },
    { path: '/api/loyalty/convert-coupon', method: 'POST', limit: 10, okStatus: 409, env: { WIX_LOYALTY_ENABLED: 'true' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') }, bodyFor: (i) => ({ amountIls: 200, idempotencyKey: `rl-key-000${i}` }), ip: '203.0.113.55' },
    { path: '/api/wix/loyalty/claim', method: 'POST', limit: 10, okStatus: 409, env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') }, bodyFor: () => ({ ...VALID_OFFPEAK_CLAIM, email: 'nocontact@pilots.test' }), ip: '203.0.113.77' },
    { path: '/api/wix/loyalty/reconcile-holds', method: 'POST', limit: 15, okStatus: 200, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') }, ip: '203.0.113.88' },
    { path: '/api/loyalty/referral', method: 'GET', limit: 30, okStatus: 200, env: { WIX_LOYALTY_ENABLED: 'false' }, headers: bearer('tok-captain'), ip: '203.0.113.101' },
    { path: '/api/loyalty/referral/claim', method: 'POST', limit: 10, okStatus: 400, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET }, headers: { origin: TEST_ORIGIN }, bodyFor: () => ({ referralCode: '', friendEmail: 'bad', friendPhone: '12' }), ip: '203.0.113.102' },
    { path: '/api/wix/loyalty/referrals/settle', method: 'POST', limit: 15, okStatus: 401, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: {}, ip: '203.0.113.103' },
    { path: '/api/wix/loyalty/sweep', method: 'POST', limit: 15, okStatus: 401, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: {}, ip: '203.0.113.105' },
    { path: '/api/wix/loyalty/health', method: 'GET', limit: 15, okStatus: 401, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: {}, ip: '203.0.113.104' },
    { path: '/api/loyalty/convert-gift-card', method: 'POST', limit: 10, okStatus: 409, env: { WIX_LOYALTY_ENABLED: 'true' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') }, bodyFor: (i) => ({ amountIls: 200, idempotencyKey: `gc-throttle-${i}` }), ip: '203.0.113.190' },
    { path: '/api/loyalty/guest-benefits', method: 'POST', limit: 12, okStatus: 400, env: { WIX_LOYALTY_ENABLED: 'true' }, headers: { origin: TEST_ORIGIN }, bodyFor: () => ({}), ip: '203.0.113.240' },
  ])('enforces per-IP rate limit (429 + Retry-After after $limit) on $method $path', async ({ path, method, limit, okStatus, env, headers, bodyFor, ip }) => {
    await loadSharedApp({ members: LOYALTY_MEMBERS, env });
    const handler = await loadRouteHandler(path);
    const rlHeaders: Record<string, string> = { ...headers, 'x-forwarded-for': ip };
    for (let i = 0; i < limit; i += 1) expect((await handler(apiRequest(path, { method, ...(bodyFor ? { body: bodyFor(i) } : {}), headers: rlHeaders }))).status).toBe(okStatus);
    const throttled = await readJson<{ error: string }>(await handler(apiRequest(path, { method, ...(bodyFor ? { body: bodyFor(limit) } : {}), headers: rlHeaders })));
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(throttled.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it.each([['/api/wix/loyalty/referrals/settle', 'POST'], ['/api/wix/loyalty/sweep', 'POST'], ['/api/wix/loyalty/health', 'GET']] as const)('rejects invalid cron secrets (401) on %s %s', async (path, method) => {
    await loadLoyaltyApp({ WIX_LOYALTY_CRON_SECRET: CRON_SECRET });
    const handler = await loadRouteHandler(path);
    for (const headers of [{}, { authorization: 'Basic abc' }, { authorization: 'Bearer    ' }, bearer('wrong-cron-secret-that-is-also-at-least-32-bytes')]) {
      const res = await readJson<{ error: string }>(await handler(apiRequest(path, { method, headers })));
      expect(res.status).toBe(401);
      expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    }
  });
});

// 2. GET /api/loyalty/account & GET /api/offers/capabilities
describe('GET /api/loyalty/account & GET /api/offers/capabilities', () => {
  it('returns snapshot, combined ?include=referral,vouchers (single account query + graceful degradation), and 503 on error', async () => {
    await loadLoyaltyApp({ WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET });
    const fiveDaysAgoIso = new Date(Date.now() - 5 * 86_400_000).toISOString();

    mountMemberLoyalty({
      loyaltyTransactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-1]', createdDate: '2026-10-20T10:00:00Z' },
        { id: 't2', transactionType: 'EARN', amount: 120, description: 'Crew Club flight earn [order:ord-2]', createdDate: '2026-09-15T10:00:00Z' },
      ],
    }, { id: 'acc-1', balance: 240, earned: 360 });
    const ok = await getLoyalty('/api/loyalty/account');
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toMatchObject({ enabled: true, accountId: 'acc-1', balanceIls: 240, totalEarnedIls: 360, qualifyingFlights24m: 2, withinCurrencyWindow: true, rank: { id: 'first_officer' }, nextRank: { id: 'captain' } });

    await resetLoyaltyTestCachesDynamic();
    const wixComb = mountMemberLoyalty({ loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-comb-1]', createdDate: '2026-10-10T10:00:00Z' }], giftCardsGet: [], ordersSearch: [] }, { id: 'acc-comb', balance: 180, earned: 180 });
    const comb = await getLoyalty('/api/loyalty/account?include=referral');
    expect(comb.status).toBe(200);
    expect(wixComb.callsFor('/loyalty-accounts/v1/accounts/query')).toHaveLength(1);
    expect(comb.body).toMatchObject({ enabled: true, accountId: 'acc-comb', balanceIls: 180, referral: { unlocked: true, annualRewardedCount: 0, pendingCount: 0 } });
    expect(String((comb.body.referral as Record<string, unknown>).referralCode)).toMatch(/^CREW-REF-/);

    await resetLoyaltyTestCachesDynamic();
    mountMemberLoyalty({
      inMemoryCms: [{
        id: 'giftcert_ord-wallet-1_0_0',
        data: {
          orderId: 'ord-wallet-1', orderNumber: '10777', code: 'SDGC-60-WALLET01',
          instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED',
          customerContactId: 'contact-captain-1', customerEmail: 'captain@pilots.test',
          discountIls: 690, claimedAt: fiveDaysAgoIso,
          notes: 'couponId:cpn-gc-w1;pkg:pkg-captain-60;dur:60;design:gold;hide:1;emailSent:1',
        },
      }],
      loyaltyTransactions: [{ id: 't-earn', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-v-1]', createdDate: '2026-10-10T10:00:00Z' }, { id: 't-gc', transactionType: 'ADJUST', amount: -200, description: 'Friend Gift Card ₪200 [gc-conv:123456abcdef]', createdDate: fiveDaysAgoIso }],
      giftCardsQuery: [], ordersSearch: [],
      referrals: { referringCustomer: { id: 'rc-int-1', contactId: 'contact-captain-1', referralCode: 'zu9EAVVQPYDi' } },
      loyaltyMyCoupons: { loyaltyCoupons: [{ id: 'lc-1', status: 'ACTIVE', rewardName: 'Flight Voucher ₪200', createdDate: '2026-10-25T10:00:00Z', couponReference: { code: 'WIX-VCH-1', specification: { moneyOffAmount: 200, scope: { namespace: 'bookings' } } } }] },
      giftCardsGet: [{ id: 'gc-acc-1', codeSuffix: '4455', initialValue: { amount: '200' }, balance: { amount: '200' }, createdDate: fiveDaysAgoIso, notificationInfo: { recipient: { email: 'friend@test.io', name: 'Dana' }, sender: { email: 'captain@pilots.test', name: 'Captain Dana' } } }],
    }, { id: 'acc-v', balance: 300, earned: 500 });
    expect((await getLoyalty('/api/loyalty/account?include=referral,vouchers')).body).toMatchObject({
      enabled: true, accountId: 'acc-v', referral: { unlocked: true, referralCode: 'zu9EAVVQPYDi' },
      giftCertificates: [{ id: 'giftcert_ord-wallet-1_0_0', code: 'SDGC-60-WALLET01', packageId: 'pkg-captain-60', durationMinutes: 60, status: 'ISSUED', orderNumber: '10777' }],
      vouchers: [
        { id: 'giftcert_ord-wallet-1_0_0', code: 'SDGC-60-WALLET01', amountIls: 690, scope: 'flight', status: 'ACTIVE' },
        { id: 'lc-1', code: 'WIX-VCH-1', amountIls: 200, scope: 'flight', status: 'ACTIVE' },
      ],
      giftCards: [{ id: 'gc-acc-1', codeSuffix: '4455', initialValueIls: 200, balanceIls: 200, recipientEmail: 'friend@test.io', recipientName: 'Dana', disabled: false }],
    });

    // Fix #11: giftCards & giftCertificates MUST start concurrently with resolveMemberCrewClubSnapshot (never blocked behind snapshot)
    await resetLoyaltyTestCachesDynamic();
    let releaseAccount!: () => void;
    const accountGate = new Promise<void>((resolve) => { releaseAccount = resolve; });
    let sawGiftCards = false;
    let sawGiftCerts = false;
    const maybeRelease = () => { if (sawGiftCards && sawGiftCerts) releaseAccount(); };
    mountMemberLoyalty({
      loyaltyAccount: async () => {
        await accountGate;
        return { loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-par', contactId: 'contact-captain-1', revision: 1, balance: 100 })] };
      },
      giftCardsGet: () => { sawGiftCards = true; maybeRelease(); return { giftCards: [] }; },
      cmsQuery: () => { sawGiftCerts = true; maybeRelease(); return { dataItems: [] }; },
    });
    const parallelRes = await getLoyalty('/api/loyalty/account?include=vouchers');
    expect(parallelRes.status).toBe(200);
    expect(sawGiftCards).toBe(true);
    expect(sawGiftCerts).toBe(true);

    await resetLoyaltyTestCachesDynamic();
    mountMemberLoyalty({ fallback: () => jsonResponse({ error: 'sub-service down' }, 500) }, { id: 'acc-v', balance: 300, earned: 500 });
    expect(await getLoyalty('/api/loyalty/account?include=referral,vouchers')).toMatchObject({ status: 200, body: { vouchers: [], giftCards: [] } });

    muteConsoleError();
    createWixMockRouter({ fallback: () => jsonResponse({ error: 'down' }, 500), oauthToken: jsonResponse({ error: 'down' }, 500) });
    await resetLoyaltyTestCachesDynamic();
    const fail = await getLoyalty('/api/loyalty/account');
    expect(fail.status).toBe(503);
    expect(fail.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it.each([
    { label: 'all off', env: {}, expected: { birthdayDiscountEnforceable: false, wixBirthdayPricingProviderEnabled: false, wixLoyaltyEnabled: false } },
    { label: 'avail + pricing on, loyalty off', env: { ...PRICING_PROVIDER_ENV, NEXT_PUBLIC_WIX_CLIENT_ID: 'v', WIX_AVAILABILITY_ADAPTER_ENABLED: 'true', WIX_LOYALTY_ENABLED: 'false' }, expected: { birthdayDiscountEnforceable: true, wixBirthdayPricingProviderEnabled: true, wixLoyaltyEnabled: false } },
    { label: 'loyalty on, avail off', env: { ...PRICING_PROVIDER_ENV, NEXT_PUBLIC_WIX_CLIENT_ID: 'v', WIX_AVAILABILITY_ADAPTER_ENABLED: 'false', WIX_LOYALTY_ENABLED: 'true' }, expected: { birthdayDiscountEnforceable: false, wixBirthdayPricingProviderEnabled: false, wixLoyaltyEnabled: false } },
    { label: 'all three on', env: { ...PRICING_PROVIDER_ENV, NEXT_PUBLIC_WIX_CLIENT_ID: 'v', WIX_AVAILABILITY_ADAPTER_ENABLED: 'true', WIX_LOYALTY_ENABLED: 'true' }, expected: { birthdayDiscountEnforceable: true, wixBirthdayPricingProviderEnabled: true, wixLoyaltyEnabled: true } },
  ])('GET /api/offers/capabilities ($label)', async ({ env, expected }) => {
    await loadSharedApp({ env });
    const { GET } = await import('@/app/api/offers/capabilities/route');
    expect(await readJson(await GET())).toMatchObject({ status: 200, body: expected });
  });
});

// 3. POST /api/loyalty/convert-coupon & POST /api/wix/loyalty/claim
describe('POST /api/loyalty/convert-coupon & POST /api/wix/loyalty/claim', () => {
  it('convert-coupon validates inputs (400/409), converts flight/rank-resolved/plan vouchers (200), and handles duplicates/low-balance/503', async () => {
    const app = await loadLoyaltyApp();
    const P = '/api/loyalty/convert-coupon';

    for (const invalid of [
      { amountIls: 200 }, { scope: 'flight', amountIls: 200, idempotencyKey: '   ' }, { scope: 'flight', amountIls: 200, idempotencyKey: 'short' },
      { amountIls: 25, idempotencyKey: 'valid-key-0001' }, { amountIls: 75, idempotencyKey: 'valid-key-0002' }, { amountIls: 300, idempotencyKey: 'valid-key-0003' },
      { scope: 'flight', amountIls: 75, idempotencyKey: 'valid-key-0004' }, { scope: 'flight', amountIls: 300, idempotencyKey: 'valid-key-0005' },
      { scope: 'flight', amountIls: 800, idempotencyKey: 'valid-key-0006' }, { scope: 'plan', amountIls: 100, idempotencyKey: 'valid-key-0007' },
      { scope: 'plan', amountIls: 500, idempotencyKey: 'valid-key-0008' }, { scope: 'other', amountIls: 200, idempotencyKey: 'valid-key-0009' },
    ]) expect((await postLoyalty(P, invalid, 'tok-captain')).status, JSON.stringify(invalid)).toBe(400);
    expect((await postLoyalty(P, { amountIls: 200, idempotencyKey: 'nocontact-key-1' }, 'tok-nocontact')).status).toBe(409);

    await app.resetRateLimits();
    const wixFlight = mountMemberLoyalty({ loyaltyRedeemCoupon: { coupon: { id: 'cpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200' } } } }, { tier: { name: 'Fleet Captain' } });
    const ok = await postLoyalty(P, { amountIls: 200, idempotencyKey: 'convert-req-001' }, 'tok-captain');
    expect(ok).toMatchObject({ status: 200, body: { id: 'cpn-200', code: 'WIX-FLT200', scope: 'flight', amountIls: 200, pointsSpent: 1800, minOrderIls: 450, remainingBalanceIls: 700 } });
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(wixFlight.callsFor('/redeem-my-coupon')[0]).toMatchObject({ headers: { authorization: 'Bearer tok-captain' }, body: { rewardId: 'rwd-int-flight-200' } });

    let snapshotFail = false;
    mountMemberLoyalty({
      extendedBookings: () => (snapshotFail ? jsonResponse({ message: 'err' }, 500) : jsonResponse({ extendedBookings: [] })),
      loyaltyRedeemCoupon: { coupon: { id: 'cpn-50', status: 'ACTIVE', couponReference: { code: 'WIX-FLT50', specification: { moneyOffAmount: 50 } } } },
    }, { balance: 1200 });
    for (const [key, fail] of [['rank-res-key-01', false], ['rank-res-key-02', true]] as const) {
      snapshotFail = fail;
      expect(await postLoyalty(P, { scope: 'flight', idempotencyKey: key }, 'tok-captain')).toMatchObject({ status: 200, body: { code: 'WIX-FLT50', amountIls: 50, pointsSpent: 600 } });
    }

    const wixTransient = mountMemberLoyalty({
      loyaltyMyCoupons: jsonResponse({ error: 'temporary outage' }, 503), loyaltyCouponsQuery: jsonResponse({ error: 'temporary outage' }, 503),
      loyaltyRedeemCoupon: () => { throw new Error('must not mint'); }, loyaltyCouponsCreate: () => { throw new Error('must not mint'); },
    }, { balance: 1200 });
    expect((await postLoyalty(P, { scope: 'flight', idempotencyKey: 'transient-503-01' }, 'tok-captain')).status).toBe(503);
    expect(wixTransient.callsFor('/redeem-my-coupon', 'POST')).toHaveLength(0);
    expect(wixTransient.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(0);

    const wixPlan = mountMemberLoyalty({
      loyaltyRedeemCoupon: jsonResponse({ error: 'forbidden' }, 403),
      loyaltyCouponsCreate: { coupon: { id: 'cpn-plan-800', status: 'ACTIVE', couponReference: { code: 'WIX-PLN800' } } },
    }, { revision: 4, balance: 6000, tier: { name: 'Fleet Captain' } });
    expect(await postLoyalty(P, { scope: 'plan', amountIls: 800, idempotencyKey: 'convert-plan-001' }, 'tok-captain'))
      .toMatchObject({ status: 200, body: { id: 'cpn-plan-800', code: 'WIX-PLN800', scope: 'plan', amountIls: 800, pointsSpent: 5200, minOrderIls: 2500, remainingBalanceIls: 800 } });
    expect(wixPlan.bodiesFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')[0]).toEqual({ rewardId: 'rwd-int-plan-800', loyaltyAccountId: 'acc-c' });

    await resetLoyaltyTestCachesDynamic();
    mountMemberLoyalty({
      loyaltyRewards: { rewards: [{ id: 'rwd-int-dup', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' } } }] },
      loyaltyMyCoupons: { loyaltyCoupons: [{ id: 'lc-dup', status: 'ACTIVE', rewardId: 'rwd-int-dup', createdDate: new Date(Date.now() - 5_000).toISOString(), couponReference: { code: 'WIX-DUP' } }] },
    }, { id: 'acc-1', revision: 2, tier: { name: 'Fleet Captain' } });
    expect(await postLoyalty(P, { amountIls: 200, idempotencyKey: 'retry-0001' }, 'tok-captain')).toMatchObject({ status: 409, body: { code: 'duplicate-request' } });

    mountMemberLoyalty({}, { balance: 150, tier: { name: 'Fleet Captain' } });
    expect((await postLoyalty(P, { amountIls: 200, idempotencyKey: 'insuff-key-0001' }, 'tok-captain')).status).toBe(409);
    expect((await postLoyalty(P, { scope: 'plan', amountIls: 800, idempotencyKey: 'insuff-key-0002' }, 'tok-captain')).status).toBe(409);

    await app.resetRateLimits();
    muteConsoleError();
    await resetLoyaltyTestCachesDynamic();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'boom' }, 500) });
    expect((await postLoyalty(P, { amountIls: 200, idempotencyKey: 'upstream-key-01' }, 'tok-captain')).status).toBe(503);
  });

  it('loyalty/claim validates schema/packages/caps/foreign-email, places atomic hold + signed HMAC claim, and enforces Burn Path #3 upgrades', async () => {
    const app = await loadLoyaltyApp(PRICING_PROVIDER_ENV);
    const P = '/api/wix/loyalty/claim';

    for (const bad of [
      { ...VALID_OFFPEAK_CLAIM, redeemIls: 10 }, { ...VALID_OFFPEAK_CLAIM, email: 'not-an-email' },
      { ...VALID_OFFPEAK_CLAIM, flightDate: '2026-02-30' }, { ...VALID_OFFPEAK_CLAIM, startTime: '25:00' },
      { ...VALID_OFFPEAK_CLAIM, packageId: 'pkg-unknown-999' }, { ...VALID_OFFPEAK_CLAIM, packageId: 'pkg-promo-45' },
    ]) expect((await postLoyalty(P, bad, 'tok-captain')).status).toBe(400);

    await app.resetRateLimits();
    for (const packageId of ['pkg-pro-60', 'pkg-fear-of-flying-90']) {
      expect((await postLoyalty(P, { packageId, flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'extra_jumpseat', selectedAddonIds: ['addon-extra-seat'], email: 'captain@pilots.test' }, 'tok-captain')).status).toBe(400);
    }

    const fetchMock = stubFetchRoutes([]);
    expect(await postLoyalty(P, { ...VALID_OFFPEAK_CLAIM, email: 'victim-stranger@other.test', phone: '050-9999999' }, 'tok-captain'))
      .toMatchObject({ status: 400, body: { error: 'Sign in with the same email address used for this booking to redeem Flight Points.' } });
    expect(fetchMock.spy).not.toHaveBeenCalled();

    expect((await postLoyalty(P, { ...VALID_OFFPEAK_CLAIM, email: 'nocontact@pilots.test' }, 'tok-nocontact')).status).toBe(409);
    muteConsoleError();
    stubFetchSequence([new Error('network')]);
    expect((await postLoyalty(P, VALID_OFFPEAK_CLAIM, 'tok-captain')).status).toBe(503);

    await app.resetRateLimits();
    await resetLoyaltyTestCachesDynamic();
    mountMemberLoyalty({}, { id: 'acc-low', balance: 20 });
    expect((await postLoyalty(P, VALID_OFFPEAK_CLAIM, 'tok-captain')).status).toBe(409);

    mountMemberLoyalty({}, { id: 'acc-cap', balance: 5000 });
    expect((await postLoyalty(P, { ...VALID_OFFPEAK_CLAIM, flightDate: '2026-11-18', startTime: '19:00', redeemIls: 250 }, 'tok-captain')).status).toBe(409);
    expect((await postLoyalty(P, { ...VALID_OFFPEAK_CLAIM, redeemIls: 350 }, 'tok-captain')).status).toBe(409);

    const wixOk = mountMemberLoyalty({ adjustPoints: { account: { id: 'acc-ok', revision: 10, points: { balance: 2000 } } } }, { id: 'acc-ok', revision: '9', balance: 4000 });
    const ok = await postLoyalty(P, { ...VALID_OFFPEAK_CLAIM, email: '  CAPTAIN@PILOTS.TEST ', phone: '050-9999999' }, 'tok-captain');
    expect(ok).toMatchObject({ status: 200, body: { applied: true, fieldId: CLAIM_FIELD_ID, discountIls: 200, creditsChargedIls: 2000, remainingBalanceIls: 2000 } });
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(wixOk.bodiesFor('/adjust-points')).toEqual([expect.objectContaining({ amount: -2000, revision: 9 })]);
    const verified = await verifyPromotionClaim(String(ok.body.token), CLAIM_SECRET, new Date('2026-11-01T08:00:00+02:00'));
    expect(verified).toMatchObject({ promoKind: 'loyalty', packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', discountIls: 200, discountPercent: 0 });
    expect(verified?.holdId).toBeTruthy();
    expect(verified?.identityKeys).toHaveLength(1);

    mountMemberLoyalty({ adjustPoints: jsonResponse({ error: 'hold fail' }, 500) }, { id: 'acc-ok', revision: 9, balance: 4000 });
    expect((await postLoyalty(P, VALID_OFFPEAK_CLAIM, 'tok-captain')).status).toBe(503);

    // Burn Path #3 upgrades
    await app.resetRateLimits();
    const wixUpg = mountMemberLoyalty({ adjustPoints: (c) => ({ account: { id: 'acc-upg', revision: 6, points: { balance: 1200 + (c.body as { amount: number }).amount } } }) }, { id: 'acc-upg', revision: '5', balance: 1200 });
    const upgOk = await postLoyalty(P, VALID_UPGRADE_CLAIM, 'tok-captain');
    expect(upgOk).toMatchObject({ status: 200, body: { applied: true, fieldId: CLAIM_FIELD_ID, discountIls: 200, creditsChargedIls: 900, upgradeId: 'offpeak_plus_30m', remainingBalanceIls: 300 } });
    expect(wixUpg.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-900]);
    expect(await verifyPromotionClaim(String(upgOk.body.token), CLAIM_SECRET, new Date('2026-11-01T08:00:00+02:00'))).toMatchObject({ promoKind: 'loyalty', packageId: 'pkg-ultimate-90', discountIls: 200, upgradeId: 'offpeak_plus_30m' });

    expect((await postLoyalty(P, { ...VALID_UPGRADE_CLAIM, flightDate: '2026-11-18', startTime: '19:00' }, 'tok-captain')).status).toBe(400);
    expect((await postLoyalty(P, { ...VALID_UPGRADE_CLAIM, packageId: 'pkg-captain-60' }, 'tok-captain')).status).toBe(400);
    mountMemberLoyalty({}, { id: 'acc-low', balance: 899 });
    expect((await postLoyalty(P, VALID_UPGRADE_CLAIM, 'tok-captain')).status).toBe(409);

    await app.resetRateLimits();
    const wixAddons = mountMemberLoyalty({ adjustPoints: (c) => ({ account: { id: 'acc-addon', revision: 3, points: { balance: 2000 + (c.body as { amount: number }).amount } } }) }, { id: 'acc-addon', revision: '2', balance: 2000 });
    const basePeak = { packageId: 'pkg-captain-60', flightDate: '2026-11-18', startTime: '19:00', email: 'captain@pilots.test' };
    const baseOffpeak = { packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', email: 'captain@pilots.test' };
    for (const invalid of [
      { ...basePeak, upgradeId: 'extra_jumpseat' }, { ...basePeak, upgradeId: 'extra_jumpseat', selectedAddonIds: ['addon-cold-dark'] },
      { ...baseOffpeak, upgradeId: 'offpeak_module', selectedAddonIds: ['addon-extra-seat'] }, { ...basePeak, upgradeId: 'offpeak_module', selectedAddonIds: ['addon-cold-dark'] },
    ]) {
      const bad = await postLoyalty(P, invalid, 'tok-captain');
      expect(bad.status).toBe(400);
      expect(bad.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    }
    expect(await postLoyalty(P, { ...basePeak, upgradeId: 'extra_jumpseat', selectedAddonIds: ['addon-extra-seat'] }, 'tok-captain')).toMatchObject({ status: 200, body: { applied: true, fieldId: CLAIM_FIELD_ID, discountIls: 90, creditsChargedIls: 450, upgradeId: 'extra_jumpseat', remainingBalanceIls: 1550 } });
    expect(await postLoyalty(P, { ...baseOffpeak, upgradeId: 'offpeak_module', selectedAddonIds: ['addon-cold-dark'] }, 'tok-captain')).toMatchObject({ status: 200, body: { applied: true, fieldId: CLAIM_FIELD_ID, discountIls: 200, creditsChargedIls: 1100, upgradeId: 'offpeak_module', remainingBalanceIls: 900 } });
    await app.resetRateLimits();
    expect(await postLoyalty(P, { ...baseOffpeak, upgradeId: 'offpeak_module', selectedAddonIds: ['addon-xwind-ifr'] }, 'tok-captain')).toMatchObject({ status: 200, body: { applied: true, discountIls: 200, creditsChargedIls: 1100, upgradeId: 'offpeak_module' } });
    expect(wixAddons.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-450, -1100, -1100]);
  });
});

// 4. Webhooks (order-paid & order-reversed) + Hold Reconciliation
describe('Phase 1.5 Crew Club webhooks & hold reconciliation API routes', () => {
  it.each(['/api/wix/loyalty/webhooks/order-paid', '/api/wix/loyalty/webhooks/order-reversed'])('rejects oversized body (413) and invalid JWT (401) on POST %s', async (path) => {
    await loadLoyaltyApp(webhookEnv());
    const POST = await loadRouteHandler(path);
    for (const [rawBody, status] of [['x'.repeat(65 * 1024), 413], ['not.a.valid-jwt', 401]] as const) {
      const res = await readJson(await POST(apiRequest(path, { method: 'POST', rawBody })));
      expect(res.status).toBe(status);
      expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    }
  });

  it('order-paid & order-reversed settle RS256 and CLI HMAC events, ignore wrong/partial eventTypes, and return 503 on error', async () => {
    await loadLoyaltyApp(webhookEnv());
    const postPaid = await loadRouteHandler('/api/wix/loyalty/webhooks/order-paid');
    const postRev = await loadRouteHandler('/api/wix/loyalty/webhooks/order-reversed');
    const callRaw = async (fn: (r: Request) => Promise<Response>, path: string, rawBody: string, headers?: Record<string, string>) =>
      readJson(await fn(apiRequest(path, { method: 'POST', rawBody, ...(headers ? { headers } : {}) })));

    createWixMockRouter({
      loyaltyAccount: null, loyaltyAccountCreate: { account: { id: 'acc-wh-1', contactId: 'contact-wh-1', revision: 1, points: { balance: 0 } } },
      extendedBookings: [], pricingPlanOrders: [], earnPoints: { account: { id: 'acc-wh-1', revision: 2, points: { balance: 690 } } },
    });
    const earnJwt = await signWh({ eventType: 'ORDER_PAID', entity: { id: 'ord-wh-earn-1', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] } });
    const earnRes = await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', earnJwt);
    expect(earnRes).toMatchObject({ status: 200, body: { action: 'earned', earnedIls: 690, newBalanceIls: 690, accountId: 'acc-wh-1' } });
    expect(earnRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    const holdTok = await mkLoyaltyClaim({ holdId: 'hold-wh-1', flightDate: '2026-11-10', secret: CLAIM_SECRET, now: new Date(Date.now() - 3_600_000) });
    expect((await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', await signWh({ eventType: 'ORDER_PAID', entity: { id: 'ord-wh-hold-1', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { customFields: [{ id: CLAIM_FIELD_ID, value: holdTok }] } }, quantity: 1, price: 540 }] } }))).body).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-wh-1', discountIls: 150 });
    expect((await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', await signWh({ eventType: 'ORDER_PAID', entity: { id: 'ord-wh-disc-1', buyerInfo: { contactId: 'contact-wh-1' }, appliedDiscounts: [{ coupon: { code: 'SAVE15' } }], lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 586 }] } }))).body).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    const revTok = await mkLoyaltyClaim({ holdId: 'hold-rev-int', discountIls: 100, flightDate: '2026-11-10', secret: CLAIM_SECRET, now: new Date(Date.now() - 3_600_000) });
    let bal = 200; let rev = 2;
    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-rev-int', contactId: 'contact-wh-1', revision: rev, balance: bal })] }),
      loyaltyTransactions: [{ id: 'tx-e1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-rev-int-1]', createdDate: '2026-10-25T10:00:00Z' }],
      adjustPoints: (c) => { bal += (c.body as { amount: number }).amount; rev += 1; return { account: { id: 'acc-rev-int', revision: rev, points: { balance: bal } } }; },
    });
    const reverseJwt = await signWh({ eventType: 'ORDER_REFUNDED', entity: { id: 'ord-rev-int-1', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { customFields: [{ id: CLAIM_FIELD_ID, value: revTok }] } }, quantity: 1, price: 590 }] } });
    expect(await callRaw(postRev, '/api/wix/loyalty/webhooks/order-reversed', reverseJwt)).toMatchObject({ status: 200, body: { action: 'reversed', restoredIls: 1000, revokedIls: 60, newBalanceIls: 1140 } });

    const noopFetch = stubNoopFetch();
    expect((await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', await signWh({ eventType: 'ORDER_CANCELED', entity: { id: 'ord-wrong-1', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] } }))).body).toEqual({ action: 'ignored-event-type', earnedIls: 0 });
    expect((await callRaw(postRev, '/api/wix/loyalty/webhooks/order-reversed', await signWh({ eventType: 'ORDER_PAID', entity: { id: 'ord-wrong-2', buyerInfo: { contactId: 'contact-wh-1' } } }))).body).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });
    expect(noopFetch).not.toHaveBeenCalled();

    muteConsoleError();
    for (const [handler, path, jwt] of [[postPaid, '/api/wix/loyalty/webhooks/order-paid', earnJwt], [postRev, '/api/wix/loyalty/webhooks/order-reversed', reverseJwt]] as const) {
      await resetLoyaltyTestCachesDynamic();
      createWixMockRouter({ oauthToken: jsonResponse({ error: 'down' }, 500) });
      const failed = await callRaw(handler, path, jwt);
      expect(failed.status).toBe(503);
      expect(failed.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    }

    // CLI HMAC mode when RS256 is disabled + partial events + RS256-only config
    await loadLoyaltyApp({ WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'false', WIX_LOYALTY_WEBHOOK_APP_ID: '', WIX_LOYALTY_WEBHOOK_PUBLIC_KEY: '', WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: '', WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: '', WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET, WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID });
    const nowSec = Math.floor(Date.now() / 1_000);
    let hBal = 0; let hRev = 1;
    const loyaltyToken = await mkLoyaltyClaim({ holdId: 'hold-hmac-cli-1', discountIls: 100, flightDate: '2026-11-10', secret: CLAIM_SECRET, now: new Date(Date.now() - 3_600_000) });
    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-hmac', contactId: 'contact-hmac-1', revision: hRev, balance: hBal })] }),
      loyaltyTransactions: () => ({ loyaltyTransactions: hBal > 0 ? [{ id: 'tx-hmac-e', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-hmac-1]', createdDate: '2026-11-01T08:00:00Z' }] : [] }),
      extendedBookings: [], pricingPlanOrders: [],
      earnPoints: () => { hBal += 690; hRev += 1; return { account: { id: 'acc-hmac', revision: hRev, points: { balance: hBal } } }; },
      adjustPoints: (c) => { hBal += (c.body as { amount: number }).amount; hRev += 1; return { account: { id: 'acc-hmac', revision: hRev, points: { balance: hBal } } }; },
    });
    const paidBody = JSON.stringify({ eventType: 'ORDER_PAID', entity: { id: 'ord-hmac-1', paymentStatus: 'PAID', buyerInfo: { contactId: 'contact-hmac-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] } });
    const paidHeaders = await signCliOrderWebhook(paidBody, CLAIM_SECRET, nowSec);
    expect((await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', paidBody, paidHeaders)).body).toEqual({ action: 'earned', earnedIls: 690, newBalanceIls: 690, accountId: 'acc-hmac' });
    expect((await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', paidBody, { ...paidHeaders, 'x-simdream-webhook-signature': 'AAAAinvalidSig' })).status).toBe(401);

    const revBody = JSON.stringify({ eventType: 'ORDER_CANCELED', entity: { id: 'ord-hmac-1', status: 'CANCELED', buyerInfo: { contactId: 'contact-hmac-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { customFields: [{ id: CLAIM_FIELD_ID, value: loyaltyToken }] } }, quantity: 1, price: 590 }] } });
    expect((await callRaw(postRev, '/api/wix/loyalty/webhooks/order-reversed', revBody, await signCliOrderWebhook(revBody, CLAIM_SECRET, nowSec))).body).toEqual({ action: 'reversed', restoredIls: 1000, revokedIls: 690, newBalanceIls: 1000 });
    expect((await callRaw(postRev, '/api/wix/loyalty/webhooks/order-reversed', revBody, await signCliOrderWebhook(revBody, CLAIM_SECRET, nowSec - 600))).status).toBe(401);

    const partialPaid = JSON.stringify({ eventType: 'ORDER_PAID', entity: { id: 'ord-p', paymentStatus: 'PARTIALLY_PAID', buyerInfo: { contactId: 'contact-hmac-1' } } });
    expect((await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', partialPaid, await signCliOrderWebhook(partialPaid, CLAIM_SECRET, nowSec))).body).toEqual({ action: 'ignored-event-type', earnedIls: 0 });
    const partialRef = JSON.stringify({ eventType: 'ORDER_REFUNDED', entity: { id: 'ord-pr', paymentStatus: 'PARTIALLY_REFUNDED', buyerInfo: { contactId: 'contact-hmac-1' } } });
    expect((await callRaw(postRev, '/api/wix/loyalty/webhooks/order-reversed', partialRef, await signCliOrderWebhook(partialRef, CLAIM_SECRET, nowSec))).body).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });

    await loadLoyaltyApp(webhookEnv({ WIX_BIRTHDAY_CLAIM_SECRET: '' }));
    expect((await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', await signWh({ eventType: 'ORDER_CANCELED', entity: { id: 'ord-r1', status: 'CANCELED', buyerInfo: { contactId: 'contact-wh-1' } } }))).body).toEqual({ action: 'ignored-event-type', earnedIls: 0 });
    expect((await callRaw(postRev, '/api/wix/loyalty/webhooks/order-reversed', await signWh({ eventType: 'ORDER_PAID', entity: { id: 'ord-r2', paymentStatus: 'PAID', buyerInfo: { contactId: 'contact-wh-1' } } }))).body).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });

    // Gift Certificate fulfillment, revocation & promo traceability run even when WIX_LOYALTY_ENABLED=false if Wix is configured
    await loadLoyaltyApp({ NEXT_PUBLIC_WIX_CLIENT_ID: 'wix-client-enabled', WIX_LOYALTY_ENABLED: 'false', WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET });
    const gcWix = createWixMockRouter({
      inMemoryCms: [
        {
          id: 'promo-flag-off-1',
          data: { orderId: 'ord-gc-flag-off-1', instrumentKind: 'PROMO_COUPON', status: 'REDEEMED', code: 'SAVE15' },
        },
      ],
      couponsQuery: [],
      couponsCreate: { id: 'cpn-gc-flag-off-1' },
      routes: [
        { match: '/stores/v2/coupons/cpn-gc-flag-off-1', method: 'PATCH', handle: {} },
        { match: '/email-transmissions/v1/email-transmissions/send', method: 'POST', handle: { emailTransmission: { id: 'tx-gc-1', status: 'ACCEPTED' } } },
      ],
    });
    const gcPaidBody = JSON.stringify({
      eventType: 'ORDER_PAID',
      entity: {
        id: 'ord-gc-flag-off-1',
        paymentStatus: 'PAID',
        buyerInfo: { email: 'buyer@example.com' },
        lineItems: [{ catalogReference: { catalogItemId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-captain-60'] }, quantity: 1, price: 690 }],
      },
    });
    const gcPaidRes = await callRaw(postPaid, '/api/wix/loyalty/webhooks/order-paid', gcPaidBody, await signCliOrderWebhook(gcPaidBody, CLAIM_SECRET, nowSec));
    expect(gcPaidRes).toMatchObject({ status: 200, body: { action: 'loyalty-disabled', earnedIls: 0 } });
    expect(gcWix.callsFor('/stores/v2/coupons', 'POST')).toHaveLength(1);
    expect(gcWix.callsFor('/loyalty-accounts/')).toHaveLength(0);

    const gcRevBody = JSON.stringify({
      eventType: 'ORDER_REFUNDED',
      entity: { id: 'ord-gc-flag-off-1', paymentStatus: 'FULLY_REFUNDED' },
    });
    const gcRevRes = await callRaw(postRev, '/api/wix/loyalty/webhooks/order-reversed', gcRevBody, await signCliOrderWebhook(gcRevBody, CLAIM_SECRET, nowSec));
    expect(gcRevRes).toMatchObject({ status: 200, body: { action: 'loyalty-disabled', restoredIls: 0, revokedIls: 0 } });
    expect(gcWix.callsFor('/stores/v2/coupons/cpn-gc-flag-off-1', 'PATCH')).toHaveLength(1);
    expect(gcWix.cmsStore.find((row) => row.id === 'promo-flag-off-1')?.data.status).toBe('REVERSED');
  });

  it('POST /api/wix/loyalty/reconcile-holds handles cron (200/400/401), member own-contactId scoping, tx-503 fail-closed, and upstream 503', async () => {
    const app = await loadLoyaltyApp({ WIX_LOYALTY_CRON_SECRET: CRON_SECRET });
    const P = '/api/wix/loyalty/reconcile-holds';
    const POST = await loadRouteHandler(P);
    const expiredAt = new Date(Date.now() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();

    const wixCron = createWixMockRouter({
      loyaltyAccount: (c) => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-cron', contactId: (c.body as { query: { filter: { contactId: { $eq: string } } } }).query.filter.contactId.$eq, revision: 1, balance: 100 })] }),
      loyaltyTransactions: [{ id: 'tx-h', transactionType: 'ADJUST', amount: -125, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-cron-1'), createdDate: expiredAt }],
      loyaltyAccountById: { account: { id: 'acc-cron', revision: 1 } }, extendedBookings: [],
      adjustPoints: { account: { id: 'acc-cron', revision: 2, points: { balance: 225 } } },
    });
    expect(await readJson(await POST(apiRequest(P, { method: 'POST', body: { contactId: 'contact-target-99' }, headers: { ...bearer(CRON_SECRET), ...CROSS_ORIGIN_HEADERS } })))).toMatchObject({ status: 200, body: { releasedCount: 1, releasedIls: 125, balanceIls: 225 } });
    expect(wixCron.bodiesFor<{ query: { filter: { contactId: { $eq: string } } } }>('/loyalty-accounts/v1/accounts/query').map((b) => b.query.filter.contactId.$eq)).toEqual(['contact-target-99']);

    expect((await POST(apiRequest(P, { method: 'POST', body: { contactId: '   ' }, headers: bearer(CRON_SECRET) }))).status).toBe(400);
    expect((await postLoyalty(P, { contactId: 'contact-target-99' }, 'wrong-cron-secret-that-does-not-match-at-all')).status).toBe(401);
    expect((await postLoyalty(P, undefined, 'tok-nocontact')).body).toEqual({ releasedCount: 0, releasedIls: 0, balanceIls: 0 });

    const wixSelf = createWixMockRouter({ loyaltyAccount: null });
    expect((await postLoyalty(P, { contactId: 'contact-victim-other' }, 'tok-captain')).body).toEqual({ releasedCount: 0, releasedIls: 0, balanceIls: 0 });
    expect(wixSelf.bodiesFor<{ query: { filter: { contactId: { $eq: string } } } }>('/loyalty-accounts/v1/accounts/query').map((b) => b.query.filter.contactId.$eq)).toEqual(['contact-captain-1']);

    // #11: Authorized cron calls bypass the per-IP member throttle bucket while member calls still hit 429 after 15
    await app.resetRateLimits();
    createWixMockRouter({ loyaltyAccount: null });
    const sharedIp = '198.51.100.200';
    for (let i = 0; i < 15; i += 1) {
      expect((await postLoyalty(P, undefined, { ...bearer('tok-nocontact'), origin: TEST_ORIGIN, 'x-forwarded-for': sharedIp })).status).toBe(200);
    }
    expect((await postLoyalty(P, undefined, { ...bearer('tok-nocontact'), origin: TEST_ORIGIN, 'x-forwarded-for': sharedIp })).status).toBe(429);
    expect((await POST(apiRequest(P, { method: 'POST', body: { contactId: 'contact-target-99' }, headers: { ...bearer(CRON_SECRET), 'x-forwarded-for': sharedIp } }))).status).toBe(200);

    muteConsoleError();
    await resetLoyaltyTestCachesDynamic();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'boom' }, 500) });
    expect((await postLoyalty(P, undefined, 'tok-captain')).status).toBe(503);

    await resetLoyaltyTestCachesDynamic();
    mountMemberLoyalty({ loyaltyTransactions: jsonResponse({ error: 'transactions down' }, 503) }, { id: 'acc-tx503', revision: 2, balance: 250 });
    const txFail = await postLoyalty(P, undefined, 'tok-captain');
    expect(txFail.status).toBe(503);
    expect(txFail.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });
});

// 5. Phase 2 Referral, Health, Gift Card & Guest Benefits Routes
describe('Phase 2 referral, health, gift-card & guest-benefits API routes', () => {
  it('GET /api/loyalty/referral & POST /api/loyalty/referral/claim handle status, anti-fraud, legacy/native codes, and 503', async () => {
    const app = await loadLoyaltyApp({ WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET });
    mountMemberLoyalty({
      loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-ref-1]', createdDate: '2026-10-10T10:00:00Z' }, { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman [wingman-gc:o1]', createdDate: '2026-10-12T10:00:00Z' }],
      giftCardsGet: [], ordersSearch: { orders: [], metadata: { hasNext: false } },
    }, { id: 'acc-ref', balance: 120, earned: 180 });
    const okRef = await getLoyalty('/api/loyalty/referral');
    expect(okRef).toMatchObject({ status: 200, body: { enabled: true, unlocked: true, annualRewardedCount: 1, pendingCount: 0, annualCap: 1000, friendDiscountIls: 50, referrerGiftCardIls: 100, minFlightMinutes: 60 } });
    expect(String(okRef.body.referralCode)).toMatch(/^CREW-REF-/);

    muteConsoleError();
    await resetLoyaltyTestCachesDynamic();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'down' }, 500) });
    expect((await getLoyalty('/api/loyalty/referral')).status).toBe(503);

    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-referrer-int', memberId: 'member-referrer-int', secret: REFERRAL_SECRET });
    const C = '/api/loyalty/referral/claim';
    expect((await postLoyalty(C, { referralCode: '', friendEmail: 'bad', friendPhone: '12' })).status).toBe(400);
    expect(await postLoyalty(C, { referralCode: 'CREW-REF-tampered.signature', friendEmail: 'friend@pilots.test', friendPhone: '052-111-2233' })).toMatchObject({ status: 400, body: { code: 'invalid-code' } });

    createWixMockRouter({ contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } }, contactsQuery: [], extendedBookings: [{ booking: { id: 'bk-1', status: 'CONFIRMED' } }] });
    expect(await postLoyalty(C, { referralCode, friendEmail: 'other@pilots.test', friendPhone: '050-123-4567' })).toMatchObject({ status: 409, body: { code: 'self-referral' } });
    expect(await postLoyalty(C, { referralCode, friendEmail: 'returning@pilots.test', friendPhone: '052-999-8877' })).toMatchObject({ status: 409, body: { code: 'existing-customer' } });

    createWixMockRouter({ contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } }, contactsQuery: [], extendedBookings: [], giftCardsGet: [], couponsQuery: [], couponsCreate: { id: 'cpn-wm-1' } });
    const claimOk = await postLoyalty(C, { referralCode, friendEmail: 'fresh.friend@pilots.test', friendPhone: '052-999-8877' });
    expect(claimOk).toMatchObject({ status: 200, body: { discountIls: 50, minOrderIls: 690 } });
    expect(String(claimOk.body.code)).toMatch(/^WINGMAN-[0-9A-F]{12}$/);

    await resetLoyaltyTestCachesDynamic();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'down' }, 500) });
    expect((await postLoyalty(C, { referralCode, friendEmail: 'fresh2@pilots.test', friendPhone: '052-999-8877' })).status).toBe(503);

    await app.resetRateLimits();
    await loadLoyaltyApp({ WIX_LOYALTY_REFERRAL_SECRET: '', WIX_BIRTHDAY_CLAIM_SECRET: '' });
    const nativeFailClosed = createWixMockRouter({
      referrals: { referringCustomer: { id: 'rc-native-1', contactId: 'contact-native-ref', referralCode: 'zu9EAVVQPYDi' } },
      contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [], extendedBookings: [], couponsCreate: { id: 'must-not-create' },
    });
    expect((await postLoyalty(C, { referralCode: 'zu9EAVVQPYDi', friendName: 'Noa Levi', friendEmail: 'native.friend@pilots.test', friendPhone: '052-777-8899' }, 'mem-friend-tok')).status).toBe(503);
    expect(nativeFailClosed.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(0);

    await app.resetRateLimits();
    await loadLoyaltyApp({ WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET });
    const wixNative = createWixMockRouter({
      referrals: (c) => (c.pathname.endsWith('/code/zu9EAVVQPYDi') ? { referringCustomer: { id: 'rc-native-1', contactId: 'contact-native-ref', referralCode: 'zu9EAVVQPYDi' } } : { referredFriend: { id: 'rf-1' } }),
      contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [], contactCreate: { contact: { id: 'contact-new-friend-1' } }, extendedBookings: [], giftCardsGet: [], couponsQuery: [], couponsCreate: { id: 'cpn-wm-native' },
      routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred', displayName: 'Wingman Referred' } } }],
    });
    const nativeOk = await postLoyalty(C, { referralCode: 'zu9EAVVQPYDi', friendName: 'Noa Levi', friendEmail: 'native.friend@pilots.test', friendPhone: '052-777-8899' }, 'mem-friend-tok');
    expect(nativeOk.status).toBe(200);
    expect(String(nativeOk.body.code)).toMatch(/^WINGMAN-[0-9A-F]{12}$/);
    expect(wixNative.bodiesFor<{ info?: { name?: { first?: string }; emails?: { items?: Array<{ email?: string }> } } }>(/\/contacts\/v4\/contacts$/, 'POST')[0]?.info).toMatchObject({ name: { first: 'Noa' }, emails: { items: [{ email: 'native.friend@pilots.test' }] } });
    expect(wixNative.callsFor('/referred-friends')[0]).toMatchObject({ headers: { authorization: 'Bearer mem-friend-tok' }, body: { referralCode: 'zu9EAVVQPYDi' } });
  });

  it('POST /api/wix/loyalty/referrals/settle & GET /api/wix/loyalty/health handle healthy, degraded, and 503 flows without secret leaks', async () => {
    await loadLoyaltyApp({ ...PRICING_PROVIDER_ENV, WIX_LOYALTY_CRON_SECRET: CRON_SECRET, SENDGRID_API_KEY: 'SG.test-key-for-unit-tests' }, { now: '2026-11-15T12:00:00.000Z' });
    createWixMockRouter({
      giftCardsGet: [], couponsQuery: { coupons: [{ id: 'cpn-int-1', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: [wingmanOrder('ord-settle-int-1', { contactId: 'friend-int-1', ref: 'ref-int-1', purchasedDate: '2026-11-13T10:00:00.000Z', endDate: '2026-11-13T11:00:00.000Z' })],
      loyaltyAccount: null, contactById: (c) => (c.pathname.endsWith('/ref-int-1') ? { contact: { primaryInfo: { email: 'ref@pilots.test' } } } : jsonResponse({}, 404)),
      extendedBookings: [], giftCardsCreate: { giftCard: { id: 'gc-int-1', code: 'GC-INT-0001' } }, giftCardSendEmail: { ok: true },
    });
    expect(await postLoyalty('/api/wix/loyalty/referrals/settle', undefined, CRON_SECRET)).toMatchObject({
      status: 200,
      body: { inspectedCount: 1, issuedCount: 1, skippedCount: 0, failedCount: 0, emailFailedCount: 0, hasMore: false, issued: [{ orderId: 'ord-settle-int-1', referrerContactId: 'ref-int-1', giftCardId: 'gc-int-1', code: 'GC-INT-0001', amountIls: 100 }], failed: [] },
    });

    muteConsoleError();
    await resetLoyaltyTestCachesDynamic();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'down' }, 500) });
    expect((await postLoyalty('/api/wix/loyalty/referrals/settle', undefined, CRON_SECRET)).status).toBe(503);

    const HEALTH_OAUTH = 'test-health-oauth-token-0000';
    await resetLoyaltyTestCachesDynamic();
    healthRouter({ oauthToken: HEALTH_OAUTH });
    const okRes = await getLoyalty('/api/wix/loyalty/health', CRON_SECRET);
    expect(okRes).toMatchObject({
      status: 200,
      body: {
        ok: true, config: { loyaltyEnabled: true, cronSecretConfigured: true, referralSecretConfigured: true, cliWebhookSecretConfigured: true, sendgridConfigured: true, wixNativeEmailConfigured: true, sendgridFallbackConfigured: true, managedAppCredsPresent: true },
        probes: { loyaltyProgram: { ok: true, status: 200, programStatus: 'ACTIVE', programName: 'SimDream Crew Club' }, loyaltyAccounts: { ok: true, status: 200 }, loyaltyRewards: { ok: true, status: 200 }, contacts: { ok: true, status: 200 }, giftCards: { ok: true, status: 200 }, ecomOrders: { ok: true, status: 200 }, pricingPlans: { ok: true, status: 200 }, bookingsReader: { ok: true, status: 200 }, coupons: { ok: true, status: 200 }, promoLedger: { ok: true, status: 200 } },
      },
    });
    const okRaw = JSON.stringify(okRes.body);
    for (const secret of [CRON_SECRET, HEALTH_OAUTH, CLAIM_SECRET, 'managed-client-secret', 'SG.test-key-for-unit-tests']) expect(okRaw).not.toContain(secret);

    await resetLoyaltyTestCachesDynamic();
    healthRouter({ oauthToken: HEALTH_OAUTH, contactsQuery: jsonResponse({ error: 'contacts-denied' }, 403), giftCardsQuery: jsonResponse({ error: 'no-permission' }, 403), ordersSearch: jsonResponse({ error: 'upstream-500' }, 500) });
    const deg = await getLoyalty<{ ok: boolean; probes: Record<string, { ok: boolean; status: number | null; detail?: string }> }>('/api/wix/loyalty/health', CRON_SECRET);
    expect(deg).toMatchObject({ status: 200, body: { ok: false, probes: { contacts: { ok: false, status: 403, detail: 'HTTP 403' }, giftCards: { ok: false, status: 403, detail: 'HTTP 403' }, ecomOrders: { ok: false, status: 500, detail: 'HTTP 500' } } } });
    expect(JSON.stringify(deg.body)).not.toMatch(/contacts-denied|no-permission|upstream-500/);

    // POST /api/wix/loyalty/sweep retries recent emailFailedAt rows, skips delivered/missing/old rows, clears stale marker,
    // and runs one-way Wix -> Ledger reconciliation (preserving PAYOUT_SENT on disabled Wingman reward cards).
    await resetLoyaltyTestCachesDynamic();
    const sweepRouter = createWixMockRouter({
      inMemoryCms: [
        { id: 'wm-fail', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'PAYOUT_SENT', payoutGiftCardId: 'gc-wm-1', referrerEmail: 'ref@pilots.test', settledAt: { $date: '2026-11-12T10:00:00.000Z' }, notes: 'emailFailedAt:1794477600000' } },
        { id: 'gc-fail', data: { instrumentKind: 'GIFT_CARD', status: 'ISSUED', customerEmail: 'buyer@pilots.test', claimedAt: { $date: '2026-11-12T10:00:00.000Z' }, notes: 'giftCardId:gc-card-2 | emailFailedAt:1794477600000' } },
        { id: 'wm-done', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'PAYOUT_SENT', payoutGiftCardId: 'gc-wm-done', referrerEmail: 'done@pilots.test', settledAt: { $date: '2026-11-12T10:00:00.000Z' }, notes: 'emailSent:1 | emailFailedAt:1794477600000' } },
        { id: 'wm-old', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'PAYOUT_SENT', payoutGiftCardId: 'gc-wm-old', referrerEmail: 'old@pilots.test', settledAt: { $date: '2026-10-01T10:00:00.000Z' }, notes: 'emailFailedAt:1790848800000' } },
        { id: 'gc-no-email', data: { instrumentKind: 'GIFT_CARD', status: 'ISSUED', claimedAt: { $date: '2026-11-12T10:00:00.000Z' }, notes: 'giftCardId:gc-missing-em | emailFailedAt:1794477600000' } },
        { id: 'cert-used', data: { instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', code: 'SDGC-60-USEDSWP1', claimedAt: { $date: '2026-11-01T10:00:00.000Z' }, notes: 'couponId:cpn-used' } },
        { id: 'cert-gone', data: { instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', code: 'SDGC-60-GONESWP1', claimedAt: { $date: '2026-11-01T10:00:00.000Z' }, notes: 'couponId:cpn-gone' } },
        { id: 'lv-off', data: { instrumentKind: 'LOYALTY_VOUCHER', status: 'ISSUED', code: 'CREW-OFF-SWP1', claimedAt: { $date: '2026-11-01T10:00:00.000Z' } } },
      ],
      couponsQuery: [
        { id: 'cpn-used', numberOfUsages: 1, specification: { code: 'SDGC-60-USEDSWP1', active: true, usageLimit: 1 } },
        { id: 'cpn-lv-off', numberOfUsages: 0, specification: { code: 'CREW-OFF-SWP1', active: false, usageLimit: 1 } },
      ],
      giftCardsQuery: [
        { id: 'gc-wm-1', balance: { amount: '100' }, disabledDate: '2026-11-13T10:00:00.000Z' },
        { id: 'gc-card-2', balance: { amount: '0' }, disabledDate: null },
      ],
      giftCardSendEmail: (c) => (c.pathname.includes('gc-wm-1') ? { ok: true } : jsonResponse({ error: 'smtp' }, 500)),
    });
    expect(await postLoyalty('/api/wix/loyalty/sweep', undefined, CRON_SECRET)).toMatchObject({
      status: 200,
      body: {
        inspectedCount: 3, retriedCount: 1, failedCount: 1, skippedCount: 1, hasMore: false,
        reconciliation: { inspectedCount: 8, updatedCount: 5, skippedCount: 3, failedCount: 0 },
      },
    });
    expect(sweepRouter.cmsStore.find((r) => r.id === 'wm-fail')?.data).toMatchObject({ status: 'PAYOUT_SENT', notes: 'wixEmailSent:1 | giftCardDisabled:1' });
    expect(sweepRouter.cmsStore.find((r) => r.id === 'gc-fail')?.data).toMatchObject({ status: 'REDEEMED', notes: 'giftCardId:gc-card-2 | emailFailedAt:1794477600000 | reconciledBySweep:1;reason:balance_zero' });
    expect(sweepRouter.cmsStore.find((r) => r.id === 'cert-used')?.data.status).toBe('REDEEMED');
    expect(sweepRouter.cmsStore.find((r) => r.id === 'cert-gone')?.data.status).toBe('REVERSED');
    expect(sweepRouter.cmsStore.find((r) => r.id === 'lv-off')?.data.status).toBe('REVERSED');
  });

  it('convert-gift-card & guest-benefits handle validation, unlimited conversions, conflicts, zero-PII bounds, and 503', async () => {
    const app = await loadLoyaltyApp();
    const GC = '/api/loyalty/convert-gift-card';

    for (const bad of [
      { amountIls: 200 }, { amountIls: 100, idempotencyKey: 'gc-invalid-100' }, { amountIls: 800, idempotencyKey: 'gc-invalid-800' },
      { amountIls: 200, friendEmail: 'not-an-email', idempotencyKey: 'gc-invalid-mail' }, { amountIls: 200, idempotencyKey: 'short' },
      { amountIls: 200, personalMessage: 'x'.repeat(301), idempotencyKey: 'gc-invalid-msg' },
    ]) expect((await postLoyalty(GC, bad, 'tok-captain')).status).toBe(400);
    expect(await postLoyalty(GC, { amountIls: 200, idempotencyKey: 'gc-nocontact-01' }, 'tok-nocontact')).toMatchObject({ status: 409, body: { code: 'insufficient-balance' } });

    await app.resetRateLimits();
    mountMemberLoyalty({ adjustPoints: { account: { id: 'acc-gc', revision: 3, points: { balance: 300 } } }, giftCardsCreate: { giftCard: { id: 'gc-int-1', code: 'WIX-GC-2026' } }, giftCardSendEmail: { ok: true } }, { id: 'acc-gc', revision: 2 });
    expect(await postLoyalty(GC, { amountIls: 200, friendName: 'Noa', friendEmail: 'noa@friend.test', personalMessage: 'Happy birthday!', idempotencyKey: 'retry-gc-int-01' }, 'tok-captain'))
      .toMatchObject({ status: 200, body: { giftCardId: 'gc-int-1', code: 'WIX-GC-2026', codeSuffix: '2026', amountIls: 200, pointsSpent: 2200, emailSent: true, remainingBalanceIls: 300, nextEligibleAt: null } });
    expect((await postLoyalty(GC, { amountIls: 200, friendName: '  ', friendEmail: '', personalMessage: ' ', idempotencyKey: 'retry-gc-blank-01' }, 'tok-captain')).body.emailSent).toBe(true);

    mountMemberLoyalty({
      loyaltyTransactions: [{ id: 't-cd', transactionType: 'ADJUST', amount: -2200, description: 'Friend Gift Card ₪200 [gc-conv:aa11bb22cc33]', createdDate: new Date(Date.now() - 10 * 86_400_000).toISOString() }],
      adjustPoints: { account: { id: 'acc-gc', revision: 5, points: { balance: 300 } } }, giftCardsCreate: { giftCard: { id: 'gc-int-2', code: 'WIX-GC-2027' } },
    }, { id: 'acc-gc', revision: 4 });
    expect(await postLoyalty(GC, { amountIls: 200, idempotencyKey: 'retry-gc-second-01' }, 'tok-captain')).toMatchObject({ status: 200, body: { giftCardId: 'gc-int-2', code: 'WIX-GC-2027', nextEligibleAt: null } });

    const dupTag = await expectedGcTag('retry-gc-dup-99');
    mountMemberLoyalty({ loyaltyTransactions: [{ id: 't-dup', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${dupTag}`, createdDate: '2026-01-01T00:00:00Z' }] }, { id: 'acc-gc' });
    expect(await postLoyalty(GC, { amountIls: 200, idempotencyKey: 'retry-gc-dup-99' }, 'tok-captain')).toMatchObject({ status: 409, body: { code: 'duplicate-request' } });

    mountMemberLoyalty({}, { id: 'acc-gc', balance: 2199 });
    expect(await postLoyalty(GC, { amountIls: 200, idempotencyKey: 'retry-gc-lowbal-01' }, 'tok-captain')).toMatchObject({ status: 409, body: { code: 'insufficient-balance' } });

    mountMemberLoyalty({ loyaltyAccountById: { account: { id: 'acc-gc-409', revision: 7 } }, adjustPoints: jsonResponse({ error: 'revision conflict' }, 409) }, { id: 'acc-gc-409' });
    expect((await postLoyalty(GC, { amountIls: 200, idempotencyKey: 'retry-gc-conflict-01' }, 'tok-captain')).status).toBe(409);

    await loadLoyaltyApp({}, { members: { 'tok-noemail': { id: 'mem-noemail', contactId: 'contact-noemail', email: '', emailVerified: true } } });
    expect((await postLoyalty(GC, { amountIls: 200, idempotencyKey: 'retry-gc-noemail-01' }, 'tok-noemail')).status).toBe(400);
    mountMemberLoyalty({ adjustPoints: { account: { id: 'acc-ne', revision: 2, points: { balance: 300 } } }, giftCardsCreate: { giftCard: { id: 'gc-ne-1', code: 'WIX-NE-1' } }, giftCardSendEmail: { ok: true } }, { id: 'acc-ne', revision: 1 });
    expect((await postLoyalty(GC, { amountIls: 200, friendEmail: 'friend@ne.test', idempotencyKey: 'retry-gc-noemail-02' }, 'tok-noemail')).status).toBe(200);

    await loadLoyaltyApp();
    muteConsoleError();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'down' }, 500) });
    expect((await postLoyalty(GC, { amountIls: 200, idempotencyKey: 'retry-gc-503-01' }, 'tok-captain')).status).toBe(503);

    // guest-benefits
    const GB = '/api/loyalty/guest-benefits';
    for (const bad of [{}, { email: '', phone: '' }, { email: 'bad-email' }, { phone: '123' }]) expect((await postLoyalty(GB, bad)).status).toBe(400);
    const wixGb = createWixMockRouter({
      contactsQuery: [{ id: 'c-gb-int' }, { id: 'c-gb-extra' }],
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-gb-int', contactId: 'c-gb-int', memberId: 'm-gb-int', balance: 850 }),
      loyaltyCouponsQuery: [{ id: 'lc-gb-1', status: 'ACTIVE', couponReference: { code: 'PRIVATE-CODE' } }],
    });
    const gbOk = await postLoyalty(GB, { email: 'pilot@example.com' });
    expect(gbOk).toMatchObject({ status: 200, body: { hasBenefits: true, benefitKinds: ['points', 'vouchers'] } });
    expect(gbOk.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(JSON.stringify(gbOk.body)).not.toMatch(/PRIVATE-CODE|850/);
    const nonOauth = wixGb.calls.map((c) => c.url).filter((u) => !u.endsWith('/oauth2/token'));
    expect(nonOauth).toHaveLength(3);
    expect(nonOauth.some((u) => u.includes('pricing-plans') || u.includes('extended-bookings'))).toBe(false);

    // #13: guest-benefits bounds coupon query to 1 page of 20 items even when hasNext:true, and throttles per-target email/phone (6/10m) across IPs
    await resetLoyaltyTestCachesDynamic();
    const wixBounded = createWixMockRouter({
      contactsQuery: [{ id: 'contact-bounded-1' }],
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-bounded-1', contactId: 'contact-bounded-1', memberId: 'm-bounded-1', balance: 0 }),
      loyaltyCouponsQuery: {
        loyaltyCoupons: [{ id: 'lc-b-1', status: 'APPLIED', createdDate: '2026-10-01T10:00:00Z', couponReference: { code: 'USED-1' } }],
        pagingMetadata: { hasNext: true, cursors: { next: 'page-2-cursor' } },
      },
    });
    const boundedRes = await postLoyalty('/api/loyalty/guest-benefits', { email: 'bounded@pilots.test' }, { 'x-forwarded-for': '198.51.100.1' });
    expect(boundedRes).toMatchObject({ status: 200, body: { hasBenefits: false, benefitKinds: [] } });
    const couponQueries = wixBounded.bodiesFor<{ query: { cursorPaging: { limit: number } } }>('/loyalty-coupons/v1/coupons/query');
    expect(couponQueries).toHaveLength(1);
    expect(couponQueries[0]?.query.cursorPaging.limit).toBe(20);

    for (let i = 2; i <= 6; i += 1) {
      expect((await postLoyalty('/api/loyalty/guest-benefits', { email: 'BOUNDED@pilots.test' }, { 'x-forwarded-for': `198.51.100.${i}` })).status).toBe(200);
    }
    expect((await postLoyalty('/api/loyalty/guest-benefits', { email: 'bounded@pilots.test' }, { 'x-forwarded-for': '198.51.100.7' })).status).toBe(429);

    for (let i = 10; i < 16; i += 1) {
      expect((await postLoyalty('/api/loyalty/guest-benefits', { phone: i % 2 === 0 ? '052-777-8899' : '+972527778899' }, { 'x-forwarded-for': `198.51.100.${i}` })).status).toBe(200);
    }
    expect((await postLoyalty('/api/loyalty/guest-benefits', { phone: '0527778899' }, { 'x-forwarded-for': '198.51.100.16' })).status).toBe(429);

    // #10: referral/claim rejects honeypot (400 with 0 Wix calls) and throttles per-code (15/24h) across IPs
    await loadLoyaltyApp({ WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET });
    const honeyFetch = stubFetchRoutes([]);
    const honeyRes = await postLoyalty(
      '/api/loyalty/referral/claim',
      { referralCode: 'CREW-REF-abc', friendEmail: 'bot@example.com', friendPhone: '052-111-2233', follow_up_note: 'spam-bot' },
      { 'x-forwarded-for': '198.51.100.50' }
    );
    expect(honeyRes.status).toBe(400);
    expect(honeyFetch.spy).not.toHaveBeenCalled();

    createWixMockRouter({ contactById: jsonResponse({}, 404) });
    const perCodeRef = await issueWingmanReferralCode({ contactId: 'contact-per-code-cap', memberId: 'mem-per-code', secret: REFERRAL_SECRET });
    for (let i = 0; i < 15; i += 1) {
      expect((await postLoyalty(
        '/api/loyalty/referral/claim',
        { referralCode: perCodeRef, friendEmail: `friend${i}@example.com`, friendPhone: `052-100-00${String(i).padStart(2, '0')}` },
        { 'x-forwarded-for': `198.51.100.${60 + i}` }
      )).status).toBe(400);
    }
    const perCodeBlocked = await postLoyalty(
      '/api/loyalty/referral/claim',
      { referralCode: perCodeRef, friendEmail: 'friend16@example.com', friendPhone: '052-100-0099' },
      { 'x-forwarded-for': '198.51.100.99' }
    );
    expect(perCodeBlocked.status).toBe(429);
    expect(perCodeBlocked.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });
});

// 6. Isolated Mock-Injected Auth Outages, Pre-Auth Throttles, Claim Rollbacks & Non-Error Catches
describe('Isolated mock-injected auth outages, pre-auth throttles, claim rollbacks & non-Error catches', () => {
  it.each([
    { path: '/api/loyalty/account', method: 'GET' as const, body: undefined, unexpectedMsg: 'Crew Club account is temporarily unavailable.' },
    { path: '/api/loyalty/convert-coupon', method: 'POST' as const, body: { amountIls: 200 }, unexpectedMsg: 'Crew Club voucher conversion is temporarily unavailable.' },
    { path: '/api/wix/loyalty/claim', method: 'POST' as const, body: VALID_OFFPEAK_CLAIM, unexpectedMsg: 'Crew Club redemption is temporarily unavailable.' },
    { path: '/api/wix/loyalty/reconcile-holds', method: 'POST' as const, body: undefined, unexpectedMsg: undefined },
    { path: '/api/loyalty/referral', method: 'GET' as const, body: undefined, unexpectedMsg: undefined },
    { path: '/api/loyalty/convert-gift-card', method: 'POST' as const, body: { amountIls: 200 }, unexpectedMsg: undefined },
  ])('returns 503 on WixMemberAuthUnavailableError, Error, and raw string throws on $method $path', async ({ path, method, body, unexpectedMsg }) => {
    const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    const authMock = vi.fn().mockRejectedValueOnce(new WixMemberAuthUnavailableError('wix down')).mockRejectedValueOnce(new Error('unexpected auth failure')).mockRejectedValueOnce('raw-auth-err');
    await loadLoyaltyApp(PRICING_PROVIDER_ENV, { authenticate: authMock });
    const errSpy = muteConsoleError();
    const handler = await loadRouteHandler(path);
    const headers = method === 'POST' ? { origin: TEST_ORIGIN, ...bearer('tok-captain') } : bearer('tok-captain');
    const call = async () => readJson<{ error: string }>(await handler(apiRequest(path, { method, ...(body ? { body } : {}), headers })));

    expect(await call()).toMatchObject({ status: 503, body: { error: 'Member authentication is temporarily unavailable.' } });
    const unexpected = await call();
    expect(unexpected.status).toBe(503);
    if (unexpectedMsg) expect(unexpected.body.error).toBe(unexpectedMsg);
    expect((await call()).status).toBe(503);
    expect(errSpy).toHaveBeenCalledTimes(2);
  });

  it.each([['/api/wix/loyalty/claim', '203.0.113.222'], ['/api/loyalty/convert-coupon', '203.0.113.231'], ['/api/loyalty/convert-gift-card', '203.0.113.232']])(
    'Bug #13 & Audit #9: POST %s throttles BEFORE calling requireAuthenticatedUser',
    async (path, ip) => {
      const authMock = vi.fn().mockResolvedValue(null);
      await loadLoyaltyApp(PRICING_PROVIDER_ENV, { authenticate: authMock });
      const headers = { 'x-forwarded-for': ip };
      for (let i = 0; i < 10; i += 1) expect((await postLoyalty(path, {}, headers)).status).toBe(401);
      expect(authMock).toHaveBeenCalledTimes(10);
      expect((await postLoyalty(path, {}, headers)).status).toBe(429);
      expect(authMock).toHaveBeenCalledTimes(10);
    }
  );

  it('POST /api/wix/loyalty/claim rolls back holds on mint failure, handles 409 conflict/0-cap/double-failure, and all routes handle non-Error throws with 503', async () => {
    await loadLoyaltyApp(PRICING_PROVIDER_ENV);
    const P = '/api/wix/loyalty/claim';
    const errSpy = muteConsoleError();
    const bdayServer = await import('@/lib/wix/birthday-pricing-server');
    const mintSpy = vi.spyOn(bdayServer, 'issueWixLoyaltyPricingClaimToken').mockRejectedValue(new Error('hmac boom'));

    let rollbackShouldFail = false;
    const wixRb = mountMemberLoyalty({
      adjustPoints: (c) => {
        const amount = (c.body as { amount: number }).amount;
        if (amount > 0 && rollbackShouldFail) return jsonResponse({ error: 'rollback down' }, 500);
        return { account: { id: 'acc-rb', revision: amount < 0 ? 5 : 6, points: { balance: 4000 + amount } } };
      },
    }, { id: 'acc-rb', revision: 4, balance: 4000 });
    const { phone: _omit, ...noPhoneClaim } = VALID_OFFPEAK_CLAIM;

    expect((await postLoyalty(P, noPhoneClaim, 'tok-captain')).status).toBe(503);
    expect(wixRb.bodiesFor('/adjust-points')).toEqual([
      expect.objectContaining({ amount: -2000, revision: 4 }),
      expect.objectContaining({ amount: 2000, revision: 5, description: expect.stringMatching(/^Crew Club hold rollback \(pkg-captain-60 2026-11-15\) \[hold-release:/) }),
    ]);
    expect((await postLoyalty(P, VALID_UPGRADE_CLAIM, 'tok-captain')).status).toBe(503);
    expect(wixRb.bodiesFor<{ amount: number }>('/adjust-points').slice(2).map((b) => b.amount)).toEqual([-900, 900]);
    rollbackShouldFail = true;
    expect((await postLoyalty(P, noPhoneClaim, 'tok-captain')).status).toBe(503);
    expect(errSpy).toHaveBeenCalled();

    // Double-failure rollback catch (409 -> revisionless 500)
    await loadLoyaltyApp(PRICING_PROVIDER_ENV);
    errSpy.mockClear();
    let rbCalls = 0;
    const wixDblFail = mountMemberLoyalty({
      adjustPoints: (c) => ((c.body as { amount: number }).amount < 0 ? { account: { id: 'acc-dbl-rb', revision: 5, points: { balance: 2000 } } } : ++rbCalls === 1 ? jsonResponse({ error: 'revision conflict' }, 409) : jsonResponse({ error: 'retry failed' }, 500)),
    }, { id: 'acc-dbl-rb', revision: 4, balance: 4000 });
    expect((await postLoyalty(P, VALID_OFFPEAK_CLAIM, 'tok-captain')).status).toBe(503);
    expect(rbCalls).toBe(2);
    const rbBodies = wixDblFail.bodiesFor<{ amount: number; revision?: number }>('/adjust-points');
    expect([rbBodies[0], rbBodies[1], rbBodies[2]]).toMatchObject([{ amount: -2000, revision: 4 }, { amount: 2000, revision: 5 }, { amount: 2000 }]);
    expect(rbBodies[2]).not.toHaveProperty('revision');
    expect(errSpy).toHaveBeenCalledWith('Crew Club claim hold rollback failed', 'WixLoyaltyUpstreamError');
    expect(errSpy).toHaveBeenCalledWith('Crew Club claim minting failed', 'Error');

    // 409 revision conflict & maxRedeemable === 0
    mintSpy.mockRestore();
    await loadLoyaltyApp(PRICING_PROVIDER_ENV);
    mountMemberLoyalty({ adjustPoints: jsonResponse({ error: 'revision mismatch' }, 409) }, { id: 'acc-409-claim', revision: 7, balance: 4000 });
    const conflictRes = await postLoyalty(P, VALID_OFFPEAK_CLAIM, 'tok-captain');
    expect(conflictRes).toMatchObject({ status: 409, body: { error: 'Your Flight Points balance changed. Please try again.' } });
    expect(conflictRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    const loyaltyRules = await import('@/lib/loyalty/loyalty-rules');
    const capSpy = vi.spyOn(loyaltyRules, 'calculateMaxRedeemableIls').mockReturnValue(0);
    const wixCapZero = mountMemberLoyalty({}, { id: 'acc-cap-zero', revision: 2, balance: 4000 });
    expect(await postLoyalty(P, VALID_OFFPEAK_CLAIM, 'tok-captain')).toMatchObject({ status: 200, body: { applied: false } });
    expect(wixCapZero.callsFor('/adjust-points')).toHaveLength(0);
    capSpy.mockRestore();

    // Non-Error raw-string throws across claim + all remaining Loyalty routes
    await loadLoyaltyApp({ ...webhookEnv(), WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET, WIX_LOYALTY_CRON_SECRET: CRON_SECRET });
    const [loyaltyMod, couponMod, settlementMod, referralMod, healthMod, gcMod] = await Promise.all([
      import('@/lib/wix/loyalty'), import('@/lib/wix/loyalty-coupon-convert'), import('@/lib/wix/loyalty-settlement'),
      import('@/lib/wix/loyalty-referral'), import('@/lib/wix/loyalty-health'), import('@/lib/wix/loyalty-gift-card-convert'),
    ]);
    vi.spyOn(bdayServer, 'issueWixLoyaltyPricingClaimToken').mockRejectedValueOnce('raw-mint-err');
    vi.spyOn(loyaltyMod, 'getWixLoyaltyAccountByContactId').mockRejectedValueOnce('raw-read-err').mockResolvedValueOnce({ accountId: 'acc-raw', contactId: 'contact-captain-1', revision: '1', balanceIls: 3000, totalEarnedIls: 3000, lastActivityAt: null, transactions: [] }).mockResolvedValueOnce({ accountId: 'acc-raw', contactId: 'contact-captain-1', revision: '1', balanceIls: 3000, totalEarnedIls: 3000, lastActivityAt: null, transactions: [] }).mockRejectedValueOnce('raw-reconcile-err');
    vi.spyOn(loyaltyMod, 'adjustWixLoyaltyPoints').mockRejectedValueOnce('raw-hold-err').mockResolvedValueOnce({ revision: '2', newBalanceIls: 1000 }).mockRejectedValueOnce('raw-rb-err');
    for (let i = 0; i < 3; i += 1) expect((await postLoyalty(P, VALID_OFFPEAK_CLAIM, 'tok-captain')).status).toBe(503);

    vi.spyOn(loyaltyMod, 'resolveMemberCrewClubSnapshot').mockRejectedValueOnce('raw-account-err');
    vi.spyOn(couponMod, 'convertWixLoyaltyCreditsToCoupon').mockRejectedValueOnce('raw-convert-err');
    vi.spyOn(settlementMod, 'settlePaidOrderLoyalty').mockRejectedValueOnce('raw-settle-err');
    vi.spyOn(settlementMod, 'reverseOrderLoyalty').mockRejectedValueOnce('raw-reverse-err');
    vi.spyOn(referralMod, 'getMemberWingmanReferralStatus').mockRejectedValueOnce('raw-ref-status-err');
    vi.spyOn(referralMod, 'claimWingmanFriendCoupon').mockRejectedValueOnce(new Error('unexpected-claim-boom')).mockRejectedValueOnce('raw-claim-err');
    vi.spyOn(referralMod, 'settleEligibleWingmanReferrals').mockRejectedValueOnce('raw-ref-settle-err');
    vi.spyOn(healthMod, 'runWixLoyaltyHealthCheck').mockRejectedValueOnce(new Error('health crash'));
    vi.spyOn(gcMod, 'convertWixLoyaltyCreditsToGiftCard').mockRejectedValueOnce('raw-gc-err');

    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-referrer-int', memberId: 'member-referrer-int', secret: REFERRAL_SECRET });
    const earnJwt = await signWh({ eventType: 'ORDER_PAID', entity: { id: 'ord-raw-1', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] } });
    const revJwt = await signWh({ eventType: 'ORDER_REFUNDED', entity: { id: 'ord-raw-2', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] } });

    const rawChecks: Array<() => Promise<{ status: number; headers?: Headers }>> = [
      () => getLoyalty('/api/loyalty/account'),
      () => postLoyalty('/api/loyalty/convert-coupon', { amountIls: 200, idempotencyKey: 'raw-conv-01' }, 'tok-captain'),
      async () => (await loadRouteHandler('/api/wix/loyalty/webhooks/order-paid'))(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: earnJwt })),
      async () => (await loadRouteHandler('/api/wix/loyalty/webhooks/order-reversed'))(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: revJwt })),
      () => postLoyalty('/api/wix/loyalty/reconcile-holds', undefined, 'tok-captain'),
      () => getLoyalty('/api/loyalty/referral'),
      () => postLoyalty('/api/loyalty/referral/claim', { referralCode, friendEmail: 'u1@pilots.test', friendPhone: '052-999-8877' }),
      () => postLoyalty('/api/loyalty/referral/claim', { referralCode, friendEmail: 'u2@pilots.test', friendPhone: '052-999-8877' }),
      () => postLoyalty('/api/wix/loyalty/referrals/settle', undefined, CRON_SECRET),
      () => getLoyalty('/api/wix/loyalty/health', CRON_SECRET),
      () => postLoyalty('/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: 'raw-gc-01' }, 'tok-captain'),
    ];
    for (const run of rawChecks) {
      const r = await run();
      expect(r.status).toBe(503);
      if (r.headers) expect(r.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    }
  });

  it('POST /api/loyalty/claim-social enforces auth/validation/flag-off, awards +50 pts idempotently once per channel, and skips repeat earn calls', async () => {
    // Flag off -> 503
    await loadLoyaltyApp({ WIX_LOYALTY_ENABLED: 'false' });
    expect((await postLoyalty('/api/loyalty/claim-social', { channel: 'youtube' }, 'tok-captain')).status).toBe(503);

    await loadLoyaltyApp();
    // Unauthenticated -> 401, unverified email -> 403, invalid channel -> 400
    expect((await postLoyalty('/api/loyalty/claim-social', { channel: 'youtube' })).status).toBe(401);
    expect((await postLoyalty('/api/loyalty/claim-social', { channel: 'youtube' }, 'tok-unverified')).status).toBe(403);
    expect((await postLoyalty('/api/loyalty/claim-social', { channel: 'tiktok' }, 'tok-captain')).status).toBe(400);

    // First-time valid claim -> awards +50 pts with deterministic idempotencyKey
    const wixFirst = mountMemberLoyalty({
      earnPoints: { account: { id: 'acc-c', revision: 4, points: { balance: 2550 } } },
    });
    const firstRes = await postLoyalty<{
      channel: string;
      pointsAwarded: number;
      alreadyClaimed: boolean;
      balanceIls: number;
      claimedChannels: string[];
    }>('/api/loyalty/claim-social', { channel: 'youtube' }, 'tok-captain');
    expect(firstRes.status).toBe(200);
    expect(firstRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(firstRes.body).toEqual({
      channel: 'youtube',
      pointsAwarded: 50,
      alreadyClaimed: false,
      balanceIls: 2550,
      claimedChannels: ['youtube'],
    });
    expect(wixFirst.bodiesFor('/earn-points')).toEqual([
      expect.objectContaining({
        amount: 50,
        idempotencyKey: 'social-follow:contact-captain-1:youtube',
        description: expect.stringContaining('[social-follow:youtube]'),
      }),
    ]);

    // Repeat claim on already-credited channel -> 200 alreadyClaimed: true, zero upstream earn calls
    const wixRepeat = mountMemberLoyalty({
      loyaltyTransactions: [
        { id: 'tx-yt', type: 'EARN', amount: 50, description: 'Social Follow Bonus (YouTube) [social-follow:youtube]', createdDate: '2026-12-24T10:00:00Z' },
      ],
    }, { balance: 2550 });
    const repeatRes = await postLoyalty<{
      channel: string;
      pointsAwarded: number;
      alreadyClaimed: boolean;
      balanceIls: number;
      claimedChannels: string[];
    }>('/api/loyalty/claim-social', { channel: 'youtube' }, 'tok-captain');
    expect(repeatRes.status).toBe(200);
    expect(repeatRes.body).toEqual({
      channel: 'youtube',
      pointsAwarded: 0,
      alreadyClaimed: true,
      balanceIls: 2550,
      claimedChannels: ['youtube'],
    });
    expect(wixRepeat.callsFor('/earn-points')).toHaveLength(0);

    // Missing contactId -> 400
    expect((await postLoyalty('/api/loyalty/claim-social', { channel: 'youtube' }, 'tok-nocontact')).status).toBe(400);

    // Account absent -> creates account on the fly and credits instagram channel
    const wixCreate = mountMemberLoyalty({
      loyaltyAccount: null,
      loyaltyAccountCreate: { account: { id: 'acc-new-social', contactId: 'contact-captain-1', revision: 1, points: { balance: 0, earned: 0 } } },
      earnPoints: { account: { id: 'acc-new-social', revision: 2, points: { balance: 50 } } },
    });
    const igRes = await postLoyalty<{ channel: string; pointsAwarded: number; alreadyClaimed: boolean; balanceIls: number; claimedChannels: string[] }>(
      '/api/loyalty/claim-social',
      { channel: 'instagram' },
      'tok-captain'
    );
    expect(igRes.status).toBe(200);
    expect(igRes.body).toEqual({ channel: 'instagram', pointsAwarded: 50, alreadyClaimed: false, balanceIls: 50, claimedChannels: ['instagram'] });
    expect(wixCreate.callsFor(/\/loyalty-accounts\/v1\/accounts$/, 'POST')).toHaveLength(1);

    // Facebook channel preserves existing claimed channels
    mountMemberLoyalty({
      loyaltyTransactions: [
        { id: 'tx-ig', type: 'EARN', amount: 50, description: 'Social Follow Bonus (Instagram) [social-follow:instagram]', createdDate: '2026-12-24T10:00:00Z' },
      ],
      earnPoints: { account: { id: 'acc-c', revision: 5, points: { balance: 2600 } } },
    });
    const fbRes = await postLoyalty<{ channel: string; claimedChannels: string[] }>(
      '/api/loyalty/claim-social',
      { channel: 'facebook' },
      'tok-captain'
    );
    expect(fbRes.status).toBe(200);
    expect(fbRes.body.claimedChannels).toEqual(['instagram', 'facebook']);

    // Upstream 409 maps to 409; non-409 upstream error maps to 503
    muteConsoleError();
    mountMemberLoyalty({ earnPoints: jsonResponse({ error: 'conflict' }, 409) });
    expect((await postLoyalty('/api/loyalty/claim-social', { channel: 'youtube' }, 'tok-captain')).status).toBe(409);
    mountMemberLoyalty({ earnPoints: jsonResponse({ error: 'down' }, 502) });
    expect((await postLoyalty('/api/loyalty/claim-social', { channel: 'youtube' }, 'tok-captain')).status).toBe(503);
  });

  it('bypasses unauthenticated IP throttle when cron Bearer is valid on settle and health', async () => {
    vi.stubEnv('WIX_LOYALTY_ENABLED', 'true');
    vi.stubEnv('WIX_LOYALTY_CRON_SECRET', 'cron-secret-value-at-least-32-bytes-long!!');
    stubManagedWixEnv();
    healthRouter();
    const { POST: settlePost } = await import('@/app/api/wix/loyalty/referrals/settle/route');
    const { GET: healthGet } = await import('@/app/api/wix/loyalty/health/route');
    const ip = '198.51.100.201';
    for (let i = 0; i < 15; i += 1) {
      expect((await settlePost(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', body: {}, headers: { 'x-forwarded-for': ip } }))).status).toBe(401);
      expect((await healthGet(apiRequest('/api/wix/loyalty/health', { headers: { 'x-forwarded-for': ip } }))).status).toBe(401);
    }
    expect((await settlePost(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', body: {}, headers: { 'x-forwarded-for': ip } }))).status).toBe(429);
    expect((await healthGet(apiRequest('/api/wix/loyalty/health', { headers: { 'x-forwarded-for': ip } }))).status).toBe(429);

    const authHeaders = { 'x-forwarded-for': ip, authorization: 'Bearer cron-secret-value-at-least-32-bytes-long!!' };
    expect((await healthGet(apiRequest('/api/wix/loyalty/health', { headers: authHeaders }))).status).toBe(200);
    createWixMockRouter({ couponsQuery: { coupons: [], totalResults: 0 } });
    expect((await settlePost(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', body: {}, headers: authHeaders }))).status).toBe(200);
  });
});
