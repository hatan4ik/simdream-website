import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreUsedWixCouponByCode } from '@/lib/wix/gift-certificate-coupons';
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
  stubManagedWixEnv,
} from './_support/wix-mock-harness';

const NOW = new Date('2026-12-22T20:00:00.000Z');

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

  it('omits limitPerCustomer when unset and skips inactive, unlimited, or still-available coupons', async () => {
    const patches: unknown[] = [];
    let currentCoupon: Record<string, unknown> = {
      id: 'cpn-2',
      numberOfUsages: 1,
      specification: { code: 'CREW-100', active: true, usageLimit: 1 },
    };
    createWixMockRouter({
      oauthToken: 'tok',
      fallback: (ctx) => {
        if (ctx.pathname.endsWith('/stores/v2/coupons/query')) {
          return jsonResponse({ coupons: [currentCoupon] });
        }
        if (ctx.method === 'PATCH' && ctx.pathname.includes('/stores/v2/coupons/')) {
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
    currentCoupon = { id: 'cpn-2', numberOfUsages: 1, specification: { code: 'CREW-100', active: false, usageLimit: 1 } };
    expect(await restoreUsedWixCouponByCode('CREW-100')).toBe('inactive');

    currentCoupon = { id: 'cpn-2', numberOfUsages: 5, specification: { code: 'CREW-100', active: true } };
    expect(await restoreUsedWixCouponByCode('CREW-100')).toBe('not-limited');

    currentCoupon = { id: 'cpn-2', numberOfUsages: 0, specification: { code: 'CREW-100', active: true, usageLimit: 1 } };
    expect(await restoreUsedWixCouponByCode('CREW-100')).toBe('still-available');
    expect(patches).toHaveLength(0);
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

  it('restores single-use SDGC-* and LOYALTY_VOUCHER coupons on canceled flight idempotently and skips PAYOUT_SENT', async () => {
    const patchPaths: string[] = [];
    const wix = createWixMockRouter({
      oauthToken: 'tok',
      contactExtendedFields: [],
      inMemoryCms: [
        { id: 'giftcert_buy_1', data: { code: 'SDGC-60-AAAABBBB', instrumentKind: 'GIFT_CERTIFICATE', status: 'REDEEMED', orderId: 'ord-buy-gc', notes: 'couponId:c-gc;redeemedOrder:ord-flight-1' } },
        { id: 'lv_1', data: { code: 'CREW-100', instrumentKind: 'LOYALTY_VOUCHER', status: 'REDEEMED', orderId: 'ord-flight-1', notes: '' } },
        { id: 'wm_paid', data: { code: 'WINGMAN-PAID', instrumentKind: 'WINGMAN_REFERRAL', status: 'PAYOUT_SENT', orderId: 'ord-flight-1', notes: '' } },
      ],
      fallback: (ctx) => {
        if (ctx.pathname.endsWith('/stores/v2/coupons/query')) {
          const body = ctx.body as { query?: { filter?: string } };
          const filter = JSON.parse(body.query?.filter ?? '{}') as { 'specification.code'?: { $eq?: string } };
          const code = filter['specification.code']?.$eq;
          if (code === 'SDGC-60-AAAABBBB') {
            return jsonResponse({ coupons: [{ id: 'c-gc', numberOfUsages: 1, specification: { code, active: true, usageLimit: 1 } }] });
          }
          if (code === 'CREW-100') {
            return jsonResponse({ coupons: [{ id: 'c-lv', numberOfUsages: 1, specification: { code, active: true, usageLimit: 1, limitPerCustomer: 1 } }] });
          }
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
      appliedCouponCodes: ['SDGC-60-AAAABBBB', 'CREW-100'],
    });
    await recordOrderReversedTraceability(canceledFlight, NOW);
    // Repeat webhook must be strictly idempotent (no second PATCH!).
    await recordOrderReversedTraceability(canceledFlight, NOW);

    expect(patchPaths).toEqual([
      '/stores/v2/coupons/c-lv',
      '/stores/v2/coupons/c-gc',
    ]);
    expect(wix.cmsStore.find((r) => r.id === 'giftcert_buy_1')?.data).toMatchObject({ status: 'ISSUED', orderId: 'ord-buy-gc' });
    expect(String(wix.cmsStore.find((r) => r.id === 'giftcert_buy_1')?.data.notes)).toContain('restoredForOrder:ord-flight-1');
    expect(wix.cmsStore.find((r) => r.id === 'lv_1')?.data.status).toBe('ISSUED');
    expect(wix.cmsStore.find((r) => r.id === 'wm_paid')?.data.status).toBe('REVERSED');
  });
});
