import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { exportSPKI, generateKeyPair, SignJWT } from 'jose';
import type { VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import { issuePromotionClaim, verifyPromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { formatLoyaltyHoldDescription, LOYALTY_HOLD_TTL_MS } from '@/lib/wix/loyalty-hold-reconcile';
import { resetLoyaltyRewardCacheForTests } from '@/lib/wix/loyalty-coupon-convert';
import { issueWingmanReferralCode } from '@/lib/wix/loyalty-referral-token';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { loadApp } from '../support/app';
import { apiRequest, bearer, readJson, TEST_ORIGIN } from '../support/http';

const PRIVATE_NO_STORE = 'private, no-store';
const CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
const CLAIM_SECRET = 'crew-club-integration-secret-longer-than-thirty-two-bytes';

const PRICING_PROVIDER_ENV: Record<string, string> = {
  WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'true',
  WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID,
  WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET,
  WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: '66666666-7777-4888-9999-aaaaaaaaaaaa',
  WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: '-----BEGIN PUBLIC KEY-----\nintegration-key\n-----END PUBLIC KEY-----',
};

const MANAGED_WIX_ENV: Record<string, string> = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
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

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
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

async function signCliOrderWebhook(rawBody: string, secret: string, timestampSec: number): Promise<Record<string, string>> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestampSec}.${rawBody}`))
  );
  const sigB64Url = Buffer.from(sig).toString('base64').replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  return {
    'x-simdream-webhook-timestamp': String(timestampSec),
    'x-simdream-webhook-signature': sigB64Url,
  };
}

afterEach(() => {
  resetManagedWixAppAuthForTests();
  resetLoyaltyRewardCacheForTests();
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

describe('GET /api/loyalty/account', () => {
  it('returns 401 unauthenticated and 403 unverified with private no-store headers', async () => {
    const app = await loadApp({ members: LOYALTY_MEMBERS });
    const { GET } = await app.routes.loyaltyAccount();

    const unauth = await readJson<{ error: string }>(await GET(apiRequest('/api/loyalty/account')));
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    const unverified = await readJson<{ error: string }>(
      await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-unverified') }))
    );
    expect(unverified.status).toBe(403);
    expect(unverified.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it('returns 503 when member auth is unavailable or throws unexpectedly', async () => {
    await loadApp();
    const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    mockRequestAuth(
      vi
        .fn()
        .mockRejectedValueOnce(new WixMemberAuthUnavailableError('wix down'))
        .mockRejectedValueOnce(new Error('unexpected auth failure'))
        .mockRejectedValueOnce('non-error-throw')
    );
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { GET } = await import('@/app/api/loyalty/account/route');

    const unavailable = await readJson<{ error: string }>(
      await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') }))
    );
    expect(unavailable.status).toBe(503);
    expect(unavailable.body.error).toBe('Member authentication is temporarily unavailable.');
    expect(unavailable.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    const unexpected = await readJson<{ error: string }>(
      await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') }))
    );
    expect(unexpected.status).toBe(503);
    expect(unexpected.body.error).toBe('Crew Club account is temporarily unavailable.');
    expect(unexpected.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    const nonError = await readJson<{ error: string }>(
      await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') }))
    );
    expect(nonError.status).toBe(503);
    expect(errSpy).toHaveBeenCalledTimes(2);
  });

  it('returns { enabled: false } when WIX_LOYALTY_ENABLED is unset or false', async () => {
    const app = await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'false' } });
    const { GET } = await app.routes.loyaltyAccount();

    const res = await readJson<{ enabled: boolean }>(
      await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') }))
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ enabled: false });
    expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });

  it('returns { enabled: true, ...snapshot } when enabled and 503 on upstream failure', async () => {
    const app = await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-acc', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-1', contactId: 'contact-captain-1', points: { balance: 240, earned: 360 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-1]', createdDate: '2026-10-20T10:00:00Z' },
              { id: 't2', transactionType: 'EARN', amount: 120, description: 'Crew Club flight earn [order:ord-2]', createdDate: '2026-09-15T10:00:00Z' },
            ],
          });
        }
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const { GET } = await app.routes.loyaltyAccount();
    const ok = await readJson<Record<string, unknown>>(
      await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') }))
    );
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

    // Upstream failure -> 503 (Error and non-Error)
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
    const fail = await readJson<{ error: string }>(
      await GET(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') }))
    );
    expect(fail.status).toBe(503);
    expect(fail.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
    vi.doMock('@/lib/wix/loyalty', () => ({
      resolveMemberCrewClubSnapshot: vi.fn().mockRejectedValueOnce('raw-string-error'),
    }));
    const { GET: getNonErr } = await import('@/app/api/loyalty/account/route');
    expect((await getNonErr(apiRequest('/api/loyalty/account', { headers: bearer('tok-captain') }))).status).toBe(503);
    expect(errSpy).toHaveBeenCalledTimes(2);
  });

  it('enforces per-IP rate limiting (429 + Retry-After) after 30 requests', async () => {
    const app = await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'false' } });
    const { GET } = await app.routes.loyaltyAccount();
    const headers = { ...bearer('tok-captain'), 'x-forwarded-for': '203.0.113.42' };

    for (let i = 0; i < 30; i += 1) {
      const res = await GET(apiRequest('/api/loyalty/account', { headers }));
      expect(res.status).toBe(200);
    }
    const throttled = await readJson<{ error: string }>(
      await GET(apiRequest('/api/loyalty/account', { headers }))
    );
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(throttled.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
  });
});

describe('POST /api/loyalty/convert-coupon', () => {
  const postConvert = async (
    POST: (req: Request) => Promise<Response>,
    body: unknown,
    headers: Record<string, string> = {}
  ) =>
    readJson<Record<string, unknown>>(
      await POST(
        apiRequest('/api/loyalty/convert-coupon', {
          method: 'POST',
          body,
          headers: { origin: TEST_ORIGIN, ...headers },
        })
      )
    );

  it('blocks cross-origin (403), unauthenticated (401), unverified (403), and auth outage (503)', async () => {
    await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
    const { POST } = await import('@/app/api/loyalty/convert-coupon/route');

    const crossOrigin = await readJson<{ error: string }>(
      await POST(
        apiRequest('/api/loyalty/convert-coupon', {
          method: 'POST',
          body: { amountIls: 100 },
          headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
        })
      )
    );
    expect(crossOrigin.status).toBe(403);
    expect(crossOrigin.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    expect((await postConvert(POST, { amountIls: 200 })).status).toBe(401);
    expect((await postConvert(POST, { amountIls: 200 }, bearer('tok-unverified'))).status).toBe(403);

    await loadApp({ env: { WIX_LOYALTY_ENABLED: 'true' } });
    const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    mockRequestAuth(
      vi
        .fn()
        .mockRejectedValueOnce(new WixMemberAuthUnavailableError('auth down'))
        .mockRejectedValueOnce(new Error('boom'))
        .mockRejectedValueOnce('raw-auth-err')
    );
    const convertAuthErrSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { POST: POSTAuthErr } = await import('@/app/api/loyalty/convert-coupon/route');
    const authUnavail = await postConvert(POSTAuthErr, { amountIls: 200 }, bearer('tok-captain'));
    expect(authUnavail.status).toBe(503);
    expect(authUnavail.body.error).toBe('Member authentication is temporarily unavailable.');
    const authUnexpected = await postConvert(POSTAuthErr, { amountIls: 200 }, bearer('tok-captain'));
    expect(authUnexpected.status).toBe(503);
    expect(authUnexpected.body.error).toBe('Crew Club voucher conversion is temporarily unavailable.');
    expect((await postConvert(POSTAuthErr, { amountIls: 200 }, bearer('tok-captain'))).status).toBe(503);
    expect(convertAuthErrSpy).toHaveBeenCalledTimes(2);
  });

  it('returns 503 when flag is off, 400/415 on invalid payload or tier, and 409 on missing contactId', async () => {
    await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'false' } });
    const { POST: flagOffPost } = await import('@/app/api/loyalty/convert-coupon/route');
    expect((await postConvert(flagOffPost, { amountIls: 200 }, bearer('tok-captain'))).status).toBe(503);

    const app = await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
    const { POST } = await import('@/app/api/loyalty/convert-coupon/route');

    // Non-JSON content-type -> 415; malformed JSON -> 400
    const nonJson = await POST(
      apiRequest('/api/loyalty/convert-coupon', {
        method: 'POST',
        rawBody: '{}',
        headers: { origin: TEST_ORIGIN, 'content-type': 'text/plain', ...bearer('tok-captain') },
      })
    );
    expect(nonJson.status).toBe(415);
    expect(nonJson.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    const badJson = await POST(
      apiRequest('/api/loyalty/convert-coupon', {
        method: 'POST',
        rawBody: '{bad',
        headers: { origin: TEST_ORIGIN, 'content-type': 'application/json', ...bearer('tok-captain') },
      })
    );
    expect(badJson.status).toBe(400);

    // Unsupported tiers, mismatched scope/amount pairs, and missing/invalid idempotencyKey -> 400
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
      const bad = await postConvert(POST, invalidPayload, bearer('tok-captain'));
      expect(bad.status, JSON.stringify(invalidPayload)).toBe(400);
    }

    // Verified member without contactId -> 409
    const noContact = await postConvert(POST, { amountIls: 200, idempotencyKey: 'nocontact-key-1' }, bearer('tok-nocontact'));
    expect(noContact.status).toBe(409);

    // Rate-limit check (10 per IP)
    await app.resetRateLimits();
    const rlHeaders = { ...bearer('tok-nocontact'), 'x-forwarded-for': '203.0.113.55' };
    for (let i = 0; i < 10; i += 1) {
      expect((await postConvert(POST, { amountIls: 200, idempotencyKey: `rl-key-000${i}` }, rlHeaders)).status).toBe(409);
    }
    const throttled = await postConvert(POST, { amountIls: 200, idempotencyKey: 'rl-key-overlimit' }, rlHeaders);
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('converts valid flight (₪200) and plan (₪800) tiers via Wix Loyalty Rewards/Coupons V1 (200), returns 409 on insufficient balance, and 503 on upstream failure', async () => {
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST } = await import('@/app/api/loyalty/convert-coupon/route');

    const rewardsPayload = {
      rewards: [
        {
          id: 'rwd-int-flight-200',
          active: true,
          type: 'COUPON_REWARD',
          couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } },
        },
        {
          id: 'rwd-int-plan-800',
          active: true,
          type: 'COUPON_REWARD',
          couponReward: { scope: { namespace: 'pricingPlans' }, fixedAmount: { amount: 800 } },
        },
      ],
    };

    // Happy path 1: Flight voucher via member POST /loyalty-coupons/v1/coupons/redeem-my-coupon
    let memberRedeemAuth = '';
    let memberRedeemBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-c', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-c', contactId: 'contact-captain-1', revision: 3, tier: { name: 'Fleet Captain' }, points: { balance: 2500 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons') {
          return jsonResponse({ loyaltyCoupons: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(rewardsPayload);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/redeem-my-coupon') {
          memberRedeemAuth = (init?.headers as Record<string, string>)?.Authorization ?? '';
          memberRedeemBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonResponse({
            coupon: { id: 'cpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200' } },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const ok = await postConvert(POST, { amountIls: 200, idempotencyKey: 'convert-req-001' }, bearer('tok-captain'));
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
    expect(memberRedeemAuth).toBe('Bearer tok-captain');
    expect(memberRedeemBody).toEqual({ rewardId: 'rwd-int-flight-200' });

    // Happy path 1b: Omitting amountIls resolves member rank from Crew Club snapshot (and degrades cleanly on snapshot error)
    let snapshotFailFirst = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-c', expires_in: 3600 });
        if (url.includes('extended-bookings/query')) {
          if (snapshotFailFirst) return jsonResponse({ message: 'err' }, 500);
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.includes('/pricing-plans/v2/orders')) return jsonResponse({ orders: [] });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-c', contactId: 'contact-captain-1', revision: 3, points: { balance: 1200 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(rewardsPayload);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/redeem-my-coupon') {
          return jsonResponse({
            coupon: {
              id: 'cpn-50',
              status: 'ACTIVE',
              couponReference: { code: 'WIX-FLT50', specification: { moneyOffAmount: 50 } },
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const rankResolved = await postConvert(POST, { scope: 'flight', idempotencyKey: 'rank-res-key-01' }, bearer('tok-captain'));
    expect(rankResolved.status).toBe(200);
    expect(rankResolved.body).toMatchObject({ code: 'WIX-FLT50', amountIls: 50, pointsSpent: 600 });

    snapshotFailFirst = true;
    const rankFallback = await postConvert(POST, { scope: 'flight', idempotencyKey: 'rank-res-key-02' }, bearer('tok-captain'));
    expect(rankFallback.status).toBe(200);
    expect(rankFallback.body).toMatchObject({ code: 'WIX-FLT50', amountIls: 50, pointsSpent: 600 });

    // Happy path 2: Plan voucher (scope: 'plan', ₪800) falls back to managed POST /loyalty-coupons/v1/coupons on member 403
    let managedCreateBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-c', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-c', contactId: 'contact-captain-1', revision: 4, tier: { name: 'Fleet Captain' }, points: { balance: 6000 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons' || url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonResponse({ loyaltyCoupons: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(rewardsPayload);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/redeem-my-coupon') {
          return jsonResponse({ error: 'forbidden' }, 403);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          managedCreateBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonResponse({
            coupon: { id: 'cpn-plan-800', status: 'ACTIVE', couponReference: { code: 'WIX-PLN800' } },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const okPlan = await postConvert(
      POST,
      { scope: 'plan', amountIls: 800, idempotencyKey: 'convert-plan-001' },
      bearer('tok-captain')
    );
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
    expect(managedCreateBody).toEqual({ rewardId: 'rwd-int-plan-800', loyaltyAccountId: 'acc-c' });

    // Insufficient balance -> 409 (both flight ₪200 and plan ₪800)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-c', tier: { name: 'Fleet Captain' }, points: { balance: 150 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect((await postConvert(POST, { amountIls: 200, idempotencyKey: 'insuff-key-0001' }, bearer('tok-captain'))).status).toBe(409);
    expect((await postConvert(POST, { scope: 'plan', amountIls: 800, idempotencyKey: 'insuff-key-0002' }, bearer('tok-captain'))).status).toBe(409);

    // Upstream failure -> 503 (Error and non-Error)
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500)));
    expect((await postConvert(POST, { amountIls: 200, idempotencyKey: 'upstream-key-01' }, bearer('tok-captain'))).status).toBe(503);

    await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
    vi.doMock('@/lib/wix/loyalty-coupon-convert', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/wix/loyalty-coupon-convert')>()),
      convertWixLoyaltyCreditsToCoupon: vi.fn().mockRejectedValueOnce('raw-convert-err'),
    }));
    const { POST: postConvertRawErr } = await import('@/app/api/loyalty/convert-coupon/route');
    expect((await postConvert(postConvertRawErr, { amountIls: 200, idempotencyKey: 'upstream-key-02' }, bearer('tok-captain'))).status).toBe(503);
  });
});

describe('POST /api/wix/loyalty/claim', () => {
  const VALID_OFFPEAK_CLAIM = {
    packageId: 'pkg-captain-60',
    flightDate: '2026-11-15', // Sun
    startTime: '11:00',
    redeemIls: 200,
    email: 'captain@pilots.test',
    phone: '050-1234567',
  };

  const postClaim = async (
    POST: (req: Request) => Promise<Response>,
    body: unknown,
    headers: Record<string, string> = {}
  ) =>
    readJson<Record<string, unknown>>(
      await POST(
        apiRequest('/api/wix/loyalty/claim', {
          method: 'POST',
          body,
          headers: { origin: TEST_ORIGIN, ...headers },
        })
      )
    );

  it('enforces CSRF (403), auth (401/403/503), rate limit (429), and feature/provider flags (503)', async () => {
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST } = await import('@/app/api/wix/loyalty/claim/route');

    const csrf = await readJson<{ error: string }>(
      await POST(
        apiRequest('/api/wix/loyalty/claim', {
          method: 'POST',
          body: VALID_OFFPEAK_CLAIM,
          headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
        })
      )
    );
    expect(csrf.status).toBe(403);
    expect(csrf.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

    expect((await postClaim(POST, VALID_OFFPEAK_CLAIM)).status).toBe(401);
    expect((await postClaim(POST, VALID_OFFPEAK_CLAIM, bearer('tok-unverified'))).status).toBe(403);

    // Flag off -> 503
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'false' },
    });
    const { POST: postFlagOff } = await import('@/app/api/wix/loyalty/claim/route');
    expect((await postClaim(postFlagOff, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);

    // Pricing provider unconfigured -> 503
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { WIX_LOYALTY_ENABLED: 'true', WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'false' },
    });
    const { POST: postNoProvider } = await import('@/app/api/wix/loyalty/claim/route');
    expect((await postClaim(postNoProvider, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);

    // Auth provider errors -> 503
    await loadApp({ env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' } });
    const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    mockRequestAuth(
      vi
        .fn()
        .mockRejectedValueOnce(new WixMemberAuthUnavailableError('auth down'))
        .mockRejectedValueOnce(new Error('unexpected'))
        .mockRejectedValueOnce('raw-claim-auth-err')
    );
    const claimAuthErrSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { POST: postAuthErr } = await import('@/app/api/wix/loyalty/claim/route');
    const claimAuthUnavail = await postClaim(postAuthErr, VALID_OFFPEAK_CLAIM, bearer('tok-captain'));
    expect(claimAuthUnavail.status).toBe(503);
    expect(claimAuthUnavail.body.error).toBe('Member authentication is temporarily unavailable.');
    const claimAuthUnexpected = await postClaim(postAuthErr, VALID_OFFPEAK_CLAIM, bearer('tok-captain'));
    expect(claimAuthUnexpected.status).toBe(503);
    expect(claimAuthUnexpected.body.error).toBe('Crew Club redemption is temporarily unavailable.');
    expect((await postClaim(postAuthErr, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);
    expect(claimAuthErrSpy).toHaveBeenCalledTimes(2);

    // Rate limit (10 per IP)
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST: postRl } = await import('@/app/api/wix/loyalty/claim/route');
    const rlHeaders = { ...bearer('tok-nocontact'), 'x-forwarded-for': '203.0.113.77' };
    const noContactClaim = { ...VALID_OFFPEAK_CLAIM, email: 'nocontact@pilots.test' };
    for (let i = 0; i < 10; i += 1) {
      expect((await postClaim(postRl, noContactClaim, rlHeaders)).status).toBe(409);
    }
    const limited = await postClaim(postRl, noContactClaim, rlHeaders);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('rejects bad JSON/content-type, invalid package/date/time, ineligible pkg-promo-45, missing contactId, low balance, and over-cap requests', async () => {
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST } = await import('@/app/api/wix/loyalty/claim/route');

    // Non-JSON -> 415
    const badCt = await POST(
      apiRequest('/api/wix/loyalty/claim', {
        method: 'POST',
        rawBody: '{}',
        headers: { origin: TEST_ORIGIN, 'content-type': 'text/plain', ...bearer('tok-captain') },
      })
    );
    expect(badCt.status).toBe(415);

    // Invalid schema / dates / times / ineligible packages -> 400
    for (const invalidBody of [
      { ...VALID_OFFPEAK_CLAIM, redeemIls: 10 },
      { ...VALID_OFFPEAK_CLAIM, email: 'not-an-email' },
      { ...VALID_OFFPEAK_CLAIM, flightDate: '2026-02-30' },
      { ...VALID_OFFPEAK_CLAIM, startTime: '25:00' },
      { ...VALID_OFFPEAK_CLAIM, packageId: 'pkg-unknown-999' },
      { ...VALID_OFFPEAK_CLAIM, packageId: 'pkg-promo-45' },
    ]) {
      expect((await postClaim(POST, invalidBody, bearer('tok-captain'))).status).toBe(400);
    }

    // Missing contactId -> 409
    expect(
      (await postClaim(POST, { ...VALID_OFFPEAK_CLAIM, email: 'nocontact@pilots.test' }, bearer('tok-nocontact'))).status
    ).toBe(409);

    // Account read failure -> 503
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network')));
    expect((await postClaim(POST, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);

    // Insufficient balance (<25) -> 409
    resetManagedWixAppAuthForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-low', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-low', points: { balance: 20 } }] });
        }
        return jsonResponse({ loyaltyTransactions: [] });
      })
    );
    expect((await postClaim(POST, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(409);

    // Exceeds 30% peak cap (Wed 19:00 on ₪690 = max ₪207; requesting ₪250 with 5,000 pts balance -> 409)
    // Exceeds 50% off-peak cap (Sun 11:00 on ₪690 = max ₪300; requesting ₪350 with 5,000 pts balance -> 409)
    const app = await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST: postCap } = await import('@/app/api/wix/loyalty/claim/route');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cap', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-cap', points: { balance: 5000 } }] });
        }
        return jsonResponse({ loyaltyTransactions: [] });
      })
    );
    await app.resetRateLimits();
    expect(
      (
        await postClaim(
          postCap,
          { ...VALID_OFFPEAK_CLAIM, flightDate: '2026-11-18', startTime: '19:00', redeemIls: 250 },
          bearer('tok-captain')
        )
      ).status
    ).toBe(409);
    expect(
      (await postClaim(postCap, { ...VALID_OFFPEAK_CLAIM, redeemIls: 350 }, bearer('tok-captain'))).status
    ).toBe(409);
  });

  it('places atomic hold, mints signed HMAC claim (200), handles hold error (503), and rolls back if token minting fails (503)', async () => {
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST } = await import('@/app/api/wix/loyalty/claim/route');

    // Happy path: atomic hold (200 ILS * 10 = 2,000 pts) + signed HMAC claim + remainingBalanceIls
    const adjustBodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ok', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-ok', contactId: 'contact-captain-1', revision: '9', points: { balance: 4000 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url.endsWith('/adjust-points')) {
          adjustBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({ account: { id: 'acc-ok', revision: 10, points: { balance: 2000 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const ok = await postClaim(POST, VALID_OFFPEAK_CLAIM, bearer('tok-captain'));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toMatchObject({
      applied: true,
      fieldId: CLAIM_FIELD_ID,
      discountIls: 200,
      creditsChargedIls: 2000,
      remainingBalanceIls: 2000,
    });
    expect(adjustBodies).toHaveLength(1);
    expect(adjustBodies[0]).toMatchObject({ amount: -2000, revision: 9 });

    const verified = await verifyPromotionClaim(String(ok.body.token), CLAIM_SECRET, new Date('2026-11-01T08:00:00+02:00'));
    expect(verified).toMatchObject({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      flightDate: '2026-11-15',
      discountIls: 200,
      discountPercent: 0,
    });
    expect(verified?.holdId).toBeTruthy();

    // Point hold fails -> 503
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-ok', revision: 9, points: { balance: 4000 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url.endsWith('/adjust-points')) return jsonResponse({ error: 'hold fail' }, 500);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect((await postClaim(POST, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);

    // Token minting throws -> rolls back point hold with +redeemIls*10 and returns 503
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const mintErr = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.doMock('@/lib/wix/birthday-pricing-server', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/wix/birthday-pricing-server')>();
      return {
        ...actual,
        issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValue(new Error('hmac boom')),
      };
    });
    const rollbackAdjusts: Array<Record<string, unknown>> = [];
    let rollbackShouldFail = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-rb', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-rb', revision: 4, points: { balance: 4000 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url.endsWith('/adjust-points')) {
          const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
          rollbackAdjusts.push(payload);
          if (payload.amount === 2000 && rollbackShouldFail) {
            return jsonResponse({ error: 'rollback down' }, 500);
          }
          return jsonResponse({
            account: {
              id: 'acc-rb',
              revision: payload.amount === -2000 ? 5 : 6,
              points: { balance: payload.amount === -2000 ? 2000 : 4000 },
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const { POST: postMintFail } = await import('@/app/api/wix/loyalty/claim/route');
    const { phone: _omitPhone, ...noPhoneClaim } = VALID_OFFPEAK_CLAIM;
    const failedMint = await postClaim(postMintFail, noPhoneClaim, bearer('tok-captain'));
    expect(failedMint.status).toBe(503);
    expect(rollbackAdjusts).toHaveLength(2);
    expect(rollbackAdjusts[0]).toMatchObject({ amount: -2000, revision: 4 });
    expect(rollbackAdjusts[1]).toMatchObject({ amount: 2000, revision: 5 });
    expect(String(rollbackAdjusts[1]?.description)).toMatch(/^Crew Club hold rollback \(pkg-captain-60 2026-11-15\) \[hold-release:/);

    // Also covers rollback catch branch when rollback itself fails and non-Error throws
    rollbackShouldFail = true;
    expect((await postClaim(postMintFail, noPhoneClaim, bearer('tok-captain'))).status).toBe(503);
    expect(mintErr).toHaveBeenCalled();

    // Defensive non-Error throws in account read, hold, mint, and rollback
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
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
    const { POST: postRawErrs } = await import('@/app/api/wix/loyalty/claim/route');
    expect((await postClaim(postRawErrs, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);
    expect((await postClaim(postRawErrs, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);
    expect((await postClaim(postRawErrs, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);
  });
});

describe('GET /api/offers/capabilities', () => {
  it('returns wixLoyaltyEnabled=true ONLY when availability adapter, pricing provider, and WIX_LOYALTY_ENABLED are all active', async () => {
    // 1. Default (all off)
    await loadApp();
    let mod = await import('@/app/api/offers/capabilities/route');
    let res = await readJson<{
      birthdayDiscountEnforceable: boolean;
      wixBirthdayPricingProviderEnabled: boolean;
      wixLoyaltyEnabled: boolean;
    }>(await mod.GET());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      birthdayDiscountEnforceable: false,
      wixBirthdayPricingProviderEnabled: false,
      wixLoyaltyEnabled: false,
    });

    // 2. Availability + pricing provider ON, loyalty flag OFF
    await loadApp({
      env: {
        ...PRICING_PROVIDER_ENV,
        NEXT_PUBLIC_WIX_CLIENT_ID: 'visitor-client-id',
        WIX_AVAILABILITY_ADAPTER_ENABLED: 'true',
        WIX_LOYALTY_ENABLED: 'false',
      },
    });
    mod = await import('@/app/api/offers/capabilities/route');
    res = await readJson(await mod.GET());
    expect(res.body).toEqual({
      birthdayDiscountEnforceable: true,
      wixBirthdayPricingProviderEnabled: true,
      wixLoyaltyEnabled: false,
    });

    // 3. Loyalty flag ON, but availability adapter OFF
    await loadApp({
      env: {
        ...PRICING_PROVIDER_ENV,
        NEXT_PUBLIC_WIX_CLIENT_ID: 'visitor-client-id',
        WIX_AVAILABILITY_ADAPTER_ENABLED: 'false',
        WIX_LOYALTY_ENABLED: 'true',
      },
    });
    mod = await import('@/app/api/offers/capabilities/route');
    res = await readJson(await mod.GET());
    expect(res.body).toEqual({
      birthdayDiscountEnforceable: false,
      wixBirthdayPricingProviderEnabled: false,
      wixLoyaltyEnabled: false,
    });

    // 4. All three ON -> wixLoyaltyEnabled: true
    await loadApp({
      env: {
        ...PRICING_PROVIDER_ENV,
        NEXT_PUBLIC_WIX_CLIENT_ID: 'visitor-client-id',
        WIX_AVAILABILITY_ADAPTER_ENABLED: 'true',
        WIX_LOYALTY_ENABLED: 'true',
      },
    });
    mod = await import('@/app/api/offers/capabilities/route');
    res = await readJson(await mod.GET());
    expect(res.body).toEqual({
      birthdayDiscountEnforceable: true,
      wixBirthdayPricingProviderEnabled: true,
      wixLoyaltyEnabled: true,
    });
  });
});

describe('Phase 1.5 Crew Club webhooks & hold reconciliation API routes', () => {
  const WEBHOOK_APP_ID = '66666666-7777-4888-9999-aaaaaaaaaaaa';
  const CRON_SECRET = 'crew-club-cron-secret-that-exceeds-thirty-two-bytes-length';
  const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;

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
      ...MANAGED_WIX_ENV,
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

  describe('POST /api/wix/loyalty/webhooks/order-paid', () => {
    it('returns 503 when disabled/unconfigured, 413 for oversized body, and 401 for invalid JWT', async () => {
      // Disabled -> 503
      await loadApp({ env: webhookEnv({ WIX_LOYALTY_ENABLED: 'false' }) });
      const { POST: postDisabled } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');
      const disabled = await readJson<{ error: string }>(
        await postDisabled(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: 'jwt' }))
      );
      expect(disabled.status).toBe(503);
      expect(disabled.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Unconfigured webhook public key and CLI HMAC secret -> 503
      await loadApp({
        env: {
          WIX_LOYALTY_ENABLED: 'true',
          WIX_LOYALTY_WEBHOOK_APP_ID: '',
          WIX_LOYALTY_WEBHOOK_PUBLIC_KEY: '',
          WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: '',
          WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: '',
          WIX_BIRTHDAY_CLAIM_SECRET: '',
        },
      });
      const { POST: postUnconf } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');
      const unconf = await readJson<{ error: string }>(
        await postUnconf(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: 'jwt' }))
      );
      expect(unconf.status).toBe(503);
      expect(unconf.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Oversized body (> 64 KiB) -> 413
      await loadApp({ env: webhookEnv() });
      const { POST } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');
      const oversized = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/webhooks/order-paid', {
            method: 'POST',
            rawBody: 'x'.repeat(65 * 1024),
          })
        )
      );
      expect(oversized.status).toBe(413);
      expect(oversized.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Invalid JWT -> 401
      const badJwt = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/webhooks/order-paid', {
            method: 'POST',
            rawBody: 'not.a.valid-jwt',
          })
        )
      );
      expect(badJwt.status).toBe(401);
      expect(badJwt.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    });

    it('settles valid RS256 earn, settled-hold, and discounted orders (200) and returns 503 on settlement failure', async () => {
      await loadApp({ env: webhookEnv() });
      const { POST } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');

      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-wh', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
          if (url.endsWith('/loyalty-accounts/v1/accounts')) {
            return jsonResponse({ account: { id: 'acc-wh-1', contactId: 'contact-wh-1', revision: 1, points: { balance: 0 } } });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
          if (url.endsWith('/loyalty-accounts/v1/accounts/acc-wh-1/earn-points')) {
            return jsonResponse({ account: { id: 'acc-wh-1', revision: 2, points: { balance: 690 } } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      // 1. Valid RS256 full-price earn -> 200 (₪690 -> 690 pts)
      const earnJwt = await signOrderWebhook({
        eventType: 'ORDER_PAID',
        entity: {
          id: 'ord-wh-earn-1',
          buyerInfo: { contactId: 'contact-wh-1' },
          lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }],
        },
      });
      const earnRes = await readJson<Record<string, unknown>>(
        await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: earnJwt }))
      );
      expect(earnRes.status).toBe(200);
      expect(earnRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(earnRes.body).toEqual({
        action: 'earned',
        earnedIls: 690,
        newBalanceIls: 690,
        accountId: 'acc-wh-1',
      });

      // 2. Valid RS256 settled loyalty hold -> 200 settled-hold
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
          lineItems: [
            {
              catalogReference: {
                catalogItemId: CAPTAIN_60_SERVICE_ID,
                options: { customFields: [{ id: CLAIM_FIELD_ID, value: holdToken }] },
              },
              quantity: 1,
              price: 540,
            },
          ],
        },
      });
      const holdRes = await readJson<Record<string, unknown>>(
        await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: holdJwt }))
      );
      expect(holdRes.status).toBe(200);
      expect(holdRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(holdRes.body).toEqual({
        action: 'settled-hold',
        earnedIls: 0,
        holdId: 'hold-wh-1',
        discountIls: 150,
      });

      // 3. Valid RS256 discounted order -> 200 ineligible-discounted
      const discJwt = await signOrderWebhook({
        eventType: 'ORDER_PAID',
        entity: {
          id: 'ord-wh-disc-1',
          buyerInfo: { contactId: 'contact-wh-1' },
          appliedDiscounts: [{ coupon: { code: 'SAVE15' } }],
          lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 586 }],
        },
      });
      const discRes = await readJson<Record<string, unknown>>(
        await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: discJwt }))
      );
      expect(discRes.status).toBe(200);
      expect(discRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(discRes.body).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

      // 4. Upstream settlement throws -> 503 (Error and non-Error)
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
      const failed = await readJson<{ error: string }>(
        await POST(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: earnJwt }))
      );
      expect(failed.status).toBe(503);
      expect(failed.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      await loadApp({ env: webhookEnv() });
      vi.doMock('@/lib/wix/loyalty-settlement', () => ({
        settlePaidOrderLoyalty: vi.fn().mockRejectedValueOnce('raw-settle-err'),
      }));
      const { POST: postRawErr } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');
      const rawFailed = await readJson<{ error: string }>(
        await postRawErr(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: earnJwt }))
      );
      expect(rawFailed.status).toBe(503);
      expect(errSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('POST /api/wix/loyalty/webhooks/order-reversed', () => {
    it('returns 503 when disabled, 413 oversized, 401 invalid JWT, 200 valid RS256 restore + revoke, and 503 on error', async () => {
      // Disabled -> 503
      await loadApp({ env: webhookEnv({ WIX_LOYALTY_ENABLED: 'false' }) });
      const { POST: postDisabled } = await import('@/app/api/wix/loyalty/webhooks/order-reversed/route');
      const disabled = await readJson<{ error: string }>(
        await postDisabled(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: 'jwt' }))
      );
      expect(disabled.status).toBe(503);
      expect(disabled.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      await loadApp({ env: webhookEnv() });
      const { POST } = await import('@/app/api/wix/loyalty/webhooks/order-reversed/route');

      // Oversized -> 413
      const oversized = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/webhooks/order-reversed', {
            method: 'POST',
            rawBody: 'y'.repeat(65 * 1024),
          })
        )
      );
      expect(oversized.status).toBe(413);
      expect(oversized.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Invalid JWT -> 401
      const badJwt = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: 'bad.jwt.sig' })
        )
      );
      expect(badJwt.status).toBe(401);
      expect(badJwt.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Valid RS256 restore + revoke -> 200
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
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-rev', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-rev-int', contactId: 'contact-wh-1', revision, points: { balance } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions: [
                {
                  id: 'tx-e1',
                  transactionType: 'EARN',
                  amount: 60,
                  description: 'Crew Club flight earn (pkg-captain-60) [order:ord-rev-int-1]',
                  createdDate: '2026-10-25T10:00:00Z',
                },
              ],
            });
          }
          if (url.endsWith('/adjust-points')) {
            const payload = JSON.parse(String(init?.body)) as { amount: number };
            balance += payload.amount;
            revision += 1;
            return jsonResponse({ account: { id: 'acc-rev-int', revision, points: { balance } } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const reverseJwt = await signOrderWebhook({
        eventType: 'ORDER_REFUNDED',
        entity: {
          id: 'ord-rev-int-1',
          buyerInfo: { contactId: 'contact-wh-1' },
          lineItems: [
            {
              catalogReference: {
                catalogItemId: CAPTAIN_60_SERVICE_ID,
                options: { customFields: [{ id: CLAIM_FIELD_ID, value: loyaltyToken }] },
              },
              quantity: 1,
              price: 590,
            },
          ],
        },
      });
      const ok = await readJson<Record<string, unknown>>(
        await POST(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: reverseJwt }))
      );
      expect(ok.status).toBe(200);
      expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(ok.body).toEqual({
        action: 'reversed',
        restoredIls: 1000,
        revokedIls: 60,
        newBalanceIls: 1140,
      });

      // Upstream error -> 503 (Error and non-Error)
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
      const errRes = await readJson<{ error: string }>(
        await POST(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: reverseJwt }))
      );
      expect(errRes.status).toBe(503);
      expect(errRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      await loadApp({ env: webhookEnv() });
      vi.doMock('@/lib/wix/loyalty-settlement', () => ({
        reverseOrderLoyalty: vi.fn().mockRejectedValueOnce('raw-reverse-err'),
      }));
      const { POST: postRawRevErr } = await import('@/app/api/wix/loyalty/webhooks/order-reversed/route');
      expect(
        (await postRawRevErr(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: reverseJwt }))).status
      ).toBe(503);
      expect(errSpy).toHaveBeenCalledTimes(2);
    });

    it('Audit #8 & #14: authenticates HMAC CLI webhooks on order-paid & order-reversed even when WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED=false and RS256 config is null', async () => {
      const hmacOnlyEnv: Record<string, string> = {
        ...MANAGED_WIX_ENV,
        WIX_LOYALTY_ENABLED: 'true',
        WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'false',
        WIX_LOYALTY_WEBHOOK_APP_ID: '',
        WIX_LOYALTY_WEBHOOK_PUBLIC_KEY: '',
        WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: '',
        WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: '',
        WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET,
        WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID,
      };
      await loadApp({ env: hmacOnlyEnv });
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

      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-hmac', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-hmac', contactId: 'contact-hmac-1', revision, points: { balance } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions:
                balance > 0
                  ? [
                      {
                        id: 'tx-hmac-e',
                        transactionType: 'EARN',
                        amount: 690,
                        description: 'Crew Club flight earn (pkg-captain-60) [order:ord-hmac-1]',
                        createdDate: '2026-11-01T08:00:00Z',
                      },
                    ]
                  : [],
            });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
          if (url.endsWith('/earn-points')) {
            balance += 690;
            revision += 1;
            return jsonResponse({ account: { id: 'acc-hmac', revision, points: { balance } } });
          }
          if (url.endsWith('/adjust-points')) {
            const payload = JSON.parse(String(init?.body)) as { amount: number };
            balance += payload.amount;
            revision += 1;
            return jsonResponse({ account: { id: 'acc-hmac', revision, points: { balance } } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      // 1. Valid HMAC order-paid -> 200 earned
      const paidBody = JSON.stringify({
        eventType: 'ORDER_PAID',
        entity: {
          id: 'ord-hmac-1',
          paymentStatus: 'PAID',
          buyerInfo: { contactId: 'contact-hmac-1' },
          lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }],
        },
      });
      const paidHeaders = await signCliOrderWebhook(paidBody, CLAIM_SECRET, nowSec);
      const paidRes = await readJson<Record<string, unknown>>(
        await postPaid(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: paidBody, headers: paidHeaders }))
      );
      expect(paidRes.status).toBe(200);
      expect(paidRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(paidRes.body).toEqual({ action: 'earned', earnedIls: 690, newBalanceIls: 690, accountId: 'acc-hmac' });

      // Tampered HMAC signature -> 401
      const badPaidRes = await readJson<{ error: string }>(
        await postPaid(
          apiRequest('/api/wix/loyalty/webhooks/order-paid', {
            method: 'POST',
            rawBody: paidBody,
            headers: { ...paidHeaders, 'x-simdream-webhook-signature': 'AAAAinvalidSig' },
          })
        )
      );
      expect(badPaidRes.status).toBe(401);

      // 2. Valid HMAC order-reversed -> 200 reversed (restores hold + revokes earned)
      const reversedBody = JSON.stringify({
        eventType: 'ORDER_CANCELED',
        entity: {
          id: 'ord-hmac-1',
          status: 'CANCELED',
          buyerInfo: { contactId: 'contact-hmac-1' },
          lineItems: [
            {
              catalogReference: {
                catalogItemId: CAPTAIN_60_SERVICE_ID,
                options: { customFields: [{ id: CLAIM_FIELD_ID, value: loyaltyToken }] },
              },
              quantity: 1,
              price: 590,
            },
          ],
        },
      });
      const reversedHeaders = await signCliOrderWebhook(reversedBody, CLAIM_SECRET, nowSec);
      const reversedRes = await readJson<Record<string, unknown>>(
        await postReversed(
          apiRequest('/api/wix/loyalty/webhooks/order-reversed', {
            method: 'POST',
            rawBody: reversedBody,
            headers: reversedHeaders,
          })
        )
      );
      expect(reversedRes.status).toBe(200);
      expect(reversedRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(reversedRes.body).toEqual({ action: 'reversed', restoredIls: 1000, revokedIls: 690, newBalanceIls: 1000 });

      // Stale HMAC timestamp (> 5m old) -> 401
      const staleHeaders = await signCliOrderWebhook(reversedBody, CLAIM_SECRET, nowSec - 600);
      const staleRes = await readJson<{ error: string }>(
        await postReversed(
          apiRequest('/api/wix/loyalty/webhooks/order-reversed', {
            method: 'POST',
            rawBody: reversedBody,
            headers: staleHeaders,
          })
        )
      );
      expect(staleRes.status).toBe(401);

      // Non-matching event types return 200 ignored-event-type (e.g. PARTIALLY_PAID on order-paid, PARTIALLY_REFUNDED on order-reversed)
      const partialPaidBody = JSON.stringify({
        eventType: 'ORDER_PAID',
        entity: { id: 'ord-hmac-partial', paymentStatus: 'PARTIALLY_PAID', buyerInfo: { contactId: 'contact-hmac-1' } },
      });
      const partialPaidRes = await readJson<Record<string, unknown>>(
        await postPaid(
          apiRequest('/api/wix/loyalty/webhooks/order-paid', {
            method: 'POST',
            rawBody: partialPaidBody,
            headers: await signCliOrderWebhook(partialPaidBody, CLAIM_SECRET, nowSec),
          })
        )
      );
      expect(partialPaidRes.status).toBe(200);
      expect(partialPaidRes.body).toEqual({ action: 'ignored-event-type', earnedIls: 0 });

      const partialRefundBody = JSON.stringify({
        eventType: 'ORDER_REFUNDED',
        entity: { id: 'ord-hmac-pref', paymentStatus: 'PARTIALLY_REFUNDED', buyerInfo: { contactId: 'contact-hmac-1' } },
      });
      const partialRefundRes = await readJson<Record<string, unknown>>(
        await postReversed(
          apiRequest('/api/wix/loyalty/webhooks/order-reversed', {
            method: 'POST',
            rawBody: partialRefundBody,
            headers: await signCliOrderWebhook(partialRefundBody, CLAIM_SECRET, nowSec),
          })
        )
      );
      expect(partialRefundRes.status).toBe(200);
      expect(partialRefundRes.body).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });

      // RS256-only config (no WIX_BIRTHDAY_CLAIM_SECRET) still works on both routes
      await loadApp({ env: webhookEnv({ WIX_BIRTHDAY_CLAIM_SECRET: '' }) });
      const { POST: postPaidRs256Only } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');
      const { POST: postRevRs256Only } = await import('@/app/api/wix/loyalty/webhooks/order-reversed/route');
      const ignoredPaidJwt = await signOrderWebhook({
        eventType: 'ORDER_CANCELED',
        entity: { id: 'ord-rs256-only-1', status: 'CANCELED', buyerInfo: { contactId: 'contact-wh-1' } },
      });
      const ignoredRevJwt = await signOrderWebhook({
        eventType: 'ORDER_PAID',
        entity: { id: 'ord-rs256-only-2', paymentStatus: 'PAID', buyerInfo: { contactId: 'contact-wh-1' } },
      });
      expect(
        (await readJson<Record<string, unknown>>(await postPaidRs256Only(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: ignoredPaidJwt })))).body
      ).toEqual({ action: 'ignored-event-type', earnedIls: 0 });
      expect(
        (await readJson<Record<string, unknown>>(await postRevRs256Only(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: ignoredRevJwt })))).body
      ).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });
    });
  });

  describe('POST /api/wix/loyalty/reconcile-holds', () => {
    it('allows valid cron Bearer + contactId even cross-origin, validates cron body/flag, and rejects invalid cron secret', async () => {
      await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
      });
      const { POST } = await import('@/app/api/wix/loyalty/reconcile-holds/route');

      const expiredAt = new Date(Date.now() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();
      const queriedContacts: string[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cron', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            const parsed = JSON.parse(String(init?.body)) as { query: { filter: { contactId: { $eq: string } } } };
            queriedContacts.push(parsed.query.filter.contactId.$eq);
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-cron', contactId: parsed.query.filter.contactId.$eq, revision: 1, points: { balance: 100 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions: [
                {
                  id: 'tx-h',
                  transactionType: 'ADJUST',
                  amount: -125,
                  description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-cron-1'),
                  createdDate: expiredAt,
                },
              ],
            });
          }
          if (url.endsWith('/loyalty-accounts/v1/accounts/acc-cron') && init?.method === 'GET') {
            return jsonResponse({ account: { id: 'acc-cron', revision: 1 } });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.endsWith('/adjust-points')) {
            return jsonResponse({ account: { id: 'acc-cron', revision: 2, points: { balance: 225 } } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      // 1. Valid cron secret succeeds even with cross-origin headers
      const cronOk = await readJson<Record<string, unknown>>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            body: { contactId: 'contact-target-99' },
            headers: {
              ...bearer(CRON_SECRET),
              origin: 'https://scheduler.external',
              'sec-fetch-site': 'cross-site',
            },
          })
        )
      );
      expect(cronOk.status).toBe(200);
      expect(cronOk.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(cronOk.body).toEqual({ releasedCount: 1, releasedIls: 125, balanceIls: 225 });
      expect(queriedContacts).toEqual(['contact-target-99']);

      // 2. Cron with bad content-type -> 415, missing contactId -> 400
      const badCt = await POST(
        apiRequest('/api/wix/loyalty/reconcile-holds', {
          method: 'POST',
          rawBody: '{}',
          headers: { ...bearer(CRON_SECRET), 'content-type': 'text/plain' },
        })
      );
      expect(badCt.status).toBe(415);
      expect(badCt.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      const missingId = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            body: { contactId: '   ' },
            headers: bearer(CRON_SECRET),
          })
        )
      );
      expect(missingId.status).toBe(400);
      expect(missingId.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // 3. Invalid cron secret on same-origin -> 401
      const wrongCron = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            body: { contactId: 'contact-target-99' },
            headers: { ...bearer('wrong-cron-secret-that-does-not-match-at-all'), origin: TEST_ORIGIN },
          })
        )
      );
      expect(wrongCron.status).toBe(401);
      expect(wrongCron.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // 4. Cron when flag is off -> 503
      await loadApp({
        members: LOYALTY_MEMBERS,
        env: { WIX_LOYALTY_ENABLED: 'false', WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
      });
      const { POST: postFlagOff } = await import('@/app/api/wix/loyalty/reconcile-holds/route');
      const cronOff = await readJson<{ error: string }>(
        await postFlagOff(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            body: { contactId: 'contact-target-99' },
            headers: bearer(CRON_SECRET),
          })
        )
      );
      expect(cronOff.status).toBe(503);
      expect(cronOff.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    });

    it('enforces CSRF (403), auth (401/403/503), flag off (503), own-contactId scoping, rate limit (429), and upstream errors (503)', async () => {
      const app = await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
      });
      const { POST } = await import('@/app/api/wix/loyalty/reconcile-holds/route');

      // Browser cross-origin -> 403
      const csrf = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            body: {},
            headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
          })
        )
      );
      expect(csrf.status).toBe(403);
      expect(csrf.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Unauthenticated (no header + non-Bearer header) -> 401
      const unauth = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', { method: 'POST', headers: { origin: TEST_ORIGIN } })
        )
      );
      expect(unauth.status).toBe(401);
      expect(
        (
          await POST(
            apiRequest('/api/wix/loyalty/reconcile-holds', {
              method: 'POST',
              headers: { origin: TEST_ORIGIN, authorization: 'Basic abc' },
            })
          )
        ).status
      ).toBe(401);

      // Unverified member -> 403
      const unverified = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            headers: { origin: TEST_ORIGIN, ...bearer('tok-unverified') },
          })
        )
      );
      expect(unverified.status).toBe(403);

      // Verified member without contactId -> 200 zeroed
      const noContact = await readJson<Record<string, unknown>>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            headers: { origin: TEST_ORIGIN, ...bearer('tok-nocontact') },
          })
        )
      );
      expect(noContact.status).toBe(200);
      expect(noContact.body).toEqual({ releasedCount: 0, releasedIls: 0, balanceIls: 0 });

      // Verified member reconciles ONLY own contactId even if body supplies another contactId
      const queriedContacts: string[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-self', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            const parsed = JSON.parse(String(init?.body)) as { query: { filter: { contactId: { $eq: string } } } };
            queriedContacts.push(parsed.query.filter.contactId.$eq);
            return jsonResponse({ loyaltyAccounts: [] });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const selfRes = await readJson<Record<string, unknown>>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            body: { contactId: 'contact-victim-other' },
            headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
          })
        )
      );
      expect(selfRes.status).toBe(200);
      expect(selfRes.body).toEqual({ releasedCount: 0, releasedIls: 0, balanceIls: 0 });
      expect(queriedContacts).toEqual(['contact-captain-1']);

      // Upstream error during reconcile -> 503
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500)));
      const upFail = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
          })
        )
      );
      expect(upFail.status).toBe(503);
      expect(errSpy).toHaveBeenCalledTimes(1);

      // Finding #11: transaction-read 503 must fail closed with HTTP 503 (never 200 { releasedCount: 0 })
      resetManagedWixAppAuthForTests();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-tx503', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-tx503', contactId: 'contact-captain-1', revision: 2, points: { balance: 250 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ error: 'transactions down' }, 503);
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const txFail = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
          })
        )
      );
      expect(txFail.status).toBe(503);
      expect(txFail.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Rate limit (15 per IP -> 429 + Retry-After)
      await app.resetRateLimits();
      const rlHeaders = { origin: TEST_ORIGIN, ...bearer('tok-nocontact'), 'x-forwarded-for': '203.0.113.88' };
      for (let i = 0; i < 15; i += 1) {
        expect((await POST(apiRequest('/api/wix/loyalty/reconcile-holds', { method: 'POST', headers: rlHeaders }))).status).toBe(200);
      }
      const limited = await readJson<{ error: string }>(
        await POST(apiRequest('/api/wix/loyalty/reconcile-holds', { method: 'POST', headers: rlHeaders }))
      );
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(limited.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Member flag off -> 503
      await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'false' } });
      const { POST: postOff } = await import('@/app/api/wix/loyalty/reconcile-holds/route');
      const offRes = await readJson<{ error: string }>(
        await postOff(
          apiRequest('/api/wix/loyalty/reconcile-holds', {
            method: 'POST',
            headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
          })
        )
      );
      expect(offRes.status).toBe(503);

      // Auth provider errors -> 503 (WixMemberAuthUnavailableError, Error, and non-Error)
      await loadApp({ env: { WIX_LOYALTY_ENABLED: 'true' } });
      const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
      mockRequestAuth(
        vi
          .fn()
          .mockRejectedValueOnce(new WixMemberAuthUnavailableError('auth down'))
          .mockRejectedValueOnce(new Error('unexpected auth error'))
          .mockRejectedValueOnce('raw-auth-error')
      );
      const authSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      authSpy.mockClear();
      const { POST: postAuthErr } = await import('@/app/api/wix/loyalty/reconcile-holds/route');
      for (let i = 0; i < 3; i += 1) {
        expect(
          (
            await readJson<{ error: string }>(
              await postAuthErr(
                apiRequest('/api/wix/loyalty/reconcile-holds', {
                  method: 'POST',
                  headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
                })
              )
            )
          ).status
        ).toBe(503);
      }
      expect(authSpy).toHaveBeenCalledTimes(2);

      // Non-Error throw in reconcile path -> 503
      await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
      vi.doMock('@/lib/wix/loyalty', () => ({
        getWixLoyaltyAccountByContactId: vi.fn().mockRejectedValueOnce('raw-reconcile-err'),
      }));
      const { POST: postRawRecErr } = await import('@/app/api/wix/loyalty/reconcile-holds/route');
      expect(
        (
          await postRawRecErr(
            apiRequest('/api/wix/loyalty/reconcile-holds', {
              method: 'POST',
              headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
            })
          )
        ).status
      ).toBe(503);
    });
  });
});

describe('Phase 2 Crew Club referral & off-peak upgrade API routes', () => {
  const REFERRAL_SECRET = 'crew-club-phase2-referral-secret-exceeding-32-bytes-len';
  const CRON_SECRET = 'crew-club-phase2-cron-secret-that-exceeds-32-bytes-length';
  const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;

  describe('GET /api/loyalty/referral', () => {
    it('returns 401 unauthenticated, 403 unverified, and 503 on auth outage with private no-store headers', async () => {
      const app = await loadApp({ members: LOYALTY_MEMBERS });
      const { GET } = await app.routes.loyaltyReferral();

      const unauth = await readJson<{ error: string }>(await GET(apiRequest('/api/loyalty/referral')));
      expect(unauth.status).toBe(401);
      expect(unauth.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      const unverified = await readJson<{ error: string }>(
        await GET(apiRequest('/api/loyalty/referral', { headers: bearer('tok-unverified') }))
      );
      expect(unverified.status).toBe(403);
      expect(unverified.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      await loadApp();
      const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
      mockRequestAuth(
        vi
          .fn()
          .mockRejectedValueOnce(new WixMemberAuthUnavailableError('wix down'))
          .mockRejectedValueOnce(new Error('unexpected auth failure'))
          .mockRejectedValueOnce('raw-auth-err')
      );
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { GET: getAuthErr } = await import('@/app/api/loyalty/referral/route');

      const unavailable = await readJson<{ error: string }>(
        await getAuthErr(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') }))
      );
      expect(unavailable.status).toBe(503);
      expect(unavailable.body.error).toBe('Member authentication is temporarily unavailable.');
      expect(unavailable.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      const unexpected = await readJson<{ error: string }>(
        await getAuthErr(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') }))
      );
      expect(unexpected.status).toBe(503);
      expect(unexpected.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      expect(
        (await getAuthErr(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') }))).status
      ).toBe(503);
      expect(errSpy).toHaveBeenCalledTimes(2);
    });

    it('returns { enabled: false }, { enabled: true, ...status }, 503 on upstream failure, and 429 on throttle', async () => {
      // Flag off -> 200 { enabled: false }
      const appOff = await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'false' } });
      const { GET: getOff } = await appOff.routes.loyaltyReferral();
      const disabled = await readJson<{ enabled: boolean }>(
        await getOff(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') }))
      );
      expect(disabled.status).toBe(200);
      expect(disabled.body).toEqual({ enabled: false });
      expect(disabled.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Flag on -> 200 { enabled: true, ...status }
      const app = await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
      });
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ref', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-ref', contactId: 'contact-captain-1', points: { balance: 120, earned: 180 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions: [
                { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-ref-1]', createdDate: '2026-10-10T10:00:00Z' },
                { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman [wingman-gc:o1]', createdDate: '2026-10-12T10:00:00Z' },
              ],
            });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) {
            return jsonResponse({ giftCards: [], pagingMetadata: { hasNext: false } });
          }
          if (url.endsWith('/ecom/v1/orders/search')) {
            return jsonResponse({ orders: [], metadata: { hasNext: false } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const { GET } = await app.routes.loyaltyReferral();
      const ok = await readJson<Record<string, unknown>>(
        await GET(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') }))
      );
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

      // Upstream error -> 503 (Error and non-Error)
      const refErrSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
      const fail = await readJson<{ error: string }>(
        await GET(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') }))
      );
      expect(fail.status).toBe(503);
      expect(fail.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
      vi.doMock('@/lib/wix/loyalty-referral', () => ({
        getMemberWingmanReferralStatus: vi.fn().mockRejectedValueOnce('raw-ref-status-err'),
      }));
      const { GET: getRawErr } = await import('@/app/api/loyalty/referral/route');
      expect((await getRawErr(apiRequest('/api/loyalty/referral', { headers: bearer('tok-captain') }))).status).toBe(503);
      expect(refErrSpy).toHaveBeenCalledTimes(2);

      // Rate limit (30 per IP) -> 429
      const appRl = await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'false' } });
      const { GET: getRl } = await appRl.routes.loyaltyReferral();
      const rlHeaders = { ...bearer('tok-captain'), 'x-forwarded-for': '203.0.113.101' };
      for (let i = 0; i < 30; i += 1) {
        expect((await getRl(apiRequest('/api/loyalty/referral', { headers: rlHeaders }))).status).toBe(200);
      }
      const limited = await readJson<{ error: string }>(
        await getRl(apiRequest('/api/loyalty/referral', { headers: rlHeaders }))
      );
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(limited.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    });
  });

  describe('POST /api/loyalty/referral/claim', () => {
    const postRefClaim = async (
      POST: (req: Request) => Promise<Response>,
      body: unknown,
      headers: Record<string, string> = {}
    ) =>
      readJson<Record<string, unknown>>(
        await POST(
          apiRequest('/api/loyalty/referral/claim', {
            method: 'POST',
            body,
            headers: { origin: TEST_ORIGIN, ...headers },
          })
        )
      );

    it('enforces CSRF (403), disabled/no-secret (503), validation (400/415), anti-fraud (409), happy path (200), upstream error (503), and throttle (429)', async () => {
      const referralCode = await issueWingmanReferralCode({
        contactId: 'contact-referrer-int',
        memberId: 'member-referrer-int',
        secret: REFERRAL_SECRET,
      });

      // Cross-origin -> 403
      await loadApp({
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
      });
      const { POST } = await import('@/app/api/loyalty/referral/claim/route');
      const csrf = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/loyalty/referral/claim', {
            method: 'POST',
            body: { referralCode, friendEmail: 'f@test.com', friendPhone: '052-111-2233' },
            headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
          })
        )
      );
      expect(csrf.status).toBe(403);
      expect(csrf.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Disabled -> 503; missing secret -> 503
      await loadApp({ env: { WIX_LOYALTY_ENABLED: 'false', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET } });
      const { POST: postOff } = await import('@/app/api/loyalty/referral/claim/route');
      expect(
        (await postRefClaim(postOff, { referralCode, friendEmail: 'f@test.com', friendPhone: '052-111-2233' })).status
      ).toBe(503);

      await loadApp({
        env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: '', WIX_BIRTHDAY_CLAIM_SECRET: '' },
      });
      const { POST: postNoSecret } = await import('@/app/api/loyalty/referral/claim/route');
      expect(
        (await postRefClaim(postNoSecret, { referralCode, friendEmail: 'f@test.com', friendPhone: '052-111-2233' })).status
      ).toBe(503);

      // Enabled with secret
      const app = await loadApp({
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
      });
      const { POST: postLive } = await import('@/app/api/loyalty/referral/claim/route');

      // Non-JSON content-type -> 415
      const nonJson = await postLive(
        apiRequest('/api/loyalty/referral/claim', {
          method: 'POST',
          rawBody: '{}',
          headers: { origin: TEST_ORIGIN, 'content-type': 'text/plain' },
        })
      );
      expect(nonJson.status).toBe(415);
      expect(nonJson.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Invalid body -> 400
      const badBody = await postRefClaim(postLive, { referralCode: '', friendEmail: 'bad', friendPhone: '12' });
      expect(badBody.status).toBe(400);
      expect(badBody.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Invalid / tampered referral code -> 400
      const badCode = await postRefClaim(postLive, {
        referralCode: 'CREW-REF-tampered.signature',
        friendEmail: 'friend@pilots.test',
        friendPhone: '052-111-2233',
      });
      expect(badCode.status).toBe(400);
      expect(badCode.body.code).toBe('invalid-code');

      // Self-referral (matching Israeli phone variant) -> 409
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cl', expires_in: 3600 });
          if (url.endsWith('/contacts/v4/contacts/contact-referrer-int')) {
            return jsonResponse({
              contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } },
            });
          }
          if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
          if (url.includes('/extended-bookings/query')) {
            return jsonResponse({ extendedBookings: [{ booking: { id: 'bk-1', status: 'CONFIRMED' } }] });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const selfRef = await postRefClaim(postLive, {
        referralCode,
        friendEmail: 'other@pilots.test',
        friendPhone: '050-123-4567',
      });
      expect(selfRef.status).toBe(409);
      expect(selfRef.body.code).toBe('self-referral');

      // Existing customer -> 409
      const existing = await postRefClaim(postLive, {
        referralCode,
        friendEmail: 'returning@pilots.test',
        friendPhone: '052-999-8877',
      });
      expect(existing.status).toBe(409);
      expect(existing.body.code).toBe('existing-customer');

      // Valid first-time friend -> 200 WINGMAN- coupon
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ok', expires_in: 3600 });
          if (url.endsWith('/contacts/v4/contacts/contact-referrer-int')) {
            return jsonResponse({
              contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } },
            });
          }
          if (url.endsWith('/contacts/v4/contacts/query')) return jsonResponse({ contacts: [] });
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
          if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [] });
          if (url.endsWith('/stores/v2/coupons')) return jsonResponse({ id: 'cpn-wm-1' });
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const ok = await postRefClaim(postLive, {
        referralCode,
        friendEmail: 'fresh.friend@pilots.test',
        friendPhone: '052-999-8877',
      });
      expect(ok.status).toBe(200);
      expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(String(ok.body.code)).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
      expect(ok.body.discountIls).toBe(50);
      expect(ok.body.minOrderIls).toBe(690);

      // Upstream error -> 503 (WingmanReferralError + unexpected Error + non-Error)
      const claimErrSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
      const upstreamFail = await postRefClaim(postLive, {
        referralCode,
        friendEmail: 'fresh2@pilots.test',
        friendPhone: '052-999-8877',
      });
      expect(upstreamFail.status).toBe(503);

      await loadApp({
        env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
      });
      vi.doMock('@/lib/wix/loyalty-referral', async (importOriginal) => ({
        ...(await importOriginal<typeof import('@/lib/wix/loyalty-referral')>()),
        claimWingmanFriendCoupon: vi
          .fn()
          .mockRejectedValueOnce(new Error('unexpected-claim-boom'))
          .mockRejectedValueOnce('raw-claim-err'),
      }));
      const { POST: postUnexpected } = await import('@/app/api/loyalty/referral/claim/route');
      expect(
        (await postRefClaim(postUnexpected, { referralCode, friendEmail: 'u1@pilots.test', friendPhone: '052-999-8877' }))
          .status
      ).toBe(503);
      expect(
        (await postRefClaim(postUnexpected, { referralCode, friendEmail: 'u2@pilots.test', friendPhone: '052-999-8877' }))
          .status
      ).toBe(503);
      expect(claimErrSpy).toHaveBeenCalledTimes(3);

      // Rate limit (10 per IP -> 429)
      await app.resetRateLimits();
      const rlHeaders = { 'x-forwarded-for': '203.0.113.102' };
      for (let i = 0; i < 10; i += 1) {
        expect(
          (await postRefClaim(postLive, { referralCode: '', friendEmail: 'bad', friendPhone: '12' }, rlHeaders)).status
        ).toBe(400);
      }
      const throttled = await postRefClaim(
        postLive,
        { referralCode: '', friendEmail: 'bad', friendPhone: '12' },
        rlHeaders
      );
      expect(throttled.status).toBe(429);
      expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(throttled.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    });
  });

  describe('POST /api/wix/loyalty/referrals/settle', () => {
    it('enforces disabled/no-secret (503), cron auth (401), valid settlement (200), upstream error (503), and throttle (429)', async () => {
      // Disabled -> 503
      await loadApp({ env: { WIX_LOYALTY_ENABLED: 'false', WIX_LOYALTY_CRON_SECRET: CRON_SECRET } });
      const { POST: postOff } = await import('@/app/api/wix/loyalty/referrals/settle/route');
      const offRes = await readJson<{ error: string }>(
        await postOff(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: bearer(CRON_SECRET) }))
      );
      expect(offRes.status).toBe(503);
      expect(offRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Missing cron secret -> 503
      await loadApp({ env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: '' } });
      const { POST: postNoSecret } = await import('@/app/api/wix/loyalty/referrals/settle/route');
      expect(
        (await postNoSecret(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: bearer(CRON_SECRET) }))).status
      ).toBe(503);

      // Enabled with cron secret
      const app = await loadApp({
        now: '2026-11-15T12:00:00.000Z',
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET },
      });
      const { POST } = await import('@/app/api/wix/loyalty/referrals/settle/route');

      // Missing / non-Bearer / wrong cron Bearer -> 401
      expect((await POST(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST' }))).status).toBe(401);
      expect(
        (
          await POST(
            apiRequest('/api/wix/loyalty/referrals/settle', {
              method: 'POST',
              headers: { authorization: 'Basic abc' },
            })
          )
        ).status
      ).toBe(401);
      expect(
        (
          await POST(
            apiRequest('/api/wix/loyalty/referrals/settle', {
              method: 'POST',
              headers: { authorization: 'Bearer    ' },
            })
          )
        ).status
      ).toBe(401);
      const wrongAuth = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/wix/loyalty/referrals/settle', {
            method: 'POST',
            headers: bearer('wrong-cron-secret-that-is-also-at-least-32-bytes'),
          })
        )
      );
      expect(wrongAuth.status).toBe(401);
      expect(wrongAuth.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Valid settlement -> 200
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-st', expires_in: 3600 });
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
          if (url.endsWith('/stores/v2/coupons/query')) {
            return jsonResponse({ coupons: [{ id: 'cpn-int-1', numberOfUsages: 1 }], totalResults: 1 });
          }
          if (url.endsWith('/ecom/v1/orders/search')) {
            return jsonResponse({
              orders: [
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
            });
          }
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
          if (url.endsWith('/contacts/v4/contacts/ref-int-1')) {
            return jsonResponse({ contact: { primaryInfo: { email: 'ref@pilots.test' } } });
          }
          if (url.endsWith('/contacts/v4/contacts/friend-int-1')) return jsonResponse({}, 404);
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.endsWith('/gift-cards/v1/gift-cards')) {
            return jsonResponse({ giftCard: { id: 'gc-int-1', code: 'GC-INT-0001' } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const ok = await readJson<Record<string, unknown>>(
        await POST(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: bearer(CRON_SECRET) }))
      );
      expect(ok.status).toBe(200);
      expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(ok.body).toEqual({
        inspectedCount: 1,
        issuedCount: 1,
        skippedCount: 0,
        failedCount: 0,
        issued: [
          {
            orderId: 'ord-settle-int-1',
            referrerContactId: 'ref-int-1',
            giftCardId: 'gc-int-1',
            code: 'GC-INT-0001',
            amountIls: 100,
          },
        ],
        failed: [],
      });

      // Upstream error -> 503 (Error and non-Error)
      const settleErrSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
      const errRes = await readJson<{ error: string }>(
        await POST(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: bearer(CRON_SECRET) }))
      );
      expect(errRes.status).toBe(503);

      await loadApp({ env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: CRON_SECRET } });
      vi.doMock('@/lib/wix/loyalty-referral', () => ({
        settleEligibleWingmanReferrals: vi.fn().mockRejectedValueOnce('raw-settle-err'),
      }));
      const { POST: postRawSettleErr } = await import('@/app/api/wix/loyalty/referrals/settle/route');
      expect(
        (
          await postRawSettleErr(
            apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: bearer(CRON_SECRET) })
          )
        ).status
      ).toBe(503);
      expect(settleErrSpy).toHaveBeenCalledTimes(2);

      // Rate limit (15 per IP -> 429)
      await app.resetRateLimits();
      const rlHeaders = { 'x-forwarded-for': '203.0.113.103' };
      for (let i = 0; i < 15; i += 1) {
        expect(
          (await POST(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: rlHeaders }))).status
        ).toBe(401);
      }
      const limited = await readJson<{ error: string }>(
        await POST(apiRequest('/api/wix/loyalty/referrals/settle', { method: 'POST', headers: rlHeaders }))
      );
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(limited.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    });
  });

  describe('POST /api/wix/loyalty/claim with Burn Path #3 upgradeId', () => {
    const VALID_UPGRADE_CLAIM = {
      packageId: 'pkg-ultimate-90',
      flightDate: '2026-11-15', // Sun off-peak
      startTime: '11:00',
      upgradeId: 'offpeak_plus_30m',
      email: 'captain@pilots.test',
      phone: '050-1234567',
    };

    const postUpgradeClaim = async (
      POST: (req: Request) => Promise<Response>,
      body: unknown,
      headers: Record<string, string> = {}
    ) =>
      readJson<Record<string, unknown>>(
        await POST(
          apiRequest('/api/wix/loyalty/claim', {
            method: 'POST',
            body,
            headers: { origin: TEST_ORIGIN, ...headers },
          })
        )
      );

    it('deducts -900 points and returns discountIls=160, creditsChargedIls=900, upgradeId on off-peak 90m; rejects peak/wrong-pkg (400), low balance (409), and rolls back -900 -> +900 on mint failure', async () => {
      await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
      });
      const { POST } = await import('@/app/api/wix/loyalty/claim/route');

      // 1. Happy path: offpeak_plus_30m on off-peak Sun 11:00 pkg-ultimate-90
      const adjustAmounts: number[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-upg', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-upg', contactId: 'contact-captain-1', revision: '5', points: { balance: 1200 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url.endsWith('/adjust-points')) {
            const payload = JSON.parse(String(init?.body)) as { amount: number };
            adjustAmounts.push(payload.amount);
            return jsonResponse({ account: { id: 'acc-upg', revision: 6, points: { balance: 1200 + payload.amount } } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const ok = await postUpgradeClaim(POST, VALID_UPGRADE_CLAIM, bearer('tok-captain'));
      expect(ok.status).toBe(200);
      expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(ok.body).toMatchObject({
        applied: true,
        fieldId: CLAIM_FIELD_ID,
        discountIls: 160,
        creditsChargedIls: 900,
        upgradeId: 'offpeak_plus_30m',
        remainingBalanceIls: 300,
      });
      expect(adjustAmounts).toEqual([-900]);

      const verified = await verifyPromotionClaim(
        String(ok.body.token),
        CLAIM_SECRET,
        new Date('2026-11-01T08:00:00+02:00')
      );
      expect(verified).toMatchObject({
        promoKind: 'loyalty',
        packageId: 'pkg-ultimate-90',
        flightDate: '2026-11-15',
        discountIls: 160,
        upgradeId: 'offpeak_plus_30m',
      });

      // 2. Peak slot (Wed 19:00) -> 400
      const peakRes = await postUpgradeClaim(
        POST,
        { ...VALID_UPGRADE_CLAIM, flightDate: '2026-11-18', startTime: '19:00' },
        bearer('tok-captain')
      );
      expect(peakRes.status).toBe(400);

      // 3. Wrong package (pkg-captain-60 for offpeak_plus_30m) -> 400
      const wrongPkg = await postUpgradeClaim(
        POST,
        { ...VALID_UPGRADE_CLAIM, packageId: 'pkg-captain-60' },
        bearer('tok-captain')
      );
      expect(wrongPkg.status).toBe(400);

      // 4. Insufficient balance (< 900 points) -> 409
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-low', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-low', points: { balance: 899 } }] });
          }
          return jsonResponse({ loyaltyTransactions: [] });
        })
      );
      const lowBal = await postUpgradeClaim(POST, VALID_UPGRADE_CLAIM, bearer('tok-captain'));
      expect(lowBal.status).toBe(409);

      // 5. Claim mint error rolls back -900 -> +900 and returns 503
      await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
      });
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.doMock('@/lib/wix/birthday-pricing-server', async (importOriginal) => ({
        ...(await importOriginal<typeof import('@/lib/wix/birthday-pricing-server')>()),
        issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValueOnce(new Error('mint exploded')),
      }));
      const rollbackAmounts: number[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-rb', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-rb', revision: 1, points: { balance: 1200 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url.endsWith('/adjust-points')) {
            const payload = JSON.parse(String(init?.body)) as { amount: number };
            rollbackAmounts.push(payload.amount);
            return jsonResponse({
              account: { id: 'acc-rb', revision: payload.amount < 0 ? 2 : 3, points: { balance: 1200 + payload.amount } },
            });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const { POST: postMintFail } = await import('@/app/api/wix/loyalty/claim/route');
      const rbRes = await postUpgradeClaim(postMintFail, VALID_UPGRADE_CLAIM, bearer('tok-captain'));
      expect(rbRes.status).toBe(503);
      expect(rollbackAmounts).toEqual([-900, 900]);
    });

    it('enforces selectedAddonIds for extra_jumpseat and offpeak_module (400 when missing, 200 when matching add-on is present)', async () => {
      const app = await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
      });
      const { POST } = await import('@/app/api/wix/loyalty/claim/route');

      const adjustAmounts: number[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-addon-upg', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-addon', contactId: 'contact-captain-1', revision: '2', points: { balance: 2000 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url.endsWith('/adjust-points')) {
            const payload = JSON.parse(String(init?.body)) as { amount: number };
            adjustAmounts.push(payload.amount);
            return jsonResponse({ account: { id: 'acc-addon', revision: 3, points: { balance: 2000 + payload.amount } } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      // extra_jumpseat without addon-extra-seat -> 400 (no point hold attempted)
      const jsMissing = await postUpgradeClaim(
        POST,
        {
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-18',
          startTime: '19:00',
          upgradeId: 'extra_jumpseat',
          email: 'captain@pilots.test',
        },
        bearer('tok-captain')
      );
      expect(jsMissing.status).toBe(400);
      expect(jsMissing.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      const jsWrongAddon = await postUpgradeClaim(
        POST,
        {
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-18',
          startTime: '19:00',
          upgradeId: 'extra_jumpseat',
          selectedAddonIds: ['addon-cold-dark'],
          email: 'captain@pilots.test',
        },
        bearer('tok-captain')
      );
      expect(jsWrongAddon.status).toBe(400);

      // extra_jumpseat WITH addon-extra-seat (allowed even on peak Wed 19:00) -> 200 (-450 pts, ₪90 discount)
      const jsOk = await postUpgradeClaim(
        POST,
        {
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-18',
          startTime: '19:00',
          upgradeId: 'extra_jumpseat',
          selectedAddonIds: ['addon-extra-seat'],
          email: 'captain@pilots.test',
        },
        bearer('tok-captain')
      );
      expect(jsOk.status).toBe(200);
      expect(jsOk.body).toMatchObject({
        applied: true,
        fieldId: CLAIM_FIELD_ID,
        discountIls: 90,
        creditsChargedIls: 450,
        upgradeId: 'extra_jumpseat',
        remainingBalanceIls: 1550,
      });

      // offpeak_module without addon-cold-dark / addon-xwind-ifr -> 400
      const modMissing = await postUpgradeClaim(
        POST,
        {
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-15',
          startTime: '11:00',
          upgradeId: 'offpeak_module',
          selectedAddonIds: ['addon-extra-seat'],
          email: 'captain@pilots.test',
        },
        bearer('tok-captain')
      );
      expect(modMissing.status).toBe(400);

      // offpeak_module on peak slot even WITH addon-cold-dark -> 400
      const modPeak = await postUpgradeClaim(
        POST,
        {
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-18',
          startTime: '19:00',
          upgradeId: 'offpeak_module',
          selectedAddonIds: ['addon-cold-dark'],
          email: 'captain@pilots.test',
        },
        bearer('tok-captain')
      );
      expect(modPeak.status).toBe(400);

      // offpeak_module off-peak WITH addon-cold-dark -> 200 (-1,100 pts, ₪200 discount)
      const modOkCold = await postUpgradeClaim(
        POST,
        {
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-15',
          startTime: '11:00',
          upgradeId: 'offpeak_module',
          selectedAddonIds: ['addon-cold-dark'],
          email: 'captain@pilots.test',
        },
        bearer('tok-captain')
      );
      expect(modOkCold.status).toBe(200);
      expect(modOkCold.body).toMatchObject({
        applied: true,
        fieldId: CLAIM_FIELD_ID,
        discountIls: 200,
        creditsChargedIls: 1100,
        upgradeId: 'offpeak_module',
        remainingBalanceIls: 900,
      });

      // offpeak_module off-peak WITH addon-xwind-ifr -> 200 (-1,100 pts, ₪200 discount)
      await app.resetRateLimits();
      const modOkIfr = await postUpgradeClaim(
        POST,
        {
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-15',
          startTime: '11:00',
          upgradeId: 'offpeak_module',
          selectedAddonIds: ['addon-xwind-ifr'],
          email: 'captain@pilots.test',
        },
        bearer('tok-captain')
      );
      expect(modOkIfr.status).toBe(200);
      expect(modOkIfr.body).toMatchObject({
        applied: true,
        discountIls: 200,
        creditsChargedIls: 1100,
        upgradeId: 'offpeak_module',
      });
      expect(adjustAmounts).toEqual([-450, -1100, -1100]);
    });
  });

  describe('GET /api/wix/loyalty/health', () => {
    const HEALTH_CRON_SECRET = 'test-cron-secret-0000000000000000';
    const WRONG_CRON_SECRET = 'b'.repeat(32);
    const HEALTH_OAUTH_TOKEN = 'test-health-oauth-token-0000';

    it('fails closed with 503 when WIX_LOYALTY_CRON_SECRET is unset and returns 401 on missing/wrong Bearer', async () => {
      await loadApp({ env: { WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: '' } });
      const { GET: getNoSecret } = await import('@/app/api/wix/loyalty/health/route');
      const unconfigured = await readJson<{ error: string }>(
        await getNoSecret(apiRequest('/api/wix/loyalty/health', { headers: bearer(HEALTH_CRON_SECRET) }))
      );
      expect(unconfigured.status).toBe(503);
      expect(unconfigured.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      await loadApp({ env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: HEALTH_CRON_SECRET } });
      const { GET } = await import('@/app/api/wix/loyalty/health/route');

      for (const headers of [
        {},
        { authorization: 'Basic abc' },
        { authorization: 'Bearer    ' },
        bearer(WRONG_CRON_SECRET),
      ]) {
        const res = await readJson<{ error: string }>(await GET(apiRequest('/api/wix/loyalty/health', { headers })));
        expect(res.status).toBe(401);
        expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      }
    });

    it('returns 200 with ok: true when all 8 probes return 200, ok: false when any probe returns 403/500, zero secrets leaked, and 429 on throttle', async () => {
      const app = await loadApp({
        env: {
          ...PRICING_PROVIDER_ENV,
          ...MANAGED_WIX_ENV,
          WIX_LOYALTY_ENABLED: 'true',
          WIX_LOYALTY_CRON_SECRET: HEALTH_CRON_SECRET,
          SENDGRID_API_KEY: 'SG.test-key-for-unit-tests',
        },
      });
      const { GET } = await app.routes.wixLoyaltyHealth();

      // 1. All 8 read-only probes return 200 -> HTTP 200, ok: true
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: HEALTH_OAUTH_TOKEN, expires_in: 3600 });
          if (url === 'https://www.wixapis.com/loyalty-programs/v1/program') {
            return jsonResponse({
              loyaltyProgram: {
                status: 'ACTIVE',
                name: 'SimDream Crew Club',
                pointDefinition: { customName: 'Flight Credits' },
              },
            });
          }
          if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query') return jsonResponse({ loyaltyAccounts: [] });
          if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') return jsonResponse({ rewards: [] });
          if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') return jsonResponse({ contacts: [] });
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
          if (url.endsWith('/ecom/v1/orders/search')) return jsonResponse({ orders: [] });
          if (url === 'https://www.wixapis.com/pricing-plans/v2/orders?limit=1') return jsonResponse({ orders: [] });
          if (url === 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query') {
            return jsonResponse({ extendedBookings: [] });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const okRes = await readJson<Record<string, unknown>>(
        await GET(apiRequest('/api/wix/loyalty/health', { headers: bearer(HEALTH_CRON_SECRET) }))
      );
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(okRes.body).toMatchObject({
        ok: true,
        config: {
          loyaltyEnabled: true,
          cronSecretConfigured: true,
          sendgridConfigured: true,
          managedAppCredsPresent: true,
        },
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
      for (const secret of [
        HEALTH_CRON_SECRET,
        HEALTH_OAUTH_TOKEN,
        CLAIM_SECRET,
        'managed-client-secret',
        'SG.test-key-for-unit-tests',
      ]) {
        expect(okRaw).not.toContain(secret);
      }

      // 2. Any probe returns 403 or 500 -> HTTP 200 with ok: false
      resetManagedWixAppAuthForTests();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: HEALTH_OAUTH_TOKEN, expires_in: 3600 });
          if (url === 'https://www.wixapis.com/loyalty-programs/v1/program') {
            return jsonResponse({ loyaltyProgram: { status: 'ACTIVE' } });
          }
          if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query') return jsonResponse({ loyaltyAccounts: [] });
          if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') return jsonResponse({ rewards: [] });
          if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') return jsonResponse({ error: 'contacts-denied' }, 403);
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ error: 'no-permission' }, 403);
          if (url.endsWith('/ecom/v1/orders/search')) return jsonResponse({ error: 'upstream-500' }, 500);
          if (url === 'https://www.wixapis.com/pricing-plans/v2/orders?limit=1') return jsonResponse({ orders: [] });
          if (url === 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query') {
            return jsonResponse({ extendedBookings: [] });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const degradedRes = await readJson<{
        ok: boolean;
        probes: Record<string, { ok: boolean; status: number | null; detail?: string }>;
      }>(await GET(apiRequest('/api/wix/loyalty/health', { headers: bearer(HEALTH_CRON_SECRET) })));
      expect(degradedRes.status).toBe(200);
      expect(degradedRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(degradedRes.body.ok).toBe(false);
      expect(degradedRes.body.probes.contacts).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
      expect(degradedRes.body.probes.giftCards).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
      expect(degradedRes.body.probes.ecomOrders).toEqual({ ok: false, status: 500, detail: 'HTTP 500' });
      expect(JSON.stringify(degradedRes.body)).not.toContain('contacts-denied');
      expect(JSON.stringify(degradedRes.body)).not.toContain('no-permission');
      expect(JSON.stringify(degradedRes.body)).not.toContain('upstream-500');

      // 3. Unexpected throw from runWixLoyaltyHealthCheck -> 503
      await loadApp({ env: { WIX_LOYALTY_CRON_SECRET: HEALTH_CRON_SECRET } });
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.doMock('@/lib/wix/loyalty-health', () => ({
        runWixLoyaltyHealthCheck: vi.fn().mockRejectedValueOnce(new Error('health crash')),
      }));
      const { GET: getCrash } = await import('@/app/api/wix/loyalty/health/route');
      const crashed = await readJson<{ error: string }>(
        await getCrash(apiRequest('/api/wix/loyalty/health', { headers: bearer(HEALTH_CRON_SECRET) }))
      );
      expect(crashed.status).toBe(503);
      expect(crashed.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // 4. Rate limit (15 per IP -> 429)
      await app.resetRateLimits();
      const rlHeaders = { 'x-forwarded-for': '203.0.113.104' };
      for (let i = 0; i < 15; i += 1) {
        expect((await GET(apiRequest('/api/wix/loyalty/health', { headers: rlHeaders }))).status).toBe(401);
      }
      const limited = await readJson<{ error: string }>(
        await GET(apiRequest('/api/wix/loyalty/health', { headers: rlHeaders }))
      );
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(limited.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    });
  });

  describe('Ponytail audit regression tests (#3, #4, #5, #12, #13)', () => {
    const AUDIT_WEBHOOK_APP_ID = '66666666-7777-4888-9999-aaaaaaaaaaaa';

    it('Bug #4: order-paid ignores non-order_paid events and order-reversed ignores non-reversal events with 200', async () => {
      const pair = await generateKeyPair('RS256');
      const pem = await exportSPKI(pair.publicKey);
      await loadApp({
        env: {
          ...PRICING_PROVIDER_ENV,
          ...MANAGED_WIX_ENV,
          WIX_LOYALTY_ENABLED: 'true',
          WIX_LOYALTY_WEBHOOK_APP_ID: AUDIT_WEBHOOK_APP_ID,
          WIX_LOYALTY_WEBHOOK_PUBLIC_KEY: pem,
        },
      });
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      const signEvt = async (eventType: string) => {
        const nowSec = Math.floor(Date.now() / 1_000);
        return new SignJWT({
          data: {
            eventType,
            entity: {
              id: 'ord-wrong-evt-1',
              buyerInfo: { contactId: 'contact-wh-1' },
              lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }],
            },
          },
        })
          .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
          .setAudience(AUDIT_WEBHOOK_APP_ID)
          .setIssuer('wix.com')
          .setIssuedAt(nowSec - 5)
          .setExpirationTime(nowSec + 300)
          .sign(pair.privateKey);
      };

      const { POST: postPaid } = await import('@/app/api/wix/loyalty/webhooks/order-paid/route');
      const paidIgnored = await readJson<Record<string, unknown>>(
        await postPaid(apiRequest('/api/wix/loyalty/webhooks/order-paid', { method: 'POST', rawBody: await signEvt('ORDER_CANCELED') }))
      );
      expect(paidIgnored.status).toBe(200);
      expect(paidIgnored.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(paidIgnored.body).toEqual({ action: 'ignored-event-type', earnedIls: 0 });

      const { POST: postReversed } = await import('@/app/api/wix/loyalty/webhooks/order-reversed/route');
      const revIgnored = await readJson<Record<string, unknown>>(
        await postReversed(apiRequest('/api/wix/loyalty/webhooks/order-reversed', { method: 'POST', rawBody: await signEvt('ORDER_PAID') }))
      );
      expect(revIgnored.status).toBe(200);
      expect(revIgnored.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(revIgnored.body).toEqual({ action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('Bug #3, #5 & #13: duplicate convert-coupon returns 409, PRO/FoF upgrade claim returns 400, and claim throttles BEFORE auth', async () => {
      // 1. Duplicate convert-coupon idempotencyKey -> 409 { code: 'duplicate-request' } (cross-isolate recent ACTIVE coupon)
      await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
      });
      const retryId = 'retry-0001';
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-dup', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-1', revision: 2, tier: { name: 'Fleet Captain' }, points: { balance: 2500 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
            return jsonResponse({
              rewards: [{ id: 'rwd-int-dup', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' } } }],
            });
          }
          if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons') {
            return jsonResponse({
              loyaltyCoupons: [
                { id: 'lc-dup', status: 'ACTIVE', rewardId: 'rwd-int-dup', createdDate: new Date(Date.now() - 5_000).toISOString(), couponReference: { code: 'WIX-DUP' } },
              ],
            });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const { POST: postConvert } = await import('@/app/api/loyalty/convert-coupon/route');
      const dupRes = await readJson<{ code?: string }>(
        await postConvert(
          apiRequest('/api/loyalty/convert-coupon', {
            method: 'POST',
            body: { amountIls: 200, idempotencyKey: retryId },
            headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
          })
        )
      );
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.code).toBe('duplicate-request');

      // 2. Bug #5: upgradeId on pkg-pro-60 or pkg-fear-of-flying-90 rejected with 400
      await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
      });
      const { POST: postClaim } = await import('@/app/api/wix/loyalty/claim/route');
      for (const packageId of ['pkg-pro-60', 'pkg-fear-of-flying-90']) {
        const res = await readJson(
          await postClaim(
            apiRequest('/api/wix/loyalty/claim', {
              method: 'POST',
              body: {
                packageId,
                flightDate: '2026-11-15',
                startTime: '11:00',
                upgradeId: 'extra_jumpseat',
                selectedAddonIds: ['addon-extra-seat'],
                email: 'captain@pilots.test',
              },
              headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
            })
          )
        );
        expect(res.status, packageId).toBe(400);
      }

      // 3. Bug #13: claim throttle runs BEFORE requireAuthenticatedUser (11th unauthenticated request hits 429 without calling auth)
      await loadApp({ env: { ...PRICING_PROVIDER_ENV, WIX_LOYALTY_ENABLED: 'true' } });
      const authMock = vi.fn().mockResolvedValue(null);
      mockRequestAuth(authMock);
      const { POST: postClaimThrottle } = await import('@/app/api/wix/loyalty/claim/route');
      const floodHeaders = { origin: TEST_ORIGIN, 'x-forwarded-for': '203.0.113.222' };
      for (let i = 0; i < 10; i += 1) {
        expect(
          (await postClaimThrottle(apiRequest('/api/wix/loyalty/claim', { method: 'POST', body: {}, headers: floodHeaders }))).status
        ).toBe(401);
      }
      expect(authMock).toHaveBeenCalledTimes(10);
      const throttled = await postClaimThrottle(
        apiRequest('/api/wix/loyalty/claim', { method: 'POST', body: {}, headers: floodHeaders })
      );
      expect(throttled.status).toBe(429);
      expect(authMock).toHaveBeenCalledTimes(10);
    });

    it('Bug #12: GET /api/loyalty/account?include=referral returns combined account + referral in a single snapshot lookup', async () => {
      const app = await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
      });
      let accountQueries = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-comb', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            accountQueries += 1;
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-comb', contactId: 'contact-captain-1', points: { balance: 180, earned: 180 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions: [
                { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-comb-1]', createdDate: '2026-10-10T10:00:00Z' },
              ],
            });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
          if (url.endsWith('/ecom/v1/orders/search')) return jsonResponse({ orders: [] });
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const { GET } = await app.routes.loyaltyAccount();
      const res = await readJson<Record<string, unknown>>(
        await GET(apiRequest('/api/loyalty/account?include=referral', { headers: bearer('tok-captain') }))
      );
      expect(res.status).toBe(200);
      expect(accountQueries).toBe(1);
      expect(res.body).toMatchObject({
        enabled: true,
        accountId: 'acc-comb',
        balanceIls: 180,
        referral: {
          unlocked: true,
          annualRewardedCount: 0,
          pendingCount: 0,
        },
      });
      expect(String((res.body.referral as Record<string, unknown>).referralCode)).toMatch(/^CREW-REF-/);
    });
  });

  describe('Option B Friend Gift Card, vouchers account include & native Wix Referral claim', () => {
    const postGiftCard = async (
      POST: (req: Request) => Promise<Response>,
      body: unknown,
      headers: Record<string, string> = {}
    ) =>
      readJson<Record<string, unknown>>(
        await POST(
          apiRequest('/api/loyalty/convert-gift-card', {
            method: 'POST',
            body,
            headers: { origin: TEST_ORIGIN, ...headers },
          })
        )
      );

    it('POST /api/loyalty/convert-gift-card enforces CSRF (403), auth (401/403/503), rate limit (429), flag (503), and validation (415/400/409)', async () => {
      await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
      const { POST } = await import('@/app/api/loyalty/convert-gift-card/route');

      const csrf = await readJson<{ error: string }>(
        await POST(
          apiRequest('/api/loyalty/convert-gift-card', {
            method: 'POST',
            body: { amountIls: 200 },
            headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
          })
        )
      );
      expect(csrf.status).toBe(403);
      expect(csrf.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      expect((await postGiftCard(POST, { amountIls: 200 })).status).toBe(401);
      expect((await postGiftCard(POST, { amountIls: 200 }, bearer('tok-unverified'))).status).toBe(403);

      // Auth outage variants -> 503
      await loadApp({ env: { WIX_LOYALTY_ENABLED: 'true' } });
      const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
      mockRequestAuth(
        vi
          .fn()
          .mockRejectedValueOnce(new WixMemberAuthUnavailableError('auth down'))
          .mockRejectedValueOnce(new Error('unexpected'))
          .mockRejectedValueOnce('raw-err')
      );
      const authSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { POST: postAuthErr } = await import('@/app/api/loyalty/convert-gift-card/route');
      expect((await postGiftCard(postAuthErr, { amountIls: 200 }, bearer('tok-captain'))).status).toBe(503);
      expect((await postGiftCard(postAuthErr, { amountIls: 200 }, bearer('tok-captain'))).status).toBe(503);
      expect((await postGiftCard(postAuthErr, { amountIls: 200 }, bearer('tok-captain'))).status).toBe(503);
      expect(authSpy).toHaveBeenCalledTimes(2);

      // Flag off -> 503
      await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'false' } });
      const { POST: postFlagOff } = await import('@/app/api/loyalty/convert-gift-card/route');
      expect((await postGiftCard(postFlagOff, { amountIls: 200 }, bearer('tok-captain'))).status).toBe(503);

      // Validation: 415 non-JSON, 400 malformed JSON, 400 invalid body, 409 missing contactId, 429 throttle
      const app = await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
      const { POST: postLive } = await import('@/app/api/loyalty/convert-gift-card/route');

      const nonJson = await postLive(
        apiRequest('/api/loyalty/convert-gift-card', {
          method: 'POST',
          rawBody: '{}',
          headers: { origin: TEST_ORIGIN, 'content-type': 'text/plain', ...bearer('tok-captain') },
        })
      );
      expect(nonJson.status).toBe(415);
      expect(nonJson.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      const badJson = await postLive(
        apiRequest('/api/loyalty/convert-gift-card', {
          method: 'POST',
          rawBody: '{bad',
          headers: { origin: TEST_ORIGIN, 'content-type': 'application/json', ...bearer('tok-captain') },
        })
      );
      expect(badJson.status).toBe(400);

      for (const invalidBody of [
        { amountIls: 200 },
        { amountIls: 100, idempotencyKey: 'gc-invalid-100' },
        { amountIls: 800, idempotencyKey: 'gc-invalid-800' },
        { amountIls: 200, friendEmail: 'not-an-email', idempotencyKey: 'gc-invalid-mail' },
        { amountIls: 200, idempotencyKey: 'short' },
        { amountIls: 200, personalMessage: 'x'.repeat(301), idempotencyKey: 'gc-invalid-msg' },
      ]) {
        expect((await postGiftCard(postLive, invalidBody, bearer('tok-captain'))).status).toBe(400);
      }

      const noContact = await postGiftCard(postLive, { amountIls: 200, idempotencyKey: 'gc-nocontact-01' }, bearer('tok-nocontact'));
      expect(noContact.status).toBe(409);
      expect(noContact.body.code).toBe('insufficient-balance');

      await app.resetRateLimits();
      const rlHeaders = { ...bearer('tok-nocontact'), 'x-forwarded-for': '203.0.113.190' };
      for (let i = 0; i < 10; i += 1) {
        expect((await postGiftCard(postLive, { amountIls: 200, idempotencyKey: `gc-throttle-${i}` }, rlHeaders)).status).toBe(409);
      }
      const throttled = await postGiftCard(postLive, { amountIls: 200, idempotencyKey: 'gc-throttle-10' }, rlHeaders);
      expect(throttled.status).toBe(429);
      expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
    });

    it('POST /api/loyalty/convert-gift-card handles 200 unlimited conversions, 409 duplicate/insufficient-balance, and 503 upstream failure', async () => {
      const app = await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
      });
      const { POST } = await import('@/app/api/loyalty/convert-gift-card/route');

      // 1. Happy path -> 200 with giftCardId, code, pointsSpent (2,200), emailSent, nextEligibleAt
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-gc-int', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-gc', contactId: 'contact-captain-1', revision: 2, points: { balance: 2500 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url.endsWith('/adjust-points')) {
            return jsonResponse({ account: { id: 'acc-gc', revision: 3, points: { balance: 300 } } });
          }
          if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
            return jsonResponse({ giftCard: { id: 'gc-int-1', code: 'WIX-GC-2026' } });
          }
          if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-int-1/send-email') {
            return jsonResponse({ ok: true });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const ok = await postGiftCard(
        POST,
        {
          amountIls: 200,
          friendName: 'Noa',
          friendEmail: 'noa@friend.test',
          personalMessage: 'Happy birthday!',
          idempotencyKey: 'retry-gc-int-01',
        },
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

      // Blank optional strings preprocess to undefined and deliver the real code to the member's own verified email
      const okBlankOpt = await postGiftCard(
        POST,
        { amountIls: 200, friendName: '  ', friendEmail: '', personalMessage: ' ', idempotencyKey: 'retry-gc-blank-01' },
        bearer('tok-captain')
      );
      expect(okBlankOpt.status).toBe(200);
      expect(okBlankOpt.body.emailSent).toBe(true);

      // 2. Back-to-back conversion succeeds even within 30 days (unlimited Friend Gift Cards!)
      const tenDaysAgoIso = new Date(Date.now() - 10 * 86_400_000).toISOString();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-gc', revision: 4, points: { balance: 2500 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions: [
                { id: 't-cd', transactionType: 'ADJUST', amount: -2200, description: 'Friend Gift Card ₪200 [gc-conv:aa11bb22cc33]', createdDate: tenDaysAgoIso },
              ],
            });
          }
          if (url.endsWith('/adjust-points')) {
            return jsonResponse({ account: { id: 'acc-gc', revision: 5, points: { balance: 300 } } });
          }
          if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
            return jsonResponse({ giftCard: { id: 'gc-int-2', code: 'WIX-GC-2027' } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const secondCardRes = await postGiftCard(POST, { amountIls: 200, idempotencyKey: 'retry-gc-second-01' }, bearer('tok-captain'));
      expect(secondCardRes.status).toBe(200);
      expect(secondCardRes.body).toMatchObject({
        giftCardId: 'gc-int-2',
        code: 'WIX-GC-2027',
        nextEligibleAt: null,
      });

      // 3. 409 duplicate-request
      const dupReqId = 'retry-gc-dup-99';
      const dupDigest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dupReqId));
      const dupTag = `[gc-conv:${Array.from(new Uint8Array(dupDigest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('')}]`;
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-gc', points: { balance: 2500 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions: [
                { id: 't-dup', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${dupTag}`, createdDate: '2026-01-01T00:00:00Z' },
              ],
            });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const dupRes = await postGiftCard(POST, { amountIls: 200, idempotencyKey: dupReqId }, bearer('tok-captain'));
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.code).toBe('duplicate-request');

      // 4. 409 insufficient-balance (< 2,200 pts)
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-gc', points: { balance: 2199 } }] });
          }
          return jsonResponse({ loyaltyTransactions: [] });
        })
      );
      const lowBalRes = await postGiftCard(POST, { amountIls: 200, idempotencyKey: 'retry-gc-lowbal-01' }, bearer('tok-captain'));
      expect(lowBalRes.status).toBe(409);
      expect(lowBalRes.body.code).toBe('insufficient-balance');

      // 4b. Audit #9: WixLoyaltyUpstreamError(409) maps to HTTP 409 with private, no-store (not 503!)
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-gc-409', points: { balance: 2500 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url.endsWith('/loyalty-accounts/v1/accounts/acc-gc-409') && init?.method === 'GET') {
            return jsonResponse({ account: { id: 'acc-gc-409', revision: 7 } });
          }
          if (url.endsWith('/adjust-points')) {
            return jsonResponse({ error: 'revision conflict' }, 409);
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const conflictRes = await postGiftCard(POST, { amountIls: 200, idempotencyKey: 'retry-gc-conflict-01' }, bearer('tok-captain'));
      expect(conflictRes.status).toBe(409);
      expect(conflictRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Member without profile email/fullName: 400 when friendEmail omitted, 200 when friendEmail provided
      await loadApp({
        members: {
          'tok-noemail': { id: 'mem-noemail', contactId: 'contact-noemail', email: '', emailVerified: true },
        },
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
      });
      const { POST: postNoEmail } = await import('@/app/api/loyalty/convert-gift-card/route');
      expect((await postGiftCard(postNoEmail, { amountIls: 200, idempotencyKey: 'retry-gc-noemail-01' }, bearer('tok-noemail'))).status).toBe(400);
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-gc-ne', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-ne', revision: 1, points: { balance: 2500 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
          if (url.endsWith('/adjust-points')) return jsonResponse({ account: { id: 'acc-ne', revision: 2, points: { balance: 300 } } });
          if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
            return jsonResponse({ giftCard: { id: 'gc-ne-1', code: 'WIX-NE-1' } });
          }
          if (url.endsWith('/send-email')) return jsonResponse({ ok: true });
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      expect((await postGiftCard(postNoEmail, { amountIls: 200, friendEmail: 'friend@ne.test', idempotencyKey: 'retry-gc-noemail-02' }, bearer('tok-noemail'))).status).toBe(200);

      // 5. 503 upstream failure (Error and non-Error)
      await app.resetRateLimits();
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'down' }, 500)));
      expect((await postGiftCard(POST, { amountIls: 200, idempotencyKey: 'retry-gc-503-01' }, bearer('tok-captain'))).status).toBe(503);

      await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
      vi.doMock('@/lib/wix/loyalty-gift-card-convert', async (importOriginal) => ({
        ...(await importOriginal<typeof import('@/lib/wix/loyalty-gift-card-convert')>()),
        convertWixLoyaltyCreditsToGiftCard: vi.fn().mockRejectedValueOnce('raw-gc-err'),
      }));
      const { POST: postRawErr } = await import('@/app/api/loyalty/convert-gift-card/route');
      expect((await postGiftCard(postRawErr, { amountIls: 200, idempotencyKey: 'retry-gc-503-02' }, bearer('tok-captain'))).status).toBe(503);
      expect(errSpy).toHaveBeenCalledTimes(2);
    });

    it('GET /api/loyalty/account?include=referral,vouchers returns vouchers, giftCards, nextGiftCardEligibleAt, and native referralCode', async () => {
      const app = await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET },
      });
      const fiveDaysAgoIso = new Date(Date.now() - 5 * 86_400_000).toISOString();

      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-acc-v', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-v', contactId: 'contact-captain-1', points: { balance: 300, earned: 500 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions: [
                { id: 't-earn', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:ord-v-1]', createdDate: '2026-10-10T10:00:00Z' },
                { id: 't-gc', transactionType: 'ADJUST', amount: -200, description: 'Friend Gift Card ₪200 [gc-conv:123456abcdef]', createdDate: fiveDaysAgoIso },
              ],
            });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
          if (url.endsWith('/ecom/v1/orders/search')) return jsonResponse({ orders: [] });
          if (url === 'https://www.wixapis.com/referral-customers/v1/referring-customers') {
            return jsonResponse({
              referringCustomer: { id: 'rc-int-1', contactId: 'contact-captain-1', referralCode: 'zu9EAVVQPYDi' },
            });
          }
          if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons') {
            return jsonResponse({
              loyaltyCoupons: [
                {
                  id: 'lc-1',
                  status: 'ACTIVE',
                  rewardName: 'Flight Voucher ₪200',
                  createdDate: '2026-10-25T10:00:00Z',
                  couponReference: {
                    code: 'WIX-VCH-1',
                    specification: { moneyOffAmount: 200, scope: { namespace: 'bookings' } },
                  },
                },
              ],
            });
          }
          if (url.startsWith('https://www.wixapis.com/gift-cards/v1/gift-cards?email=')) {
            return jsonResponse({
              giftCards: [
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
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const { GET } = await app.routes.loyaltyAccount();
      const res = await readJson<Record<string, unknown>>(
        await GET(apiRequest('/api/loyalty/account?include=referral,vouchers', { headers: bearer('tok-captain') }))
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(res.body).toMatchObject({
        enabled: true,
        accountId: 'acc-v',
        referral: {
          unlocked: true,
          referralCode: 'zu9EAVVQPYDi',
        },
        vouchers: [
          {
            id: 'lc-1',
            code: 'WIX-VCH-1',
            amountIls: 200,
            scope: 'flight',
            status: 'ACTIVE',
          },
        ],
        giftCards: [
          {
            id: 'gc-acc-1',
            codeSuffix: '4455',
            initialValueIls: 200,
            balanceIls: 200,
            recipientEmail: 'friend@test.io',
            recipientName: 'Dana',
            disabled: false,
          },
        ],
        nextGiftCardEligibleAt: null,
      });

      // Graceful degradation when coupon/gift-card/referral list endpoints fail (200 with empty arrays)
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-acc-deg', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-v', contactId: 'contact-captain-1', points: { balance: 300, earned: 500 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
          return jsonResponse({ error: 'sub-service down' }, 500);
        })
      );
      const degraded = await readJson<Record<string, unknown>>(
        await GET(apiRequest('/api/loyalty/account?include=referral,vouchers', { headers: bearer('tok-captain') }))
      );
      expect(degraded.status).toBe(200);
      expect(degraded.body.vouchers).toEqual([]);
      expect(degraded.body.giftCards).toEqual([]);
      expect(degraded.body.nextGiftCardEligibleAt).toBeNull();
    });

    it('POST /api/loyalty/referral/claim accepts a native 12-char Wix Referral code resolved via lookupWixReferringCustomerByCode', async () => {
      // Notice WIX_LOYALTY_REFERRAL_SECRET is intentionally unset — native 12-char codes do not require legacy HMAC secret
      await loadApp({
        env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_REFERRAL_SECRET: '', WIX_BIRTHDAY_CLAIM_SECRET: '' },
      });
      const { POST } = await import('@/app/api/loyalty/referral/claim/route');

      let referredFriendRegistered = false;
      let createdFriendContact = false;
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-native-ref', expires_in: 3600 });
          if (url === 'https://www.wixapis.com/referral-customers/v1/referring-customers/code/zu9EAVVQPYDi') {
            return jsonResponse({
              referringCustomer: { id: 'rc-native-1', contactId: 'contact-native-ref', referralCode: 'zu9EAVVQPYDi' },
            });
          }
          if (url.endsWith('/contacts/v4/contacts/contact-native-ref')) {
            return jsonResponse({
              contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } },
            });
          }
          if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
          if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonResponse({ giftCards: [] });
          if (url.endsWith('/stores/v2/coupons/query')) return jsonResponse({ coupons: [] });
          if (url.endsWith('/stores/v2/coupons')) return jsonResponse({ id: 'cpn-wm-native' });
          if (url === 'https://www.wixapis.com/contacts/v4/labels') {
            return jsonResponse({ label: { key: 'custom.wingman-referred', displayName: 'Wingman Referred' } });
          }
          if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') {
            return jsonResponse({ contacts: [] });
          }
          if (url === 'https://www.wixapis.com/contacts/v4/contacts') {
            const body = JSON.parse(String(init?.body)) as { info?: { name?: { first?: string }; emails?: { items?: Array<{ email?: string }> } } };
            expect(body.info?.name?.first).toBe('Noa');
            expect(body.info?.emails?.items?.[0]?.email).toBe('native.friend@pilots.test');
            createdFriendContact = true;
            return jsonResponse({ contact: { id: 'contact-new-friend-1' } });
          }
          if (url === 'https://www.wixapis.com/referral_friends/v1/referred-friends') {
            const body = JSON.parse(String(init?.body)) as { referralCode?: string };
            expect(body.referralCode).toBe('zu9EAVVQPYDi');
            expect((init?.headers as Record<string, string>)?.Authorization).toBe('Bearer mem-friend-tok');
            referredFriendRegistered = true;
            return jsonResponse({ referredFriend: { id: 'rf-1' } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const ok = await readJson<Record<string, unknown>>(
        await POST(
          apiRequest('/api/loyalty/referral/claim', {
            method: 'POST',
            body: {
              referralCode: 'zu9EAVVQPYDi',
              friendName: 'Noa Levi',
              friendEmail: 'native.friend@pilots.test',
              friendPhone: '052-777-8899',
            },
            headers: { origin: TEST_ORIGIN, ...bearer('mem-friend-tok') },
          })
        )
      );
      expect(ok.status).toBe(200);
      expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(String(ok.body.code)).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
      expect(ok.body.discountIls).toBe(50);
      expect(ok.body.minOrderIls).toBe(690);
      expect(referredFriendRegistered).toBe(true);
      expect(createdFriendContact).toBe(true);
    });
  });

  describe('Round 14 Ponytail audit (#2, #9, #16) & POST /api/loyalty/guest-benefits', () => {
    it('Audit #2 & #16: rejects foreign email on /api/wix/loyalty/claim (400), binds only authenticated.email, and uses "Flight Points" in errors', async () => {
      await loadApp({
        members: LOYALTY_MEMBERS,
        env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
      });
      const { POST: postClaim } = await import('@/app/api/wix/loyalty/claim/route');
      const { POST: postConvert } = await import('@/app/api/loyalty/convert-coupon/route');

      // Audit #16: unverified member messages say "Flight Points", never "Flight Credits"
      const unverifiedClaim = await readJson<{ error: string }>(
        await postClaim(
          apiRequest('/api/wix/loyalty/claim', {
            method: 'POST',
            body: {},
            headers: { origin: TEST_ORIGIN, ...bearer('tok-unverified') },
          })
        )
      );
      expect(unverifiedClaim.status).toBe(403);
      expect(unverifiedClaim.body.error).toContain('Flight Points');
      expect(unverifiedClaim.body.error).not.toContain('Flight Credits');

      const unverifiedConvert = await readJson<{ error: string }>(
        await postConvert(
          apiRequest('/api/loyalty/convert-coupon', {
            method: 'POST',
            body: {},
            headers: { origin: TEST_ORIGIN, ...bearer('tok-unverified') },
          })
        )
      );
      expect(unverifiedConvert.status).toBe(403);
      expect(unverifiedConvert.body.error).toContain('Flight Points');
      expect(unverifiedConvert.body.error).not.toContain('Flight Credits');

      // Audit #2: foreign email in body is rejected with HTTP 400 before touching Wix!
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      const foreignRes = await readJson<{ error: string }>(
        await postClaim(
          apiRequest('/api/wix/loyalty/claim', {
            method: 'POST',
            body: {
              packageId: 'pkg-captain-60',
              flightDate: '2026-11-15',
              startTime: '11:00',
              redeemIls: 200,
              email: 'victim-stranger@other.test',
              phone: '050-9999999',
            },
            headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
          })
        )
      );
      expect(foreignRes.status).toBe(400);
      expect(foreignRes.body.error).toBe('Sign in with the same email address used for this booking to redeem Flight Points.');
      expect(fetchMock).not.toHaveBeenCalled();

      // Audit #2: valid claim binds ONLY authenticated.email (body phone is NOT bound to identityKeys)
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-bind', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-bind', contactId: 'contact-captain-1', revision: '2', points: { balance: 4000 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
          if (url.endsWith('/adjust-points')) {
            return jsonResponse({ account: { id: 'acc-bind', revision: 3, points: { balance: 2000 } } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const okClaim = await readJson<{ token?: string }>(
        await postClaim(
          apiRequest('/api/wix/loyalty/claim', {
            method: 'POST',
            body: {
              packageId: 'pkg-captain-60',
              flightDate: '2026-11-15',
              startTime: '11:00',
              redeemIls: 200,
              email: '  CAPTAIN@PILOTS.TEST ',
              phone: '050-9999999',
            },
            headers: { origin: TEST_ORIGIN, ...bearer('tok-captain') },
          })
        )
      );
      expect(okClaim.status).toBe(200);
      const verified = await verifyPromotionClaim(String(okClaim.body.token), CLAIM_SECRET, new Date('2026-11-01T08:00:00+02:00'));
      // Only 1 identity key (authenticated email) — unverified phone was NOT added!
      expect(verified?.identityKeys).toHaveLength(1);
    });

    it('Audit #9: convert-coupon and convert-gift-card throttle BEFORE calling requireAuthenticatedUser', async () => {
      for (const [routePath, ip, importRoute] of [
        ['/api/loyalty/convert-coupon', '203.0.113.231', () => import('@/app/api/loyalty/convert-coupon/route')] as const,
        ['/api/loyalty/convert-gift-card', '203.0.113.232', () => import('@/app/api/loyalty/convert-gift-card/route')] as const,
      ]) {
        await loadApp({ env: { WIX_LOYALTY_ENABLED: 'true' } });
        const authMock = vi.fn().mockResolvedValue(null);
        mockRequestAuth(authMock);
        const { POST } = await importRoute();
        const headers = { origin: TEST_ORIGIN, 'x-forwarded-for': ip };
        for (let i = 0; i < 10; i += 1) {
          expect((await POST(apiRequest(routePath, { method: 'POST', body: {}, headers }))).status).toBe(401);
        }
        expect(authMock).toHaveBeenCalledTimes(10);
        const throttled = await POST(apiRequest(routePath, { method: 'POST', body: {}, headers }));
        expect(throttled.status).toBe(429);
        expect(authMock).toHaveBeenCalledTimes(10);
      }
    });

    it('POST /api/loyalty/guest-benefits enforces CSRF (403), throttle (429 after 12), flag-off (200 empty), validation (400/415), and returns zero-PII benefitKinds', async () => {
      // Flag off -> 200 empty
      await loadApp({ env: { WIX_LOYALTY_ENABLED: 'false' } });
      const { POST: postOff } = await import('@/app/api/loyalty/guest-benefits/route');
      const offRes = await readJson<Record<string, unknown>>(
        await postOff(
          apiRequest('/api/loyalty/guest-benefits', {
            method: 'POST',
            body: { email: 'pilot@example.com' },
            headers: { origin: TEST_ORIGIN },
          })
        )
      );
      expect(offRes.status).toBe(200);
      expect(offRes.body).toEqual({ hasBenefits: false, benefitKinds: [] });
      expect(offRes.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Flag on
      const app = await loadApp({ env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' } });
      const { POST } = await import('@/app/api/loyalty/guest-benefits/route');

      // Cross-origin -> 403
      const csrf = await readJson(
        await POST(
          apiRequest('/api/loyalty/guest-benefits', {
            method: 'POST',
            body: { email: 'pilot@example.com' },
            headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
          })
        )
      );
      expect(csrf.status).toBe(403);
      expect(csrf.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);

      // Non-JSON -> 415
      const nonJson = await POST(
        apiRequest('/api/loyalty/guest-benefits', {
          method: 'POST',
          rawBody: '{}',
          headers: { origin: TEST_ORIGIN, 'content-type': 'text/plain' },
        })
      );
      expect(nonJson.status).toBe(415);

      // Validation errors -> 400
      for (const badBody of [{}, { email: '', phone: '' }, { email: 'bad-email' }, { phone: '123' }]) {
        expect(
          (
            await POST(
              apiRequest('/api/loyalty/guest-benefits', {
                method: 'POST',
                body: badBody,
                headers: { origin: TEST_ORIGIN },
              })
            )
          ).status
        ).toBe(400);
      }

      // Happy path -> 200 { hasBenefits: true, benefitKinds: ['points', 'vouchers'] } in <= 3 bounded Wix API calls (zero Pricing Plans / Bookings calls!)
      const guestBenefitUrls: string[] = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          guestBenefitUrls.push(url);
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-gb-int', expires_in: 3600 });
          if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') {
            return jsonResponse({ contacts: [{ id: 'c-gb-int' }, { id: 'c-gb-extra' }] });
          }
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-gb-int', contactId: 'c-gb-int', points: { balance: 850 } }] });
          }
          if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
            return jsonResponse({
              loyaltyCoupons: [{ id: 'lc-gb-1', status: 'ACTIVE', couponReference: { code: 'PRIVATE-CODE' } }],
            });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      const ok = await readJson<Record<string, unknown>>(
        await POST(
          apiRequest('/api/loyalty/guest-benefits', {
            method: 'POST',
            body: { email: 'pilot@example.com' },
            headers: { origin: TEST_ORIGIN },
          })
        )
      );
      expect(ok.status).toBe(200);
      expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
      expect(ok.body).toEqual({ hasBenefits: true, benefitKinds: ['points', 'vouchers'] });
      expect(JSON.stringify(ok.body)).not.toContain('PRIVATE-CODE');
      expect(JSON.stringify(ok.body)).not.toContain('850');
      expect(guestBenefitUrls.filter((u) => !u.endsWith('/oauth2/token'))).toHaveLength(3);
      expect(guestBenefitUrls.some((u) => u.includes('pricing-plans') || u.includes('extended-bookings'))).toBe(false);

      // Rate limit: 12 per IP -> 13th returns 429
      await app.resetRateLimits();
      const rlHeaders = { origin: TEST_ORIGIN, 'x-forwarded-for': '203.0.113.240' };
      for (let i = 0; i < 12; i += 1) {
        expect(
          (await POST(apiRequest('/api/loyalty/guest-benefits', { method: 'POST', body: {}, headers: rlHeaders }))).status
        ).toBe(400);
      }
      const limited = await readJson<{ error: string }>(
        await POST(apiRequest('/api/loyalty/guest-benefits', { method: 'POST', body: {}, headers: rlHeaders }))
      );
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(limited.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    });
  });
});
