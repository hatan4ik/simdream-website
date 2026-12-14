import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { verifyWixVoucherOrCouponCode, WixVoucherVerifyUnavailableError } from '@/lib/wix/voucher-verify-server';
import { createWixMockRouter, jsonResponse, stubManagedWixEnv } from './_support/wix-mock-harness';

const ORIGIN = 'https://simdream.co.il';
const NOW = new Date('2026-11-30T10:00:00Z');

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
  it('verifies an active Wix Gift Card without creating bookings/carts, masks bearer code, and deduplicates OAuth fetch', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      giftCardsSearch: [{ id: 'gc-1', code: '8AQMJWNT1V5RK98D', codeSuffix: 'K98D', status: 'ACTIVE', balance: { amount: '1000.00', currency: 'ILS' }, initialValue: { amount: '1000.00', currency: 'ILS' }, expirationDate: '2029-12-31T23:59:59.000Z' }],
      couponsQuery: { coupons: [], totalResults: 0 },
    });

    const res = await verifyWixVoucherOrCouponCode('8AQMJWNT1V5RK98D', NOW);
    expect(res).toEqual({ kind: 'wix-gift-card', code: '****K98D', currentBalanceIls: 1000, initialValueIls: 1000, expiryDate: '2029-12-31T23:59:59.000Z', isActive: true });
    expect(JSON.stringify(res)).not.toContain('8AQMJWNT1V5RK98D');
    expect(wix.calls.some((c) => c.url.includes('/bookings/') || c.url.includes('/ecom/v2/carts'))).toBe(false);
    expect(wix.callsFor('/oauth2/token')).toHaveLength(1);
  });

  it('ignores expired, disabled, zero-balance, or disabledDate Gift Cards', async () => {
    stubManagedWixEnv();
    createWixMockRouter({
      giftCardsSearch: [
        { codeSuffix: '0001', status: 'EXPIRED', balance: { amount: '500' } },
        { codeSuffix: '0002', status: 'DISABLED', balance: { amount: '500' } },
        { codeSuffix: '0003', status: 'ACTIVE', balance: { amount: '0' } },
        { codeSuffix: '0004', status: 'ACTIVE', balance: { amount: '500' }, expirationDate: '2026-01-01T00:00:00.000Z' },
        { codeSuffix: '9999', disabledDate: '2026-11-01T12:00:00.000Z', balance: { amount: '500' } },
      ],
      couponsQuery: { coupons: [], totalResults: 0 },
    });
    await expect(verifyWixVoucherOrCouponCode('EXPIRED1234', NOW)).resolves.toBeNull();
    await expect(verifyWixVoucherOrCouponCode('DISABLED9999', NOW)).resolves.toBeNull();
  });

  it('verifies active percentage/fixed coupons case-insensitively, skips inactive/exhausted/future, and handles nullable/string timestamps', async () => {
    stubManagedWixEnv();
    const nowDec = new Date('2026-12-01T12:00:00Z');
    const expiredMs = String(nowDec.getTime() - 60_000);
    const futureSeconds = String(Math.floor((nowDec.getTime() + 60_000) / 1000));

    createWixMockRouter({
      giftCardsSearch: [],
      couponsQuery: {
        coupons: [
          { id: 'c-100', specification: { code: '100-OFF', percentOffRate: 100, active: true, startTime: Date.parse('2026-01-01T00:00:00Z'), expirationTime: Date.parse('2028-01-01T00:00:00Z'), usageLimit: 50 }, numberOfUsages: 4, expired: false },
          { id: 'c-money', specification: { code: 'SAVE150', moneyOffAmount: 150, active: true }, expired: false },
          { id: 'c-used', specification: { code: 'USEDUP', percentOffRate: 20, active: true, usageLimit: 5 }, numberOfUsages: 5, expired: false },
          { id: 'c-future', specification: { code: 'NOTYET', percentOffRate: 15, active: true, startTime: Date.parse('2027-01-01T00:00:00Z') }, expired: false },
          { specification: { code: 'REUSED', percentOffRate: 10, active: false }, expired: true },
          { specification: { code: 'REUSED', percentOffRate: 25, active: true }, expired: false },
          { specification: { code: 'EXPIRED-STR', active: true, expirationTime: expiredMs, percentOffRate: 15 } },
          { specification: { code: 'FUTURE-SEC', active: true, startTime: futureSeconds, percentOffRate: 15 } },
          { code: 'SAVE15', active: true, expired: null, numberOfUsages: null, expirationTime: null, specification: { code: 'SAVE15', active: null, percentOffRate: 15, moneyOffAmount: null, startTime: null, expirationTime: null, usageLimit: null } },
        ],
        totalResults: 9,
      },
    });

    await expect(verifyWixVoucherOrCouponCode('100-off', NOW)).resolves.toEqual({ kind: 'wix-coupon', code: '100-OFF', percentageOff: 100, expiryDate: '2028-01-01T00:00:00.000Z', isActive: true });
    await expect(verifyWixVoucherOrCouponCode('SAVE150', NOW)).resolves.toEqual({ kind: 'wix-coupon', code: 'SAVE150', discountIls: 150, isActive: true });
    await expect(verifyWixVoucherOrCouponCode('USEDUP', NOW)).resolves.toBeNull();
    await expect(verifyWixVoucherOrCouponCode('NOTYET', NOW)).resolves.toBeNull();
    await expect(verifyWixVoucherOrCouponCode('REUSED', nowDec)).resolves.toMatchObject({ kind: 'wix-coupon', code: 'REUSED', percentageOff: 25, isActive: true });
    await expect(verifyWixVoucherOrCouponCode('EXPIRED-STR', nowDec)).resolves.toBeNull();
    await expect(verifyWixVoucherOrCouponCode('FUTURE-SEC', nowDec)).resolves.toBeNull();
    await expect(verifyWixVoucherOrCouponCode('SAVE15', nowDec)).resolves.toMatchObject({ kind: 'wix-coupon', code: 'SAVE15', percentageOff: 15 });
  });

  it('refreshes OAuth on 401, fails closed without creds, uses indexed $hasSome query, and falls back across Gift Card 5xx', async () => {
    for (const k of ['WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']) vi.stubEnv(k, '');
    await expect(verifyWixVoucherOrCouponCode('100-OFF')).rejects.toBeInstanceOf(WixVoucherVerifyUnavailableError);

    stubManagedWixEnv();
    let tokSeq = 0;
    let cpnAttempts = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `token-${++tokSeq}`, expires_in: 14400 }),
      giftCardsSearch: [],
      couponsQuery: () => (++cpnAttempts === 1 ? new Response('Unauthorized', { status: 401 }) : { coupons: [{ specification: { code: '15-OFF', percentOffRate: 15, active: true }, expired: false }], totalResults: 1 }),
    });
    await expect(verifyWixVoucherOrCouponCode('15-OFF')).resolves.toMatchObject({ kind: 'wix-coupon', code: '15-OFF', percentageOff: 15, isActive: true });
    expect(tokSeq).toBe(2);

    // Indexed JSON filter + case variant deduplication
    const wixIdx = createWixMockRouter({
      giftCardsSearch: [],
      couponsQuery: { coupons: [{ specification: { code: 'OTHER-COUPON', percentOffRate: 5, active: true }, expired: false }, { specification: { code: 'SAVE30', percentOffRate: 30, active: true }, expired: false }], totalResults: 2 },
    });
    await expect(verifyWixVoucherOrCouponCode('Save30')).resolves.toMatchObject({ kind: 'wix-coupon', code: 'SAVE30', percentageOff: 30, isActive: true });
    await expect(verifyWixVoucherOrCouponCode('SAVE30')).resolves.toMatchObject({ code: 'SAVE30' });
    const bodies = wixIdx.bodiesFor<{ query: { filter: string; paging: { limit: number } } }>('/stores/v2/coupons/query');
    expect(bodies[0]).toEqual({ query: { filter: JSON.stringify({ 'specification.code': { $hasSome: ['Save30', 'SAVE30', 'save30'] } }), paging: { limit: 10 } } });
    expect(bodies[1]?.query.filter).toBe(JSON.stringify({ 'specification.code': { $hasSome: ['SAVE30', 'save30'] } }));

    // Gift Cards 503 falls back to matching coupon, rethrows 503 when neither matches
    createWixMockRouter({
      giftCardsSearch: new Response('Upstream error', { status: 503 }),
      couponsQuery: { coupons: [{ specification: { code: 'FALLBACK-20', percentOffRate: 20, active: true }, expired: false }], totalResults: 1 },
    });
    await expect(verifyWixVoucherOrCouponCode('FALLBACK-20')).resolves.toMatchObject({ kind: 'wix-coupon', code: 'FALLBACK-20', percentageOff: 20, isActive: true });
    await expect(verifyWixVoucherOrCouponCode('NO-MATCH-CODE')).rejects.toMatchObject({ name: 'WixVoucherVerifyUnavailableError', status: 503 });
  });
});

describe('POST /api/wix/vouchers/verify route & client wrapper', () => {
  const makeReq = (body: unknown, headers: Record<string, string> = {}) =>
    new Request(`${ORIGIN}/api/wix/vouchers/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN, 'x-forwarded-for': '203.0.113.9', ...headers },
      body: JSON.stringify(body),
    });

  it('enforces same-origin, validation, per-IP rate limiting, and never caches responses', async () => {
    stubManagedWixEnv();
    createWixMockRouter({
      giftCardsSearch: [],
      couponsQuery: { coupons: [{ specification: { code: '15-OFF', percentOffRate: 15, active: true }, expired: false }], totalResults: 1 },
    });
    const { POST } = await import('@/app/api/wix/vouchers/verify/route');

    expect((await POST(makeReq({ code: '15-OFF' }, { origin: 'https://evil.example' }))).status).toBe(403);
    expect((await POST(makeReq({ code: 'X' }))).status).toBe(400);

    const found = await POST(makeReq({ code: '15-OFF' }));
    expect(found.status).toBe(200);
    expect(found.headers.get('cache-control')).toBe('private, no-store');
    expect(await found.json()).toMatchObject({ kind: 'wix-coupon', code: '15-OFF', percentageOff: 15, isActive: true });

    const missing = await POST(makeReq({ code: 'NO-SUCH-CODE' }));
    expect(missing.status).toBe(404);
    expect(missing.headers.get('cache-control')).toBe('private, no-store');

    for (let i = 0; i < 18; i += 1) expect((await POST(makeReq({ code: '15-OFF' }))).status).toBe(200);
    expect((await POST(makeReq({ code: '15-OFF' }))).status).toBe(429);

    const otherVisitor = await POST(makeReq({ code: '15-OFF' }, { 'x-forwarded-for': '203.0.113.42' }));
    expect(otherVisitor.status).toBe(200);
    expect(await otherVisitor.json()).toMatchObject({ kind: 'wix-coupon', code: '15-OFF', isActive: true });
  });

  it('answers 503 when credentials are missing or upstream/unexpected errors occur, and client calls only /api/wix/vouchers/verify', async () => {
    for (const k of ['WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']) vi.stubEnv(k, '');
    const { POST } = await import('@/app/api/wix/vouchers/verify/route');
    const req = () => makeReq({ code: '15-OFF' }, { 'x-forwarded-for': '203.0.113.10' });

    const unconfigured = await POST(req());
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.headers.get('cache-control')).toBe('private, no-store');

    stubManagedWixEnv();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('network down')));
    expect((await POST(req())).status).toBe(503);

    for (const [thrown, loggedName] of [[new TypeError('malformed'), 'TypeError'], ['non-error', 'unknown']] as const) {
      resetManagedWixAppAuthForTests();
      createWixMockRouter({
        fallback: async () => ({ ok: true, status: 200, json: async () => { throw thrown; } }) as unknown as Response,
      });
      expect((await POST(req())).status).toBe(503);
      expect(errorSpy).toHaveBeenCalledWith('Wix voucher verification failed', loggedName);
    }

    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'test-client-id');
    const clientFetch = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe('/api/wix/vouchers/verify');
      return jsonResponse({ kind: 'wix-coupon', code: '100-OFF', percentageOff: 100, isActive: true });
    });
    vi.stubGlobal('fetch', clientFetch);
    const { verifyVoucherOrWixCode: verifyCode } = await import('@/lib/wix/verify-voucher-or-code');
    await expect(verifyCode('100-off')).resolves.toEqual({ kind: 'wix-coupon', code: '100-OFF', percentageOff: 100, isActive: true });
    expect(clientFetch).toHaveBeenCalledTimes(1);
  });
});
