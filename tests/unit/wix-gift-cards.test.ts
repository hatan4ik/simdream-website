import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as checkoutPost } from '@/app/api/checkout/route';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { CheckoutError } from '@/lib/wix/cart-v2-server';
import * as clientModule from '@/lib/wix/client';
import {
  createWixGiftCardCheckout,
  listWixGiftCardProducts,
  reconcileGiftCardProduct,
  resetWixGiftCardProductsCacheForTests,
  resolveWixGiftCardVariant,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARD_VARIANT_IDS,
  WIX_GIFT_CARDS_APP_ID,
} from '@/lib/wix/gift-cards';
import { validConsentBody } from '../support/app';

const CHECKOUT_HOST = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout';
const BASE_GC = {
  amountIls: 500,
  giftCardDesignId: 'sunset' as const,
  recipientName: 'Aviad Stern',
  recipientEmail: 'aviad@example.com',
  senderName: 'Danielle Cohen',
  senderEmail: 'danielle@example.com',
  senderPhone: '+972541234567',
  personalMessage: '',
};

function voucherReq(overrides: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({
      kind: 'voucher',
      ...BASE_GC,
      amountIls: 300,
      giftCardDesignId: 'aurora',
      personalMessage: 'Clear skies!',
      consent: validConsentBody('he'),
      ...overrides,
    }),
  });
}

function mockGiftCardClient(cartId: string, opts: { products?: unknown[]; checkoutUrl?: string; patchMock?: ReturnType<typeof vi.fn> } = {}) {
  const wixPostSpy = vi
    .spyOn(clientModule, 'wixPost')
    .mockResolvedValueOnce({ giftCardProducts: opts.products ?? [] })
    .mockResolvedValueOnce({ cart: { id: cartId } });
  if (opts.checkoutUrl !== undefined || !opts.patchMock) {
    wixPostSpy.mockResolvedValueOnce({ checkoutUrl: opts.checkoutUrl ?? `${CHECKOUT_HOST}?checkoutId=${cartId}` });
  }
  const fetchWithAuthMock = opts.patchMock ?? vi.fn().mockResolvedValue({ ok: true });
  const mockClient = { fetchWithAuth: fetchWithAuthMock } as unknown as ReturnType<typeof clientModule.createWixClient>;
  const createClientSpy = vi.spyOn(clientModule, 'createWixClient').mockReturnValue(mockClient);
  return { wixPostSpy, fetchWithAuthMock, mockClient, createClientSpy };
}

describe('Wix Gift Cards catalog & checkout integration', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'e03e8493-b29e-4681-9a76-30685ff52096');
    resetInMemoryRateLimitsForTests();
    resetWixGiftCardProductsCacheForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('resolves the exact Wix variantId for each of the 7 signature design tiers', async () => {
    vi.spyOn(clientModule, 'wixPost').mockResolvedValue({ giftCardProducts: [] });
    for (const amount of [50, 100, 200, 300, 500, 700, 1000] as const) {
      expect(await resolveWixGiftCardVariant({ amountIls: amount })).toEqual({
        productId: WIX_GIFT_CARD_PRODUCT_ID,
        variantId: WIX_GIFT_CARD_VARIANT_IDS[amount],
      });
    }
  });

  it('creates a Wix eCommerce Cart V2 with preset variantId, recipient metadata, and customerInfo PATCH prefill', async () => {
    const { wixPostSpy, fetchWithAuthMock, mockClient, createClientSpy } = mockGiftCardClient('cart-500-sunset', {
      products: [{ id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: [{ id: WIX_GIFT_CARD_VARIANT_IDS[500], price: { amount: '500' }, value: { amount: '500' } }] }],
    });

    const result = await createWixGiftCardCheckout({ ...BASE_GC, senderPhone: '+972-54-123-4567', personalMessage: 'Happy Birthday Captain!' });
    expect(createClientSpy).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ kind: 'wix', url: `${CHECKOUT_HOST}?checkoutId=cart-500-sunset`, cartId: 'cart-500-sunset', variantId: WIX_GIFT_CARD_VARIANT_IDS[500], amountIls: 500 });
    expect(wixPostSpy).toHaveBeenCalledWith(
      'https://www.wixapis.com/ecom/v2/carts',
      {
        cart: { source: { channelType: 'WEB' } },
        catalogItems: [{
          quantity: 1,
          catalogReference: {
            appId: WIX_GIFT_CARDS_APP_ID,
            catalogItemId: WIX_GIFT_CARD_PRODUCT_ID,
            options: { variantId: WIX_GIFT_CARD_VARIANT_IDS[500], recipientEmail: 'aviad@example.com', recipientName: 'Aviad Stern', senderName: 'Danielle Cohen', message: 'Happy Birthday Captain!' },
          },
        }],
      },
      { client: mockClient }
    );
    expect(fetchWithAuthMock).toHaveBeenCalledWith('https://www.wixapis.com/ecom/v2/carts/cart-500-sunset', expect.objectContaining({ method: 'PATCH' }));
    const addr = { country: 'IL', subdivision: '', postalCode: '' };
    expect(JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body))).toEqual({
      cart: {
        id: 'cart-500-sunset',
        customerInfo: { firstName: 'Danielle', lastName: 'Cohen', email: 'danielle@example.com', phone: '+972541234567' },
        deliveryInfo: { address: addr },
        paymentInfo: { billingContact: { firstName: 'Danielle', lastName: 'Cohen', phone: '+972541234567' }, billingAddress: addr },
      },
    });
  });

  it('uses customAmount and falls back to senderEmail when recipientEmail is omitted (print mode)', async () => {
    const { wixPostSpy, fetchWithAuthMock, mockClient } = mockGiftCardClient('cart-custom-400');
    const result = await createWixGiftCardCheckout({ ...BASE_GC, amountIls: 400, giftCardDesignId: undefined, recipientEmail: '', senderPhone: '054-123-4567' });

    expect(result).toMatchObject({ variantId: null, amountIls: 400 });
    expect(wixPostSpy).toHaveBeenCalledWith(
      'https://www.wixapis.com/ecom/v2/carts',
      {
        cart: { source: { channelType: 'WEB' } },
        catalogItems: [{
          quantity: 1,
          catalogReference: {
            appId: WIX_GIFT_CARDS_APP_ID,
            catalogItemId: WIX_GIFT_CARD_PRODUCT_ID,
            options: { customAmount: 400, recipientEmail: 'danielle@example.com', recipientName: 'Aviad Stern', senderName: 'Danielle Cohen' },
          },
        }],
      },
      { client: mockClient }
    );
    const patchBody = JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body));
    expect(patchBody.cart.customerInfo.phone).toBe('+972541234567');
    expect(patchBody.cart.paymentInfo.billingContact.phone).toBe('+972541234567');
  });

  it('routes POST /api/checkout voucher requests to Wix Gift Cards with consent note and rejects missing/stale consent (400)', async () => {
    const { fetchWithAuthMock } = mockGiftCardClient('cart-route-300');
    const okRes = await checkoutPost(voucherReq());
    expect(okRes.status).toBe(201);
    await expect(okRes.json()).resolves.toMatchObject({ kind: 'wix', cartId: 'cart-route-300', variantId: WIX_GIFT_CARD_VARIANT_IDS[300], amountIls: 300 });
    const note = JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body)).cart.note as string;
    expect(note).toMatch(/^Sim Dream checkout confirmation:/);
    expect(note).toContain(`consent version ${CONSENT_VERSION}`);
    expect(note).toContain(`legal documents ${LEGAL_DOCUMENT_VERSION}`);
    expect(note).toContain('page language he');

    // Flight certificate with custom boarding pass palette & hidePrice routes to Wix Stores V1 and encodes GiftCert metadata in cart.note.
    vi.restoreAllMocks();
    const certPatchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: certPatchMock,
    } as unknown as ReturnType<typeof clientModule.createWixClient>);
    vi.spyOn(clientModule, 'wixPost').mockImplementation(async (url) =>
      url.endsWith('/get-checkout-url')
        ? { checkoutUrl: `${CHECKOUT_HOST}?checkoutId=cart-cert-dusk` }
        : { cart: { id: 'cart-cert-dusk' } }
    );
    const certRes = await checkoutPost(
      voucherReq({
        amountIls: 690,
        packageId: 'pkg-captain-60',
        giftCardDesignId: undefined,
        certificateDesignId: 'dusk',
        hidePrice: true,
      })
    );
    expect(certRes.status).toBe(201);
    const certNote = JSON.parse(String((certPatchMock.mock.calls[0]?.[1] as { body: string }).body)).cart.note as string;
    expect(certNote).toMatch(/^Sim Dream checkout confirmation:/);
    expect(certNote).toContain('GiftCert[');
    expect(certNote).toContain('design=dusk');
    expect(certNote).toContain('hide=1');

    vi.restoreAllMocks();
    const wixPostSpy = vi.spyOn(clientModule, 'wixPost');
    const missingRes = await checkoutPost(voucherReq({ consent: undefined }));
    expect(missingRes.status).toBe(400);
    await expect(missingRes.json()).resolves.toMatchObject({ error: 'Invalid request.', fields: { consent: expect.any(String) } });

    const staleRes = await checkoutPost(voucherReq({ consent: { ...validConsentBody('en'), legalVersion: '2025-01-01', consentVersion: '2025-01-01.1' } }));
    expect(staleRes.status).toBe(400);
    await expect(staleRes.json()).resolves.toMatchObject({
      error: 'Invalid request.',
      fields: { 'consent.legalVersion': expect.any(String), 'consent.consentVersion': expect.any(String) },
    });
    expect(wixPostSpy).not.toHaveBeenCalled();
  });

  it('rejects invalid senderPhone/packageId (400), kind: booking (409), and malformed checkoutUrl', async () => {
    const wixPostSpy = vi.spyOn(clientModule, 'wixPost');
    await expect(createWixGiftCardCheckout({ ...BASE_GC, amountIls: 300, senderPhone: '12345' })).rejects.toMatchObject({ status: 400, code: 'invalid_phone' });
    expect(wixPostSpy).not.toHaveBeenCalled();

    const invalidPhoneRes = await checkoutPost(voucherReq({ senderPhone: '123456' }));
    expect(invalidPhoneRes.status).toBe(400);
    await expect(invalidPhoneRes.json()).resolves.toMatchObject({ code: 'invalid_phone' });

    await expect(createWixGiftCardCheckout({ ...BASE_GC, amountIls: 690, packageId: 'pkg-not-a-gift-certificate' })).rejects.toBeInstanceOf(CheckoutError);

    expect((await checkoutPost(new Request('http://localhost:3000/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'booking' }) }))).status).toBe(409);
    expect((await checkoutPost(voucherReq({ amountIls: 500, packageId: 'pkg-does-not-exist' }))).status).toBe(400);

    mockGiftCardClient('cart-bad-url', { checkoutUrl: 'not a valid url' });
    await expect(createWixGiftCardCheckout(BASE_GC)).rejects.toThrow('Wix did not return a secure checkout URL for the gift card.');
  });

  it('warns on non-consent PATCH 500, fails closed (503) on consent PATCH failure/throw, and retries senderBirthDate fallback with timeout signal', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockGiftCardClient('cart-warn-500', {
      checkoutUrl: `${CHECKOUT_HOST}?checkoutId=cart-warn-500`,
      patchMock: vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'upstream error' }),
    });
    expect((await createWixGiftCardCheckout(BASE_GC)).cartId).toBe('cart-warn-500');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[wix:gift-cards] Non-fatal customerInfo prefill error'), 500);

    // Consent PATCH 500 -> 503 without calling get-checkout-url
    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    const { wixPostSpy: c500Spy } = mockGiftCardClient('cart-consent-500', {
      patchMock: vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'upstream error' }),
    });
    await expect(
      createWixGiftCardCheckout({
        ...BASE_GC,
        consent: { rulesAccepted: true, legalVersion: LEGAL_DOCUMENT_VERSION, consentVersion: CONSENT_VERSION, language: 'en', acceptedAt: new Date().toISOString() },
      })
    ).rejects.toMatchObject({ name: 'CheckoutError', status: 503 });
    expect(c500Spy).toHaveBeenCalledTimes(2);

    // Consent PATCH network throw -> 503 via POST /api/checkout
    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    mockGiftCardClient('cart-consent-throw', { patchMock: vi.fn().mockRejectedValue(new Error('socket hang up')) });
    expect((await checkoutPost(voucherReq({ amountIls: 500 }))).status).toBe(503);

    // Unexpected non-CheckoutError TypeError -> sanitized HTTP 503 + console.error logs only error name
    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(clientModule, 'wixPost').mockResolvedValueOnce({ giftCardProducts: [] });
    vi.spyOn(clientModule, 'createWixClient').mockImplementationOnce(() => {
      throw new TypeError('internal-token-xyz');
    });
    const unexpectedRes = await checkoutPost(voucherReq({ amountIls: 500 }));
    expect(unexpectedRes.status).toBe(503);
    const unexpectedBody = await unexpectedRes.json();
    expect(unexpectedBody).toEqual({ error: 'Unable to start checkout. Please try again.' });
    expect(JSON.stringify(unexpectedBody)).not.toContain('internal-token-xyz');
    expect(errSpy).toHaveBeenCalledWith('Wix gift card checkout initialization failed', 'TypeError');
    expect(errSpy.mock.calls.flat().join(' ')).not.toContain('internal-token-xyz');

    // senderBirthDate -> fallback without extendedFields + AbortSignal timeout checks
    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const bdayPatch = vi.fn().mockResolvedValueOnce({ ok: false, status: 400, text: async () => 'unknown extended field' }).mockResolvedValueOnce({ ok: true });
    const { wixPostSpy: bdayPost, mockClient } = mockGiftCardClient('cart-bday-500', { checkoutUrl: `${CHECKOUT_HOST}?checkoutId=cart-bday-500`, patchMock: bdayPatch });

    await createWixGiftCardCheckout({ ...BASE_GC, senderPhone: '054-765-4321', senderBirthDate: '1990-05-15' });
    expect(bdayPatch).toHaveBeenCalledTimes(2);
    expect(timeoutSpy).toHaveBeenCalledWith(UPSTREAM_READ_TIMEOUT_MS);
    for (const call of bdayPatch.mock.calls) expect((call[1] as RequestInit).signal).toBeInstanceOf(AbortSignal);
    const firstPatch = JSON.parse(String((bdayPatch.mock.calls[0]?.[1] as { body: string }).body));
    expect(firstPatch.cart.extendedFields).toEqual({ namespaces: { _user_fields: { form_field: '1990-05-15' } } });
    const fallbackPatch = JSON.parse(String((bdayPatch.mock.calls[1]?.[1] as { body: string }).body));
    expect(fallbackPatch.cart.extendedFields).toBeUndefined();
    expect(fallbackPatch.cart.customerInfo.email).toBe('danielle@example.com');
    expect(fallbackPatch.cart.paymentInfo.billingAddress).toEqual({ country: 'IL', subdivision: '', postalCode: '' });
    expect(bdayPost).toHaveBeenLastCalledWith('https://www.wixapis.com/ecom/v2/carts/cart-bday-500/get-checkout-url', {}, { client: mockClient, timeoutMs: UPSTREAM_READ_TIMEOUT_MS });
  });

  it('throttles Wix Gift Card POST /api/checkout requests after 10 per client address', async () => {
    vi.spyOn(clientModule, 'wixPost').mockImplementation(async (url) =>
      url.includes('gift-cards') ? { giftCardProducts: [] } : url.endsWith('/get-checkout-url') ? { checkoutUrl: `${CHECKOUT_HOST}?checkoutId=ok` } : { cart: { id: 'cart-ok' } }
    );
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({ fetchWithAuth: vi.fn().mockResolvedValue({ ok: true }) } as unknown as ReturnType<typeof clientModule.createWixClient>);

    for (let i = 0; i < 10; i += 1) {
      expect((await checkoutPost(voucherReq({}, { 'x-forwarded-for': '198.51.100.77' }))).status).toBe(201);
    }
    const throttled = await checkoutPost(voucherReq({}, { 'x-forwarded-for': '198.51.100.77' }));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('no-store');
  });

  it('caches listWixGiftCardProducts, resolves live/fallback presets, and reconciles missing/present 850 ILS variant', async () => {
    const cacheSpy = vi.spyOn(clientModule, 'wixPost').mockResolvedValue({ giftCardProducts: [{ id: 'gc-1', name: 'SimDream Gift Card', presetVariants: [] }] });
    expect(await listWixGiftCardProducts()).toHaveLength(1);
    expect(await listWixGiftCardProducts()).toHaveLength(1);
    expect(cacheSpy).toHaveBeenCalledTimes(1);
    cacheSpy.mockRestore();

    resetWixGiftCardProductsCacheForTests();
    const resSpy = vi
      .spyOn(clientModule, 'wixPost')
      .mockResolvedValueOnce({ giftCardProducts: [{ id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: [{ id: 'live-850-uuid', price: { amount: '850' } }] }] })
      .mockResolvedValueOnce({ giftCardProducts: [] })
      .mockResolvedValueOnce({
        giftCardProducts: [
          { id: 'unrelated-card', name: 'Other Card', presetVariants: [{ id: 'wrong-v', price: { amount: '690', currency: 'ILS' } }] },
          { id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: [{ id: 'right-v', price: { amount: '690', currency: 'ILS' } }] },
        ],
      });
    expect(await resolveWixGiftCardVariant({ amountIls: 850 })).toEqual({ productId: WIX_GIFT_CARD_PRODUCT_ID, variantId: 'live-850-uuid' });
    resetWixGiftCardProductsCacheForTests();
    expect(await resolveWixGiftCardVariant({ amountIls: 850 })).toEqual({ productId: WIX_GIFT_CARD_PRODUCT_ID, variantId: WIX_GIFT_CARD_VARIANT_IDS[850] });
    resetWixGiftCardProductsCacheForTests();
    expect(await resolveWixGiftCardVariant({ amountIls: 690 })).toEqual({ productId: WIX_GIFT_CARD_PRODUCT_ID, variantId: 'right-v' });
    expect(resSpy).toHaveBeenCalledTimes(3);

    const baseVariants = GIFT_CARD_DESIGNS.filter((d) => d.amountIls !== 500).map((d) => ({
      id: d.wixVariantId,
      price: { amount: String(d.amountIls) },
    }));
    expect(reconcileGiftCardProduct([{ id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: baseVariants }])).toEqual([
      { designId: 'sunset', amountIls: 500, field: 'variant_missing', expected: WIX_GIFT_CARD_VARIANT_IDS[500], actual: 'missing' },
    ]);
    expect(reconcileGiftCardProduct([{ id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: [...baseVariants, { id: WIX_GIFT_CARD_VARIANT_IDS[500]!, price: { amount: '500' } }] }])).toEqual([]);

    // Empty product list -> product_missing; wrong variant ID -> variant_id; wrong amount -> price
    expect(reconcileGiftCardProduct([])).toEqual([
      { designId: 'product', amountIls: 0, field: 'product_missing', expected: WIX_GIFT_CARD_PRODUCT_ID, actual: 'no gift card product found' },
    ]);
    const driftedVariants = [
      ...GIFT_CARD_DESIGNS.filter((d) => d.amountIls !== 500 && d.amountIls !== 700).map((d) => ({
        id: d.wixVariantId,
        price: { amount: String(d.amountIls) },
      })),
      { id: 'drifted-500-uuid', price: { amount: '500' } },
      { id: WIX_GIFT_CARD_VARIANT_IDS[700]!, price: { amount: '715' } },
    ];
    expect(reconcileGiftCardProduct([{ id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: driftedVariants }])).toEqual([
      { designId: 'sunset', amountIls: 500, field: 'variant_id', expected: WIX_GIFT_CARD_VARIANT_IDS[500], actual: 'drifted-500-uuid' },
      { designId: 'dusk', amountIls: 700, field: 'price', expected: '700', actual: '715' },
    ]);

    // Network throw in listWixGiftCardProducts warns and returns []; giftCardDesignId non-matching custom amount falls back to null variantId
    resetWixGiftCardProductsCacheForTests();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(clientModule, 'wixPost').mockRejectedValueOnce(new Error('network down'));
    expect(await listWixGiftCardProducts()).toEqual([]);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to query Wix gift card products'), 'Error');

    vi.spyOn(clientModule, 'wixPost').mockResolvedValueOnce({ giftCardProducts: [] });
    expect(await resolveWixGiftCardVariant({ amountIls: 400, giftCardDesignId: 'sunset' })).toEqual({
      productId: WIX_GIFT_CARD_PRODUCT_ID,
      variantId: null,
    });

    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    expect(await listWixGiftCardProducts()).toEqual([]);
  });
});
