import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemberLedgerList, stripInternalLedgerTags } from '@/components/crew-club/MemberLedgerList';
import { resolveReferralClaim409Message } from '@/components/crew-club/WingmanFriendClaimCard';
import { clearWixLoyaltyClaimCache, requestWixLoyaltyPricingClaim } from '@/lib/booking/client/wix-loyalty-claim';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import type { Language } from '@/lib/i18n/translations';
import {
  WELCOME_JUMPSEAT_MIN_ORDER_ILS,
  WINGMAN_ANNUAL_CAP,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_PHASE2_COPY } from '@/lib/loyalty/phase2-copy';
import { CREW_CLUB_PHASE2_COPY_HE } from '@/lib/loyalty/phase2-copy/he';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { verifyPromotionClaim, verifyPromotionClaimForSettlement } from '@/lib/wix/birthday-pricing-claim';
import {
  calculateWixBookingPrice,
  issueWixLoyaltyPricingClaimToken,
  type WixBirthdayPricingProviderConfig,
} from '@/lib/wix/birthday-pricing-server';
import { wixDepartureFromStartDate } from '@/lib/wix/booking-grid-policy';
import { WIX_ADDON_PRODUCT_IDS, wixServiceIdFor } from '@/lib/wix/catalog';
import { issueWingmanReferrerGiftCard, queryWixGiftCardsSince, sendWixGiftCardEmail, WixGiftCardIssueError } from '@/lib/wix/gift-cards-v1';
import { getWixLoyaltyReferralSecret, WIX_LOYALTY_REFERRAL_SECRET_ENV } from '@/lib/wix/loyalty-config';
import { runWixLoyaltyHealthCheck } from '@/lib/wix/loyalty-health';
import {
  claimWingmanFriendCoupon,
  getMemberWingmanReferralStatus,
  resetWingmanReferralReadCacheForTests,
  settleEligibleWingmanReferrals,
  WingmanReferralError,
} from '@/lib/wix/loyalty-referral';
import { sendWingmanGiftCardEmail } from '@/lib/wix/loyalty-referral-email';
import {
  attachWixContactLabel,
  findOrCreateWixContactLabelKey,
  findWixReferralContactsByPhone,
  upsertWixWingmanFriendContact,
} from '@/lib/wix/loyalty-referral-contacts';
import { issueWingmanReferralCode, verifyWingmanReferralCode, WINGMAN_REFERRAL_CODE_PREFIX } from '@/lib/wix/loyalty-referral-token';
import {
  extractReferrerContactId,
  fetchWixReferralContact,
  phoneDigitVariants,
  queryUsedWingmanCouponIds,
  searchPaidWixOrders,
  searchUsedWingmanPaidOrders,
} from '@/lib/wix/loyalty-referral-wix';
import { reverseOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { fetchManagedWixApi, resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';
import { getOrCreateWixReferringCustomer, lookupWixReferringCustomerByCode, WixReferralProgramError } from '@/lib/wix/wix-referral-program';
import { stringLeaves as collectStrings } from './_support/i18n-helpers';
import {
  BIRTHDAY_TEST_CONFIG,
  LOYALTY_CLAIM_FIELD_ID as CLAIM_FIELD_ID,
  healthRouter,
  mkLoyaltyClaim,
  unlockedSnapshot,
  wingmanOrder,
} from './_support/loyalty-fixtures';
import {
  createWixMockRouter,
  encodeBase64Url,
  jsonResponse,
  makeExtendedBooking,
  makeLoyaltyAccount,
  makeOrderEvent,
  resetLoyaltyTestCaches,
  signHmacBase64Url,
  signRawClaimPayload,
  stubManagedWixEnv,
  type WixMockRouterConfig,
} from './_support/wix-mock-harness';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/booking-grid-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/booking-grid-policy')>()),
  offeredWixDepartureFor: policy.offeredWixDepartureFor,
}));

const REFERRAL_SECRET = 'wingman-referral-hmac-secret-at-least-thirty-two-bytes-long';
const OTHER_SECRET = 'different-wingman-referral-secret-at-least-thirty-two-bytes';
const CONFIG: WixBirthdayPricingProviderConfig = {
  ...BIRTHDAY_TEST_CONFIG,
  claimSecret: REFERRAL_SECRET,
};
const NOW = new Date('2026-11-15T12:00:00.000Z');
const PILOT_CONTACT = { email: 'captain@example.com', phone: '+972501234567' };
const DISCOVERY_30_SERVICE_ID = wixServiceIdFor('pkg-discovery-30')!;
const PROMO_45_SERVICE_ID = wixServiceIdFor('pkg-promo-45')!;
const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;
const ULTIMATE_90_SERVICE_ID = wixServiceIdFor('pkg-ultimate-90')!;
const mkReferralErr = (status: number, msg: string) => new WingmanReferralError('upstream', status, msg);

beforeEach(() => {
  clearWixLoyaltyClaimCache();
  resetLoyaltyTestCaches();
  policy.offeredWixDepartureFor.mockReset();
  policy.offeredWixDepartureFor.mockImplementation(async (_packageId: string, startDate: string | undefined) => wixDepartureFromStartDate(startDate));
});

afterEach(() => {
  clearWixLoyaltyClaimCache();
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lib/wix/loyalty-referral-token & loyalty-config', () => {
  it('roundtrips referral codes, rejects short secrets/tampering/malformed payloads, and resolves referral secret env priority', async () => {
    const code = await issueWingmanReferralCode({ contactId: '  contact-ref-1  ', memberId: '  member-ref-1  ', secret: REFERRAL_SECRET });
    expect(code.startsWith(WINGMAN_REFERRAL_CODE_PREFIX)).toBe(true);
    expect(await verifyWingmanReferralCode(`  ${code}  `, REFERRAL_SECRET)).toEqual({ contactId: 'contact-ref-1', memberId: 'member-ref-1' });

    await expect(issueWingmanReferralCode({ contactId: 'c1', memberId: 'm1', secret: 'too-short-secret' })).rejects.toThrow(/at least 32 UTF-8 bytes/i);
    expect(await verifyWingmanReferralCode(code, 'short')).toBeNull();
    expect(await verifyWingmanReferralCode(code, OTHER_SECRET)).toBeNull();

    const [payloadB64, sigB64] = code.slice(WINGMAN_REFERRAL_CODE_PREFIX.length).split('.');
    const flipped = `${sigB64[0] === 'A' ? 'B' : 'A'}${sigB64.slice(1)}`;
    const alteredPayload = encodeBase64Url(JSON.stringify({ v: 1, c: 'victim-contact', m: 'member-ref-1' }));
    const badJsonEnc = encodeBase64Url('not-json{');
    const badSchemaEnc = encodeBase64Url(JSON.stringify({ v: 2, c: 'c1', m: 'm1' }));
    for (const bad of [
      `${WINGMAN_REFERRAL_CODE_PREFIX}${payloadB64}.${flipped}`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}${alteredPayload}.${sigB64}`,
      'WRONG-PREFIX-abc.def',
      `${WINGMAN_REFERRAL_CODE_PREFIX}no-dot-here`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}${payloadB64}.${sigB64}.extra`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}bad+char.${sigB64}`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}a.${sigB64}`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}${badJsonEnc}.${await signHmacBase64Url(badJsonEnc, REFERRAL_SECRET)}`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}${badSchemaEnc}.${await signHmacBase64Url(badSchemaEnc, REFERRAL_SECRET)}`,
    ]) expect(await verifyWingmanReferralCode(bad, REFERRAL_SECRET)).toBeNull();

    for (const [refEnv, bdayEnv, expected] of [
      [`  ${REFERRAL_SECRET}  `, OTHER_SECRET, REFERRAL_SECRET],
      ['   ', `  ${OTHER_SECRET}  `, OTHER_SECRET],
      ['', '', null],
      ['a'.repeat(31), '', null],
      ['a'.repeat(32), '', 'a'.repeat(32)],
    ] as const) {
      vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, refEnv);
      vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', bdayEnv);
      expect(getWixLoyaltyReferralSecret()).toBe(expected);
    }
  });
});

describe('lib/wix/gift-card-issuer & loyalty-referral-wix helpers', () => {
  it('mints never-expiring ₪100 Gift Cards with 401 retry, validates inputs, maps upstream errors, and paginates queries', async () => {
    stubManagedWixEnv();
    let tokCalls = 0;
    let createCalls = 0;
    const wix = createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${++tokCalls}`, expires_in: 3600 }),
      giftCardsCreate: () => (++createCalls === 1 ? jsonResponse({ message: 'expired' }, 401) : { giftCard: { id: 'gc-100', code: 'GC-ABCD-1234' } }),
    });
    expect(await issueWingmanReferrerGiftCard({ referrerContactId: ' contact-ref-1 ', friendOrderId: ' order-friend-42 ', recipientEmail: ' captain@example.com ', recipientName: ' Captain Dana ' }))
      .toEqual({ giftCardId: 'gc-100', code: 'GC-ABCD-1234', amountIls: WINGMAN_REFERRER_GIFTCARD_ILS });
    expect({ tokCalls, createCalls }).toEqual({ tokCalls: 2, createCalls: 2 });
    const body = wix.bodiesFor<{ giftCard: Record<string, unknown>; idempotencyKey: string }>('/gift-cards/v1/gift-cards', 'POST')[0];
    expect(body).toEqual({
      giftCard: { initialValue: { amount: '100' }, currency: 'ILS', source: 'MANUAL', notificationInfo: { personalizedMessage: 'SimDream Crew Club Wingman Reward [wingman-gc:order-friend-42] [ref:contact-ref-1]', recipient: { email: 'captain@example.com', name: 'Captain Dana' } } },
      idempotencyKey: 'referral-gc:order-friend-42',
    });
    expect(body?.giftCard.expirationDate).toBeUndefined();

    for (const bad of [{ referrerContactId: '  ', friendOrderId: 'ord-1' }, { referrerContactId: 'c1', friendOrderId: 'ord-1', amountIls: 0 }, { referrerContactId: 'c1', friendOrderId: 'ord-1', amountIls: 50.5 }]) {
      await expect(issueWingmanReferrerGiftCard(bad)).rejects.toMatchObject({ name: 'WixGiftCardIssueError', status: 400 });
    }
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })).rejects.toMatchObject({ status: 503 });
    stubManagedWixEnv();
    resetManagedWixAppAuthForTests();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'bad_client' }, 500) });
    await expect(issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })).rejects.toBeInstanceOf(WixGiftCardIssueError);

    for (const handler of [() => jsonResponse({ error: 'fail' }, 502), () => { throw new Error('ECONNRESET'); }, () => new Response('not-json', { status: 200 }), () => jsonResponse({ giftCard: { id: 'gc-only-id' } })]) {
      resetManagedWixAppAuthForTests();
      createWixMockRouter({ giftCardsCreate: handler });
      await expect(issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })).rejects.toMatchObject({ status: 502 });
    }

    // Cursor pagination + 401 retry + 504/500
    resetManagedWixAppAuthForTests();
    let qTok = 0;
    let qCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-q-${++qTok}`, expires_in: 3600 }),
      giftCardsQuery: (c) => {
        if (++qCalls === 1) return jsonResponse({ error: 'unauthorized' }, 401);
        return (c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor
          ? { giftCards: [{ _id: 'gc-2', _createdDate: '2026-07-01T10:00:00Z' }], pagingMetadata: { hasNext: false } }
          : { giftCards: [{ id: 'gc-1', createdDate: '2026-06-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-1] [ref:c1]', recipient: { email: 'c1@test.com' } } }, { id: '   ' }], pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } } };
      },
    });
    expect(await queryWixGiftCardsSince('2026-01-01T00:00:00.000Z')).toEqual([
      { id: 'gc-1', createdDate: '2026-06-01T10:00:00Z', recipientEmail: 'c1@test.com', personalizedMessage: 'Reward [wingman-gc:ord-1] [ref:c1]' },
      { id: 'gc-2', createdDate: '2026-07-01T10:00:00Z' },
    ]);
    expect(qTok).toBe(2);

    createWixMockRouter({ giftCardsQuery: () => { throw new DOMException('timed out', 'TimeoutError'); } });
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00.000Z')).rejects.toMatchObject({ status: 504 });
    createWixMockRouter({ giftCardsQuery: jsonResponse({ error: 'boom' }, 500) });
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00.000Z')).rejects.toMatchObject({ status: 500 });
  });

  it('normalizes phone variants, handles fetchManagedWixApi/fetchWixReferralContact errors, and paginates searchPaidWixOrders', async () => {
    expect(phoneDigitVariants('')).toEqual([]);
    expect(phoneDigitVariants('---')).toEqual([]);
    expect(phoneDigitVariants('050-123-4567')).toEqual(['0501234567', '972501234567']);
    expect(phoneDigitVariants('+972 50-123-4567')).toEqual(['972501234567', '0501234567']);
    expect(phoneDigitVariants('03-5551234')).toEqual(['035551234', '97235551234']);
    expect(phoneDigitVariants('+1 (415) 555-0199')).toEqual(['14155550199']);

    const callManaged = () =>
      fetchManagedWixApi('https://www.wixapis.com/x', { method: 'GET', readOnly: true, onError: mkReferralErr });
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(callManaged()).rejects.toMatchObject({ status: 503 });
    stubManagedWixEnv();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'nope' }, 502) });
    await expect(callManaged()).rejects.toMatchObject({ code: 'upstream' });
    resetManagedWixAppAuthForTests();
    createWixMockRouter({ fallback: () => { throw new DOMException('timeout', 'TimeoutError'); } });
    await expect(callManaged()).rejects.toMatchObject({ status: 504 });
    createWixMockRouter({ fallback: () => { throw new Error('socket hang up'); } });
    await expect(callManaged()).rejects.toMatchObject({ status: 502 });

    createWixMockRouter({
      contactById: (c) =>
        c.pathname.endsWith('/c-404') ? jsonResponse({}, 404)
          : c.pathname.endsWith('/c-empty') ? {}
          : c.pathname.endsWith('/c-500') ? jsonResponse({ error: 'down' }, 500)
          : { contact: { primaryEmail: { email: '  Pilot@Example.COM ' }, primaryInfo: { phone: '050-123-4567' }, info: { name: { first: 'Dana', last: 'Cohen' }, emails: { items: [{ email: 'alt@example.com' }] }, phones: { items: [{ e164Phone: '+972521112222', phone: '052-111-2222' }] } } } },
      ordersSearch: (c) =>
        (c.body as { search: { cursorPaging?: { cursor?: string } } }).search.cursorPaging?.cursor
          ? { orders: [{ id: 'ord-2', paymentStatus: 'PAID' }], pagingMetadata: { hasNext: false } }
          : { orders: [{ id: 'ord-1', paymentStatus: 'PAID' }], metadata: { hasNext: true, cursors: { next: 'next-2' } } },
    });
    expect(await fetchWixReferralContact('c-404', mkReferralErr)).toBeNull();
    expect(await fetchWixReferralContact('c-empty', mkReferralErr)).toBeNull();
    await expect(fetchWixReferralContact('c-500', mkReferralErr)).rejects.toMatchObject({ status: 500 });
    expect(await fetchWixReferralContact('c-ok', mkReferralErr)).toEqual({
      emails: ['pilot@example.com', 'alt@example.com'], phones: ['0501234567', '972501234567', '972521112222', '0521112222'], primaryEmail: 'Pilot@Example.COM', fullName: 'Dana Cohen',
    });
    expect((await searchPaidWixOrders(mkReferralErr, 5)).map((o) => o.id)).toEqual(['ord-1', 'ord-2']);
    createWixMockRouter({ ordersSearch: jsonResponse({ error: 'bad' }, 503) });
    await expect(searchPaidWixOrders(mkReferralErr)).rejects.toMatchObject({ status: 503 });
  });
});

describe('lib/wix/loyalty-referral (status, friend claim, anti-fraud & settlement)', () => {
  it('computes referral status (locked/unlocked, Gift Cards + pending dedup, missing secret, graceful fallback, and UTC midnight cache)', async () => {
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    createWixMockRouter({ loyaltyAccount: null });
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-new', contactId: 'contact-new', now: NOW })).toEqual({
      unlocked: false, referralCode: null, annualRewardedCount: 0, pendingCount: 0,
      annualCap: WINGMAN_ANNUAL_CAP, friendDiscountIls: WINGMAN_FRIEND_PROMO_ILS,
      referrerGiftCardIls: WINGMAN_REFERRER_GIFTCARD_ILS, minFlightMinutes: WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
    });

    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 120, earned: 180 }),
      loyaltyTransactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' },
        { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-a]', createdDate: '2026-05-01T10:00:00Z' },
        { id: 't3', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-b]', createdDate: '2026-08-01T10:00:00Z' },
        { id: 't4', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-old]', createdDate: '2025-12-31T23:00:00Z' },
      ],
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      ordersSearch: { orders: [], metadata: { hasNext: false } },
    });
    const st = await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: NOW });
    expect(st).toMatchObject({ unlocked: true, annualRewardedCount: 2, pendingCount: 0 });
    expect(await verifyWingmanReferralCode(st.referralCode!, REFERRAL_SECRET)).toEqual({ contactId: 'contact-vet', memberId: 'mem-vet' });

    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: NOW })).toMatchObject({ unlocked: true, referralCode: null });

    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    resetWingmanReferralReadCacheForTests();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 120, earned: 180 }),
      loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' }, { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-settled-tx]', createdDate: '2026-09-10T10:00:00Z' }],
      giftCardsQuery: {
        giftCards: [
          { id: 'gc-1', createdDate: '2026-06-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-settled-1] [ref:contact-vet]' } },
          { id: 'gc-2', createdDate: '2026-07-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-settled-2] [ref:CONTACT-VET]' } },
          { id: 'gc-other', createdDate: '2026-07-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-other] [ref:contact-someone-else]' } },
          { id: 'gc-plain', createdDate: '2026-07-02T10:00:00Z' },
        ],
        pagingMetadata: { hasNext: false },
      },
      couponsQuery: { coupons: [{ id: 'cpn-vet-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: {
        orders: [
          wingmanOrder('ord-settled-1', { ref: 'contact-vet' }),
          wingmanOrder('ord-settled-tx', { ref: 'contact-vet' }),
          wingmanOrder('ord-pending-1', { ref: 'contact-vet', contactId: 'friend-1' }),
          wingmanOrder('ord-pending-1', { ref: 'contact-vet', contactId: 'friend-1' }),
          { _id: 'ord-pending-2', status: 'APPROVED', paymentStatus: 'PAID', buyerInfo: { contactId: 'friend-2' }, appliedDiscounts: [{ coupon: { name: 'Wingman ref:contact-vet' } }], lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID }] },
          wingmanOrder('ord-canceled', { ref: 'contact-vet', status: 'CANCELED' }),
          wingmanOrder('ord-unpaid', { ref: 'contact-vet', paymentStatus: 'NOT_PAID' }),
          wingmanOrder('ord-30m', { ref: 'contact-vet', serviceId: DISCOVERY_30_SERVICE_ID }),
          wingmanOrder('ord-self', { ref: 'contact-vet', contactId: 'contact-vet' }),
          wingmanOrder('ord-other-ref', { ref: 'contact-other' }),
        ],
        metadata: { hasNext: false },
      },
    });
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: NOW })).toMatchObject({ unlocked: true, annualRewardedCount: 2, pendingCount: 2 });

    resetWingmanReferralReadCacheForTests();
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 60, earned: 60 }), loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' }], giftCardsQuery: jsonResponse({ error: 'down' }, 503), ordersSearch: () => { throw new Error('timeout'); } });
    const degraded = await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: NOW });
    expect(degraded).toMatchObject({ unlocked: true, annualRewardedCount: 0, pendingCount: 0 });
    expect(degraded.referralCode).toBeTruthy();

    // Round-16 #5/#14: UTC midnight cache quantization + 180d vs Jan 1 lookback + strip extra eCom fields
    resetWingmanReferralReadCacheForTests();
    const qWix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', contactId: 'contact-c', balance: 100, earned: 100 }),
      loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-01-10T10:00:00Z' }],
      referrals: jsonResponse({}, 404), giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-cache-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: [{ id: 'ord-strip', paymentStatus: 'PAID', extraHugeBlob: { nested: 'strip' } }], metadata: { hasNext: false } },
      extendedBookings: [], pricingPlanOrders: [],
    });
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-01-15T10:00:00.100Z') });
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-01-15T10:00:00.600Z') });
    expect(qWix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(1);
    expect(qWix.callsFor('/ecom/v1/orders/search')).toHaveLength(1);
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-11-15T12:34:56.789Z') });
    expect(qWix.bodiesFor<{ query: { filter: { createdDate: { $gte: string } } } }>('/gift-cards/v1/gift-cards/query').map((b) => b.query.filter.createdDate.$gte)).toEqual(['2025-07-19T00:00:00.000Z', '2026-01-01T00:00:00.000Z']);
    expect(qWix.bodiesFor<{ search: { filter?: { createdDate?: { $gte?: string } } } }>('/ecom/v1/orders/search').map((b) => b.search.filter?.createdDate?.$gte)).toEqual(['2025-07-19T00:00:00.000Z', '2026-05-19T00:00:00.000Z']);
    expect((await searchPaidWixOrders(mkReferralErr, 1))[0]).not.toHaveProperty('extraHugeBlob');
  });

  it('mints WINGMAN- coupon (401 retry, <=50-char UUID, 60s cache) and enforces anti-fraud, phone/alias dedupe, and lookup errors', async () => {
    stubManagedWixEnv();
    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-referrer-1', memberId: 'member-referrer-1', secret: REFERRAL_SECRET });

    let couponAttempt = 0;
    const wix = createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${couponAttempt}`, expires_in: 3600 }),
      contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [], extendedBookings: [], giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } }, couponsQuery: [],
      couponsCreate: () => (++couponAttempt === 1 ? jsonResponse({ error: 'expired' }, 401) : { id: 'cpn-wingman-1' }),
    });
    const res = await claimWingmanFriendCoupon({ referralCode, friendEmail: 'new.friend@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET, now: NOW });
    expect(res.code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect(res).toMatchObject({ discountIls: WINGMAN_FRIEND_PROMO_ILS, minOrderIls: WELCOME_JUMPSEAT_MIN_ORDER_ILS });
    expect(couponAttempt).toBe(2);
    const spec = wix.bodiesFor<{ specification: Record<string, unknown> }>(/\/stores\/v2\/coupons$/, 'POST')[0]?.specification;
    expect(spec).toMatchObject({ code: res.code, startTime: String(NOW.getTime()), expirationTime: String(NOW.getTime() + 90 * 86_400_000), moneyOffAmount: 50, minimumSubtotal: 690, usageLimit: 1, limitPerCustomer: 1, limitedToOneItem: true, active: true, name: 'Wingman ref:contact-referrer-1' });
    expect(spec).not.toHaveProperty('scope');

    // 36-char UUID + 60s gift card cache + Contacts V4 phone dedupe + referral lookup errors
    resetWingmanReferralReadCacheForTests();
    const UUID_REF = '11111111-2222-4333-8444-555555555555';
    const uuidCode = await issueWingmanReferralCode({ contactId: UUID_REF, memberId: 'member-uuid-1', secret: REFERRAL_SECRET });
    const uuidWix = createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'cap.uuid@pilots.test', phone: '+972501112233' } } },
      extendedBookings: [], giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } }, couponsQuery: [], contactsQuery: [],
      couponsCreate: () => ({ id: `cpn-uuid-${uuidWix.callsFor(/\/stores\/v2\/coupons$/, 'POST').length}` }),
      contactCreate: jsonResponse({}, 403), routes: [{ match: '/contacts/v4/labels', handle: jsonResponse({}, 403) }],
    });
    expect((await claimWingmanFriendCoupon({ referralCode: uuidCode, friendEmail: 'friend.one@pilots.test', friendPhone: '052-101-2020', secret: REFERRAL_SECRET, now: NOW })).code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect((await claimWingmanFriendCoupon({ referralCode: uuidCode, friendEmail: 'friend.two@pilots.test', friendPhone: '052-303-4040', secret: REFERRAL_SECRET, now: NOW })).code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect(uuidWix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(1);
    const cpnName = String(uuidWix.bodiesFor<{ specification: { name: string } }>(/\/stores\/v2\/coupons$/, 'POST')[0]?.specification.name);
    expect(cpnName).toBe(`Wingman ref:${UUID_REF}`);
    expect(cpnName.length).toBe(48);
    expect(extractReferrerContactId({ coupon: { name: cpnName }, appliedDiscounts: [], lineItems: [] })).toBe(UUID_REF);

    // lookupWixReferringCustomerByCode + write no-signal check
    resetManagedWixAppAuthForTests();
    const refWix = createWixMockRouter({
      routes: [
        { match: (c) => c.pathname.endsWith('/referral-customers/v1/referring-customers') && c.method === 'POST', handle: { referringCustomer: { id: 'rc-post', contactId: UUID_REF, referralCode: 'AbCdEf123456' } } },
        { match: '/code/MissingCode1', handle: jsonResponse({ error: 'not found' }, 404) },
        { match: '/code/OutageCode12', handle: jsonResponse({ error: 'service unavailable' }, 503) },
        { match: '/code/ForbidCode12', handle: jsonResponse({ error: 'forbidden' }, 403) },
      ],
    });
    expect(await getOrCreateWixReferringCustomer(UUID_REF)).toEqual({ id: 'rc-post', contactId: UUID_REF, referralCode: 'AbCdEf123456' });
    expect(refWix.callsFor('/referring-customers', 'POST')[0]?.signal).toBeUndefined();
    expect(await lookupWixReferringCustomerByCode('MissingCode1')).toBeNull();
    await expect(lookupWixReferringCustomerByCode('OutageCode12')).rejects.toBeInstanceOf(WixReferralProgramError);
    await expect(lookupWixReferringCustomerByCode('ForbidCode12')).rejects.toMatchObject({ status: 403 });
    await expect(claimWingmanFriendCoupon({ referralCode: 'OutageCode12', friendEmail: 'friend.outage@pilots.test', friendPhone: '052-555-0001', now: NOW })).rejects.toMatchObject({ code: 'upstream', status: 503 });

    // Invalid code, missing referrer, self-referral, existing-customer, cap, duplicate races, +alias, phone->contactId, and Contacts 500/timeout
    await expect(claimWingmanFriendCoupon({ referralCode: 'CREW-REF-tampered.sig', friendEmail: 'f@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET })).rejects.toMatchObject({ code: 'invalid-code', status: 400 });
    const code2 = await issueWingmanReferralCode({ contactId: 'contact-ref-2', memberId: 'member-ref-2', secret: REFERRAL_SECRET });
    createWixMockRouter({ contactById: jsonResponse({}, 404) });
    await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail: 'f@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET })).rejects.toMatchObject({ code: 'invalid-code', status: 400 });

    const refContact = { contact: { primaryInfo: { email: 'Captain.Dana@gmail.com', phone: '+972501234567' } } };
    createWixMockRouter({ contactById: refContact });
    for (const [friendEmail, friendPhone] of [['  captain.dana@gmail.com  ', '054-000-0000'], ['different@pilots.test', '050-123-4567'], ['c.a.p.t.a.i.n.dana+promo@googlemail.com', '054-000-0000']]) {
      await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail, friendPhone, secret: REFERRAL_SECRET })).rejects.toMatchObject({ code: 'self-referral', status: 409 });
    }

    const antiFraudCases: Array<{ over: WixMockRouterConfig; expected: { code: string; status: number } }> = [
      { over: { extendedBookings: [{ booking: { id: 'bk-prior-1', status: 'CONFIRMED' } }] }, expected: { code: 'existing-customer', status: 409 } },
      { over: { extendedBookings: jsonResponse({ error: 'bookings down' }, 500) }, expected: { code: 'upstream', status: 503 } },
      { over: { couponsCreate: jsonResponse({ error: 'coupon err' }, 500) }, expected: { code: 'upstream', status: 500 } },
      { over: { couponsCreate: () => new Response('not-json', { status: 200 }) }, expected: { code: 'upstream', status: 502 } },
      { over: { couponsCreate: jsonResponse({ message: 'Conflict' }, 409) }, expected: { code: 'existing-customer', status: 409 } },
      { over: { couponsCreate: jsonResponse({ message: 'Duplicate coupon code already exists' }, 400) }, expected: { code: 'existing-customer', status: 409 } },
      { over: { couponsQuery: [{ id: 'cpn-already-claimed' }] }, expected: { code: 'existing-customer', status: 409 } },
      { over: { contactsQuery: [{ id: 'c-prev-phone', info: { labelKeys: { items: ['custom.wingman-referred'] } } }] }, expected: { code: 'existing-customer', status: 409 } },
      { over: { contactsQuery: jsonResponse({ error: 'contacts outage' }, 500) }, expected: { code: 'upstream', status: 503 } },
      { over: { contactsQuery: () => Promise.reject(new DOMException('timed out', 'TimeoutError')) }, expected: { code: 'upstream', status: 503 } },
      { over: { giftCardsQuery: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({ id: `gc-${i}`, createdDate: '2026-06-01T10:00:00Z', notificationInfo: { personalizedMessage: `Reward [wingman-gc:o-${i}] [ref:contact-ref-2]` } })) }, expected: { code: 'annual-cap', status: 409 } },
    ];
    for (const tc of antiFraudCases) {
      resetWingmanReferralReadCacheForTests();
      const w = createWixMockRouter({ contactById: refContact, contactsQuery: [], extendedBookings: [], giftCardsQuery: [], couponsQuery: [], ...tc.over });
      await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail: 'fresh@pilots.test', friendPhone: '052-888-7777', secret: REFERRAL_SECRET, now: NOW })).rejects.toMatchObject(tc.expected);
      if (tc.over.couponsQuery || tc.over.giftCardsQuery) expect(w.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(0);
    }

    // Gmail +alias canonical query (limit=1) & burner email + returning pilot phone->contactId query (never booking.contactDetails.phone)
    const wAlias = createWixMockRouter({
      contactById: refContact, contactsQuery: [],
      extendedBookings: (c) => {
        expect(c.rawBody).not.toContain('booking.contactDetails.phone');
        const body = c.body as { query: { filter: { $and: Array<Record<string, unknown>> }; cursorPaging?: { limit?: number } } };
        expect(body.query.cursorPaging?.limit).toBe(1);
        const inList = (body.query.filter.$and[0]?.['booking.contactDetails.email'] as { $in?: string[] } | undefined)?.$in ?? [];
        return inList.includes('returning@gmail.com') ? { extendedBookings: [{ booking: { id: 'bk-ret-1', status: 'CONFIRMED' } }], pagingMetadata: { hasNext: true, cursors: { next: 'more' } } } : { extendedBookings: [] };
      },
    });
    await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail: 'r.e.t.u.r.n.i.n.g+1@googlemail.com', friendPhone: '054-777-6655', secret: REFERRAL_SECRET, now: NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect((wAlias.bodiesFor<{ query: { filter: { $and: Array<Record<string, unknown>> } } }>('/extended-bookings/query')[0]?.query.filter.$and[0])?.['booking.contactDetails.email']).toEqual({ $in: ['returning@gmail.com', 'r.e.t.u.r.n.i.n.g+1@googlemail.com'] });

    const wPhone = createWixMockRouter({
      contactById: refContact,
      contactsQuery: (c) => ({ contacts: c.rawBody?.includes('+972528887777') ? [{ id: 'contact-phone-ret' }] : [] }),
      extendedBookings: (c) => {
        const cid = (c.body as { query: { filter: { $and: Array<Record<string, unknown>> } } }).query.filter.$and[0]?.['booking.contactDetails.contactId'] as { $eq?: string } | undefined;
        return { extendedBookings: cid?.$eq === 'contact-phone-ret' ? [{ booking: { id: 'bk-phone-1', status: 'CONFIRMED' } }] : [] };
      },
    });
    await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail: 'brand.new.burner@example.com', friendPhone: '052-888-7777', secret: REFERRAL_SECRET, now: NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(wPhone.callsFor('/extended-bookings/query').every((c) => !c.rawBody?.includes('booking.contactDetails.phone'))).toBe(true);
  });

  it('settles eligible 60m+ >=24h orders, enforces annual cap, isolates failures, sends Wix/SendGrid emails, resolves bookingId, and enforces anti-fraud & batching', async () => {
    stubManagedWixEnv();
    const over24h = '2026-11-14T10:00:00.000Z';
    const under24h = '2026-11-14T20:00:00.000Z';
    let gcIdx = 0;
    const wMain = createWixMockRouter({
      giftCardsQuery: {
        giftCards: [
          { id: 'gc-unrelated', createdDate: '2026-11-01T10:00:00Z' },
          { id: 'gc-prev-1', createdDate: '2026-11-10T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-already-gc] [ref:ref-valid]' } },
          ...Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({ id: `gc-cap-${i + 1}`, createdDate: '2026-08-01T10:00:00Z', notificationInfo: { personalizedMessage: `Reward [wingman-gc:ord-cap-old-${i + 1}] [ref:ref-capped]` } })),
        ],
        pagingMetadata: { hasNext: false },
      },
      couponsQuery: { coupons: [{ id: 'cpn-settle-1', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: {
        orders: [
          wingmanOrder('ord-valid-60m', { contactId: 'friend-1', lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { slot: { endDate: over24h } } } }], extra: { coupon: { name: 'Wingman ref:ref-valid', code: 'WINGMAN-AAAA1111' } } }),
          wingmanOrder('ord-valid-60m-second', { contactId: 'friend-1b', ref: null, endDate: over24h, extra: { appliedDiscounts: [{ name: 'Wingman ref:ref-valid' }], createdDate: over24h } }),
          { _id: 'ord-valid-90m', status: 'APPROVED', paymentStatus: 'PAID', buyerInfo: { contactId: 'friend-2' }, appliedDiscounts: [{ coupon: { name: 'Wingman ref:ref-nocontact', code: 'WINGMAN-BBBB2222' } }], purchasedDate: over24h, lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID, bookingEndDate: over24h }] },
          wingmanOrder('ord-too-recent', { contactId: 'friend-3', lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { bookingEndDate: under24h } } }] }),
          wingmanOrder('ord-canceled', { contactId: 'friend-4', status: 'CANCELED', purchasedDate: over24h }),
          wingmanOrder('ord-refunded', { contactId: 'friend-5', status: 'REFUNDED', purchasedDate: over24h }),
          wingmanOrder('ord-30m', { contactId: 'friend-6', serviceId: DISCOVERY_30_SERVICE_ID, purchasedDate: over24h }),
          wingmanOrder('ord-45m', { contactId: 'friend-7', serviceId: PROMO_45_SERVICE_ID, purchasedDate: over24h }),
          wingmanOrder('ord-already-gc', { contactId: 'friend-8', purchasedDate: over24h }),
          wingmanOrder('ord-already-tx', { contactId: 'friend-9', purchasedDate: over24h }),
          wingmanOrder('ord-over-cap', { contactId: 'friend-10', ref: 'ref-capped', purchasedDate: over24h }),
          wingmanOrder('ord-self', { contactId: 'ref-valid', purchasedDate: over24h }),
          wingmanOrder('ord-regular', { contactId: 'friend-11', ref: null, purchasedDate: over24h }),
        ],
        metadata: { hasNext: false },
      },
      loyaltyAccount: (c) => ({ loyaltyAccounts: (c.body as { query: { filter: { contactId: { $eq: string } } } }).query.filter.contactId.$eq === 'ref-valid' ? [{ id: 'acc-ref-valid', contactId: 'ref-valid', points: { balance: 100 } }] : [] }),
      loyaltyTransactions: [{ id: 'tx-prev', transactionType: 'ADJUST', amount: 0, description: 'Reward [wingman-gc:ord-already-tx]', createdDate: '2026-10-01T00:00:00Z' }],
      contactById: (c) => (c.pathname.endsWith('/ref-valid') ? { contact: { primaryInfo: { email: 'referrer@simdream.test' }, info: { name: { first: 'Avi', last: 'Levi' } } } } : jsonResponse({}, 404)),
      extendedBookings: [],
      giftCardsCreate: () => ({ giftCard: { id: `gc-new-${++gcIdx}`, code: `GC-NEW-${gcIdx}` } }),
    });
    const resMain = await settleEligibleWingmanReferrals({ now: NOW });
    expect(resMain).toMatchObject({ inspectedCount: 12, issuedCount: 3, skippedCount: 9, failedCount: 0, failed: [] });
    expect(resMain.issued.map((i) => i.orderId)).toEqual(['ord-valid-60m', 'ord-valid-60m-second', 'ord-valid-90m']);
    expect(wMain.bodiesFor(/\/gift-cards\/v1\/gift-cards$/, 'POST')[0]).toMatchObject({ idempotencyKey: 'referral-gc:ord-valid-60m', giftCard: { initialValue: { amount: '100' }, currency: 'ILS', notificationInfo: { recipient: { email: 'referrer@simdream.test', name: 'Avi Levi' } } } });

    // Per-order failure isolation + masked code Wix /send-email + pendingCount cap
    stubManagedWixEnv({ SENDGRID_API_KEY: 'SG.test-key-for-unit-tests' });
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const wIso = createWixMockRouter({
      giftCardsQuery: { giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({ id: `gc-dis-${i}`, createdDate: '2026-08-01T10:00:00Z', disabledDate: '2026-08-02T10:00:00Z', notificationInfo: { personalizedMessage: `Reward [wingman-gc:${i === 0 ? 'ord-gc-ok' : `ord-dis-${i}`}] [ref:ref-ok]` } })), pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-iso', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: [wingmanOrder('ord-gc-fail', { contactId: 'f-x', ref: 'ref-x', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }), wingmanOrder('ord-gc-ok', { contactId: 'f-ok', ref: 'ref-ok', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' })], metadata: { hasNext: false } },
      loyaltyAccount: null, contactById: (c) => (c.pathname.endsWith('/ref-ok') ? { contact: { primaryInfo: { email: 'masked.ref@pilots.test' } } } : jsonResponse({}, 404)),
      extendedBookings: [],
      giftCardsCreate: (c) => ((c.body as { idempotencyKey: string }).idempotencyKey === 'referral-gc:ord-gc-fail' ? jsonResponse({ error: 'gc down' }, 502) : { giftCard: { id: 'gc-masked-1', code: '****-9876' } }),
      giftCardSendEmail: {}, routes: [{ match: 'api.sendgrid.com', handle: new Response(null, { status: 202 }) }],
    });
    expect(await settleEligibleWingmanReferrals({ now: NOW })).toEqual({
      inspectedCount: 2, issuedCount: 1, skippedCount: 0, failedCount: 1, hasMore: false,
      issued: [{ orderId: 'ord-gc-ok', referrerContactId: 'ref-ok', giftCardId: 'gc-masked-1', code: '****-9876', amountIls: 100 }],
      failed: [{ orderId: 'ord-gc-fail', referrerContactId: 'ref-x', status: 502 }],
    });
    expect(wIso.callsFor('/send-email')).toHaveLength(1);
    expect(wIso.callsFor('api.sendgrid.com')).toHaveLength(0);
    expect(await sendWixGiftCardEmail('   ')).toBe(false);

    resetLoyaltyTestCaches();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    createWixMockRouter({
      referrals: jsonResponse({}, 404),
      giftCardsQuery: { giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP - 1 }, (_, i) => ({ id: `gc-nc-${i}`, createdDate: '2026-08-01T10:00:00Z', notificationInfo: { personalizedMessage: `Reward [wingman-gc:ord-done-${i}] [ref:ref-near-cap]` } })), pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-nc', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: ['p1', 'p2', 'p3'].map((id) => wingmanOrder(`ord-${id}`, { contactId: `f-${id}`, ref: 'ref-near-cap' })), metadata: { hasNext: false } },
    });
    expect(await getMemberWingmanReferralStatus({ memberId: 'm-nc', contactId: 'ref-near-cap', snapshot: unlockedSnapshot('acc-nc'), now: NOW })).toMatchObject({ annualRewardedCount: WINGMAN_ANNUAL_CAP - 1, pendingCount: 1 });

    // SendGrid configured/unconfigured/500 during settlement
    const mountSg = (sgStatus: number) =>
      createWixMockRouter({
        giftCardsQuery: [], couponsQuery: { coupons: [{ id: 'cpn-sg', numberOfUsages: 1 }], totalResults: 1 },
        ordersSearch: [wingmanOrder('ord-sg-1', { contactId: 'f-sg', ref: 'ref-sg', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' })],
        loyaltyAccount: null, contactById: (c) => (c.pathname.endsWith('/ref-sg') ? { contact: { primaryInfo: { email: 'captain.sg@pilots.test' }, info: { name: { first: 'Noa', last: 'Cohen' } } } } : jsonResponse({}, 404)),
        extendedBookings: [], giftCardsCreate: { giftCard: { id: 'gc-sg-1', code: 'GC-SG-1001' } },
        routes: [{ match: 'api.sendgrid.com', handle: new Response(sgStatus === 202 ? null : 'sg-err', { status: sgStatus }) }],
      });
    vi.stubEnv('SENDGRID_API_KEY', '');
    const sgOff = mountSg(202);
    expect((await settleEligibleWingmanReferrals({ now: NOW })).issuedCount).toBe(1);
    expect(sgOff.callsFor('api.sendgrid.com')).toHaveLength(0);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    const sgOn = mountSg(202);
    expect((await settleEligibleWingmanReferrals({ now: NOW })).issuedCount).toBe(1);
    expect(sgOn.callsFor('api.sendgrid.com')[0]?.rawBody).toContain('GC-SG-1001');
    expect((await settleEligibleWingmanReferrals({ now: NOW }))).toBeDefined();
    mountSg(500);
    expect((await settleEligibleWingmanReferrals({ now: NOW })).issuedCount).toBe(1);
    expect(errSpy).toHaveBeenCalled();

    // BookingId resolution + strict pagination truncation
    const [BK_OK, BK_FUT, BK_UNK, BK_CAN, BK_EXP] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444', '55555555-5555-4555-8555-555555555555'];
    createWixMockRouter({
      giftCardsQuery: [], couponsQuery: { coupons: [{ id: 'cpn-bk', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: [
        wingmanOrder('ord-bk-completed', { contactId: 'fc', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_OK } }] }),
        wingmanOrder('ord-bk-future', { contactId: 'ff', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_FUT } }] }),
        wingmanOrder('ord-bk-unknown', { contactId: 'fu', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_UNK } }] }),
        wingmanOrder('ord-no-enddate', { contactId: 'fn', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }] }),
        wingmanOrder('ord-bk-canceled', { contactId: 'fca', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, bookingId: BK_CAN }] }),
        wingmanOrder('ord-bk-explicit-confirmed', { contactId: 'fok', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, bookingId: BK_EXP }] }),
      ],
      extendedBookings: [
        makeExtendedBooking({ id: BK_OK, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-13T10:00:00.000Z', endDate: '2026-11-13T11:00:00.000Z' }),
        makeExtendedBooking({ id: BK_FUT, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-12-01T10:00:00.000Z', endDate: '2026-12-01T11:00:00.000Z' }),
        makeExtendedBooking({ id: BK_CAN, status: 'CANCELED', serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-10T11:00:00.000Z' }),
        makeExtendedBooking({ id: BK_EXP, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-13T10:00:00.000Z', endDate: '2026-11-13T11:00:00.000Z' }),
      ],
      loyaltyAccount: null, contactById: jsonResponse({}, 404), giftCardsCreate: () => ({ giftCard: { id: 'gc-bk-1', code: 'GC-BK-1' } }),
    });
    const bkRes = await settleEligibleWingmanReferrals({ now: NOW });
    expect(bkRes.issued.map((r) => r.orderId)).toEqual(['ord-bk-completed', 'ord-bk-explicit-confirmed']);
    expect(bkRes.skippedCount).toBe(4);

    createWixMockRouter({ giftCardsQuery: { giftCards: [{ id: 'gc-p' }], pagingMetadata: { hasNext: true, cursors: { next: 'more' } } }, ordersSearch: { orders: [{ id: 'ord-p' }], metadata: { hasNext: true, cursors: { next: 'more' } } } });
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00Z', { maxPages: 1, strict: true })).rejects.toMatchObject({ status: 502 });
    await expect(searchPaidWixOrders(mkReferralErr, { maxPages: 1, strict: true })).rejects.toMatchObject({ status: 502 });
  });

  it('Audit #3/#4/#6 & Finding #5/#17: dedupes repeat claims, guards settlement self-referral/returning buyer, resets cap on Jan 1, batches 52 coupons, and isolates Contacts 500', async () => {
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-ref-a4', memberId: 'member-ref-a4', secret: REFERRAL_SECRET });
    const createdCoupons: Array<{ code: string; name: string }> = [];
    const storedContacts: Array<{ id: string; phones: string[]; labelKeys: string[] }> = [];

    createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'ref.a4@pilots.test', phone: '+972501112222' } } },
      extendedBookings: [], giftCardsQuery: [], routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred' } } }],
      contactsQuery: (c) => ({ contacts: storedContacts.filter((x) => x.phones.some((p) => c.rawBody?.includes(p))).map((x) => ({ id: x.id, info: { labelKeys: { items: x.labelKeys } } })) }),
      contactCreate: (c) => {
        const body = c.body as { info?: { phones?: { items?: Array<{ phone?: string }> }; labelKeys?: { items?: string[] } } };
        const phone = body.info?.phones?.items?.[0]?.phone ?? '';
        storedContacts.push({ id: `c-f-${storedContacts.length + 1}`, phones: phone ? [phone, phone.replace(/\D/g, ''), '+972524445566'] : [], labelKeys: body.info?.labelKeys?.items ?? [] });
        return { contact: { id: `c-f-${storedContacts.length}` } };
      },
      couponsQuery: (c) => {
        const filter = JSON.parse((c.body as { query: { filter: string } }).query.filter) as Record<string, unknown>;
        expect(Object.keys(filter)).toEqual(['specification.code']);
        const eq = (filter['specification.code'] as { $eq?: string } | undefined)?.$eq;
        return { coupons: createdCoupons.filter((x) => eq && x.code === eq).map((x, idx) => ({ id: `cpn-${idx}`, specification: x })) };
      },
      couponsCreate: (c) => { const s = (c.body as { specification: { code: string; name: string } }).specification; createdCoupons.push(s); return { id: `cpn-new-${createdCoupons.length}` }; },
    });
    expect((await claimWingmanFriendCoupon({ referralCode, friendEmail: 'first.friend@gmail.com', friendPhone: '052-444-5566', secret: REFERRAL_SECRET, now: NOW })).code).toMatch(/^WINGMAN-/);
    await expect(claimWingmanFriendCoupon({ referralCode, friendEmail: 'burner.second@example.com', friendPhone: '+972 52-444-5566', secret: REFERRAL_SECRET, now: NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    await expect(claimWingmanFriendCoupon({ referralCode, friendEmail: 'first.friend+alias@googlemail.com', friendPhone: '054-999-0000', secret: REFERRAL_SECRET, now: NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });

    // Settlement anti-fraud (self-email/phone + returning buyer email/phone)
    resetManagedWixAppAuthForTests();
    const wSettle = createWixMockRouter({
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-a4', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: {
        orders: [
          wingmanOrder('ord-self-email', { contactId: 'c-alt-e', email: 'ref.a4+second@gmail.com', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-self-phone', { contactId: 'c-alt-p', email: 'throw@example.com', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-ret-buyer', { contactId: 'c-ret', email: 'returning@pilots.test', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-ret-phone', { contactId: 'c-burn-p', email: 'burner.p@pilots.test', phone: '052-888-7777', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-legit-friend', { contactId: 'c-legit', email: 'brandnew@pilots.test', phone: '054-123-4567', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
        ],
        metadata: { hasNext: false },
      },
      loyaltyAccount: null,
      contactsQuery: (c) => ({ contacts: c.rawBody?.includes('+972528887777') ? [{ id: 'contact-prior-phone-owner' }] : [] }),
      contactById: (c) => c.pathname.endsWith('/contact-ref-a4') ? { contact: { primaryInfo: { email: 'refa4@gmail.com', phone: '+972501112222' } } } : c.pathname.endsWith('/c-alt-p') ? { contact: { primaryInfo: { email: 'throw@example.com', phone: '050-111-2222' } } } : jsonResponse({}, 404),
      extendedBookings: (c) => ({ extendedBookings: ['c-ret', 'returning@pilots.test', 'contact-prior-phone-owner'].some((k) => c.rawBody?.includes(k)) ? [makeExtendedBooking({ id: 'bk-prior', startDate: '2026-10-05T10:00:00.000Z', endDate: '2026-10-05T11:00:00.000Z' })] : [] }),
      giftCardsCreate: { giftCard: { id: 'gc-legit-1', code: 'GC-LEGIT-1' } },
    });
    expect(await settleEligibleWingmanReferrals({ now: NOW })).toMatchObject({ inspectedCount: 5, issuedCount: 1, skippedCount: 4 });
    expect(wSettle.bodiesFor<{ idempotencyKey: string }>(/\/gift-cards\/v1\/gift-cards$/, 'POST').map((b) => b.idempotencyKey)).toEqual(['referral-gc:ord-legit-friend']);

    // Signup bonus locked, Jan 1 rollover, 60s cache, 0-usage short-circuit, 52-coupon batching, Contacts 500 & Coupons 503
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-su', contactId: 'c-su', balance: 50, earned: 50 }), loyaltyTransactions: [{ id: 't-su', transactionType: 'EARN', amount: 50, description: 'Welcome bonus', createdDate: '2026-11-10T10:00:00Z' }], extendedBookings: [], pricingPlanOrders: [] });
    expect(await getMemberWingmanReferralStatus({ memberId: 'm-su', contactId: 'c-su', now: NOW })).toMatchObject({ unlocked: false, referralCode: null });

    const jan1Now = new Date('2027-01-01T12:00:00.000Z');
    const jan1Wix = createWixMockRouter({
      giftCardsQuery: { giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({ id: `gc-2026-${i}`, createdDate: i === 0 ? '2026-12-29T10:00:00Z' : '2026-08-01T10:00:00Z', notificationInfo: { personalizedMessage: `Reward [wingman-gc:${i === 0 ? 'ord-dec-settled' : `ord-2026-${i}`}] [ref:ref-jan1]` } })), pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-jan1-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: [wingmanOrder('ord-dec-settled', { contactId: 'fd1', ref: 'ref-jan1', purchasedDate: '2026-12-28T10:00:00.000Z', endDate: '2026-12-28T11:00:00.000Z' }), wingmanOrder('ord-dec-new', { contactId: 'fd2', ref: 'ref-jan1', purchasedDate: '2026-12-30T10:00:00.000Z', endDate: '2026-12-30T11:00:00.000Z' })], metadata: { hasNext: false } },
      loyaltyAccount: null, contactById: jsonResponse({}, 404), extendedBookings: [], giftCardsCreate: { giftCard: { id: 'gc-2027-1', code: 'GC-2027-1' } },
    });
    expect((await settleEligibleWingmanReferrals({ now: jan1Now })).issued.map((r) => r.orderId)).toEqual(['ord-dec-new']);
    const expectedLookbackIso = `${new Date(jan1Now.getTime() - 180 * 86_400_000).toISOString().slice(0, 10)}T00:00:00.000Z`;
    expect((jan1Wix.bodiesFor<{ query: { filter: unknown } }>('/gift-cards/v1/gift-cards/query')[0])?.query.filter).toEqual({ createdDate: { $gte: expectedLookbackIso } });

    resetLoyaltyTestCaches();
    const zeroWix = createWixMockRouter({ giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } }, couponsQuery: { coupons: [{ id: 'cpn-u1', numberOfUsages: 0 }], totalResults: 1 }, ordersSearch: { orders: [], metadata: { hasNext: false } } });
    expect(await settleEligibleWingmanReferrals({ now: NOW })).toEqual({ inspectedCount: 0, issuedCount: 0, skippedCount: 0, failedCount: 0, hasMore: false, issued: [], failed: [] });
    expect(zeroWix.callsFor('/ecom/v1/orders/search')).toHaveLength(0);

    // Bounded settlement batching (MAX_SETTLEMENTS_PER_RUN = 10 -> hasMore: true) + parallel contact lookups
    let capGcIdx = 0;
    createWixMockRouter({
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-cap-batch', numberOfUsages: 12 }], totalResults: 1 },
      ordersSearch: {
        orders: Array.from({ length: 12 }, (_, idx) =>
          wingmanOrder(`ord-batch-${idx + 1}`, {
            contactId: `buyer-batch-${idx + 1}`,
            ref: `ref-batch-${idx + 1}`,
            purchasedDate: '2026-11-10T10:00:00.000Z',
            endDate: '2026-11-12T11:00:00.000Z',
          })
        ),
        metadata: { hasNext: false },
      },
      loyaltyAccount: null,
      contactById: (c) => ({ contact: { primaryInfo: { email: `${c.pathname.split('/').pop()}@pilots.test` } } }),
      extendedBookings: [],
      giftCardsCreate: () => ({ giftCard: { id: `gc-batch-${++capGcIdx}`, code: `GC-BATCH-${capGcIdx}` } }),
    });
    const batchCapRes = await settleEligibleWingmanReferrals({ now: NOW });
    expect(batchCapRes).toMatchObject({ inspectedCount: 10, issuedCount: 10, skippedCount: 0, failedCount: 0, hasMore: true });
    expect(batchCapRes.issued).toHaveLength(10);

    // Must-Fix #1: 10 newest-first permanently skipped orders (5 annual-cap + 5 cross-contact self-referrals)
    // must NEVER burn MAX_SETTLEMENTS_PER_RUN or starve eligible referrals behind them.
    resetLoyaltyTestCaches();
    let starveGcIdx = 0;
    const starveWix = createWixMockRouter({
      giftCardsQuery: {
        giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
          id: `gc-cap-${i}`,
          createdDate: '2026-06-01T10:00:00Z',
          notificationInfo: { personalizedMessage: `Reward [wingman-gc:ord-old-cap-${i}] [ref:ref-capped]` },
        })),
        pagingMetadata: { hasNext: false },
      },
      couponsQuery: { coupons: [{ id: 'cpn-starve', numberOfUsages: 12 }], totalResults: 1 },
      ordersSearch: {
        orders: [
          ...Array.from({ length: 5 }, (_, i) =>
            wingmanOrder(`ord-skip-cap-${i + 1}`, {
              contactId: `buyer-cap-${i + 1}`,
              ref: 'ref-capped',
              purchasedDate: '2026-11-10T10:00:00.000Z',
              endDate: '2026-11-12T11:00:00.000Z',
            })
          ),
          ...Array.from({ length: 5 }, (_, i) =>
            wingmanOrder(`ord-skip-self-${i + 1}`, {
              contactId: `buyer-self-${i + 1}`,
              ref: `ref-self-${i + 1}`,
              email: `same-${i + 1}@pilots.test`,
              purchasedDate: '2026-11-10T10:00:00.000Z',
              endDate: '2026-11-12T11:00:00.000Z',
            })
          ),
          ...Array.from({ length: 2 }, (_, i) =>
            wingmanOrder(`ord-eligible-after-skips-${i + 1}`, {
              contactId: `buyer-ok-${i + 1}`,
              ref: `ref-ok-${i + 1}`,
              email: `friend-ok-${i + 1}@pilots.test`,
              purchasedDate: '2026-11-10T10:00:00.000Z',
              endDate: '2026-11-12T11:00:00.000Z',
            })
          ),
        ],
        metadata: { hasNext: false },
      },
      loyaltyAccount: null,
      contactById: (c) => {
        const id = c.pathname.split('/').pop() ?? '';
        const selfMatch = /^ref-self-(\d+)$/.exec(id);
        return {
          contact: {
            primaryInfo: { email: selfMatch ? `same-${selfMatch[1]}@pilots.test` : `${id}@pilots.test` },
          },
        };
      },
      extendedBookings: [],
      giftCardsCreate: () => ({ giftCard: { id: `gc-starve-${++starveGcIdx}`, code: `GC-STARVE-${starveGcIdx}` } }),
    });
    const starveRes = await settleEligibleWingmanReferrals({ now: NOW });
    expect(starveRes).toMatchObject({ inspectedCount: 12, issuedCount: 2, skippedCount: 10, failedCount: 0, hasMore: false });
    expect(starveRes.issued.map((r) => r.orderId)).toEqual(['ord-eligible-after-skips-1', 'ord-eligible-after-skips-2']);
    // Pre-filtered annual-cap referrer never triggers unnecessary contact/loyalty lookups.
    expect(starveWix.callsFor('/contacts/v4/contacts/ref-capped')).toHaveLength(0);

    const batchWix = createWixMockRouter({
      couponsQuery: { coupons: [...Array.from({ length: 52 }, (_, i) => ({ id: `cpn-u-${i + 1}`, numberOfUsages: 1 })), ...Array.from({ length: 10 }, (_, i) => ({ id: `cpn-i-${i + 1}`, numberOfUsages: 0 }))], totalResults: 62 },
      ordersSearch: { orders: [{ id: 'ord-shared-dup', paymentStatus: 'PAID' }], metadata: { hasNext: false } },
    });
    const sinceIso = '2026-06-01T00:00:00.000Z';
    expect(await searchUsedWingmanPaidOrders(mkReferralErr, { strict: true, sinceIso })).toHaveLength(1);
    expect(batchWix.bodiesFor<{ search: { filter: { 'appliedDiscounts.coupon.id': { $hasSome: string[] } } } }>('/ecom/v1/orders/search').map((b) => b.search.filter['appliedDiscounts.coupon.id'].$hasSome.length)).toEqual([50, 2]);
    const cpnQ = batchWix.bodiesFor<{ query: { filter: string; sort: string } }>('/stores/v2/coupons/query')[0]!.query;
    expect(JSON.parse(cpnQ.sort)).toEqual([{ dateCreated: 'desc' }]);
    expect(JSON.parse(cpnQ.filter)).toEqual({ 'specification.name': { $contains: 'Wingman ref:' }, dateCreated: { $gte: Date.parse(sinceIso) - 90 * 86_400_000 } });

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const c500Wix = createWixMockRouter({ giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } }, couponsQuery: { coupons: [{ id: 'cpn-500', numberOfUsages: 1 }], totalResults: 1 }, ordersSearch: { orders: [wingmanOrder('ord-c500', { contactId: 'f500', ref: 'ref-500', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' })], metadata: { hasNext: false } }, loyaltyAccount: null, contactById: jsonResponse({ error: 'contacts outage' }, 500), giftCardsCreate: { giftCard: { id: 'bad', code: 'BAD' } } });
    expect(await settleEligibleWingmanReferrals({ now: NOW })).toMatchObject({ issuedCount: 0, failedCount: 1, failed: [{ orderId: 'ord-c500', referrerContactId: 'ref-500', status: 500 }] });
    expect(c500Wix.callsFor(/\/gift-cards\/v1\/gift-cards$/, 'POST')).toHaveLength(0);

    createWixMockRouter({ couponsQuery: jsonResponse({ error: 'coupons down' }, 503) });
    await expect(queryUsedWingmanCouponIds(mkReferralErr, { strict: true })).rejects.toMatchObject({ status: 503 });
  });
});

describe('SendGrid email, health check, MemberLedgerList, Burn Path #3 & phase2-copy', () => {
  it('sendWingmanGiftCardEmail skips blank/unconfigured, escapes HTML, and fails soft without PII leak', async () => {
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    vi.stubEnv('SENDGRID_API_KEY', '');
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'c@pilots.test', recipientName: 'Avi', code: 'GC-1', amountIls: 100, friendOrderId: 'o1' })).toBe(false);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    expect(await sendWingmanGiftCardEmail({ recipientEmail: '   ', code: 'GC-1', amountIls: 100, friendOrderId: 'o1' })).toBe(false);
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'c@pilots.test', code: '   ', amountIls: 100, friendOrderId: 'o1' })).toBe(false);
    expect(noopFetch).not.toHaveBeenCalled();

    vi.stubEnv('SENDGRID_FROM_EMAIL', 'ops@simdream.co.il');
    const wix = createWixMockRouter({ routes: [{ match: 'api.sendgrid.com', handle: new Response(null, { status: 202 }) }] });
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', recipientName: 'Avi <Captain> & Co', code: 'GC-SAFE-9999', amountIls: 100, friendOrderId: 'ord-42' })).toBe(true);
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-NO-NAME', amountIls: 100, friendOrderId: 'ord-43' })).toBe(true);
    const payloads = wix.bodiesFor<{ content: Array<{ type: string; value: string }> }>('api.sendgrid.com');
    expect(payloads[0]!.content.find((c) => c.type === 'text/html')?.value).toContain('Hi Avi &lt;Captain&gt; &amp; Co,');
    expect(payloads[1]!.content.find((c) => c.type === 'text/plain')?.value).toContain('Hi Captain,');

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    createWixMockRouter({ routes: [{ match: 'api.sendgrid.com', handle: new Response('upstream failure', { status: 500 }) }] });
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-FAIL-500', amountIls: 100, friendOrderId: 'ord-44' })).toBe(false);
    expect(JSON.stringify(errSpy.mock.calls)).not.toMatch(/GC-FAIL-500|pilot@example\.test/);
  });

  it('runWixLoyaltyHealthCheck handles missing creds, OAuth 401, healthy 8/8 with refresh, degraded 403/500, and PAUSED', async () => {
    for (const k of ['WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']) vi.stubEnv(k, '');
    vi.stubEnv('WIX_LOYALTY_ENABLED', 'true');
    const noCreds = await runWixLoyaltyHealthCheck(NOW);
    expect(noCreds.ok).toBe(false);
    expect(Object.values(noCreds.probes).every((p) => !p.ok && p.status === null)).toBe(true);

    stubManagedWixEnv();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'bad_client' }, 401) });
    expect((await runWixLoyaltyHealthCheck(NOW)).probes.loyaltyProgram).toMatchObject({ ok: false, status: 401 });

    const cron = 'test-cron-secret-0000000000000000';
    const tok = 'test-oauth-access-token-0000';
    stubManagedWixEnv({ WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: cron, SENDGRID_API_KEY: 'SG.test-key-for-unit-tests' });
    let accCalls = 0;
    healthRouter({ oauthToken: tok, loyaltyAccount: () => (++accCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : { loyaltyAccounts: [] }) });
    const healthy = await runWixLoyaltyHealthCheck(NOW);
    expect(healthy.ok).toBe(true);
    expect(accCalls).toBe(2);
    for (const s of [cron, tok, 'managed-client-secret', 'SG.test-key-for-unit-tests']) expect(JSON.stringify(healthy)).not.toContain(s);

    resetManagedWixAppAuthForTests();
    healthRouter({ oauthToken: tok, loyaltyRewards: jsonResponse({ error: 'rewards-forbidden' }, 403), giftCardsQuery: jsonResponse({ error: 'gc-forbidden' }, 403), ordersSearch: jsonResponse({ error: 'orders-500' }, 500) });
    const deg = await runWixLoyaltyHealthCheck(NOW);
    expect(deg.ok).toBe(false);
    expect(deg.probes.loyaltyRewards).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
    expect(JSON.stringify(deg)).not.toMatch(/rewards-forbidden|gc-forbidden|orders-500/);

    resetManagedWixAppAuthForTests();
    healthRouter({ loyaltyProgram: { loyaltyProgram: { name: 'SimDream Flight Credits', status: 'PAUSED' } } });
    expect((await runWixLoyaltyHealthCheck(NOW)).ok).toBe(false);
  });

  it('runWixLoyaltyHealthCheck reports 504 OAuth timeout detail and maps probeEndpoint WixManagedAppAuthError 504/502/refresh failures', async () => {
    stubManagedWixEnv({ WIX_LOYALTY_ENABLED: 'true' });

    // OAuth token TimeoutError wrapped as WixManagedAppAuthError(..., 504) -> accurate timeout message (#8)
    createWixMockRouter({
      oauthToken: () => {
        throw new DOMException('aborted by timeout', 'TimeoutError');
      },
    });
    const oauthTimeout = await runWixLoyaltyHealthCheck(NOW);
    expect(oauthTimeout.ok).toBe(false);
    expect(oauthTimeout.probes.loyaltyProgram).toEqual({
      ok: false,
      status: 504,
      detail: 'Wix OAuth token read timed out.',
    });
    expect(Object.values(oauthTimeout.probes).every((p) => p.status === 504 && p.detail === 'Wix OAuth token read timed out.')).toBe(true);

    // Individual probeEndpoint error mapping: 504 timeout, 502 network error, and 401 -> failed OAuth refresh (403)
    resetManagedWixAppAuthForTests();
    let oauthCalls = 0;
    healthRouter({
      oauthToken: () => (++oauthCalls === 1 ? { access_token: 'tok-initial', expires_in: 3600 } : jsonResponse({ error: 'revoked' }, 403)),
      contactsQuery: () => {
        throw new DOMException('probe timed out', 'TimeoutError');
      },
      giftCardsQuery: () => {
        throw new Error('ECONNRESET');
      },
      ordersSearch: jsonResponse({ error: 'expired' }, 401),
    });
    const probeErrs = await runWixLoyaltyHealthCheck(NOW);
    expect(probeErrs.ok).toBe(false);
    expect(probeErrs.probes.contacts).toEqual({ ok: false, status: 504, detail: 'Upstream read timed out.' });
    expect(probeErrs.probes.giftCards).toEqual({ ok: false, status: null, detail: 'Upstream request failed.' });
    expect(probeErrs.probes.ecomOrders).toEqual({ ok: false, status: 403, detail: 'Wix OAuth refresh failed.' });
  });

  it('MemberLedgerList strips internal tags, caps at 8 rows, and phase2-copy covers all 7 locales', () => {
    expect(stripInternalLedgerTags('Crew Club checkout hold (pkg-captain-60 2026-11-15) [hold:abc12345]')).toBe('Crew Club checkout hold (pkg-captain-60 2026-11-15)');
    expect(stripInternalLedgerTags('Hold release [HOLD-RELEASE:abc12345] [wingman-gc:ord-9] [ref:contact-7]')).toBe('Hold release');
    expect(stripInternalLedgerTags('  [hold:only-tag]  ')).toBe('');
    expect(stripInternalLedgerTags('Boeing 737 MAX flight (60m) [LLBG-LOWI]')).toBe('Boeing 737 MAX flight (60m) [LLBG-LOWI]');

    const emptyHtml = renderToStaticMarkup(React.createElement(MemberLedgerList, { transactions: [], language: 'en' }));
    expect(emptyHtml).toContain('data-crew-club-ledger-empty');
    const txs = [
      { id: 'tx-1', type: 'EARN' as const, amountIls: 120, description: 'Captain 60m flight [wingman-gc:ord-1] [ref:c-1]', createdAt: '2026-11-10T10:00:00.000Z' },
      { id: 'tx-2', type: 'REDEEM' as const, amountIls: 60, description: 'Crew Club checkout hold [hold:deadbeef]', createdAt: '2026-11-09T10:00:00.000Z' },
      { id: 'tx-3', type: 'ADJUST' as const, amountIls: 60, description: '[hold-release:deadbeef]', createdAt: '2026-11-08T10:00:00.000Z' },
      ...Array.from({ length: 7 }, (_, i) => ({ id: `tx-e-${i}`, type: 'EARN' as const, amountIls: 30, description: `Flight ${i + 4}`, createdAt: `2026-10-0${i + 1}T10:00:00.000Z` })),
    ];
    const html = renderToStaticMarkup(React.createElement(MemberLedgerList, { transactions: txs, language: 'he' }));
    expect(html.match(/data-crew-club-ledger-row/g)).toHaveLength(8);
    expect(html).not.toMatch(/\[wingman-gc:|\[ref:|\[hold:|\[hold-release:/);
    for (const t of ['Captain 60m flight', CREW_CLUB_PHASE2_COPY_HE.ledger.typeAdjust, '+120 נק׳', '-60 נק׳']) expect(html.replace(/<[^>]+>/g, '')).toContain(t);

    const enKeys = collectStrings(CREW_CLUB_PHASE2_COPY.en).map(([p]) => p);
    for (const locale of ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'] as Language[]) {
      const copy = resolveNamespaceCopy('crew-club-phase2', locale);
      const entries = collectStrings(copy);
      expect(entries.map(([p]) => p)).toEqual(enKeys);
      for (const [p, text] of entries) expect(text.trim().length, `${locale}.${p}`).toBeGreaterThan(0);
      expect(copy.referralDashboard.pendingLabel).toContain('{count}');
      expect(copy.referralDashboard.pendingLabel).toContain('{amount}');
      const claim = copy.referralClaim;
      expect(resolveReferralClaim409Message('self-referral', claim)).toBe(claim.errorSelfReferral);
      expect(resolveReferralClaim409Message('existing-customer', claim)).toBe(claim.errorExistingCustomer);
      expect(resolveReferralClaim409Message('annual-cap', claim)).toBe(claim.errorAnnualCap);
      expect(resolveReferralClaim409Message('unknown', claim)).toBe(claim.errorSelfOrExisting);
      expect(resolveReferralClaim409Message(undefined, claim)).toBe(claim.errorSelfOrExisting);
    }
    expect(resolveNamespaceCopy('crew-club-phase2', 'xx' as Language)).toBe(CREW_CLUB_PHASE2_COPY.en);
  });

  it.each([
    { label: 'offpeak_plus_30m off-peak 90m', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 160, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: true, discountIls: 160 } },
    { label: 'offpeak_plus_30m peak rejected', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 160, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 850, discountApplied: false } },
    { label: 'offpeak_plus_30m wrong pkg rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 160, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'extra_jumpseat peak with addon', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 90, upgradeId: 'extra_jumpseat' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] }], expected: { calculatedPrice: 600, discountApplied: true, discountIls: 90 } },
    { label: 'extra_jumpseat without addon rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 90, upgradeId: 'extra_jumpseat' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'offpeak_module off-peak with native addon', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark']!.id }], expected: { calculatedPrice: 490, discountApplied: true, discountIls: 200 } },
    { label: 'offpeak_module wrong addon rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] }], expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'offpeak_module peak rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-cold-dark'] }], expected: { calculatedPrice: 690, discountApplied: false } },
  ])('prices Burn Path #3 upgrade: $label', async ({ packageId, serviceId, flightDate, startDate, discountIls, upgradeId, bookedAddOns, expected }) => {
    stubManagedWixEnv();
    createWixMockRouter({ extendedBookings: [] });
    const claim = await issueWixLoyaltyPricingClaimToken({ packageId, serviceId, flightDate, discountIls, holdId: `h-${upgradeId}`, upgradeId, identityContacts: [PILOT_CONTACT], config: CONFIG, now: NOW });
    expect(await calculateWixBookingPrice({ bookedEntity: { slot: { serviceId, startDate } }, ...(bookedAddOns ? { bookedAddOns } : {}), additionalFields: [{ id: CLAIM_FIELD_ID, value: claim.token }], contactDetails: PILOT_CONTACT }, { config: CONFIG, now: NOW }))
      .toEqual({ ok: true, birthdayApplied: false, discountPercent: 0, promoKind: 'loyalty', ...expected });
  });

  it('validates upgradeId claim rules, restores 900 pts on reverseOrderLoyalty, and parses client upgrade response', async () => {
    const keys = await birthdayClaimIdentityKeys(PILOT_CONTACT, REFERRAL_SECRET);
    const token = await mkLoyaltyClaim({ holdId: 'hold-upg-1', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15', discountIls: 160, upgradeId: 'offpeak_plus_30m', identityKeys: keys, secret: REFERRAL_SECRET, now: NOW, ttlSeconds: 600 });
    expect(await verifyPromotionClaim(token, REFERRAL_SECRET, NOW)).toMatchObject({ promoKind: 'loyalty', packageId: 'pkg-ultimate-90', discountIls: 160, holdId: 'hold-upg-1', upgradeId: 'offpeak_plus_30m', discountPercent: 0 });

    const base = { v: 1, p: 'pkg-ultimate-90', s: ULTIMATE_90_SERVICE_ID, f: '2026-11-15', e: Math.floor(NOW.getTime() / 1_000) + 600, i: keys };
    for (const payload of [{ ...base, b: '11-15', k: 'birthday', d: 15, u: 'offpeak_plus_30m' }, { ...base, k: 'prepaid', d: 0, u: 'extra_jumpseat' }, { ...base, k: 'loyalty', d: 10, u: 'offpeak_module' }, { ...base, k: 'loyalty', c: 160, u: 'made_up_upgrade' }]) {
      expect(await verifyPromotionClaim(await signRawClaimPayload(payload, REFERRAL_SECRET), REFERRAL_SECRET, NOW)).toBeNull();
    }

    stubManagedWixEnv();
    const expiredUpg = await mkLoyaltyClaim({ holdId: 'hold-upg-rev', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15', discountIls: 160, upgradeId: 'offpeak_plus_30m', identityKeys: keys, secret: REFERRAL_SECRET, now: new Date(NOW.getTime() - 3_600_000) });
    expect((await verifyPromotionClaimForSettlement(expiredUpg, REFERRAL_SECRET))?.upgradeId).toBe('offpeak_plus_30m');
    const wix = createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-upg', contactId: 'contact-upg', revision: 1, balance: 40 }), loyaltyTransactions: [], adjustPoints: (c) => ({ account: { id: 'acc-upg', revision: 2, points: { balance: 40 + (c.body as { amount: number }).amount } } }) });
    expect(await reverseOrderLoyalty(makeOrderEvent({ orderId: 'ord-upg-c1', eventType: 'order_canceled', contactId: 'contact-upg', lineItems: [{ packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, quantity: 1, priceIls: 690, claimToken: expiredUpg }] }), { claimSecret: REFERRAL_SECRET, now: NOW })).toEqual({ action: 'reversed', restoredIls: 900, revokedIls: 0, newBalanceIls: 940 });
    expect(wix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([900]);

    const clientWix = createWixMockRouter({ routes: [{ match: '/api/wix/loyalty/claim', handle: { applied: true, fieldId: CLAIM_FIELD_ID, token: 'signed.upgrade.token', discountIls: 160, creditsChargedIls: 110, upgradeId: 'offpeak_plus_30m', remainingBalanceIls: 90 } }] });
    const result = await requestWixLoyaltyPricingClaim({ packageId: 'pkg-ultimate-90', flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'offpeak_plus_30m', pilotEmail: 'Pilot@Example.COM', pilotPhone: '050-1234567' }, 'member-access-token', 'Fallback error');
    expect(clientWix.bodiesFor('/api/wix/loyalty/claim')[0]).toEqual({ packageId: 'pkg-ultimate-90', flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'offpeak_plus_30m', email: 'pilot@example.com', phone: '050-1234567' });
    expect(result).toEqual({ fieldId: CLAIM_FIELD_ID, token: 'signed.upgrade.token', discountIls: 160, creditsChargedIls: 110, upgradeId: 'offpeak_plus_30m', remainingBalanceIls: 90 });
  });

  it('covers loyalty-referral-contacts attachWixContactLabel catch, phone filter branches, and 400/403 label-strip retry', async () => {
    stubManagedWixEnv();

    // attachWixContactLabel: 200 -> true, 500 -> false, network throw -> false
    createWixMockRouter({
      routes: [
        { match: '/contacts/c-ok/labels', method: 'POST', handle: {} },
        { match: '/contacts/c-fail/labels', method: 'POST', handle: jsonResponse({ error: 'denied' }, 500) },
        { match: '/contacts/c-throw/labels', method: 'POST', handle: () => { throw new Error('network down'); } },
      ],
    });
    expect(await attachWixContactLabel('c-ok', 'custom.wingman-referred')).toBe(true);
    expect(await attachWixContactLabel('c-fail', 'custom.wingman-referred')).toBe(false);
    expect(await attachWixContactLabel('c-throw', 'custom.wingman-referred')).toBe(false);

    // findOrCreateWixContactLabelKey: blank name -> null; network catch -> null
    expect(await findOrCreateWixContactLabelKey('   ')).toBeNull();
    createWixMockRouter({ routes: [{ match: '/contacts/v4/labels', method: 'POST', handle: () => { throw new Error('boom'); } }] });
    expect(await findOrCreateWixContactLabelKey('Transient Label')).toBeNull();

    // findWixReferralContactsByPhone: empty, blank-only, E.164-only, plain-only
    const phoneWix = createWixMockRouter({
      contactsQuery: [
        { id: 'c-phone-1', info: { labelKeys: { items: ['custom.Wingman-Referred'] } } },
        { _id: 'c-phone-1', info: {} },
      ],
    });
    expect(await findWixReferralContactsByPhone([])).toEqual({ contactIds: [], hasWingmanReferredLabel: false });
    expect(await findWixReferralContactsByPhone([''])).toEqual({ contactIds: [], hasWingmanReferredLabel: false });
    expect(phoneWix.callsFor('/contacts/v4/contacts/query')).toHaveLength(0);

    expect(await findWixReferralContactsByPhone(['+972501234567'])).toEqual({
      contactIds: ['c-phone-1'],
      hasWingmanReferredLabel: true,
    });
    expect(phoneWix.bodiesFor<{ query: { filter: unknown } }>('/contacts/v4/contacts/query')[0]?.query.filter).toEqual({
      'info.phones.e164Phone': { $eq: '+972501234567' },
    });

    expect(await findWixReferralContactsByPhone(['0501234567'])).toEqual({
      contactIds: ['c-phone-1'],
      hasWingmanReferredLabel: true,
    });
    expect(phoneWix.bodiesFor<{ query: { filter: unknown } }>('/contacts/v4/contacts/query')[1]?.query.filter).toEqual({
      'info.phones.phone': { $eq: '0501234567' },
    });

    // upsertWixWingmanFriendContact: 400/403 with labelKeys strips label and retries once -> created: true, labeled: false
    for (const status of [400, 403] as const) {
      resetLoyaltyTestCaches();
      let createAttempts = 0;
      const retryWix = createWixMockRouter({
        contactsQuery: [],
        routes: [{ match: '/contacts/v4/labels', method: 'POST', handle: { label: { key: 'custom.wingman-referred' } } }],
        contactCreate: () =>
          ++createAttempts === 1
            ? jsonResponse({ error: 'label forbidden' }, status)
            : { contact: { id: `c-retried-${status}` } },
      });
      const upserted = await upsertWixWingmanFriendContact({
        friendEmail: `friend-${status}@example.com`,
        friendPhone: '050-987-6543',
        friendName: 'Dana Friend',
      });
      expect(upserted).toEqual({ contactId: `c-retried-${status}`, created: true, labeled: false });
      const bodies = retryWix.bodiesFor<{ info: { labelKeys?: unknown } }>(/\/contacts\/v4\/contacts$/, 'POST');
      expect(bodies).toHaveLength(2);
      expect(bodies[0]?.info.labelKeys).toEqual({ items: ['custom.wingman-referred'] });
      expect(bodies[1]?.info.labelKeys).toBeUndefined();
    }
  });
});
