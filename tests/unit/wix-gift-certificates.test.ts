import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GIFT_CERTIFICATE_PACKAGE_IDS,
  giftCertificateAmount,
  giftCertificatePackageById,
  giftCertificatePreviewCode,
  isGiftCertificateCode,
  parseGiftCertificateCodeDuration,
} from '@/lib/catalog/gift-voucher-packages';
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
    expect(mailSpy.mock.calls[0]?.[0].text).toContain(
      buildGiftCertificateRedeemUrl({ packageId: 'pkg-captain-60', code: first[0]!.code, language: 'en' })
    );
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
