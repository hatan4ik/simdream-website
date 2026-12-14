import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportSPKI, generateKeyPair } from 'jose';
import {
  BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
  evaluateBirthdayCouponViolations,
  evaluateBirthdayCouponViolationsWithBookings,
} from '@/lib/wix/birthday-coupon-validation';
import { verifiedWixEcomValidationRequest } from '@/lib/wix/birthday-pricing-provider-auth';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { mkBirthdayClaim, mkLoyaltyClaim, signOrderWebhook } from './_support/loyalty-fixtures';
import { createWixMockRouter, makeExtendedBooking, stubManagedWixEnv } from './_support/wix-mock-harness';

const CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
const PROVIDER_APP_ID = '66666666-7777-4888-9999-aaaaaaaaaaaa';
const CLAIM_SECRET = 'birthday-pricing-secret-that-is-longer-than-thirty-two-bytes';
const EXPECTED_VIOLATION = {
  violations: [{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } }, description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION }],
};

async function setupSignedEnv() {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const spkiPublicKey = await exportSPKI(publicKey);
  for (const [k, v] of Object.entries({
    WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: 'true',
    WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID,
    WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET,
    WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: PROVIDER_APP_ID,
    WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY: spkiPublicKey,
  })) vi.stubEnv(k, v);

  const nowSec = Math.floor(Date.now() / 1_000);
  const signRequest = (request: Record<string, unknown>, opts: { iss?: string; aud?: string; iat?: number; exp?: number } = {}) =>
    signOrderWebhook({ request }, privateKey, { aud: opts.aud ?? PROVIDER_APP_ID, iss: opts.iss, iat: opts.iat ?? nowSec - 10, exp: opts.exp ?? nowSec + 60, nowSec });
  return { spkiPublicKey, nowSec, signRequest };
}

const postValidation = (body: string) =>
  new Request('https://simdream.co.il/api/wix/ecom-validations/v1/get-violations', { method: 'POST', headers: { 'content-type': 'text/plain' }, body });

afterEach(() => {
  resetManagedWixAppAuthForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Wix eCommerce Validations SPI: birthday + coupon stacking guard', () => {
  it('blocks birthday claim + promo coupon across Cart/Checkout shapes and allows gift card or non-stacked checkouts', async () => {
    const { signRequest } = await setupSignedEnv();
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');

    const checkoutRes = await POST(postValidation(await signRequest({
      sourceInfo: { source: 'CHECKOUT' },
      validationInfo: {
        lineItems: [{ id: 'li-booking-1', additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }] }],
        appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }],
      },
    })));
    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.headers.get('cache-control')).toBe('private, no-store');
    expect(await checkoutRes.json()).toEqual(EXPECTED_VIOLATION);

    const cartRes = await POST(postValidation(await signRequest({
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

    // Allowed combinations: birthday + gift card, normal booking + coupon, birthday without coupon
    for (const payload of [
      { sourceInfo: { source: 'CHECKOUT' }, validationInfo: { lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }] }], appliedDiscounts: [{ discountType: 'GIFT_CARD', giftCard: { code: '****K98D' } }], paymentSummary: { giftCards: [{ giftCardId: 'gc-1', redeemAmount: { amount: '500' } }] } } },
      { sourceInfo: { source: 'CHECKOUT' }, validationInfo: { lineItems: [{ additionalFields: [{ id: 'other-field-id', value: 'notes' }] }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] } },
      { sourceInfo: { source: 'CART' }, validationInfo: { lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }] }], appliedDiscounts: [] } },
    ]) {
      const res = await POST(postValidation(await signRequest(payload)));
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(await res.json()).toEqual({ violations: [] });
    }
  });

  it('rejects unsigned, expired, wrong-aud/iss, and forged JWTs (401), >64KiB (413), and disabled config (503)', async () => {
    const { spkiPublicKey, nowSec, signRequest } = await setupSignedEnv();
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');
    const payload = { validationInfo: { lineItems: [], appliedDiscounts: [] } };
    const { privateKey: forgedKey } = await generateKeyPair('RS256');
    const forged = await signOrderWebhook({ request: payload }, forgedKey, { aud: PROVIDER_APP_ID, iat: nowSec - 10, exp: nowSec + 60, nowSec });

    for (const body of [
      JSON.stringify(payload),
      await signRequest(payload, { iat: nowSec - 120, exp: nowSec - 60 }),
      await signRequest(payload, { aud: '00000000-0000-4000-8000-000000000000' }),
      await signRequest(payload, { iss: 'evil.example' }),
      forged,
    ]) {
      expect((await POST(postValidation(body))).status).toBe(401);
    }

    await expect(
      verifiedWixEcomValidationRequest(forged, { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET, providerAppId: PROVIDER_APP_ID, providerPublicKey: spkiPublicKey })
    ).resolves.toBeNull();
    expect((await POST(postValidation('x'.repeat(64 * 1024 + 1)))).status).toBe(413);

    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    const disabled = await POST(postValidation('eyJhbGciOiJSUzI1NiJ9.eyJ0ZXN0IjoxfQ.sig'));
    expect(disabled.status).toBe(503);
    expect(disabled.headers.get('cache-control')).toBe('private, no-store');
  });

  it('blocks stacking via booking-level additionalFields (birthday, loyalty, promo-45) and fails closed when Bookings Reader is down', async () => {
    const { signRequest } = await setupSignedEnv();
    stubManagedWixEnv();
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');

    const BDAY_BK = '99999999-aaaa-4bbb-8ccc-111111111111';
    const LOY_BK = 'aaaaaaaa-bbbb-4ccc-8ddd-111111111111';
    const PROMO_BK = 'aaaaaaaa-bbbb-4ccc-8ddd-222222222222';
    const bdayTok = await mkBirthdayClaim({ secret: CLAIM_SECRET, now: new Date('2026-11-15T12:00:00Z') });
    const loyTok = await mkLoyaltyClaim({ holdId: 'hold-test-300', packageId: 'pkg-grand-120', serviceId: wixServiceIdFor('pkg-grand-120')!, flightDate: '2026-12-14', discountIls: 300, identityKeys: ['e:member@example.com'], secret: CLAIM_SECRET, now: new Date('2026-12-11T16:00:00Z') });

    createWixMockRouter({
      extendedBookings: (c) => {
        if (c.rawBody?.includes(BDAY_BK)) return { extendedBookings: [makeExtendedBooking({ id: BDAY_BK, claimFieldId: CLAIM_FIELD_ID, claimToken: bdayTok })] };
        if (c.rawBody?.includes(LOY_BK)) return { extendedBookings: [makeExtendedBooking({ id: LOY_BK, claimFieldId: CLAIM_FIELD_ID, claimToken: loyTok })] };
        return { extendedBookings: [makeExtendedBooking({ id: PROMO_BK, serviceId: wixServiceIdFor('pkg-promo-45')! })] };
      },
    });

    const bdayRes = await POST(postValidation(await signRequest({
      sourceInfo: { source: 'CHECKOUT' },
      validationInfo: { lineItems: [{ id: 'li-1', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: BDAY_BK } }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] },
    })));
    expect(bdayRes.status).toBe(200);
    expect(await bdayRes.json()).toEqual(EXPECTED_VIOLATION);

    for (const [bkId, coupon] of [[LOY_BK, { code: '7278R54R4TVT', name: 'SimDream Flight Voucher' }], [PROMO_BK, { code: 'SAVE10' }]] as const) {
      const res = await evaluateBirthdayCouponViolationsWithBookings(
        { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: bkId } }], appliedDiscounts: [{ discountType: 'GLOBAL', coupon }] } },
        { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
      );
      expect(res.violations).toHaveLength(1);
      expect(res.violations[0]?.severity).toBe('ERROR');
    }

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    // Clean booking present in response -> allowed; omitted booking ID in HTTP 200 -> fail-closed
    const CLEAN_BK = 'bbbbbbbb-cccc-4ddd-8eee-111111111111';
    const MISSING_BK = 'bbbbbbbb-cccc-4ddd-8eee-222222222222';
    createWixMockRouter({
      extendedBookings: () => ({
        extendedBookings: [makeExtendedBooking({ id: CLEAN_BK, serviceId: wixServiceIdFor('pkg-captain-60')! })],
      }),
    });
    const cleanAllowed = await evaluateBirthdayCouponViolationsWithBookings(
      { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: CLEAN_BK } }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] } },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(cleanAllowed).toEqual({ violations: [] });

    const missingOmitted = await evaluateBirthdayCouponViolationsWithBookings(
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
    );
    expect(missingOmitted).toEqual(EXPECTED_VIOLATION);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('bookings reader down')));
    resetManagedWixAppAuthForTests();
    const failClosed = await evaluateBirthdayCouponViolationsWithBookings(
      { validationInfo: { lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: BDAY_BK } }], appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }] } },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(failClosed).toEqual(EXPECTED_VIOLATION);
    expect(warnSpy).toHaveBeenCalled();
  });
});
