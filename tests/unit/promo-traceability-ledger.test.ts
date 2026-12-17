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
import { stampContactPromoTraceability } from '@/lib/wix/promo-traceability-contacts';
import {
  maskGiftCardCode,
  PROMO_CONTACT_FIELD_NAMES,
  PROMO_LEDGER_COLLECTION_ID,
  queryPromoLedgerItems,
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

const cmsRow = (id: string, data: Record<string, unknown>) => ({ id, data });
const rowData = (wix: { cmsStore: Array<{ id: string; data: Record<string, unknown> }> }, id: string) =>
  wix.cmsStore.find((r) => r.id === id)?.data;

beforeEach(resetLoyaltyTestCaches);
afterEach(() => {
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lib/wix/promo-traceability-ledger', () => {
  it.each<[string, string | undefined, string]>([
    ['************LLNN', undefined, '****-LLNN'],
    ['************4321', undefined, '****-4321'],
    ['****-4321', undefined, '****-4321'],
    ['GC-SECRET-1234-ABCD', undefined, '****-ABCD'],
    ['RAWCODE9876', '9876', '****-9876'],
    ['ab', undefined, '****'],
    ['****', undefined, '****'],
  ])('normalizes Gift Card code %j (suffix=%s) to %s', (code, suffix, expected) => {
    expect(maskGiftCardCode(code, suffix)).toBe(expected);
  });

  it('upserts PromoAndReferralLedger with { $date } wrappers, merges transitions, and isolates multi-use coupons per order', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({ oauthToken: 'tok-cms', inMemoryCms: true });

    expect(
      await upsertPromoLedgerEntry({
        code: 'WINGMAN-AABBCCDD', instrumentKind: 'WINGMAN_REFERRAL', status: 'ISSUED',
        customerContactId: 'c-friend', customerEmail: 'friend@example.com', customerPhone: '+972501234567',
        customerName: 'Dana Levy', referrerContactId: 'c-ref', referrerEmail: 'captain@example.com',
        discountIls: 50, claimedAt: '2026-12-10T09:00:00.000Z',
      })
    ).toBe(true);
    for (const q of wix.bodiesFor<{ consistentRead?: boolean }>('/wix-data/v2/items/query')) expect(q.consistentRead).toBe(true);
    const saved = () => wix.bodiesFor<{ dataCollectionId: string; dataItem: { id?: string; data: Record<string, unknown> } }>('/wix-data/v2/items/save');
    expect(saved()[0]).toEqual({
      dataCollectionId: PROMO_LEDGER_COLLECTION_ID,
      dataItem: {
        data: {
          code: 'WINGMAN-AABBCCDD', instrumentKind: 'WINGMAN_REFERRAL', status: 'ISSUED',
          customerContactId: 'c-friend', customerEmail: 'friend@example.com', customerPhone: '+972501234567',
          customerName: 'Dana Levy', referrerContactId: 'c-ref', referrerEmail: 'captain@example.com',
          discountIls: 50, claimedAt: { $date: '2026-12-10T09:00:00.000Z' },
        },
      },
    });

    // Transition ISSUED -> REDEEMED merges existing row and strips _createdDate
    expect(
      await upsertPromoLedgerEntry({
        code: 'WINGMAN-AABBCCDD', instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED',
        orderId: 'ord-wing-1', orderNumber: '10442', orderTotalIls: 640, redeemedAt: '2026-12-12T12:00:00.000Z',
      })
    ).toBe(true);
    expect(wix.cmsStore).toHaveLength(1);
    expect(saved()[1]?.dataItem.id).toBe('item-1');
    expect(saved()[1]?.dataItem.data).toMatchObject({
      code: 'WINGMAN-AABBCCDD', status: 'REDEEMED', orderId: 'ord-wing-1', orderNumber: '10442',
      referrerContactId: 'c-ref', referrerEmail: 'captain@example.com', customerPhone: '+972501234567',
      customerName: 'Dana Levy', claimedAt: { $date: '2026-12-10T09:00:00.000Z' }, redeemedAt: { $date: '2026-12-12T12:00:00.000Z' },
    });
    expect(saved()[1]?.dataItem.data).not.toHaveProperty('_createdDate');

    // Multi-use promo coupon on two distinct orders creates TWO separate rows
    for (const [orderId, redeemedAt] of [['ord-multi-1', '2026-12-12T12:00:00.000Z'], ['ord-multi-2', '2026-12-12T13:00:00.000Z']] as const) {
      await upsertPromoLedgerEntry({ code: 'SAVE15', instrumentKind: 'PROMO_COUPON', status: 'REDEEMED', orderId, discountIls: 100, redeemedAt });
    }
    expect(wix.cmsStore.filter((r) => r.data.code === 'SAVE15')).toHaveLength(2);
  });

  it('resolves Contact extended field keys, caches per isolate & auth epoch, patches with integer revision, and retries once on HTTP 409', async () => {
    stubManagedWixEnv();
    let conflictGetCalls = 0;
    let conflictPatchCalls = 0;
    const wix = createWixMockRouter({
      oauthToken: 'tok-ext',
      contactExtendedFields: SAMPLE_EXTENDED_FIELDS,
      contactById: (c) =>
        c.pathname.endsWith('/contact-409')
          ? { contact: { id: 'contact-409', revision: ++conflictGetCalls === 1 ? '14' : 15 } }
          : { contact: { id: 'contact-77', revision: 14 } },
      contactPatch: (c) =>
        c.pathname.endsWith('/contact-409')
          ? ++conflictPatchCalls === 1 ? jsonResponse({ error: 'revision conflict' }, 409) : { contact: { id: 'contact-409', revision: 16 } }
          : { contact: { id: 'contact-77', revision: 15 } },
    });

    expect(
      await stampContactPromoTraceability('contact-77', {
        referredBy: 'Captain Avi (avi@simdream.test)', wingmanCodeIssued: 'WINGMAN-11223344', wingmanStatus: 'CLAIMED',
      })
    ).toBe(true);
    expect(
      await stampContactPromoTraceability('contact-77', {
        lastPromoUsed: 'WINGMAN-11223344 (#10500)', lastGiftCardUsed: '****-LLNN (₪200, #10500)',
      })
    ).toBe(true);

    expect(wix.callsFor('/contacts/v4/extended-fields/query')).toHaveLength(1);
    const patches = wix.callsFor('/contacts/v4/contacts/', 'PATCH');
    expect(patches).toHaveLength(2);
    expect(patches[0]?.url).toBe('https://www.wixapis.com/contacts/v4/contacts/contact-77');
    expect(patches[0]?.body).toEqual({
      revision: 14,
      info: { extendedFields: { items: { 'custom.referred-by-abc': 'Captain Avi (avi@simdream.test)', 'custom.wingman-code-def': 'WINGMAN-11223344', 'custom.wingman-status-ghi': 'CLAIMED' } } },
    });
    expect(patches[1]?.body).toEqual({
      revision: 14,
      info: { extendedFields: { items: { 'custom.last-promo-jkl': 'WINGMAN-11223344 (#10500)', 'custom.last-gc-mno': '****-LLNN (₪200, #10500)' } } },
    });

    expect(await stampContactPromoTraceability('contact-409', { wingmanStatus: 'REDEEMED (#10501)' })).toBe(true);
    expect([conflictGetCalls, conflictPatchCalls]).toEqual([2, 2]);
    const allPatches = wix.callsFor('/contacts/v4/contacts/', 'PATCH');
    expect(allPatches[2]?.body).toMatchObject({ revision: 14 });
    expect(allPatches[3]?.body).toMatchObject({ revision: 15 });

    resetManagedWixAppAuthForTests();
    await stampContactPromoTraceability('contact-77', { wingmanStatus: 'PAYOUT_SENT' });
    expect(wix.callsFor('/contacts/v4/extended-fields/query')).toHaveLength(2);
  });

  it('parses lowercase giftcardPaymentDetails, filters approved & non-voided, and never leaks unmasked codes', async () => {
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
      { giftCardPaymentId: 'gcp-1', giftCardId: 'gc-id-1', appId: '225dd912-7dea-4738-8688-4b8c695b729a', obfuscatedCode: '****-LLNN', amountIls: 200 },
      { giftCardPaymentId: 'gcp-2', giftCardId: 'gc-id-2', obfuscatedCode: '****-9988', amountIls: 100 },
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
      recordOrderPaidTraceability({ event: makeOrderEvent({ orderId: 'ord-err', contactId: 'c-404', appliedCouponCodes: ['SAVE10'], hasAnyDiscount: true }), now: NOW })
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
    const rawBody = JSON.stringify({
      eventType: 'ORDER_PAID',
      order: {
        id: 'ord-wh-1', number: 10999, paymentStatus: 'PAID',
        buyerInfo: { contactId: 'c-wh', email: 'pilot@example.com' },
        billingInfo: { contactDetails: { firstName: 'Avi', lastName: 'Cohen', phone: '+972501112233' } },
        priceSummary: { total: { amount: '640' } },
        appliedDiscounts: [{ coupon: { code: 'WINGMAN-AABB1122', name: 'Wingman ref:c-ref-9' }, discountAmount: { amount: '50' } }],
        lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 640 }],
      },
    });
    const headers = new Headers(await signCliOrderWebhook(rawBody, CLAIM_SECRET, Math.floor(NOW.getTime() / 1_000)));
    expect(await verifyWixLoyaltyWebhookRequest({ rawBody, headers, webhookConfig: null, claimSecret: CLAIM_SECRET, now: NOW })).toMatchObject({
      eventType: 'order_paid', orderId: 'ord-wh-1', orderNumber: '10999', contactId: 'c-wh',
      customerEmail: 'pilot@example.com', customerPhone: '+972501112233', customerName: 'Avi Cohen', orderTotalIls: 640,
      appliedCouponCodes: ['WINGMAN-AABB1122'],
      appliedCoupons: [{ code: 'WINGMAN-AABB1122', name: 'Wingman ref:c-ref-9', amountIls: 50 }],
    });
  });

  it('wires Wingman claim, voucher convert, gift-card convert (masked), order-paid, order-reversed, and Wingman payout', async () => {
    stubManagedWixEnv();
    const contactPatches: Array<{ contactId: string; items: Record<string, string> }> = [];
    let issuedWingmanCode = '';

    const referralCode = await issueWingmanReferralCode({ contactId: 'c-referrer-1', memberId: 'm-referrer-1', secret: CLAIM_SECRET });
    const birthdayToken = await issuePromotionClaim({
      promoKind: 'birthday', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-12-20', birthdayMonth: 12, birthdayDay: 20,
      identityKeys: ['e:friend@example.com'], secret: CLAIM_SECRET, now: NOW,
    });

    const wix = createWixMockRouter({
      oauthToken: 'tok-e2e',
      inMemoryCms: true,
      contactExtendedFields: SAMPLE_EXTENDED_FIELDS,
      contactsQuery: [],
      contactCreate: { contact: { id: 'c-friend-new' } },
      contactById: (c) =>
        c.pathname.endsWith('/c-referrer-1')
          ? { contact: { id: 'c-referrer-1', revision: 2, primaryInfo: { email: 'captain@simdream.test', phone: '+972509998877' }, info: { name: { first: 'Captain', last: 'Avi' } } } }
          : { contact: { id: c.pathname.split('/').pop()!, revision: 5, primaryInfo: { email: 'friend@example.com' } } },
      contactPatch: (c) => {
        expect(c.url).not.toContain('?revision=');
        const cid = c.pathname.split('/contacts/v4/contacts/')[1]!;
        const body = c.body as { revision: number; info: { extendedFields: { items: Record<string, string> } } };
        expect(Number.isInteger(body.revision)).toBe(true);
        contactPatches.push({ contactId: cid, items: body.info.extendedFields.items });
        return { contact: { id: cid, revision: body.revision + 1 } };
      },
      extendedBookings: [],
      couponsQuery: (c) => ({ coupons: (c.body as { query: { filter: string } }).query.filter.includes('specification.name') ? [{ id: 'cpn-used-1', numberOfUsages: 1 }] : [] }),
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
      loyaltyRewards: { rewards: [{ id: 'rew-flight', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: '100' }, pointsCost: '850' } }] },
      loyaltyCouponsCreate: { coupon: { id: 'lc-1', couponReference: { code: 'CREW-VOUCH-99', specification: { moneyOffAmount: '100' } } } },
      adjustPoints: { account: { id: 'acc-1', revision: 4, points: { balance: 800 } } },
      orderPayments: (c) => ({ orderTransactions: { payments: c.pathname.endsWith('/ord-paid-wing') ? [gcPayment('gcp-paid-1', 'gc-paid-1', '150', '************5566')] : [] } }),
      ordersSearch: () => ({
        orders: [{
          id: 'ord-paid-wing', status: 'APPROVED', paymentStatus: 'PAID',
          buyerInfo: { contactId: 'c-friend-new', email: 'friend@example.com' },
          coupon: { name: 'Wingman ref:c-referrer-1', code: issuedWingmanCode },
          lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, endDate: '2026-12-10T10:00:00.000Z' }],
        }],
        metadata: { hasNext: false },
      }),
      routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred' } } }],
    });
    const lastSave = () => wix.bodiesFor<{ dataItem: { data: Record<string, unknown> } }>('/wix-data/v2/items/save').at(-1)?.dataItem.data;

    // 1. Wingman friend claim -> ISSUED + Contact stamp
    const claim = await claimWingmanFriendCoupon({
      referralCode, friendEmail: 'friend@example.com', friendPhone: '050-123-4567', friendName: 'Noa Tal', secret: CLAIM_SECRET, now: NOW,
    });
    issuedWingmanCode = claim.code;
    expect(lastSave()).toMatchObject({
      code: claim.code, instrumentKind: 'WINGMAN_REFERRAL', status: 'ISSUED', customerContactId: 'c-friend-new',
      referrerContactId: 'c-referrer-1', referrerEmail: 'captain@simdream.test', claimedAt: { $date: NOW.toISOString() },
    });
    expect(contactPatches.at(-1)).toEqual({
      contactId: 'c-friend-new',
      items: { 'custom.referred-by-abc': 'Captain Avi (captain@simdream.test)', 'custom.wingman-code-def': claim.code, 'custom.wingman-status-ghi': 'CLAIMED' },
    });

    // 2. Loyalty coupon conversion -> LOYALTY_VOUCHER ISSUED
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm-1', contactId: 'c-member-1', customerEmail: 'member@simdream.test', customerName: 'Pilots Club' });
    expect(lastSave()).toMatchObject({ code: 'CREW-VOUCH-99', instrumentKind: 'LOYALTY_VOUCHER', status: 'ISSUED', customerContactId: 'c-member-1', customerEmail: 'member@simdream.test', discountIls: 100 });

    // 3. Loyalty gift card conversion -> GIFT_CARD ISSUED with MASKED code
    await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-1', contactId: 'c-member-1', senderEmail: 'member@simdream.test', friendEmail: 'buddy@example.com', nowMs: NOW.getTime() });
    const gcSave = lastSave();
    expect(gcSave).toMatchObject({ code: '****-4321', giftCardCode: '****-4321', instrumentKind: 'GIFT_CARD', status: 'ISSUED', discountIls: 200 });
    expect(gcSave).not.toHaveProperty('giftCardPaymentId');
    expect(String(gcSave?.notes)).toContain('giftCardId:gc-conv-200');
    expect(JSON.stringify(gcSave)).not.toContain('SECRET-BEARER-4321');

    // 4. Paid order with Wingman coupon + Birthday claim + Gift Card payment -> REDEEMED rows + Contact stamps
    const paidEvent = makeOrderEvent({
      orderId: 'ord-paid-wing', orderNumber: '10555', contactId: 'c-friend-new', customerEmail: 'friend@example.com', orderTotalIls: 490,
      appliedCouponCodes: [claim.code], appliedCoupons: [{ code: claim.code, name: 'Wingman ref:c-referrer-1', amountIls: 50 }], hasAnyDiscount: true,
      lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: birthdayToken }],
    });
    expect(await settlePaidOrderLoyalty(paidEvent, { claimSecret: CLAIM_SECRET, now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(wix.cmsStore.find((r) => r.data.code === claim.code)?.data).toMatchObject({
      status: 'REDEEMED', orderId: 'ord-paid-wing', orderNumber: '10555', claimedAt: { $date: NOW.toISOString() }, redeemedAt: { $date: NOW.toISOString() },
    });
    expect(wix.cmsStore.find((r) => r.data.giftCardPaymentId === 'gcp-paid-1')?.data).toMatchObject({
      instrumentKind: 'GIFT_CARD', code: '****-5566', giftCardCode: '****-5566', giftCardPaidIls: 150, status: 'REDEEMED',
    });
    expect(contactPatches.at(-1)).toEqual({
      contactId: 'c-friend-new',
      items: { 'custom.last-promo-jkl': `${claim.code} (#10555)`, 'custom.wingman-status-ghi': 'REDEEMED (#10555)', 'custom.last-gc-mno': '****-5566 (₪150, #10555)' },
    });

    // 4b. Guest paid order logs CMS row by orderId, skips Contact patch
    const patchesBeforeGuest = contactPatches.length;
    expect(
      await settlePaidOrderLoyalty(makeOrderEvent({ orderId: 'ord-guest-1', contactId: null, appliedCouponCodes: ['WELCOME50'], hasAnyDiscount: true }), { now: NOW })
    ).toEqual({ action: 'ignored-no-contact', earnedIls: 0 });
    expect(wix.cmsStore.find((r) => r.data.orderId === 'ord-guest-1')?.data).toMatchObject({ code: 'WELCOME50', instrumentKind: 'PROMO_COUPON', status: 'REDEEMED' });
    expect(contactPatches.length).toBe(patchesBeforeGuest);

    // 5. Wingman payout settlement -> PAYOUT_SENT
    expect((await settleEligibleWingmanReferrals({ now: NOW })).issuedCount).toBe(1);
    expect(wix.cmsStore.find((r) => r.data.code === claim.code)?.data).toMatchObject({
      status: 'PAYOUT_SENT', payoutGiftCardId: 'gc-payout-100', settledAt: { $date: NOW.toISOString() }, claimedAt: { $date: NOW.toISOString() },
    });
    expect(contactPatches.at(-1)).toEqual({ contactId: 'c-friend-new', items: { 'custom.wingman-status-ghi': 'PAYOUT_SENT' } });

    // 6. Order reversed -> marks all ord-paid-wing rows REVERSED
    await reverseOrderLoyalty({ ...paidEvent, eventType: 'order_refunded' }, { claimSecret: CLAIM_SECRET, now: NOW });
    const reversedRows = wix.cmsStore.filter((r) => r.data.orderId === 'ord-paid-wing');
    expect(reversedRows.length).toBeGreaterThanOrEqual(2);
    for (const row of reversedRows) expect(row.data).toMatchObject({ status: 'REVERSED', reversedAt: { $date: NOW.toISOString() } });
    expect(contactPatches.at(-1)).toEqual({ contactId: 'c-friend-new', items: { 'custom.wingman-status-ghi': 'REVERSED (#10555)' } });
  });

  it('Audit #2, #4, #5, #6: deduplicates concurrent webhooks, isolates Wingman payout from Gift Card rows, matches split-tender & ISSUED Gift Cards, and preserves LOYALTY_VOUCHER kind', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      oauthToken: 'tok-audit',
      inMemoryCms: [
        cmsRow('issued-gc-4321', { code: '****-4321', giftCardCode: '****-4321', instrumentKind: 'GIFT_CARD', status: 'ISSUED', customerContactId: 'c-buyer', claimedAt: { $date: '2026-12-01T10:00:00.000Z' } }),
        cmsRow('issued-lv-rand', { code: '7278R54R4TVT', instrumentKind: 'LOYALTY_VOUCHER', status: 'ISSUED', customerContactId: 'c-buyer', discountIls: 100, claimedAt: { $date: '2026-12-02T10:00:00.000Z' } }),
        cmsRow('row-gc-on-wing-order', { code: '****-8899', giftCardCode: '****-8899', giftCardPaymentId: 'gcp-wing-ord', instrumentKind: 'GIFT_CARD', status: 'REDEEMED', orderId: 'ord-gc-only-wing', giftCardPaidIls: 200 }),
        cmsRow('issued-wing-fall', { code: 'WINGMAN-FALL1234', instrumentKind: 'WINGMAN_REFERRAL', status: 'ISSUED', referrerContactId: 'c-ref-fall', claimedAt: { $date: '2026-12-03T10:00:00.000Z' } }),
      ],
      contactExtendedFields: SAMPLE_EXTENDED_FIELDS,
      contactById: { contact: { id: 'c-buyer', revision: 3 } },
      contactPatch: { contact: { id: 'c-buyer', revision: 4 } },
      orderPayments: (c) => ({
        orderTransactions: {
          payments: c.pathname.endsWith('/ord-split-gc')
            ? [gcPayment('gcp-split-1', 'gc-s1', '200', '************4321'), gcPayment('gcp-split-2', 'gc-s2', '150', '************4321')]
            : [],
        },
      }),
    });

    const raceEvent = makeOrderEvent({ orderId: 'ord-race-1', contactId: 'c-buyer', appliedCouponCodes: ['SAVE20'], appliedCoupons: [{ code: 'SAVE20', amountIls: 80 }], hasAnyDiscount: true });
    await Promise.all([recordOrderPaidTraceability({ event: raceEvent, now: NOW }), recordOrderPaidTraceability({ event: raceEvent, now: NOW })]);
    const raceRows = wix.cmsStore.filter((r) => r.data.orderId === 'ord-race-1');
    expect(raceRows).toHaveLength(1);
    expect(raceRows[0]?.id).toBe('order-ord-race-1-coupon-SAVE20');
    const queries = wix.bodiesFor<{ consistentRead?: boolean }>('/wix-data/v2/items/query');
    expect(queries.length).toBeGreaterThan(0);
    for (const q of queries) expect(q.consistentRead).toBe(true);

    const splitEvent = makeOrderEvent({
      orderId: 'ord-split-gc', orderNumber: '10888', contactId: 'c-buyer',
      appliedCouponCodes: ['7278R54R4TVT'], appliedCoupons: [{ code: '7278R54R4TVT', name: 'הנחת מועדון', amountIls: 100 }], hasAnyDiscount: true,
    });
    await recordOrderPaidTraceability({ event: splitEvent, now: NOW });
    await recordOrderPaidTraceability({ event: splitEvent, now: NOW });

    const lvRows = wix.cmsStore.filter((r) => r.data.code === '7278R54R4TVT');
    expect(lvRows).toHaveLength(1);
    expect(lvRows[0]).toEqual({
      id: 'issued-lv-rand',
      data: expect.objectContaining({ code: '7278R54R4TVT', instrumentKind: 'LOYALTY_VOUCHER', status: 'REDEEMED', orderId: 'ord-split-gc', claimedAt: { $date: '2026-12-02T10:00:00.000Z' }, redeemedAt: { $date: NOW.toISOString() } }),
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

    await recordWingmanPayoutTraceability({
      orderId: 'ord-gc-only-wing', couponCode: 'WINGMAN-FALL1234', buyerContactId: 'c-buyer',
      referrerContactId: 'c-ref-fall', payoutGiftCardId: 'gc-payout-fall', now: NOW,
    });
    expect(rowData(wix, 'row-gc-on-wing-order')).toMatchObject({ instrumentKind: 'GIFT_CARD', status: 'REDEEMED', giftCardPaymentId: 'gcp-wing-ord', giftCardPaidIls: 200 });
    expect(rowData(wix, 'issued-wing-fall')).toMatchObject({
      code: 'WINGMAN-FALL1234', instrumentKind: 'WINGMAN_REFERRAL', status: 'PAYOUT_SENT', orderId: 'ord-gc-only-wing',
      payoutGiftCardId: 'gc-payout-fall', claimedAt: { $date: '2026-12-03T10:00:00.000Z' }, settledAt: { $date: NOW.toISOString() },
    });
    expect(wix.callsFor('/wix-data/v2/items/save').length).toBeGreaterThan(0);
  });

  it('Audit #9: preserves issuance notes across ISSUED -> REDEEMED without duplication and isolates retail vs Friend Gift Card suffix collisions', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      oauthToken: 'tok-f9',
      contactExtendedFields: [],
      inMemoryCms: [
        cmsRow('issued-lv-notes', { code: 'CREW-NOTES-200', instrumentKind: 'LOYALTY_VOUCHER', status: 'ISSUED', customerContactId: 'c-pilot', discountIls: 200, claimedAt: { $date: '2026-12-01T10:00:00.000Z' }, notes: 'scope:flight; pointsSpent:1800; couponId:cpn-200' }),
        cmsRow('issued-friend-gc-4321', { code: '****-4321', giftCardCode: '****-4321', instrumentKind: 'GIFT_CARD', status: 'ISSUED', customerContactId: 'c-friend', discountIls: 200, claimedAt: { $date: '2026-12-01T11:00:00.000Z' }, notes: 'giftCardId:gc-friend-4321; pointsSpent:2200; sender:pilot@example.com' }),
      ],
      orderPayments: (c) => ({
        orderTransactions: {
          payments: [
            c.pathname.endsWith('/ord-retail-collision')
              ? gcPayment('gcp-retail-1', 'gc-retail-other-4321', '500', '************4321')
              : gcPayment('gcp-friend-1', 'gc-friend-4321', '200', '************4321'),
          ],
        },
      }),
    });

    const lvEvent = makeOrderEvent({
      orderId: 'ord-retail-collision', orderNumber: '10901', contactId: 'c-stranger',
      appliedCouponCodes: ['CREW-NOTES-200'], appliedCoupons: [{ code: 'CREW-NOTES-200', name: 'Crew Club ₪200 Flight Voucher', amountIls: 200 }], hasAnyDiscount: true,
    });
    await recordOrderPaidTraceability({ event: lvEvent, now: NOW });
    await recordOrderPaidTraceability({ event: lvEvent, now: NOW });

    expect(rowData(wix, 'issued-lv-notes')).toMatchObject({ status: 'REDEEMED', notes: 'scope:flight; pointsSpent:1800; couponId:cpn-200 | Crew Club ₪200 Flight Voucher' });
    const friendAfterRetail = rowData(wix, 'issued-friend-gc-4321');
    expect(friendAfterRetail).toMatchObject({ status: 'ISSUED', notes: 'giftCardId:gc-friend-4321; pointsSpent:2200; sender:pilot@example.com' });
    expect(friendAfterRetail?.orderId).toBeUndefined();
    expect(rowData(wix, 'order-ord-retail-collision-gc-gcp-retail-1')).toMatchObject({
      code: '****-4321', instrumentKind: 'GIFT_CARD', status: 'REDEEMED', orderId: 'ord-retail-collision', giftCardPaidIls: 500, notes: 'giftCardId:gc-retail-other-4321',
    });

    await recordOrderPaidTraceability({ event: makeOrderEvent({ orderId: 'ord-friend-actual', orderNumber: '10902', contactId: 'c-friend' }), now: NOW });
    expect(rowData(wix, 'issued-friend-gc-4321')).toMatchObject({
      status: 'REDEEMED', orderId: 'ord-friend-actual', giftCardPaymentId: 'gcp-friend-1', giftCardPaidIls: 200,
      claimedAt: { $date: '2026-12-01T11:00:00.000Z' }, notes: 'giftCardId:gc-friend-4321; pointsSpent:2200; sender:pilot@example.com',
    });
  });

  it('matches gift-card rows by (orderId, code) without giftCardPaymentId, matches unattached codes without orderId, and handles contact GET/PATCH non-200', async () => {
    stubManagedWixEnv();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const wix = createWixMockRouter({
      oauthToken: 'tok-gaps',
      contactExtendedFields: SAMPLE_EXTENDED_FIELDS,
      contactById: (c) => (c.pathname.endsWith('/c-get-404') ? jsonResponse({ error: 'missing contact' }, 404) : { contact: { id: 'c-patch-500', revision: 7 } }),
      contactPatch: () => jsonResponse({ error: 'patch failed' }, 500),
      inMemoryCms: [
        cmsRow('gc-order-nopay', { orderId: 'ord-gc-nopay', code: '****-7788', giftCardCode: '****-7788', instrumentKind: 'GIFT_CARD', status: 'REDEEMED', giftCardPaidIls: 200 }),
        cmsRow('gc-unattached-1', { code: '****-5544', giftCardCode: '****-5544', instrumentKind: 'GIFT_CARD', status: 'ISSUED', notes: 'giftCardId:gc-unattached-id' }),
        cmsRow('wing-unattached-1', { code: 'WINGMAN-UNAT1234', instrumentKind: 'WINGMAN_REFERRAL', status: 'ISSUED', referrerContactId: 'c-ref-u' }),
      ],
    });

    // 1. Gift card match by (orderId, code) without giftCardPaymentId; 2. Unattached code matches without orderId
    expect(await upsertPromoLedgerEntry({ orderId: 'ord-gc-nopay', code: '****-7788', instrumentKind: 'GIFT_CARD', status: 'REVERSED', reversedAt: NOW.toISOString() })).toBe(true);
    expect(wix.cmsStore.filter((r) => r.data.orderId === 'ord-gc-nopay')).toHaveLength(1);
    expect(rowData(wix, 'gc-order-nopay')).toMatchObject({ status: 'REVERSED', reversedAt: { $date: NOW.toISOString() } });

    expect(await upsertPromoLedgerEntry({ code: 'RAW-GC-5544', instrumentKind: 'GIFT_CARD', giftCardId: 'gc-unattached-id', status: 'ISSUED', notes: 'emailed:true' })).toBe(true);
    expect(wix.cmsStore.filter((r) => r.data.code === '****-5544')).toHaveLength(1);
    expect(rowData(wix, 'gc-unattached-1')).toMatchObject({ status: 'ISSUED', notes: 'giftCardId:gc-unattached-id | emailed:true' });

    expect(await upsertPromoLedgerEntry({ code: 'WINGMAN-UNAT1234', instrumentKind: 'WINGMAN_REFERRAL', status: 'ISSUED', notes: 'reminder-sent' })).toBe(true);
    expect(wix.cmsStore.filter((r) => r.data.code === 'WINGMAN-UNAT1234')).toHaveLength(1);
    expect(rowData(wix, 'wing-unattached-1')).toMatchObject({ referrerContactId: 'c-ref-u', notes: 'reminder-sent' });

    // 3. Contact GET non-200 aborts before PATCH; Contact PATCH 500 logs warning and returns false
    expect(await stampContactPromoTraceability('c-get-404', { wingmanStatus: 'CLAIMED' })).toBe(false);
    expect(wix.callsFor('/contacts/v4/contacts/c-get-404', 'PATCH')).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalledWith('Promo traceability contact revision lookup failed', { status: 404 });

    expect(await stampContactPromoTraceability('c-patch-500', { wingmanStatus: 'REDEEMED' })).toBe(false);
    expect(wix.callsFor('/contacts/v4/contacts/c-patch-500', 'PATCH')).toHaveLength(1);
    expect(warnSpy).toHaveBeenCalledWith('Promo traceability contact patch failed', { status: 500 });
  });

  it('updates issued GIFT_CERTIFICATE rows in place on redemption, skips GIFT_CERTIFICATE on order reversal, and supports strict query mode', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      oauthToken: 'tok-gc-int',
      inMemoryCms: [
        cmsRow('giftcert_ord-buy-1_0_0', {
          orderId: 'ord-buy-1',
          orderNumber: '10400',
          code: 'SDGC-60-9K4M7X2P',
          instrumentKind: 'GIFT_CERTIFICATE',
          status: 'ISSUED',
          discountIls: 690,
          orderTotalIls: 690,
          notes: 'couponId:cpn-gc-1;pkg:pkg-captain-60;dur:60;emailSent:1',
        }),
        cmsRow('promo-other-1', {
          orderId: 'ord-buy-1',
          code: 'SAVE10',
          instrumentKind: 'PROMO_COUPON',
          status: 'REDEEMED',
        }),
      ],
    });

    // Redemption updates the existing ISSUED row in place without creating a duplicate ₪0 row
    await recordOrderPaidTraceability({
      event: makeOrderEvent({
        orderId: 'ord-redeem-2',
        orderNumber: '10499',
        orderTotalIls: 0,
        appliedCouponCodes: ['SDGC-60-9K4M7X2P'],
        appliedCoupons: [{ code: 'SDGC-60-9K4M7X2P', name: 'Gift Cert 60m | Order #10400', amountIls: 690 }],
      }),
      bookingId: 'bkg-redeem-2',
      now: NOW,
    });
    const certRows = wix.cmsStore.filter((r) => r.data.code === 'SDGC-60-9K4M7X2P');
    expect(certRows).toHaveLength(1);
    expect(certRows[0]?.id).toBe('giftcert_ord-buy-1_0_0');
    expect(certRows[0]?.data).toMatchObject({
      status: 'REDEEMED',
      orderId: 'ord-buy-1',
      orderNumber: '10400',
      bookingId: 'bkg-redeem-2',
      discountIls: 690,
      orderTotalIls: 690,
      redeemedAt: { $date: NOW.toISOString() },
    });
    expect(String(certRows[0]?.data.notes)).toContain('redeemedOrder:ord-redeem-2');

    // Redemption when no prior ISSUED row exists creates a deterministic REDEEMED row with redeemedOrder tag
    await recordOrderPaidTraceability({
      event: makeOrderEvent({
        orderId: 'ord-redeem-untracked',
        orderTotalIls: 0,
        appliedCouponCodes: ['SDGC-30-UNTRACKD'],
        appliedCoupons: [{ code: 'SDGC-30-UNTRACKD', name: 'Gift Cert 30m | Manual', amountIls: 450 }],
      }),
      now: NOW,
    });
    expect(wix.cmsStore.find((r) => r.data.code === 'SDGC-30-UNTRACKD')?.data).toMatchObject({
      instrumentKind: 'GIFT_CERTIFICATE',
      status: 'REDEEMED',
      discountIls: 450,
    });

    // Minimal existing GIFT_CERTIFICATE row (missing orderId/discountIls) uses fallback coupon discount
    wix.cmsStore.push(cmsRow('giftcert_minimal', { code: 'SDGC-30-MINIMAL1', instrumentKind: 'GIFT_CERTIFICATE', status: 'ISSUED' }));
    await recordOrderPaidTraceability({
      event: makeOrderEvent({
        orderId: 'ord-redeem-minimal',
        appliedCouponCodes: ['SDGC-30-MINIMAL1'],
        appliedCoupons: [{ code: 'SDGC-30-MINIMAL1', amountIls: 450 }],
      }),
      now: NOW,
    });
    expect(rowData(wix, 'giftcert_minimal')).toMatchObject({ status: 'REDEEMED', discountIls: 450 });

    // recordOrderReversedTraceability skips GIFT_CERTIFICATE rows (owned by revokeGiftCertificateOrderReversed)
    await recordOrderReversedTraceability(makeOrderEvent({ orderId: 'ord-buy-1', eventType: 'order_refunded' }), NOW);
    expect(rowData(wix, 'giftcert_ord-buy-1_0_0')?.status).toBe('REDEEMED');
    expect(rowData(wix, 'promo-other-1')?.status).toBe('REVERSED');

    // strict query mode rethrows upstream failures while default returns []
    createWixMockRouter({ oauthToken: 'tok-strict', fallback: () => jsonResponse({ error: 'down' }, 503) });
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await queryPromoLedgerItems({ orderId: { $eq: 'ord-buy-1' } }, 10)).toEqual([]);
    await expect(queryPromoLedgerItems({ orderId: { $eq: 'ord-buy-1' } }, 10, { strict: true })).rejects.toThrow();
    warnSpy.mockRestore();
  });
});
