import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { exportSPKI, generateKeyPair, SignJWT } from 'jose';
import type { VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import { issuePromotionClaim, verifyPromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { formatLoyaltyHoldDescription, LOYALTY_HOLD_TTL_MS } from '@/lib/wix/loyalty-hold-reconcile';
import { issueWingmanReferralCode } from '@/lib/wix/loyalty-referral-token';
import { loadApp, type LoadAppOptions } from '../support/app';
import { apiRequest, bearer, readJson, TEST_ORIGIN } from '../support/http';
import {
  createWixMockRouter,
  jsonResponse,
  makeLoyaltyAccount,
  MANAGED_WIX_TEST_ENV,
  signCliOrderWebhook,
} from '../unit/_support/wix-mock-harness';

const PRIVATE_NO_STORE = 'private, no-store';
const CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
const CLAIM_SECRET = 'crew-club-integration-secret-longer-than-thirty-two-bytes';
const WEBHOOK_APP_ID = '66666666-7777-4888-9999-aaaaaaaaaaaa';
const REFERRAL_SECRET = 'crew-club-phase2-referral-secret-exceeding-32-bytes-len';
const CRON_SECRET = 'crew-club-cron-secret-that-exceeds-thirty-two-bytes-length';
const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;

const PRICING_PROVIDER_ENV: Record<string, string> = {
  WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'true',
  WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID,
  WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET,
  WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: WEBHOOK_APP_ID,
  WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: '-----BEGIN PUBLIC KEY-----\nintegration-key\n-----END PUBLIC KEY-----',
};

const VERIFIED_WITH_CONTACT: VerifiedMemberIdentity = {
  id: 'member-captain-1',
  contactId: 'contact-captain-1',
  email: 'captain@pilots.test',
  emailVerified: true,
  fullName: 'Captain Dana',
};

const VERIFIED_NO_CONTACT: VerifiedMemberIdentity = {
  id: 'member-no-contact',
  email: 'nocontact@pilots.test',
  emailVerified: true,
  fullName: 'No Contact',
};

const UNVERIFIED_MEMBER: VerifiedMemberIdentity = {
  id: 'member-unverified',
  contactId: 'contact-unverified',
  email: 'unverified@pilots.test',
  emailVerified: false,
};

const LOYALTY_MEMBERS: Record<string, VerifiedMemberIdentity> = {
  'tok-captain': VERIFIED_WITH_CONTACT,
  'tok-nocontact': VERIFIED_NO_CONTACT,
  'tok-unverified': UNVERIFIED_MEMBER,
};

const VALID_OFFPEAK_CLAIM = {
  packageId: 'pkg-captain-60',
  flightDate: '2026-11-15', // Sun off-peak
  startTime: '11:00',
  redeemIls: 200,
  email: 'captain@pilots.test',
  phone: '050-1234567',
};

const VALID_UPGRADE_CLAIM = {
  packageId: 'pkg-ultimate-90',
  flightDate: '2026-11-15',
  startTime: '11:00',
  upgradeId: 'offpeak_plus_30m',
  email: 'captain@pilots.test',
  phone: '050-1234567',
};

const CROSS_ORIGIN_HEADERS = { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' };

async function resetRuntimeCaches(): Promise<void> {
  const [auth, coupon, ref, contacts, ledger] = await Promise.all([
    import('@/lib/wix/managed-app-auth'),
    import('@/lib/wix/loyalty-coupon-convert'),
    import('@/lib/wix/loyalty-referral'),
    import('@/lib/wix/loyalty-referral-contacts'),
    import('@/lib/wix/promo-traceability-ledger'),
  ]);
  auth.resetManagedWixAppAuthForTests();
  coupon.resetLoyaltyRewardCacheForTests();
  coupon.resetLoyaltyCouponIdempotencyForTests();
  ref.resetWingmanReferralReadCacheForTests();
  contacts.resetWingmanContactLabelCacheForTests();
  ledger.resetPromoTraceabilityCachesForTests();
}

/** Loads the app reusing the shared module graph (clean env + caches + rate limits, no `vi.resetModules()`). */
async function loadSharedApp(options: Omit<LoadAppOptions, 'reuseModules'> = {}) {
  vi.unstubAllEnvs();
  const app = await loadApp({ ...options, reuseModules: true });
  await resetRuntimeCaches();
  return app;
}

/** Posts JSON with same-origin header to any Loyalty route handler and parses JSON response. */
async function postJson<T = Record<string, unknown>>(
  handler: (req: Request) => Promise<Response>,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {}
) {
  return readJson<T>(
    await handler(
      apiRequest(path, {
        method: 'POST',
        ...(body !== undefined ? { body } : {}),
        headers: { origin: TEST_ORIGIN, ...headers },
      })
    )
  );
}

function mockRequestAuth(requireAuthenticatedUser: (request: Request) => Promise<unknown>) {
  vi.doMock('@/lib/auth/request-auth', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/auth/request-auth')>();
    return {
      ...actual,
      requireAuthenticatedUser,
      requireVerifiedMember: (
        request: Request,
        messages: Parameters<typeof actual.requireVerifiedMember>[1]
      ) =>
        actual.requireVerifiedMember(
          request,
          messages,
          requireAuthenticatedUser as Parameters<typeof actual.requireVerifiedMember>[2]
        ),
    };
  });
}

let webhookPrivateKey: CryptoKey;
let webhookPublicPem: string;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  webhookPrivateKey = pair.privateKey;
  webhookPublicPem = await exportSPKI(pair.publicKey);
});

function webhookEnv(extra: Record<string, string> = {}): Record<string, string> {
  return {
    ...PRICING_PROVIDER_ENV,
    ...MANAGED_WIX_TEST_ENV,
    WIX_LOYALTY_ENABLED: 'true',
    WIX_LOYALTY_WEBHOOK_APP_ID: WEBHOOK_APP_ID,
    WIX_LOYALTY_WEBHOOK_PUBLIC_KEY: webhookPublicPem,
    ...extra,
  };
}

async function signOrderWebhook(data: Record<string, unknown>): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1_000);
  return new SignJWT({ data })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setAudience(WEBHOOK_APP_ID)
    .setIssuer('wix.com')
    .setIssuedAt(nowSec - 5)
    .setExpirationTime(nowSec + 300)
    .sign(webhookPrivateKey);
}

async function loadRouteHandler(path: string, method: 'GET' | 'POST'): Promise<(req: Request) => Promise<Response>> {
  switch (path) {
    case '/api/loyalty/account':
      return (await import('@/app/api/loyalty/account/route')).GET;
    case '/api/loyalty/convert-coupon':
      return (await import('@/app/api/loyalty/convert-coupon/route')).POST;
    case '/api/wix/loyalty/claim':
      return (await import('@/app/api/wix/loyalty/claim/route')).POST;
    case '/api/wix/loyalty/webhooks/order-paid':
      return (await import('@/app/api/wix/loyalty/webhooks/order-paid/route')).POST;
    case '/api/wix/loyalty/webhooks/order-reversed':
      return (await import('@/app/api/wix/loyalty/webhooks/order-reversed/route')).POST;
    case '/api/wix/loyalty/reconcile-holds':
      return (await import('@/app/api/wix/loyalty/reconcile-holds/route')).POST;
    case '/api/loyalty/referral':
      return (await import('@/app/api/loyalty/referral/route')).GET;
    case '/api/loyalty/referral/claim':
      return (await import('@/app/api/loyalty/referral/claim/route')).POST;
    case '/api/wix/loyalty/referrals/settle':
      return (await import('@/app/api/wix/loyalty/referrals/settle/route')).POST;
    case '/api/wix/loyalty/health':
      return (await import('@/app/api/wix/loyalty/health/route')).GET;
    case '/api/loyalty/convert-gift-card':
      return (await import('@/app/api/loyalty/convert-gift-card/route')).POST;
    case '/api/loyalty/guest-benefits':
      return (await import('@/app/api/loyalty/guest-benefits/route')).POST;
    default:
      throw new Error(`Unknown route: ${method} ${path}`);
  }
}

afterEach(async () => {
  await resetRuntimeCaches();
  vi.doUnmock('@/lib/auth/request-auth');
  vi.doUnmock('@/lib/wix/loyalty');
  vi.doUnmock('@/lib/wix/loyalty-coupon-convert');
  vi.doUnmock('@/lib/wix/loyalty-gift-card-convert');
  vi.doUnmock('@/lib/wix/loyalty-health');
  vi.doUnmock('@/lib/wix/loyalty-hold-reconcile');
  vi.doUnmock('@/lib/wix/loyalty-referral');
  vi.doUnmock('@/lib/wix/loyalty-settlement');
  vi.doUnmock('@/lib/wix/wix-referral-program');
  vi.doUnmock('@/lib/wix/birthday-pricing-server');
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// 1. Shared Security, Flag, Content-Type & Rate-Limit Matrices (reuseModules)
// ---------------------------------------------------------------------------

describe('Loyalty API shared security, flag, validation & rate-limit contracts', () => {
  it.each([
    ['/api/loyalty/convert-coupon', { amountIls: 100 }],
    ['/api/wix/loyalty/claim', VALID_OFFPEAK_CLAIM],
    ['/api/wix/loyalty/reconcile-holds', {}],
    ['/api/loyalty/referral/claim', { referralCode: 'x', friendEmail: 'f@test.com', friendPhone: '052-111-2233' }],
    ['/api/loyalty/convert-gift-card', { amountIls: 200 }],
    ['/api/loyalty/guest-benefits', { email: 'pilot@example.com' }],
  ])('blocks cross-origin CSRF on POST %s with 403 + private, no-store', async (path, body) => {
    await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET, WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
    });
    const handler = await loadRouteHandler(path, 'POST');
    const res = await readJson<{ error: string }>(
      await handler(apiRequest(path, { method: 'POST', body, headers: CROSS_ORIGIN_HEADERS }))
    );
    expect(res.status).toBe(403);
    expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it.each([
    { path: '/api/loyalty/account', method: 'GET' as const, body: undefined, checkFlightPointsCopy: false },
    { path: '/api/loyalty/convert-coupon', method: 'POST' as const, body: { amountIls: 200 }, checkFlightPointsCopy: true },
    { path: '/api/wix/loyalty/claim', method: 'POST' as const, body: VALID_OFFPEAK_CLAIM, checkFlightPointsCopy: true },
    { path: '/api/wix/loyalty/reconcile-holds', method: 'POST' as const, body: undefined, checkFlightPointsCopy: false },
    { path: '/api/loyalty/referral', method: 'GET' as const, body: undefined, checkFlightPointsCopy: false },
    { path: '/api/loyalty/convert-gift-card', method: 'POST' as const, body: { amountIls: 200 }, checkFlightPointsCopy: false },
  ])('enforces member auth (401 unauth / 403 unverified + Audit #16 copy) on $method $path', async ({ path, method, body, checkFlightPointsCopy }) => {
    await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
    });
    const handler = await loadRouteHandler(path, method);
    const originHeaders: Record<string, string> = method === 'POST' ? { origin: TEST_ORIGIN } : {};

    const unauth = await readJson<{ error: string }>(
      await handler(apiRequest(path, { method, ...(body ? { body } : {}), headers: originHeaders }))
    );
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    if (path === '/api/wix/loyalty/reconcile-holds') {
      const nonBearer = await handler(
        apiRequest(path, { method, headers: { ...originHeaders, authorization: 'Basic abc' } })
      );
      expect(nonBearer.status).toBe(401);
    }

    const unverified = await readJson<{ error: string }>(
      await handler(
        apiRequest(path, { method, ...(body ? { body } : {}), headers: { ...originHeaders, ...bearer('tok-unverified') } })
      )
    );
    expect(unverified.status).toBe(403);
    expect(unverified.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    if (checkFlightPointsCopy) {
      expect(unverified.body.error).toContain('Flight Points');
      expect(unverified.body.error).not.toContain('Flight Credits');
    }
  });

  const flagCases: Array<{
    path: string;
    method: 'GET' | 'POST';
    env: Record<string, string>;
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
    rawBody?: string;
    expectedStatus: number;
    expectedBody?: Record<string, unknown>;
  }> = [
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
    { path: '/api/wix/loyalty/health', method: 'GET', env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: '' }, headers: bearer(CRON_SECRET), expectedStatus: 503 },
    { path: '/api/loyalty/convert-gift-card', method: 'POST', env: { WIX_LOYALTY_ENABLED: 'false' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') }, body: { amountIls: 200 }, expectedStatus: 503 },
  ];

  it.each(flagCases)('handles feature-flag/unconfigured fail-closed behavior on $method $path -> $expectedStatus', async ({ path, method, env, headers, body, rawBody, expectedStatus, expectedBody }) => {
    await loadSharedApp({ members: LOYALTY_MEMBERS, env });
    const handler = await loadRouteHandler(path, method);
    const res = await readJson<Record<string, unknown>>(
      await handler(apiRequest(path, { method, headers, ...(rawBody !== undefined ? { rawBody } : body !== undefined ? { body } : {}) }))
    );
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
    await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET, WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
    });
    const handler = await loadRouteHandler(path, 'POST');
    const nonJson = await handler(
      apiRequest(path, { method: 'POST', rawBody: '{}', headers: { ...headers, 'content-type': 'text/plain' } })
    );
    expect(nonJson.status).toBe(415);
    expect(nonJson.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    if (checkBadJson) {
      const badJson = await handler(
        apiRequest(path, { method: 'POST', rawBody: '{bad', headers: { ...headers, 'content-type': 'application/json' } })
      );
      expect(badJson.status).toBe(400);
    }
  });

  const rateLimitCases: Array<{
    path: string;
    method: 'GET' | 'POST';
    limit: number;
    okStatus: number;
    env: Record<string, string>;
    headers: Record<string, string>;
    bodyFor?: (i: number) => Record<string, unknown>;
    ip: string;
  }> = [
    { path: '/api/loyalty/account', method: 'GET', limit: 30, okStatus: 200, env: { WIX_LOYALTY_ENABLED: 'false' }, headers: bearer('tok-captain'), ip: '203.0.113.42' },
    { path: '/api/loyalty/convert-coupon', method: 'POST', limit: 10, okStatus: 409, env: { WIX_LOYALTY_ENABLED: 'true' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') }, bodyFor: (i) => ({ amountIls: 200, idempotencyKey: `rl-key-000${i}` }), ip: '203.0.113.55' },
    { path: '/api/wix/loyalty/claim', method: 'POST', limit: 10, okStatus: 409, env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') }, bodyFor: () => ({ ...VALID_OFFPEAK_CLAIM, email: 'nocontact@pilots.test' }), ip: '203.0.113.77' },
    { path: '/api/wix/loyalty/reconcile-holds', method: 'POST', limit: 15, okStatus: 200, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') }, ip: '203.0.113.88' },
    { path: '/api/loyalty/referral', method: 'GET', limit: 30, okStatus: 200, env: { WIX_LOYALTY_ENABLED: 'false' }, headers: bearer('tok-captain'), ip: '203.0.113.101' },
    { path: '/api/loyalty/referral/claim', method: 'POST', limit: 10, okStatus: 400, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET }, headers: { origin: TEST_ORIGIN }, bodyFor: () => ({ referralCode: '', friendEmail: 'bad', friendPhone: '12' }), ip: '203.0.113.102' },
    { path: '/api/wix/loyalty/referrals/settle', method: 'POST', limit: 15, okStatus: 401, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: {}, ip: '203.0.113.103' },
    { path: '/api/wix/loyalty/health', method: 'GET', limit: 15, okStatus: 401, env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET }, headers: {}, ip: '203.0.113.104' },
    { path: '/api/loyalty/convert-gift-card', method: 'POST', limit: 10, okStatus: 409, env: { WIX_LOYALTY_ENABLED: 'true' }, headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') }, bodyFor: (i) => ({ amountIls: 200, idempotencyKey: `gc-throttle-${i}` }), ip: '203.0.113.190' },
    { path: '/api/loyalty/guest-benefits', method: 'POST', limit: 12, okStatus: 400, env: { WIX_LOYALTY_ENABLED: 'true' }, headers: { origin: TEST_ORIGIN }, bodyFor: () => ({}), ip: '203.0.113.240' },
  ];

  it.each(rateLimitCases)('enforces per-IP rate limit (429 + Retry-After after $limit) on $method $path', async ({ path, method, limit, okStatus, env, headers, bodyFor, ip }) => {
    await loadSharedApp({ members: LOYALTY_MEMBERS, env });
    const handler = await loadRouteHandler(path, method);
    const rlHeaders: Record<string, string> = { ...headers, 'x-forwarded-for': ip };
    for (let i = 0; i < limit; i += 1) {
      const res = await handler(apiRequest(path, { method, ...(bodyFor ? { body: bodyFor(i) } : {}), headers: rlHeaders }));
      expect(res.status).toBe(okStatus);
    }
    const throttled = await readJson<{ error: string }>(
      await handler(apiRequest(path, { method, ...(bodyFor ? { body: bodyFor(limit) } : {}), headers: rlHeaders }))
    );
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(throttled.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it.each([
    { path: '/api/wix/loyalty/referrals/settle', method: 'POST' as const },
    { path: '/api/wix/loyalty/health', method: 'GET' as const },
  ])('rejects missing, non-Bearer, blank Bearer, and wrong cron secret (401) on $method $path', async ({ path, method }) => {
    await loadSharedApp({ env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET } });
    const handler = await loadRouteHandler(path, method);
    for (const headers of [
      {},
      { authorization: 'Basic abc' },
      { authorization: 'Bearer    ' },
      bearer('wrong-cron-secret-that-is-also-at-least-32-bytes'),
    ]) {
      const res = await readJson<{ error: string }>(await handler(apiRequest(path, { method, headers })));
      expect(res.status).toBe(401);
      expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    }
  });
});

// ---------------------------------------------------------------------------
// 2. GET /api/loyalty/account & GET /api/offers/capabilities
// ---------------------------------------------------------------------------

describe('GET /api/loyalty/account & GET /api/offers/capabilities', () => {
  it('returns { enabled: true, ...snapshot } when enabled and 503 on upstream failure', async () => {
    const app = await loadSharedApp({ members: LOYALTY_MEMBERS, env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-1', contactId: 'contact-captain-1', balance: 240, earned: 360 }),
      loyaltyTransactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-1]', createdDate: '2026-10-20T10:00:00Z' },
        { id: 't2', transactionType: 'EARN', amount: 120, description: 'Crew Club flight earn [order:ord-2]', createdDate: '2026-09-15T10:00:00Z' },
      ],
      extendedBookings: [],
      pricingPlanOrders: [],
    });

    const { GET } = await app.routes.loyaltyAccount();
    const ok = await readJson<Record<string, unknown>>(await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') })));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toMatchObject({
      enabled: true,
      accountId: 'acc-1',
      balanceIls: 240,
      totalEarnedIls: 360,
      qualifyingFlights24m: 2,
      withinCurrencyWindow: true,
      rank: { id: 'first_officer' },
      nextRank: { id: 'captain' },
    });

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
    const fail = await readJson<{ error: string }>(await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') })));
    expect(fail.status).toBe(503);
    expect(fail.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it('Bug #12: ?include=referral returns combined account + referral in a single account query', async () => {
    const app = await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
    });
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-comb', contactId: 'contact-captain-1', balance: 180, earned: 180 }),
      loyaltyTransactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-comb-1]', createdDate: '2026-10-10T10:00:00Z' },
      ],
      extendedBookings: [],
      pricingPlanOrders: [],
      giftCardsQuery: [],
      ordersSearch: [],
    });

    const { GET } = await app.routes.loyaltyAccount();
    const res = await readJson<Record<string, unknown>>(
      await GET(apiRequest('/api/loyalty/account?include=referral', { headers: bearer('tok-captain') }))
    );
    expect(res.status).toBe(200);
    expect(wix.callsFor('/loyalty-accounts/v1/accounts/query')).toHaveLength(1);
    expect(res.body).toMatchObject({
      enabled: true,
      accountId: 'acc-comb',
      balanceIls: 180,
      referral: { unlocked: true, annualRewardedCount: 0, pendingCount: 0 },
    });
    expect(String((res.body.referral as Record<string, unknown>).referralCode)).toMatch(/^CREW-REF-/);
  });

  it('?include=referral,vouchers returns vouchers, giftCards, nextGiftCardEligibleAt, native referralCode, and degrades cleanly on sub-service failures', async () => {
    const app = await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
    });
    const fiveDaysAgoIso = new Date(Date.now() - 5 * 86_400_000).toISOString();

    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-v', contactId: 'contact-captain-1', balance: 300, earned: 500 }),
      loyaltyTransactions: [
        { id: 't-earn', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-v-1]', createdDate: '2026-10-10T10:00:00Z' },
        { id: 't-gc', transactionType: 'ADJUST', amount: -200, description: 'Friend Gift Card ₪200 [gc-conv:123456abcdef]', createdDate: fiveDaysAgoIso },
      ],
      extendedBookings: [],
      pricingPlanOrders: [],
      giftCardsQuery: [],
      ordersSearch: [],
      referrals: { referringCustomer: { id: 'rc-int-1', contactId: 'contact-captain-1', referralCode: 'zu9EAVVQPYDi' } },
      loyaltyMyCoupons: {
        loyaltyCoupons: [
          {
            id: 'lc-1',
            status: 'ACTIVE',
            rewardName: 'Flight Voucher ₪200',
            createdDate: '2026-10-25T10:00:00Z',
            couponReference: { code: 'WIX-VCH-1', specification: { moneyOffAmount: 200, scope: { namespace: 'bookings' } } },
          },
        ],
      },
      giftCardsGet: [
        {
          id: 'gc-acc-1',
          codeSuffix: '4455',
          initialValue: { amount: '200' },
          balance: { amount: '200' },
          createdDate: fiveDaysAgoIso,
          notificationInfo: {
            recipient: { email: 'friend@test.io', name: 'Dana' },
            sender: { email: 'captain@pilots.test', name: 'Captain Dana' },
          },
        },
      ],
    });

    const { GET } = await app.routes.loyaltyAccount();
    const res = await readJson<Record<string, unknown>>(
      await GET(apiRequest('/api/loyalty/account?include=referral,vouchers', { headers: bearer('tok-captain') }))
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(res.body).toMatchObject({
      enabled: true,
      accountId: 'acc-v',
      referral: { unlocked: true, referralCode: 'zu9EAVVQPYDi' },
      vouchers: [{ id: 'lc-1', code: 'WIX-VCH-1', amountIls: 200, scope: 'flight', status: 'ACTIVE' }],
      giftCards: [{ id: 'gc-acc-1', codeSuffix: '4455', initialValueIls: 200, balanceIls: 200, recipientEmail: 'friend@test.io', recipientName: 'Dana', disabled: false }],
      nextGiftCardEligibleAt: null,
    });

    // Graceful degradation when coupon/gift-card/referral list endpoints fail
    await resetRuntimeCaches();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-v', contactId: 'contact-captain-1', balance: 300, earned: 500 }),
      loyaltyTransactions: [],
      extendedBookings: [],
      pricingPlanOrders: [],
      fallback: () => jsonResponse({ error: 'sub-service down' }, 500),
    });
    const degraded = await readJson<Record<string, unknown>>(
      await GET(apiRequest('/api/loyalty/account?include=referral,vouchers', { headers: bearer('tok-captain') }))
    );
    expect(degraded.status).toBe(200);
    expect(degraded.body.vouchers).toEqual([]);
    expect(degraded.body.giftCards).toEqual([]);
    expect(degraded.body.nextGiftCardEligibleAt).toBeNull();
  });

  it.each([
    { label: 'all off', env: {}, expected: { birthdayDiscountEnforceable: false, wixBirthdayPricingProviderEnabled: false, wixLoyaltyEnabled: false } },
    { label: 'avail + pricing on, loyalty off', env: { ...PRICING_PROVIDER_ENV, NEXT_PUBLIC_WIX_CLIENT_ID: 'v', WIX_AVAILABILITY_ADAPTER_ENABLED: 'true', WIX_LOYALTY_ENABLED: 'false' }, expected: { birthdayDiscountEnforceable: true, wixBirthdayPricingProviderEnabled: true, wixLoyaltyEnabled: false } },
    { label: 'loyalty on, avail off', env: { ...PRICING_PROVIDER_ENV, NEXT_PUBLIC_WIX_CLIENT_ID: 'v', WIX_AVAILABILITY_ADAPTER_ENABLED: 'false', WIX_LOYALTY_ENABLED: 'true' }, expected: { birthdayDiscountEnforceable: false, wixBirthdayPricingProviderEnabled: false, wixLoyaltyEnabled: false } },
    { label: 'all three on', env: { ...PRICING_PROVIDER_ENV, NEXT_PUBLIC_WIX_CLIENT_ID: 'v', WIX_AVAILABILITY_ADAPTER_ENABLED: 'true', WIX_LOYALTY_ENABLED: 'true' }, expected: { birthdayDiscountEnforceable: true, wixBirthdayPricingProviderEnabled: true, wixLoyaltyEnabled: true } },
  ])('GET /api/offers/capabilities ($label)', async ({ env, expected }) => {
    await loadSharedApp({ env });
    const { GET } = await import('@/app/api/offers/capabilities/route');
    const res = await readJson(await GET());
    expect(res.status).toBe(200);
    expect(res.body).toEqual(expected);
  });
});

// ---------------------------------------------------------------------------
// 3. POST /api/loyalty/convert-coupon
// ---------------------------------------------------------------------------

describe('POST /api/loyalty/convert-coupon', () => {
  const REWARDS_PAYLOAD = {
    rewards: [
      { id: 'rwd-int-flight-200', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } } },
      { id: 'rwd-int-plan-800', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'pricingPlans' }, fixedAmount: { amount: 800 } } },
    ],
  };

  it('rejects invalid tiers/scopes/keys (400) and verified member without contactId (409)', async () => {
    await loadSharedApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
    const { POST } = await import('@/app/api/loyalty/convert-coupon/route');

    for (const invalidPayload of [
      { amountIls: 200 },
      { scope: 'flight', amountIls: 200, idempotencyKey: '   ' },
      { scope: 'flight', amountIls: 200, idempotencyKey: 'short' },
      { amountIls: 25, idempotencyKey: 'valid-key-0001' },
      { amountIls: 75, idempotencyKey: 'valid-key-0002' },
      { amountIls: 300, idempotencyKey: 'valid-key-0003' },
      { scope: 'flight', amountIls: 75, idempotencyKey: 'valid-key-0004' },
      { scope: 'flight', amountIls: 300, idempotencyKey: 'valid-key-0005' },
      { scope: 'flight', amountIls: 800, idempotencyKey: 'valid-key-0006' },
      { scope: 'plan', amountIls: 100, idempotencyKey: 'valid-key-0007' },
      { scope: 'plan', amountIls: 500, idempotencyKey: 'valid-key-0008' },
      { scope: 'other', amountIls: 200, idempotencyKey: 'valid-key-0009' },
    ]) {
      const bad = await postJson(POST, '/api/loyalty/convert-coupon', invalidPayload, bearer('tok-captain'));
      expect(bad.status, JSON.stringify(invalidPayload)).toBe(400);
    }

    const noContact = await postJson(POST, '/api/loyalty/convert-coupon', { amountIls: 200, idempotencyKey: 'nocontact-key-1' }, bearer('tok-nocontact'));
    expect(noContact.status).toBe(409);
  });

  it('converts flight (₪200), omitted amountIls (rank-resolved + snapshot fallback), and plan (₪800 managed fallback), and handles 409/503', async () => {
    const app = await loadSharedApp({ members: LOYALTY_MEMBERS, env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    const { POST } = await import('@/app/api/loyalty/convert-coupon/route');

    // 1. Flight voucher via member redeem-my-coupon
    const wixFlight = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', contactId: 'contact-captain-1', revision: 3, balance: 2500, tier: { name: 'Fleet Captain' } }),
      loyaltyTransactions: [],
      loyaltyMyCoupons: { loyaltyCoupons: [] },
      loyaltyRewards: REWARDS_PAYLOAD,
      loyaltyRedeemCoupon: { coupon: { id: 'cpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200' } } },
    });
    const ok = await postJson(POST, '/api/loyalty/convert-coupon', { amountIls: 200, idempotencyKey: 'convert-req-001' }, bearer('tok-captain'));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toEqual({
      id: 'cpn-200',
      code: 'WIX-FLT200',
      scope: 'flight',
      amountIls: 200,
      pointsSpent: 1800,
      minOrderIls: 450,
      remainingBalanceIls: 700,
    });
    const redeemCall = wixFlight.callsFor('/redeem-my-coupon')[0];
    expect(redeemCall?.headers.authorization).toBe('Bearer tok-captain');
    expect(redeemCall?.body).toEqual({ rewardId: 'rwd-int-flight-200' });

    // 1b. Omitting amountIls resolves rank from Crew Club snapshot (and degrades cleanly on bookings error)
    let snapshotFailFirst = false;
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', contactId: 'contact-captain-1', revision: 3, balance: 1200 }),
      loyaltyTransactions: [],
      loyaltyMyCoupons: { loyaltyCoupons: [] },
      loyaltyCouponsQuery: [],
      extendedBookings: () => (snapshotFailFirst ? jsonResponse({ message: 'err' }, 500) : jsonResponse({ extendedBookings: [] })),
      pricingPlanOrders: [],
      loyaltyRewards: REWARDS_PAYLOAD,
      loyaltyRedeemCoupon: {
        coupon: { id: 'cpn-50', status: 'ACTIVE', couponReference: { code: 'WIX-FLT50', specification: { moneyOffAmount: 50 } } },
      },
    });
    const rankResolved = await postJson(POST, '/api/loyalty/convert-coupon', { scope: 'flight', idempotencyKey: 'rank-res-key-01' }, bearer('tok-captain'));
    expect(rankResolved.status).toBe(200);
    expect(rankResolved.body).toMatchObject({ code: 'WIX-FLT50', amountIls: 50, pointsSpent: 600 });

    snapshotFailFirst = true;
    const rankFallback = await postJson(POST, '/api/loyalty/convert-coupon', { scope: 'flight', idempotencyKey: 'rank-res-key-02' }, bearer('tok-captain'));
    expect(rankFallback.status).toBe(200);
    expect(rankFallback.body).toMatchObject({ code: 'WIX-FLT50', amountIls: 50, pointsSpent: 600 });

    // 1c. Transient /my-coupons + /coupons/query failure returns 503 without minting
    const wixTransient = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', contactId: 'contact-captain-1', revision: 3, balance: 1200 }),
      loyaltyTransactions: [],
      loyaltyMyCoupons: jsonResponse({ error: 'temporary outage' }, 503),
      loyaltyCouponsQuery: jsonResponse({ error: 'temporary outage' }, 503),
      loyaltyRewards: REWARDS_PAYLOAD,
      loyaltyRedeemCoupon: () => { throw new Error('must not mint when recent-coupon lookup fails'); },
      loyaltyCouponsCreate: () => { throw new Error('must not mint when recent-coupon lookup fails'); },
    });
    const transientFail = await postJson(POST, '/api/loyalty/convert-coupon', { scope: 'flight', idempotencyKey: 'transient-503-01' }, bearer('tok-captain'));
    expect(transientFail.status).toBe(503);
    expect(wixTransient.callsFor('/redeem-my-coupon', 'POST')).toHaveLength(0);
    expect(wixTransient.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(0);

    // 2. Plan voucher (₪800) falls back to managed POST /loyalty-coupons/v1/coupons on member 403
    const wixPlan = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', contactId: 'contact-captain-1', revision: 4, balance: 6000, tier: { name: 'Fleet Captain' } }),
      loyaltyTransactions: [],
      loyaltyMyCoupons: { loyaltyCoupons: [] },
      loyaltyCouponsQuery: [],
      loyaltyRewards: REWARDS_PAYLOAD,
      loyaltyRedeemCoupon: jsonResponse({ error: 'forbidden' }, 403),
      loyaltyCouponsCreate: { coupon: { id: 'cpn-plan-800', status: 'ACTIVE', couponReference: { code: 'WIX-PLN800' } } },
    });
    const okPlan = await postJson(POST, '/api/loyalty/convert-coupon', { scope: 'plan', amountIls: 800, idempotencyKey: 'convert-plan-001' }, bearer('tok-captain'));
    expect(okPlan.status).toBe(200);
    expect(okPlan.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(okPlan.body).toEqual({
      id: 'cpn-plan-800',
      code: 'WIX-PLN800',
      scope: 'plan',
      amountIls: 800,
      pointsSpent: 5200,
      minOrderIls: 2500,
      remainingBalanceIls: 800,
    });
    expect(wixPlan.bodiesFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')[0]).toEqual({ rewardId: 'rwd-int-plan-800', loyaltyAccountId: 'acc-c' });

    // 3. Bug #3: duplicate cross-isolate ACTIVE coupon -> 409 duplicate-request
    await resetRuntimeCaches();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-1', revision: 2, balance: 2500, tier: { name: 'Fleet Captain' } }),
      loyaltyTransactions: [],
      loyaltyRewards: { rewards: [{ id: 'rwd-int-dup', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' } } }] },
      loyaltyMyCoupons: {
        loyaltyCoupons: [{ id: 'lc-dup', status: 'ACTIVE', rewardId: 'rwd-int-dup', createdDate: new Date(Date.now() - 5_000).toISOString(), couponReference: { code: 'WIX-DUP' } }],
      },
    });
    const dupRes = await postJson<{ code?: string }>(POST, '/api/loyalty/convert-coupon', { amountIls: 200, idempotencyKey: 'retry-0001' }, bearer('tok-captain'));
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('duplicate-request');

    // 4. Insufficient balance -> 409 (flight & plan)
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', balance: 150, tier: { name: 'Fleet Captain' } }),
      loyaltyTransactions: [],
    });
    expect((await postJson(POST, '/api/loyalty/convert-coupon', { amountIls: 200, idempotencyKey: 'insuff-key-0001' }, bearer('tok-captain'))).status).toBe(409);
    expect((await postJson(POST, '/api/loyalty/convert-coupon', { scope: 'plan', amountIls: 800, idempotencyKey: 'insuff-key-0002' }, bearer('tok-captain'))).status).toBe(409);

    // 5. Upstream 500 -> 503
    await app.resetRateLimits();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500)));
    expect((await postJson(POST, '/api/loyalty/convert-coupon', { amountIls: 200, idempotencyKey: 'upstream-key-01' }, bearer('tok-captain'))).status).toBe(503);
  });
});

// ---------------------------------------------------------------------------
// 4. POST /api/wix/loyalty/claim (Direct Redeem, Burn Path #3, Audit #2, Bug #5)
// ---------------------------------------------------------------------------

describe('POST /api/wix/loyalty/claim', () => {
  it('validates schema/dates/times/packages/caps/foreign-email (400/409/503) and places atomic hold + signed HMAC claim (200)', async () => {
    const app = await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST } = await import('@/app/api/wix/loyalty/claim/route');

    // Invalid schema / dates / times / ineligible packages -> 400
    for (const invalidBody of [
      { ...VALID_OFFPEAK_CLAIM, redeemIls: 10 },
      { ...VALID_OFFPEAK_CLAIM, email: 'not-an-email' },
      { ...VALID_OFFPEAK_CLAIM, flightDate: '2026-02-30' },
      { ...VALID_OFFPEAK_CLAIM, startTime: '25:00' },
      { ...VALID_OFFPEAK_CLAIM, packageId: 'pkg-unknown-999' },
      { ...VALID_OFFPEAK_CLAIM, packageId: 'pkg-promo-45' },
    ]) {
      expect((await postJson(POST, '/api/wix/loyalty/claim', invalidBody, bearer('tok-captain'))).status).toBe(400);
    }

    // Bug #5: upgradeId on PRO or FoF packages -> 400
    await app.resetRateLimits();
    for (const packageId of ['pkg-pro-60', 'pkg-fear-of-flying-90']) {
      const res = await postJson(
        POST,
        '/api/wix/loyalty/claim',
        { packageId, flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'extra_jumpseat', selectedAddonIds: ['addon-extra-seat'], email: 'captain@pilots.test' },
        bearer('tok-captain')
      );
      expect(res.status, packageId).toBe(400);
    }

    // Audit #2: foreign email rejected with 400 before touching Wix
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const foreignRes = await postJson<{ error: string }>(
      POST,
      '/api/wix/loyalty/claim',
      { ...VALID_OFFPEAK_CLAIM, email: 'victim-stranger@other.test', phone: '050-9999999' },
      bearer('tok-captain')
    );
    expect(foreignRes.status).toBe(400);
    expect(foreignRes.body.error).toBe('Sign in with the same email address used for this booking to redeem Flight Points.');
    expect(fetchMock).not.toHaveBeenCalled();

    // Missing contactId -> 409; account read network error -> 503
    expect((await postJson(POST, '/api/wix/loyalty/claim', { ...VALID_OFFPEAK_CLAIM, email: 'nocontact@pilots.test' }, bearer('tok-nocontact'))).status).toBe(409);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network')));
    expect((await postJson(POST, '/api/wix/loyalty/claim', VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);

    // Insufficient balance (<25) -> 409; over 30% peak cap & 50% off-peak cap -> 409
    await app.resetRateLimits();
    await resetRuntimeCaches();
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-low', balance: 20 }), loyaltyTransactions: [] });
    expect((await postJson(POST, '/api/wix/loyalty/claim', VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(409);

    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-cap', balance: 5000 }), loyaltyTransactions: [] });
    expect((await postJson(POST, '/api/wix/loyalty/claim', { ...VALID_OFFPEAK_CLAIM, flightDate: '2026-11-18', startTime: '19:00', redeemIls: 250 }, bearer('tok-captain'))).status).toBe(409);
    expect((await postJson(POST, '/api/wix/loyalty/claim', { ...VALID_OFFPEAK_CLAIM, redeemIls: 350 }, bearer('tok-captain'))).status).toBe(409);

    // Happy path: atomic hold (-2000 pts) + signed HMAC claim + Audit #2 1-key email binding (body phone ignored)
    const wixOk = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-ok', contactId: 'contact-captain-1', revision: '9', balance: 4000 }),
      loyaltyTransactions: [],
      adjustPoints: { account: { id: 'acc-ok', revision: 10, points: { balance: 2000 } } },
    });
    const ok = await postJson(
      POST,
      '/api/wix/loyalty/claim',
      { ...VALID_OFFPEAK_CLAIM, email: '  CAPTAIN@PILOTS.TEST ', phone: '050-9999999' },
      bearer('tok-captain')
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toMatchObject({ applied: true, fieldId: CLAIM_FIELD_ID, discountIls: 200, creditsChargedIls: 2000, remainingBalanceIls: 2000 });
    expect(wixOk.bodiesFor('/adjust-points')).toEqual([expect.objectContaining({ amount: -2000, revision: 9 })]);

    const verified = await verifyPromotionClaim(String(ok.body.token), CLAIM_SECRET, new Date('2026-11-01T08:00:00+02:00'));
    expect(verified).toMatchObject({ promoKind: 'loyalty', packageId: 'pkg-captain-60', flightDate: '2026-11-15', discountIls: 200, discountPercent: 0 });
    expect(verified?.holdId).toBeTruthy();
    expect(verified?.identityKeys).toHaveLength(1); // Audit #2: authenticated email only, unverified phone not bound

    // Point hold fails -> 503
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-ok', revision: 9, balance: 4000 }),
      loyaltyTransactions: [],
      adjustPoints: jsonResponse({ error: 'hold fail' }, 500),
    });
    expect((await postJson(POST, '/api/wix/loyalty/claim', VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);
  });

  it('Burn Path #3: offpeak_plus_30m, extra_jumpseat, and offpeak_module enforce eligibility, selectedAddonIds, and point deductions', async () => {
    const app = await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST } = await import('@/app/api/wix/loyalty/claim/route');

    // 1. offpeak_plus_30m happy path (-900 pts, ₪160 discount), peak (400), wrong pkg (400), low balance (409)
    const wixUpg = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-upg', contactId: 'contact-captain-1', revision: '5', balance: 1200 }),
      loyaltyTransactions: [],
      adjustPoints: (call) => {
        const amount = (call.body as { amount: number }).amount;
        return { account: { id: 'acc-upg', revision: 6, points: { balance: 1200 + amount } } };
      },
    });
    const ok = await postJson(POST, '/api/wix/loyalty/claim', VALID_UPGRADE_CLAIM, bearer('tok-captain'));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toMatchObject({ applied: true, fieldId: CLAIM_FIELD_ID, discountIls: 160, creditsChargedIls: 900, upgradeId: 'offpeak_plus_30m', remainingBalanceIls: 300 });
    expect(wixUpg.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-900]);
    const verified = await verifyPromotionClaim(String(ok.body.token), CLAIM_SECRET, new Date('2026-11-01T08:00:00+02:00'));
    expect(verified).toMatchObject({ promoKind: 'loyalty', packageId: 'pkg-ultimate-90', flightDate: '2026-11-15', discountIls: 160, upgradeId: 'offpeak_plus_30m' });

    expect((await postJson(POST, '/api/wix/loyalty/claim', { ...VALID_UPGRADE_CLAIM, flightDate: '2026-11-18', startTime: '19:00' }, bearer('tok-captain'))).status).toBe(400);
    expect((await postJson(POST, '/api/wix/loyalty/claim', { ...VALID_UPGRADE_CLAIM, packageId: 'pkg-captain-60' }, bearer('tok-captain'))).status).toBe(400);

    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-low', balance: 899 }), loyaltyTransactions: [] });
    expect((await postJson(POST, '/api/wix/loyalty/claim', VALID_UPGRADE_CLAIM, bearer('tok-captain'))).status).toBe(409);

    // 2. extra_jumpseat & offpeak_module selectedAddonIds enforcement
    await app.resetRateLimits();
    const wixAddons = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-addon', contactId: 'contact-captain-1', revision: '2', balance: 2000 }),
      loyaltyTransactions: [],
      adjustPoints: (call) => {
        const amount = (call.body as { amount: number }).amount;
        return { account: { id: 'acc-addon', revision: 3, points: { balance: 2000 + amount } } };
      },
    });
    const basePeak = { packageId: 'pkg-captain-60', flightDate: '2026-11-18', startTime: '19:00', email: 'captain@pilots.test' };
    const baseOffpeak = { packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', email: 'captain@pilots.test' };

    for (const invalidAddonClaim of [
      { ...basePeak, upgradeId: 'extra_jumpseat' },
      { ...basePeak, upgradeId: 'extra_jumpseat', selectedAddonIds: ['addon-cold-dark'] },
      { ...baseOffpeak, upgradeId: 'offpeak_module', selectedAddonIds: ['addon-extra-seat'] },
      { ...basePeak, upgradeId: 'offpeak_module', selectedAddonIds: ['addon-cold-dark'] },
    ]) {
      const bad = await postJson(POST, '/api/wix/loyalty/claim', invalidAddonClaim, bearer('tok-captain'));
      expect(bad.status).toBe(400);
      expect(bad.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    }

    const jsOk = await postJson(POST, '/api/wix/loyalty/claim', { ...basePeak, upgradeId: 'extra_jumpseat', selectedAddonIds: ['addon-extra-seat'] }, bearer('tok-captain'));
    expect(jsOk.status).toBe(200);
    expect(jsOk.body).toMatchObject({ applied: true, fieldId: CLAIM_FIELD_ID, discountIls: 90, creditsChargedIls: 450, upgradeId: 'extra_jumpseat', remainingBalanceIls: 1550 });

    const modCold = await postJson(POST, '/api/wix/loyalty/claim', { ...baseOffpeak, upgradeId: 'offpeak_module', selectedAddonIds: ['addon-cold-dark'] }, bearer('tok-captain'));
    expect(modCold.status).toBe(200);
    expect(modCold.body).toMatchObject({ applied: true, fieldId: CLAIM_FIELD_ID, discountIls: 200, creditsChargedIls: 1100, upgradeId: 'offpeak_module', remainingBalanceIls: 900 });

    await app.resetRateLimits();
    const modIfr = await postJson(POST, '/api/wix/loyalty/claim', { ...baseOffpeak, upgradeId: 'offpeak_module', selectedAddonIds: ['addon-xwind-ifr'] }, bearer('tok-captain'));
    expect(modIfr.status).toBe(200);
    expect(modIfr.body).toMatchObject({ applied: true, discountIls: 200, creditsChargedIls: 1100, upgradeId: 'offpeak_module' });
    expect(wixAddons.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-450, -1100, -1100]);
  });
});

// ---------------------------------------------------------------------------
// 5. Webhooks (order-paid & order-reversed) + Hold Reconciliation
// ---------------------------------------------------------------------------

describe('Phase 1.5 Crew Club webhooks & hold reconciliation API routes', () => {
  it.each([
    '/api/wix/loyalty/webhooks/order-paid',
    '/api/wix/loyalty/webhooks/order-reversed',
  ])('rejects oversized body (413) and invalid JWT (401) on POST %s', async (path) => {
    await loadSharedApp({ env: webhookEnv() });
    const POST = await loadRouteHandler(path, 'POST');
    const oversized = await readJson(await POST(apiRequest(path, { method: 'POST', rawBody: 'x'.repeat(65 * 1024) })));
    expect(oversized.status).toBe(413);
    expect(oversized.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    const badJwt = await readJson(await POST(apiRequest(path, { method: 'POST', rawBody: 'not.a.valid-jwt' })));
    expect(badJwt.status).toBe(401);
    expect(badJwt.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it('order-paid settles RS256 earn, settled-hold, discounted orders (200), ignores wrong eventType (Bug #4), and returns 503 on error', async () => {
    await loadSharedApp({ env: webhookEnv() });
    const { POST } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');

    createWixMockRouter({
      loyaltyAccount: null,
      loyaltyAccountCreate: { account: { id: 'acc-wh-1', contactId: 'contact-wh-1', revision: 1, points: { balance: 0 } } },
      extendedBookings: [],
      pricingPlanOrders: [],
      earnPoints: { account: { id: 'acc-wh-1', revision: 2, points: { balance: 690 } } },
    });

    const earnJwt = await signOrderWebhook({
      eventType: 'ORDER_PAID',
      entity: { id: 'ord-wh-earn-1', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] },
    });
    const earnRes = await readJson(await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: earnJwt })));
    expect(earnRes.status).toBe(200);
    expect(earnRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(earnRes.body).toEqual({ action: 'earned', earnedIls: 690, newBalanceIls: 690, accountId: 'acc-wh-1' });

    const holdToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-10',
      discountIls: 150,
      holdId: 'hold-wh-1',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date(Date.now() - 3_600_000),
      ttlSeconds: 60,
    });
    const holdJwt = await signOrderWebhook({
      eventType: 'ORDER_PAID',
      entity: {
        id: 'ord-wh-hold-1',
        buyerInfo: { contactId: 'contact-wh-1' },
        lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { customFields: [{ id: CLAIM_FIELD_ID, value: holdToken }] } }, quantity: 1, price: 540 }],
      },
    });
    const holdRes = await readJson(await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: holdJwt })));
    expect(holdRes.status).toBe(200);
    expect(holdRes.body).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-wh-1', discountIls: 150 });

    const discJwt = await signOrderWebhook({
      eventType: 'ORDER_PAID',
      entity: {
        id: 'ord-wh-disc-1',
        buyerInfo: { contactId: 'contact-wh-1' },
        appliedDiscounts: [{ coupon: { code: 'SAVE15' } }],
        lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 586 }],
      },
    });
    const discRes = await readJson(await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: discJwt })));
    expect(discRes.status).toBe(200);
    expect(discRes.body).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    // Bug #4: non-order_paid event ignored with 0 Wix calls
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    const ignoredJwt = await signOrderWebhook({
      eventType: 'ORDER_CANCELED',
      entity: { id: 'ord-wrong-evt-1', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] },
    });
    const ignoredRes = await readJson(await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: ignoredJwt })));
    expect(ignoredRes.status).toBe(200);
    expect(ignoredRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ignoredRes.body).toEqual({ action: 'ignored-event-type', earnedIls: 0 });
    expect(noopFetch).not.toHaveBeenCalled();

    // Upstream 500 -> 503
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
    const failed = await readJson(await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: earnJwt })));
    expect(failed.status).toBe(503);
    expect(failed.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it('order-reversed restores hold + revokes earned (200), ignores wrong eventType (Bug #4), and returns 503 on error', async () => {
    await loadSharedApp({ env: webhookEnv() });
    const { POST } = await import('@/app/api/wix/loyalty/webhooks/order-reversed/route');

    const loyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-10',
      discountIls: 100,
      holdId: 'hold-rev-int',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date(Date.now() - 3_600_000),
      ttlSeconds: 60,
    });

    let balance = 200;
    let revision = 2;
    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-rev-int', contactId: 'contact-wh-1', revision, balance })] }),
      loyaltyTransactions: [
        { id: 'tx-e1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-rev-int-1]', createdDate: '2026-10-25T10:00:00Z' },
      ],
      adjustPoints: (call) => {
        balance += (call.body as { amount: number }).amount;
        revision += 1;
        return { account: { id: 'acc-rev-int', revision, points: { balance } } };
      },
    });

    const reverseJwt = await signOrderWebhook({
      eventType: 'ORDER_REFUNDED',
      entity: {
        id: 'ord-rev-int-1',
        buyerInfo: { contactId: 'contact-wh-1' },
        lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { customFields: [{ id: CLAIM_FIELD_ID, value: loyaltyToken }] } }, quantity: 1, price: 590 }],
      },
    });
    const ok = await readJson(await POST(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: reverseJwt })));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toEqual({ action: 'reversed', restoredIls: 1000, revokedIls: 60, newBalanceIls: 1140 });

    // Bug #4: non-reversal event ignored with 0 Wix calls
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    const ignoredJwt = await signOrderWebhook({
      eventType: 'ORDER_PAID',
      entity: { id: 'ord-wrong-evt-2', buyerInfo: { contactId: 'contact-wh-1' } },
    });
    const revIgnored = await readJson(await POST(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: ignoredJwt })));
    expect(revIgnored.status).toBe(200);
    expect(revIgnored.body).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });
    expect(noopFetch).not.toHaveBeenCalled();

    // Upstream 500 -> 503
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
    const errRes = await readJson(await POST(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: reverseJwt })));
    expect(errRes.status).toBe(503);
    expect(errRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it('Audit #8 & #14: authenticates HMAC CLI webhooks when RS256 is disabled, rejects tampered/stale HMAC (401), and supports RS256-only config', async () => {
    await loadSharedApp({
      env: {
        ...MANAGED_WIX_TEST_ENV,
        WIX_LOYALTY_ENABLED: 'true',
        WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'false',
        WIX_LOYALTY_WEBHOOK_APP_ID: '',
        WIX_LOYALTY_WEBHOOK_PUBLIC_KEY: '',
        WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: '',
        WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: '',
        WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET,
        WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID,
      },
    });
    const { POST: postPaid } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');
    const { POST: postReversed } = await import('@/app/api/wix/loyalty/webhooks/order-reversed/route');

    const nowSec = Math.floor(Date.now() / 1_000);
    let balance = 0;
    let revision = 1;
    const loyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-10',
      discountIls: 100,
      holdId: 'hold-hmac-cli-1',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date(Date.now() - 3_600_000),
      ttlSeconds: 60,
    });

    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-hmac', contactId: 'contact-hmac-1', revision, balance })] }),
      loyaltyTransactions: () => ({
        loyaltyTransactions:
          balance > 0
            ? [{ id: 'tx-hmac-e', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-hmac-1]', createdDate: '2026-11-01T08:00:00Z' }]
            : [],
      }),
      extendedBookings: [],
      pricingPlanOrders: [],
      earnPoints: () => {
        balance += 690;
        revision += 1;
        return { account: { id: 'acc-hmac', revision, points: { balance } } };
      },
      adjustPoints: (call) => {
        balance += (call.body as { amount: number }).amount;
        revision += 1;
        return { account: { id: 'acc-hmac', revision, points: { balance } } };
      },
    });

    const paidBody = JSON.stringify({
      eventType: 'ORDER_PAID',
      entity: { id: 'ord-hmac-1', paymentStatus: 'PAID', buyerInfo: { contactId: 'contact-hmac-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] },
    });
    const paidHeaders = await signCliOrderWebhook(paidBody, CLAIM_SECRET, nowSec);
    const paidRes = await readJson(await postPaid(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: paidBody, headers: paidHeaders })));
    expect(paidRes.status).toBe(200);
    expect(paidRes.body).toEqual({ action: 'earned', earnedIls: 690, newBalanceIls: 690, accountId: 'acc-hmac' });

    const badPaid = await postPaid(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: paidBody, headers: { ...paidHeaders, 'x-simdream-webhook-signature': 'AAAAinvalidSig' } }));
    expect(badPaid.status).toBe(401);

    const reversedBody = JSON.stringify({
      eventType: 'ORDER_CANCELED',
      entity: {
        id: 'ord-hmac-1',
        status: 'CANCELED',
        buyerInfo: { contactId: 'contact-hmac-1' },
        lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { customFields: [{ id: CLAIM_FIELD_ID, value: loyaltyToken }] } }, quantity: 1, price: 590 }],
      },
    });
    const revHeaders = await signCliOrderWebhook(reversedBody, CLAIM_SECRET, nowSec);
    const revRes = await readJson(await postReversed(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: reversedBody, headers: revHeaders })));
    expect(revRes.status).toBe(200);
    expect(revRes.body).toEqual({ action: 'reversed', restoredIls: 1000, revokedIls: 690, newBalanceIls: 1000 });

    const staleHeaders = await signCliOrderWebhook(reversedBody, CLAIM_SECRET, nowSec - 600);
    expect((await postReversed(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: reversedBody, headers: staleHeaders }))).status).toBe(401);

    // Partial events -> 200 ignored-event-type
    const partialPaidBody = JSON.stringify({ eventType: 'ORDER_PAID', entity: { id: 'ord-p', paymentStatus: 'PARTIALLY_PAID', buyerInfo: { contactId: 'contact-hmac-1' } } });
    expect((await readJson(await postPaid(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: partialPaidBody, headers: await signCliOrderWebhook(partialPaidBody, CLAIM_SECRET, nowSec) })))).body).toEqual({ action: 'ignored-event-type', earnedIls: 0 });

    const partialRefBody = JSON.stringify({ eventType: 'ORDER_REFUNDED', entity: { id: 'ord-pr', paymentStatus: 'PARTIALLY_REFUNDED', buyerInfo: { contactId: 'contact-hmac-1' } } });
    expect((await readJson(await postReversed(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: partialRefBody, headers: await signCliOrderWebhook(partialRefBody, CLAIM_SECRET, nowSec) })))).body).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });

    // RS256-only config (no WIX_BIRTHDAY_CLAIM_SECRET) still works on both routes
    await loadSharedApp({ env: webhookEnv({ WIX_BIRTHDAY_CLAIM_SECRET: '' }) });
    const ignoredPaidJwt = await signOrderWebhook({ eventType: 'ORDER_CANCELED', entity: { id: 'ord-r1', status: 'CANCELED', buyerInfo: { contactId: 'contact-wh-1' } } });
    const ignoredRevJwt = await signOrderWebhook({ eventType: 'ORDER_PAID', entity: { id: 'ord-r2', paymentStatus: 'PAID', buyerInfo: { contactId: 'contact-wh-1' } } });
    expect((await readJson(await postPaid(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: ignoredPaidJwt })))).body).toEqual({ action: 'ignored-event-type', earnedIls: 0 });
    expect((await readJson(await postReversed(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: ignoredRevJwt })))).body).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });
  });

  it('POST /api/wix/loyalty/reconcile-holds handles cron cross-origin (200/400/401), member own-contactId scoping, Finding #11 tx-503 fail-closed, and upstream 503', async () => {
    await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
    });
    const { POST } = await import('@/app/api/wix/loyalty/reconcile-holds/route');
    const expiredAt = new Date(Date.now() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();

    const wixCron = createWixMockRouter({
      loyaltyAccount: (call) => {
        const contactId = (call.body as { query: { filter: { contactId: { $eq: string } } } }).query.filter.contactId.$eq;
        return { loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-cron', contactId, revision: 1, balance: 100 })] };
      },
      loyaltyTransactions: [
        { id: 'tx-h', transactionType: 'ADJUST', amount: -125, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-cron-1'), createdDate: expiredAt },
      ],
      loyaltyAccountById: { account: { id: 'acc-cron', revision: 1 } },
      extendedBookings: [],
      adjustPoints: { account: { id: 'acc-cron', revision: 2, points: { balance: 225 } } },
    });

    // Cron Bearer succeeds even cross-origin
    const cronOk = await readJson(
      await POST(apiRequest('/api/wix/loyalty/reconcile-holds', { method: 'POST', body: { contactId: 'contact-target-99' }, headers: { ...bearer(CRON_SECRET), ...CROSS_ORIGIN_HEADERS } }))
    );
    expect(cronOk.status).toBe(200);
    expect(cronOk.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(cronOk.body).toEqual({ releasedCount: 1, releasedIls: 125, balanceIls: 225 });
    expect(wixCron.bodiesFor<{ query: { filter: { contactId: { $eq: string } } } }>('/loyalty-accounts/v1/accounts/query').map((b) => b.query.filter.contactId.$eq)).toEqual(['contact-target-99']);

    // Blank contactId -> 400; wrong cron secret -> 401
    expect((await POST(apiRequest('/api/wix/loyalty/reconcile-holds', { method: 'POST', body: { contactId: '   ' }, headers: bearer(CRON_SECRET) }))).status).toBe(400);
    expect((await postJson(POST, '/api/wix/loyalty/reconcile-holds', { contactId: 'contact-target-99' }, bearer('wrong-cron-secret-that-does-not-match-at-all'))).status).toBe(401);

    // Verified member without contactId -> 200 zeroed
    const noContact = await postJson(POST, '/api/wix/loyalty/reconcile-holds', undefined, bearer('tok-nocontact'));
    expect(noContact.status).toBe(200);
    expect(noContact.body).toEqual({ releasedCount: 0, releasedIls: 0, balanceIls: 0 });

    // Verified member reconciles ONLY own contactId even if body supplies victim contactId
    const wixSelf = createWixMockRouter({ loyaltyAccount: null });
    const selfRes = await postJson(POST, '/api/wix/loyalty/reconcile-holds', { contactId: 'contact-victim-other' }, bearer('tok-captain'));
    expect(selfRes.status).toBe(200);
    expect(selfRes.body).toEqual({ releasedCount: 0, releasedIls: 0, balanceIls: 0 });
    expect(wixSelf.bodiesFor<{ query: { filter: { contactId: { $eq: string } } } }>('/loyalty-accounts/v1/accounts/query').map((b) => b.query.filter.contactId.$eq)).toEqual(['contact-captain-1']);

    // Upstream 500 -> 503
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500)));
    expect((await postJson(POST, '/api/wix/loyalty/reconcile-holds', undefined, bearer('tok-captain'))).status).toBe(503);

    // Finding #11: transaction-read 503 fails closed with HTTP 503
    await resetRuntimeCaches();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-tx503', contactId: 'contact-captain-1', revision: 2, balance: 250 }),
      loyaltyTransactions: jsonResponse({ error: 'transactions down' }, 503),
    });
    const txFail = await postJson(POST, '/api/wix/loyalty/reconcile-holds', undefined, bearer('tok-captain'));
    expect(txFail.status).toBe(503);
    expect(txFail.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });
});

// ---------------------------------------------------------------------------
// 6. Wingman Referral Routes & Health Check
// ---------------------------------------------------------------------------

describe('Phase 2 Crew Club referral & health API routes', () => {
  it('GET /api/loyalty/referral returns enabled status (200) and 503 on upstream failure', async () => {
    const app = await loadSharedApp({
      members: LOYALTY_MEMBERS,
      env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
    });
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-ref', contactId: 'contact-captain-1', balance: 120, earned: 180 }),
      loyaltyTransactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-ref-1]', createdDate: '2026-10-10T10:00:00Z' },
        { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman [wingman-gc:o1]', createdDate: '2026-10-12T10:00:00Z' },
      ],
      extendedBookings: [],
      pricingPlanOrders: [],
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      ordersSearch: { orders: [], metadata: { hasNext: false } },
    });

    const { GET } = await app.routes.loyaltyReferral();
    const ok = await readJson<Record<string, unknown>>(await GET(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') })));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toMatchObject({
      enabled: true,
      unlocked: true,
      annualRewardedCount: 1,
      pendingCount: 0,
      annualCap: 10,
      friendDiscountIls: 50,
      referrerGiftCardIls: 100,
      minFlightMinutes: 60,
    });
    expect(String(ok.body.referralCode)).toMatch(/^CREW-REF-/);

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
    const fail = await readJson(await GET(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') })));
    expect(fail.status).toBe(503);
    expect(fail.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it('POST /api/loyalty/referral/claim handles validation (400), anti-fraud (409), legacy & native 12-char codes (200), and upstream 503', async () => {
    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-referrer-int', memberId: 'member-referrer-int', secret: REFERRAL_SECRET });
    const app = await loadSharedApp({
      env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
    });
    const { POST } = await import('@/app/api/loyalty/referral/claim/route');

    expect((await postJson(POST, '/api/loyalty/referral/claim', { referralCode: '', friendEmail: 'bad', friendPhone: '12' })).status).toBe(400);
    const badCode = await postJson(POST, '/api/loyalty/referral/claim', { referralCode: 'CREW-REF-tampered.signature', friendEmail: 'friend@pilots.test', friendPhone: '052-111-2233' });
    expect(badCode.status).toBe(400);
    expect(badCode.body.code).toBe('invalid-code');

    // Self-referral (Israeli phone variant) -> 409; Existing customer -> 409
    createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [],
      extendedBookings: [{ booking: { id: 'bk-1', status: 'CONFIRMED' } }],
    });
    const selfRef = await postJson(POST, '/api/loyalty/referral/claim', { referralCode, friendEmail: 'other@pilots.test', friendPhone: '050-123-4567' });
    expect(selfRef.status).toBe(409);
    expect(selfRef.body.code).toBe('self-referral');

    const existing = await postJson(POST, '/api/loyalty/referral/claim', { referralCode, friendEmail: 'returning@pilots.test', friendPhone: '052-999-8877' });
    expect(existing.status).toBe(409);
    expect(existing.body.code).toBe('existing-customer');

    // Valid first-time friend (legacy code) -> 200 WINGMAN- coupon
    createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [],
      extendedBookings: [],
      giftCardsQuery: [],
      couponsQuery: [],
      couponsCreate: { id: 'cpn-wm-1' },
    });
    const ok = await postJson(POST, '/api/loyalty/referral/claim', { referralCode, friendEmail: 'fresh.friend@pilots.test', friendPhone: '052-999-8877' });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(String(ok.body.code)).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect(ok.body.discountIls).toBe(50);
    expect(ok.body.minOrderIls).toBe(690);

    // Upstream error -> 503
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
    expect((await postJson(POST, '/api/loyalty/referral/claim', { referralCode, friendEmail: 'fresh2@pilots.test', friendPhone: '052-999-8877' })).status).toBe(503);

    // Native 12-char Wix Referral code (works without legacy HMAC secret) creates Contact & registers referred friend
    await app.resetRateLimits();
    await loadSharedApp({ env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: '', WIX_BIRTHDAY_CLAIM_SECRET: '' } });
    const wixNative = createWixMockRouter({
      referrals: (call) => {
        if (call.pathname.endsWith('/code/zu9EAVVQPYDi')) {
          return { referringCustomer: { id: 'rc-native-1', contactId: 'contact-native-ref', referralCode: 'zu9EAVVQPYDi' } };
        }
        return { referredFriend: { id: 'rf-1' } };
      },
      contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [],
      contactCreate: { contact: { id: 'contact-new-friend-1' } },
      extendedBookings: [],
      giftCardsQuery: [],
      couponsQuery: [],
      couponsCreate: { id: 'cpn-wm-native' },
      routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred', displayName: 'Wingman Referred' } } }],
    });
    const nativeOk = await postJson(
      POST,
      '/api/loyalty/referral/claim',
      { referralCode: 'zu9EAVVQPYDi', friendName: 'Noa Levi', friendEmail: 'native.friend@pilots.test', friendPhone: '052-777-8899' },
      bearer('mem-friend-tok')
    );
    expect(nativeOk.status).toBe(200);
    expect(String(nativeOk.body.code)).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    const createdContact = wixNative.bodiesFor<{ info?: { name?: { first?: string }; emails?: { items?: Array<{ email?: string }> } } }>(/\/contacts\/v4\/contacts$/, 'POST')[0];
    expect(createdContact?.info?.name?.first).toBe('Noa');
    expect(createdContact?.info?.emails?.items?.[0]?.email).toBe('native.friend@pilots.test');
    const regCall = wixNative.callsFor('/referred-friends')[0];
    expect((regCall?.body as { referralCode?: string })?.referralCode).toBe('zu9EAVVQPYDi');
    expect(regCall?.headers.authorization).toBe('Bearer mem-friend-tok');
  });

  it('POST /api/wix/loyalty/referrals/settle settles eligible referrals (200) and returns 503 on upstream failure', async () => {
    await loadSharedApp({
      now: '2026-11-15T12:00:00.000Z',
      env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
    });
    const { POST } = await import('@/app/api/wix/loyalty/referrals/settle/route');

    createWixMockRouter({
      giftCardsQuery: [],
      couponsQuery: { coupons: [{ id: 'cpn-int-1', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: [
        {
          id: 'ord-settle-int-1',
          status: 'APPROVED',
          paymentStatus: 'PAID',
          buyerInfo: { contactId: 'friend-int-1' },
          coupon: { name: 'Wingman ref:ref-int-1' },
          purchasedDate: '2026-11-13T10:00:00.000Z',
          lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, slot: { endDate: '2026-11-13T11:00:00.000Z' } }],
        },
      ],
      loyaltyAccount: null,
      contactById: (call) => (call.pathname.endsWith('/ref-int-1') ? { contact: { primaryInfo: { email: 'ref@pilots.test' } } } : jsonResponse({}, 404)),
      extendedBookings: [],
      giftCardsCreate: { giftCard: { id: 'gc-int-1', code: 'GC-INT-0001' } },
    });

    const ok = await readJson(await POST(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: bearer(CRON_SECRET) })));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toEqual({
      inspectedCount: 1,
      issuedCount: 1,
      skippedCount: 0,
      failedCount: 0,
      issued: [{ orderId: 'ord-settle-int-1', referrerContactId: 'ref-int-1', giftCardId: 'gc-int-1', code: 'GC-INT-0001', amountIls: 100 }],
      failed: [],
    });

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
    expect((await POST(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: bearer(CRON_SECRET) }))).status).toBe(503);
  });

  it('GET /api/wix/loyalty/health reports healthy (ok: true) and degraded (ok: false) across all 8 probes without leaking secrets or raw bodies', async () => {
    const HEALTH_OAUTH = 'test-health-oauth-token-0000';
    const app = await loadSharedApp({
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET, SENDGRID_API_KEY: 'SG.test-key-for-unit-tests' },
    });
    const { GET } = await app.routes.wixLoyaltyHealth();

    createWixMockRouter({
      oauthToken: HEALTH_OAUTH,
      loyaltyProgram: { loyaltyProgram: { status: 'ACTIVE', name: 'SimDream Crew Club', pointDefinition: { customName: 'Flight Credits' } } },
      loyaltyAccount: null,
      loyaltyRewards: { rewards: [] },
      contactsQuery: [],
      giftCardsQuery: [],
      ordersSearch: [],
      pricingPlanOrders: [],
      extendedBookings: [],
    });

    const okRes = await readJson<Record<string, unknown>>(await GET(apiRequest('/api/wix/loyalty/health', { headers: bearer(CRON_SECRET) })));
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(okRes.body).toMatchObject({
      ok: true,
      config: { loyaltyEnabled: true, cronSecretConfigured: true, sendgridConfigured: true, managedAppCredsPresent: true },
      probes: {
        loyaltyProgram: { ok: true, status: 200, programStatus: 'ACTIVE', programName: 'SimDream Crew Club' },
        loyaltyAccounts: { ok: true, status: 200 },
        loyaltyRewards: { ok: true, status: 200 },
        contacts: { ok: true, status: 200 },
        giftCards: { ok: true, status: 200 },
        ecomOrders: { ok: true, status: 200 },
        pricingPlans: { ok: true, status: 200 },
        bookingsReader: { ok: true, status: 200 },
      },
    });
    const okRaw = JSON.stringify(okRes.body);
    for (const secret of [CRON_SECRET, HEALTH_OAUTH, CLAIM_SECRET, 'managed-client-secret', 'SG.test-key-for-unit-tests']) {
      expect(okRaw).not.toContain(secret);
    }

    // Degraded probes -> 200 with ok: false and zero raw upstream bodies
    await resetRuntimeCaches();
    createWixMockRouter({
      oauthToken: HEALTH_OAUTH,
      loyaltyProgram: { loyaltyProgram: { status: 'ACTIVE' } },
      loyaltyAccount: null,
      loyaltyRewards: { rewards: [] },
      contactsQuery: jsonResponse({ error: 'contacts-denied' }, 403),
      giftCardsQuery: jsonResponse({ error: 'no-permission' }, 403),
      ordersSearch: jsonResponse({ error: 'upstream-500' }, 500),
      pricingPlanOrders: [],
      extendedBookings: [],
    });
    const deg = await readJson<{ ok: boolean; probes: Record<string, { ok: boolean; status: number | null; detail?: string }> }>(
      await GET(apiRequest('/api/wix/loyalty/health', { headers: bearer(CRON_SECRET) }))
    );
    expect(deg.status).toBe(200);
    expect(deg.body.ok).toBe(false);
    expect(deg.body.probes.contacts).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
    expect(deg.body.probes.giftCards).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
    expect(deg.body.probes.ecomOrders).toEqual({ ok: false, status: 500, detail: 'HTTP 500' });
    expect(JSON.stringify(deg.body)).not.toMatch(/contacts-denied|no-permission|upstream-500/);
  });
});

// ---------------------------------------------------------------------------
// 7. POST /api/loyalty/convert-gift-card & POST /api/loyalty/guest-benefits
// ---------------------------------------------------------------------------

describe('POST /api/loyalty/convert-gift-card & POST /api/loyalty/guest-benefits', () => {
  it('convert-gift-card validates inputs (400/409), supports unlimited conversions (200), Audit #9 409 conflict, no-profile-email, and 503', async () => {
    const app = await loadSharedApp({ members: LOYALTY_MEMBERS, env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    const { POST } = await import('@/app/api/loyalty/convert-gift-card/route');

    for (const invalidBody of [
      { amountIls: 200 },
      { amountIls: 100, idempotencyKey: 'gc-invalid-100' },
      { amountIls: 800, idempotencyKey: 'gc-invalid-800' },
      { amountIls: 200, friendEmail: 'not-an-email', idempotencyKey: 'gc-invalid-mail' },
      { amountIls: 200, idempotencyKey: 'short' },
      { amountIls: 200, personalMessage: 'x'.repeat(301), idempotencyKey: 'gc-invalid-msg' },
    ]) {
      expect((await postJson(POST, '/api/loyalty/convert-gift-card', invalidBody, bearer('tok-captain'))).status).toBe(400);
    }

    const noContact = await postJson(POST, '/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: 'gc-nocontact-01' }, bearer('tok-nocontact'));
    expect(noContact.status).toBe(409);
    expect(noContact.body.code).toBe('insufficient-balance');

    // Happy path + blank optional strings
    await app.resetRateLimits();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-gc', contactId: 'contact-captain-1', revision: 2, balance: 2500 }),
      loyaltyTransactions: [],
      adjustPoints: { account: { id: 'acc-gc', revision: 3, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-int-1', code: 'WIX-GC-2026' } },
      giftCardSendEmail: { ok: true },
    });
    const ok = await postJson(
      POST,
      '/api/loyalty/convert-gift-card',
      { amountIls: 200, friendName: 'Noa', friendEmail: 'noa@friend.test', personalMessage: 'Happy birthday!', idempotencyKey: 'retry-gc-int-01' },
      bearer('tok-captain')
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toEqual({
      giftCardId: 'gc-int-1',
      code: 'WIX-GC-2026',
      codeSuffix: '2026',
      amountIls: 200,
      pointsSpent: 2200,
      emailSent: true,
      remainingBalanceIls: 300,
      nextEligibleAt: null,
    });

    const okBlank = await postJson(
      POST,
      '/api/loyalty/convert-gift-card',
      { amountIls: 200, friendName: '  ', friendEmail: '', personalMessage: ' ', idempotencyKey: 'retry-gc-blank-01' },
      bearer('tok-captain')
    );
    expect(okBlank.status).toBe(200);
    expect(okBlank.body.emailSent).toBe(true);

    // Unlimited back-to-back within 10 days -> 200
    const tenDaysAgoIso = new Date(Date.now() - 10 * 86_400_000).toISOString();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-gc', revision: 4, balance: 2500 }),
      loyaltyTransactions: [{ id: 't-cd', transactionType: 'ADJUST', amount: -2200, description: 'Friend Gift Card ₪200 [gc-conv:aa11bb22cc33]', createdDate: tenDaysAgoIso }],
      adjustPoints: { account: { id: 'acc-gc', revision: 5, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-int-2', code: 'WIX-GC-2027' } },
    });
    const secondCard = await postJson(POST, '/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: 'retry-gc-second-01' }, bearer('tok-captain'));
    expect(secondCard.status).toBe(200);
    expect(secondCard.body).toMatchObject({ giftCardId: 'gc-int-2', code: 'WIX-GC-2027', nextEligibleAt: null });

    // Duplicate idempotencyKey -> 409 duplicate-request
    const dupReqId = 'retry-gc-dup-99';
    const dupDigest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dupReqId));
    const dupTag = `[gc-conv:${Array.from(new Uint8Array(dupDigest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('')}]`;
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-gc', balance: 2500 }),
      loyaltyTransactions: [{ id: 't-dup', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${dupTag}`, createdDate: '2026-01-01T00:00:00Z' }],
    });
    const dupRes = await postJson(POST, '/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: dupReqId }, bearer('tok-captain'));
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('duplicate-request');

    // Insufficient balance (2199) -> 409; Audit #9 upstream revision 409 -> HTTP 409 (not 503)
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-gc', balance: 2199 }), loyaltyTransactions: [] });
    const lowBal = await postJson(POST, '/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: 'retry-gc-lowbal-01' }, bearer('tok-captain'));
    expect(lowBal.status).toBe(409);
    expect(lowBal.body.code).toBe('insufficient-balance');

    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-gc-409', balance: 2500 }),
      loyaltyTransactions: [],
      loyaltyAccountById: { account: { id: 'acc-gc-409', revision: 7 } },
      adjustPoints: jsonResponse({ error: 'revision conflict' }, 409),
    });
    const conflictRes = await postJson(POST, '/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: 'retry-gc-conflict-01' }, bearer('tok-captain'));
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    // Member without profile email: 400 when friendEmail omitted, 200 when provided
    await loadSharedApp({
      members: { 'tok-noemail': { id: 'mem-noemail', contactId: 'contact-noemail', email: '', emailVerified: true } },
      env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    expect((await postJson(POST, '/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: 'retry-gc-noemail-01' }, bearer('tok-noemail'))).status).toBe(400);
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-ne', revision: 1, balance: 2500 }),
      loyaltyTransactions: [],
      adjustPoints: { account: { id: 'acc-ne', revision: 2, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-ne-1', code: 'WIX-NE-1' } },
      giftCardSendEmail: { ok: true },
    });
    expect((await postJson(POST, '/api/loyalty/convert-gift-card', { amountIls: 200, friendEmail: 'friend@ne.test', idempotencyKey: 'retry-gc-noemail-02' }, bearer('tok-noemail'))).status).toBe(200);

    // Upstream 500 -> 503
    await loadSharedApp({ members: LOYALTY_MEMBERS, env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
    expect((await postJson(POST, '/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: 'retry-gc-503-01' }, bearer('tok-captain'))).status).toBe(503);
  });

  it('guest-benefits validates input (400) and returns zero-PII benefitKinds in <= 3 bounded Wix calls', async () => {
    await loadSharedApp({ env: { ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    const { POST } = await import('@/app/api/loyalty/guest-benefits/route');

    for (const badBody of [{}, { email: '', phone: '' }, { email: 'bad-email' }, { phone: '123' }]) {
      expect((await postJson(POST, '/api/loyalty/guest-benefits', badBody)).status).toBe(400);
    }

    const wix = createWixMockRouter({
      contactsQuery: [{ id: 'c-gb-int' }, { id: 'c-gb-extra' }],
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-gb-int', contactId: 'c-gb-int', balance: 850 }),
      loyaltyCouponsQuery: [{ id: 'lc-gb-1', status: 'ACTIVE', couponReference: { code: 'PRIVATE-CODE' } }],
    });
    const ok = await postJson(POST, '/api/loyalty/guest-benefits', { email: 'pilot@example.com' });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toEqual({ hasBenefits: true, benefitKinds: ['points', 'vouchers'] });
    expect(JSON.stringify(ok.body)).not.toMatch(/PRIVATE-CODE|850/);
    const nonOauthUrls = wix.calls.map((c) => c.url).filter((u) => !u.endsWith('/oauth2/token'));
    expect(nonOauthUrls).toHaveLength(3);
    expect(nonOauthUrls.some((u) => u.includes('pricing-plans') || u.includes('extended-bookings'))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 8. Isolated Custom-Mock Suites (reuseModules: false — ~12 vi.resetModules total)
// ---------------------------------------------------------------------------

describe('Isolated mock-injected auth outages, pre-auth throttles, claim rollbacks & non-Error catches', () => {
  it.each([
    { path: '/api/loyalty/account', method: 'GET' as const, body: undefined, unexpectedMsg: 'Crew Club account is temporarily unavailable.' },
    { path: '/api/loyalty/convert-coupon', method: 'POST' as const, body: { amountIls: 200 }, unexpectedMsg: 'Crew Club voucher conversion is temporarily unavailable.' },
    { path: '/api/wix/loyalty/claim', method: 'POST' as const, body: VALID_OFFPEAK_CLAIM, unexpectedMsg: 'Crew Club redemption is temporarily unavailable.' },
    { path: '/api/wix/loyalty/reconcile-holds', method: 'POST' as const, body: undefined, unexpectedMsg: undefined },
    { path: '/api/loyalty/referral', method: 'GET' as const, body: undefined, unexpectedMsg: undefined },
    { path: '/api/loyalty/convert-gift-card', method: 'POST' as const, body: { amountIls: 200 }, unexpectedMsg: undefined },
  ])('returns 503 on WixMemberAuthUnavailableError, Error, and raw string throws on $method $path', async ({ path, method, body, unexpectedMsg }) => {
    await loadApp({ env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    mockRequestAuth(
      vi
        .fn()
        .mockRejectedValueOnce(new WixMemberAuthUnavailableError('wix down'))
        .mockRejectedValueOnce(new Error('unexpected auth failure'))
        .mockRejectedValueOnce('raw-auth-err')
    );
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const handler = await loadRouteHandler(path, method);
    const headers = method === 'POST' ? { origin: TEST_ORIGIN, ...bearer('tok-captain') } : bearer('tok-captain');

    const unavailable = await readJson<{ error: string }>(await handler(apiRequest(path, { method, ...(body ? { body } : {}), headers })));
    expect(unavailable.status).toBe(503);
    expect(unavailable.body.error).toBe('Member authentication is temporarily unavailable.');
    expect(unavailable.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    const unexpected = await readJson<{ error: string }>(await handler(apiRequest(path, { method, ...(body ? { body } : {}), headers })));
    expect(unexpected.status).toBe(503);
    expect(unexpected.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    if (unexpectedMsg) expect(unexpected.body.error).toBe(unexpectedMsg);

    expect((await handler(apiRequest(path, { method, ...(body ? { body } : {}), headers }))).status).toBe(503);
    expect(errSpy).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['/api/wix/loyalty/claim', '203.0.113.222'],
    ['/api/loyalty/convert-coupon', '203.0.113.231'],
    ['/api/loyalty/convert-gift-card', '203.0.113.232'],
  ])('Bug #13 & Audit #9: POST %s throttles BEFORE calling requireAuthenticatedUser', async (path, ip) => {
    await loadApp({ env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    const authMock = vi.fn().mockResolvedValue(null);
    mockRequestAuth(authMock);
    const POST = await loadRouteHandler(path, 'POST');
    const headers = { origin: TEST_ORIGIN, 'x-forwarded-for': ip };
    for (let i = 0; i < 10; i += 1) {
      expect((await POST(apiRequest(path, { method: 'POST', body: {}, headers }))).status).toBe(401);
    }
    expect(authMock).toHaveBeenCalledTimes(10);
    expect((await POST(apiRequest(path, { method: 'POST', body: {}, headers }))).status).toBe(429);
    expect(authMock).toHaveBeenCalledTimes(10);
  });

  it('POST /api/wix/loyalty/claim rolls back holds (-2000/+2000 & -900/+900) on mint failure and handles rollback/raw-string throws', async () => {
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_TEST_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const mintErr = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.doMock('@/lib/wix/birthday-pricing-server', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/wix/birthday-pricing-server')>()),
      issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValue(new Error('hmac boom')),
    }));

    let rollbackShouldFail = false;
    const wixRb = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rb', revision: 4, balance: 4000 }),
      loyaltyTransactions: [],
      adjustPoints: (call) => {
        const payload = call.body as { amount: number };
        if (payload.amount > 0 && rollbackShouldFail) return jsonResponse({ error: 'rollback down' }, 500);
        return { account: { id: 'acc-rb', revision: payload.amount < 0 ? 5 : 6, points: { balance: 4000 + payload.amount } } };
      },
    });
    const { POST: postMintFail } = await import('@/app/api/wix/loyalty/claim/route');
    const { phone: _omitPhone, ...noPhoneClaim } = VALID_OFFPEAK_CLAIM;

    expect((await postJson(postMintFail, '/api/wix/loyalty/claim', noPhoneClaim, bearer('tok-captain'))).status).toBe(503);
    const adjusts = wixRb.bodiesFor<{ amount: number; revision: number; description: string }>('/adjust-points');
    expect(adjusts).toHaveLength(2);
    expect(adjusts[0]).toMatchObject({ amount: -2000, revision: 4 });
    expect(adjusts[1]).toMatchObject({ amount: 2000, revision: 5 });
    expect(adjusts[1]?.description).toMatch(/^Crew Club hold rollback \(pkg-captain-60 2026-11-15\) \[hold-release:/);

    // Upgrade rollback (-900 -> +900)
    expect((await postJson(postMintFail, '/api/wix/loyalty/claim', VALID_UPGRADE_CLAIM, bearer('tok-captain'))).status).toBe(503);
    expect(wixRb.bodiesFor<{ amount: number }>('/adjust-points').slice(2).map((b) => b.amount)).toEqual([-900, 900]);

    // Rollback failure catch branch
    rollbackShouldFail = true;
    expect((await postJson(postMintFail, '/api/wix/loyalty/claim', noPhoneClaim, bearer('tok-captain'))).status).toBe(503);
    expect(mintErr).toHaveBeenCalled();

    // Defensive non-Error throws in account read, hold, mint, and rollback
    await loadApp({ members: LOYALTY_MEMBERS, env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.doMock('@/lib/wix/loyalty', () => ({
      WixLoyaltyUpstreamError: class extends Error {
        constructor(message: string, readonly status?: number) {
          super(message);
        }
      },
      getWixLoyaltyAccountByContactId: vi
        .fn()
        .mockRejectedValueOnce('raw-read-err')
        .mockResolvedValue({ accountId: 'acc-raw', contactId: 'contact-captain-1', revision: '1', balanceIls: 3000, totalEarnedIls: 3000, lastActivityAt: null, transactions: [] }),
      adjustWixLoyaltyPoints: vi
        .fn()
        .mockRejectedValueOnce('raw-hold-err')
        .mockResolvedValueOnce({ newBalanceIls: 1000 })
        .mockRejectedValueOnce('raw-rb-err'),
    }));
    vi.doMock('@/lib/wix/birthday-pricing-server', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/wix/birthday-pricing-server')>()),
      issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValueOnce('raw-mint-err'),
    }));
    const { POST: postRaw } = await import('@/app/api/wix/loyalty/claim/route');
    expect((await postJson(postRaw, '/api/wix/loyalty/claim', VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);
    expect((await postJson(postRaw, '/api/wix/loyalty/claim', VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);
    expect((await postJson(postRaw, '/api/wix/loyalty/claim', VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);
  });

  it('handles defensive non-Error / unexpected service throws with 503 across all remaining Loyalty routes', async () => {
    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-referrer-int', memberId: 'member-referrer-int', secret: REFERRAL_SECRET });
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...webhookEnv(), WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET, WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    vi.doMock('@/lib/wix/loyalty', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/wix/loyalty')>()),
      resolveMemberCrewClubSnapshot: vi.fn().mockRejectedValueOnce('raw-account-err'),
      getWixLoyaltyAccountByContactId: vi.fn().mockRejectedValueOnce('raw-reconcile-err'),
    }));
    vi.doMock('@/lib/wix/loyalty-coupon-convert', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/wix/loyalty-coupon-convert')>()),
      convertWixLoyaltyCreditsToCoupon: vi.fn().mockRejectedValueOnce('raw-convert-err'),
    }));
    vi.doMock('@/lib/wix/loyalty-settlement', () => ({
      settlePaidOrderLoyalty: vi.fn().mockRejectedValueOnce('raw-settle-err'),
      reverseOrderLoyalty: vi.fn().mockRejectedValueOnce('raw-reverse-err'),
    }));
    vi.doMock('@/lib/wix/loyalty-referral', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/wix/loyalty-referral')>()),
      getMemberWingmanReferralStatus: vi.fn().mockRejectedValueOnce('raw-ref-status-err'),
      claimWingmanFriendCoupon: vi.fn().mockRejectedValueOnce(new Error('unexpected-claim-boom')).mockRejectedValueOnce('raw-claim-err'),
      settleEligibleWingmanReferrals: vi.fn().mockRejectedValueOnce('raw-ref-settle-err'),
    }));
    vi.doMock('@/lib/wix/loyalty-health', () => ({
      runWixLoyaltyHealthCheck: vi.fn().mockRejectedValueOnce(new Error('health crash')),
    }));
    vi.doMock('@/lib/wix/loyalty-gift-card-convert', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/wix/loyalty-gift-card-convert')>()),
      convertWixLoyaltyCreditsToGiftCard: vi.fn().mockRejectedValueOnce('raw-gc-err'),
    }));

    const earnJwt = await signOrderWebhook({
      eventType: 'ORDER_PAID',
      entity: { id: 'ord-raw-1', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] },
    });
    const revJwt = await signOrderWebhook({
      eventType: 'ORDER_REFUNDED',
      entity: { id: 'ord-raw-2', buyerInfo: { contactId: 'contact-wh-1' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] },
    });

    expect((await (await loadRouteHandler('/api/loyalty/account', 'GET'))(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') }))).status).toBe(503);
    expect((await postJson(await loadRouteHandler('/api/loyalty/convert-coupon', 'POST'), '/api/loyalty/convert-coupon', { amountIls: 200, idempotencyKey: 'raw-conv-01' }, bearer('tok-captain'))).status).toBe(503);
    expect((await (await loadRouteHandler('/api/wix/loyalty/webhooks/order-paid', 'POST'))(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: earnJwt }))).status).toBe(503);
    expect((await (await loadRouteHandler('/api/wix/loyalty/webhooks/order-reversed', 'POST'))(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: revJwt }))).status).toBe(503);
    expect((await postJson(await loadRouteHandler('/api/wix/loyalty/reconcile-holds', 'POST'), '/api/wix/loyalty/reconcile-holds', undefined, bearer('tok-captain'))).status).toBe(503);
    expect((await (await loadRouteHandler('/api/loyalty/referral', 'GET'))(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') }))).status).toBe(503);
    const postRefClaim = await loadRouteHandler('/api/loyalty/referral/claim', 'POST');
    expect((await postJson(postRefClaim, '/api/loyalty/referral/claim', { referralCode, friendEmail: 'u1@pilots.test', friendPhone: '052-999-8877' })).status).toBe(503);
    expect((await postJson(postRefClaim, '/api/loyalty/referral/claim', { referralCode, friendEmail: 'u2@pilots.test', friendPhone: '052-999-8877' })).status).toBe(503);
    expect((await (await loadRouteHandler('/api/wix/loyalty/referrals/settle', 'POST'))(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: bearer(CRON_SECRET) }))).status).toBe(503);
    const healthRes = await (await loadRouteHandler('/api/wix/loyalty/health', 'GET'))(apiRequest('/api/wix/loyalty/health', { headers: bearer(CRON_SECRET) }));
    expect(healthRes.status).toBe(503);
    expect(healthRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect((await postJson(await loadRouteHandler('/api/loyalty/convert-gift-card', 'POST'), '/api/loyalty/convert-gift-card', { amountIls: 200, idempotencyKey: 'raw-gc-01' }, bearer('tok-captain'))).status).toBe(503);
  });
});
