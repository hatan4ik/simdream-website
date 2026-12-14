import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignJWT, exportSPKI, generateKeyPair } from 'jose';
import {
  BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
  evaluateBirthdayCouponViolations,
  evaluateBirthdayCouponViolationsWithBookings,
} from '@/lib/wix/birthday-coupon-validation';
import { issuePromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { verifiedWixEcomValidationRequest } from '@/lib/wix/birthday-pricing-provider-auth';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';

const CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
const PROVIDER_APP_ID = '66666666-7777-4888-9999-aaaaaaaaaaaa';
const CLAIM_SECRET = 'birthday-pricing-secret-that-is-longer-than-thirty-two-bytes';

async function setupSignedEnv() {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const spkiPublicKey = await exportSPKI(publicKey);

  vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'true');
  vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
  vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CLAIM_SECRET);
  vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', PROVIDER_APP_ID);
  vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', spkiPublicKey);

  const nowSec = Math.floor(Date.now() / 1_000);
  const signRequest = (
    request: Record<string, unknown>,
    opts: { iss?: string; aud?: string; iat?: number; exp?: number } = {}
  ) =>
    new SignJWT({ data: { request } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(opts.iss ?? 'wix.com')
      .setAudience(opts.aud ?? PROVIDER_APP_ID)
      .setIssuedAt(opts.iat ?? nowSec - 10)
      .setExpirationTime(opts.exp ?? nowSec + 60)
      .sign(privateKey);

  return { privateKey, spkiPublicKey, nowSec, signRequest };
}

function postValidation(body: string) {
  return new Request('https://simdream.co.il/api/wix/ecom-validations/v1/get-violations', {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body,
  });
}

afterEach(() => {
  resetManagedWixAppAuthForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Wix eCommerce Validations SPI: birthday + coupon stacking guard', () => {
  it('blocks birthday claim + Wix promo coupon with an ERROR violation across Cart and Checkout shapes', async () => {
    const { signRequest } = await setupSignedEnv();
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');

    const checkoutJwt = await signRequest({
      sourceInfo: { source: 'CHECKOUT' },
      validationInfo: {
        lineItems: [
          {
            id: 'li-booking-1',
            additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }],
          },
        ],
        appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }],
      },
    });

    const response = await POST(postValidation(checkoutJwt));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      violations: [
        {
          severity: 'ERROR',
          target: { other: { name: 'OTHER_DEFAULT' } },
          description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
        },
      ],
    });

    // Cart payload with catalogReference.options.customFields + coupons array
    const cartJwt = await signRequest({
      sourceInfo: { source: 'CART' },
      validationInfo: {
        lineItems: [
          {
            catalogReference: {
              options: {
                customFields: { [CLAIM_FIELD_ID]: 'signed-birthday-claim-token' },
              },
            },
          },
        ],
        coupons: [{ id: 'cpn-1', code: 'PROMO10' }],
      },
    });
    const cartRes = await POST(postValidation(cartJwt));
    expect(cartRes.status).toBe(200);
    expect(await cartRes.json()).toMatchObject({
      violations: [{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } } }],
    });

    // bookingAdditionalFields + top-level coupon object
    expect(
      evaluateBirthdayCouponViolations(
        {
          validationInfo: {
            lineItems: [{ bookingAdditionalFields: [{ id: CLAIM_FIELD_ID, value: 'claim-tok' }] }],
            coupon: { code: '100-OFF' },
          },
        },
        { claimFieldId: CLAIM_FIELD_ID }
      ).violations
    ).toHaveLength(1);
  });

  it('allows birthday claim + native Wix Gift Card with zero violations', async () => {
    const { signRequest } = await setupSignedEnv();
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');

    const jwt = await signRequest({
      sourceInfo: { source: 'CHECKOUT' },
      validationInfo: {
        lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }] }],
        appliedDiscounts: [{ discountType: 'GIFT_CARD', giftCard: { code: '****K98D' } }],
        paymentSummary: { giftCards: [{ giftCardId: 'gc-1', redeemAmount: { amount: '500' } }] },
      },
    });

    const response = await POST(postValidation(jwt));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ violations: [] });
  });

  it('allows a normal booking (no birthday claim) with a promo coupon and a birthday booking with no coupon', async () => {
    const { signRequest } = await setupSignedEnv();
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');

    const normalWithCouponJwt = await signRequest({
      sourceInfo: { source: 'CHECKOUT' },
      validationInfo: {
        lineItems: [{ additionalFields: [{ id: 'other-field-id', value: 'notes' }] }],
        appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }],
      },
    });
    const res1 = await POST(postValidation(normalWithCouponJwt));
    expect(res1.status).toBe(200);
    expect(await res1.json()).toEqual({ violations: [] });

    const birthdayOnlyJwt = await signRequest({
      sourceInfo: { source: 'CART' },
      validationInfo: {
        lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: 'signed-birthday-claim-token' }] }],
        appliedDiscounts: [],
      },
    });
    const res2 = await POST(postValidation(birthdayOnlyJwt));
    expect(res2.status).toBe(200);
    expect(await res2.json()).toEqual({ violations: [] });
  });

  it('rejects unsigned, forged, wrong-audience, wrong-issuer, and expired JWTs with 401 and >64KiB with 413', async () => {
    const { spkiPublicKey, nowSec, signRequest } = await setupSignedEnv();
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');
    const payload = { validationInfo: { lineItems: [], appliedDiscounts: [] } };

    // 1. Plain JSON (unsigned) -> 401
    expect((await POST(postValidation(JSON.stringify(payload)))).status).toBe(401);

    // 2. Expired JWT -> 401
    const expired = await signRequest(payload, { iat: nowSec - 120, exp: nowSec - 60 });
    expect((await POST(postValidation(expired))).status).toBe(401);

    // 3. Wrong audience -> 401
    const wrongAud = await signRequest(payload, { aud: '00000000-0000-4000-8000-000000000000' });
    expect((await POST(postValidation(wrongAud))).status).toBe(401);

    // 4. Wrong issuer -> 401
    const wrongIss = await signRequest(payload, { iss: 'evil.example' });
    expect((await POST(postValidation(wrongIss))).status).toBe(401);

    // 5. Forged with different RSA key -> 401
    const { privateKey: forgedKey } = await generateKeyPair('RS256');
    const forged = await new SignJWT({ data: { request: payload } })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('wix.com')
      .setAudience(PROVIDER_APP_ID)
      .setIssuedAt(nowSec - 10)
      .setExpirationTime(nowSec + 60)
      .sign(forgedKey);
    expect((await POST(postValidation(forged))).status).toBe(401);

    // 6. Direct verifier check returns null for malformed JWT
    await expect(
      verifiedWixEcomValidationRequest(forged, {
        claimFieldId: CLAIM_FIELD_ID,
        claimSecret: CLAIM_SECRET,
        providerAppId: PROVIDER_APP_ID,
        providerPublicKey: spkiPublicKey,
      })
    ).resolves.toBeNull();

    // 7. Oversized body (> 64 KiB) -> 413
    expect((await POST(postValidation('x'.repeat(64 * 1024 + 1)))).status).toBe(413);
  });

  it('fails closed with 503 when birthday pricing provider config is missing or disabled', async () => {
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');

    const response = await POST(postValidation('eyJhbGciOiJSUzI1NiJ9.eyJ0ZXN0IjoxfQ.sig'));
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('Round-16 #2: serves official /v1/get-violations SPI and blocks coupon stacking via booking-level additionalFields when lineItems omit options', async () => {
    const { signRequest } = await setupSignedEnv();
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');
    const { POST } = await import('@/app/api/wix/ecom-validations/v1/get-violations/route');

    const BOOKING_ID = '99999999-aaaa-4bbb-8ccc-111111111111';
    const signedBirthdayToken = await issuePromotionClaim({
      promoKind: 'birthday',
      packageId: 'pkg-captain-60',
      serviceId: wixServiceIdFor('pkg-captain-60')!,
      flightDate: '2026-11-20',
      birthdayMonth: 11,
      birthdayDay: 20,
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-11-15T12:00:00Z'),
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) {
          return new Response(JSON.stringify({ access_token: 'tok-val', expires_in: 3600 }), { status: 200 });
        }
        if (url.includes('/extended-bookings/query')) {
          return new Response(
            JSON.stringify({
              extendedBookings: [
                {
                  booking: {
                    id: BOOKING_ID,
                    additionalFields: [{ id: CLAIM_FIELD_ID, value: signedBirthdayToken }],
                  },
                },
              ],
            }),
            { status: 200 }
          );
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const jwt = await signRequest({
      sourceInfo: { source: 'CHECKOUT' },
      validationInfo: {
        lineItems: [
          {
            id: 'li-1',
            catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: BOOKING_ID },
          },
        ],
        appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }],
      },
    });

    const response = await POST(
      new Request('https://simdream.co.il/api/wix/ecom-validations/v1/get-violations', {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: jwt,
      })
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      violations: [
        {
          severity: 'ERROR',
          target: { other: { name: 'OTHER_DEFAULT' } },
          description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
        },
      ],
    });

    // Fail-closed when Bookings Reader upstream fails -> returns blocking ERROR violation so stacked promos cannot slip through
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('bookings reader down')));
    resetManagedWixAppAuthForTests();
    const failClosed = await evaluateBirthdayCouponViolationsWithBookings(
      {
        validationInfo: {
          lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: BOOKING_ID } }],
          appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }],
        },
      },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(failClosed).toEqual({
      violations: [
        {
          severity: 'ERROR',
          target: { other: { name: 'OTHER_DEFAULT' } },
          description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
        },
      ],
    });
    expect(warnSpy).toHaveBeenCalled();
  });

  it('blocks Crew Club loyalty claim + loyalty widget coupon and Daytime Promo 45m + promo coupon', async () => {
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');

    const LOYALTY_BOOKING_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-111111111111';
    const PROMO45_BOOKING_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-222222222222';
    const loyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-grand-120',
      serviceId: wixServiceIdFor('pkg-grand-120')!,
      flightDate: '2026-12-14',
      discountIls: 300,
      holdId: 'hold-test-300',
      identityKeys: ['e:member@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-12-11T16:00:00Z'),
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) {
          return new Response(JSON.stringify({ access_token: 'tok-val', expires_in: 3600 }), { status: 200 });
        }
        if (url.includes('/extended-bookings/query')) {
          const body = String(init?.body ?? '');
          if (body.includes(LOYALTY_BOOKING_ID)) {
            return new Response(
              JSON.stringify({
                extendedBookings: [
                  {
                    booking: {
                      id: LOYALTY_BOOKING_ID,
                      additionalFields: [{ id: CLAIM_FIELD_ID, value: loyaltyToken }],
                    },
                  },
                ],
              }),
              { status: 200 }
            );
          }
          return new Response(
            JSON.stringify({
              extendedBookings: [
                {
                  booking: {
                    id: PROMO45_BOOKING_ID,
                    bookedEntity: { slot: { serviceId: wixServiceIdFor('pkg-promo-45') } },
                    additionalFields: [],
                  },
                },
              ],
            }),
            { status: 200 }
          );
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const loyaltyResult = await evaluateBirthdayCouponViolationsWithBookings(
      {
        validationInfo: {
          lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: LOYALTY_BOOKING_ID } }],
          appliedDiscounts: [{ discountType: 'GLOBAL', coupon: { code: '7278R54R4TVT', name: 'SimDream Flight Voucher' } }],
        },
      },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(loyaltyResult.violations).toHaveLength(1);
    expect(loyaltyResult.violations[0]?.severity).toBe('ERROR');

    const promo45Result = await evaluateBirthdayCouponViolationsWithBookings(
      {
        validationInfo: {
          lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: PROMO45_BOOKING_ID } }],
          appliedDiscounts: [{ discountType: 'GLOBAL', coupon: { code: 'SAVE10' } }],
        },
      },
      { claimFieldId: CLAIM_FIELD_ID, claimSecret: CLAIM_SECRET }
    );
    expect(promo45Result.violations).toHaveLength(1);
    expect(promo45Result.violations[0]?.severity).toBe('ERROR');
  });
});
