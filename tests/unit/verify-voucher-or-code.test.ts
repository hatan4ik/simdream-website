import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { verifyWixVoucherOrCouponCode, WixVoucherVerifyUnavailableError } from '@/lib/wix/voucher-verify-server';

const OAUTH_TOKEN_URL = 'https://www.wixapis.com/oauth2/token';
const GIFT_CARDS_SEARCH_URL = 'https://www.wixapis.com/gift-cards/v1/gift-cards/search';
const COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const ORIGIN = 'https://simdream.co.il';

function stubManagedAppEnv() {
  vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
  vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
  vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');
}

beforeEach(() => {
  resetManagedWixAppAuthForTests();
  resetInMemoryRateLimitsForTests();
});

afterEach(() => {
  vi.useRealTimers();
  resetManagedWixAppAuthForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('verifyWixVoucherOrCouponCode (read-only server verifier)', () => {
  it('verifies an active Wix Gift Card without creating any booking or cart and masks the bearer code', async () => {
    stubManagedAppEnv();
    const calledUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls.push(url);
      if (url === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-token-1', expires_in: 14400 });
      if (url === GIFT_CARDS_SEARCH_URL) {
        return Response.json({
          giftCards: [
            {
              id: 'gc-1',
              code: '8AQMJWNT1V5RK98D',
              codeSuffix: 'K98D',
              status: 'ACTIVE',
              balance: { amount: '1000.00', currency: 'ILS' },
              initialValue: { amount: '1000.00', currency: 'ILS' },
              expirationDate: '2029-12-31T23:59:59.000Z',
            },
          ],
        });
      }
      if (url === COUPONS_QUERY_URL) return Response.json({ coupons: [], totalResults: 0 });
      return new Response('Not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await verifyWixVoucherOrCouponCode('8AQMJWNT1V5RK98D', new Date('2026-11-30T10:00:00Z'));

    expect(res).toEqual({
      kind: 'wix-gift-card',
      code: '****K98D',
      currentBalanceIls: 1000,
      initialValueIls: 1000,
      expiryDate: '2029-12-31T23:59:59.000Z',
      isActive: true,
    });
    expect(JSON.stringify(res)).not.toContain('8AQMJWNT1V5RK98D');
    expect(calledUrls.some((url) => url.includes('/bookings/'))).toBe(false);
    expect(calledUrls.some((url) => url.includes('/ecom/v2/carts'))).toBe(false);
    // Cold-start parallel lookups deduplicate into a single OAuth token fetch.
    expect(calledUrls.filter((url) => url === OAUTH_TOKEN_URL)).toHaveLength(1);
  });

  it('ignores expired, disabled, or zero-balance Wix Gift Cards', async () => {
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-token-1', expires_in: 14400 });
        if (url === GIFT_CARDS_SEARCH_URL) {
          return Response.json({
            giftCards: [
              { codeSuffix: '0001', status: 'EXPIRED', balance: { amount: '500' } },
              { codeSuffix: '0002', status: 'DISABLED', balance: { amount: '500' } },
              { codeSuffix: '0003', status: 'ACTIVE', balance: { amount: '0' } },
              { codeSuffix: '0004', status: 'ACTIVE', balance: { amount: '500' }, expirationDate: '2026-01-01T00:00:00.000Z' },
            ],
          });
        }
        return Response.json({ coupons: [], totalResults: 0 });
      })
    );

    await expect(verifyWixVoucherOrCouponCode('EXPIRED1234', new Date('2026-11-30T10:00:00Z'))).resolves.toBeNull();
  });

  it('verifies an active percentage or fixed-amount Wix Coupon case-insensitively and skips inactive/exhausted coupons', async () => {
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-token-1', expires_in: 14400 });
        if (url === GIFT_CARDS_SEARCH_URL) return Response.json({ giftCards: [] });
        if (url === COUPONS_QUERY_URL) {
          return Response.json({
            coupons: [
              {
                id: 'c-100',
                specification: {
                  code: '100-OFF',
                  percentOffRate: 100,
                  active: true,
                  startTime: Date.parse('2026-01-01T00:00:00Z'),
                  expirationTime: Date.parse('2028-01-01T00:00:00Z'),
                  usageLimit: 50,
                },
                numberOfUsages: 4,
                expired: false,
              },
              {
                id: 'c-money',
                specification: {
                  code: 'SAVE150',
                  moneyOffAmount: 150,
                  active: true,
                },
                expired: false,
              },
              {
                id: 'c-used',
                specification: {
                  code: 'USEDUP',
                  percentOffRate: 20,
                  active: true,
                  usageLimit: 5,
                },
                numberOfUsages: 5,
                expired: false,
              },
              {
                id: 'c-future',
                specification: {
                  code: 'NOTYET',
                  percentOffRate: 15,
                  active: true,
                  startTime: Date.parse('2027-01-01T00:00:00Z'),
                },
                expired: false,
              },
            ],
            totalResults: 4,
          });
        }
        return new Response('Not found', { status: 404 });
      })
    );

    const now = new Date('2026-11-30T10:00:00Z');
    await expect(verifyWixVoucherOrCouponCode('100-off', now)).resolves.toEqual({
      kind: 'wix-coupon',
      code: '100-OFF',
      percentageOff: 100,
      expiryDate: '2028-01-01T00:00:00.000Z',
      isActive: true,
    });
    await expect(verifyWixVoucherOrCouponCode('SAVE150', now)).resolves.toEqual({
      kind: 'wix-coupon',
      code: 'SAVE150',
      discountIls: 150,
      isActive: true,
    });
    await expect(verifyWixVoucherOrCouponCode('USEDUP', now)).resolves.toBeNull();
    await expect(verifyWixVoucherOrCouponCode('NOTYET', now)).resolves.toBeNull();
  });

  it('refreshes the managed-app OAuth token once on 401 and fails closed when credentials are missing', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');

    await expect(verifyWixVoucherOrCouponCode('100-OFF')).rejects.toBeInstanceOf(WixVoucherVerifyUnavailableError);

    stubManagedAppEnv();
    let tokenCount = 0;
    let couponAttempts = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === OAUTH_TOKEN_URL) {
          tokenCount += 1;
          return Response.json({ access_token: `token-${tokenCount}`, expires_in: 14400 });
        }
        if (url === GIFT_CARDS_SEARCH_URL) return Response.json({ giftCards: [] });
        if (url === COUPONS_QUERY_URL) {
          couponAttempts += 1;
          if (couponAttempts === 1) return new Response('Unauthorized', { status: 401 });
          return Response.json({
            coupons: [{ specification: { code: '15-OFF', percentOffRate: 15, active: true }, expired: false }],
            totalResults: 1,
          });
        }
        return new Response('Not found', { status: 404 });
      })
    );

    await expect(verifyWixVoucherOrCouponCode('15-OFF')).resolves.toMatchObject({
      kind: 'wix-coupon',
      code: '15-OFF',
      percentageOff: 15,
      isActive: true,
    });
    expect(tokenCount).toBe(2);
  });

  it('paginates across multi-page Wix coupon catalogs using offset', async () => {
    stubManagedAppEnv();
    const offsets: number[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-token-pages', expires_in: 14400 });
        if (url === GIFT_CARDS_SEARCH_URL) return Response.json({ giftCards: [] });
        if (url === COUPONS_QUERY_URL) {
          const parsed = JSON.parse(String(init?.body ?? '{}')) as { query?: { paging?: { offset?: number } } };
          const offset = parsed.query?.paging?.offset ?? 0;
          offsets.push(offset);
          if (offset === 0) {
            const page1 = Array.from({ length: 100 }, (_, i) => ({
              specification: { code: `OTHER-${i}`, percentOffRate: 5, active: true },
              expired: false,
            }));
            return Response.json({ coupons: page1, totalResults: 102 });
          }
          return Response.json({
            coupons: [
              { specification: { code: 'PAGE2-COUPON', percentOffRate: 30, active: true }, expired: false },
              { specification: { code: 'PAGE2-EXTRA', moneyOffAmount: 50, active: true }, expired: false },
            ],
            totalResults: 102,
          });
        }
        return new Response('Not found', { status: 404 });
      })
    );

    await expect(verifyWixVoucherOrCouponCode('page2-coupon')).resolves.toMatchObject({
      kind: 'wix-coupon',
      code: 'PAGE2-COUPON',
      percentageOff: 30,
      isActive: true,
    });
    expect(offsets).toEqual([0, 100]);
  });

  it('caches coupon catalog for 60s, refreshes on expiry, and invalidates on authEpoch bump', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01T10:00:00.000Z') });
    stubManagedAppEnv();
    let couponFetches = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-token-cache', expires_in: 14400 });
        if (url === GIFT_CARDS_SEARCH_URL) return Response.json({ giftCards: [] });
        if (url === COUPONS_QUERY_URL) {
          couponFetches += 1;
          return Response.json({
            coupons: [{ specification: { code: 'CACHED-10', percentOffRate: 10, active: true }, expired: false }],
            totalResults: 1,
          });
        }
        return new Response('Not found', { status: 404 });
      })
    );

    // 1. Cold fetch
    await expect(verifyWixVoucherOrCouponCode('CACHED-10', new Date())).resolves.toMatchObject({ code: 'CACHED-10' });
    expect(couponFetches).toBe(1);

    // 2. Within 60s TTL -> cache hit (no second coupons fetch)
    vi.setSystemTime(new Date('2026-12-01T10:00:30.000Z'));
    await expect(verifyWixVoucherOrCouponCode('CACHED-10', new Date())).resolves.toMatchObject({ code: 'CACHED-10' });
    expect(couponFetches).toBe(1);

    // 3. Past 60s TTL -> cache expired and refetched
    vi.setSystemTime(new Date('2026-12-01T10:01:05.000Z'));
    await expect(verifyWixVoucherOrCouponCode('CACHED-10', new Date())).resolves.toMatchObject({ code: 'CACHED-10' });
    expect(couponFetches).toBe(2);

    // 4. Auth epoch bump invalidates cache immediately even within TTL
    vi.setSystemTime(new Date('2026-12-01T10:01:15.000Z'));
    resetManagedWixAppAuthForTests();
    await expect(verifyWixVoucherOrCouponCode('CACHED-10', new Date())).resolves.toMatchObject({ code: 'CACHED-10' });
    expect(couponFetches).toBe(3);
  });

  it('falls back to a matching coupon when Gift Cards search returns 5xx, and rethrows when neither matches', async () => {
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-token-5xx', expires_in: 14400 });
        if (url === GIFT_CARDS_SEARCH_URL) return new Response('Upstream error', { status: 503 });
        if (url === COUPONS_QUERY_URL) {
          return Response.json({
            coupons: [{ specification: { code: 'FALLBACK-20', percentOffRate: 20, active: true }, expired: false }],
            totalResults: 1,
          });
        }
        return new Response('Not found', { status: 404 });
      })
    );

    await expect(verifyWixVoucherOrCouponCode('FALLBACK-20')).resolves.toMatchObject({
      kind: 'wix-coupon',
      code: 'FALLBACK-20',
      percentageOff: 20,
      isActive: true,
    });
    await expect(verifyWixVoucherOrCouponCode('NO-MATCH-CODE')).rejects.toMatchObject({
      name: 'WixVoucherVerifyUnavailableError',
      status: 503,
    });
  });
});

describe('POST /api/wix/vouchers/verify route & client wrapper', () => {
  it('enforces same-origin, validation, rate limiting, and never caches responses', async () => {
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-token', expires_in: 14400 });
        if (url === GIFT_CARDS_SEARCH_URL) return Response.json({ giftCards: [] });
        if (url === COUPONS_QUERY_URL) {
          return Response.json({
            coupons: [{ specification: { code: '15-OFF', percentOffRate: 15, active: true }, expired: false }],
            totalResults: 1,
          });
        }
        return new Response('Not found', { status: 404 });
      })
    );

    const { POST } = await import('@/app/api/wix/vouchers/verify/route');
    const makeReq = (body: unknown, headers: Record<string, string> = {}) =>
      new Request(`${ORIGIN}/api/wix/vouchers/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: ORIGIN, 'x-forwarded-for': '203.0.113.9', ...headers },
        body: JSON.stringify(body),
      });

    const crossOrigin = await POST(makeReq({ code: '15-OFF' }, { origin: 'https://evil.example' }));
    expect(crossOrigin.status).toBe(403);

    const invalid = await POST(makeReq({ code: 'X' }));
    expect(invalid.status).toBe(400);

    const found = await POST(makeReq({ code: '15-OFF' }));
    expect(found.status).toBe(200);
    expect(found.headers.get('cache-control')).toBe('private, no-store');
    expect(await found.json()).toMatchObject({ kind: 'wix-coupon', code: '15-OFF', percentageOff: 15, isActive: true });

    const missing = await POST(makeReq({ code: 'NO-SUCH-CODE' }));
    expect(missing.status).toBe(404);
    expect(missing.headers.get('cache-control')).toBe('private, no-store');

    for (let i = 0; i < 18; i += 1) {
      expect((await POST(makeReq({ code: '15-OFF' }))).status).toBe(200);
    }
    const throttled = await POST(makeReq({ code: '15-OFF' }));
    expect(throttled.status).toBe(429);

    // Exhausting a promo code from IP A must not lock out IP B on the same public code.
    const otherVisitor = await POST(makeReq({ code: '15-OFF' }, { 'x-forwarded-for': '203.0.113.42' }));
    expect(otherVisitor.status).toBe(200);
    expect(await otherVisitor.json()).toMatchObject({ kind: 'wix-coupon', code: '15-OFF', isActive: true });
  });

  it('answers 503 when Wix managed credentials are unavailable or an unexpected error occurs', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');

    const { POST } = await import('@/app/api/wix/vouchers/verify/route');
    const makeReq = () =>
      new Request(`${ORIGIN}/api/wix/vouchers/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: ORIGIN, 'x-forwarded-for': '203.0.113.10' },
        body: JSON.stringify({ code: '15-OFF' }),
      });

    const unconfigured = await POST(makeReq());
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.headers.get('cache-control')).toBe('private, no-store');

    stubManagedAppEnv();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('network down')));
    const unexpectedError = await POST(makeReq());
    expect(unexpectedError.status).toBe(503);
    expect(errorSpy).toHaveBeenCalled();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input) === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-token', expires_in: 14400 });
        return { ok: true, status: 200, json: async () => { throw 'non-error'; } } as unknown as Response;
      })
    );
    const nonErrorThrow = await POST(makeReq());
    expect(nonErrorThrow.status).toBe(503);
    expect(errorSpy).toHaveBeenCalledWith('Wix voucher verification failed', 'unknown');
  });

  it('calls only /api/wix/vouchers/verify from verifyVoucherOrWixCode (never /api/slots or Wix Bookings)', async () => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'test-client-id');
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe('/api/wix/vouchers/verify');
      return Response.json({ kind: 'wix-coupon', code: '100-OFF', percentageOff: 100, isActive: true });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { verifyVoucherOrWixCode: verifyCode } = await import('@/lib/wix/verify-voucher-or-code');

    await expect(verifyCode('100-off')).resolves.toEqual({
      kind: 'wix-coupon',
      code: '100-OFF',
      percentageOff: 100,
      isActive: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('skips inactive duplicate coupon codes, honors numeric-string timestamps, and accepts nullable spec fields', async () => {
    stubManagedAppEnv();
    const now = new Date('2026-12-01T12:00:00Z');
    const expiredMs = String(now.getTime() - 60_000);
    const futureSeconds = String(Math.floor((now.getTime() + 60_000) / 1000));

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === OAUTH_TOKEN_URL) return Response.json({ access_token: 'app-tok', expires_in: 3600 });
        if (url === GIFT_CARDS_SEARCH_URL) return Response.json({ giftCards: [] });
        return Response.json({
          coupons: [
            { specification: { code: 'REUSED', percentOffRate: 10, active: false }, expired: true },
            { specification: { code: 'REUSED', percentOffRate: 25, active: true }, expired: false },
            { specification: { code: 'EXPIRED-STR', active: true, expirationTime: expiredMs, percentOffRate: 15 } },
            { specification: { code: 'FUTURE-SEC', active: true, startTime: futureSeconds, percentOffRate: 15 } },
            {
              code: 'SAVE15',
              active: true,
              expired: null,
              numberOfUsages: null,
              expirationTime: null,
              specification: {
                code: 'SAVE15',
                active: null,
                percentOffRate: 15,
                moneyOffAmount: null,
                startTime: null,
                expirationTime: null,
                usageLimit: null,
              },
            },
          ],
          totalResults: 5,
        });
      })
    );

    await expect(verifyWixVoucherOrCouponCode('REUSED', now)).resolves.toMatchObject({
      kind: 'wix-coupon',
      code: 'REUSED',
      percentageOff: 25,
      isActive: true,
    });
    await expect(verifyWixVoucherOrCouponCode('EXPIRED-STR', now)).resolves.toBeNull();
    await expect(verifyWixVoucherOrCouponCode('FUTURE-SEC', now)).resolves.toBeNull();
    await expect(verifyWixVoucherOrCouponCode('SAVE15', now)).resolves.toMatchObject({
      kind: 'wix-coupon',
      code: 'SAVE15',
      percentageOff: 15,
    });
  });
});
