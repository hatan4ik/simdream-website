import { inflateSync } from 'node:zlib';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as checkoutPost } from '@/app/api/checkout/route';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import {
  GIFT_CERTIFICATE_PACKAGE_IDS,
  giftCertificateAmount,
  giftCertificatePackageById,
  giftCertificatePreviewCode,
  giftCertificateValidityDateYmd,
  isGiftCertificateCode,
  parseGiftCertificateCodeDuration,
} from '@/lib/catalog/gift-voucher-packages';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import * as sendgridTransport from '@/lib/sendgrid-transport';
import { CheckoutError } from '@/lib/wix/cart-v2-server';
import {
  giftCertificatePackageIdForWixProduct,
  WIX_GIFT_CERTIFICATE_PRODUCT_IDS,
  WIX_SERVICE_IDS,
  WIX_STORES_APP_ID,
} from '@/lib/wix/catalog';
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
import { encodeQrMatrix, encodeQrPngBase64, qrMatrixToSvgPath, renderQrMatrixToPng } from '@/lib/qr';
import {
  buildGiftCertificateQrUrl,
  buildGiftCertificateRedeemUrl,
  sendGiftCertificateBoardingPassEmails,
} from '@/lib/wix/gift-certificate-email';
import { resolveGiftCertificateRedeemRedirect } from '@/lib/wix/gift-certificate-redeem-route';
import {
  encodeGiftCertificateOrderNote,
  fulfillGiftCertificateOrderPaid,
  generateGiftCertificateCode,
  listMemberGiftCertificates,
  parseGiftCertificateOrderNote,
  revokeGiftCertificateOrderReversed,
  toMemberGiftCertificateVouchers,
} from '@/lib/wix/gift-certificate-fulfillment';
import * as managedAuth from '@/lib/wix/managed-app-auth';
import { WixUpstreamError } from '@/lib/wix/managed-app-auth';
import { verifyWixVoucherOrCouponCode } from '@/lib/wix/voucher-verify-server';
import { validConsentBody } from '../support/app';
import { apiRequest } from '../support/http';
import {
  createWixMockRouter,
  jsonResponse,
  makeOrderEvent,
  resetLoyaltyTestCaches,
  stubManagedWixEnv,
} from './_support/wix-mock-harness';
import { stubFetchRoutes } from './_support/fetch-stub';

const CHECKOUT_HOST = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout';
const CERT_NOW = new Date('2026-12-17T00:00:00Z');
const HMAC_SECRET = 'gift-cert-deterministic-hmac-secret-at-least-32-bytes';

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
  return apiRequest('/api/checkout', {
    method: 'POST',
    headers,
    body: {
      kind: 'voucher',
      ...BASE_GC,
      amountIls: 300,
      giftCardDesignId: 'aurora',
      personalMessage: 'Clear skies!',
      consent: validConsentBody('he'),
      ...overrides,
    },
  });
}

function mockGiftCardClient(
  cartId: string,
  opts: { products?: unknown[]; checkoutUrl?: string; patchMock?: ReturnType<typeof vi.fn> } = {}
) {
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

const stubCertEnv = () => stubManagedWixEnv({ WIX_BIRTHDAY_CLAIM_SECRET: HMAC_SECRET });
function stubSendgrid(configured: boolean) {
  vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(configured);
  return vi.spyOn(sendgridTransport, 'sendSendgridMail').mockResolvedValue(undefined);
}

function makeCertEvent(overrides: Partial<Parameters<typeof makeOrderEvent>[0]> = {}) {
  return makeOrderEvent({
    orderId: 'order-cert-1001',
    orderNumber: '10428',
    contactId: null,
    customerEmail: 'danielle@example.com',
    customerName: 'Danielle Cohen',
    orderTotalIls: 690,
    lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-captain-60']!, quantity: 1, priceIls: 690 }],
    ...overrides,
  });
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'e03e8493-b29e-4681-9a76-30685ff52096');
  resetInMemoryRateLimitsForTests();
  resetWixGiftCardProductsCacheForTests();
  resetLoyaltyTestCaches();
});

afterEach(() => {
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Wix Gift Cards catalog & checkout integration', () => {
  it('resolves the exact Wix variantId for each of the 7 signature design tiers', async () => {
    vi.spyOn(clientModule, 'wixPost').mockResolvedValue({ giftCardProducts: [] });
    for (const amount of [50, 100, 200, 300, 500, 700, 1000] as const) {
      expect(await resolveWixGiftCardVariant({ amountIls: amount })).toEqual({
        productId: WIX_GIFT_CARD_PRODUCT_ID,
        variantId: WIX_GIFT_CARD_VARIANT_IDS[amount],
      });
    }
  });

  it('creates Wix eCommerce Cart V2 for preset, custom/print-mode, and Flight Gift Certificate orders', async () => {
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
      { client: mockClient, timeoutMs: 15_000 }
    );
    const addr = { country: 'IL', subdivision: '', postalCode: '' };
    expect(JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body))).toEqual({
      cart: {
        id: 'cart-500-sunset',
        customerInfo: { firstName: 'Danielle', lastName: 'Cohen', email: 'danielle@example.com', phone: '+972541234567' },
        deliveryInfo: { address: addr },
        paymentInfo: { billingContact: { firstName: 'Danielle', lastName: 'Cohen', phone: '+972541234567' }, billingAddress: addr },
      },
    });

    // Custom amount + explicit sender-only (`print`) delivery routes confirmation to senderEmail
    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    const { wixPostSpy: customPost, fetchWithAuthMock: customPatch, mockClient: customClient } = mockGiftCardClient('cart-custom-400');
    expect(await createWixGiftCardCheckout({ ...BASE_GC, amountIls: 400, giftCardDesignId: undefined, deliveryMethod: 'print', recipientEmail: '', senderPhone: '054-123-4567' })).toMatchObject({ variantId: null, amountIls: 400 });
    expect(customPost).toHaveBeenCalledWith(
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
      { client: customClient, timeoutMs: 15_000 }
    );
    const customPatchBody = JSON.parse(String((customPatch.mock.calls[0]?.[1] as { body: string }).body));
    expect(customPatchBody.cart.customerInfo.phone).toBe('+972541234567');
    expect(customPatchBody.cart.paymentInfo.billingContact.phone).toBe('+972541234567');

    // Flight Gift Certificate routes to Wix Stores V1 product with encoded GiftCert buyerNote (with and without consent)
    vi.restoreAllMocks();
    const certPatchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({ fetchWithAuth: certPatchMock } as unknown as ReturnType<typeof clientModule.createWixClient>);
    const certPostSpy = vi.spyOn(clientModule, 'wixPost').mockImplementation(async (url) =>
      url.endsWith('/get-checkout-url') ? { checkoutUrl: 'https://checkout.wix.com/c/120' } : { cart: { id: 'cart-cert-120' } }
    );
    const certResult = await createWixGiftCardCheckout({
      ...BASE_GC, amountIls: 1200, packageId: 'pkg-grand-120', certificateDesignId: 'skyline', hidePrice: true,
      senderPhone: '+972-54-123-4567', personalMessage: 'Happy 40th!',
      consent: { language: 'he', acceptedAt: '2026-12-17T08:00:00.000Z', rulesAccepted: true, legalVersion: LEGAL_DOCUMENT_VERSION, consentVersion: CONSENT_VERSION },
    });
    expect(certResult).toEqual({ kind: 'wix', url: 'https://checkout.wix.com/c/120?lang=he', cartId: 'cart-cert-120', variantId: null, amountIls: 1200 });
    expect((certPostSpy.mock.calls[0]?.[1] as { catalogItems: Array<{ catalogReference: unknown }> }).catalogItems[0]?.catalogReference).toEqual({
      appId: WIX_STORES_APP_ID, catalogItemId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-grand-120'],
    });
    const patchedNote = JSON.parse(String((certPatchMock.mock.calls[0]?.[1] as { body: string }).body)).cart.note as string;
    expect(patchedNote).toMatch(/GiftCert\[.*pkg=pkg-grand-120.*hide=1.*\]$/);
    expect(patchedNote.length).toBeLessThanOrEqual(1_000);
    // Flight Gift Certificate (Wix Stores product) also prefills Checkout V1 shipping/billing contact
    expect(String(certPatchMock.mock.calls[1]?.[0])).toBe('https://www.wixapis.com/ecom/v1/checkouts/cart-cert-120');

    await createWixGiftCardCheckout({ amountIls: 450, packageId: 'pkg-discovery-30', recipientName: 'Avi', senderName: 'Dan', senderEmail: 'dan@example.com', senderPhone: '+972-54-123-4567' });
    const noConsentNote = JSON.parse(String((certPatchMock.mock.calls[2]?.[1] as { body: string }).body)).cart.note as string;
    expect(noConsentNote.startsWith('GiftCert[') && noConsentNote.endsWith(']')).toBe(true);
  });

  it('routes POST /api/checkout voucher & certificate requests with consent, and rejects missing/stale consent, bad inputs & malformed URLs', async () => {
    const { fetchWithAuthMock } = mockGiftCardClient('cart-route-300');
    const okRes = await checkoutPost(voucherReq());
    expect(okRes.status).toBe(201);
    expect(okRes.headers.get('cache-control')).toBe('private, no-store');
    await expect(okRes.json()).resolves.toMatchObject({ kind: 'wix', cartId: 'cart-route-300', variantId: WIX_GIFT_CARD_VARIANT_IDS[300], amountIls: 300 });
    const note = JSON.parse(String((fetchWithAuthMock.mock.calls[0]?.[1] as { body: string }).body)).cart.note as string;
    expect(note).toMatch(/^Sim Dream checkout confirmation:/);
    expect(note).toContain(`consent version ${CONSENT_VERSION}`);
    expect(note).toContain(`legal documents ${LEGAL_DOCUMENT_VERSION}`);
    expect(note).toContain('page language he');

    vi.restoreAllMocks();
    const certPatchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({ fetchWithAuth: certPatchMock } as unknown as ReturnType<typeof clientModule.createWixClient>);
    vi.spyOn(clientModule, 'wixPost').mockImplementation(async (url) =>
      url.endsWith('/get-checkout-url') ? { checkoutUrl: `${CHECKOUT_HOST}?checkoutId=cart-cert-dusk` } : { cart: { id: 'cart-cert-dusk' } }
    );
    expect((await checkoutPost(voucherReq({ amountIls: 690, packageId: 'pkg-captain-60', giftCardDesignId: undefined, certificateDesignId: 'dusk', hidePrice: true }))).status).toBe(201);
    const certNote = JSON.parse(String((certPatchMock.mock.calls[0]?.[1] as { body: string }).body)).cart.note as string;
    expect(certNote).toMatch(/^Sim Dream checkout confirmation:.*GiftCert\[.*design=dusk.*hide=1/);

    vi.restoreAllMocks();
    const wixPostSpy = vi.spyOn(clientModule, 'wixPost');
    for (const [overrides, expectedStatus, expectedMatch] of [
      [{ consent: undefined }, 400, { error: 'Invalid request.', fields: { consent: expect.any(String) } }],
      [{ consent: { ...validConsentBody('en'), legalVersion: '2025-01-01', consentVersion: '2025-01-01.1' } }, 400, { fields: { 'consent.legalVersion': expect.any(String), 'consent.consentVersion': expect.any(String) } }],
      [{ senderPhone: '123456' }, 400, { code: 'invalid_phone' }],
      [{ amountIls: 500, packageId: 'pkg-does-not-exist' }, 400, {}],
      [{ deliveryMethod: 'direct', recipientEmail: '' }, 400, { fields: { recipientEmail: expect.any(String) } }],
      [{ deliveryMethod: 'direct', recipientEmail: 'not-an-email' }, 400, { fields: { recipientEmail: expect.any(String) } }],
    ] as const) {
      const res = await checkoutPost(voucherReq(overrides));
      expect(res.status).toBe(expectedStatus);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      await expect(res.json()).resolves.toMatchObject(expectedMatch);
    }
    await expect(createWixGiftCardCheckout({ ...BASE_GC, deliveryMethod: 'direct', recipientEmail: '' })).rejects.toMatchObject({ status: 400, code: 'invalid_recipient_email' });
    await expect(createWixGiftCardCheckout({ ...BASE_GC, deliveryMethod: 'direct', recipientEmail: 'bad' })).rejects.toMatchObject({ status: 400, code: 'invalid_recipient_email' });
    await expect(createWixGiftCardCheckout({ ...BASE_GC, recipientEmail: '' })).rejects.toMatchObject({ status: 400, code: 'invalid_recipient_email' });
    await expect(createWixGiftCardCheckout({ ...BASE_GC, packageId: 'pkg-captain-60', amountIls: 690, deliveryMethod: 'direct', recipientEmail: '' })).rejects.toMatchObject({ status: 400, code: 'invalid_recipient_email' });
    await expect(createWixGiftCardCheckout({ ...BASE_GC, amountIls: 300, senderPhone: '12345' })).rejects.toMatchObject({ status: 400, code: 'invalid_phone' });
    await expect(createWixGiftCardCheckout({ ...BASE_GC, amountIls: 690, packageId: 'pkg-not-a-gift-certificate' })).rejects.toBeInstanceOf(CheckoutError);
    const bookingRefused = await checkoutPost(apiRequest('/api/checkout', { body: { kind: 'booking' } }));
    expect(bookingRefused.status).toBe(409);
    expect(bookingRefused.headers.get('cache-control')).toBe('private, no-store');
    expect(wixPostSpy).not.toHaveBeenCalled();

    mockGiftCardClient('cart-bad-url', { checkoutUrl: 'not a valid url' });
    await expect(createWixGiftCardCheckout(BASE_GC)).rejects.toThrow('Wix did not return a secure checkout URL for the gift card.');
  });

  it('warns on non-consent PATCH 500, fails closed (503) on consent/unexpected failures, retries senderBirthDate fallback with timeout, and rate-limits after 10', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockGiftCardClient('cart-warn-500', { checkoutUrl: `${CHECKOUT_HOST}?checkoutId=cart-warn-500`, patchMock: vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'upstream error' }) });
    expect((await createWixGiftCardCheckout(BASE_GC)).cartId).toBe('cart-warn-500');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[wix:gift-cards] Non-fatal customerInfo prefill error'), 500);

    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    const { wixPostSpy: c500Spy } = mockGiftCardClient('cart-consent-500', { patchMock: vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'upstream error' }) });
    await expect(
      createWixGiftCardCheckout({ ...BASE_GC, consent: { rulesAccepted: true, legalVersion: LEGAL_DOCUMENT_VERSION, consentVersion: CONSENT_VERSION, language: 'en', acceptedAt: new Date().toISOString() } })
    ).rejects.toMatchObject({ name: 'CheckoutError', status: 503 });
    expect(c500Spy).toHaveBeenCalledTimes(2);

    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    mockGiftCardClient('cart-consent-throw', { patchMock: vi.fn().mockRejectedValue(new Error('socket hang up')) });
    expect((await checkoutPost(voucherReq({ amountIls: 500 }))).status).toBe(503);

    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(clientModule, 'wixPost').mockResolvedValueOnce({ giftCardProducts: [] });
    vi.spyOn(clientModule, 'createWixClient').mockImplementationOnce(() => { throw new TypeError('internal-token-xyz'); });
    const unexpectedRes = await checkoutPost(voucherReq({ amountIls: 500 }));
    expect(unexpectedRes.status).toBe(503);
    expect(unexpectedRes.headers.get('cache-control')).toBe('private, no-store');
    const unexpectedBody = await unexpectedRes.json();
    expect(unexpectedBody).toEqual({ error: 'Unable to start checkout. Please try again.' });
    expect(JSON.stringify(unexpectedBody)).not.toContain('internal-token-xyz');
    expect(errSpy).toHaveBeenCalledWith('Wix gift card checkout initialization failed', 'TypeError');
    expect(errSpy.mock.calls.flat().join(' ')).not.toContain('internal-token-xyz');

    vi.restoreAllMocks();
    resetWixGiftCardProductsCacheForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const bdayPatch = vi.fn().mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, status: 428, text: async () => 'DATA_EXTENSION_UPDATE_FAILED' });
    const { wixPostSpy: bdayPost, mockClient } = mockGiftCardClient('cart-bday-500', { checkoutUrl: `${CHECKOUT_HOST}?checkoutId=cart-bday-500`, patchMock: bdayPatch });
    await createWixGiftCardCheckout({ ...BASE_GC, senderPhone: '054-765-4321', senderBirthDate: '1990-05-15' });
    expect(bdayPatch).toHaveBeenCalledTimes(2);
    expect(timeoutSpy).toHaveBeenCalledWith(UPSTREAM_READ_TIMEOUT_MS);
    for (const call of bdayPatch.mock.calls) expect((call[1] as RequestInit).signal).toBeInstanceOf(AbortSignal);
    // Base customerInfo/IL PATCH runs first (always 200 without extendedFields); extendedFields follows best-effort
    const firstPatch = JSON.parse(String((bdayPatch.mock.calls[0]?.[1] as { body: string }).body));
    expect(firstPatch.cart.extendedFields).toBeUndefined();
    expect(firstPatch.cart.customerInfo.email).toBe('danielle@example.com');
    expect(JSON.parse(String((bdayPatch.mock.calls[1]?.[1] as { body: string }).body)).cart.extendedFields).toEqual({ namespaces: { _user_fields: { form_field: '1990-05-15' } } });
    expect(bdayPost).toHaveBeenLastCalledWith('https://www.wixapis.com/ecom/v2/carts/cart-bday-500/get-checkout-url', {}, { client: mockClient, timeoutMs: UPSTREAM_READ_TIMEOUT_MS });

    // Invalid 400 requests do not consume checkout quota; valid per-IP cap matches bookings (30/10m, 31st -> 429 + no-store)
    vi.restoreAllMocks();
    resetInMemoryRateLimitsForTests();
    vi.spyOn(clientModule, 'wixPost').mockImplementation(async (url) =>
      url.includes('gift-cards') ? { giftCardProducts: [] } : url.endsWith('/get-checkout-url') ? { checkoutUrl: `${CHECKOUT_HOST}?checkoutId=ok` } : { cart: { id: 'cart-ok' } }
    );
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({ fetchWithAuth: vi.fn().mockResolvedValue({ ok: true }) } as unknown as ReturnType<typeof clientModule.createWixClient>);
    for (let i = 0; i < 5; i += 1) expect((await checkoutPost(voucherReq({ senderEmail: 'not-an-email' }, { 'x-forwarded-for': '198.51.100.77' }))).status).toBe(400);
    for (let i = 0; i < 30; i += 1) expect((await checkoutPost(voucherReq({}, { 'x-forwarded-for': '198.51.100.77' }))).status).toBe(201);
    const throttled = await checkoutPost(voucherReq({}, { 'x-forwarded-for': '198.51.100.77' }));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('private, no-store');
  });

  it('caches listWixGiftCardProducts, resolves live/fallback presets, and reconciles drifted/missing variants', async () => {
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

    const baseVariants = GIFT_CARD_DESIGNS.filter((d) => d.amountIls !== 500).map((d) => ({ id: d.wixVariantId, price: { amount: String(d.amountIls) } }));
    expect(reconcileGiftCardProduct([{ id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: baseVariants }])).toEqual([
      { designId: 'sunset', amountIls: 500, field: 'variant_missing', expected: WIX_GIFT_CARD_VARIANT_IDS[500], actual: 'missing' },
    ]);
    expect(reconcileGiftCardProduct([{ id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: [...baseVariants, { id: WIX_GIFT_CARD_VARIANT_IDS[500]!, price: { amount: '500' } }] }])).toEqual([]);
    expect(reconcileGiftCardProduct([])).toEqual([
      { designId: 'product', amountIls: 0, field: 'product_missing', expected: WIX_GIFT_CARD_PRODUCT_ID, actual: 'no gift card product found' },
    ]);
    const drifted = [
      ...GIFT_CARD_DESIGNS.filter((d) => d.amountIls !== 500 && d.amountIls !== 700).map((d) => ({ id: d.wixVariantId, price: { amount: String(d.amountIls) } })),
      { id: 'drifted-500-uuid', price: { amount: '500' } },
      { id: WIX_GIFT_CARD_VARIANT_IDS[700]!, price: { amount: '715' } },
    ];
    expect(reconcileGiftCardProduct([{ id: WIX_GIFT_CARD_PRODUCT_ID, name: 'SimDream Gift Card', presetVariants: drifted }])).toEqual([
      { designId: 'sunset', amountIls: 500, field: 'variant_id', expected: WIX_GIFT_CARD_VARIANT_IDS[500], actual: 'drifted-500-uuid' },
      { designId: 'dusk', amountIls: 700, field: 'price', expected: '700', actual: '715' },
    ]);

    resetWixGiftCardProductsCacheForTests();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(clientModule, 'wixPost').mockRejectedValueOnce(new Error('network down'));
    expect(await listWixGiftCardProducts()).toEqual([]);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to query Wix gift card products'), 'Error');

    vi.spyOn(clientModule, 'wixPost').mockResolvedValueOnce({ giftCardProducts: [] });
    expect(await resolveWixGiftCardVariant({ amountIls: 400, giftCardDesignId: 'sunset' })).toEqual({ productId: WIX_GIFT_CARD_PRODUCT_ID, variantId: null });
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    expect(await listWixGiftCardProducts()).toEqual([]);
  });
});

describe('Flight Gift Certificate (Wix Coupons V2) lifecycle', () => {
  it('locks the 4 recreational packages, SDGC helpers, canonical 1-click redeem URLs, and multilingual buyerNote budgets', () => {
    expect(GIFT_CERTIFICATE_PACKAGE_IDS).toEqual(['pkg-discovery-30', 'pkg-captain-60', 'pkg-ultimate-90', 'pkg-grand-120']);
    expect(GIFT_CERTIFICATE_PACKAGE_IDS.map((id) => giftCertificateAmount(giftCertificatePackageById(id)!))).toEqual([450, 690, 890, 1200]);
    expect([giftCertificatePreviewCode(30), giftCertificatePreviewCode(120), giftCertificatePreviewCode(undefined)]).toEqual([
      'SDGC-30-PREVIEW', 'SDGC-120-PREVIEW', 'SDGC-60-PREVIEW',
    ]);
    const code = generateGiftCertificateCode(120);
    expect(code).toMatch(/^SDGC-120-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/);
    expect(isGiftCertificateCode(code)).toBe(true);
    expect(parseGiftCertificateCodeDuration(code)).toBe(120);
    expect(parseGiftCertificateCodeDuration('WINGMAN-ABCD1234')).toBeNull();
    expect(giftCertificatePackageIdForWixProduct(WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-grand-120']!)).toBe('pkg-grand-120');
    expect(giftCertificateValidityDateYmd(new Date('2026-12-17T10:00:00Z'))).toBe('2028-12-17');
    expect(giftCertificateValidityDateYmd(new Date('2028-02-29T10:00:00Z'))).toBe('2030-02-28');
    expect(giftCertificateValidityDateYmd(new Date('2026-12-17T22:30:00Z'))).toBe('2028-12-18');

    for (const [packageId, language, expected] of [
      ['pkg-discovery-30', undefined, 'https://www.simdream.co.il/book?package=discovery-30&code=SDGC-30-ABCD2345'],
      ['pkg-captain-60', 'he', 'https://www.simdream.co.il/book?package=captains-command-60&code=SDGC-60-ABCD2345'],
      ['pkg-ultimate-90', 'ru', 'https://www.simdream.co.il/ru/book?package=ultimate-aviator-90&code=SDGC-90-ABCD2345'],
      ['pkg-ultimate-90', 'ar', 'https://www.simdream.co.il/ar/book?package=ultimate-aviator-90&code=SDGC-90-ABCD2345'],
      ['pkg-grand-120', 'en', 'https://www.simdream.co.il/en/book?package=grand-odyssey-120&code=SDGC-120-ABCD2345'],
      ['custom-unknown', 'xx', 'https://www.simdream.co.il/book?package=custom-unknown&code=SDGC-60-ABCD2345'],
    ] as const) {
      const sampleCode = expected.split('code=')[1]!;
      expect(buildGiftCertificateRedeemUrl({ packageId, code: sampleCode, language })).toBe(expected);
    }

    // Full round-trip + 200-char Hebrew, Arabic & Russian personalMessage stay within maxLength, end with ], preserve essential fields
    const fullNote = encodeGiftCertificateOrderNote({
      packageId: 'pkg-grand-120', designId: 'aurora', hidePrice: true, language: 'he',
      recipientName: 'Aviad Stern', recipientEmail: 'aviad@example.com', senderName: 'Danielle Cohen', senderEmail: 'danielle@example.com', personalMessage: 'Clear for takeoff!',
    });
    expect(parseGiftCertificateOrderNote(`Consent v2026 | ${fullNote}`)).toEqual({
      packageId: 'pkg-grand-120', designId: 'aurora', hidePrice: true, language: 'he',
      recipientName: 'Aviad Stern', recipientEmail: 'aviad@example.com', senderName: 'Danielle Cohen', senderEmail: 'danielle@example.com', personalMessage: 'Clear for takeoff!',
    });

    for (const [lang, msg] of [
      ['he', 'טיסה מהנה ובטוחה בסימולטור בואינג 737 מקס בתל אביב! '.repeat(5).slice(0, 200)],
      ['ar', 'رحلة سعيدة ومميزة في محاكي الطيران بوينغ 737 ماكس في تل أبيب! '.repeat(4).slice(0, 200)],
      ['ru', 'Приятного и незабываемого полёта на тренажёре Boeing 737 MAX в Тель-Авиве! '.repeat(4).slice(0, 200)],
    ] as const) {
      const encoded = encodeGiftCertificateOrderNote({
        packageId: 'pkg-grand-120', designId: 'aurora', hidePrice: true, language: lang,
        recipientName: 'Aviad Stern', recipientEmail: 'Aviad@Example.COM', senderName: 'Danielle Cohen', senderEmail: 'Danielle@Example.COM', personalMessage: msg,
      }, 420);
      expect(encoded.length).toBeLessThanOrEqual(420);
      expect(encoded.endsWith(']')).toBe(true);
      expect(parseGiftCertificateOrderNote(`Consent | ${encoded}`)).toMatchObject({
        packageId: 'pkg-grand-120', designId: 'aurora', hidePrice: true, language: lang,
        recipientEmail: 'Aviad@Example.COM', senderEmail: 'Danielle@Example.COM',
      });
    }

    // Legacy truncated buyerNote without `]` & ultra-tight budget still parse essential fields; empty/plain return null
    expect(parseGiftCertificateOrderNote('Consent | GiftCert[pkg=pkg-ultimate-90&hide=1&toEmail=pilot%40example.com&msg=Hello')).toMatchObject({
      packageId: 'pkg-ultimate-90', hidePrice: true, recipientEmail: 'pilot@example.com', personalMessage: 'Hello',
    });
    const tinyNote = encodeGiftCertificateOrderNote({ packageId: 'pkg-captain-60', designId: 'aurora', hidePrice: false, language: 'ar', recipientName: 'محمد عبدالله الطيار المحترف جداً', recipientEmail: 'p@e.com', senderName: 'أحمد محمود العائلة الكريمة جداً', senderEmail: 'b@e.com', personalMessage: 'رحلة سعيدة!' }, 115);
    const ultraTight = encodeGiftCertificateOrderNote({ packageId: 'pkg-captain-60', designId: 'skyline', hidePrice: false, language: 'he', recipientName: 'Short', senderName: 'Sender', personalMessage: 'Msg' }, 30);
    expect(tinyNote.endsWith(']') && ultraTight.endsWith(']')).toBe(true);
    expect(parseGiftCertificateOrderNote(tinyNote)?.packageId).toBe('pkg-captain-60');
    expect(parseGiftCertificateOrderNote(ultraTight)?.packageId).toBe('pkg-captain-60');
    expect(parseGiftCertificateOrderNote(undefined)).toBeNull();
    expect(parseGiftCertificateOrderNote('plain note without token')).toBeNull();
  });

  it('mints 100%-off package-scoped coupons, ignores forged buyerNote pkg, stays idempotent on retry, and revokes on ORDER_REVERSED', async () => {
    stubCertEnv();
    let couponSeq = 0;
    const wix = createWixMockRouter({
      inMemoryCms: true,
      couponsCreate: () => ({ id: `wix-coupon-uuid-${++couponSeq}` }),
      routes: [{ match: /\/stores\/v2\/coupons\/wix-coupon-uuid-/, method: 'PATCH', handle: {} }],
    });
    const mailSpy = stubSendgrid(true);

    const paidEvent = makeCertEvent({
      buyerNote: encodeGiftCertificateOrderNote({
        packageId: 'pkg-captain-60', designId: 'skyline', hidePrice: true, language: 'en',
        recipientName: 'Aviad Stern', recipientEmail: 'aviad@example.com', senderName: 'Danielle Cohen', senderEmail: 'danielle@example.com', personalMessage: 'Clear skies!',
      }),
    });

    const first = await fulfillGiftCertificateOrderPaid(paidEvent, CERT_NOW);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ alreadyIssued: false, couponId: 'wix-coupon-uuid-1', emailDelivered: true });
    expect(first[0]?.code).toMatch(/^SDGC-60-/);
    expect(wix.bodiesFor('/stores/v2/coupons', 'POST')[0]).toMatchObject({
      specification: {
        active: true, percentOffRate: 100, usageLimit: 1, limitedToOneItem: true,
        scope: { namespace: 'bookings', group: { name: 'service', entityId: WIX_SERVICE_IDS['pkg-captain-60'] } },
      },
    });
    expect(mailSpy).toHaveBeenCalledTimes(2);
    expect(mailSpy.mock.calls[0]?.[0].to).toBe('aviad@example.com');
    expect(mailSpy.mock.calls[0]?.[0].text).not.toContain('₪690');
    const qrUrl = buildGiftCertificateQrUrl({ code: first[0]!.code, language: 'en' });
    const redeemUrl = buildGiftCertificateRedeemUrl({ packageId: 'pkg-captain-60', code: first[0]!.code, language: 'en' });
    expect(mailSpy.mock.calls[0]?.[0].text).toContain(qrUrl);
    expect(mailSpy.mock.calls[0]?.[0].text).toContain(redeemUrl);
    expect(mailSpy.mock.calls[0]?.[0].html).not.toContain('cid:simdream-gift-qr');
    expect(mailSpy.mock.calls[0]?.[0].html).toContain(qrUrl);
    expect(mailSpy.mock.calls[0]?.[0].attachments).toEqual([]);
    expect(mailSpy.mock.calls[1]?.[0].to).toBe('danielle@example.com');

    // Retry is 100% idempotent (0 duplicate coupons or emails)
    const retry = await fulfillGiftCertificateOrderPaid(paidEvent, new Date('2026-12-17T00:05:00Z'));
    expect(retry[0]).toMatchObject({ alreadyIssued: true, code: first[0]!.code, emailDelivered: false });
    expect(wix.callsFor('/stores/v2/coupons', 'POST')).toHaveLength(1);
    expect(mailSpy).toHaveBeenCalledTimes(2);

    // Forged `pkg=pkg-pro-120` in buyerNote MUST be ignored in favor of authoritative Wix paid item.serviceId (30m);
    // authoritative event.customerEmail MUST override tampered meta.senderEmail, and malformed meta.recipientEmail MUST fall back to senderEmail.
    const forgedEvent = makeCertEvent({
      orderId: 'order-forged-1',
      orderTotalIls: 450,
      customerEmail: 'real-buyer@example.com',
      buyerNote: 'GiftCert[pkg=pkg-pro-120&hide=0&fromEmail=spoofed%40evil.example&toEmail=not-a-valid-email]',
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-discovery-30']!, quantity: 1, priceIls: 450 }],
    });
    const mailCountBeforeForged = mailSpy.mock.calls.length;
    const forged = await fulfillGiftCertificateOrderPaid(forgedEvent, CERT_NOW);
    expect(forged[0]?.packageId).toBe('pkg-discovery-30');
    expect(forged[0]?.code).toMatch(/^SDGC-30-/);
    expect(wix.bodiesFor('/stores/v2/coupons', 'POST')[1]).toMatchObject({
      specification: { scope: { namespace: 'bookings', group: { name: 'service', entityId: WIX_SERVICE_IDS['pkg-discovery-30'] } } },
    });
    expect(mailSpy.mock.calls.length).toBe(mailCountBeforeForged + 1);
    expect(mailSpy.mock.calls[mailCountBeforeForged]?.[0].to).toBe('real-buyer@example.com');
    expect(wix.cmsStore.find((r) => r.id === 'giftcert_order-forged-1_0_0')?.data).toMatchObject({
      customerEmail: 'real-buyer@example.com',
    });
    expect(wix.cmsStore.find((r) => r.id === 'giftcert_order-forged-1_0_0')?.data.referrerEmail).toBeUndefined();

    // Missing event.customerEmail safely falls back to valid meta.senderEmail
    const fallbackSenderRes = await fulfillGiftCertificateOrderPaid(makeCertEvent({
      orderId: 'order-fallback-sender',
      customerEmail: undefined,
      buyerNote: 'GiftCert[pkg=pkg-discovery-30&hide=0&fromEmail=fallback-buyer%40example.com]',
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-discovery-30']!, quantity: 1, priceIls: 450 }],
    }), CERT_NOW);
    expect(fallbackSenderRes[0]?.emailDelivered).toBe(true);
    expect(wix.cmsStore.find((r) => r.id === 'giftcert_order-fallback-sender_0_0')?.data).toMatchObject({
      customerEmail: 'fallback-buyer@example.com',
    });

    // ORDER_REVERSED deactivates unused coupon and marks ledger REVERSED
    expect(await revokeGiftCertificateOrderReversed({ ...paidEvent, eventType: 'order_refunded' })).toBe(1);
    expect(wix.callsFor('/stores/v2/coupons/wix-coupon-uuid-1', 'PATCH')[0]?.body).toEqual({
      fieldMask: { paths: ['active'] },
      specification: { active: false },
    });
    expect(wix.cmsStore.find((r) => r.id === 'giftcert_order-cert-1001_0_0')?.data.status).toBe('REVERSED');
  });

  it('handles multi-qty (2 & clamped 15->10), multi-line (30m+120m), partial-retry idempotency, and non-cert/unconfigured short-circuits', async () => {
    // 1. Unconfigured Wix & non-certificate orders short-circuit with 0 CMS calls
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');
    const unconfWix = createWixMockRouter({ inMemoryCms: true });
    expect(await fulfillGiftCertificateOrderPaid(makeCertEvent(), CERT_NOW)).toEqual([]);
    expect(await revokeGiftCertificateOrderReversed(makeCertEvent())).toBe(0);
    expect(await listMemberGiftCertificates({ contactId: 'c-1', email: 'buyer@example.com' })).toEqual([]);
    expect(unconfWix.calls).toHaveLength(0);

    stubCertEnv();
    const nonCertWix = createWixMockRouter({ inMemoryCms: true });
    expect(await fulfillGiftCertificateOrderPaid(makeCertEvent({ lineItems: [{ serviceId: WIX_SERVICE_IDS['pkg-captain-60']!, quantity: 1, priceIls: 690 }] }), CERT_NOW)).toEqual([]);
    expect(await fulfillGiftCertificateOrderPaid(makeCertEvent({ lineItems: [] }), CERT_NOW)).toEqual([]);
    expect(nonCertWix.callsFor('/wix-data/')).toHaveLength(0);

    // 2. Multi-qty (quantity: 2) + partial failure on unit 1 -> retry skips unit 0 and mints only unit 1
    const mailSpy = stubSendgrid(true);
    let postAttempt = 0;
    const partialWix = createWixMockRouter({
      inMemoryCms: true,
      couponsCreate: () => {
        postAttempt += 1;
        if (postAttempt === 2) return new Response('transient 500', { status: 500 });
        return { id: `cpn-qty-${postAttempt}` };
      },
    });
    const qty2Event = makeCertEvent({
      orderId: 'ord-qty-2',
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-captain-60']!, quantity: 2, priceIls: 690 }],
    });
    await expect(fulfillGiftCertificateOrderPaid(qty2Event, CERT_NOW)).rejects.toMatchObject({ status: 500 });
    expect(partialWix.cmsStore).toHaveLength(2);
    expect(String(partialWix.cmsStore[1]?.data.notes)).toContain('mintFailedAt:');
    expect(mailSpy).toHaveBeenCalledTimes(1);

    const retryQty2 = await fulfillGiftCertificateOrderPaid(qty2Event, CERT_NOW);
    expect(retryQty2).toHaveLength(2);
    expect(retryQty2[0]).toMatchObject({ alreadyIssued: true, couponId: 'cpn-qty-1', emailDelivered: false });
    expect(retryQty2[1]).toMatchObject({ alreadyIssued: false, couponId: 'cpn-qty-3', emailDelivered: true });
    expect(retryQty2[0]!.code).not.toBe(retryQty2[1]!.code);
    expect(partialWix.callsFor('/stores/v2/coupons', 'POST')).toHaveLength(3); // 1 ok + 1 failed + 1 retry
    expect(mailSpy).toHaveBeenCalledTimes(2); // unit 0 NOT re-emailed

    // 2b. Claim-before-mint race: a 409 conflict on ledger insert never calls POST /stores/v2/coupons
    const raceWix = createWixMockRouter({
      inMemoryCms: true,
      cmsInsert: () => jsonResponse({ message: 'Item already exists', details: { applicationError: { code: 'WDE0074' } } }, 409),
      cmsQuery: (call) => {
        const calls = raceWix.callsFor('/wix-data/v2/items/query', 'POST');
        if (calls.length === 1) return { dataItems: [] };
        void call;
        return {
          dataItems: [{
            id: 'giftcert_ord-race_0_0',
            data: {
              instrumentKind: 'GIFT_CERTIFICATE',
              status: 'ISSUED',
              orderId: 'ord-race',
              code: 'SDGC-60-RACE2345',
              notes: `couponId:cpn-winner;pkg:pkg-captain-60;dur:60;expiresAt:2028-12-31T00:00:00.000Z;emailClaimedAt:${CERT_NOW.getTime()};emailSent:1`,
            },
          }],
        };
      },
    });
    const raceRes = await fulfillGiftCertificateOrderPaid(makeCertEvent({ orderId: 'ord-race' }), CERT_NOW);
    expect(raceWix.callsFor('/stores/v2/coupons', 'POST')).toHaveLength(0);
    expect(raceRes[0]).toMatchObject({ alreadyIssued: true, code: 'SDGC-60-RACE2345', couponId: 'cpn-winner' });

    // 3. Multi-line order (30m + 120m), bulk qty 15 (all 15 issued), & clamping quantity: 105 -> 100 with error log
    stubSendgrid(false);
    let multiSeq = 0;
    const multiWix = createWixMockRouter({ inMemoryCms: true, couponsCreate: () => ({ id: `cpn-m-${++multiSeq}` }) });
    const multiLine = await fulfillGiftCertificateOrderPaid(makeCertEvent({
      orderId: 'ord-multiline',
      lineItems: [
        { serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-discovery-30']!, quantity: 1, priceIls: 450 },
        { serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-grand-120']!, quantity: 1, priceIls: 1200 },
      ],
    }), CERT_NOW);
    expect(multiLine.map((r) => [r.packageId, r.code.slice(0, 8)])).toEqual([
      ['pkg-discovery-30', 'SDGC-30-'],
      ['pkg-grand-120', 'SDGC-120'],
    ]);

    const bulk15 = await fulfillGiftCertificateOrderPaid(makeCertEvent({
      orderId: 'ord-bulk-15',
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-discovery-30']!, quantity: 15, priceIls: 450 }],
    }), CERT_NOW);
    expect(bulk15).toHaveLength(15);
    expect(new Set(bulk15.map((r) => r.code)).size).toBe(15);
    expect(multiWix.callsFor('/stores/v2/coupons', 'POST')).toHaveLength(17);

    const qtyCapErrSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const clamped105 = await fulfillGiftCertificateOrderPaid(makeCertEvent({
      orderId: 'ord-clamp-105',
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-discovery-30']!, quantity: 105, priceIls: 450 }],
    }), CERT_NOW);
    expect(clamped105).toHaveLength(100);
    expect(qtyCapErrSpy).toHaveBeenCalledWith(
      '[gift-cert] Line item quantity exceeded cap',
      expect.objectContaining({ orderId: 'ord-clamp-105', rawQuantity: 105, cap: 100 })
    );
    qtyCapErrSpy.mockRestore();
  });

  it('derives deterministic HMAC codes, recovers 409/400 duplicates, enforces 50-char name cap, and throws on non-duplicate/502/CMS/ledger errors', async () => {
    stubCertEnv();
    stubSendgrid(false);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Same (orderId, lineIdx, unitIdx) produces identical deterministic SDGC-* code across isolated retries
    const detEvent = makeCertEvent({ orderId: 'ord-det-1', orderNumber: '999999999999999999999999999999999999' });
    const seenDetCodes: string[] = [];
    for (let run = 0; run < 2; run++) {
      createWixMockRouter({
        inMemoryCms: true,
        couponsCreate: (c) => {
          const spec = (c.body as { specification: { name: string; code: string } }).specification;
          expect(spec.name.length).toBeLessThanOrEqual(50);
          seenDetCodes.push(spec.code);
          return { id: `cpn-det-${run}` };
        },
      });
      await fulfillGiftCertificateOrderPaid(detEvent, CERT_NOW);
    }
    expect(seenDetCodes[0]).toBe(seenDetCodes[1]);

    // 409 duplicate recovers existing couponId via /stores/v2/coupons/query; recipient fail -> NO buyer confirmation, throws 503 after persisting ledger -> retry reuses coupon, sends both emails & stamps emailSent:1 -> 3rd skips SendGrid
    const mailSpy = stubSendgrid(true).mockRejectedValueOnce(new Error('SendGrid 503')).mockResolvedValue(undefined);
    let mintedCode = '';
    const recWix = createWixMockRouter({
      inMemoryCms: true,
      couponsCreate: (c) => {
        mintedCode = (c.body as { specification: { code: string } }).specification.code;
        return new Response('duplicate code', { status: 409 });
      },
      couponsQuery: () => ({ coupons: [{ id: 'recovered-cpn-1', specification: { code: mintedCode, tags: ['gift-certificate', 'order:ord-rec-1'] } }] }),
    });
    const recEvent = makeCertEvent({
      orderId: 'ord-rec-1', customerEmail: 'BUYER@Example.COM',
      buyerNote: encodeGiftCertificateOrderNote({ packageId: 'pkg-discovery-30', designId: 'skyline', hidePrice: false, recipientName: 'Pilot', recipientEmail: 'PILOT@Example.COM', senderName: 'Buyer', senderEmail: 'BUYER@Example.COM' }),
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-discovery-30']!, quantity: 1, priceIls: 450 }],
    });
    await expect(fulfillGiftCertificateOrderPaid(recEvent, CERT_NOW)).rejects.toMatchObject({ status: 503 });
    expect(mailSpy).toHaveBeenCalledTimes(1); // recipient threw -> buyer confirmation receipt MUST NOT be sent
    expect(mailSpy.mock.calls[0]?.[0].to).toBe('pilot@example.com');
    expect(recWix.cmsStore[0]?.data).toMatchObject({ customerEmail: 'pilot@example.com', referrerEmail: 'buyer@example.com' });
    expect(String(recWix.cmsStore[0]?.data.notes)).toContain('couponId:recovered-cpn-1');
    expect(String(recWix.cmsStore[0]?.data.notes)).not.toContain('emailSent:1');

    // Retry while SendGrid still fails MUST also throw 503 without re-minting coupon
    mailSpy.mockRejectedValueOnce(new Error('SendGrid still 503'));
    await expect(fulfillGiftCertificateOrderPaid(recEvent, new Date('2026-12-17T00:02:00Z'))).rejects.toMatchObject({ status: 503 });
    expect(recWix.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(1); // reused existing coupon

    // Retry when SendGrid recovers -> sends recipient Boarding Pass + buyer confirmation and stamps emailSent:1 preserving couponId
    const secondRec = await fulfillGiftCertificateOrderPaid(recEvent, new Date('2026-12-17T00:05:00Z'));
    expect(secondRec[0]).toMatchObject({ couponId: 'recovered-cpn-1', alreadyIssued: true, emailDelivered: true });
    expect(recWix.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(1);
    expect(mailSpy).toHaveBeenCalledTimes(4); // 1 fail + 1 retry fail + recipient + buyer receipt
    expect(mailSpy.mock.calls[2]?.[0].to).toBe('pilot@example.com');
    expect(mailSpy.mock.calls[3]?.[0].to).toBe('buyer@example.com');
    const retryNotes = String(recWix.cmsStore[0]?.data.notes);
    expect(retryNotes).toContain('emailSent:1');
    expect(retryNotes.split('couponId:recovered-cpn-1')).toHaveLength(2);
    const callsBeforeThird = mailSpy.mock.calls.length;
    expect((await fulfillGiftCertificateOrderPaid(recEvent, new Date('2026-12-17T00:10:00Z')))[0]).toMatchObject({ alreadyIssued: true, emailDelivered: false });
    expect(mailSpy.mock.calls.length).toBe(callsBeforeThird);

    // Fix #2 regression: transient 500 on POST /wix-data/v2/items/query right before emailSent:1 save MUST still retain couponId + pkg + dur + expiresAt + emailSent:1
    const warnSpyFix2 = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    stubSendgrid(true);
    let insertCalls = 0;
    let saveCalls = 0;
    let savedNotesAfterEmail = '';
    createWixMockRouter({
      couponsCreate: { id: 'cpn-keep-notes-1' },
      cmsQuery: () => (insertCalls >= 1 ? jsonResponse({ error: 'transient query 500' }, 500) : jsonResponse({ dataItems: [] })),
      cmsInsert: (c) => {
        insertCalls += 1;
        const data = (c.body as { dataItem: { data: Record<string, unknown> } }).dataItem.data;
        return { dataItem: { id: 'giftcert_ord-keep-notes_0_0', data } };
      },
      cmsSave: (c) => {
        saveCalls += 1;
        const data = (c.body as { dataItem: { data: Record<string, unknown> } }).dataItem.data;
        savedNotesAfterEmail = String(data.notes ?? '');
        return { dataItem: { id: 'giftcert_ord-keep-notes_0_0', data } };
      },
    });
    const keepNotesRes = await fulfillGiftCertificateOrderPaid(makeCertEvent({ orderId: 'ord-keep-notes' }), CERT_NOW);
    expect(keepNotesRes[0]).toMatchObject({ couponId: 'cpn-keep-notes-1', emailDelivered: true });
    expect([insertCalls, saveCalls]).toEqual([1, 2]);
    expect(savedNotesAfterEmail).toContain('couponId:cpn-keep-notes-1');
    expect(savedNotesAfterEmail).toContain('pkg:pkg-captain-60');
    expect(savedNotesAfterEmail).toContain('dur:60');
    expect(savedNotesAfterEmail).toContain('expiresAt:');
    expect(savedNotesAfterEmail).toContain('emailSent:1');
    warnSpyFix2.mockRestore();

    // #3 & #14: concurrent duplicate webhook isolates deduplicate Boarding Pass email atomically via create-only insert,
    // log sanitized warning if emailSent:1 save fails, and use one-word 'SimDream Guest' fallback senderName.
    const dedupeMailSpy = stubSendgrid(true);
    dedupeMailSpy.mockClear();
    const dedupeWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let cpnRaceSeq = 0;
    const raceWix = createWixMockRouter({
      inMemoryCms: true,
      couponsCreate: () => ({ id: `cpn-race-${++cpnRaceSeq}` }),
    });
    const raceEvent = makeCertEvent({
      orderId: 'ord-atomic-race',
      customerName: undefined,
      buyerNote: encodeGiftCertificateOrderNote({
        packageId: 'pkg-captain-60', designId: 'skyline', hidePrice: false, language: 'en',
        recipientName: 'Aviad Stern', recipientEmail: 'aviad@example.com', senderName: '', senderEmail: 'danielle@example.com',
      }),
    });
    const [r1, r2] = await Promise.allSettled([
      fulfillGiftCertificateOrderPaid(raceEvent, CERT_NOW),
      fulfillGiftCertificateOrderPaid(raceEvent, new Date(CERT_NOW.getTime() + 1_000)),
    ]);
    const winner = r1.status === 'fulfilled' ? r1.value : r2.status === 'fulfilled' ? r2.value : null;
    const loser = r1.status === 'rejected' ? r1.reason : r2.status === 'rejected' ? r2.reason : null;
    expect(winner?.[0]).toMatchObject({ alreadyIssued: false, emailDelivered: true, couponId: 'cpn-race-1' });
    expect(loser).toMatchObject({ status: 503 });
    expect(cpnRaceSeq).toBe(1); // ZERO orphan coupons minted!
    expect(dedupeMailSpy).toHaveBeenCalledTimes(2); // 1 recipient + 1 buyer receipt total (0 duplicates!)
    expect(dedupeMailSpy.mock.calls[0]?.[0].text).toContain('SimDream Guest');
    expect(dedupeMailSpy.mock.calls[0]?.[0].text).not.toContain('Sim Dream Guest');
    expect(raceWix.cmsStore).toHaveLength(1);
    const replayRace = await fulfillGiftCertificateOrderPaid(raceEvent, new Date(CERT_NOW.getTime() + 2_000));
    expect(replayRace[0]).toMatchObject({ alreadyIssued: true, emailDelivered: false, couponId: 'cpn-race-1' });
    expect(cpnRaceSeq).toBe(1);
    expect(dedupeMailSpy).toHaveBeenCalledTimes(2);

    // Failed emailSent:1 stamp logs sanitized warning without throwing 503 (first save persists minted coupon)
    dedupeMailSpy.mockClear();
    dedupeWarnSpy.mockClear();
    let saveAttempt = 0;
    createWixMockRouter({
      inMemoryCms: true,
      couponsCreate: { id: 'cpn-warn-stamp' },
      cmsSave: (c) => {
        saveAttempt += 1;
        if (saveAttempt === 1) {
          const data = (c.body as { dataItem: { data: Record<string, unknown> } }).dataItem.data;
          return { dataItem: { id: 'giftcert_ord-warn-stamp_0_0', data } };
        }
        return jsonResponse({ error: 'save down' }, 500);
      },
    });
    const warnStampRes = await fulfillGiftCertificateOrderPaid(makeCertEvent({ orderId: 'ord-warn-stamp' }), CERT_NOW);
    expect(warnStampRes[0]).toMatchObject({ couponId: 'cpn-warn-stamp', emailDelivered: true });
    expect(dedupeWarnSpy).toHaveBeenCalledWith(
      '[gift-cert] Failed to record emailSent:1 on ledger entry',
      { orderId: 'ord-warn-stamp', deterministicId: 'giftcert_ord-warn-stamp_0_0' }
    );
    dedupeWarnSpy.mockRestore();

    // Fast retry (<60s) after SendGrid failure stamps emailFailedAt and retries immediately instead of returning silent 200.
    const fastFailSpy = stubSendgrid(true);
    fastFailSpy.mockRejectedValueOnce(new Error('sendgrid transient')).mockResolvedValue(undefined);
    const errSpyFast = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    createWixMockRouter({ inMemoryCms: true, couponsCreate: { id: 'cpn-fast-retry' } });
    const fastEvent = makeCertEvent({ orderId: 'ord-fast-retry' });
    await expect(fulfillGiftCertificateOrderPaid(fastEvent, CERT_NOW)).rejects.toThrow(/delivery failed/);
    const fastRes = await fulfillGiftCertificateOrderPaid(fastEvent, new Date(CERT_NOW.getTime() + 5_000));
    expect(fastRes[0]).toMatchObject({ couponId: 'cpn-fast-retry', alreadyIssued: true, emailDelivered: true });
    errSpyFast.mockRestore();

    // Delayed order_paid against existing REVERSED or REDEEMED rows (even without emailSent:1) sends 0 emails & preserves status
    for (const terminalStatus of ['REVERSED', 'REDEEMED'] as const) {
      mailSpy.mockClear();
      const terminalOrderId = `ord-stale-${terminalStatus.toLowerCase()}`;
      const terminalWix = createWixMockRouter({
        inMemoryCms: [{
          id: `giftcert_${terminalOrderId}_0_0`,
          data: {
            orderId: terminalOrderId,
            instrumentKind: 'GIFT_CERTIFICATE',
            status: terminalStatus,
            code: 'SDGC-60-TERM1234',
            notes: 'couponId:cpn-term;pkg:pkg-captain-60;dur:60;expiresAt:2028-12-17T21:59:59.000Z',
          },
        }],
      });
      const staleRes = await fulfillGiftCertificateOrderPaid(makeCertEvent({ orderId: terminalOrderId }), CERT_NOW);
      expect(staleRes[0]).toMatchObject({ orderId: terminalOrderId, code: 'SDGC-60-TERM1234', alreadyIssued: true, emailDelivered: false });
      expect(mailSpy).not.toHaveBeenCalled();
      expect(terminalWix.cmsStore[0]?.data.status).toBe(terminalStatus);
      expect(terminalWix.callsFor('/wix-data/v2/items/save')).toHaveLength(0);
    }

    // Cross-order duplicate collision (with random-fallback code when no HMAC secret is set) retries next suffix and succeeds on attempt 2
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    const credsSpy = vi.spyOn(managedAuth, 'getManagedWixAppCredentials').mockReturnValue({ clientId: 'c', clientSecret: '', instanceId: 'i' });
    stubSendgrid(false);
    let postCount = 0;
    const seenCollisionCodes: string[] = [];
    createWixMockRouter({
      inMemoryCms: true,
      couponsCreate: (c) => {
        postCount += 1;
        seenCollisionCodes.push((c.body as { specification: { code: string } }).specification.code);
        return postCount === 1 ? new Response('duplicate code', { status: 400 }) : { coupon: { _id: 'cpn-after-collision' } };
      },
      couponsQuery: () => ({ coupons: [{ id: 'other-cpn', specification: { code: seenCollisionCodes[0], tags: ['order:different-order'] } }] }),
    });
    expect((await fulfillGiftCertificateOrderPaid(makeCertEvent({ orderId: 'ord-coll-1' }), CERT_NOW))[0]).toMatchObject({ couponId: 'cpn-after-collision' });
    expect(postCount).toBe(2);
    credsSpy.mockRestore();
    stubCertEnv();
    errSpy.mockRestore();
  });

  it.each([
    ['non-duplicate 400', { inMemoryCms: true, couponsCreate: new Response('invalid scope', { status: 400 }) }, 400, true],
    ['upstream 500', { inMemoryCms: true, couponsCreate: new Response('server err', { status: 500 }) }, 500, true],
    ['200 missing couponId', { inMemoryCms: true, couponsCreate: {} }, 502, true],
    ['409 not-found', { inMemoryCms: true, couponsCreate: new Response('conflict', { status: 409 }), couponsQuery: { coupons: [] } }, 503, false],
    ['409 lookup 503', { inMemoryCms: true, couponsCreate: new Response('conflict', { status: 409 }), couponsQuery: jsonResponse({ error: 'down' }, 503) }, 503, false],
    ['4 cross-order collisions', { inMemoryCms: true, couponsCreate: new Response('conflict', { status: 409 }), couponsQuery: (c: { body?: unknown }) => ({ coupons: [{ id: 'other', specification: { code: JSON.parse((c.body as { query: { filter: string } }).query.filter)['specification.code'].$eq, tags: ['order:other'] } }] }) }, 409, false],
    ['colliding coupon missing order: tag (fail-closed)', { inMemoryCms: true, couponsCreate: new Response('conflict', { status: 409 }), couponsQuery: (c: { body?: unknown }) => ({ coupons: [{ id: 'untagged-other', specification: { code: JSON.parse((c.body as { query: { filter: string } }).query.filter)['specification.code'].$eq, tags: ['gift-certificate'] } }] }) }, 409, false],
    ['strict CMS query failure', { cmsQuery: jsonResponse({ error: 'cms down' }, 503) }, 503, true],
    ['failed ledger insert', { inMemoryCms: true, couponsCreate: { id: 'cpn-ok' }, cmsInsert: jsonResponse({ error: 'insert down' }, 500) }, 503, true],
  ] as const)('rejects coupon fulfillment error path: %s', async (label, routerCfg, expectedStatus, assertNoQuery) => {
    stubCertEnv();
    stubSendgrid(false);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const errWix = createWixMockRouter(routerCfg);
    await expect(fulfillGiftCertificateOrderPaid(makeCertEvent({ orderId: `ord-err-${label}` }), CERT_NOW), label).rejects.toMatchObject({ status: expectedStatus });
    if (assertNoQuery) expect(errWix.callsFor('/stores/v2/coupons/query'), label).toHaveLength(0);
  });

  it('handles email print mode (blank or case-insensitive same sender), hidePrice=false, HTML XSS escaping, unconfigured SendGrid, and malformed expiry retry', async () => {
    stubSendgrid(false);
    expect(await sendGiftCertificateBoardingPassEmails({
      code: 'SDGC-60-ABCD2345', packageId: 'pkg-captain-60', packageTitle: "Captain's Command 60",
      durationMinutes: 60, amountIls: 690, hidePrice: false, expiresAtIso: '2028-12-17T00:00:00Z',
      recipientName: 'Avi', recipientEmail: 'avi@example.com', senderName: 'Dan', senderEmail: 'dan@example.com', orderId: 'o1',
    })).toEqual({ recipientDelivered: false, senderDelivered: false });

    const mailSpy = stubSendgrid(true);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Print mode: blank recipientEmail OR recipientEmail matching senderEmail case-insensitively sends 1 email only
    for (const recipientEmail of ['', 'BUYER@Example.COM']) {
      mailSpy.mockClear();
      const res = await sendGiftCertificateBoardingPassEmails({
        code: 'SDGC-60-PRINT123', packageId: 'pkg-captain-60', packageTitle: "Captain's Command 60",
        durationMinutes: 60, amountIls: 690, hidePrice: false, expiresAtIso: 'not-a-date',
        recipientName: '<script>alert("x")</script>', recipientEmail, senderName: 'Buyer & Co', senderEmail: 'buyer@example.com',
        personalMessage: 'Enjoy <b>flight</b> & "skies"!', orderId: 'ord-print', language: 'en',
      });
      expect(res).toEqual({ recipientDelivered: false, senderDelivered: true });
      expect(mailSpy).toHaveBeenCalledTimes(1);
      const sent = mailSpy.mock.calls[0]![0];
      expect(sent.to).toBe('buyer@example.com');
      expect(sent.text).toContain('₪690');
      expect(sent.html).toContain('₪690');
      expect(sent.html).not.toContain('<script>');
      expect(sent.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
      expect(sent.html).toContain('Enjoy &lt;b&gt;flight&lt;/b&gt; &amp; &quot;skies&quot;!');
    }

    // Direct mode with buyer receipt failure still marks recipientDelivered; no email skips SendGrid
    mailSpy.mockReset();
    mailSpy.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('receipt-fail'));
    expect(await sendGiftCertificateBoardingPassEmails({
      code: 'SDGC-60-DIRECT12', packageId: 'pkg-captain-60', packageTitle: "Captain's Command 60",
      durationMinutes: 60, amountIls: 690, hidePrice: true, expiresAtIso: '2028-12-17T00:00:00Z',
      recipientName: 'Pilot', recipientEmail: 'rec@example.com', senderName: 'Buyer', senderEmail: 'buyer@example.com', orderId: 'ord-d',
    })).toEqual({ recipientDelivered: true, senderDelivered: false });
    expect(await sendGiftCertificateBoardingPassEmails({
      code: 'SDGC-60-NOEMAIL1', packageId: 'pkg-captain-60', packageTitle: "Captain's Command 60",
      durationMinutes: 60, amountIls: 690, hidePrice: false, expiresAtIso: '2028-12-17T00:00:00Z',
      recipientName: 'Pilot', senderName: 'Buyer', orderId: 'ord-n',
    })).toEqual({ recipientDelivered: false, senderDelivered: false });

    // Localized Hebrew & Arabic boarding pass emails (blank names + personal message) leak zero English defaults
    for (const [language, expectedUrl, expectedDir, expectedPackageTitle] of [
      ['he', 'simdream.co.il/book', 'dir="rtl"', 'קברניט לשעה (60 דק׳)'],
      ['ar', 'simdream.co.il/ar/book', 'dir="rtl"', 'رحلة قيادة القبطان (60 دقيقة)'],
    ] as const) {
      mailSpy.mockReset();
      mailSpy.mockResolvedValue(undefined);
      const res = await sendGiftCertificateBoardingPassEmails({
        code: 'SDGC-60-LOCALE12', packageId: 'pkg-captain-60', packageTitle: expectedPackageTitle,
        durationMinutes: 60, amountIls: 690, hidePrice: false, expiresAtIso: '2028-12-17T00:00:00Z',
        recipientName: '', recipientEmail: 'pilot@example.com', senderName: '', senderEmail: 'buyer@example.com',
        personalMessage: 'Flight test note', orderId: `ord-${language}`, language,
      });
      expect(res).toEqual({ recipientDelivered: true, senderDelivered: true });
      const sent = mailSpy.mock.calls[0]![0];
      expect(sent.html).toContain(expectedDir);
      expect(sent.html).toContain(expectedUrl);
      expect(sent.text).toContain(expectedPackageTitle);
      for (const leaked of ['Captain', 'SimDream Guest', 'Direct link:']) {
        expect(sent.text, `${language} text leak: ${leaked}`).not.toContain(leaked);
        expect(sent.html, `${language} html leak: ${leaked}`).not.toContain(leaked);
      }
      if (language === 'ar') {
        expect(sent.text).not.toMatch(/[\u0590-\u05FF]/);
        expect(sent.text).not.toMatch(/[٠-٩]/);
      }
    }
    errSpy.mockRestore();
  });

  it('handles revocation skips (REDEEMED/REVERSED), PATCH 404 tolerance, PATCH 500 preserving ISSUED, and failed ledger save', async () => {
    stubManagedWixEnv();
    // Only REDEEMED/REVERSED rows -> 0 PATCH calls; REDEEMED row gets purchaseRefunded:1 stamped
    const skipWix = createWixMockRouter({
      inMemoryCms: [
        { id: 'r-redeemed', data: { orderId: 'ord-rev-1', instrumentKind: 'GIFT_CERTIFICATE', status: 'REDEEMED', code: 'SDGC-60-11111111', notes: 'couponId:c1' } },
        { id: 'r-reversed', data: { orderId: 'ord-rev-1', instrumentKind: 'GIFT_CERTIFICATE', status: 'REVERSED', code: 'SDGC-60-22222222', notes: 'couponId:c2' } },
      ],
    });
    expect(await revokeGiftCertificateOrderReversed(makeCertEvent({ orderId: 'ord-rev-1' }))).toBe(0);
    expect(skipWix.callsFor('/stores/v2/coupons/', 'PATCH')).toHaveLength(0);
    expect(skipWix.cmsStore.find((r) => r.id === 'r-redeemed')?.data.status).toBe('REDEEMED');
    expect(String(skipWix.cmsStore.find((r) => r.id === 'r-redeemed')?.data.notes)).toContain('purchaseRefunded:1');

    // PATCH 404 still marks ledger REVERSED
    const wix404 = createWixMockRouter({
      inMemoryCms: [{ id: 'r-404', data: { orderId: 'ord-rev-404', instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', code: 'SDGC-60-33333333', notes: 'couponId:c-missing' } }],
      routes: [{ match: '/stores/v2/coupons/c-missing', method: 'PATCH', handle: new Response('not found', { status: 404 }) }],
    });
    expect(await revokeGiftCertificateOrderReversed(makeCertEvent({ orderId: 'ord-rev-404' }))).toBe(1);
    expect(wix404.cmsStore[0]?.data.status).toBe('REVERSED');
    expect(String(wix404.cmsStore[0]?.data.notes)).toContain('revokedByOrderReversal');
    expect(String(wix404.cmsStore[0]?.data.notes).split('couponId:c-missing')).toHaveLength(2);

    // PATCH 500 throws WixUpstreamError and preserves ISSUED status
    const wix500 = createWixMockRouter({
      inMemoryCms: [{ id: 'r-500', data: { orderId: 'ord-rev-500', instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', code: 'SDGC-60-44444444', notes: 'couponId:c-err' } }],
      routes: [{ match: '/stores/v2/coupons/c-err', method: 'PATCH', handle: new Response('boom', { status: 500 }) }],
    });
    await expect(revokeGiftCertificateOrderReversed(makeCertEvent({ orderId: 'ord-rev-500' }))).rejects.toBeInstanceOf(WixUpstreamError);
    expect(wix500.cmsStore[0]?.data.status).toBe('ISSUED');

    // Failed ledger save throws 503
    createWixMockRouter({
      inMemoryCms: [{ id: 'r-save-fail', data: { orderId: 'ord-rev-save', instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', code: 'SDGC-60-55555555', notes: '' } }],
      cmsSave: jsonResponse({ error: 'save down' }, 500),
    });
    await expect(revokeGiftCertificateOrderReversed(makeCertEvent({ orderId: 'ord-rev-save' }))).rejects.toMatchObject({ status: 503 });
  });

  it('lists member Gift Certificates (deduped across contactId/customerEmail/referrerEmail, sorted desc), verifies SDGC codes, and projects wallet vouchers', async () => {
    stubManagedWixEnv();
    expect(await listMemberGiftCertificates({ contactId: '', email: '' })).toEqual([]);
    const listWix = createWixMockRouter({
      inMemoryCms: [
        { id: 'gc-a', data: { instrumentKind: 'GIFT_CERTIFICATE', customerContactId: 'c-1', customerEmail: 'pilot@example.com', code: 'SDGC-60-AAAAAAAA', status: 'ISSUED', customerName: 'Avi', orderNumber: '101', claimedAt: '2026-12-10T10:00:00Z', notes: 'pkg:pkg-captain-60;dur:60;expiresAt:2028-12-10T10:00:00Z' } },
        { id: 'gc-empty', data: { instrumentKind: 'GIFT_CERTIFICATE', customerContactId: 'c-1', code: '', status: 'ISSUED' } },
        { id: 'gc-b', data: { instrumentKind: 'GIFT_CERTIFICATE', customerEmail: 'pilot@example.com', code: 'SDGC-90-BBBBBBBB', status: 'REDEEMED', _createdDate: '2026-12-15T10:00:00Z', notes: 'pkg:pkg-ultimate-90;dur:90' } },
        { id: 'gc-c', data: { instrumentKind: 'GIFT_CERTIFICATE', referrerEmail: 'pilot@example.com', code: 'SDGC-30-CCCCCCCC', status: 'REVERSED', notes: 'dur:bad' } },
      ],
      couponsQuery: [{ id: 'cpn-a', numberOfUsages: 0, expired: false, specification: { code: 'SDGC-60-AAAAAAAA', active: true, usageLimit: 1 } }],
    });
    const listed = await listMemberGiftCertificates({ contactId: 'c-1', email: 'Pilot@Example.COM' });
    expect(listed.map((r) => [r.id, r.status, r.durationMinutes])).toEqual([
      ['gc-b', 'REDEEMED', 90],
      ['gc-a', 'ISSUED', 60],
      ['gc-c', 'REVERSED', undefined],
    ]);
    const filters = listWix.bodiesFor<{ query: { filter: Record<string, { $eq: string }> } }>('/wix-data/v2/items/query').map((b) => b.query.filter);
    expect(filters).toEqual([
      { customerContactId: { $eq: 'c-1' }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
      { customerEmail: { $eq: 'pilot@example.com' }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
      { referrerEmail: { $eq: 'pilot@example.com' }, instrumentKind: { $eq: 'GIFT_CERTIFICATE' } },
    ]);

    // Live Coupons V2 overlay: used -> REDEEMED, inactive/expired/missing(>=5m) -> REVERSED, fresh missing(<5m) -> stays ISSUED, 503 -> fallback
    const freshIso = new Date().toISOString();
    createWixMockRouter({
      inMemoryCms: [
        { id: 'ov-used', data: { instrumentKind: 'GIFT_CERTIFICATE', customerContactId: 'c-ov', code: 'SDGC-60-USED0001', status: 'ISSUED', claimedAt: '2026-12-01T10:00:00Z' } },
        { id: 'ov-off', data: { instrumentKind: 'GIFT_CERTIFICATE', customerContactId: 'c-ov', code: 'SDGC-60-OFF00001', status: 'ISSUED', claimedAt: '2026-12-01T10:00:00Z' } },
        { id: 'ov-exp', data: { instrumentKind: 'GIFT_CERTIFICATE', customerContactId: 'c-ov', code: 'SDGC-60-EXP00001', status: 'ISSUED', claimedAt: '2026-12-01T10:00:00Z' } },
        { id: 'ov-gone', data: { instrumentKind: 'GIFT_CERTIFICATE', customerContactId: 'c-ov', code: 'SDGC-60-GONE0001', status: 'ISSUED', claimedAt: { $date: '2026-12-01T10:00:00.000Z' } } },
        { id: 'ov-new', data: { instrumentKind: 'GIFT_CERTIFICATE', customerContactId: 'c-ov', code: 'SDGC-60-NEW00001', status: 'ISSUED', claimedAt: { $date: freshIso } } },
      ],
      couponsQuery: [
        { id: 'c-used', numberOfUsages: 1, specification: { code: 'SDGC-60-USED0001', active: true, usageLimit: 1 } },
        { id: 'c-off', numberOfUsages: 0, specification: { code: 'SDGC-60-OFF00001', active: false, usageLimit: 1 } },
        { id: 'c-exp', numberOfUsages: 0, expired: true, specification: { code: 'SDGC-60-EXP00001', active: true, usageLimit: 1 } },
      ],
    });
    const overlaid = await listMemberGiftCertificates({ contactId: 'c-ov' });
    expect(overlaid.find((r) => r.id === 'ov-gone')?.createdAt).toBe('2026-12-01T10:00:00.000Z');
    expect(overlaid.find((r) => r.id === 'ov-new')?.createdAt).toBe(freshIso);
    expect(Object.fromEntries(overlaid.map((r) => [r.id, r.status]))).toEqual({
      'ov-new': 'ISSUED', 'ov-used': 'REDEEMED', 'ov-off': 'REVERSED', 'ov-exp': 'REVERSED', 'ov-gone': 'REVERSED',
    });

    createWixMockRouter({
      inMemoryCms: [{ id: 'ov-fb', data: { instrumentKind: 'GIFT_CERTIFICATE', customerContactId: 'c-ov', code: 'SDGC-60-FALLBK01', status: 'ISSUED', claimedAt: '2026-12-01T10:00:00Z' } }],
      couponsQuery: () => jsonResponse({ error: 'coupons-503' }, 503),
    });
    expect((await listMemberGiftCertificates({ contactId: 'c-ov' })).map((r) => [r.id, r.status])).toEqual([['ov-fb', 'ISSUED']]);

    createWixMockRouter({ cmsQuery: () => { throw new Error('cms down'); } });
    expect(await listMemberGiftCertificates({ contactId: 'c-1' })).toEqual([]);

    // Read-only /api/wix/vouchers/verify detects scopedPackageId and isGiftCertificate
    createWixMockRouter({
      giftCardsSearch: [],
      couponsQuery: [{
        active: true, expired: false, numberOfUsages: 0,
        specification: { code: 'SDGC-120-9K4M7X2P', active: true, percentOffRate: 100, usageLimit: 1, scope: { namespace: 'bookings', group: { name: 'service', entityId: WIX_SERVICE_IDS['pkg-grand-120'] } } },
      }],
    });
    expect(await verifyWixVoucherOrCouponCode('SDGC-120-9K4M7X2P')).toMatchObject({
      kind: 'wix-coupon', code: 'SDGC-120-9K4M7X2P', percentageOff: 100, scopedPackageId: 'pkg-grand-120', isGiftCertificate: true, isActive: true,
    });

    // Dashboard wallet voucher projection
    expect(toMemberGiftCertificateVouchers([
      { id: 'gc-1', code: 'SDGC-60-9K4M7X2P', packageId: 'pkg-captain-60', status: 'ISSUED', createdAt: '2026-12-17T00:00:00Z' },
      { id: 'gc-2', code: 'SDGC-120-5T3W8H9B', packageId: 'pkg-grand-120', status: 'REDEEMED', createdAt: '2026-12-16T00:00:00Z' },
      { id: 'gc-3', code: 'SDGC-30-7K4M9X2P', status: 'REVERSED', createdAt: '2026-12-15T00:00:00Z' },
    ])).toEqual([
      { id: 'gc-1', code: 'SDGC-60-9K4M7X2P', name: 'Flight Gift Certificate (60m)', amountIls: 690, scope: 'flight', status: 'ACTIVE', createdAt: '2026-12-17T00:00:00Z', packageId: 'pkg-captain-60' },
      { id: 'gc-2', code: 'SDGC-120-5T3W8H9B', name: 'Flight Gift Certificate (120m)', amountIls: 1200, scope: 'flight', status: 'APPLIED', createdAt: '2026-12-16T00:00:00Z', packageId: 'pkg-grand-120' },
      { id: 'gc-3', code: 'SDGC-30-7K4M9X2P', name: 'Flight Gift Certificate', amountIls: 0, scope: 'flight', status: 'ARCHIVED', createdAt: '2026-12-15T00:00:00Z' },
    ]);
  });

  it('encodes ISO/IEC 18004 QR matrices (V1–V6 SVG + PNG) and resolves /r/[code] redemption redirects', async () => {
    // 1. QR matrix across short/medium/long URLs, SVG path, valid PNG signature/chunks, capacity guard
    const shortQr = encodeQrMatrix('https://sim.il');
    expect(shortQr.version).toBe(1);
    expect(shortQr.size).toBe(21);
    // Top-left finder corner (0,0) is dark, separator (0,7) is light
    expect(shortQr.modules[0]).toBe(1);
    expect(shortQr.modules[7]).toBe(0);

    const qrUrl = buildGiftCertificateQrUrl({ code: 'SDGC-60-A7K3M9Q2', language: 'he' });
    expect(qrUrl).toBe('https://www.simdream.co.il/r/SDGC-60-A7K3M9Q2');
    expect(buildGiftCertificateQrUrl({ code: 'SDGC-120-A7K3M9Q2', language: 'en' })).toBe(
      'https://www.simdream.co.il/en/r/SDGC-120-A7K3M9Q2'
    );

    const urlQr = encodeQrMatrix(qrUrl);
    const svg = qrMatrixToSvgPath(urlQr, 2);
    expect(svg.viewBoxSize).toBe(urlQr.size + 4);
    expect(svg.pathData.startsWith('M')).toBe(true);

    const png = renderQrMatrixToPng(urlQr, { scale: 6, quietZone: 3 });
    expect(Array.from(png.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(encodeQrPngBase64(qrUrl)).toBe(Buffer.from(png).toString('base64'));

    // Structural PNG integrity: verify every chunk CRC32, IHDR/IDAT/IEND sequence, and zlib.inflateSync scanline payload
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[i] = c >>> 0;
    }
    const crc32 = (bytes: Uint8Array) => {
      let c = 0xffffffff;
      for (const b of bytes) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };
    const chunkTypes: string[] = [];
    const idatParts: Uint8Array[] = [];
    let ihdrWidth = 0;
    let ihdrHeight = 0;
    let ihdrBitDepth = 0;
    let ihdrColorType = -1;
    for (let offset = 8; offset < png.length; ) {
      const length = new DataView(png.buffer, png.byteOffset + offset, 4).getUint32(0);
      const type = Buffer.from(png.subarray(offset + 4, offset + 8)).toString('ascii');
      const data = png.subarray(offset + 8, offset + 8 + length);
      const storedCrc = new DataView(png.buffer, png.byteOffset + offset + 8 + length, 4).getUint32(0);
      expect(crc32(png.subarray(offset + 4, offset + 8 + length)), `CRC32 for ${type}`).toBe(storedCrc);
      chunkTypes.push(type);
      if (type === 'IHDR') {
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        ihdrWidth = view.getUint32(0);
        ihdrHeight = view.getUint32(4);
        ihdrBitDepth = data[8]!;
        ihdrColorType = data[9]!;
      } else if (type === 'IDAT') {
        idatParts.push(data);
      }
      offset += 12 + length;
    }
    expect(chunkTypes).toEqual(['IHDR', 'IDAT', 'IEND']);
    const expectedSide = (urlQr.size + 6) * 6;
    expect([ihdrWidth, ihdrHeight, ihdrBitDepth, ihdrColorType]).toEqual([expectedSide, expectedSide, 1, 0]);
    const inflated = inflateSync(Buffer.concat(idatParts));
    expect(inflated.length).toBe((1 + Math.ceil(expectedSide / 8)) * expectedSide);

    // Multi-block QR V4-V6 boundary: 106 bytes succeeds (V6), 107 bytes throws
    expect(encodeQrMatrix('a'.repeat(106)).version).toBe(6);
    expect(() => encodeQrMatrix('a'.repeat(107))).toThrow(/exceeds maximum capacity/);

    // sendSendgridMail wire mapping: attachment `contentId` maps to SendGrid v3 `content_id`
    vi.stubEnv('SENDGRID_API_KEY', 'SG.simdream-fake-qr-wire-test-key');
    const wireFetch = stubFetchRoutes([['api.sendgrid.com', () => new Response('', { status: 202 })]]);
    await sendgridTransport.sendSendgridMail({
      to: 'pilot@example.com',
      from: 'info@simdream.co.il',
      subject: 'Boarding Pass',
      html: '<img src="cid:simdream-gift-qr" />',
      attachments: [{ content: 'AAAA', filename: 'qr.png', type: 'image/png', disposition: 'inline', contentId: 'simdream-gift-qr' }],
    });
    const wireBody = JSON.parse(String(wireFetch.calls[0]?.init?.body)) as { attachments: Array<Record<string, unknown>> };
    expect(wireBody.attachments).toEqual([
      { content: 'AAAA', filename: 'qr.png', type: 'image/png', disposition: 'inline', content_id: 'simdream-gift-qr' },
    ]);
    wireFetch.restore();

    // 2. /r/[code] resolution: strictly gated to SDGC-* (0 Wix calls for non-SDGC), Coupons V2 only (0 Gift Cards calls), inactive, and upstream fallback
    stubManagedWixEnv();
    const zeroCallRouter = createWixMockRouter({
      giftCardsSearch: [{
        id: 'gc-bearer-1', codeSuffix: '9999', disabled: false,
        initialValue: { amount: '500', currency: 'ILS' }, balance: { amount: '500', currency: 'ILS' },
      }],
      couponsQuery: [{ active: true, expired: false, specification: { code: 'SAVE15', active: true, percentOffRate: 15 } }],
    });
    for (const nonCert of ['bad code!!', 'BEARER-SECRET-9999', 'SAVE15', 'BEARER-OUTAGE-1234']) {
      expect(await resolveGiftCertificateRedeemRedirect(nonCert, 'en'), nonCert).toEqual({ action: 'invalid' });
    }
    expect(zeroCallRouter.calls).toHaveLength(0);

    const activeRouter = createWixMockRouter({
      giftCardsSearch: [],
      couponsQuery: [{
        active: true, expired: false, numberOfUsages: 0,
        specification: {
          code: 'SDGC-120-9K4M7X2P', active: true, percentOffRate: 100, usageLimit: 1,
          scope: { namespace: 'bookings', group: { name: 'service', entityId: WIX_SERVICE_IDS['pkg-grand-120'] } },
        },
      }],
    });
    expect(await resolveGiftCertificateRedeemRedirect('sdgc-120-9k4m7x2p', 'en')).toEqual({
      action: 'redirect',
      href: '/en/book?package=grand-odyssey-120&code=SDGC-120-9K4M7X2P',
    });
    expect(activeRouter.callsFor('/gift-cards/v1/gift-cards/search')).toHaveLength(0);
    expect(activeRouter.callsFor('/stores/v2/coupons/query')).toHaveLength(1);

    // Unscoped SDGC-* with non-standard duration redirects cleanly without a package param
    createWixMockRouter({
      giftCardsSearch: [],
      couponsQuery: [{ active: true, expired: false, numberOfUsages: 0, specification: { code: 'SDGC-99-UNSCOPED', active: true, percentOffRate: 100 } }],
    });
    expect(await resolveGiftCertificateRedeemRedirect('SDGC-99-UNSCOPED', 'he')).toEqual({
      action: 'redirect',
      href: '/book?code=SDGC-99-UNSCOPED',
    });

    const inactiveRouter = createWixMockRouter({ giftCardsSearch: [], couponsQuery: [] });
    expect(await resolveGiftCertificateRedeemRedirect('SDGC-60-USED0001', 'he')).toEqual({
      action: 'inactive',
      code: 'SDGC-60-USED0001',
    });
    expect(inactiveRouter.callsFor('/gift-cards/v1/gift-cards/search')).toHaveLength(0);

    // Upstream read outage renders a retryable unavailable state instead of redirecting unverified SDGC-*
    createWixMockRouter({
      fallback: () => jsonResponse({ error: 'wix down' }, 503),
    });
    expect(await resolveGiftCertificateRedeemRedirect('SDGC-60-FALLBACK', 'he')).toEqual({
      action: 'unavailable',
      code: 'SDGC-60-FALLBACK',
    });
  });

  it('aligns Israel +2y leap-year expiry end-of-day across coupons & emails, uses SimDream branding, and rate-limits /r/[code]', async () => {
    // 1. Leap-year 2026-04-20 -> 2028-04-20 end-of-day Israel (+03:00 = 20:59:59Z) & 00:00-02:59 Israel window
    stubCertEnv();
    const wix = createWixMockRouter({ inMemoryCms: true, couponsCreate: () => ({ id: 'cpn-leap-1' }) });
    const mailSpy = stubSendgrid(true);

    const leapMorning = new Date('2026-04-20T10:00:00Z'); // 13:00 IDT
    await fulfillGiftCertificateOrderPaid(makeCertEvent({ orderId: 'ord-leap-1' }), leapMorning);
    const spec1 = (wix.bodiesFor<{ specification: { expirationTime: string } }>('/stores/v2/coupons', 'POST')[0]!).specification;
    expect(new Date(Number(spec1.expirationTime)).toISOString()).toBe('2028-04-20T20:59:59.000Z');
    expect(mailSpy.mock.calls[0]?.[0].text).toContain('Valid Until: 2028-04-20');
    expect(mailSpy.mock.calls[0]?.[0].subject).toContain('SimDream');
    expect(mailSpy.mock.calls[0]?.[0].subject).not.toContain('Sim Dream');
    expect(mailSpy.mock.calls[0]?.[0].html).toContain('SIMDREAM');
    expect(mailSpy.mock.calls[0]?.[0].html).not.toMatch(/Sim Dream(?! LTD)/);
    expect(mailSpy.mock.calls[0]?.[0].html).toContain('516651031');

    // Early Israel morning (01:30 IDT on 2026-04-21 = 2026-04-20T22:30:00Z) expires end-of-day 2028-04-21 Israel time
    await fulfillGiftCertificateOrderPaid(makeCertEvent({ orderId: 'ord-leap-early' }), new Date('2026-04-20T22:30:00Z'));
    const spec2 = (wix.bodiesFor<{ specification: { expirationTime: string } }>('/stores/v2/coupons', 'POST')[1]!).specification;
    expect(new Date(Number(spec2.expirationTime)).toISOString()).toBe('2028-04-21T20:59:59.000Z');
    expect(mailSpy.mock.calls[1]?.[0].text).toContain('Valid Until: 2028-04-21');

    // 2. /r/[code] page Server Component: redirect, x-forwarded-host, inactive, malformed percent-encoding, throttling, and SimDream title
    vi.resetModules();
    resetInMemoryRateLimitsForTests();
    const redirectMock = vi.fn(() => { throw new Error('NEXT_REDIRECT'); });
    const resolveMock = vi.fn().mockResolvedValue({ action: 'invalid' as const });
    vi.doMock('next/headers', () => ({
      headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.55', 'x-forwarded-host': 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com', 'x-simdream-locale': 'en' }),
    }));
    vi.doMock('next/navigation', () => ({ redirect: redirectMock }));
    vi.doMock('@/lib/wix/gift-certificate-redeem-route', () => ({
      resolveGiftCertificateRedeemRedirect: resolveMock,
    }));
    try {
      const { default: RedeemPage, metadata } = await import('@/app/(public)/r/[code]/page');
      expect(metadata.title).toBe('Redeem Flight Gift Certificate | SimDream');
      const malformedMarkup = renderToStaticMarkup(await RedeemPage({ params: Promise.resolve({ code: '%E0%A4%A' }) }));
      expect(malformedMarkup).toContain('Invalid Redemption Link');
      expect(resolveMock).toHaveBeenLastCalledWith('%E0%A4%A', 'en', {
        viewPass: false,
        siteOrigin: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com',
      });
      resolveMock.mockResolvedValueOnce({ action: 'redirect', href: '/en/book?code=SDGC-60-TEST0001' });
      await expect(RedeemPage({ params: Promise.resolve({ code: 'SDGC-60-TEST0001' }) })).rejects.toThrow('NEXT_REDIRECT');
      expect(redirectMock).toHaveBeenCalledWith('/en/book?code=SDGC-60-TEST0001');
      resolveMock.mockResolvedValueOnce({ action: 'inactive', code: 'SDGC-60-TEST0001' });
      expect(renderToStaticMarkup(await RedeemPage({ params: Promise.resolve({ code: 'SDGC-60-TEST0001' }) }))).toContain('SDGC-60-TEST0001');
      for (let i = 0; i < 17; i++) {
        await RedeemPage({ params: Promise.resolve({ code: 'SDGC-60-TEST0001' }) });
      }
      expect(resolveMock).toHaveBeenCalledTimes(20);
      const throttledMarkup = renderToStaticMarkup(await RedeemPage({ params: Promise.resolve({ code: 'SDGC-60-TEST0001' }) }));
      expect(throttledMarkup).toContain('Too Many Redemption Attempts');
      expect(resolveMock).toHaveBeenCalledTimes(20);
    } finally {
      vi.doUnmock('next/headers');
      vi.doUnmock('next/navigation');
      vi.doUnmock('@/lib/wix/gift-certificate-redeem-route');
      vi.resetModules();
    }
  });

  it('builds split-card Boarding Pass email HTML (Option A) and resolves printable /r/[code]?view=pass without PII (Option B)', async () => {
    const { buildBoardingPassEmailHtml } = await import('@/lib/wix/gift-certificate-email-html');
    const { resolveGiftCertEmailCopy } = await import('@/lib/wix/gift-certificate-email-copy');
    const heHtml = buildBoardingPassEmailHtml({
      copy: resolveGiftCertEmailCopy('he'),
      designId: 'aurora',
      code: 'SDGC-60-PASS1234',
      packageTitle: 'קברניט לשעה (60 דק׳)',
      durationMinutes: 60,
      amountIls: 690,
      hidePrice: true,
      expiryLabel: '2028-12-28',
      recipientName: 'נועם',
      senderName: 'דנה',
      personalMessage: 'טיסה נעימה!',
      orderRef: '12660',
      qrUrl: 'https://www.simdream.co.il/r/SDGC-60-PASS1234',
      printablePassUrl: 'https://www.simdream.co.il/r/SDGC-60-PASS1234?view=pass',
      redeemUrl: 'https://www.simdream.co.il/book?package=captains-command-60&code=SDGC-60-PASS1234',
      displayBookUrl: 'simdream.co.il/book',
      useInlineCidQr: false,
      inlineQrCid: 'simdream-gift-qr',
    });
    expect(heHtml).toContain('dir="rtl"');
    expect(heHtml).toContain('BOARDING PASS');
    expect(heHtml).toContain('#082f49');
    expect(heHtml).toContain('SDGC-60-PASS1234');
    expect(heHtml).toContain('?view=pass');
    expect(heHtml).not.toContain('₪690');
    expect(heHtml).not.toContain('cid:simdream-gift-qr');

    stubManagedWixEnv();
    createWixMockRouter({
      cmsQuery: {
        dataItems: [{
          id: 'giftcert_ord-pass_0_0',
          data: {
            code: 'SDGC-60-PASS1234',
            instrumentKind: 'GIFT_CERTIFICATE',
            status: 'ISSUED',
            customerName: 'Dana Levi',
            notes: 'couponId:cpn-1;pkg:pkg-captain-60;dur:60;design:skyline;hide:1;expiresAt:2028-12-28T21:59:59.000Z;from:Alex Cohen',
          },
        }],
      },
      couponsQuery: [{
        active: true,
        expired: false,
        expirationTime: Date.parse('2028-12-28T21:59:59.000Z'),
        specification: {
          code: 'SDGC-60-PASS1234',
          active: true,
          percentOffRate: 100,
          usageLimit: 1,
          scope: { namespace: 'bookings', group: { name: 'service', entityId: WIX_SERVICE_IDS['pkg-captain-60'] } },
        },
      }],
    });
    const res = await resolveGiftCertificateRedeemRedirect('SDGC-60-PASS1234', 'en', { viewPass: true });
    expect(res.action).toBe('pass');
    if (res.action === 'pass') {
      expect(res.pass.code).toBe('SDGC-60-PASS1234');
      expect(res.pass.packageId).toBe('pkg-captain-60');
      expect(res.pass.senderName).toBe('Alex Cohen');
      expect(res.pass.qrTargetUrl).toContain('/en/r/SDGC-60-PASS1234');
      expect(JSON.stringify(res.pass)).not.toContain('@');
    }
  });
});
