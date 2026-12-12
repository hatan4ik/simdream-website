import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { issuePromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { convertWixLoyaltyCreditsToCoupon, resetLoyaltyRewardCacheForTests } from '@/lib/wix/loyalty-coupon-convert';
import { convertWixLoyaltyCreditsToGiftCard } from '@/lib/wix/loyalty-gift-card-convert';
import {
  claimWingmanFriendCoupon,
  resetWingmanReferralReadCacheForTests,
  settleEligibleWingmanReferrals,
} from '@/lib/wix/loyalty-referral';
import { resetWingmanContactLabelCacheForTests } from '@/lib/wix/loyalty-referral-contacts';
import { issueWingmanReferralCode } from '@/lib/wix/loyalty-referral-token';
import { reverseOrderLoyalty, settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { verifyWixLoyaltyWebhookRequest, type WixOrderWebhookEvent } from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import {
  maskGiftCardCode,
  PROMO_CONTACT_FIELD_NAMES,
  PROMO_LEDGER_COLLECTION_ID,
  resetPromoTraceabilityCachesForTests,
  stampContactPromoTraceability,
  upsertPromoLedgerEntry,
} from '@/lib/wix/promo-traceability-ledger';
import {
  fetchOrderGiftCardPayments,
  recordOrderPaidTraceability,
  recordOrderReversedTraceability,
} from '@/lib/wix/promo-traceability-orders';

const MANAGED_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
};
const CLAIM_SECRET = 'promo-traceability-test-hmac-secret-at-least-32-bytes';
const NOW = new Date('2026-12-12T12:00:00.000Z');
const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;

const SAMPLE_EXTENDED_FIELDS = [
  { key: 'custom.referred-by-abc', displayName: PROMO_CONTACT_FIELD_NAMES.referredBy },
  { key: 'custom.wingman-code-def', displayName: PROMO_CONTACT_FIELD_NAMES.wingmanCodeIssued },
  { key: 'custom.wingman-status-ghi', displayName: PROMO_CONTACT_FIELD_NAMES.wingmanStatus },
  { key: 'custom.last-promo-jkl', displayName: PROMO_CONTACT_FIELD_NAMES.lastPromoUsed },
  { key: 'custom.last-gc-mno', displayName: PROMO_CONTACT_FIELD_NAMES.lastGiftCardUsed },
];

function stubManagedEnv() {
  for (const [k, v] of Object.entries(MANAGED_ENV)) vi.stubEnv(k, v);
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

beforeEach(() => {
  resetManagedWixAppAuthForTests();
  resetPromoTraceabilityCachesForTests();
  resetLoyaltyRewardCacheForTests();
  resetWingmanReferralReadCacheForTests();
  resetWingmanContactLabelCacheForTests();
});

afterEach(() => {
  resetManagedWixAppAuthForTests();
  resetPromoTraceabilityCachesForTests();
  resetLoyaltyRewardCacheForTests();
  resetWingmanReferralReadCacheForTests();
  resetWingmanContactLabelCacheForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lib/wix/promo-traceability-ledger', () => {
  it('masks raw Gift Card codes while preserving Wix obfuscatedCode strings', () => {
    expect(maskGiftCardCode('************LLNN')).toBe('************LLNN');
    expect(maskGiftCardCode('GC-SECRET-1234-ABCD')).toBe('****-ABCD');
    expect(maskGiftCardCode('RAWCODE9876', '9876')).toBe('****-9876');
    expect(maskGiftCardCode('ab')).toBe('****');
  });

  it('upserts PromoAndReferralLedger with { $date } wrappers, merges existing fields across transitions, and isolates multi-use coupons per order', async () => {
    stubManagedEnv();
    const savedBodies: Array<{ dataCollectionId: string; dataItem: { id?: string; data: Record<string, unknown> } }> = [];
    const store: Array<{ id: string; data: Record<string, unknown> }> = [];
    let seq = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-cms', expires_in: 3600 });
        if (url.endsWith('/wix-data/v2/items/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: Record<string, { $eq?: string }> } };
          const filter = body.query.filter;
          const matches = store.filter((row) =>
            Object.entries(filter).every(([k, cond]) => row.data[k] === cond.$eq)
          );
          return jsonRes({ dataItems: matches });
        }
        if (url.endsWith('/wix-data/v2/items/save')) {
          const body = JSON.parse(String(init?.body)) as { dataCollectionId: string; dataItem: { id?: string; data: Record<string, unknown> } };
          savedBodies.push(body);
          const id = body.dataItem.id ?? `item-${++seq}`;
          const idx = store.findIndex((r) => r.id === id);
          const storedRow = { id, data: { _id: id, _createdDate: '2026-12-12T10:00:00Z', ...body.dataItem.data } };
          if (idx >= 0) store[idx] = storedRow;
          else store.push(storedRow);
          return jsonRes({ dataItem: storedRow });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    // 1. ISSUED Wingman row
    expect(
      await upsertPromoLedgerEntry({
        code: 'WINGMAN-AABBCCDD',
        instrumentKind: 'WINGMAN_REFERRAL',
        status: 'ISSUED',
        customerContactId: 'c-friend',
        customerEmail: 'friend@example.com',
        customerPhone: '+972501234567',
        customerName: 'Dana Levy',
        referrerContactId: 'c-ref',
        referrerEmail: 'captain@example.com',
        discountIls: 50,
        claimedAt: '2026-12-10T09:00:00.000Z',
      })
    ).toBe(true);
    expect(savedBodies[0]).toEqual({
      dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
      dataItem: {
        data: {
          code: 'WINGMAN-AABBCCDD',
          instrumentKind: 'WINGMAN_REFERRAL',
          status: 'ISSUED',
          customerContactId: 'c-friend',
          customerEmail: 'friend@example.com',
          customerPhone: '+972501234567',
          customerName: 'Dana Levy',
          referrerContactId: 'c-ref',
          referrerEmail: 'captain@example.com',
          discountIls: 50,
          claimedAt: { $date: '2026-12-10T09:00:00.000Z' },
        },
      },
    });

    // 2. Transition ISSUED -> REDEEMED merges existing row (preserving claimedAt, referrerEmail, customerPhone, customerName, stripping _id/_createdDate)
    expect(
      await upsertPromoLedgerEntry({
        code: 'WINGMAN-AABBCCDD',
        instrumentKind: 'WINGMAN_REFERRAL',
        status: 'REDEEMED',
        orderId: 'ord-wing-1',
        orderNumber: '10442',
        orderTotalIls: 640,
        redeemedAt: '2026-12-12T12:00:00.000Z',
      })
    ).toBe(true);
    expect(store).toHaveLength(1);
    expect(savedBodies[1]?.dataItem.id).toBe('item-1');
    expect(savedBodies[1]?.dataItem.data).toMatchObject({
      code: 'WINGMAN-AABBCCDD',
      status: 'REDEEMED',
      orderId: 'ord-wing-1',
      orderNumber: '10442',
      referrerContactId: 'c-ref',
      referrerEmail: 'captain@example.com',
      customerPhone: '+972501234567',
      customerName: 'Dana Levy',
      claimedAt: { $date: '2026-12-10T09:00:00.000Z' },
      redeemedAt: { $date: '2026-12-12T12:00:00.000Z' },
    });
    expect(savedBodies[1]?.dataItem.data).not.toHaveProperty('_createdDate');

    // 3. Multi-use promo coupon on two distinct orders creates TWO separate rows (never overwrites first order)
    await upsertPromoLedgerEntry({
      code: 'SAVE15',
      instrumentKind: 'PROMO_COUPON',
      status: 'REDEEMED',
      orderId: 'ord-multi-1',
      discountIls: 100,
      redeemedAt: '2026-12-12T12:00:00.000Z',
    });
    await upsertPromoLedgerEntry({
      code: 'SAVE15',
      instrumentKind: 'PROMO_COUPON',
      status: 'REDEEMED',
      orderId: 'ord-multi-2',
      discountIls: 100,
      redeemedAt: '2026-12-12T13:00:00.000Z',
    });
    expect(store.filter((r) => r.data.code === 'SAVE15')).toHaveLength(2);
  });

  it('resolves Contact extended field keys dynamically via data.fields, caches per isolate & auth epoch, and patches via ?revision=', async () => {
    stubManagedEnv();
    let extQueryCalls = 0;
    const patchCalls: Array<{ url: string; body: Record<string, unknown> }> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-ext', expires_in: 3600 });
        if (url.endsWith('/contacts/v4/extended-fields/query')) {
          extQueryCalls += 1;
          return jsonRes({ fields: SAMPLE_EXTENDED_FIELDS });
        }
        if (url.endsWith('/contacts/v4/contacts/contact-77') && init?.method === 'GET') {
          return jsonRes({ contact: { id: 'contact-77', revision: 14 } });
        }
        if (url.includes('/contacts/v4/contacts/contact-77?revision=14') && init?.method === 'PATCH') {
          patchCalls.push({ url, body: JSON.parse(String(init.body)) as Record<string, unknown> });
          return jsonRes({ contact: { id: 'contact-77', revision: 15 } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    expect(
      await stampContactPromoTraceability('contact-77', {
        referredBy: 'Captain Avi (avi@simdream.test)',
        wingmanCodeIssued: 'WINGMAN-11223344',
        wingmanStatus: 'CLAIMED',
      })
    ).toBe(true);
    expect(
      await stampContactPromoTraceability('contact-77', {
        lastPromoUsed: 'WINGMAN-11223344 (#10500)',
        lastGiftCardUsed: '************LLNN (₪200, #10500)',
      })
    ).toBe(true);

    // Second stamp reused the per-isolate TTL cache (only 1 extended-fields query!)
    expect(extQueryCalls).toBe(1);
    expect(patchCalls).toHaveLength(2);
    expect(patchCalls[0]?.body).toEqual({
      info: {
        extendedFields: {
          items: {
            'custom.referred-by-abc': 'Captain Avi (avi@simdream.test)',
            'custom.wingman-code-def': 'WINGMAN-11223344',
            'custom.wingman-status-ghi': 'CLAIMED',
          },
        },
      },
    });
    expect(patchCalls[1]?.body).toEqual({
      info: {
        extendedFields: {
          items: {
            'custom.last-promo-jkl': 'WINGMAN-11223344 (#10500)',
            'custom.last-gc-mno': '************LLNN (₪200, #10500)',
          },
        },
      },
    });

    // Auth epoch bump invalidates the TTL cache
    resetManagedWixAppAuthForTests();
    await stampContactPromoTraceability('contact-77', { wingmanStatus: 'PAYOUT_SENT' });
    expect(extQueryCalls).toBe(2);
  });

  it('parses lowercase giftcardPaymentDetails (and fallback), filters approved & non-voided, and never leaks unmasked codes', async () => {
    stubManagedEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-pay', expires_in: 3600 });
        if (url.endsWith('/ecom/v1/payments/orders/ord-gc-1')) {
          return jsonRes({
            orderTransactions: {
              payments: [
                // Approved lowercase giftcardPaymentDetails -> INCLUDED
                {
                  status: 'APPROVED',
                  amount: { amount: '200.00' },
                  giftcardPaymentDetails: {
                    giftCardPaymentId: 'gcp-1',
                    giftCardId: 'gc-id-1',
                    appId: '225dd912-7dea-4738-8688-4b8c695b729a',
                    voided: false,
                    obfuscatedCode: '************LLNN',
                  },
                },
                // Approved camelCase fallback with unmasked code -> INCLUDED & MASKED
                {
                  status: 'APPROVED',
                  amount: { amount: 100 },
                  giftCardPaymentDetails: {
                    giftCardPaymentId: 'gcp-2',
                    giftCardId: 'gc-id-2',
                    voided: false,
                    obfuscatedCode: 'UNMASKED-BEARER-9988',
                  },
                },
                // Voided -> EXCLUDED
                {
                  status: 'APPROVED',
                  amount: { amount: '300' },
                  giftcardPaymentDetails: { giftCardPaymentId: 'gcp-void', voided: true, obfuscatedCode: '************VOID' },
                },
                // Pending -> EXCLUDED
                {
                  status: 'PENDING',
                  amount: { amount: '150' },
                  giftcardPaymentDetails: { giftCardPaymentId: 'gcp-pend', voided: false, obfuscatedCode: '************PEND' },
                },
                // Non-gift-card payment -> EXCLUDED
                { status: 'APPROVED', amount: { amount: '490' } },
              ],
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const payments = await fetchOrderGiftCardPayments('ord-gc-1');
    expect(payments).toEqual([
      {
        giftCardPaymentId: 'gcp-1',
        giftCardId: 'gc-id-1',
        appId: '225dd912-7dea-4738-8688-4b8c695b729a',
        obfuscatedCode: '************LLNN',
        amountIls: 200,
      },
      {
        giftCardPaymentId: 'gcp-2',
        giftCardId: 'gc-id-2',
        obfuscatedCode: '****-9988',
        amountIls: 100,
      },
    ]);
  });

  it('degrades gracefully without throwing when Wix returns 500/404 or network errors', async () => {
    stubManagedEnv();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-fail', expires_in: 3600 });
        if (url.includes('/contacts/')) return jsonRes({ error: 'not found' }, 404);
        if (url.includes('/wix-data/')) return jsonRes({ error: 'cms down' }, 500);
        if (url.includes('/ecom/v1/payments/')) throw new Error('socket hangup');
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    expect(await stampContactPromoTraceability('c-404', { wingmanStatus: 'CLAIMED' })).toBe(false);
    expect(await upsertPromoLedgerEntry({ code: 'X', instrumentKind: 'PROMO_COUPON', status: 'ISSUED' })).toBe(false);
    expect(await fetchOrderGiftCardPayments('ord-err')).toEqual([]);
    await expect(
      recordOrderPaidTraceability({
        event: {
          eventType: 'order_paid',
          orderId: 'ord-err',
          contactId: 'c-404',
          appliedCouponCodes: ['SAVE10'],
          hasAnyDiscount: true,
          lineItems: [],
        },
        now: NOW,
      })
    ).resolves.toBeUndefined();
    await expect(
      recordOrderReversedTraceability({
        eventType: 'order_canceled',
        orderId: 'ord-err',
        contactId: 'c-404',
        appliedCouponCodes: ['WINGMAN-12345678'],
        hasAnyDiscount: true,
        lineItems: [],
      }, NOW)
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalled();
  });
});

describe('Promo & Referral Traceability end-to-end touchpoints', () => {
  it('parses orderNumber, appliedCoupons, and customer identity on HMAC webhook payloads', async () => {
    const nowSec = Math.floor(NOW.getTime() / 1_000);
    const rawBody = JSON.stringify({
      eventType: 'ORDER_PAID',
      order: {
        id: 'ord-wh-1',
        number: 10999,
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'c-wh', email: 'pilot@example.com' },
        billingInfo: { contactDetails: { firstName: 'Avi', lastName: 'Cohen', phone: '+972501112233' } },
        priceSummary: { total: { amount: '640' } },
        appliedDiscounts: [
          { coupon: { code: 'WINGMAN-AABB1122', name: 'Wingman ref:c-ref-9' }, discountAmount: { amount: '50' } },
        ],
        lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 640 }],
      },
    });
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(CLAIM_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sigBytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${nowSec}.${rawBody}`)));
    const sig = Buffer.from(sigBytes).toString('base64').replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

    const parsed = await verifyWixLoyaltyWebhookRequest({
      rawBody,
      headers: new Headers({ 'x-simdream-webhook-timestamp': String(nowSec), 'x-simdream-webhook-signature': sig }),
      webhookConfig: null,
      claimSecret: CLAIM_SECRET,
      now: NOW,
    });
    expect(parsed).toMatchObject({
      eventType: 'order_paid',
      orderId: 'ord-wh-1',
      orderNumber: '10999',
      contactId: 'c-wh',
      customerEmail: 'pilot@example.com',
      customerPhone: '+972501112233',
      customerName: 'Avi Cohen',
      orderTotalIls: 640,
      appliedCouponCodes: ['WINGMAN-AABB1122'],
      appliedCoupons: [{ code: 'WINGMAN-AABB1122', name: 'Wingman ref:c-ref-9', amountIls: 50 }],
    });
  });

  it('wires Wingman claim, voucher convert, gift-card convert (masked), order-paid, order-reversed, and Wingman payout', async () => {
    stubManagedEnv();
    const cmsSaves: Array<{ id?: string; data: Record<string, unknown> }> = [];
    const cmsStore: Array<{ id: string; data: Record<string, unknown> }> = [];
    const contactPatches: Array<{ contactId: string; items: Record<string, string> }> = [];
    let seq = 0;

    const referralCode = await issueWingmanReferralCode({
      contactId: 'c-referrer-1',
      memberId: 'm-referrer-1',
      secret: CLAIM_SECRET,
    });
    const birthdayToken = await issuePromotionClaim({
      promoKind: 'birthday',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-12-20',
      birthdayMonth: 12,
      birthdayDay: 20,
      identityKeys: ['e:friend@example.com'],
      secret: CLAIM_SECRET,
      now: NOW,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-e2e', expires_in: 3600 });
        // Contacts extended fields & patches
        if (url.endsWith('/contacts/v4/extended-fields/query')) return jsonRes({ fields: SAMPLE_EXTENDED_FIELDS });
        if (url.endsWith('/contacts/v4/labels')) return jsonRes({ label: { key: 'custom.wingman-referred' } });
        if (url.endsWith('/contacts/v4/contacts/query')) return jsonRes({ contacts: [] });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts' && init?.method === 'POST') {
          return jsonRes({ contact: { id: 'c-friend-new' } });
        }
        if (url.endsWith('/contacts/v4/contacts/c-referrer-1') && init?.method === 'GET') {
          return jsonRes({
            contact: {
              id: 'c-referrer-1',
              revision: 2,
              primaryInfo: { email: 'captain@simdream.test', phone: '+972509998877' },
              info: { name: { first: 'Captain', last: 'Avi' } },
            },
          });
        }
        if (/\/contacts\/v4\/contacts\/([^/?]+)$/.test(url) && init?.method === 'GET') {
          const cid = url.split('/').pop()!;
          return jsonRes({ contact: { id: cid, revision: 5, primaryInfo: { email: 'friend@example.com' } } });
        }
        if (url.includes('/contacts/v4/contacts/') && init?.method === 'PATCH') {
          const cid = url.split('/contacts/v4/contacts/')[1]!.split('?')[0]!;
          const body = JSON.parse(String(init.body)) as { info: { extendedFields: { items: Record<string, string> } } };
          contactPatches.push({ contactId: cid, items: body.info.extendedFields.items });
          return jsonRes({ contact: { id: cid, revision: 6 } });
        }
        // Wix Data V2 CMS
        if (url.endsWith('/wix-data/v2/items/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: Record<string, { $eq?: string }> } };
          const matches = cmsStore.filter((row) =>
            Object.entries(body.query.filter).every(([k, cond]) => row.data[k] === cond.$eq)
          );
          return jsonRes({ dataItems: matches });
        }
        if (url.endsWith('/wix-data/v2/items/save')) {
          const body = JSON.parse(String(init?.body)) as { dataItem: { id?: string; data: Record<string, unknown> } };
          cmsSaves.push(body.dataItem);
          const id = body.dataItem.id ?? `row-${++seq}`;
          const idx = cmsStore.findIndex((r) => r.id === id);
          const item = { id, data: body.dataItem.data };
          if (idx >= 0) cmsStore[idx] = item;
          else cmsStore.push(item);
          return jsonRes({ dataItem: item });
        }
        // Bookings & Coupons & Gift Cards & Loyalty & Orders
        if (url.includes('/extended-bookings/query')) return jsonRes({ extendedBookings: [] });
        if (url.endsWith('/stores/v2/coupons/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: string } };
          if (body.query.filter.includes('specification.name')) return jsonRes({ coupons: [{ id: 'cpn-used-1', numberOfUsages: 1 }] });
          return jsonRes({ coupons: [] });
        }
        if (url === 'https://www.wixapis.com/stores/v2/coupons' && init?.method === 'POST') return jsonRes({ id: 'cpn-new' });
        if (url.endsWith('/gift-cards/v1/gift-cards/query')) return jsonRes({ giftCards: [], pagingMetadata: { hasNext: false } });
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards' && init?.method === 'POST') {
          const body = JSON.parse(String(init.body)) as { idempotencyKey?: string };
          if (body.idempotencyKey?.startsWith('referral-gc:')) {
            return jsonRes({ giftCard: { id: 'gc-payout-100', code: 'PAYOUT-SECRET-7777' } });
          }
          return jsonRes({ giftCard: { id: 'gc-conv-200', code: 'SECRET-BEARER-4321' } });
        }
        if (url.endsWith('/send-email')) return jsonRes({ ok: true });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-1', contactId: 'c-member-1', revision: 3, points: { balance: 3000, earned: 3000 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
        if (url.endsWith('/loyalty-rewards/v1/rewards')) {
          return jsonRes({
            rewards: [{ id: 'rew-flight', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: '100' }, pointsCost: '850' } }],
          });
        }
        if (url.endsWith('/loyalty-coupons/v1/coupons')) {
          return jsonRes({ coupon: { id: 'lc-1', couponReference: { code: 'CREW-VOUCH-99', specification: { moneyOffAmount: '100' } } } });
        }
        if (url.endsWith('/adjust-points')) return jsonRes({ account: { id: 'acc-1', revision: 4, points: { balance: 800 } } });
        if (url.endsWith('/ecom/v1/payments/orders/ord-paid-wing')) {
          return jsonRes({
            orderTransactions: {
              payments: [
                { status: 'APPROVED', amount: { amount: '150' }, giftcardPaymentDetails: { giftCardPaymentId: 'gcp-paid-1', giftCardId: 'gc-paid-1', voided: false, obfuscatedCode: '************5566' } },
              ],
            },
          });
        }
        if (url.endsWith('/ecom/v1/payments/orders/ord-guest-1')) {
          return jsonRes({ orderTransactions: { payments: [] } });
        }
        if (url.endsWith('/ecom/v1/orders/search')) {
          return jsonRes({
            orders: [{
              id: 'ord-paid-wing',
              status: 'APPROVED',
              paymentStatus: 'PAID',
              buyerInfo: { contactId: 'c-friend-new', email: 'friend@example.com' },
              coupon: { name: 'Wingman ref:c-referrer-1', code: wingmanClaim.code },
              lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, endDate: '2026-12-10T10:00:00.000Z' }],
            }],
            metadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    // 1. Wingman friend claim -> ISSUED + Contact stamp
    const wingmanClaim = await claimWingmanFriendCoupon({
      referralCode,
      friendEmail: 'friend@example.com',
      friendPhone: '050-123-4567',
      friendName: 'Noa Tal',
      secret: CLAIM_SECRET,
      now: NOW,
    });
    expect(cmsSaves.at(-1)?.data).toMatchObject({
      code: wingmanClaim.code,
      instrumentKind: 'WINGMAN_REFERRAL',
      status: 'ISSUED',
      customerContactId: 'c-friend-new',
      referrerContactId: 'c-referrer-1',
      referrerEmail: 'captain@simdream.test',
      claimedAt: { $date: NOW.toISOString() },
    });
    expect(contactPatches.at(-1)).toEqual({
      contactId: 'c-friend-new',
      items: {
        'custom.referred-by-abc': 'Captain Avi (captain@simdream.test)',
        'custom.wingman-code-def': wingmanClaim.code,
        'custom.wingman-status-ghi': 'CLAIMED',
      },
    });

    // 2. Loyalty coupon conversion -> LOYALTY_VOUCHER ISSUED
    await convertWixLoyaltyCreditsToCoupon({
      memberId: 'm-1',
      contactId: 'c-member-1',
      customerEmail: 'member@simdream.test',
      customerName: 'Pilots Club',
    });
    expect(cmsSaves.at(-1)?.data).toMatchObject({
      code: 'CREW-VOUCH-99',
      instrumentKind: 'LOYALTY_VOUCHER',
      status: 'ISSUED',
      customerContactId: 'c-member-1',
      customerEmail: 'member@simdream.test',
      discountIls: 100,
    });

    // 3. Loyalty gift card conversion -> GIFT_CARD ISSUED with MASKED code (never SECRET-BEARER-4321!)
    await convertWixLoyaltyCreditsToGiftCard({
      memberId: 'm-1',
      contactId: 'c-member-1',
      senderEmail: 'member@simdream.test',
      friendEmail: 'buddy@example.com',
      nowMs: NOW.getTime(),
    });
    const gcSave = cmsSaves.at(-1)?.data;
    expect(gcSave).toMatchObject({
      code: '****-4321',
      giftCardCode: '****-4321',
      instrumentKind: 'GIFT_CARD',
      status: 'ISSUED',
      giftCardPaymentId: 'gc-conv-200',
      discountIls: 200,
    });
    expect(JSON.stringify(gcSave)).not.toContain('SECRET-BEARER-4321');

    // 4. Paid order with Wingman coupon + Birthday claim + Gift Card payment -> REDEEMED rows + Contact stamps
    const paidEvent: WixOrderWebhookEvent = {
      eventType: 'order_paid',
      orderId: 'ord-paid-wing',
      orderNumber: '10555',
      contactId: 'c-friend-new',
      customerEmail: 'friend@example.com',
      orderTotalIls: 490,
      appliedCouponCodes: [wingmanClaim.code],
      appliedCoupons: [{ code: wingmanClaim.code, name: 'Wingman ref:c-referrer-1', amountIls: 50 }],
      hasAnyDiscount: true,
      lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: birthdayToken }],
    };
    expect(await settlePaidOrderLoyalty(paidEvent, { claimSecret: CLAIM_SECRET, now: NOW })).toEqual({
      action: 'ineligible-discounted',
      earnedIls: 0,
    });
    const wingRowAfterPay = cmsStore.find((r) => r.data.code === wingmanClaim.code);
    expect(wingRowAfterPay?.data).toMatchObject({
      status: 'REDEEMED',
      orderId: 'ord-paid-wing',
      orderNumber: '10555',
      claimedAt: { $date: NOW.toISOString() },
      redeemedAt: { $date: NOW.toISOString() },
    });
    const gcPaidRow = cmsStore.find((r) => r.data.giftCardPaymentId === 'gcp-paid-1');
    expect(gcPaidRow?.data).toMatchObject({
      instrumentKind: 'GIFT_CARD',
      giftCardCode: '************5566',
      giftCardPaidIls: 150,
      status: 'REDEEMED',
    });
    expect(contactPatches.at(-1)).toEqual({
      contactId: 'c-friend-new',
      items: {
        'custom.last-promo-jkl': `${wingmanClaim.code} (#10555)`,
        'custom.wingman-status-ghi': 'REDEEMED (#10555)',
        'custom.last-gc-mno': '************5566 (₪150, #10555)',
      },
    });

    // 4b. Guest paid order (contactId: null) still logs CMS row by orderId, skips Contact patch
    const patchesBeforeGuest = contactPatches.length;
    expect(
      await settlePaidOrderLoyalty(
        {
          eventType: 'order_paid',
          orderId: 'ord-guest-1',
          contactId: null,
          appliedCouponCodes: ['WELCOME50'],
          hasAnyDiscount: true,
          lineItems: [],
        },
        { now: NOW }
      )
    ).toEqual({ action: 'ignored-no-contact', earnedIls: 0 });
    expect(cmsStore.find((r) => r.data.orderId === 'ord-guest-1')?.data).toMatchObject({
      code: 'WELCOME50',
      instrumentKind: 'PROMO_COUPON',
      status: 'REDEEMED',
    });
    expect(contactPatches.length).toBe(patchesBeforeGuest);

    // 5. Wingman payout settlement -> PAYOUT_SENT + payoutGiftCardId + Contact stamp
    const settledRef = await settleEligibleWingmanReferrals({ now: NOW });
    expect(settledRef.issuedCount).toBe(1);
    expect(cmsStore.find((r) => r.data.code === wingmanClaim.code)?.data).toMatchObject({
      status: 'PAYOUT_SENT',
      payoutGiftCardId: 'gc-payout-100',
      settledAt: { $date: NOW.toISOString() },
      claimedAt: { $date: NOW.toISOString() },
    });
    expect(contactPatches.at(-1)).toEqual({
      contactId: 'c-friend-new',
      items: { 'custom.wingman-status-ghi': 'PAYOUT_SENT' },
    });

    // 6. Order reversed -> marks all ord-paid-wing rows REVERSED + stamps Contact Wingman Status: REVERSED (#10555)
    await reverseOrderLoyalty(
      { ...paidEvent, eventType: 'order_refunded' },
      { claimSecret: CLAIM_SECRET, now: NOW }
    );
    const reversedRows = cmsStore.filter((r) => r.data.orderId === 'ord-paid-wing');
    expect(reversedRows.length).toBeGreaterThanOrEqual(2);
    for (const row of reversedRows) {
      expect(row.data.status).toBe('REVERSED');
      expect(row.data.reversedAt).toEqual({ $date: NOW.toISOString() });
    }
    expect(contactPatches.at(-1)).toEqual({
      contactId: 'c-friend-new',
      items: { 'custom.wingman-status-ghi': 'REVERSED (#10555)' },
    });
  });
});
