import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { issuePromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { convertWixLoyaltyCreditsToCoupon } from '@/lib/wix/loyalty-coupon-convert';
import { convertWixLoyaltyCreditsToGiftCard } from '@/lib/wix/loyalty-gift-card-convert';
import { claimWingmanFriendCoupon, settleEligibleWingmanReferrals } from '@/lib/wix/loyalty-referral';
import { issueWingmanReferralCode } from '@/lib/wix/loyalty-referral-token';
import { reverseOrderLoyalty, settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { verifyWixLoyaltyWebhookRequest } from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import {
  maskGiftCardCode,
  PROMO_CONTACT_FIELD_NAMES,
  PROMO_LEDGER_COLLECTION_ID,
  stampContactPromoTraceability,
  upsertPromoLedgerEntry,
} from '@/lib/wix/promo-traceability-ledger';
import {
  fetchOrderGiftCardPayments,
  recordOrderPaidTraceability,
  recordOrderReversedTraceability,
  recordWingmanPayoutTraceability,
} from '@/lib/wix/promo-traceability-orders';
import {
  createWixMockRouter,
  jsonResponse,
  makeLoyaltyAccount,
  makeOrderEvent,
  resetLoyaltyTestCaches,
  signCliOrderWebhook,
  stubManagedWixEnv,
} from './_support/wix-mock-harness';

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

const gcPayment = (
  giftCardPaymentId: string,
  giftCardId: string,
  amount: string | number,
  obfuscatedCode: string,
  opts: { status?: string; voided?: boolean; appId?: string } = {}
) => ({
  status: opts.status ?? 'APPROVED',
  amount: { amount },
  giftcardPaymentDetails: {
    giftCardPaymentId,
    giftCardId,
    ...(opts.appId ? { appId: opts.appId } : {}),
    voided: opts.voided ?? false,
    obfuscatedCode,
  },
});

beforeEach(resetLoyaltyTestCaches);

afterEach(() => {
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lib/wix/promo-traceability-ledger', () => {
  it('normalizes raw and already-masked Gift Card codes to canonical ****-XXXX', () => {
    expect(maskGiftCardCode('************LLNN')).toBe('****-LLNN');
    expect(maskGiftCardCode('************4321')).toBe('****-4321');
    expect(maskGiftCardCode('****-4321')).toBe('****-4321');
    expect(maskGiftCardCode('GC-SECRET-1234-ABCD')).toBe('****-ABCD');
    expect(maskGiftCardCode('RAWCODE9876', '9876')).toBe('****-9876');
    expect(maskGiftCardCode('ab')).toBe('****');
    expect(maskGiftCardCode('****')).toBe('****');
  });

  it('upserts PromoAndReferralLedger with { $date } wrappers, merges existing fields across transitions, and isolates multi-use coupons per order', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({ oauthToken: 'tok-cms', inMemoryCms: true });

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
    for (const q of wix.bodiesFor<{ consistentRead?: boolean }>('/wix-data/v2/items/query')) {
      expect(q.consistentRead).toBe(true);
    }
    const savedBodies = () =>
      wix.bodiesFor<{ dataCollectionId: string; dataItem: { id?: string; data: Record<string, unknown> } }>('/wix-data/v2/items/save');
    expect(savedBodies()[0]).toEqual({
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
    expect(wix.cmsStore).toHaveLength(1);
    expect(savedBodies()[1]?.dataItem.id).toBe('item-1');
    expect(savedBodies()[1]?.dataItem.data).toMatchObject({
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
    expect(savedBodies()[1]?.dataItem.data).not.toHaveProperty('_createdDate');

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
    expect(wix.cmsStore.filter((r) => r.data.code === 'SAVE15')).toHaveLength(2);
  });

  it('resolves Contact extended field keys dynamically via data.fields, caches per isolate & auth epoch, patches with integer body revision, and retries once on HTTP 409', async () => {
    stubManagedWixEnv();
    let conflictGetCalls = 0;
    let conflictPatchCalls = 0;

    const wix = createWixMockRouter({
      oauthToken: 'tok-ext',
      contactExtendedFields: SAMPLE_EXTENDED_FIELDS,
      contactById: (c) => {
        if (c.pathname.endsWith('/contact-409')) {
          conflictGetCalls += 1;
          return { contact: { id: 'contact-409', revision: conflictGetCalls === 1 ? '14' : 15 } };
        }
        return { contact: { id: 'contact-77', revision: 14 } };
      },
      contactPatch: (c) => {
        if (c.pathname.endsWith('/contact-409')) {
          conflictPatchCalls += 1;
          return conflictPatchCalls === 1
            ? jsonResponse({ error: 'revision conflict' }, 409)
            : { contact: { id: 'contact-409', revision: 16 } };
        }
        return { contact: { id: 'contact-77', revision: 15 } };
      },
    });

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
        lastGiftCardUsed: '****-LLNN (₪200, #10500)',
      })
    ).toBe(true);

    // Second stamp reused the per-isolate TTL cache (only 1 extended-fields query!)
    expect(wix.callsFor('/contacts/v4/extended-fields/query')).toHaveLength(1);
    const patchCalls = wix.callsFor('/contacts/v4/contacts/', 'PATCH');
    expect(patchCalls).toHaveLength(2);
    expect(patchCalls[0]?.url).toBe('https://www.wixapis.com/contacts/v4/contacts/contact-77');
    expect(patchCalls[0]?.body).toEqual({
      revision: 14,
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
      revision: 14,
      info: {
        extendedFields: {
          items: {
            'custom.last-promo-jkl': 'WINGMAN-11223344 (#10500)',
            'custom.last-gc-mno': '****-LLNN (₪200, #10500)',
          },
        },
      },
    });

    // HTTP 409 conflict re-fetches fresh revision and retries PATCH once with integer revision
    expect(await stampContactPromoTraceability('contact-409', { wingmanStatus: 'REDEEMED (#10501)' })).toBe(true);
    expect(conflictGetCalls).toBe(2);
    expect(conflictPatchCalls).toBe(2);
    const allPatches = wix.callsFor('/contacts/v4/contacts/', 'PATCH');
    expect(allPatches[2]?.body).toMatchObject({ revision: 14 });
    expect(allPatches[3]?.body).toMatchObject({ revision: 15 });

    // Auth epoch bump invalidates the TTL cache
    resetManagedWixAppAuthForTests();
    await stampContactPromoTraceability('contact-77', { wingmanStatus: 'PAYOUT_SENT' });
    expect(wix.callsFor('/contacts/v4/extended-fields/query')).toHaveLength(2);
  });

  it('parses lowercase giftcardPaymentDetails (and fallback), filters approved & non-voided, and never leaks unmasked codes', async () => {
    stubManagedWixEnv();
    createWixMockRouter({
      oauthToken: 'tok-pay',
      orderPayments: {
        orderTransactions: {
          payments: [
            gcPayment('gcp-1', 'gc-id-1', '200.00', '************LLNN', { appId: '225dd912-7dea-4738-8688-4b8c695b729a' }),
            gcPayment('gcp-2', 'gc-id-2', 100, 'UNMASKED-BEARER-9988'),
            gcPayment('gcp-void', 'gc-v', '300', '************VOID', { voided: true }),
            gcPayment('gcp-pend', 'gc-p', '150', '************PEND', { status: 'PENDING' }),
            { status: 'APPROVED', amount: { amount: '490' } },
          ],
        },
      },
    });

    expect(await fetchOrderGiftCardPayments('ord-gc-1')).toEqual([
      {
        giftCardPaymentId: 'gcp-1',
        giftCardId: 'gc-id-1',
        appId: '225dd912-7dea-4738-8688-4b8c695b729a',
        obfuscatedCode: '****-LLNN',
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
    stubManagedWixEnv();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    createWixMockRouter({
      oauthToken: 'tok-fail',
      routes: [
        { match: '/contacts/', handle: jsonResponse({ error: 'not found' }, 404) },
        { match: '/wix-data/', handle: jsonResponse({ error: 'cms down' }, 500) },
        { match: '/ecom/v1/payments/', handle: () => { throw new Error('socket hangup'); } },
      ],
    });

    expect(await stampContactPromoTraceability('c-404', { wingmanStatus: 'CLAIMED' })).toBe(false);
    expect(await upsertPromoLedgerEntry({ code: 'X', instrumentKind: 'PROMO_COUPON', status: 'ISSUED' })).toBe(false);
    expect(await fetchOrderGiftCardPayments('ord-err')).toEqual([]);
    await expect(
      recordOrderPaidTraceability({
        event: makeOrderEvent({ orderId: 'ord-err', contactId: 'c-404', appliedCouponCodes: ['SAVE10'], hasAnyDiscount: true }),
        now: NOW,
      })
    ).resolves.toBeUndefined();
    await expect(
      recordOrderReversedTraceability(
        makeOrderEvent({ eventType: 'order_canceled', orderId: 'ord-err', contactId: 'c-404', appliedCouponCodes: ['WINGMAN-12345678'], hasAnyDiscount: true }),
        NOW
      )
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
    const headers = new Headers(await signCliOrderWebhook(rawBody, CLAIM_SECRET, nowSec));

    const parsed = await verifyWixLoyaltyWebhookRequest({
      rawBody,
      headers,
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
    stubManagedWixEnv();
    const contactPatches: Array<{ contactId: string; items: Record<string, string> }> = [];
    let issuedWingmanCode = '';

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

    const wix = createWixMockRouter({
      oauthToken: 'tok-e2e',
      inMemoryCms: true,
      contactExtendedFields: SAMPLE_EXTENDED_FIELDS,
      contactsQuery: [],
      contactCreate: { contact: { id: 'c-friend-new' } },
      contactById: (c) => {
        if (c.pathname.endsWith('/c-referrer-1')) {
          return {
            contact: {
              id: 'c-referrer-1',
              revision: 2,
              primaryInfo: { email: 'captain@simdream.test', phone: '+972509998877' },
              info: { name: { first: 'Captain', last: 'Avi' } },
            },
          };
        }
        return { contact: { id: c.pathname.split('/').pop()!, revision: 5, primaryInfo: { email: 'friend@example.com' } } };
      },
      contactPatch: (c) => {
        expect(c.url).not.toContain('?revision=');
        const cid = c.pathname.split('/contacts/v4/contacts/')[1]!;
        const body = c.body as { revision: number; info: { extendedFields: { items: Record<string, string> } } };
        expect(Number.isInteger(body.revision)).toBe(true);
        contactPatches.push({ contactId: cid, items: body.info.extendedFields.items });
        return { contact: { id: cid, revision: body.revision + 1 } };
      },
      extendedBookings: [],
      couponsQuery: (c) => {
        const filter = (c.body as { query: { filter: string } }).query.filter;
        return { coupons: filter.includes('specification.name') ? [{ id: 'cpn-used-1', numberOfUsages: 1 }] : [] };
      },
      couponsCreate: { id: 'cpn-new' },
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      giftCardsCreate: (c) =>
        (c.body as { idempotencyKey?: string })?.idempotencyKey?.startsWith('referral-gc:')
          ? { giftCard: { id: 'gc-payout-100', code: 'PAYOUT-SECRET-7777' } }
          : { giftCard: { id: 'gc-conv-200', code: 'SECRET-BEARER-4321' } },
      giftCardSendEmail: { ok: true },
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-1', contactId: 'c-member-1', revision: 3, balance: 3000, earned: 3000 }),
      loyaltyTransactions: [],
      loyaltyCouponsQuery: [],
      loyaltyRewards: {
        rewards: [{ id: 'rew-flight', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: '100' }, pointsCost: '850' } }],
      },
      loyaltyCouponsCreate: { coupon: { id: 'lc-1', couponReference: { code: 'CREW-VOUCH-99', specification: { moneyOffAmount: '100' } } } },
      adjustPoints: { account: { id: 'acc-1', revision: 4, points: { balance: 800 } } },
      orderPayments: (c) =>
        c.pathname.endsWith('/ord-paid-wing')
          ? { orderTransactions: { payments: [gcPayment('gcp-paid-1', 'gc-paid-1', '150', '************5566')] } }
          : { orderTransactions: { payments: [] } },
      ordersSearch: () => ({
        orders: [{
          id: 'ord-paid-wing',
          status: 'APPROVED',
          paymentStatus: 'PAID',
          buyerInfo: { contactId: 'c-friend-new', email: 'friend@example.com' },
          coupon: { name: 'Wingman ref:c-referrer-1', code: issuedWingmanCode },
          lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, endDate: '2026-12-10T10:00:00.000Z' }],
        }],
        metadata: { hasNext: false },
      }),
      routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred' } } }],
    });
    const lastCmsSave = () =>
      wix.bodiesFor<{ dataItem: { id?: string; data: Record<string, unknown> } }>('/wix-data/v2/items/save').at(-1)?.dataItem.data;

    // 1. Wingman friend claim -> ISSUED + Contact stamp
    const wingmanClaim = await claimWingmanFriendCoupon({
      referralCode,
      friendEmail: 'friend@example.com',
      friendPhone: '050-123-4567',
      friendName: 'Noa Tal',
      secret: CLAIM_SECRET,
      now: NOW,
    });
    issuedWingmanCode = wingmanClaim.code;
    expect(lastCmsSave()).toMatchObject({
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
    expect(lastCmsSave()).toMatchObject({
      code: 'CREW-VOUCH-99',
      instrumentKind: 'LOYALTY_VOUCHER',
      status: 'ISSUED',
      customerContactId: 'c-member-1',
      customerEmail: 'member@simdream.test',
      discountIls: 100,
    });

    // 3. Loyalty gift card conversion -> GIFT_CARD ISSUED with MASKED code (never SECRET-BEARER-4321, no giftCardPaymentId!)
    await convertWixLoyaltyCreditsToGiftCard({
      memberId: 'm-1',
      contactId: 'c-member-1',
      senderEmail: 'member@simdream.test',
      friendEmail: 'buddy@example.com',
      nowMs: NOW.getTime(),
    });
    const gcSave = lastCmsSave();
    expect(gcSave).toMatchObject({ code: '****-4321', giftCardCode: '****-4321', instrumentKind: 'GIFT_CARD', status: 'ISSUED', discountIls: 200 });
    expect(gcSave).not.toHaveProperty('giftCardPaymentId');
    expect(String(gcSave?.notes)).toContain('giftCardId:gc-conv-200');
    expect(JSON.stringify(gcSave)).not.toContain('SECRET-BEARER-4321');

    // 4. Paid order with Wingman coupon + Birthday claim + Gift Card payment -> REDEEMED rows + Contact stamps
    const paidEvent = makeOrderEvent({
      orderId: 'ord-paid-wing',
      orderNumber: '10555',
      contactId: 'c-friend-new',
      customerEmail: 'friend@example.com',
      orderTotalIls: 490,
      appliedCouponCodes: [wingmanClaim.code],
      appliedCoupons: [{ code: wingmanClaim.code, name: 'Wingman ref:c-referrer-1', amountIls: 50 }],
      hasAnyDiscount: true,
      lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: birthdayToken }],
    });
    expect(await settlePaidOrderLoyalty(paidEvent, { claimSecret: CLAIM_SECRET, now: NOW })).toEqual({
      action: 'ineligible-discounted',
      earnedIls: 0,
    });
    expect(wix.cmsStore.find((r) => r.data.code === wingmanClaim.code)?.data).toMatchObject({
      status: 'REDEEMED',
      orderId: 'ord-paid-wing',
      orderNumber: '10555',
      claimedAt: { $date: NOW.toISOString() },
      redeemedAt: { $date: NOW.toISOString() },
    });
    expect(wix.cmsStore.find((r) => r.data.giftCardPaymentId === 'gcp-paid-1')?.data).toMatchObject({
      instrumentKind: 'GIFT_CARD',
      code: '****-5566',
      giftCardCode: '****-5566',
      giftCardPaidIls: 150,
      status: 'REDEEMED',
    });
    expect(contactPatches.at(-1)).toEqual({
      contactId: 'c-friend-new',
      items: {
        'custom.last-promo-jkl': `${wingmanClaim.code} (#10555)`,
        'custom.wingman-status-ghi': 'REDEEMED (#10555)',
        'custom.last-gc-mno': '****-5566 (₪150, #10555)',
      },
    });

    // 4b. Guest paid order (contactId: null) still logs CMS row by orderId, skips Contact patch
    const patchesBeforeGuest = contactPatches.length;
    expect(
      await settlePaidOrderLoyalty(
        makeOrderEvent({ orderId: 'ord-guest-1', contactId: null, appliedCouponCodes: ['WELCOME50'], hasAnyDiscount: true }),
        { now: NOW }
      )
    ).toEqual({ action: 'ignored-no-contact', earnedIls: 0 });
    expect(wix.cmsStore.find((r) => r.data.orderId === 'ord-guest-1')?.data).toMatchObject({
      code: 'WELCOME50',
      instrumentKind: 'PROMO_COUPON',
      status: 'REDEEMED',
    });
    expect(contactPatches.length).toBe(patchesBeforeGuest);

    // 5. Wingman payout settlement -> PAYOUT_SENT + payoutGiftCardId + Contact stamp
    const settledRef = await settleEligibleWingmanReferrals({ now: NOW });
    expect(settledRef.issuedCount).toBe(1);
    expect(wix.cmsStore.find((r) => r.data.code === wingmanClaim.code)?.data).toMatchObject({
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
    await reverseOrderLoyalty({ ...paidEvent, eventType: 'order_refunded' }, { claimSecret: CLAIM_SECRET, now: NOW });
    const reversedRows = wix.cmsStore.filter((r) => r.data.orderId === 'ord-paid-wing');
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

  it('Audit #2, #4, #5, #6: deduplicates concurrent webhooks via deterministic IDs, isolates Wingman payout from Gift Card rows, matches split-tender & ISSUED Gift Cards, and preserves LOYALTY_VOUCHER kind on random codes', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      oauthToken: 'tok-audit',
      inMemoryCms: [
        { id: 'issued-gc-4321', data: { code: '****-4321', giftCardCode: '****-4321', instrumentKind: 'GIFT_CARD', status: 'ISSUED', customerContactId: 'c-buyer', claimedAt: { $date: '2026-12-01T10:00:00.000Z' } } },
        { id: 'issued-lv-rand', data: { code: '7278R54R4TVT', instrumentKind: 'LOYALTY_VOUCHER', status: 'ISSUED', customerContactId: 'c-buyer', discountIls: 100, claimedAt: { $date: '2026-12-02T10:00:00.000Z' } } },
        { id: 'row-gc-on-wing-order', data: { code: '****-8899', giftCardCode: '****-8899', giftCardPaymentId: 'gcp-wing-ord', instrumentKind: 'GIFT_CARD', status: 'REDEEMED', orderId: 'ord-gc-only-wing', giftCardPaidIls: 200 } },
        { id: 'issued-wing-fall', data: { code: 'WINGMAN-FALL1234', instrumentKind: 'WINGMAN_REFERRAL', status: 'ISSUED', referrerContactId: 'c-ref-fall', claimedAt: { $date: '2026-12-03T10:00:00.000Z' } } },
      ],
      contactExtendedFields: SAMPLE_EXTENDED_FIELDS,
      contactById: { contact: { id: 'c-buyer', revision: 3 } },
      contactPatch: { contact: { id: 'c-buyer', revision: 4 } },
      orderPayments: (c) =>
        c.pathname.endsWith('/ord-split-gc')
          ? {
              orderTransactions: {
                payments: [
                  gcPayment('gcp-split-1', 'gc-s1', '200', '************4321'),
                  gcPayment('gcp-split-2', 'gc-s2', '150', '************4321'),
                ],
              },
            }
          : { orderTransactions: { payments: [] } },
    });

    // #2: Concurrent onOrderApproved + onOrderPaymentStatusUpdated for generic coupon upsert ONE deterministic row
    const raceEvent = makeOrderEvent({
      orderId: 'ord-race-1',
      contactId: 'c-buyer',
      appliedCouponCodes: ['SAVE20'],
      appliedCoupons: [{ code: 'SAVE20', amountIls: 80 }],
      hasAnyDiscount: true,
    });
    await Promise.all([
      recordOrderPaidTraceability({ event: raceEvent, now: NOW }),
      recordOrderPaidTraceability({ event: raceEvent, now: NOW }),
    ]);
    const raceRows = wix.cmsStore.filter((r) => r.data.orderId === 'ord-race-1');
    expect(raceRows).toHaveLength(1);
    expect(raceRows[0]?.id).toBe('order-ord-race-1-coupon-SAVE20');
    const queries = wix.bodiesFor<{ consistentRead?: boolean }>('/wix-data/v2/items/query');
    expect(queries.length).toBeGreaterThan(0);
    for (const q of queries) expect(q.consistentRead).toBe(true);

    // #5 + #6: Split-tender two Gift Cards (same last-4 ************4321) + random Loyalty Voucher with Hebrew coupon.name
    const splitEvent = makeOrderEvent({
      orderId: 'ord-split-gc',
      orderNumber: '10888',
      contactId: 'c-buyer',
      appliedCouponCodes: ['7278R54R4TVT'],
      appliedCoupons: [{ code: '7278R54R4TVT', name: 'הנחת מועדון', amountIls: 100 }],
      hasAnyDiscount: true,
    });
    await recordOrderPaidTraceability({ event: splitEvent, now: NOW });
    await recordOrderPaidTraceability({ event: splitEvent, now: NOW });

    const lvRows = wix.cmsStore.filter((r) => r.data.code === '7278R54R4TVT');
    expect(lvRows).toHaveLength(1);
    expect(lvRows[0]).toEqual({
      id: 'issued-lv-rand',
      data: expect.objectContaining({
        code: '7278R54R4TVT',
        instrumentKind: 'LOYALTY_VOUCHER',
        status: 'REDEEMED',
        orderId: 'ord-split-gc',
        claimedAt: { $date: '2026-12-02T10:00:00.000Z' },
        redeemedAt: { $date: NOW.toISOString() },
      }),
    });

    const gcRows = wix.cmsStore.filter((r) => r.data.orderId === 'ord-split-gc' && r.data.instrumentKind === 'GIFT_CARD');
    expect(gcRows).toHaveLength(2);
    expect(gcRows.find((r) => r.data.giftCardPaymentId === 'gcp-split-1')).toMatchObject({
      id: 'issued-gc-4321',
      data: expect.objectContaining({ code: '****-4321', giftCardCode: '****-4321', giftCardPaidIls: 200, status: 'REDEEMED', claimedAt: { $date: '2026-12-01T10:00:00.000Z' } }),
    });
    expect(gcRows.find((r) => r.data.giftCardPaymentId === 'gcp-split-2')).toMatchObject({
      id: 'order-ord-split-gc-gc-gcp-split-2',
      data: expect.objectContaining({ code: '****-4321', giftCardCode: '****-4321', giftCardPaidIls: 150, status: 'REDEEMED' }),
    });

    // #4: Wingman payout when orderId only has a GIFT_CARD row falls through to couponCode lookup and leaves GIFT_CARD row untouched
    await recordWingmanPayoutTraceability({
      orderId: 'ord-gc-only-wing',
      couponCode: 'WINGMAN-FALL1234',
      buyerContactId: 'c-buyer',
      referrerContactId: 'c-ref-fall',
      payoutGiftCardId: 'gc-payout-fall',
      now: NOW,
    });
    expect(wix.cmsStore.find((r) => r.id === 'row-gc-on-wing-order')?.data).toMatchObject({
      instrumentKind: 'GIFT_CARD',
      status: 'REDEEMED',
      giftCardPaymentId: 'gcp-wing-ord',
      giftCardPaidIls: 200,
    });
    expect(wix.cmsStore.find((r) => r.id === 'issued-wing-fall')?.data).toMatchObject({
      code: 'WINGMAN-FALL1234',
      instrumentKind: 'WINGMAN_REFERRAL',
      status: 'PAYOUT_SENT',
      orderId: 'ord-gc-only-wing',
      payoutGiftCardId: 'gc-payout-fall',
      claimedAt: { $date: '2026-12-03T10:00:00.000Z' },
      settledAt: { $date: NOW.toISOString() },
    });
    expect(wix.callsFor('/wix-data/v2/items/save').length).toBeGreaterThan(0);
  });

  it('Audit #9: preserves issuance notes across ISSUED -> REDEEMED without duplication and prevents retail Gift Card suffix collision from overwriting unspent Friend Gift Card', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      oauthToken: 'tok-f9',
      contactExtendedFields: [],
      inMemoryCms: [
        {
          id: 'issued-lv-notes',
          data: {
            code: 'CREW-NOTES-200',
            instrumentKind: 'LOYALTY_VOUCHER',
            status: 'ISSUED',
            customerContactId: 'c-pilot',
            discountIls: 200,
            claimedAt: { $date: '2026-12-01T10:00:00.000Z' },
            notes: 'scope:flight; pointsSpent:1800; couponId:cpn-200',
          },
        },
        {
          id: 'issued-friend-gc-4321',
          data: {
            code: '****-4321',
            giftCardCode: '****-4321',
            instrumentKind: 'GIFT_CARD',
            status: 'ISSUED',
            customerContactId: 'c-friend',
            discountIls: 200,
            claimedAt: { $date: '2026-12-01T11:00:00.000Z' },
            notes: 'giftCardId:gc-friend-4321; pointsSpent:2200; sender:pilot@example.com',
          },
        },
      ],
      orderPayments: (c) =>
        c.pathname.endsWith('/ord-retail-collision')
          ? { orderTransactions: { payments: [gcPayment('gcp-retail-1', 'gc-retail-other-4321', '500', '************4321')] } }
          : { orderTransactions: { payments: [gcPayment('gcp-friend-1', 'gc-friend-4321', '200', '************4321')] } },
    });

    // 1. Loyalty voucher ISSUED -> REDEEMED preserves issuance notes & appends redemption coupon name once (idempotent on replay)
    const lvEvent = makeOrderEvent({
      orderId: 'ord-retail-collision',
      orderNumber: '10901',
      contactId: 'c-stranger',
      appliedCouponCodes: ['CREW-NOTES-200'],
      appliedCoupons: [{ code: 'CREW-NOTES-200', name: 'Crew Club ₪200 Flight Voucher', amountIls: 200 }],
      hasAnyDiscount: true,
    });
    await recordOrderPaidTraceability({ event: lvEvent, now: NOW });
    await recordOrderPaidTraceability({ event: lvEvent, now: NOW });

    const lvRow = wix.cmsStore.find((r) => r.id === 'issued-lv-notes');
    expect(lvRow?.data.status).toBe('REDEEMED');
    expect(lvRow?.data.notes).toBe('scope:flight; pointsSpent:1800; couponId:cpn-200 | Crew Club ₪200 Flight Voucher');

    // 2. Retail Gift Card sharing suffix ****-4321 (different giftCardId) did NOT touch unspent Friend Gift Card row!
    const friendRowAfterRetail = wix.cmsStore.find((r) => r.id === 'issued-friend-gc-4321');
    expect(friendRowAfterRetail?.data.status).toBe('ISSUED');
    expect(friendRowAfterRetail?.data.orderId).toBeUndefined();
    expect(friendRowAfterRetail?.data.notes).toBe('giftCardId:gc-friend-4321; pointsSpent:2200; sender:pilot@example.com');

    expect(wix.cmsStore.find((r) => r.id === 'order-ord-retail-collision-gc-gcp-retail-1')?.data).toMatchObject({
      code: '****-4321',
      instrumentKind: 'GIFT_CARD',
      status: 'REDEEMED',
      orderId: 'ord-retail-collision',
      giftCardPaidIls: 500,
      notes: 'giftCardId:gc-retail-other-4321',
    });

    // 3. Actual Friend Gift Card redemption (matching giftCardId:gc-friend-4321) transitions ISSUED -> REDEEMED and preserves issuance notes without duplicate giftCardId
    await recordOrderPaidTraceability({
      event: makeOrderEvent({ orderId: 'ord-friend-actual', orderNumber: '10902', contactId: 'c-friend' }),
      now: NOW,
    });
    expect(wix.cmsStore.find((r) => r.id === 'issued-friend-gc-4321')?.data).toMatchObject({
      status: 'REDEEMED',
      orderId: 'ord-friend-actual',
      giftCardPaymentId: 'gcp-friend-1',
      giftCardPaidIls: 200,
      claimedAt: { $date: '2026-12-01T11:00:00.000Z' },
      notes: 'giftCardId:gc-friend-4321; pointsSpent:2200; sender:pilot@example.com',
    });
  });
});
