import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GIFT_CERTIFICATE_PACKAGE_IDS,
  giftCertificateAmount,
  giftCertificatePackageById,
  giftCertificatePreviewCode,
  isGiftCertificateCode,
  parseGiftCertificateCodeDuration,
} from '@/lib/catalog/gift-voucher-packages';
import { CONSENT_VERSION, LEGAL_DOCUMENT_VERSION } from '@/lib/legal/versions';
import * as sendgridTransport from '@/lib/sendgrid-transport';
import {
  giftCertificatePackageIdForWixProduct,
  WIX_GIFT_CERTIFICATE_PRODUCT_IDS,
  WIX_SERVICE_IDS,
  WIX_STORES_APP_ID,
} from '@/lib/wix/catalog';
import * as clientModule from '@/lib/wix/client';
import { createWixGiftCardCheckout } from '@/lib/wix/gift-cards';
import { buildGiftCertificateRedeemUrl } from '@/lib/wix/gift-certificate-email';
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
import * as promoLedger from '@/lib/wix/promo-traceability-ledger';
import { verifyWixVoucherOrCouponCode } from '@/lib/wix/voucher-verify-server';

describe('Flight Gift Certificate (Wix Coupons V2) lifecycle', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'test-client-id');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('locks the 4 recreational packages (30m/450, 60m/690, 90m/850, 120m/1200) and SDGC code helpers', () => {
    expect(GIFT_CERTIFICATE_PACKAGE_IDS).toEqual([
      'pkg-discovery-30',
      'pkg-captain-60',
      'pkg-ultimate-90',
      'pkg-grand-120',
    ]);
    const prices = GIFT_CERTIFICATE_PACKAGE_IDS.map((id) => giftCertificateAmount(giftCertificatePackageById(id)!));
    expect(prices).toEqual([450, 690, 850, 1200]);

    expect(giftCertificatePreviewCode(30)).toBe('SDGC-30-PREVIEW');
    expect(giftCertificatePreviewCode(120)).toBe('SDGC-120-PREVIEW');
    expect(giftCertificatePreviewCode(undefined)).toBe('SDGC-60-PREVIEW');

    const code = generateGiftCertificateCode(120);
    expect(code).toMatch(/^SDGC-120-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/);
    expect(isGiftCertificateCode(code)).toBe(true);
    expect(parseGiftCertificateCodeDuration(code)).toBe(120);
    expect(parseGiftCertificateCodeDuration('WINGMAN-ABCD1234')).toBeNull();
    expect(giftCertificatePackageIdForWixProduct(WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-grand-120']!)).toBe('pkg-grand-120');
  });

  it('round-trips Gift Certificate personalization metadata through buyerNote cleanly', () => {
    const encoded = encodeGiftCertificateOrderNote({
      packageId: 'pkg-grand-120',
      designId: 'aurora',
      hidePrice: true,
      language: 'he',
      recipientName: 'Aviad Stern',
      recipientEmail: 'aviad@example.com',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      personalMessage: 'Clear for takeoff!',
    });
    const parsed = parseGiftCertificateOrderNote(`Consent v2026 | ${encoded}`);
    expect(parsed).toEqual({
      packageId: 'pkg-grand-120',
      designId: 'aurora',
      hidePrice: true,
      language: 'he',
      recipientName: 'Aviad Stern',
      recipientEmail: 'aviad@example.com',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      personalMessage: 'Clear for takeoff!',
    });
  });

  it('routes Flight Gift Certificate checkout to Wix Stores V1 product with encoded GiftCert buyerNote', async () => {
    const patchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.spyOn(clientModule, 'createWixClient').mockReturnValue({
      fetchWithAuth: patchMock,
    } as unknown as ReturnType<typeof clientModule.createWixClient>);
    const postSpy = vi.spyOn(clientModule, 'wixPost').mockImplementation(async (url) => {
      if (url.endsWith('/get-checkout-url')) return { checkoutUrl: 'https://checkout.wix.com/c/120' };
      return { cart: { id: 'cart-cert-120' } };
    });

    const result = await createWixGiftCardCheckout({
      amountIls: 1200,
      packageId: 'pkg-grand-120',
      certificateDesignId: 'skyline',
      hidePrice: true,
      recipientName: 'Aviad Stern',
      recipientEmail: 'aviad@example.com',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      senderPhone: '+972-54-123-4567',
      personalMessage: 'Happy 40th!',
      consent: {
        language: 'he',
        acceptedAt: '2026-12-17T08:00:00.000Z',
        rulesAccepted: true,
        legalVersion: LEGAL_DOCUMENT_VERSION,
        consentVersion: CONSENT_VERSION,
      },
    });

    expect(result).toEqual({
      kind: 'wix',
      url: 'https://checkout.wix.com/c/120',
      cartId: 'cart-cert-120',
      variantId: null,
      amountIls: 1200,
    });
    const cartCreateBody = postSpy.mock.calls[0]?.[1] as {
      catalogItems: Array<{ catalogReference: { appId: string; catalogItemId: string } }>;
    };
    expect(cartCreateBody.catalogItems[0]?.catalogReference).toEqual({
      appId: WIX_STORES_APP_ID,
      catalogItemId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-grand-120'],
    });
    const patched = JSON.parse(String((patchMock.mock.calls[0]?.[1] as { body: string }).body));
    expect(patched.cart.note).toContain('GiftCert[');
    expect(patched.cart.note).toContain('pkg=pkg-grand-120');
    expect(patched.cart.note).toContain('hide=1');
    expect(patched.cart.note.endsWith(']')).toBe(true);
    expect(patched.cart.note.length).toBeLessThanOrEqual(1_000);

    // Also verify checkout without consent still encodes cleanly
    await createWixGiftCardCheckout({
      amountIls: 450,
      packageId: 'pkg-discovery-30',
      recipientName: 'Avi',
      senderName: 'Dan',
      senderEmail: 'dan@example.com',
      senderPhone: '+972-54-123-4567',
    });
    const patchedNoConsent = JSON.parse(String((patchMock.mock.calls[1]?.[1] as { body: string }).body));
    expect(patchedNoConsent.cart.note.startsWith('GiftCert[')).toBe(true);
    expect(patchedNoConsent.cart.note.endsWith(']')).toBe(true);
  });

  it('mints 100%-off package-scoped Wix Coupon V2 on ORDER_PAID, stays idempotent on retry, emails recipient & buyer, and revokes on ORDER_REVERSED', async () => {
    vi.spyOn(managedAuth, 'getManagedWixAppCredentials').mockReturnValue({
      mode: 'oauth',
      clientId: 'c',
      clientSecret: 's',
      instanceId: 'i',
    } as unknown as ReturnType<typeof managedAuth.getManagedWixAppCredentials>);

    const ledgerRows: Array<{ id: string; data: Record<string, unknown> }> = [];
    vi.spyOn(promoLedger, 'queryPromoLedgerItems').mockImplementation(async () => [...ledgerRows]);
    vi.spyOn(promoLedger, 'upsertPromoLedgerEntry').mockImplementation(async (entry) => {
      const id = entry.existingItem?.id ?? entry.deterministicId ?? 'row-1';
      const idx = ledgerRows.findIndex((r) => r.id === id);
      const data: Record<string, unknown> = {
        ...(entry.existingItem?.data ?? {}),
        code: entry.code,
        instrumentKind: entry.instrumentKind,
        status: entry.status,
        orderId: entry.orderId,
        notes: entry.notes,
      };
      if (idx >= 0) ledgerRows[idx] = { id, data };
      else ledgerRows.push({ id, data });
      return true;
    });

    const wixCalls: Array<{ method: string; url: string; body: unknown }> = [];
    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockImplementation(async (url, opts) => {
      wixCalls.push({ method: opts.method, url, body: opts.body });
      if (opts.method === 'POST' && url.endsWith('/stores/v2/coupons')) {
        return new Response(JSON.stringify({ id: 'wix-coupon-uuid-60' }), { status: 200 });
      }
      if (opts.method === 'PATCH' && url.includes('/stores/v2/coupons/wix-coupon-uuid-60')) {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    });

    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(true);
    const mailSpy = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockResolvedValue(undefined);

    const note = encodeGiftCertificateOrderNote({
      packageId: 'pkg-captain-60',
      designId: 'skyline',
      hidePrice: true,
      language: 'en',
      recipientName: 'Aviad Stern',
      recipientEmail: 'aviad@example.com',
      senderName: 'Danielle Cohen',
      senderEmail: 'danielle@example.com',
      personalMessage: 'Clear skies!',
    });

    const paidEvent = {
      eventType: 'order_paid' as const,
      orderId: 'order-cert-1001',
      orderNumber: '10428',
      contactId: null,
      customerEmail: 'danielle@example.com',
      customerName: 'Danielle Cohen',
      buyerNote: note,
      orderTotalIls: 690,
      appliedCouponCodes: [],
      hasAnyDiscount: false,
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-captain-60']!, quantity: 1, priceIls: 690 }],
    };

    const first = await fulfillGiftCertificateOrderPaid(paidEvent, new Date('2026-12-17T00:00:00Z'));
    expect(first).toHaveLength(1);
    expect(first[0]?.alreadyIssued).toBe(false);
    expect(first[0]?.couponId).toBe('wix-coupon-uuid-60');
    expect(first[0]?.code).toMatch(/^SDGC-60-/);
    expect(first[0]?.emailDelivered).toBe(true);

    // Verify exact Wix Coupons V2 bookings-service scope payload
    const createCall = wixCalls.find((c) => c.method === 'POST');
    expect(createCall?.body).toMatchObject({
      specification: {
        active: true,
        percentOffRate: 100,
        usageLimit: 1,
        limitedToOneItem: true,
        scope: {
          namespace: 'bookings',
          group: { name: 'service', entityId: WIX_SERVICE_IDS['pkg-captain-60'] },
        },
      },
    });

    // Recipient boarding pass respects hidePrice (no ₪690) and includes 1-click redeem URL; buyer gets receipt
    expect(mailSpy).toHaveBeenCalledTimes(2);
    expect(mailSpy.mock.calls[0]?.[0].to).toBe('aviad@example.com');
    expect(mailSpy.mock.calls[0]?.[0].text).not.toContain('₪690');
    const redeemUrl = buildGiftCertificateRedeemUrl({ packageId: 'pkg-captain-60', code: first[0]!.code, language: 'en' });
    expect(redeemUrl).toContain('/en/book?package=captains-command-60&code=');
    expect(mailSpy.mock.calls[0]?.[0].text).toContain(redeemUrl);
    expect(mailSpy.mock.calls[1]?.[0].to).toBe('danielle@example.com');

    // Retry must be 100% idempotent (zero duplicate coupons or emails)
    const retry = await fulfillGiftCertificateOrderPaid(paidEvent, new Date('2026-12-17T00:05:00Z'));
    expect(retry[0]?.alreadyIssued).toBe(true);
    expect(wixCalls.filter((c) => c.method === 'POST')).toHaveLength(1);
    expect(mailSpy).toHaveBeenCalledTimes(2);

    // ORDER_REVERSED deactivates the unused coupon and marks ledger REVERSED
    const revoked = await revokeGiftCertificateOrderReversed({ ...paidEvent, eventType: 'order_refunded' });
    expect(revoked).toBe(1);
    const patchCall = wixCalls.find((c) => c.method === 'PATCH');
    expect(patchCall?.url).toContain('/stores/v2/coupons/wix-coupon-uuid-60');
    expect(patchCall?.body).toEqual({ specification: { active: false } });
    expect(ledgerRows[0]?.data.status).toBe('REVERSED');
  });

  it('enforces budget-aware Hebrew/Arabic/Russian buyerNote encoding, legacy missing-] parsing, and canonical 1-click redeem slugs', () => {
    const hebrewMeta = {
      packageId: 'pkg-grand-120' as const,
      designId: 'aurora',
      hidePrice: true,
      language: 'he',
      recipientName: 'אביעד שטרן הקברניט המצטיין',
      recipientEmail: 'Aviad@Example.COM',
      senderName: 'דניאל כהן משפחת התעופה',
      senderEmail: 'Danielle@Example.COM',
      personalMessage: 'טיסה מהנה ובטוחה בסימולטור בואינג 737 מקס בתל אביב! '.repeat(5),
    };
    const encoded = encodeGiftCertificateOrderNote(hebrewMeta, 420);
    expect(encoded.length).toBeLessThanOrEqual(420);
    expect(encoded.endsWith(']')).toBe(true);
    const parsed = parseGiftCertificateOrderNote(`Consent v2026 | ${encoded}`);
    expect(parsed).toMatchObject({
      packageId: 'pkg-grand-120',
      designId: 'aurora',
      hidePrice: true,
      language: 'he',
      recipientEmail: 'Aviad@Example.COM',
      senderEmail: 'Danielle@Example.COM',
    });

    // Legacy truncated buyerNote missing closing `]` still parses essential metadata
    const legacyTruncated = 'Consent | GiftCert[pkg=pkg-ultimate-90&hide=1&toEmail=pilot%40example.com&msg=Hello';
    expect(parseGiftCertificateOrderNote(legacyTruncated)).toMatchObject({
      packageId: 'pkg-ultimate-90',
      hidePrice: true,
      recipientEmail: 'pilot@example.com',
      personalMessage: 'Hello',
    });

    // Canonical slug resolution for all 4 durations
    expect(buildGiftCertificateRedeemUrl({ packageId: 'pkg-discovery-30', code: 'SDGC-30-ABCD2345' }))
      .toBe('https://www.simdream.co.il/book?package=discovery-30&code=SDGC-30-ABCD2345');
    expect(buildGiftCertificateRedeemUrl({ packageId: 'pkg-ultimate-90', code: 'SDGC-90-ABCD2345', language: 'ru' }))
      .toBe('https://www.simdream.co.il/ru/book?package=ultimate-aviator-90&code=SDGC-90-ABCD2345');
    expect(buildGiftCertificateRedeemUrl({ packageId: 'pkg-grand-120', code: 'SDGC-120-ABCD2345', language: 'en' }))
      .toBe('https://www.simdream.co.il/en/book?package=grand-odyssey-120&code=SDGC-120-ABCD2345');
    expect(buildGiftCertificateRedeemUrl({ packageId: 'custom-unknown', code: 'SDGC-60-ABCD2345', language: 'xx' }))
      .toBe('https://www.simdream.co.il/book?package=custom-unknown&code=SDGC-60-ABCD2345');
    // Ultra-tight budget drops names, design & lang cleanly
    const ultraTight = encodeGiftCertificateOrderNote(
      {
        packageId: 'pkg-captain-60',
        designId: 'skyline',
        hidePrice: false,
        language: 'he',
        recipientName: 'Short',
        senderName: 'Sender',
        personalMessage: 'Msg',
      },
      30
    );
    expect(ultraTight.endsWith(']')).toBe(true);
    expect(parseGiftCertificateOrderNote(ultraTight)?.packageId).toBe('pkg-captain-60');
  });

  it('uses deterministic HMAC codes with 409 duplicate recovery, 50-char name cap, lowercased emails, emailSent retry, and strict revocation failure', async () => {
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', 'gift-cert-deterministic-hmac-secret-at-least-32-bytes');
    vi.spyOn(managedAuth, 'getManagedWixAppCredentials').mockReturnValue({
      clientId: 'c',
      clientSecret: 's',
      instanceId: 'i',
    });

    const ledgerRows: Array<{ id: string; data: Record<string, unknown> }> = [];
    const querySpy = vi.spyOn(promoLedger, 'queryPromoLedgerItems').mockImplementation(async () => [...ledgerRows]);
    const upsertSpy = vi.spyOn(promoLedger, 'upsertPromoLedgerEntry').mockImplementation(async (entry) => {
      const id = entry.existingItem?.id ?? entry.deterministicId ?? 'row-1';
      const idx = ledgerRows.findIndex((r) => r.id === id);
      const data: Record<string, unknown> = {
        ...(entry.existingItem?.data ?? {}),
        ...(entry.code ? { code: entry.code } : {}),
        ...(entry.instrumentKind ? { instrumentKind: entry.instrumentKind } : {}),
        status: entry.status,
        ...(entry.orderId ? { orderId: entry.orderId } : {}),
        ...(entry.customerEmail ? { customerEmail: entry.customerEmail } : {}),
        ...(entry.referrerEmail ? { referrerEmail: entry.referrerEmail } : {}),
        ...(entry.notes ? { notes: entry.notes } : {}),
      };
      if (idx >= 0) ledgerRows[idx] = { id, data };
      else ledgerRows.push({ id, data });
      return true;
    });

    let mintedCode = '';
    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockImplementation(async (url, opts) => {
      if (opts.method === 'POST' && url.endsWith('/stores/v2/coupons')) {
        const spec = (opts.body as { specification: { name: string; code: string } }).specification;
        expect(spec.name.length).toBeLessThanOrEqual(50);
        mintedCode = spec.code;
        return new Response('duplicate code', { status: 409 });
      }
      if (opts.method === 'PATCH' && url.includes('/stores/v2/coupons/recovered-cpn-1')) {
        return new Response('upstream 503', { status: 503 });
      }
      return new Response('{}', { status: 404 });
    });
    vi.spyOn(managedAuth, 'fetchManagedWixJson').mockImplementation(async () => ({
      coupons: [
        {
          id: 'recovered-cpn-1',
          specification: { code: mintedCode, tags: ['gift-certificate', 'order:ord-long-12345678901234567890'] },
        },
      ],
    }));

    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(true);
    const mailSpy = vi
      .spyOn(sendgridTransport, 'sendSendgridMail')
      .mockRejectedValueOnce(new Error('SendGrid 503'))
      .mockResolvedValue(undefined);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const paidEvent = {
      eventType: 'order_paid' as const,
      orderId: 'ord-long-12345678901234567890',
      orderNumber: '999999999999999999999999999999999999',
      contactId: null,
      customerEmail: 'BUYER@Example.COM',
      customerName: 'Buyer',
      buyerNote: encodeGiftCertificateOrderNote({
        packageId: 'pkg-discovery-30',
        designId: 'skyline',
        hidePrice: false,
        recipientName: 'Pilot',
        recipientEmail: 'PILOT@Example.COM',
        senderName: 'Buyer',
        senderEmail: 'BUYER@Example.COM',
      }),
      orderTotalIls: 450,
      appliedCouponCodes: [],
      hasAnyDiscount: false,
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-discovery-30']!, quantity: 1, priceIls: 450 }],
    };

    const first = await fulfillGiftCertificateOrderPaid(paidEvent, new Date('2026-12-17T00:00:00Z'));
    expect(first[0]).toMatchObject({ couponId: 'recovered-cpn-1', alreadyIssued: false, emailDelivered: true });
    expect(querySpy).toHaveBeenCalledWith(expect.any(Object), 100, { strict: true });
    expect(ledgerRows[0]?.data.customerEmail).toBe('pilot@example.com');
    expect(ledgerRows[0]?.data.referrerEmail).toBe('buyer@example.com');
    // Recipient email failed on first attempt, so emailSent:1 was NOT stamped yet
    expect(String(ledgerRows[0]?.data.notes)).not.toContain('emailSent:1');

    // Retry re-attempts boarding pass email WITHOUT minting another coupon and stamps emailSent:1
    const second = await fulfillGiftCertificateOrderPaid(paidEvent, new Date('2026-12-17T00:05:00Z'));
    expect(second[0]).toMatchObject({ couponId: 'recovered-cpn-1', alreadyIssued: true, emailDelivered: true });
    expect(String(ledgerRows[0]?.data.notes)).toContain('emailSent:1');

    // Third attempt sees emailSent:1 and skips SendGrid completely
    const callsAfterSecond = mailSpy.mock.calls.length;
    const third = await fulfillGiftCertificateOrderPaid(paidEvent, new Date('2026-12-17T00:10:00Z'));
    expect(third[0]).toMatchObject({ alreadyIssued: true, emailDelivered: false });
    expect(mailSpy.mock.calls.length).toBe(callsAfterSecond);

    // Non-404 PATCH failure during revocation MUST throw WixUpstreamError so webhook returns 503 for retry
    await expect(revokeGiftCertificateOrderReversed({ ...paidEvent, eventType: 'order_refunded' }))
      .rejects.toBeInstanceOf(managedAuth.WixUpstreamError);

    // Failed ledger write during fulfillment MUST throw WixUpstreamError(503)
    ledgerRows.length = 0;
    upsertSpy.mockResolvedValueOnce(false);
    await expect(fulfillGiftCertificateOrderPaid(paidEvent, new Date('2026-12-17T00:15:00Z')))
      .rejects.toBeInstanceOf(managedAuth.WixUpstreamError);
    errorSpy.mockRestore();
  });

  it('covers tight buyerNote budgets, duplicate cross-order collision / error paths, print-mode emails, revocation edge cases, and listMemberGiftCertificates', async () => {
    // 1. Tight budget trims fromName, toName, design, and lang while preserving closing ]
    const tinyNote = encodeGiftCertificateOrderNote(
      {
        packageId: 'pkg-captain-60',
        designId: 'aurora',
        hidePrice: false,
        language: 'ar',
        recipientName: 'محمد عبدالله الطيار المحترف جداً جداً',
        recipientEmail: 'pilot@example.com',
        senderName: 'أحمد محمود العائلة الكريمة جداً جداً',
        senderEmail: 'buyer@example.com',
        personalMessage: 'رحلة سعيدة في محاكي الطيران بوينغ 737 ماكس!',
      },
      115
    );
    expect(tinyNote.endsWith(']')).toBe(true);
    expect(parseGiftCertificateOrderNote(tinyNote)?.packageId).toBe('pkg-captain-60');
    expect(parseGiftCertificateOrderNote(undefined)).toBeNull();
    expect(parseGiftCertificateOrderNote('plain note without token')).toBeNull();

    // 2. No managed credentials -> no-op returns [] / 0
    vi.spyOn(managedAuth, 'getManagedWixAppCredentials').mockReturnValue(null);
    const baseEvent = {
      eventType: 'order_paid' as const,
      orderId: 'ord-edge-1',
      contactId: 'c-1',
      customerEmail: 'buyer@example.com',
      orderTotalIls: 690,
      appliedCouponCodes: [],
      hasAnyDiscount: false,
      lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-captain-60']!, quantity: 1, priceIls: 690 }],
    };
    expect(await fulfillGiftCertificateOrderPaid(baseEvent)).toEqual([]);
    expect(await revokeGiftCertificateOrderReversed(baseEvent)).toBe(0);
    expect(await listMemberGiftCertificates({ contactId: 'c-1', email: 'buyer@example.com' })).toEqual([]);

    // 3. Cross-order duplicate collision retries next suffix; not-found -> 503; 500 -> error; missing ID -> 502; random fallback
    vi.spyOn(managedAuth, 'getManagedWixAppCredentials').mockReturnValue({
      clientId: 'c',
      clientSecret: '',
      instanceId: 'i',
    });
    vi.spyOn(promoLedger, 'queryPromoLedgerItems').mockResolvedValue([]);
    vi.spyOn(promoLedger, 'upsertPromoLedgerEntry').mockResolvedValue(true);
    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(false);

    let postCount = 0;
    const seenCodes: string[] = [];
    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockImplementation(async (_url, opts) => {
      if (opts.method === 'POST') {
        postCount += 1;
        const code = (opts.body as { specification: { code: string } }).specification.code;
        seenCodes.push(code);
        if (postCount === 1) return new Response('duplicate code', { status: 400 });
        return new Response(JSON.stringify({ coupon: { _id: 'cpn-after-collision' } }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });
    vi.spyOn(managedAuth, 'fetchManagedWixJson').mockImplementation(async () => ({
      coupons: [{ id: 'other-order-cpn', specification: { code: seenCodes[0], tags: ['order:different-order'] } }],
    }));

    const collided = await fulfillGiftCertificateOrderPaid(baseEvent, new Date('2026-12-17T00:00:00Z'));
    expect(collided[0]).toMatchObject({ couponId: 'cpn-after-collision', emailDelivered: false });
    expect(postCount).toBe(2);

    // Print-mode email delivery (no recipientEmail) + buyer receipt error branch
    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(true);
    const mailSpy = vi
      .spyOn(sendgridTransport, 'sendSendgridMail')
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('receipt-fail'));
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockImplementation(
      async () => new Response(JSON.stringify({ id: 'cpn-print-1' }), { status: 200 })
    );
    const printMode = await fulfillGiftCertificateOrderPaid(
      { ...baseEvent, orderId: 'ord-print-1', buyerNote: encodeGiftCertificateOrderNote({ packageId: 'pkg-captain-60', hidePrice: false, senderEmail: 'buyer@example.com' }) },
      new Date('2026-12-17T00:00:00Z')
    );
    expect(printMode[0]?.emailDelivered).toBe(true);
    expect(mailSpy).toHaveBeenCalledTimes(1);

    // Direct mode where recipient succeeds and buyer receipt fails -> still marks recipientDelivered
    const receiptFail = await fulfillGiftCertificateOrderPaid(
      {
        ...baseEvent,
        orderId: 'ord-direct-receipt-fail',
        buyerNote: encodeGiftCertificateOrderNote({
          packageId: 'pkg-captain-60',
          hidePrice: false,
          recipientEmail: 'rec@example.com',
          senderEmail: 'buyer@example.com',
        }),
      },
      new Date('2026-12-17T00:00:00Z')
    );
    expect(receiptFail[0]?.emailDelivered).toBe(true);

    // No email on order or note -> boarding pass gracefully skips SendGrid
    const noEmail = await fulfillGiftCertificateOrderPaid(
      { ...baseEvent, orderId: 'ord-no-email', customerEmail: undefined, buyerNote: undefined },
      new Date('2026-12-17T00:00:00Z')
    );
    expect(noEmail[0]?.emailDelivered).toBe(false);

    // Retry when existing ledger row has malformed expiry date still dispatches email
    vi.spyOn(promoLedger, 'queryPromoLedgerItems').mockResolvedValueOnce([
      { id: 'giftcert_ord-bad-exp_0_0', data: { code: 'SDGC-60-BADEXP12', status: 'ISSUED', notes: 'couponId:c-exp;expiresAt:not-a-date' } },
    ]);
    mailSpy.mockResolvedValueOnce(undefined);
    const badExpRetry = await fulfillGiftCertificateOrderPaid(
      { ...baseEvent, orderId: 'ord-bad-exp', buyerNote: encodeGiftCertificateOrderNote({ packageId: 'pkg-captain-60', hidePrice: false, senderEmail: 'buyer@example.com' }) },
      new Date('2026-12-17T00:00:00Z')
    );
    expect(badExpRetry[0]).toMatchObject({ alreadyIssued: true, emailDelivered: true });

    // Coupon creation error paths: 409 not-found -> 503, 500 -> 500, empty id -> 502, 4 collisions -> 409
    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockResolvedValue(new Response('conflict', { status: 409 }));
    vi.spyOn(managedAuth, 'fetchManagedWixJson').mockResolvedValue({ coupons: [] });
    await expect(fulfillGiftCertificateOrderPaid(baseEvent)).rejects.toMatchObject({ status: 503 });

    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockResolvedValue(new Response('server err', { status: 500 }));
    await expect(fulfillGiftCertificateOrderPaid(baseEvent)).rejects.toMatchObject({ status: 500 });

    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
    await expect(fulfillGiftCertificateOrderPaid(baseEvent)).rejects.toMatchObject({ status: 502 });

    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockImplementation(async (_url, opts) => {
      const code = (opts.body as { specification: { code: string } }).specification.code;
      vi.spyOn(managedAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
        coupons: [{ id: 'other', specification: { code, tags: ['order:someone-else'] } }],
      });
      return new Response('conflict', { status: 409 });
    });
    await expect(fulfillGiftCertificateOrderPaid(baseEvent)).rejects.toMatchObject({ status: 409 });

    // Revocation skips REDEEMED/REVERSED, tolerates 404 on PATCH, throws 503 on failed ledger save
    vi.spyOn(promoLedger, 'queryPromoLedgerItems').mockResolvedValueOnce([
      { id: 'r-redeemed', data: { status: 'REDEEMED', code: 'SDGC-60-11111111', notes: 'couponId:c1' } },
      { id: 'r-reversed', data: { status: 'REVERSED', code: 'SDGC-60-22222222', notes: 'couponId:c2' } },
      { id: 'r-404', data: { status: 'ISSUED', code: 'SDGC-60-33333333', notes: 'couponId:c-missing' } },
    ]);
    vi.spyOn(managedAuth, 'fetchManagedWixApi').mockResolvedValueOnce(new Response('not found', { status: 404 }));
    expect(await revokeGiftCertificateOrderReversed(baseEvent)).toBe(1);

    vi.spyOn(promoLedger, 'queryPromoLedgerItems').mockResolvedValueOnce([
      { id: 'r-save-fail', data: { status: 'ISSUED', code: 'SDGC-60-44444444', notes: '' } },
    ]);
    vi.spyOn(promoLedger, 'upsertPromoLedgerEntry').mockResolvedValueOnce(false);
    await expect(revokeGiftCertificateOrderReversed(baseEvent)).rejects.toMatchObject({ status: 503 });

    // listMemberGiftCertificates deduplicates, parses metadata, sorts newest-first, handles empty/error
    expect(await listMemberGiftCertificates({ contactId: '', email: '' })).toEqual([]);
    const listQuerySpy = vi
      .spyOn(promoLedger, 'queryPromoLedgerItems')
      .mockResolvedValueOnce([
        { id: 'gc-a', data: { code: 'SDGC-60-AAAAAAAA', status: 'ISSUED', customerName: 'Avi', orderNumber: '101', claimedAt: '2026-12-10T10:00:00Z', notes: 'pkg:pkg-captain-60;dur:60;expiresAt:2028-12-10T10:00:00Z' } },
        { id: 'gc-empty', data: { code: '', status: 'ISSUED' } },
      ])
      .mockResolvedValueOnce([
        { id: 'gc-a', data: { code: 'SDGC-60-AAAAAAAA', status: 'ISSUED' } },
        { id: 'gc-b', data: { code: 'SDGC-90-BBBBBBBB', status: 'REDEEMED', _createdDate: '2026-12-15T10:00:00Z', notes: 'pkg:pkg-ultimate-90;dur:90' } },
      ])
      .mockResolvedValueOnce([
        { id: 'gc-c', data: { code: 'SDGC-30-CCCCCCCC', status: 'REVERSED', notes: 'dur:bad' } },
      ]);
    const listed = await listMemberGiftCertificates({ contactId: 'c-1', email: 'Pilot@Example.com' });
    expect(listQuerySpy).toHaveBeenCalledWith(expect.any(Object), 100);
    expect(listed.map((r) => [r.id, r.status, r.durationMinutes])).toEqual([
      ['gc-b', 'REDEEMED', 90],
      ['gc-a', 'ISSUED', 60],
      ['gc-c', 'REVERSED', undefined],
    ]);

    vi.spyOn(promoLedger, 'queryPromoLedgerItems').mockRejectedValueOnce(new Error('cms error'));
    expect(await listMemberGiftCertificates({ contactId: 'c-1' })).toEqual([]);
    errSpy.mockRestore();
  });

  it('detects scopedPackageId and isGiftCertificate during read-only /api/wix/vouchers/verify lookup', async () => {
    vi.spyOn(managedAuth, 'getManagedWixAppCredentials').mockReturnValue({
      mode: 'oauth',
      clientId: 'c',
      clientSecret: 's',
      instanceId: 'i',
    } as unknown as ReturnType<typeof managedAuth.getManagedWixAppCredentials>);
    vi.spyOn(managedAuth, 'fetchManagedWixJson').mockImplementation(async (url) => {
      if (url.includes('gift-cards')) return { giftCards: [] };
      return {
        coupons: [
          {
            active: true,
            expired: false,
            numberOfUsages: 0,
            specification: {
              code: 'SDGC-120-9K4M7X2P',
              active: true,
              percentOffRate: 100,
              usageLimit: 1,
              scope: {
                namespace: 'bookings',
                group: { name: 'service', entityId: WIX_SERVICE_IDS['pkg-grand-120'] },
              },
            },
          },
        ],
      };
    });

    const verified = await verifyWixVoucherOrCouponCode('SDGC-120-9K4M7X2P');
    expect(verified).toMatchObject({
      kind: 'wix-coupon',
      code: 'SDGC-120-9K4M7X2P',
      percentageOff: 100,
      scopedPackageId: 'pkg-grand-120',
      isGiftCertificate: true,
      isActive: true,
    });
  });

  it('projects ISSUED, REDEEMED, and REVERSED Flight Gift Certificates into /dashboard wallet vouchers', () => {
    const projected = toMemberGiftCertificateVouchers([
      { id: 'gc-1', code: 'SDGC-60-9K4M7X2P', packageId: 'pkg-captain-60', status: 'ISSUED', createdAt: '2026-12-17T00:00:00Z' },
      { id: 'gc-2', code: 'SDGC-120-5T3W8H9B', packageId: 'pkg-grand-120', status: 'REDEEMED', createdAt: '2026-12-16T00:00:00Z' },
      { id: 'gc-3', code: 'SDGC-30-7K4M9X2P', status: 'REVERSED', createdAt: '2026-12-15T00:00:00Z' },
    ]);
    expect(projected).toEqual([
      { id: 'gc-1', code: 'SDGC-60-9K4M7X2P', name: 'Flight Gift Certificate (60m)', amountIls: 690, scope: 'flight', status: 'ACTIVE', createdAt: '2026-12-17T00:00:00Z', packageId: 'pkg-captain-60' },
      { id: 'gc-2', code: 'SDGC-120-5T3W8H9B', name: 'Flight Gift Certificate (120m)', amountIls: 1200, scope: 'flight', status: 'APPLIED', createdAt: '2026-12-16T00:00:00Z', packageId: 'pkg-grand-120' },
      { id: 'gc-3', code: 'SDGC-30-7K4M9X2P', name: 'Flight Gift Certificate', amountIls: 0, scope: 'flight', status: 'ARCHIVED', createdAt: '2026-12-15T00:00:00Z' },
    ]);
  });
});
