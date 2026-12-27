import { exportSPKI, generateKeyPair } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as ecomValidationsPost } from '@/app/api/wix/ecom-validations/v1/get-violations/route';
import { POST as vouchersVerifyPost } from '@/app/api/wix/vouchers/verify/route';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import {
  BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
  evaluateBirthdayCouponViolations,
  evaluateBirthdayCouponViolationsWithBookings,
} from '@/lib/wix/birthday-coupon-validation';
import { verifiedWixEcomValidationRequest } from '@/lib/wix/birthday-pricing-provider-auth';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import {
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CERTIFICATE_PRODUCT_IDS,
  WIX_STORES_APP_ID,
  wixServiceIdFor,
} from '@/lib/wix/catalog';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { verifyVoucherOrWixCode } from '@/lib/wix/verify-voucher-or-code';
import { verifyWixVoucherOrCouponCode, WixVoucherVerifyUnavailableError } from '@/lib/wix/voucher-verify-server';
import {
  BIRTHDAY_TEST_SECRET as CLAIM_SECRET,
  LOYALTY_CLAIM_FIELD_ID as CLAIM_FIELD_ID,
  LOYALTY_DEFAULT_APP_ID as PROVIDER_APP_ID,
  makePricingProviderEnv,
  mkBirthdayClaim,
  mkLoyaltyClaim,
  signOrderWebhook,
} from './_support/loyalty-fixtures';
import { clearEnv, stubEnv } from './_support/env';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';
import { createWixMockRouter, jsonResponse, makeExtendedBooking, stubManagedWixEnv } from './_support/wix-mock-harness';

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

// ---------------------------------------------------------------------------
// Read-only Wix voucher & coupon verification
// ---------------------------------------------------------------------------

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
    clearEnv(['WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']);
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

    const wixIdx = createWixMockRouter({
      giftCardsSearch: [],
      couponsQuery: { coupons: [{ specification: { code: 'OTHER-COUPON', percentOffRate: 5, active: true }, expired: false }, { specification: { code: 'SAVE30', percentOffRate: 30, active: true }, expired: false }], totalResults: 2 },
    });
    await expect(verifyWixVoucherOrCouponCode('Save30')).resolves.toMatchObject({ kind: 'wix-coupon', code: 'SAVE30', percentageOff: 30, isActive: true });
    await expect(verifyWixVoucherOrCouponCode('SAVE30')).resolves.toMatchObject({ code: 'SAVE30' });
    const bodies = wixIdx.bodiesFor<{ query: { filter: string; paging: { limit: number } } }>('/stores/v2/coupons/query');
    expect(bodies[0]).toEqual({ query: { filter: JSON.stringify({ 'specification.code': { $hasSome: ['Save30', 'SAVE30', 'save30'] } }), paging: { limit: 10 } } });
    expect(bodies[1]?.query.filter).toBe(JSON.stringify({ 'specification.code': { $hasSome: ['SAVE30', 'save30'] } }));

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

    expect((await vouchersVerifyPost(makeReq({ code: '15-OFF' }, { origin: 'https://evil.example' }))).status).toBe(403);
    expect((await vouchersVerifyPost(makeReq({ code: 'X' }))).status).toBe(400);

    const found = await vouchersVerifyPost(makeReq({ code: '15-OFF' }));
    expect(found.status).toBe(200);
    expect(found.headers.get('cache-control')).toBe('private, no-store');
    expect(await found.json()).toMatchObject({ kind: 'wix-coupon', code: '15-OFF', percentageOff: 15, isActive: true });

    const missing = await vouchersVerifyPost(makeReq({ code: 'NO-SUCH-CODE' }));
    expect(missing.status).toBe(404);
    expect(missing.headers.get('cache-control')).toBe('private, no-store');

    for (let i = 0; i < 18; i += 1) expect((await vouchersVerifyPost(makeReq({ code: '15-OFF' }))).status).toBe(200);
    expect((await vouchersVerifyPost(makeReq({ code: '15-OFF' }))).status).toBe(429);

    const otherVisitor = await vouchersVerifyPost(makeReq({ code: '15-OFF' }, { 'x-forwarded-for': '203.0.113.42' }));
    expect(otherVisitor.status).toBe(200);
    expect(await otherVisitor.json()).toMatchObject({ kind: 'wix-coupon', code: '15-OFF', isActive: true });
  });

  it('answers 503 when credentials are missing or upstream/unexpected errors occur, and client calls only /api/wix/vouchers/verify', async () => {
    clearEnv(['WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']);
    const req = () => makeReq({ code: '15-OFF' }, { 'x-forwarded-for': '203.0.113.10' });

    const unconfigured = await vouchersVerifyPost(req());
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.headers.get('cache-control')).toBe('private, no-store');

    stubManagedWixEnv();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stubFetchSequence([new TypeError('network down')]);
    expect((await vouchersVerifyPost(req())).status).toBe(503);

    for (const [thrown, loggedName] of [[new TypeError('malformed'), 'TypeError'], ['non-error', 'unknown']] as const) {
      resetManagedWixAppAuthForTests();
      createWixMockRouter({
        fallback: async () => ({ ok: true, status: 200, json: async () => { throw thrown; } }) as unknown as Response,
      });
      expect((await vouchersVerifyPost(req())).status).toBe(503);
      expect(errorSpy).toHaveBeenCalledWith('Wix voucher verification failed', loggedName);
    }

    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'test-client-id');
    const clientFetch = stubFetchRoutes([
      ['/api/wix/vouchers/verify', () => jsonResponse({ kind: 'wix-coupon', code: '100-OFF', percentageOff: 100, isActive: true })],
    ]).spy;
    await expect(verifyVoucherOrWixCode('100-off')).resolves.toEqual({ kind: 'wix-coupon', code: '100-OFF', percentageOff: 100, isActive: true });
    expect(clientFetch).toHaveBeenCalledTimes(1);

    // Blank/whitespace guard throws without calling fetch
    clientFetch.mockClear();
    await expect(verifyVoucherOrWixCode('   ', 'Custom blank fallback')).rejects.toThrow('Custom blank fallback');
    expect(clientFetch).not.toHaveBeenCalled();

    // Non-OK server error, invalid JSON, and OK response missing code all throw cleanly
    stubFetchSequence([
      jsonResponse({ error: 'Code expired.' }, 404),
      new Response('not-json', { status: 500 }),
      jsonResponse({ kind: 'wix-coupon' }, 200),
    ]);
    await expect(verifyVoucherOrWixCode('EXPIRED1')).rejects.toThrow('Code expired.');
    await expect(verifyVoucherOrWixCode('BROKEN1', 'Fallback err')).rejects.toThrow('Fallback err');
    await expect(verifyVoucherOrWixCode('NOCODE1', 'Missing code fallback')).rejects.toThrow('Missing code fallback');
  });
});

// ---------------------------------------------------------------------------
// Wix eCommerce Validations SPI: birthday + coupon stacking guard
// ---------------------------------------------------------------------------

const EXPECTED_VIOLATION = {
  violations: [{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } }, description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION }],
};

async function setupSignedEnv() {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const spkiPublicKey = await exportSPKI(publicKey);
  stubEnv(makePricingProviderEnv({ providerPublicKey: spkiPublicKey }));

  const nowSec = Math.floor(Date.now() / 1_000);
  const signRequest = (request: Record<string, unknown>, opts: { iss?: string; aud?: string; iat?: number; exp?: number } = {}) =>
    signOrderWebhook({ request }, privateKey, { aud: opts.aud ?? PROVIDER_APP_ID, iss: opts.iss, iat: opts.iat ?? nowSec - 10, exp: opts.exp ?? nowSec + 60, nowSec });
  return { spkiPublicKey, nowSec, signRequest };
}

const postValidation = (body: string) =>
  new Request('https://simdream.co.il/api/wix/ecom-validations/v1/get-violations', { method: 'POST', headers: { 'content-type': 'text/plain' }, body });

describe('Wix eCommerce Validations SPI: birthday + coupon stacking guard', () => {
  it('blocks birthday claim + promo coupon across Cart/Checkout shapes and allows gift card or non-stacked checkouts', async () => {
    const { signRequest } = await setupSignedEnv();

    const checkoutRes = await ecomValidationsPost(postValidation(await signRequest({
      sourceInfo: { source: 'CHECKOUT' },
      validationInfo: {
        lineItems: [{ id: 'li-booking-1', additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }] }],
        appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }],
      },
    })));
    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.headers.get('cache-control')).toBe('private, no-store');
    expect(await checkoutRes.json()).toEqual(EXPECTED_VIOLATION);

    const cartRes = await ecomValidationsPost(postValidation(await signRequest({
      sourceInfo: { source: 'CART' },
      validationInfo: {
        lineItems: [{ catalogReference: { options: { customFields: { [CLAIM_FIELD_ID]: 'signed-birthday-claim-token' } } } }],
        coupons: [{ id: 'cpn-1', code: 'PROMO10' }],
      },
    })));
    expect(cartRes.status).toBe(200);
    expect(await cartRes.json()).toEqual(EXPECTED_VIOLATION);

    expect(
      evaluateBirthdayCouponViolations(
        { validationInfo: { lineItems: [{ bookingAdditionalFields: [{ id: CLAIM_FIELD_ID, value: 'claim-tok' }] }], coupon: { code: '100-OFF' } } },
        { claimFieldId: CLAIM_FIELD_ID }
      ).violations
    ).toHaveLength(1);

    // Promo coupons are blocked on Flight Gift Certificates and Gift Cards (even with 0 bookings)
    expect(
      evaluateBirthdayCouponViolations(
        {
          validationInfo: {
            lineItems: [{ catalogReference: { appId: WIX_STORES_APP_ID, catalogItemId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-captain-60'] } }],
            appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }],
          },
        },
        { claimFieldId: CLAIM_FIELD_ID }
      ).violations
    ).toHaveLength(1);
    expect(
      evaluateBirthdayCouponViolations(
        {
          validationInfo: {
            lineItems: [{ catalogReference: { appId: WIX_GIFT_CARDS_APP_ID, catalogItemId: WIX_GIFT_CARD_PRODUCT_ID } }],
            coupon: { code: 'SAVE15' },
          },
        },
        { claimFieldId: CLAIM_FIELD_ID }
      ).violations
    ).toHaveLength(1);

    for (const payload of [
      { sourceInfo: { source: 'CHECKOUT' }, validationInfo: { lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }] }], appliedDiscounts: [{ discountType: 'GIFT_CARD', giftCard: { code: '****K98D' } }], paymentSummary: { giftCards: [{ giftCardId: 'gc-1', redeemAmount: { amount: '500' } }] } } },
      { sourceInfo: { source: 'CHECKOUT' }, validationInfo: { lineItems: [{ additionalFields: [{ id: 'other-field-id', value: 'notes' }] }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] } },
      { sourceInfo: { source: 'CART' }, validationInfo: { lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }] }], appliedDiscounts: [] } },
    ]) {
      const res = await ecomValidationsPost(postValidation(await signRequest(payload)));
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(await res.json()).toEqual({ violations: [] });
    }
  });

  it.each([
    ['unsigned JSON', async () => JSON.stringify({ validationInfo: { lineItems: [], appliedDiscounts: [] } }), 401],
    ['expired JWT', async (s: Awaited<ReturnType<typeof setupSignedEnv>>) => s.signRequest({ validationInfo: { lineItems: [], appliedDiscounts: [] } }, { iat: s.nowSec - 120, exp: s.nowSec - 60 }), 401],
    ['wrong aud', async (s: Awaited<ReturnType<typeof setupSignedEnv>>) => s.signRequest({ validationInfo: { lineItems: [], appliedDiscounts: [] } }, { aud: '00000000-0000-4000-8000-000000000000' }), 401],
    ['wrong iss', async (s: Awaited<ReturnType<typeof setupSignedEnv>>) => s.signRequest({ validationInfo: { lineItems: [], appliedDiscounts: [] } }, { iss: 'evil.example' }), 401],
    ['>64KiB payload', async () => 'x'.repeat(64 * 1024 + 1), 413],
  ] as const)('rejects %s with HTTP %i', async (_label, buildBody, expectedStatus) => {
    const env = await setupSignedEnv();
    expect((await ecomValidationsPost(postValidation(await buildBody(env)))).status).toBe(expectedStatus);
  });

  it('rejects forged JWT (401), disabled config (503), and unexpected evaluation throws (503)', async () => {
    const { spkiPublicKey, nowSec } = await setupSignedEnv();
    const payload = { validationInfo: { lineItems: [], appliedDiscounts: [] } };
    const { privateKey: forgedKey } = await generateKeyPair('RS256');
    const forged = await signOrderWebhook({ request: payload }, forgedKey, { aud: PROVIDER_APP_ID, iat: nowSec - 10, exp: nowSec + 60, nowSec });
    expect((await ecomValidationsPost(postValidation(forged))).status).toBe(401);

    await expect(
      verifiedWixEcomValidationRequest(forged, { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET, providerAppId: PROVIDER_APP_ID, providerPublicKey: spkiPublicKey })
    ).resolves.toBeNull();

    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    const disabled = await ecomValidationsPost(postValidation('eyJhbGciOiJSUzI1NiJ9.eyJ0ZXN0IjoxfQ.sig'));
    expect(disabled.status).toBe(503);
    expect(disabled.headers.get('cache-control')).toBe('private, no-store');

    // Unexpected runtime throws during evaluation fail closed with HTTP 503 + private, no-store and log only error.name / 'unknown'
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'true');
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { signRequest } = await setupSignedEnv();
    const validationMod = await import('@/lib/wix/birthday-coupon-validation');
    vi.spyOn(validationMod, 'evaluateBirthdayCouponViolationsWithBookings')
      .mockRejectedValueOnce(new TypeError('sensitive-secret-detail'))
      .mockRejectedValueOnce('raw-non-error');
    const crashed = await ecomValidationsPost(postValidation(await signRequest(payload)));
    expect(crashed.status).toBe(503);
    expect(crashed.headers.get('cache-control')).toBe('private, no-store');
    expect(await crashed.json()).toEqual({ error: 'Validation provider is temporarily unavailable.' });
    expect(errSpy).toHaveBeenCalledWith('Wix eCommerce validation evaluation failed', 'TypeError');
    const crashedRaw = await ecomValidationsPost(postValidation(await signRequest(payload)));
    expect(crashedRaw.status).toBe(503);
    expect(errSpy).toHaveBeenCalledWith('Wix eCommerce validation evaluation failed', 'unknown');
    expect(JSON.stringify(errSpy.mock.calls)).not.toContain('sensitive-secret-detail');
  });

  it.each([
    [
      'booking-level birthday claim + promo coupon',
      '99999999-aaaa-4bbb-8ccc-111111111111',
      { code: 'SAVE15' },
    ],
    [
      'booking-level loyalty claim + flight voucher',
      'aaaaaaaa-bbbb-4ccc-8ddd-111111111111',
      { code: '7278R54R4TVT', name: 'SimDream Flight Voucher' },
    ],
    [
      'booking-level loyalty claim + SDGC gift cert',
      'aaaaaaaa-bbbb-4ccc-8ddd-111111111111',
      { code: 'SDGC-60-9K4M7X2P' },
    ],
    [
      'booking-level birthday claim + SDGC gift cert',
      '99999999-aaaa-4bbb-8ccc-111111111111',
      { code: 'SDGC-60-9K4M7X2P' },
    ],
    [
      'promo-45 booking + promo coupon',
      'aaaaaaaa-bbbb-4ccc-8ddd-222222222222',
      { code: 'SAVE10' },
    ],
    [
      'promo-45 booking + SDGC gift cert',
      'aaaaaaaa-bbbb-4ccc-8ddd-222222222222',
      { code: 'SDGC-60-9K4M7X2P' },
    ],
  ] as const)('blocks stacking for %s', async (_label, bkId, coupon) => {
    stubManagedWixEnv();
    const bdayTok = await mkBirthdayClaim({ secret: CLAIM_SECRET, now: new Date('2026-11-15T12:00:00Z') });
    const loyTok = await mkLoyaltyClaim({ holdId: 'hold-test-300', packageId: 'pkg-grand-120', serviceId: wixServiceIdFor('pkg-grand-120')!, flightDate: '2026-12-14', discountIls: 300, identityKeys: ['e:member@example.com'], secret: CLAIM_SECRET, now: new Date('2026-12-11T16:00:00Z') });
    createWixMockRouter({
      extendedBookings: (c) => {
        if (c.rawBody?.includes('99999999-aaaa-4bbb-8ccc-111111111111')) return { extendedBookings: [makeExtendedBooking({ id: '99999999-aaaa-4bbb-8ccc-111111111111', claimFieldId: CLAIM_FIELD_ID, claimToken: bdayTok })] };
        if (c.rawBody?.includes('aaaaaaaa-bbbb-4ccc-8ddd-111111111111')) return { extendedBookings: [makeExtendedBooking({ id: 'aaaaaaaa-bbbb-4ccc-8ddd-111111111111', claimFieldId: CLAIM_FIELD_ID, claimToken: loyTok })] };
        return { extendedBookings: [makeExtendedBooking({ id: 'aaaaaaaa-bbbb-4ccc-8ddd-222222222222', serviceId: wixServiceIdFor('pkg-promo-45')! })] };
      },
    });
    const res = await evaluateBirthdayCouponViolationsWithBookings(
      { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: bkId } }], appliedDiscounts: [{ discountType: 'GLOBAL', coupon }] } },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(res.violations).toHaveLength(1);
    expect(res.violations[0]?.severity).toBe('ERROR');
  });

  it.each([
    [wixServiceIdFor('pkg-ultimate-90')!, [{ discountType: 'COUPON', coupon: { code: 'BRAVO15' } }], false],
    [wixServiceIdFor('pkg-captain-60')!, [{ discountType: 'COUPON', coupon: { code: 'BRAVO15' } }], true],
    ['unmapped-service-id', [{ discountType: 'COUPON', coupon: { code: 'BRAVO15' } }], true],
    [undefined, [{ discountType: 'COUPON', coupon: { code: 'BRAVO15' } }], true],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }], true],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'COUPON', coupon: { id: 'nameless-promo' } }], true],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'COUPON', coupon: { code: 'CREW-FLT123' } }], false],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'LOYALTY', loyalty: { id: 'loy-1' } }], false],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'COUPON', coupon: { code: 'SDGC-60-9K4M7X2P' } }], false],
    [wixServiceIdFor('pkg-corporate-crm')!, [{ discountType: 'COUPON', coupon: { code: 'CREW-FLT123' } }], true],
    [wixServiceIdFor('pkg-corporate-crm')!, [{ discountType: 'LOYALTY', loyalty: { id: 'loy-1' } }], true],
    [wixServiceIdFor('pkg-corporate-crm')!, [{ discountType: 'COUPON', coupon: { code: 'SDGC-60-9K4M7X2P' } }], false],
  ] as const)('enforces coupon scope for %s %j -> blocked=%s', async (svcId, appliedDiscounts, expectBlocked) => {
    stubManagedWixEnv();
    const bkId = 'cccccccc-0000-4000-8000-000000000001';
    createWixMockRouter({
      extendedBookings: () => ({ extendedBookings: [makeExtendedBooking({ id: bkId, serviceId: svcId })] }),
    });
    const res = await evaluateBirthdayCouponViolationsWithBookings(
      { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: bkId } }], appliedDiscounts: [...appliedDiscounts] } },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(res.violations.length > 0).toBe(expectBlocked);
  });

  it('blocks stacking via signed HTTP request, fails closed on missing/tampered/down Bookings Reader, and blocks duplicate loyalty holds', async () => {
    const { signRequest } = await setupSignedEnv();
    stubManagedWixEnv();

    const BDAY_BK = '99999999-aaaa-4bbb-8ccc-111111111111';
    const bdayTok = await mkBirthdayClaim({ secret: CLAIM_SECRET, now: new Date('2026-11-15T12:00:00Z') });

    createWixMockRouter({
      extendedBookings: () => ({ extendedBookings: [makeExtendedBooking({ id: BDAY_BK, claimFieldId: CLAIM_FIELD_ID, claimToken: bdayTok })] }),
    });

    const bdayRes = await ecomValidationsPost(postValidation(await signRequest({
      sourceInfo: { source: 'CHECKOUT' },
      validationInfo: { lineItems: [{ id: 'li-1', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: BDAY_BK } }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] },
    })));
    expect(bdayRes.status).toBe(200);
    expect(await bdayRes.json()).toEqual(EXPECTED_VIOLATION);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const CLEAN_BK = 'bbbbbbbb-cccc-4ddd-8eee-111111111111';
    const MISSING_BK = 'bbbbbbbb-cccc-4ddd-8eee-222222222222';
    createWixMockRouter({
      extendedBookings: () => ({ extendedBookings: [makeExtendedBooking({ id: CLEAN_BK, serviceId: wixServiceIdFor('pkg-captain-60')! })] }),
    });
    expect(
      await evaluateBirthdayCouponViolationsWithBookings(
        { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: CLEAN_BK } }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] } },
        { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
      )
    ).toEqual({ violations: [] });

    // Non-empty claim token that fails verification (rotated secret or tampered token) MUST fail closed.
    const ROTATED_BK = 'bbbbbbbb-cccc-4ddd-8eee-333333333333';
    warnSpy.mockClear();
    createWixMockRouter({
      extendedBookings: () => ({
        extendedBookings: [makeExtendedBooking({ id: ROTATED_BK, claimFieldId: CLAIM_FIELD_ID, claimToken: 'rotated-or-tampered.claim.token' })],
      }),
    });
    expect(
      await evaluateBirthdayCouponViolationsWithBookings(
        { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: ROTATED_BK } }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] } },
        { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
      )
    ).toEqual(EXPECTED_VIOLATION);
    expect(warnSpy).toHaveBeenCalled();

    createWixMockRouter({
      extendedBookings: () => ({ extendedBookings: [makeExtendedBooking({ id: CLEAN_BK, serviceId: wixServiceIdFor('pkg-captain-60')! })] }),
    });
    expect(
      await evaluateBirthdayCouponViolationsWithBookings(
        {
          validationInfo: {
            lineItems: [
              { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: CLEAN_BK } },
              { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: MISSING_BK } },
            ],
            appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }],
          },
        },
        { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
      )
    ).toEqual(EXPECTED_VIOLATION);

    stubFetchSequence([new Error('bookings reader down')]);
    resetManagedWixAppAuthForTests();
    expect(
      await evaluateBirthdayCouponViolationsWithBookings(
        { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: BDAY_BK } }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] } },
        { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
      )
    ).toEqual(EXPECTED_VIOLATION);
    expect(warnSpy).toHaveBeenCalled();

    // Missing Bookings Reader credentials MUST fail closed (never silently allow coupon stacking).
    warnSpy.mockClear();
    clearEnv(['WIX_BOOKINGS_READ_API_KEY', 'WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']);
    resetManagedWixAppAuthForTests();
    expect(
      await evaluateBirthdayCouponViolationsWithBookings(
        { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: BDAY_BK } }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] } },
        { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
      )
    ).toEqual(EXPECTED_VIOLATION);
    expect(warnSpy).toHaveBeenCalled();

    // Multi-booking cart sharing the same loyalty holdId MUST be blocked even when ZERO promo coupons are applied
    stubManagedWixEnv();
    const DUP_BK_1 = 'cccccccc-dddd-4eee-8fff-111111111111';
    const DUP_BK_2 = 'cccccccc-dddd-4eee-8fff-222222222222';
    const loyHoldA = await mkLoyaltyClaim({ holdId: 'hold-shared-cart', secret: CLAIM_SECRET, now: NOW });
    const loyHoldB = await mkLoyaltyClaim({ holdId: 'hold-distinct-cart', secret: CLAIM_SECRET, now: NOW });

    // Inline duplicate holdId (no coupon)
    const inlineDupRes = await evaluateBirthdayCouponViolationsWithBookings(
      {
        validationInfo: {
          lineItems: [
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_1 }, additionalFields: [{ id: CLAIM_FIELD_ID, value: loyHoldA }] },
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_2 }, additionalFields: [{ id: CLAIM_FIELD_ID, value: loyHoldA }] },
          ],
          appliedDiscounts: [],
        },
      },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(inlineDupRes.violations).toHaveLength(1);
    expect(inlineDupRes.violations[0]?.severity).toBe('ERROR');

    // Booking-level duplicate holdId via Bookings Reader (no coupon) -> blocked
    createWixMockRouter({
      extendedBookings: () => ({
        extendedBookings: [
          makeExtendedBooking({ id: DUP_BK_1, claimFieldId: CLAIM_FIELD_ID, claimToken: loyHoldA }),
          makeExtendedBooking({ id: DUP_BK_2, claimFieldId: CLAIM_FIELD_ID, claimToken: loyHoldA }),
        ],
      }),
    });
    const bkDupRes = await evaluateBirthdayCouponViolationsWithBookings(
      {
        validationInfo: {
          lineItems: [
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_1 } },
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_2 } },
          ],
        },
      },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(bkDupRes.violations).toHaveLength(1);
    expect(bkDupRes.violations[0]?.severity).toBe('ERROR');

    // Distinct holdIds across 2 bookings (no coupon) -> allowed
    createWixMockRouter({
      extendedBookings: () => ({
        extendedBookings: [
          makeExtendedBooking({ id: DUP_BK_1, claimFieldId: CLAIM_FIELD_ID, claimToken: loyHoldA }),
          makeExtendedBooking({ id: DUP_BK_2, claimFieldId: CLAIM_FIELD_ID, claimToken: loyHoldB }),
        ],
      }),
    });
    expect(
      await evaluateBirthdayCouponViolationsWithBookings(
        {
          validationInfo: {
            lineItems: [
              { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_1 } },
              { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_2 } },
            ],
          },
        },
        { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
      )
    ).toEqual({ violations: [] });

    // #17c / #804: multi-booking duplicate-hold check MUST fail closed when claimSecret is missing or token signature is invalid
    warnSpy.mockClear();
    const missingSecretDup = await evaluateBirthdayCouponViolationsWithBookings(
      {
        validationInfo: {
          lineItems: [
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_1 }, additionalFields: [{ id: CLAIM_FIELD_ID, value: loyHoldA }] },
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_2 }, additionalFields: [{ id: CLAIM_FIELD_ID, value: loyHoldB }] },
          ],
          appliedDiscounts: [],
        },
      },
      { claimFieldId: CLAIM_FIELD_ID }
    );
    expect(missingSecretDup.violations).toHaveLength(1);
    expect(missingSecretDup.violations[0]?.severity).toBe('ERROR');

    const invalidSigDup = await evaluateBirthdayCouponViolationsWithBookings(
      {
        validationInfo: {
          lineItems: [
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_1 }, additionalFields: [{ id: CLAIM_FIELD_ID, value: loyHoldA }] },
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: DUP_BK_2 }, additionalFields: [{ id: CLAIM_FIELD_ID, value: 'tampered.invalid.token' }] },
          ],
          appliedDiscounts: [],
        },
      },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(invalidSigDup.violations).toHaveLength(1);
    expect(invalidSigDup.violations[0]?.severity).toBe('ERROR');
    expect(BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION).toContain('Crew Club, Daytime Promo, and Birthday discounts cannot be combined with promo coupons.');
    expect(warnSpy).toHaveBeenCalled();
  });
});
