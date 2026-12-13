import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { POST as checkoutPost } from '@/app/api/checkout/route';
import { CheckoutError } from '@/lib/booking/checkout-error';
import {
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARD_VARIANT_IDS,
  createWixGiftCardCheckout,
  listWixGiftCardProducts,
  reconcileGiftCardProduct,
  resetWixGiftCardProductsCacheForTests,
  resolveWixGiftCardVariant,
} from '@/lib/wix/gift-cards';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import * as clientModule from '@/lib/wix/client';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { validConsentBody } from '../support/app';

describe('Wix Gift Cards catalog & checkout integration', () => {
  const originalClientId = process.env.NEXT_PUBLIC_WIX_CLIENT_ID;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_WIX_CLIENT_ID = 'e03e8493-b29e-4681-9a76-30685ff52096';
    resetInMemoryRateLimitsForTests();
    resetWixGiftCardProductsCacheForTests();
  });

  afterEach(() => {
    if (originalClientId !== undefined) {
      process.env.NEXT_PUBLIC_WIX_CLIENT_ID = originalClientId;
    } else {
      delete process.env.NEXT_PUBLIC_WIX_CLIENT_ID;
    }
    vi.restoreAllMocks();
  });

  it('resolves the exact Wix variantId for each of the 7 signature design tiers', async () => {
    vi.spyOn(clientModule, 'wixPost').mockResolvedValue({ giftCardProducts: [] });

    for (const [amount, expectedVariantId] of [
      [50, WIX_GIFT_CARD_VARIANT_IDS[50]],
      [100, WIX_GIFT_CARD_VARIANT_IDS[100]],
      [200, WIX_GIFT_CARD_VARIANT_IDS[200]],
      [300, WIX_GIFT_CARD_VARIANT_IDS[300]],
      [500, WIX_GIFT_CARD_VARIANT_IDS[500]],
      [700, WIX_GIFT_CARD_VARIANT_IDS[700]],
      [1000, WIX_GIFT_CARD_VARIANT_IDS[1000]],
    ] as const) {
      const resolved = await resolveWixGiftCardVariant({ amountIls: amount });
      expect(resolved).toEqual({
        productId: WIX_GIFT_CARD_PRODUCT_ID,
        variantId: expectedVariantId,
      });
    }
  });

  it('creates a Wix eCommerce Cart V2 with the chosen preset variantId and recipient metadata', async () => {
    const wixPostSpy = vi
      .spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({
        giftCardProducts: [
          {
            id: WIX_GIFT_CARD_PRODUCT_ID,
            name: 'SimDream Gift Card',
            presetVariants: [
              {
                id: WIX_GIFT_CARD_VARIANT_IDS[500],
                price: { amount: '500' },
                value: { amount: '500' },
              },
            ],
          },
        ],
      })
      .mockResolvedValueOnce({
        cart: { id: 'cart-500-sunset' },
      })
      .mockResolvedValueOnce({
        checkoutUrl: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout?checkoutId=cart-500-sunset',
      });

    const fetchWithAuthMock = vi.fn().mockResolvedValue({ ok: true });
    const mockClient = {
      fetchWithAuth: fetchWithAuthMock,
    } as unknown as ReturnType<typeof clientModule.createWixClient>;
    const createClientSpy = vi.spyOn(clientModule, 'createWixClient').mockReturnValue(mockClient);

    const result = await createWixGiftCardCheckout({
      amountIls: 500,
      giftCardDesignId: 'sunset',
      recipientName: 'Aviad Stern',
      recipientEmail: 'aviad@example.com',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      senderPhone: '+972-54-123-4567',
      personalMessage: 'Happy Birthday Captain!',
    });

    expect(createClientSpy).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      kind: 'wix',
      url: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout?checkoutId=cart-500-sunset',
      cartId: 'cart-500-sunset',
      variantId: WIX_GIFT_CARD_VARIANT_IDS[500],
      amountIls: 500,
    });

    expect(wixPostSpy).toHaveBeenCalledWith(
      'https://www.wixapis.com/ecom/v2/carts',
      {
        cart: { source: { channelType: 'WEB' } },
        catalogItems: [
          {
            quantity: 1,
            catalogReference: {
              appId: WIX_GIFT_CARDS_APP_ID,
              catalogItemId: WIX_GIFT_CARD_PRODUCT_ID,
              options: {
                variantId: WIX_GIFT_CARD_VARIANT_IDS[500],
                recipientEmail: 'aviad@example.com',
                recipientName: 'Aviad Stern',
                senderName: 'Danielle Cohen',
                message: 'Happy Birthday Captain!',
              },
            },
          },
        ],
      },
      { client: mockClient }
    );

    expect(fetchWithAuthMock).toHaveBeenCalledWith(
      'https://www.wixapis.com/ecom/v2/carts/cart-500-sunset',
      expect.objectContaining({
        method: 'PATCH',
      })
    );
    const patchBody = JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body));
    expect(patchBody).toEqual({
      cart: {
        id: 'cart-500-sunset',
        customerInfo: {
          firstName: 'Danielle',
          lastName: 'Cohen',
          email: 'danielle@example.com',
          phone: '+972541234567',
        },
        deliveryInfo: {
          address: {
            country: 'IL',
            subdivision: '',
            postalCode: '',
          },
        },
        paymentInfo: {
          billingContact: {
            firstName: 'Danielle',
            lastName: 'Cohen',
            phone: '+972541234567',
          },
          billingAddress: {
            country: 'IL',
            subdivision: '',
            postalCode: '',
          },
        },
      },
    });
  });

  it('uses customAmount and falls back to senderEmail when recipientEmail is omitted (print mode)', async () => {
    const wixPostSpy = vi
      .spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({ cart: { id: 'cart-custom-400' } })
      .mockResolvedValueOnce({
        checkoutUrl: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout?checkoutId=cart-custom-400',
      });

    const fetchWithAuthMock = vi.fn().mockResolvedValue({ ok: true });
    const mockClient = {
      fetchWithAuth: fetchWithAuthMock,
    } as unknown as ReturnType<typeof clientModule.createWixClient>;
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue(mockClient);

    const result = await createWixGiftCardCheckout({
      amountIls: 400,
      recipientName: 'Aviad Stern',
      recipientEmail: '',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      senderPhone: '054-123-4567',
      personalMessage: '',
    });

    expect(result.variantId).toBeNull();
    expect(result.amountIls).toBe(400);
    expect(wixPostSpy).toHaveBeenCalledWith(
      'https://www.wixapis.com/ecom/v2/carts',
      {
        cart: { source: { channelType: 'WEB' } },
        catalogItems: [
          {
            quantity: 1,
            catalogReference: {
              appId: WIX_GIFT_CARDS_APP_ID,
              catalogItemId: WIX_GIFT_CARD_PRODUCT_ID,
              options: {
                customAmount: 400,
                recipientEmail: 'danielle@example.com',
                recipientName: 'Aviad Stern',
                senderName: 'Danielle Cohen',
              },
            },
          },
        ],
      },
      { client: mockClient }
    );

    const patchBody = JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body));
    expect(patchBody.cart.customerInfo.phone).toBe('+972541234567');
    expect(patchBody.cart.paymentInfo.billingContact.phone).toBe('+972541234567');
  });

  it('routes POST /api/checkout voucher requests to Wix Gift Cards when Stripe is not configured', async () => {
    vi.spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({ cart: { id: 'cart-route-300' } })
      .mockResolvedValueOnce({
        checkoutUrl: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout?checkoutId=cart-route-300',
      });
    const fetchWithAuthMock = vi.fn().mockResolvedValue({ ok: true });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: fetchWithAuthMock,
    } as unknown as ReturnType<typeof clientModule.createWixClient>);

    const response = await checkoutPost(
      new Request('http://localhost:3000/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'voucher',
          amountIls: 300,
          giftCardDesignId: 'aurora',
          recipientName: 'Aviad Stern',
          recipientEmail: 'aviad@example.com',
          senderName: 'Danielle Cohen',
          senderEmail: 'danielle@example.com',
          senderPhone: '+972541234567',
          personalMessage: 'Clear skies!',
          consent: validConsentBody('he'),
        }),
      })
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      kind: 'wix',
      cartId: 'cart-route-300',
      variantId: WIX_GIFT_CARD_VARIANT_IDS[300],
      amountIls: 300,
    });
    const patchBody = JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body));
    expect(patchBody.cart.note).toMatch(/^Sim Dream checkout confirmation:/);
    expect(patchBody.cart.note).toContain(`consent version ${CONSENT_VERSION}`);
    expect(patchBody.cart.note).toContain(`legal documents ${LEGAL_DOCUMENT_VERSION}`);
    expect(patchBody.cart.note).toContain('page language he');
  });

  it('rejects POST /api/checkout voucher requests missing consent with 400 before calling Wix', async () => {
    const wixPostSpy = vi.spyOn(clientModule, 'wixPost');
    const response = await checkoutPost(
      new Request('http://localhost:3000/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'voucher',
          amountIls: 300,
          giftCardDesignId: 'aurora',
          recipientName: 'Aviad Stern',
          recipientEmail: 'aviad@example.com',
          senderName: 'Danielle Cohen',
          senderEmail: 'danielle@example.com',
          senderPhone: '+972541234567',
          personalMessage: 'Clear skies!',
        }),
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: 'Invalid request.',
      fields: { consent: expect.any(String) },
    });
    expect(wixPostSpy).not.toHaveBeenCalled();
  });

  it('rejects POST /api/checkout voucher requests with stale legalVersion or consentVersion with 400 before calling Wix', async () => {
    const wixPostSpy = vi.spyOn(clientModule, 'wixPost');
    const response = await checkoutPost(
      new Request('http://localhost:3000/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'voucher',
          amountIls: 300,
          giftCardDesignId: 'aurora',
          recipientName: 'Aviad Stern',
          recipientEmail: 'aviad@example.com',
          senderName: 'Danielle Cohen',
          senderEmail: 'danielle@example.com',
          senderPhone: '+972541234567',
          personalMessage: 'Clear skies!',
          consent: {
            ...validConsentBody('en'),
            legalVersion: '2025-01-01',
            consentVersion: '2025-01-01.1',
          },
        }),
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: 'Invalid request.',
      fields: {
        'consent.legalVersion': expect.any(String),
        'consent.consentVersion': expect.any(String),
      },
    });
    expect(wixPostSpy).not.toHaveBeenCalled();
  });

  it('rejects an invalid senderPhone with a 400 CheckoutError before calling Wix', async () => {
    const wixPostSpy = vi.spyOn(clientModule, 'wixPost');

    await expect(
      createWixGiftCardCheckout({
        amountIls: 300,
        giftCardDesignId: 'sunset',
        recipientName: 'Aviad Stern',
        recipientEmail: 'aviad@example.com',
        senderName: 'Danielle Cohen',
        senderEmail: 'danielle@example.com',
        senderPhone: '12345',
        personalMessage: '',
      })
    ).rejects.toMatchObject({
      status: 400,
    });

    expect(wixPostSpy).not.toHaveBeenCalled();
  });

  it('warns without failing checkout when the cart prefill PATCH returns non-ok', async () => {
    vi.spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({ cart: { id: 'cart-warn-500' } })
      .mockResolvedValueOnce({
        checkoutUrl: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout?checkoutId=cart-warn-500',
      });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'upstream error',
      }),
    } as unknown as ReturnType<typeof clientModule.createWixClient>);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await createWixGiftCardCheckout({
      amountIls: 500,
      giftCardDesignId: 'sunset',
      recipientName: 'Aviad Stern',
      recipientEmail: 'aviad@example.com',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      senderPhone: '+972541234567',
      personalMessage: '',
    });

    expect(result.cartId).toBe('cart-warn-500');
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[wix:gift-cards] Non-fatal customerInfo prefill error'),
      500
    );
  });

  it('fails closed with CheckoutError (503) when Cart V2 PATCH fails while recording mandatory consent', async () => {
    const wixPostSpy = vi
      .spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({ cart: { id: 'cart-consent-500' } });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'upstream error',
      }),
    } as unknown as ReturnType<typeof clientModule.createWixClient>);

    await expect(
      createWixGiftCardCheckout({
        amountIls: 500,
        giftCardDesignId: 'sunset',
        recipientName: 'Aviad Stern',
        recipientEmail: 'aviad@example.com',
        senderName: 'Danielle Cohen',
        senderEmail: 'danielle@example.com',
        senderPhone: '+972541234567',
        personalMessage: '',
        consent: {
          rulesAccepted: true,
          legalVersion: LEGAL_DOCUMENT_VERSION,
          consentVersion: CONSENT_VERSION,
          language: 'en',
          acceptedAt: '2026-12-13T10:00:00.000Z',
        },
      })
    ).rejects.toMatchObject({
      name: 'CheckoutError',
      status: 503,
    });
    // Must never call get-checkout-url when the consent stamp PATCH failed.
    expect(wixPostSpy).toHaveBeenCalledTimes(2);

    // Network throw on PATCH with consent also fails closed with 503 via POST /api/checkout.
    resetWixGiftCardProductsCacheForTests();
    vi.spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({ cart: { id: 'cart-consent-throw' } });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: vi.fn().mockRejectedValue(new Error('socket hang up')),
    } as unknown as ReturnType<typeof clientModule.createWixClient>);

    const res = await checkoutPost(
      new Request('http://localhost:3000/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'voucher',
          amountIls: 500,
          giftCardDesignId: 'sunset',
          recipientName: 'Aviad Stern',
          recipientEmail: 'aviad@example.com',
          senderName: 'Danielle Cohen',
          senderEmail: 'danielle@example.com',
          senderPhone: '+972541234567',
          personalMessage: '',
          consent: validConsentBody('he'),
        }),
      })
    );
    expect(res.status).toBe(503);
  });

  it('forwards optional senderBirthDate to Wix _user_fields and falls back without it on rejection', async () => {
    vi.spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({ cart: { id: 'cart-bday-500' } })
      .mockResolvedValueOnce({
        checkoutUrl: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout?checkoutId=cart-bday-500',
      });
    const fetchWithAuthMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () => 'unknown extended field',
      })
      .mockResolvedValueOnce({ ok: true });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: fetchWithAuthMock,
    } as unknown as ReturnType<typeof clientModule.createWixClient>);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await createWixGiftCardCheckout({
      amountIls: 500,
      giftCardDesignId: 'sunset',
      recipientName: 'Aviad Stern',
      recipientEmail: 'aviad@example.com',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      senderPhone: '054-765-4321',
      senderBirthDate: '1990-05-15',
      personalMessage: '',
    });

    expect(fetchWithAuthMock).toHaveBeenCalledTimes(2);
    const firstPatch = JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body));
    expect(firstPatch.cart.extendedFields).toEqual({
      namespaces: {
        _user_fields: {
          form_field: '1990-05-15',
        },
      },
    });
    expect(firstPatch.cart.paymentInfo.billingAddress.country).toBe('IL');

    const fallbackPatch = JSON.parse(String((fetchWithAuthMock.mock.calls[1]?.[1] as { body: string }).body));
    expect(fallbackPatch.cart.extendedFields).toBeUndefined();
    expect(fallbackPatch.cart.customerInfo.email).toBe('danielle@example.com');
    expect(fallbackPatch.cart.paymentInfo.billingAddress).toEqual({
      country: 'IL',
      subdivision: '',
      postalCode: '',
    });
  });

  it('rejects malformed non-URL checkoutUrl cleanly without leaking URL parser TypeError', async () => {
    vi.spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({ cart: { id: 'cart-bad-url' } })
      .mockResolvedValueOnce({ checkoutUrl: 'not a valid url' });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: vi.fn().mockResolvedValue({ ok: true }),
    } as unknown as ReturnType<typeof clientModule.createWixClient>);

    await expect(
      createWixGiftCardCheckout({
        amountIls: 500,
        giftCardDesignId: 'sunset',
        recipientName: 'Aviad Stern',
        recipientEmail: 'aviad@example.com',
        senderName: 'Danielle Cohen',
        senderEmail: 'danielle@example.com',
        senderPhone: '+972541234567',
        personalMessage: '',
      })
    ).rejects.toThrow('Wix did not return a secure checkout URL for the gift card.');
  });

  it('throttles Wix Gift Card POST /api/checkout requests after 10 per client address', async () => {
    vi.spyOn(clientModule, 'wixPost').mockImplementation(async (url) => {
      if (url.includes('gift-cards')) return { giftCardProducts: [] };
      if (url.endsWith('/get-checkout-url')) {
        return { checkoutUrl: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout?checkoutId=ok' };
      }
      return { cart: { id: 'cart-ok' } };
    });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: vi.fn().mockResolvedValue({ ok: true }),
    } as unknown as ReturnType<typeof clientModule.createWixClient>);

    const makeReq = () =>
      new Request('http://localhost:3000/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.77' },
        body: JSON.stringify({
          kind: 'voucher',
          amountIls: 300,
          giftCardDesignId: 'aurora',
          recipientName: 'Aviad Stern',
          recipientEmail: 'aviad@example.com',
          senderName: 'Danielle Cohen',
          senderEmail: 'danielle@example.com',
          senderPhone: '+972541234567',
          personalMessage: 'Clear skies!',
          consent: validConsentBody(),
        }),
      });

    for (let i = 0; i < 10; i += 1) {
      expect((await checkoutPost(makeReq())).status).toBe(201);
    }
    const throttled = await checkoutPost(makeReq());
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('no-store');
  });

  it('rejects kind: booking with 409 directly (without schema 400) and forwards CheckoutError statuses on POST /api/checkout', async () => {
    const minimalBookingRes = await checkoutPost(
      new Request('http://localhost:3000/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'booking' }),
      })
    );
    expect(minimalBookingRes.status).toBe(409);

    const badPkgRes = await checkoutPost(
      new Request('http://localhost:3000/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'voucher',
          amountIls: 500,
          packageId: 'pkg-does-not-exist',
          recipientName: 'Aviad Stern',
          recipientEmail: 'aviad@example.com',
          senderName: 'Danielle Cohen',
          senderEmail: 'danielle@example.com',
          senderPhone: '+972541234567',
          personalMessage: '',
          consent: validConsentBody(),
        }),
      })
    );
    expect(badPkgRes.status).toBe(400);
  });

  it('throws CheckoutError (400) for an invalid packageId in createWixGiftCardCheckout', async () => {
    await expect(
      createWixGiftCardCheckout({
        amountIls: 690,
        recipientName: 'Ada',
        senderName: 'Grace Hopper',
        senderEmail: 'grace@example.com',
        senderPhone: '+972501234567',
        packageId: 'pkg-not-a-gift-certificate',
      })
    ).rejects.toBeInstanceOf(CheckoutError);
  });

  it('caches non-empty listWixGiftCardProducts responses for 5 minutes', async () => {
    const spy = vi.spyOn(clientModule, 'wixPost').mockResolvedValue({
      giftCardProducts: [{ id: 'gc-1', name: 'SimDream Gift Card', presetVariants: [] }],
    });

    const first = await listWixGiftCardProducts();
    const second = await listWixGiftCardProducts();
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('resolves live 850 ILS preset when present, falls back to customAmount when absent, and prefers WIX_GIFT_CARD_PRODUCT_ID', async () => {
    const spy = vi
      .spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({
        giftCardProducts: [
          {
            id: WIX_GIFT_CARD_PRODUCT_ID,
            name: 'SimDream Gift Card',
            presetVariants: [{ id: 'live-850-uuid', price: { amount: '850' } }],
          },
        ],
      })
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({
        giftCardProducts: [
          {
            id: 'unrelated-card',
            name: 'Other Card',
            presetVariants: [{ id: 'wrong-v', price: { amount: '690', currency: 'ILS' } }],
          },
          {
            id: WIX_GIFT_CARD_PRODUCT_ID,
            name: 'SimDream Gift Card',
            presetVariants: [{ id: 'right-v', price: { amount: '690', currency: 'ILS' } }],
          },
        ],
      });

    expect(await resolveWixGiftCardVariant({ amountIls: 850 })).toEqual({
      productId: WIX_GIFT_CARD_PRODUCT_ID,
      variantId: 'live-850-uuid',
    });

    resetWixGiftCardProductsCacheForTests();
    expect(await resolveWixGiftCardVariant({ amountIls: 850 })).toEqual({
      productId: WIX_GIFT_CARD_PRODUCT_ID,
      variantId: WIX_GIFT_CARD_VARIANT_IDS[850],
    });

    resetWixGiftCardProductsCacheForTests();
    expect(await resolveWixGiftCardVariant({ amountIls: 690 })).toEqual({
      productId: WIX_GIFT_CARD_PRODUCT_ID,
      variantId: 'right-v',
    });
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it('reconcileGiftCardProduct catches missing 850 ILS gift certificate variant and passes when present', () => {
    const baseVariants = [
      ...GIFT_CARD_DESIGNS.map((design) => ({
        id: design.wixVariantId,
        price: { amount: String(design.amountIls) },
      })),
      { id: WIX_GIFT_CARD_VARIANT_IDS[450]!, price: { amount: '450' } },
      { id: WIX_GIFT_CARD_VARIANT_IDS[690]!, price: { amount: '690' } },
      { id: WIX_GIFT_CARD_VARIANT_IDS[1590]!, price: { amount: '1590' } },
    ];

    const missing850 = reconcileGiftCardProduct([
      { id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: baseVariants },
    ]);
    expect(missing850).toEqual([
      {
        designId: 'pkg-ultimate-90',
        amountIls: 850,
        field: 'variant_missing',
        expected: WIX_GIFT_CARD_VARIANT_IDS[850],
        actual: 'missing',
      },
    ]);

    const with850 = reconcileGiftCardProduct([
      {
        id: WIX_GIFT_CARD_PRODUCT_ID,
        name: 'SimDream Gift Card',
        presetVariants: [
          ...baseVariants,
          { id: WIX_GIFT_CARD_VARIANT_IDS[850]!, price: { amount: '850' } },
        ],
      },
    ]);
    expect(with850).toEqual([]);
  });

  it('passes timeout signal to cart prefill PATCH and timeoutMs to get-checkout-url', async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const wixPostSpy = vi
      .spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({ cart: { id: 'cart-timeout-check' } })
      .mockResolvedValueOnce({
        checkoutUrl: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout?checkoutId=cart-timeout-check',
      });
    const fetchWithAuthMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 400, text: async () => 'retry' })
      .mockResolvedValueOnce({ ok: true });
    const mockClient = {
      fetchWithAuth: fetchWithAuthMock,
    } as unknown as ReturnType<typeof clientModule.createWixClient>;
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue(mockClient);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await createWixGiftCardCheckout({
      amountIls: 500,
      giftCardDesignId: 'sunset',
      recipientName: 'Aviad Stern',
      recipientEmail: 'aviad@example.com',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      senderPhone: '+972541234567',
      senderBirthDate: '1990-05-15',
    });

    expect(timeoutSpy).toHaveBeenCalledWith(UPSTREAM_READ_TIMEOUT_MS);
    expect(fetchWithAuthMock).toHaveBeenCalledTimes(2);
    for (const call of fetchWithAuthMock.mock.calls) {
      expect((call[1] as RequestInit).signal).toBeInstanceOf(AbortSignal);
    }
    expect(wixPostSpy).toHaveBeenLastCalledWith(
      'https://www.wixapis.com/ecom/v2/carts/cart-timeout-check/get-checkout-url',
      {},
      { client: mockClient, timeoutMs: UPSTREAM_READ_TIMEOUT_MS }
    );
  });
});

