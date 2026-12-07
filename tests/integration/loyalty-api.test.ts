import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import { verifyPromotionClaim } from '@/lib/wix/birthday-pricing-claim';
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

afterEach(() => {
  resetManagedWixAppAuthForTests();
  vi.doUnmock('@/lib/auth/request-auth');
  vi.doUnmock('@/lib/wix/loyalty');
  vi.doUnmock('@/lib/wix/loyalty-coupon-convert');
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
    vi.doMock('@/lib/auth/request-auth', () => ({
      requireAuthenticatedUser: vi
        .fn()
        .mockRejectedValueOnce(new WixMemberAuthUnavailableError('wix down'))
        .mockRejectedValueOnce(new Error('unexpected auth failure'))
        .mockRejectedValueOnce('non-error-throw'),
    }));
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
        if (url.endsWith('/accounts/query')) {
          return jsonResponse({
            accounts: [{ id: 'acc-1', contactId: 'contact-captain-1', points: { balance: 240, totalEarned: 360 } }],
          });
        }
        if (url.endsWith('/transactions/query')) {
          return jsonResponse({
            transactions: [
              { id: 't1', type: 'EARN', amount: 60, description: 'Flight 1', createdDate: '2026-10-20T10:00:00Z' },
              { id: 't2', type: 'EARN', amount: 120, description: 'Flight 2', createdDate: '2026-09-15T10:00:00Z' },
            ],
          });
        }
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

    expect((await postConvert(POST, { amountIls: 100 })).status).toBe(401);
    expect((await postConvert(POST, { amountIls: 100 }, bearer('tok-unverified'))).status).toBe(403);

    await loadApp({ env: { WIX_LOYALTY_ENABLED: 'true' } });
    const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    vi.doMock('@/lib/auth/request-auth', () => ({
      requireAuthenticatedUser: vi
        .fn()
        .mockRejectedValueOnce(new WixMemberAuthUnavailableError('auth down'))
        .mockRejectedValueOnce(new Error('boom'))
        .mockRejectedValueOnce('raw-auth-err'),
    }));
    const convertAuthErrSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { POST: POSTAuthErr } = await import('@/app/api/loyalty/convert-coupon/route');
    const authUnavail = await postConvert(POSTAuthErr, { amountIls: 100 }, bearer('tok-captain'));
    expect(authUnavail.status).toBe(503);
    expect(authUnavail.body.error).toBe('Member authentication is temporarily unavailable.');
    const authUnexpected = await postConvert(POSTAuthErr, { amountIls: 100 }, bearer('tok-captain'));
    expect(authUnexpected.status).toBe(503);
    expect(authUnexpected.body.error).toBe('Crew Club voucher conversion is temporarily unavailable.');
    expect((await postConvert(POSTAuthErr, { amountIls: 100 }, bearer('tok-captain'))).status).toBe(503);
    expect(convertAuthErrSpy).toHaveBeenCalledTimes(2);
  });

  it('returns 503 when flag is off, 400/415 on invalid payload or tier, and 409 on missing contactId', async () => {
    await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'false' } });
    const { POST: flagOffPost } = await import('@/app/api/loyalty/convert-coupon/route');
    expect((await postConvert(flagOffPost, { amountIls: 100 }, bearer('tok-captain'))).status).toBe(503);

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

    // Invalid tier (150) -> 400
    const badTier = await postConvert(POST, { amountIls: 150 }, bearer('tok-captain'));
    expect(badTier.status).toBe(400);

    // Verified member without contactId -> 409
    const noContact = await postConvert(POST, { amountIls: 100 }, bearer('tok-nocontact'));
    expect(noContact.status).toBe(409);

    // Rate-limit check (10 per IP)
    await app.resetRateLimits();
    const rlHeaders = { ...bearer('tok-nocontact'), 'x-forwarded-for': '203.0.113.55' };
    for (let i = 0; i < 10; i += 1) {
      expect((await postConvert(POST, { amountIls: 100 }, rlHeaders)).status).toBe(409);
    }
    const throttled = await postConvert(POST, { amountIls: 100 }, rlHeaders);
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('converts valid tier (200), returns 409 on insufficient balance, and 503 on upstream failure', async () => {
    await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST } = await import('@/app/api/loyalty/convert-coupon/route');

    // Happy path
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-c', expires_in: 3600 });
        if (url.endsWith('/accounts/query')) {
          return jsonResponse({ accounts: [{ id: 'acc-c', contactId: 'contact-captain-1', points: { balance: 350 } }] });
        }
        if (url.endsWith('/transactions/query')) return jsonResponse({ transactions: [] });
        if (url.endsWith('/adjust-points')) {
          return jsonResponse({ account: { id: 'acc-c', points: { balance: 150 } } });
        }
        if (url.endsWith('/stores/v2/coupons')) return jsonResponse({ id: 'cpn-200' });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const ok = await postConvert(POST, { amountIls: 200, idempotencyKey: 'convert-req-001' }, bearer('tok-captain'));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe(PRIVATE_NO_STORE);
    expect(ok.body).toMatchObject({
      amountIls: 200,
      minOrderIls: 450,
      remainingBalanceIls: 150,
    });
    expect(String(ok.body.code)).toMatch(/^CREW-[A-Z2-9]{8}$/);

    // Insufficient balance -> 409
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/accounts/query')) {
          return jsonResponse({ accounts: [{ id: 'acc-c', points: { balance: 50 } }] });
        }
        if (url.endsWith('/transactions/query')) return jsonResponse({ transactions: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect((await postConvert(POST, { amountIls: 100 }, bearer('tok-captain'))).status).toBe(409);

    // Upstream failure -> 503 (Error and non-Error)
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500)));
    expect((await postConvert(POST, { amountIls: 100 }, bearer('tok-captain'))).status).toBe(503);

    await loadApp({ members: LOYALTY_MEMBERS, env: { WIX_LOYALTY_ENABLED: 'true' } });
    vi.doMock('@/lib/wix/loyalty-coupon-convert', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/wix/loyalty-coupon-convert')>()),
      convertWixLoyaltyCreditsToCoupon: vi.fn().mockRejectedValueOnce('raw-convert-err'),
    }));
    const { POST: postConvertRawErr } = await import('@/app/api/loyalty/convert-coupon/route');
    expect((await postConvert(postConvertRawErr, { amountIls: 100 }, bearer('tok-captain'))).status).toBe(503);
  });
});

describe('POST /api/wix/loyalty/claim', () => {
  const VALID_OFFPEAK_CLAIM = {
    packageId: 'pkg-captain-60',
    flightDate: '2026-11-15', // Sun
    startTime: '11:00',
    redeemIls: 200,
    email: 'pilot@example.com',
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
    vi.doMock('@/lib/auth/request-auth', () => ({
      requireAuthenticatedUser: vi
        .fn()
        .mockRejectedValueOnce(new WixMemberAuthUnavailableError('auth down'))
        .mockRejectedValueOnce(new Error('unexpected'))
        .mockRejectedValueOnce('raw-claim-auth-err'),
    }));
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
    for (let i = 0; i < 10; i += 1) {
      expect((await postClaim(postRl, VALID_OFFPEAK_CLAIM, rlHeaders)).status).toBe(409);
    }
    const limited = await postClaim(postRl, VALID_OFFPEAK_CLAIM, rlHeaders);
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
    expect((await postClaim(POST, VALID_OFFPEAK_CLAIM, bearer('tok-nocontact'))).status).toBe(409);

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
        if (url.endsWith('/accounts/query')) {
          return jsonResponse({ accounts: [{ id: 'acc-low', points: { balance: 20 } }] });
        }
        return jsonResponse({ transactions: [] });
      })
    );
    expect((await postClaim(POST, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(409);

    // Exceeds 30% peak cap (Wed 19:00 on ₪690 = max ₪207; requesting ₪250 with ₪500 balance -> 409)
    // Exceeds 50% off-peak cap (Sun 11:00 on ₪690 = max ₪345; requesting ₪350 with ₪500 balance -> 409)
    const app = await loadApp({
      members: LOYALTY_MEMBERS,
      env: { ...PRICING_PROVIDER_ENV, ...MANAGED_WIX_ENV, WIX_LOYALTY_ENABLED: 'true' },
    });
    const { POST: postCap } = await import('@/app/api/wix/loyalty/claim/route');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cap', expires_in: 3600 });
        if (url.endsWith('/accounts/query')) {
          return jsonResponse({ accounts: [{ id: 'acc-cap', points: { balance: 500 } }] });
        }
        return jsonResponse({ transactions: [] });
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

    // Happy path: atomic hold + signed HMAC claim + remainingBalanceIls
    const adjustBodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ok', expires_in: 3600 });
        if (url.endsWith('/accounts/query')) {
          return jsonResponse({
            accounts: [{ id: 'acc-ok', contactId: 'contact-captain-1', revision: '9', points: { balance: 400 } }],
          });
        }
        if (url.endsWith('/transactions/query')) return jsonResponse({ transactions: [] });
        if (url.endsWith('/adjust-points')) {
          adjustBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({ account: { id: 'acc-ok', points: { balance: 200 } } });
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
      remainingBalanceIls: 200,
    });
    expect(adjustBodies).toHaveLength(1);
    expect(adjustBodies[0]).toMatchObject({ amount: -200, revision: '9' });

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
        if (url.endsWith('/accounts/query')) {
          return jsonResponse({ accounts: [{ id: 'acc-ok', points: { balance: 400 } }] });
        }
        if (url.endsWith('/transactions/query')) return jsonResponse({ transactions: [] });
        if (url.endsWith('/adjust-points')) return jsonResponse({ error: 'hold fail' }, 500);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect((await postClaim(POST, VALID_OFFPEAK_CLAIM, bearer('tok-captain'))).status).toBe(503);

    // Token minting throws -> rolls back point hold with +redeemIls and returns 503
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
        if (url.endsWith('/accounts/query')) {
          return jsonResponse({ accounts: [{ id: 'acc-rb', points: { balance: 400 } }] });
        }
        if (url.endsWith('/transactions/query')) return jsonResponse({ transactions: [] });
        if (url.endsWith('/adjust-points')) {
          const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
          rollbackAdjusts.push(payload);
          if (payload.amount === 200 && rollbackShouldFail) {
            return jsonResponse({ error: 'rollback down' }, 500);
          }
          return jsonResponse({ account: { id: 'acc-rb', points: { balance: payload.amount === -200 ? 200 : 400 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const { POST: postMintFail } = await import('@/app/api/wix/loyalty/claim/route');
    const { phone: _omitPhone, ...noPhoneClaim } = VALID_OFFPEAK_CLAIM;
    const failedMint = await postClaim(postMintFail, noPhoneClaim, bearer('tok-captain'));
    expect(failedMint.status).toBe(503);
    expect(rollbackAdjusts).toHaveLength(2);
    expect(rollbackAdjusts[0]?.amount).toBe(-200);
    expect(rollbackAdjusts[1]?.amount).toBe(200);
    expect(String(rollbackAdjusts[1]?.idempotencyKey)).toMatch(/^loyalty-claim-rollback:member-captain-1:/);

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
      getWixLoyaltyAccountByContactId: vi
        .fn()
        .mockRejectedValueOnce('raw-read-err')
        .mockResolvedValue({ accountId: 'acc-raw', contactId: 'contact-captain-1', balanceIls: 300, totalEarnedIls: 300, lastActivityAt: null, transactions: [] }),
      adjustWixLoyaltyPoints: vi
        .fn()
        .mockRejectedValueOnce('raw-hold-err')
        .mockResolvedValueOnce({ newBalanceIls: 100 })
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
