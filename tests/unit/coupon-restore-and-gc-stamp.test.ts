import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as orderReversedPost } from '@/app/api/wix/loyalty/webhooks/order-reversed/route';
import { restoreUsedWixCouponByCode } from '@/lib/wix/gift-certificate-coupons';
import { revokeGiftCertificateOrderReversed } from '@/lib/wix/gift-certificate-fulfillment';
import { claimWingmanFriendCoupon, WingmanReferralError } from '@/lib/wix/loyalty-referral';
import { WixUpstreamError } from '@/lib/wix/managed-app-auth';
import { PROMO_CONTACT_FIELD_NAMES } from '@/lib/wix/promo-traceability-ledger';
import {
  recordOrderPaidTraceability,
  recordOrderReversedTraceability,
} from '@/lib/wix/promo-traceability-orders';
import {
  createWixMockRouter,
  jsonResponse,
  makeOrderEvent,
  resetLoyaltyTestCaches,
  signCliOrderWebhook,
  stubManagedWixEnv,
} from './_support/wix-mock-harness';

const NOW = new Date('2026-12-22T20:00:00.000Z');
const WEBHOOK_SECRET = 'coupon-restore-webhook-secret-at-least-32-bytes';

beforeEach(() => {
  resetLoyaltyTestCaches();
  stubManagedWixEnv();
});
afterEach(() => {
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('restoreUsedWixCouponByCode', () => {
  it('bumps usageLimit and limitPerCustomer above numberOfUsages for an exhausted active coupon', async () => {
    const patches: Array<{ url: string; body: unknown }> = [];
    createWixMockRouter({
      oauthToken: 'tok',
      fallback: (ctx) => {
        if (ctx.pathname.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({
            coupons: [
              {
                id: 'cpn-1',
                numberOfUsages: 1,
                specification: { code: 'SDGC-60-ABCD1234', active: true, usageLimit: 1, limitPerCustomer: 1 },
              },
            ],
          });
        }
        if (ctx.method === 'PATCH' && ctx.pathname.includes('/stores/v2/coupons/cpn-1')) {
          patches.push({ url: ctx.pathname, body: ctx.body });
          return jsonResponse({});
        }
        return jsonResponse({ error: 'unexpected' }, 404);
      },
    });

    expect(await restoreUsedWixCouponByCode('sdgc-60-abcd1234')).toBe('restored');
    expect(patches).toEqual([
      {
        url: '/stores/v2/coupons/cpn-1',
        body: {
          fieldMask: { paths: ['active', 'usageLimit', 'limitPerCustomer'] },
          specification: { active: true, usageLimit: 2, limitPerCustomer: 2 },
        },
      },
    ]);
  });

  it('omits limitPerCustomer when unset, returns not-found/inactive/not-limited/still-available, and throws WixUpstreamError on non-OK PATCH', async () => {
    const patches: unknown[] = [];
    let currentCoupons: Array<Record<string, unknown>> = [
      { id: 'cpn-2', numberOfUsages: 1, specification: { code: 'CREW-100', active: true, usageLimit: 1 } },
    ];
    let patchStatus = 200;
    createWixMockRouter({
      oauthToken: 'tok',
      fallback: (ctx) => {
        if (ctx.pathname.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: currentCoupons });
        }
        if (ctx.method === 'PATCH' && ctx.pathname.includes('/stores/v2/coupons/')) {
          if (patchStatus !== 200) return jsonResponse({ error: 'upstream error' }, patchStatus);
          patches.push(ctx.body);
          return jsonResponse({});
        }
        return jsonResponse({ error: 'unexpected' }, 404);
      },
    });

    expect(await restoreUsedWixCouponByCode('CREW-100')).toBe('restored');
    expect(patches).toEqual([
      { fieldMask: { paths: ['active', 'usageLimit'] }, specification: { active: true, usageLimit: 2 } },
    ]);

    patches.length = 0;
    currentCoupons = [
      { id: 'cpn-shared', numberOfUsages: 10, specification: { code: 'SHARE10', active: true, usageLimit: 10, limitPerCustomer: 1 } },
    ];
    expect(await restoreUsedWixCouponByCode('SHARE10')).toBe('restored');
    expect(patches).toEqual([
      { fieldMask: { paths: ['active', 'usageLimit'] }, specification: { active: true, usageLimit: 11 } },
    ]);

    patches.length = 0;
    currentCoupons = [
      { id: 'cpn-2nd', numberOfUsages: 2, specification: { code: 'SDGC-60-REPEAT', active: true, usageLimit: 2, limitPerCustomer: 2 } },
    ];
    expect(await restoreUsedWixCouponByCode('SDGC-60-REPEAT')).toBe('restored');
    expect(patches).toEqual([
      { fieldMask: { paths: ['active', 'usageLimit', 'limitPerCustomer'] }, specification: { active: true, usageLimit: 3, limitPerCustomer: 3 } },
    ]);

    patches.length = 0;
    currentCoupons = [];
    expect(await restoreUsedWixCouponByCode('CREW-100')).toBe('not-found');
    expect(await restoreUsedWixCouponByCode('   ')).toBe('not-found');

    currentCoupons = [{ id: 'cpn-2', numberOfUsages: 1, specification: { code: 'CREW-100', active: false, usageLimit: 1 } }];
    expect(await restoreUsedWixCouponByCode('CREW-100')).toBe('inactive');

    currentCoupons = [{ id: 'cpn-2', numberOfUsages: 5, specification: { code: 'CREW-100', active: true } }];
    expect(await restoreUsedWixCouponByCode('CREW-100')).toBe('not-limited');

    currentCoupons = [{ id: 'cpn-2', numberOfUsages: 0, specification: { code: 'CREW-100', active: true, usageLimit: 1 } }];
    expect(await restoreUsedWixCouponByCode('CREW-100')).toBe('still-available');
    expect(patches).toHaveLength(0);

    currentCoupons = [{ id: 'cpn-2', numberOfUsages: 1, specification: { code: 'CREW-100', active: true, usageLimit: 1 } }];
    patchStatus = 502;
    await expect(restoreUsedWixCouponByCode('CREW-100')).rejects.toMatchObject({ name: 'WixUpstreamError', status: 502 });
    await expect(restoreUsedWixCouponByCode('CREW-100')).rejects.toBeInstanceOf(WixUpstreamError);
  });
});

describe('multi-gift-card Contact stamp & coupon restoration on canceled flight', () => {
  it('stamps all gift cards used on a single order in Last Gift Card Used', async () => {
    const contactPatches: Array<Record<string, unknown>> = [];
    createWixMockRouter({
      oauthToken: 'tok',
      inMemoryCms: true,
      contactExtendedFields: [{ key: 'custom.last_gc', displayName: PROMO_CONTACT_FIELD_NAMES.lastGiftCardUsed }],
      contactById: () => ({ contact: { revision: 3 } }),
      contactPatch: (ctx) => {
        contactPatches.push(ctx.body as Record<string, unknown>);
        return { contact: { revision: 4 } };
      },
      orderPayments: () => ({
        orderTransactions: {
          payments: [
            { status: 'APPROVED', amount: { amount: '100' }, giftcardPaymentDetails: { giftCardPaymentId: 'p1', giftCardId: 'gc1', obfuscatedCode: '****1111' } },
            { status: 'APPROVED', amount: { amount: '200' }, giftcardPaymentDetails: { giftCardPaymentId: 'p2', giftCardId: 'gc2', obfuscatedCode: '****2222' } },
          ],
        },
      }),
    });

    await recordOrderPaidTraceability({
      event: makeOrderEvent({ orderId: 'ord-multi-gc', orderNumber: '10555', contactId: 'c-buyer' }),
      now: NOW,
    });

    expect(contactPatches).toHaveLength(1);
    expect(contactPatches[0]).toMatchObject({
      revision: 3,
      info: { extendedFields: { items: { 'custom.last_gc': '****-1111 (₪100), ****-2222 (₪200) (#10555)' } } },
    });
  });

  it('restores lowercase SDGC-* and LOYALTY_VOUCHER coupons idempotently, skips duplicate PROMO_COUPON, and preserves PAYOUT_SENT reversal', async () => {
    const patchPaths: string[] = [];
    const queriedCertCodes: string[] = [];
    const wix = createWixMockRouter({
      oauthToken: 'tok',
      contactExtendedFields: [],
      inMemoryCms: [
        { id: 'giftcert_buy_1', data: { code: 'SDGC-60-AAAABBBB', instrumentKind: 'GIFT_CERTIFICATE', status: 'REDEEMED', orderId: 'ord-buy-gc', notes: 'couponId:c-gc;redeemedOrder:ord-flight-1' } },
        { id: 'lv_1', data: { code: 'CREW-100', instrumentKind: 'LOYALTY_VOUCHER', status: 'REDEEMED', orderId: 'ord-flight-1', notes: '' } },
        { id: 'promo_1', data: { code: 'SAVE10', instrumentKind: 'PROMO_COUPON', status: 'REDEEMED', orderId: 'ord-flight-1', notes: '' } },
        { id: 'wm_paid', data: { code: 'WINGMAN-PAID', instrumentKind: 'WINGMAN_REFERRAL', status: 'PAYOUT_SENT', orderId: 'ord-flight-1', notes: '' } },
      ],
      fallback: (ctx) => {
        if (ctx.pathname.endsWith('/stores/v2/coupons/query')) {
          const body = ctx.body as { query?: { filter?: string } };
          const filter = JSON.parse(body.query?.filter ?? '{}') as { 'specification.code'?: { $eq?: string } };
          const code = filter['specification.code']?.$eq;
          if (code?.startsWith('SDGC-')) queriedCertCodes.push(code);
          if (code === 'SDGC-60-AAAABBBB') return jsonResponse({ coupons: [{ id: 'c-gc', numberOfUsages: 1, specification: { code, active: true, usageLimit: 1 } }] });
          if (code === 'CREW-100') return jsonResponse({ coupons: [{ id: 'c-lv', numberOfUsages: 1, specification: { code, active: true, usageLimit: 1, limitPerCustomer: 1 } }] });
          if (code === 'SAVE10') return jsonResponse({ coupons: [{ id: 'c-promo', numberOfUsages: 1, specification: { code, active: true, usageLimit: 1 } }] });
          return jsonResponse({ coupons: [] });
        }
        if (ctx.method === 'PATCH' && ctx.pathname.includes('/stores/v2/coupons/')) {
          patchPaths.push(ctx.pathname);
          return jsonResponse({});
        }
        return jsonResponse({ error: 'unexpected' }, 404);
      },
    });

    const canceledFlight = makeOrderEvent({
      eventType: 'order_canceled',
      orderId: 'ord-flight-1',
      appliedCouponCodes: ['sdgc-60-aaaabbbb', 'CREW-100', 'SAVE10'],
    });
    await recordOrderReversedTraceability(canceledFlight, NOW);
    const idSavesAfterFirst = (id: string) =>
      wix.callsFor('/wix-data/v2/items/save').filter((c) => (c.body as { dataItem?: { id?: string } })?.dataItem?.id === id).length;
    expect([idSavesAfterFirst('giftcert_buy_1'), idSavesAfterFirst('lv_1'), idSavesAfterFirst('promo_1')]).toEqual([1, 1, 1]);
    // Repeat webhook must be strictly idempotent (no second PATCH or redundant PROMO_COUPON/LV/GC save!).
    await recordOrderReversedTraceability(canceledFlight, NOW);

    expect(queriedCertCodes).toEqual(['SDGC-60-AAAABBBB']);
    expect(patchPaths).toEqual(['/stores/v2/coupons/c-lv', '/stores/v2/coupons/c-promo', '/stores/v2/coupons/c-gc']);
    expect([idSavesAfterFirst('giftcert_buy_1'), idSavesAfterFirst('lv_1'), idSavesAfterFirst('promo_1')]).toEqual([1, 1, 1]);
    expect(wix.cmsStore.find((r) => r.id === 'giftcert_buy_1')?.data).toMatchObject({ status: 'ISSUED', orderId: 'ord-buy-gc' });
    expect(String(wix.cmsStore.find((r) => r.id === 'giftcert_buy_1')?.data.notes)).toContain('restoredForOrder:ord-flight-1');
    expect(wix.cmsStore.find((r) => r.id === 'lv_1')?.data.status).toBe('ISSUED');
    expect(wix.cmsStore.find((r) => r.id === 'promo_1')?.data.status).toBe('REVERSED');
    expect(wix.cmsStore.find((r) => r.id === 'wm_paid')?.data.status).toBe('PAYOUT_SENT');
    expect(String(wix.cmsStore.find((r) => r.id === 'wm_paid')?.data.notes)).toContain('orderRefundedAfterPayout:ord-flight-1');
  });

  it('keeps still-available LOYALTY_VOUCHER/WINGMAN_REFERRAL as ISSUED across duplicate webhooks and blocks resurrecting purchaseRefunded SDGC-* rows', async () => {
    const patchPaths: string[] = [];
    const wix = createWixMockRouter({
      oauthToken: 'tok',
      contactExtendedFields: [],
      inMemoryCms: [
        { id: 'gc_refunded', data: { code: 'SDGC-60-REFUNDED', instrumentKind: 'GIFT_CERTIFICATE', status: 'REDEEMED', orderId: 'ord-buy-ref', notes: 'couponId:c-ref;redeemedOrder:ord-flight-2' } },
        { id: 'lv_live', data: { code: 'CREW-LIVE', instrumentKind: 'LOYALTY_VOUCHER', status: 'REDEEMED', orderId: 'ord-flight-2', notes: '' } },
        { id: 'wm_live', data: { code: 'WINGMAN-LIVE', instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED', orderId: 'ord-flight-2', notes: '' } },
      ],
      fallback: (ctx) => {
        if (ctx.pathname.endsWith('/stores/v2/coupons/query')) {
          const body = ctx.body as { query?: { filter?: string } };
          const code = (JSON.parse(body.query?.filter ?? '{}') as { 'specification.code'?: { $eq?: string } })['specification.code']?.$eq;
          if (code === 'CREW-LIVE' || code === 'WINGMAN-LIVE') {
            return jsonResponse({ coupons: [{ id: `c-${code}`, numberOfUsages: 1, specification: { code, active: true, usageLimit: 2 } }] });
          }
          return jsonResponse({ coupons: [{ id: 'c-ref', numberOfUsages: 1, specification: { code, active: true, usageLimit: 1 } }] });
        }
        if (ctx.method === 'PATCH' && ctx.pathname.includes('/stores/v2/coupons/')) {
          patchPaths.push(ctx.pathname);
          return jsonResponse({});
        }
        return jsonResponse({ error: 'unexpected' }, 404);
      },
    });

    // Refunding the Gift Certificate purchase order stamps purchaseRefunded:1 without disabling the already-redeemed coupon
    expect(await revokeGiftCertificateOrderReversed(makeOrderEvent({ eventType: 'order_refunded', orderId: 'ord-buy-ref' }), NOW)).toBe(0);
    expect(patchPaths).toEqual([]);
    expect(wix.cmsStore.find((r) => r.id === 'gc_refunded')?.data.status).toBe('REDEEMED');
    expect(String(wix.cmsStore.find((r) => r.id === 'gc_refunded')?.data.notes)).toContain('purchaseRefunded:1');

    // Canceling the flight order must refuse to restore the purchaseRefunded SDGC-* coupon,
    // and duplicate webhooks must keep still-available LOYALTY_VOUCHER / WINGMAN_REFERRAL as ISSUED.
    const canceledFlight = makeOrderEvent({
      eventType: 'order_canceled',
      orderId: 'ord-flight-2',
      appliedCouponCodes: ['SDGC-60-REFUNDED', 'CREW-LIVE', 'WINGMAN-LIVE'],
    });
    await recordOrderReversedTraceability(canceledFlight, NOW);
    await recordOrderReversedTraceability(canceledFlight, NOW);

    expect(patchPaths).toEqual([]);
    expect(wix.cmsStore.find((r) => r.id === 'gc_refunded')?.data.status).toBe('REDEEMED');
    expect(wix.cmsStore.find((r) => r.id === 'lv_live')?.data.status).toBe('ISSUED');
    expect(String(wix.cmsStore.find((r) => r.id === 'lv_live')?.data.notes)).toContain('restoredForOrder:ord-flight-2');
    expect(wix.cmsStore.find((r) => r.id === 'wm_live')?.data.status).toBe('ISSUED');
    expect(String(wix.cmsStore.find((r) => r.id === 'wm_live')?.data.notes)).toContain('restoredForOrder:ord-flight-2');
  });

  it('uses delimiter boundaries for restoredForOrder/redeemedOrder note checks so order 100 never matches 1001', async () => {
    const patchPaths: string[] = [];
    const wix = createWixMockRouter({
      oauthToken: 'tok',
      contactExtendedFields: [],
      inMemoryCms: [
        { id: 'promo_100', data: { code: 'PROMO100', instrumentKind: 'PROMO_COUPON', status: 'REDEEMED', orderId: '100', notes: 'restoredForOrder:1001' } },
        { id: 'gc_1001', data: { code: 'SDGC-60-SHORT100', instrumentKind: 'GIFT_CERTIFICATE', status: 'REDEEMED', orderId: 'ord-buy-short', notes: 'couponId:c-short;redeemedOrder:1001' } },
        { id: 'gc_exact', data: { code: 'SDGC-60-EXACT100', instrumentKind: 'GIFT_CERTIFICATE', status: 'REDEEMED', orderId: 'ord-buy-exact', notes: 'couponId:c-exact;redeemedOrder:100;restoredForOrder:1001' } },
      ],
      fallback: (ctx) => {
        if (ctx.pathname.endsWith('/stores/v2/coupons/query')) {
          const body = ctx.body as { query?: { filter?: string } };
          const code = (JSON.parse(body.query?.filter ?? '{}') as { 'specification.code'?: { $eq?: string } })['specification.code']?.$eq;
          const id = code === 'PROMO100' ? 'c-p100' : code === 'SDGC-60-SHORT100' ? 'c-short' : 'c-exact';
          return jsonResponse({ coupons: [{ id, numberOfUsages: 1, specification: { code, active: true, usageLimit: 1 } }] });
        }
        if (ctx.method === 'PATCH' && ctx.pathname.includes('/stores/v2/coupons/')) {
          patchPaths.push(ctx.pathname);
          return jsonResponse({});
        }
        return jsonResponse({ error: 'unexpected' }, 404);
      },
    });

    await recordOrderReversedTraceability(
      makeOrderEvent({ eventType: 'order_canceled', orderId: '100', appliedCouponCodes: ['PROMO100', 'SDGC-60-SHORT100', 'SDGC-60-EXACT100'] }),
      NOW
    );

    expect(patchPaths).toEqual(['/stores/v2/coupons/c-p100', '/stores/v2/coupons/c-exact']);
    expect(wix.cmsStore.find((r) => r.id === 'promo_100')?.data.status).toBe('REVERSED');
    expect(wix.cmsStore.find((r) => r.id === 'gc_1001')?.data.status).toBe('REDEEMED');
    expect(wix.cmsStore.find((r) => r.id === 'gc_exact')?.data.status).toBe('ISSUED');
  });

  it('returns HTTP 503 on transient coupon restore failure in strict webhook mode while keeping REDEEMED for retry and non-throwing by default', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', WEBHOOK_SECRET);
    vi.stubEnv('WIX_LOYALTY_ENABLED', 'false');
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'e03e8493-b29e-4681-9a76-30685ff52096');

    const wix = createWixMockRouter({
      oauthToken: 'tok',
      contactExtendedFields: [],
      inMemoryCms: [
        { id: 'lv_503', data: { code: 'CREW-RETRY', instrumentKind: 'LOYALTY_VOUCHER', status: 'REDEEMED', orderId: 'ord-retry-503', notes: '' } },
      ],
      fallback: (ctx) => {
        if (ctx.pathname.endsWith('/stores/v2/coupons/query')) return jsonResponse({ error: 'rate limited' }, 429);
        return jsonResponse({ error: 'unexpected' }, 404);
      },
    });

    const event = makeOrderEvent({ eventType: 'order_canceled', orderId: 'ord-retry-503', appliedCouponCodes: ['CREW-RETRY'] });
    await expect(recordOrderReversedTraceability(event, NOW)).resolves.toBeUndefined();
    expect(wix.cmsStore.find((r) => r.id === 'lv_503')?.data.status).toBe('REDEEMED');

    await expect(recordOrderReversedTraceability(event, NOW, { strict: true })).rejects.toMatchObject({ status: 429 });
    expect(wix.cmsStore.find((r) => r.id === 'lv_503')?.data.status).toBe('REDEEMED');

    const rawBody = JSON.stringify({
      eventType: 'ORDER_CANCELED',
      order: { id: 'ord-retry-503', status: 'CANCELED', appliedDiscounts: [{ coupon: { code: 'CREW-RETRY' } }] },
    });
    const headers = await signCliOrderWebhook(rawBody, WEBHOOK_SECRET, Math.floor(Date.now() / 1_000));
    const res = await orderReversedPost(new Request('https://simdream.co.il/api/wix/loyalty/webhooks/order-reversed', {
      method: 'POST',
      headers,
      body: rawBody,
    }));
    expect(res.status).toBe(503);
    expect(wix.cmsStore.find((r) => r.id === 'lv_503')?.data.status).toBe('REDEEMED');
    expect(warnSpy).toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalled();
  });

  it('normalizes lowercase SDGC-* on ORDER_PAID to update the uppercase ISSUED row, throws 503 in strict reversal mode on CMS outage/failed save, and fails closed on native Wingman without secret', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const wixPaid = createWixMockRouter({
      oauthToken: 'tok',
      contactExtendedFields: [],
      inMemoryCms: [
        { id: 'gc_upper_1', data: { code: 'SDGC-60-ABCD1234', instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED', orderId: 'ord-buy-upper', discountIls: 690, orderTotalIls: 690, notes: 'couponId:c-up' } },
      ],
    });
    await recordOrderPaidTraceability({
      event: makeOrderEvent({
        orderId: 'ord-redeem-lower',
        appliedCouponCodes: ['sdgc-60-abcd1234'],
        appliedCoupons: [{ code: 'sdgc-60-abcd1234', name: 'Gift Cert 60m', amountIls: 690 }],
      }),
      now: NOW,
    });
    expect(wixPaid.cmsStore).toHaveLength(1);
    expect(wixPaid.cmsStore[0]).toMatchObject({
      id: 'gc_upper_1',
      data: { code: 'SDGC-60-ABCD1234', status: 'REDEEMED', orderId: 'ord-buy-upper' },
    });

    // strict: true throws on transient queryPromoLedgerItems outage
    createWixMockRouter({
      oauthToken: 'tok',
      cmsQuery: () => jsonResponse({ error: 'cms down' }, 503),
    });
    const revEvent = makeOrderEvent({ eventType: 'order_canceled', orderId: 'ord-strict-cms', appliedCouponCodes: ['SAVE10'] });
    await expect(recordOrderReversedTraceability(revEvent, NOW)).resolves.toBeUndefined();
    await expect(recordOrderReversedTraceability(revEvent, NOW, { strict: true })).rejects.toMatchObject({ status: 503 });

    // strict: true throws 503 when reversal upsert save fails
    createWixMockRouter({
      oauthToken: 'tok',
      inMemoryCms: [{ id: 'promo_save_fail', data: { code: 'SAVE10', instrumentKind: 'PROMO_COUPON', status: 'REDEEMED', orderId: 'ord-strict-save', notes: '' } }],
      couponsQuery: { coupons: [] },
      cmsSave: () => jsonResponse({ error: 'save down' }, 500),
    });
    await expect(
      recordOrderReversedTraceability(makeOrderEvent({ eventType: 'order_canceled', orderId: 'ord-strict-save' }), NOW, { strict: true })
    ).rejects.toMatchObject({ name: 'WixUpstreamError', status: 503 });

    // Gap #9: claimWingmanFriendCoupon with valid native code + empty secret & unset env throws WingmanReferralError('upstream', 503) with 0 coupon POSTs
    vi.stubEnv('WIX_LOYALTY_REFERRAL_SECRET', '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    const nativeWix = createWixMockRouter({
      oauthToken: 'tok',
      referrals: { referringCustomer: { id: 'rc-1', contactId: 'c-ref-native', referralCode: 'zu9EAVVQPYDi' } },
      contactById: { contact: { primaryInfo: { email: 'ref@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [],
      extendedBookings: [],
      couponsCreate: { id: 'must-not-mint' },
    });
    await expect(
      claimWingmanFriendCoupon({
        referralCode: 'zu9EAVVQPYDi',
        friendEmail: 'fresh@pilots.test',
        friendPhone: '052-777-8899',
        secret: '',
        now: NOW,
      })
    ).rejects.toMatchObject({ name: 'WingmanReferralError', code: 'upstream', status: 503 });
    expect(nativeWix.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(0);
    await expect(
      claimWingmanFriendCoupon({
        referralCode: 'zu9EAVVQPYDi',
        friendEmail: 'fresh2@pilots.test',
        friendPhone: '052-777-8890',
        secret: null,
        now: NOW,
      })
    ).rejects.toBeInstanceOf(WingmanReferralError);
    warnSpy.mockRestore();
  });
});
