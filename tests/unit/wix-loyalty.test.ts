import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearEnv } from './_support/env';
import { MemberLedgerList, stripInternalLedgerTags } from '@/components/crew-club/MemberLedgerList';
import { resolveReferralClaim409Message } from '@/components/crew-club/WingmanFriendClaimCard';
import { WixBirthdayClaimContactError } from '@/lib/booking/client/wix-birthday-claim';
import { clearWixLoyaltyClaimCache, LOYALTY_CLAIM_REUSE_MS, requestWixLoyaltyPricingClaim } from '@/lib/booking/client/wix-loyalty-claim';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import type { Language } from '@/lib/i18n/translations';
import {
  isCrewClubOffPeakDeparture,
  WELCOME_JUMPSEAT_MIN_ORDER_ILS,
  WINGMAN_ANNUAL_CAP,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_MEMBER_COPY } from '@/lib/loyalty/member-copy';
import { CREW_CLUB_PHASE2_COPY } from '@/lib/loyalty/phase2-copy';
import { CREW_CLUB_PHASE2_COPY_HE } from '@/lib/loyalty/phase2-copy/he';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION, evaluateBirthdayCouponViolations } from '@/lib/wix/birthday-coupon-validation';
import { issuePromotionClaim, verifyPromotionClaim, verifyPromotionClaimForSettlement, type IssuePromotionClaimInput } from '@/lib/wix/birthday-pricing-claim';
import { calculateWixBookingPrice, issueWixLoyaltyPricingClaimToken, type WixBirthdayPricingProviderConfig, type WixPricingContactDetails } from '@/lib/wix/birthday-pricing-server';
import { wixDepartureFromStartDate } from '@/lib/wix/booking-grid-policy';
import { WIX_ADDON_PRODUCT_IDS, wixServiceIdFor } from '@/lib/wix/catalog';
import { disableWixGiftCardV1, issueWingmanReferrerGiftCard, listWixGiftCardsByEmail, sendWixGiftCardEmail, WixGiftCardIssueError } from '@/lib/wix/gift-cards-v1';
import {
  adjustWixLoyaltyPoints,
  formatTaggedLoyaltyDescription,
  getWixLoyaltyAccountByContactId,
  resolveLiveWixAccountRank,
  resolveMemberCrewClubSnapshot,
} from '@/lib/wix/loyalty';
import { getWixLoyaltyReferralSecret, isWixLoyaltyFlagEnabled, WIX_LOYALTY_ENABLED_ENV, WIX_LOYALTY_REFERRAL_SECRET_ENV } from '@/lib/wix/loyalty-config';
import {
  convertWixLoyaltyCreditsToCoupon,
  listMemberWixLoyaltyCoupons,
  resetLoyaltyCouponIdempotencyForTests,
  resetLoyaltyRewardCacheForTests,
  WixLoyaltyConversionError,
  WixLoyaltyDuplicateConversionError,
  WixLoyaltyInsufficientBalanceError,
  WixLoyaltyTierMismatchError,
} from '@/lib/wix/loyalty-coupon-convert';
import {
  convertWixLoyaltyCreditsToGiftCard,
  listMemberLoyaltyGiftCards,
  WixGiftCardConversionError,
  WixGiftCardDuplicateError,
} from '@/lib/wix/loyalty-gift-card-convert';
import { checkGuestLoyaltyBenefits } from '@/lib/wix/loyalty-guest-benefits';
import { runWixLoyaltyHealthCheck } from '@/lib/wix/loyalty-health';
import {
  claimWingmanFriendCoupon,
  getMemberWingmanReferralStatus,
  resetWingmanReferralReadCacheForTests,
  settleEligibleWingmanReferrals,
  WingmanReferralError,
} from '@/lib/wix/loyalty-referral';
import {
  attachWixContactLabel,
  findOrCreateWixContactLabelKey,
  findWixReferralContactsByPhone,
  upsertWixWingmanFriendContact,
} from '@/lib/wix/loyalty-referral-contacts';
import { sendWingmanGiftCardEmail } from '@/lib/wix/loyalty-referral-email';
import { deriveWingmanCouponCode, issueWingmanReferralCode, verifyWingmanReferralCode, WINGMAN_REFERRAL_CODE_PREFIX } from '@/lib/wix/loyalty-referral-token';
import {
  extractReferrerContactId,
  fetchWixReferralContact,
  phoneDigitVariants,
  queryUsedWingmanCouponIds,
  searchPaidWixOrders,
  searchUsedWingmanPaidOrders,
} from '@/lib/wix/loyalty-referral-wix';
import { sha256Hex } from '@/lib/security/web-crypto';
import { reverseOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { fetchManagedWixApi, resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';
import { paginateWixCursor } from '@/lib/wix/pagination';
import { getOrCreateWixReferringCustomer, lookupWixReferringCustomerByCode, WixReferralProgramError } from '@/lib/wix/wix-referral-program';
import { stringLeaves as collectStrings } from './_support/i18n-helpers';
import {
  BIRTHDAY_TEST_CONFIG,
  capGiftCards,
  capLedgerRows,
  expectedGcTag,
  healthRouter,
  LOYALTY_CLAIM_FIELD_ID as CLAIM_FIELD_ID,
  LOYALTY_MOCK_REWARDS as MOCK_WIX_REWARDS,
  mkLoyaltyClaim,
  mountCouponConvert,
  mountGiftCardConvert as mountGiftCard,
  mountWingmanSettlement,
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
  MANAGED_WIX_TEST_ENV,
  resetLoyaltyTestCaches,
  signHmacBase64Url,
  signHmacHex,
  signRawClaimPayload,
  stubManagedWixEnv,
  stubNoopFetch,
  type WixMockRouterConfig,
} from './_support/wix-mock-harness';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/booking-grid-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/booking-grid-policy')>()),
  offeredWixDepartureFor: policy.offeredWixDepartureFor,
}));

const SECRET = 'crew-club-loyalty-secret-that-is-longer-than-thirty-two-bytes';
const REFERRAL_SECRET = 'wingman-referral-hmac-secret-at-least-thirty-two-bytes-long';
const OTHER_SECRET = 'different-wingman-referral-secret-at-least-thirty-two-bytes';
const CONFIG: WixBirthdayPricingProviderConfig = { ...BIRTHDAY_TEST_CONFIG, claimSecret: SECRET };
const REF_CONFIG: WixBirthdayPricingProviderConfig = { ...BIRTHDAY_TEST_CONFIG, claimSecret: REFERRAL_SECRET };
const NOW = new Date('2026-11-01T12:00:00.000Z');
const P2_NOW = new Date('2026-11-15T12:00:00.000Z');
const GC_NOW_MS = P2_NOW.getTime();
const DAY_MS = 86_400_000;
const PILOT_CONTACT = { email: 'captain@example.com', phone: '+972501234567' } satisfies WixPricingContactDetails;
const DISCOVERY_30_SERVICE_ID = wixServiceIdFor('pkg-discovery-30')!;
const PROMO_45_SERVICE_ID = wixServiceIdFor('pkg-promo-45')!;
const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;
const ULTIMATE_90_SERVICE_ID = wixServiceIdFor('pkg-ultimate-90')!;
const GRAND_120_SERVICE_ID = wixServiceIdFor('pkg-grand-120')!;
const PRO_60_SERVICE_ID = wixServiceIdFor('pkg-pro-60')!;
const FOF_90_SERVICE_ID = wixServiceIdFor('pkg-fear-of-flying-90')!;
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

describe('Crew Club rules, account reads, adjustments & rank resolution', () => {
  it('evaluates off-peak window, WIX_LOYALTY_ENABLED, account normalization, cursor pagination, 401 retry, and upstream error mapping', async () => {
    for (const [d, t] of [['2026-11-01', '10:00'], ['2026-11-01', '17:59'], ['2026-11-02', '14:30'], ['2026-11-03', '11:15']]) expect(isCrewClubOffPeakDeparture(d, t)).toBe(true);
    for (const [d, t] of [['2026-11-04', '12:00'], ['2026-11-05', '12:00'], ['2026-11-06', '12:00'], ['2026-11-07', '12:00'], ['2026-11-01', '09:30'], ['2026-11-01', '09:59'], ['2026-11-01', '18:00'], ['not-a-date', '11:00'], ['2026-11-01', '9:00'], ['2026-13-01', '11:00'], ['2026-00-01', '11:00'], ['2026-11-01', '24:00'], ['2026-11-01', '11:60'], ['2026-02-30', '11:00'], ['2026-11-31', '11:00']]) expect(isCrewClubOffPeakDeparture(d, t)).toBe(false);
    for (const [val, expected] of [['', false], ['false', false], ['true', true], ['  TRUE  ', true]] as const) { vi.stubEnv(WIX_LOYALTY_ENABLED_ENV, val); expect(isWixLoyaltyFlagEnabled()).toBe(expected); }

    expect([resolveLiveWixAccountRank({ totalEarnedIls: 3600 }), resolveLiveWixAccountRank({ totalEarnedIls: 1600 }), resolveLiveWixAccountRank({ totalEarnedIls: 500 })]).toEqual(['captain', 'first_officer', 'cadet']);
    const noopFetch = stubNoopFetch();
    expect(await getWixLoyaltyAccountByContactId('   ')).toBeNull();
    expect(noopFetch).not.toHaveBeenCalled();

    stubManagedWixEnv();
    createWixMockRouter({
      loyaltyAccount: jsonResponse({ accounts: [{ id: 'acc-1', revision: 7, updatedDate: '2026-10-20T10:00:00Z', points: { balance: '240.4', totalEarned: 'bad-num' } }] }),
      loyaltyTransactions: { transactions: [{ id: 'tx-1', type: 'earn', amount: 120, description: '  Captain 60  ', createdDate: '2026-10-20T10:00:00Z' }, { _id: 'tx-2', type: 'REDEEM', amount: '-50', _createdDate: '2026-10-21T10:00:00Z' }, { type: 'OTHER', amount: undefined }] },
    });
    expect(await getWixLoyaltyAccountByContactId('contact-1')).toEqual({
      accountId: 'acc-1', contactId: 'contact-1', balanceIls: 240, totalEarnedIls: 0, revision: '7', tierId: null, lastActivityAt: '2026-10-20T10:00:00Z',
      transactions: [{ id: 'tx-1', type: 'EARN', amountIls: 120, description: 'Captain 60', createdAt: '2026-10-20T10:00:00Z' }, { id: 'tx-2', type: 'REDEEM', amountIls: -50, description: '', createdAt: '2026-10-21T10:00:00Z' }, { id: '', type: 'ADJUST', amountIls: 0, description: '', createdAt: '' }],
    });

    const wV1 = createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-v1', contactId: 'contact-v1', revision: '12', lastActivityDate: '2026-10-25T14:30:00Z', balance: 180, earned: 420 }), loyaltyTransactions: [{ id: 'ltx-1', transactionType: 'EARN', amount: 90, description: 'Crew Club flight earn (pkg-ultimate-90)', createdDate: '2026-10-25T14:30:00Z' }, { id: 'ltx-2', transactionType: 'REDEEM', amount: -60, description: 'Checkout hold', createdDate: '2026-10-20T09:00:00Z' }] });
    expect(await getWixLoyaltyAccountByContactId('contact-v1')).toMatchObject({ accountId: 'acc-v1', balanceIls: 180, totalEarnedIls: 420, revision: '12', lastActivityAt: '2026-10-25T14:30:00Z' });
    expect(wV1.bodiesFor('/loyalty-transactions/v1/loyalty-transactions/query')[0]).toEqual({ query: { filter: { accountId: { $eq: 'acc-v1' } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 100 } } });

    const wCur = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-cur', contactId: 'c-cur', revision: 2, tier: { id: 'tier-cap-uuid' }, balance: 1000, earned: 3600 }),
      loyaltyTransactions: (c) => !(c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor
        ? { loyaltyTransactions: Array.from({ length: 100 }, (_, i) => ({ id: `tx-${i}`, transactionType: 'EARN', amount: 10, description: `Item ${i}`, createdDate: '2026-11-01T10:00:00Z' })), pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } } }
        : { loyaltyTransactions: [{ id: 'tx-100', transactionType: 'EARN', amount: 50, description: 'Page 2 tx', createdDate: '2026-10-01T10:00:00Z' }], pagingMetadata: { hasNext: false } },
    });
    const curAcc = await getWixLoyaltyAccountByContactId('c-cur', { strict: true, maxPages: 4 });
    expect(curAcc?.tierId).toBe('tier-cap-uuid');
    expect(curAcc?.transactions).toHaveLength(101);
    expect(wCur.bodiesFor<{ query: { cursorPaging?: Record<string, unknown> } }>('/loyalty-transactions/v1/loyalty-transactions/query').map((b) => b.query.cursorPaging)).toEqual([{ limit: 100 }, { limit: 100, cursor: 'cursor-page-2' }]);

    // Strict ledger pagination throws 502 on missing cursor or maxPages truncation; non-strict returns partial
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-trunc', contactId: 'c-trunc' }),
      loyaltyTransactions: () => ({
        loyaltyTransactions: Array.from({ length: 100 }, (_, i) => ({ id: `tx-t-${i}`, transactionType: 'EARN', amount: 10, description: `T ${i}`, createdDate: '2026-11-01T10:00:00Z' })),
        pagingMetadata: { hasNext: true },
      }),
    });
    await expect(getWixLoyaltyAccountByContactId('c-trunc', { strict: true, maxPages: 2 })).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 502 });
    expect((await getWixLoyaltyAccountByContactId('c-trunc', { strict: false, maxPages: 2 }))?.transactions).toHaveLength(100);

    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-cap', contactId: 'c-cap' }),
      loyaltyTransactions: () => ({
        loyaltyTransactions: Array.from({ length: 100 }, (_, i) => ({ id: `tx-c-${i}`, transactionType: 'EARN', amount: 10, description: `C ${i}`, createdDate: '2026-11-01T10:00:00Z' })),
        pagingMetadata: { hasNext: true, cursors: { next: 'more-pages' } },
      }),
    });
    await expect(getWixLoyaltyAccountByContactId('c-cap', { strict: true, maxPages: 1 })).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 502 });
    expect((await getWixLoyaltyAccountByContactId('c-cap', { strict: false, maxPages: 1 }))?.transactions).toHaveLength(100);

    createWixMockRouter({ loyaltyAccount: null });
    expect(await getWixLoyaltyAccountByContactId('missing-contact')).toBeNull();
    createWixMockRouter({ loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-2', contactId: 'contact-2', points: { balance: -15, earned: 90 } }] }, loyaltyTransactions: jsonResponse({ message: 'err' }, 500) });
    expect(await getWixLoyaltyAccountByContactId('contact-2')).toEqual({ accountId: 'acc-2', contactId: 'contact-2', balanceIls: 0, totalEarnedIls: 90, tierId: null, lastActivityAt: null, transactions: [] });
    await expect(getWixLoyaltyAccountByContactId('contact-2', { strict: true })).rejects.toMatchObject({ status: 500 });
    createWixMockRouter({ loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-3', points: { balance: 100 } }] }, loyaltyTransactions: () => { throw new Error('blip'); } });
    expect((await getWixLoyaltyAccountByContactId('contact-3'))?.transactions).toEqual([]);

    resetManagedWixAppAuthForTests();
    let tokCalls = 0; let qCalls = 0;
    createWixMockRouter({ oauthToken: () => ({ access_token: `tok-${++tokCalls}`, expires_in: 3600 }), loyaltyAccount: (c) => (++qCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : (expect(c.headers.authorization).toBe('tok-2'), { loyaltyAccounts: [] })) });
    expect(await getWixLoyaltyAccountByContactId('contact-retry')).toBeNull();
    expect({ tokCalls, qCalls }).toEqual({ tokCalls: 2, qCalls: 2 });

    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 503 });
    stubManagedWixEnv();
    for (const [cfg, status] of [
      [{ loyaltyAccount: jsonResponse({ error: 'unauthorized' }, 401) }, 401], [{ oauthToken: jsonResponse({ error: 'oauth' }, 500) }, 500],
      [{ oauthToken: () => { throw new Error('ECONNREFUSED'); } }, 503], [{ loyaltyAccount: jsonResponse({ error: 'boom' }, 500) }, 500],
      [{ loyaltyAccount: { loyaltyAccounts: [{ id: '' }] } }, 502], [{ loyaltyAccount: () => { throw new DOMException('timed out', 'TimeoutError'); } }, 504],
      [{ loyaltyAccount: () => { throw new Error('socket hang up'); } }, 502],
    ] as ReadonlyArray<readonly [WixMockRouterConfig, number]>) {
      resetManagedWixAppAuthForTests();
      createWixMockRouter(cfg);
      await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status });
    }
  });

  it('adjusts/earns points with 401 retry/OCC/truncation and resolves Cadet..Fleet Captain ranks & 90-day currency window', async () => {
    stubManagedWixEnv();
    for (const bad of [{ accountId: '', amount: -50, description: 'd' }, { accountId: 'acc-1', amount: 0, description: 'd' }, { accountId: 'acc-1', amount: 12.5, description: 'd' }, { accountId: 'acc-1', amount: 50, description: 'd', mode: 'earn' as const, idempotencyKey: '   ' }, { accountId: 'acc-rev0', amount: 50, description: 'Earn', mode: 'earn' as const } as unknown as Parameters<typeof adjustWixLoyaltyPoints>[0]]) {
      await expect(adjustWixLoyaltyPoints(bad)).rejects.toMatchObject({ status: 400 });
    }

    let adjustCall = 0;
    const wix = createWixMockRouter({
      loyaltyAccountById: { account: { id: 'acc-1', revision: 4 } },
      adjustPoints: (c) => {
        adjustCall += 1;
        if (adjustCall === 1) return jsonResponse({ error: 'expired' }, 401);
        if (adjustCall === 2) { expect(c.body).toEqual({ amount: -100, description: 'hold', revision: 3 }); return { account: { id: 'acc-1', revision: 4, points: { balance: 200 } }, transaction: { id: 'tx-deduct' } }; }
        expect(c.body).toEqual({ amount: 100, description: 'rollback', revision: 4 });
        return { account: { id: 'acc-1', revision: 5, points: { balance: 300 } }, transaction: { _id: 'tx-rb' } };
      },
    });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -100, description: 'hold', revision: '3' })).toEqual({ newBalanceIls: 200, transactionId: 'tx-deduct', revision: '4' });
    expect(wix.callsFor('/loyalty-accounts/v1/accounts/acc-1', 'GET')).toHaveLength(0);
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: 100, description: 'rollback' })).toEqual({ newBalanceIls: 300, transactionId: 'tx-rb', revision: '5' });
    expect(wix.callsFor('/loyalty-accounts/v1/accounts/acc-1', 'GET')).toHaveLength(1);

    for (const [resp, status] of [[jsonResponse({ error: 'fail' }, 500), 500], [new Response('not-json', { status: 200 }), 502], [jsonResponse({ account: { id: 'acc-1', points: {} } }), 502]] as const) {
      createWixMockRouter({ adjustPoints: resp });
      await expect(adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -50, description: 'd', revision: '5' })).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status });
    }

    const longDesc = `Crew Club flight earn ${'x'.repeat(120)}`;
    const wEarn = createWixMockRouter({ earnPoints: { account: { id: 'acc-earn', revision: 2, points: { balance: 120 } }, transactionId: 'tx-e1' }, loyaltyAccountById: jsonResponse({}, 404), adjustPoints: { account: { id: 'acc-earn', points: { balance: 70 } } } });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-earn', amount: 120, description: longDesc, idempotencyKey: 'earn:ord-900', mode: 'earn' })).toEqual({ newBalanceIls: 120, transactionId: 'tx-e1', revision: '2' });
    expect(wEarn.bodiesFor('/earn-points')[0]).toEqual({ amount: 120, description: longDesc.slice(0, 100), appId: MANAGED_WIX_TEST_ENV.WIX_CLIENT_ID, idempotencyKey: 'earn:ord-900' });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-earn', amount: -50, description: longDesc })).toEqual({ newBalanceIls: 70 });
    expect(wEarn.bodiesFor('/adjust-points')[0]).toEqual({ amount: -50, description: longDesc.slice(0, 100) });

    const wRev0 = createWixMockRouter({ loyaltyAccountById: { account: { id: 'acc-rev0', revision: 99 } }, adjustPoints: { account: { id: 'acc-rev0', revision: 1, points: { balance: 100 } } } });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-rev0', amount: -50, description: 'Rev zero', revision: '0' })).toEqual({ newBalanceIls: 100, revision: '1' });
    expect(wRev0.callsFor('/loyalty-accounts/v1/accounts/acc-rev0', 'GET')).toHaveLength(0);

    const tagged = formatTaggedLoyaltyDescription('Crew Club flight earn (pkg-captain-60, pkg-ultimate-90, pkg-grand-120, pkg-assessment-prep-120)', '[order:11111111-2222-3333-4444-555555555555]');
    expect(tagged.length).toBeLessThanOrEqual(100);
    expect(tagged.endsWith('[order:11111111-2222-3333-4444-555555555555]')).toBe(true);

    const noopFetch = stubNoopFetch();
    await expect(adjustWixLoyaltyPoints({ accountId: 'acc-occ', amount: -250, description: 'Hold', requireRevision: true })).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });
    expect(noopFetch).not.toHaveBeenCalled();

    const noContact = await resolveMemberCrewClubSnapshot({ id: 'm-1' }, NOW);
    expect(noContact).toMatchObject({ accountId: null, balanceIls: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null, rank: { id: 'cadet' }, nextRank: { id: 'first_officer' } });
    createWixMockRouter({ loyaltyAccount: null });
    expect(await resolveMemberCrewClubSnapshot({ id: 'm-2', contactId: 'c-missing' }, NOW)).toEqual(noContact);

    const runRank = async (earnDates: string[], extraTx: Array<Record<string, unknown>> = []) => {
      resetManagedWixAppAuthForTests();
      createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rank', contactId: 'c-rank', balance: 320, earned: 900 }), loyaltyTransactions: [...earnDates.map((createdDate, i) => ({ id: `e-${i}`, transactionType: 'EARN', amount: 60, description: `Crew Club flight earn [order:ord-${i}]`, createdDate })), ...extraTx], extendedBookings: [], pricingPlanOrders: [] });
      return resolveMemberCrewClubSnapshot({ id: 'm-r', contactId: 'c-rank' }, NOW);
    };
    expect(await runRank(['2026-10-15T10:00:00Z', '2026-05-01T10:00:00Z', '2024-01-01T10:00:00Z', '2026-12-01T10:00:00Z', 'not-a-date'], [{ id: 'r-1', transactionType: 'REDEEM', amount: -50, createdDate: '2026-10-20T10:00:00Z' }, { id: 'z-1', transactionType: 'EARN', amount: 0, createdDate: '2026-10-22T10:00:00Z' }])).toMatchObject({ qualifyingFlights24m: 2, withinCurrencyWindow: true, currencyWindowEndsAt: '2027-01-13', rank: { id: 'first_officer' }, nextRank: { id: 'captain' } });
    expect(await runRank(['2026-07-01T10:00:00Z', '2026-04-01T10:00:00Z', '2026-02-01T10:00:00Z', '2025-11-01T10:00:00Z'])).toMatchObject({ qualifyingFlights24m: 4, withinCurrencyWindow: false, currencyWindowEndsAt: null, rank: { id: 'captain' }, nextRank: { id: 'fleet_captain' } });
    expect(await runRank(['2026-10-30T10:00:00Z', '2026-09-01T10:00:00Z', '2026-08-01T10:00:00Z', '2026-07-01T10:00:00Z', '2026-06-01T10:00:00Z', '2026-05-01T10:00:00Z', '2026-04-01T10:00:00Z'])).toMatchObject({ qualifyingFlights24m: 7, withinCurrencyWindow: true, rank: { id: 'fleet_captain' }, nextRank: null });
    expect(await runRank([], ['Sign up for SimDream Crew Club', 'Follow on Instagram', 'Follow on Facebook', 'Happy Birthday bonus', 'Manual bonus'].map((description, i) => ({ id: `eng-${i}`, transactionType: 'EARN', amount: 50, description, createdDate: `2026-10-2${i + 5}T10:00:00Z` })))).toMatchObject({ qualifyingFlights24m: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null, rank: { id: 'cadet' } });
  });
});

describe('lib/wix/loyalty-coupon-convert & loyalty-gift-card-convert', () => {
  it('redeems flight/plan/per-rank vouchers, caches rewards, enforces guards, lists coupons, and deduplicates concurrent keys', async () => {
    for (const scope of [undefined, 'flight'] as const) {
      const wix = mountCouponConvert({}, { id: 'acc-conv', contactId: 'c-conv' });
      expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, ...(scope ? { scope } : {}), memberAccessToken: scope ? 'Bearer mem-access-1' : 'mem-access-1' })).toEqual({ id: 'lcpn-200', code: 'WIX-FLT200A', amountIls: 200, pointsSpent: 1800, scope: 'flight', minOrderIls: 450, remainingBalanceIls: 700 });
      expect(wix.callsFor('/redeem-my-coupon')[0]).toMatchObject({ headers: { authorization: 'Bearer mem-access-1' }, body: { rewardId: 'rwd-flight-200' } });
      await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, memberAccessToken: 'mem-access-1' });
      expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(1);
      resetLoyaltyRewardCacheForTests();
      await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, memberAccessToken: 'mem-access-1' });
      expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(2);
    }

    const wPlan = mountCouponConvert({ loyaltyRedeemCoupon: jsonResponse({ error: 'forbidden' }, 403), loyaltyCouponsCreate: { coupon: { _id: 'lcpn-plan-800', status: 'ACTIVE', couponReference: { code: 'WIX-PLN800B' } } } }, { id: 'acc-plan', contactId: 'c-plan', revision: '7', balance: 6000 });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-plan', contactId: 'c-plan', scope: 'plan', amountIls: 800, idempotencyKey: 'req-plan-800', memberAccessToken: 'mem-403-tok' })).toEqual({ id: 'lcpn-plan-800', code: 'WIX-PLN800B', amountIls: 800, pointsSpent: 5200, scope: 'plan', minOrderIls: 2500, remainingBalanceIls: 800 });
    expect(wPlan.bodiesFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toEqual([{ rewardId: 'rwd-plan-800', loyaltyAccountId: 'acc-plan' }]);

    vi.stubEnv('WIX_LOYALTY_PLAN_REWARD_ID', 'rwd-env-plan-800');
    const wEnv = mountCouponConvert({ loyaltyCouponsCreate: { coupon: { couponReference: { code: 'WIX-ENV800' } } } }, { id: 'acc-plan', contactId: 'c-plan', balance: 5500 });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-plan', contactId: 'c-plan', scope: 'plan', amountIls: 800 })).toMatchObject({ code: 'WIX-ENV800', pointsSpent: 5200, remainingBalanceIls: 300 });
    expect(wEnv.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(0);
    vi.stubEnv('WIX_LOYALTY_PLAN_REWARD_ID', '');

    let activeTierName = 'Cadet';
    mountCouponConvert({ loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-tiers', contactId: 'c-tiers', revision: '3', tier: { name: activeTierName }, balance: 6000 })] }), loyaltyCouponsCreate: { coupon: { id: 'lcpn-tier', status: 'ACTIVE', couponReference: { code: 'WIX-TIER1' } } } });
    for (const [scope, tierName, amountIls, expectedPoints] of [['flight', 'Cadet', 50, 600], ['flight', 'First Officer', 100, 1000], ['flight', 'Captain', 150, 1400], ['flight', 'Fleet Captain', 200, 1800], ['plan', 'Cadet', 200, 1500], ['plan', 'First Officer', 400, 2700], ['plan', 'Captain', 650, 4200], ['plan', 'Fleet Captain', 800, 5200]] as const) {
      activeTierName = tierName;
      expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-t', contactId: 'c-tiers', scope, amountIls })).toMatchObject({ amountIls, pointsSpent: expectedPoints, remainingBalanceIls: 6000 - expectedPoints });
    }

    let currentAccount = makeLoyaltyAccount({ id: 'acc-cadet', contactId: 'c-cadet', revision: 1, tier: { id: 'tier-cadet', name: 'Cadet' }, balance: 2000 });
    const wRwd = mountCouponConvert({
      loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }),
      loyaltyRewards: { rewards: [{ id: 'rwd-flight-cadet', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: 450, fixedAmount: { amount: 50 }, pointsCost: 600 } }, { id: 'rwd-flight-fc', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: '450', fixedAmount: { configsByTier: [{ tierId: 'tier-fc', amount: 200, costInPoints: 1800 }] } } }, { id: 'rwd-plan-minsub', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: { amount: '2500' }, fixedAmount: { amount: 800 }, pointsCost: 5200 } }] },
      loyaltyCouponsCreate: (c) => ({ coupon: { id: `cpn-${(c.body as { rewardId: string }).rewardId}`, status: 'ACTIVE', couponReference: { code: `CREW-${wRwd.callsFor('/loyalty-coupons/v1/coupons', 'POST').length}` } } }),
    });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c-cadet', scope: 'flight', amountIls: 50 });
    currentAccount = makeLoyaltyAccount({ id: 'acc-fc', contactId: 'c-fc', revision: 2, tier: { id: 'tier-fc', name: 'Fleet Captain' }, balance: 6000 });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200 });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'plan', amountIls: 800 });
    expect(wRwd.bodiesFor<{ rewardId: string }>(/\/loyalty-coupons\/v1\/coupons$/, 'POST').map((b) => b.rewardId)).toEqual(['rwd-flight-cadet', 'rwd-flight-fc', 'rwd-plan-minsub']);

    createWixMockRouter({ loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }), loyaltyTransactions: [], loyaltyCouponsQuery: [], loyaltyCouponsCreate: () => new Response('<<<bad', { status: 200 }) });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'lock-200' })).rejects.toBeInstanceOf(WixLoyaltyConversionError);
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'lock-200' })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);

    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }), loyaltyTransactions: [],
      loyaltyCouponsQuery: (c) => !(c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor
        ? { loyaltyCoupons: [{ id: 'c-pend', status: 'PENDING', rewardId: 'rwd-flight-fc', createdDate: new Date(Date.now() - 5_000).toISOString(), couponReference: { code: 'CREW-FLT1', specification: { minimumSubtotal: 450, moneyOffAmount: 200 } } }], pagingMetadata: { hasNext: true, cursors: { next: 'p2' } } }
        : { loyaltyCoupons: [{ id: 'c-plan-name', status: 'ACTIVE', rewardName: 'Track ₪400', createdDate: '2026-10-01T10:00:00Z', couponReference: { code: 'CREW-PLAN-99' } }], pagingMetadata: { hasNext: false } },
    });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'pend-dup' })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect((await listMemberWixLoyaltyCoupons({ accountId: 'acc-fc', memberId: 'm2' })).map((c) => ({ id: c.id, scope: c.scope }))).toEqual([{ id: 'c-pend', scope: 'flight' }, { id: 'c-plan-name', scope: 'plan' }]);

    // Validation, low balance, 401 retry, omitted-rewardId guard, pagination, tier mismatch, skew & concurrent dedup
    for (const invalid of [{ amountIls: 25 }, { amountIls: 75 }, { amountIls: 300 }, { scope: 'flight' as const, amountIls: 75 }, { scope: 'flight' as const, amountIls: 800 }, { scope: 'plan' as const, amountIls: 100 }, { scope: 'plan' as const, amountIls: 999 }, { scope: 'invalid' as 'flight', amountIls: 200 }]) {
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', ...invalid })).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 400 });
    }
    for (const [acc, scope, amt] of [[null, 'flight', 200], [makeLoyaltyAccount({ id: 'a', tier: { name: 'Fleet Captain' }, balance: 1799 }), 'flight', 200], [makeLoyaltyAccount({ id: 'a', tier: { name: 'Fleet Captain' }, balance: 5199 }), 'plan', 800]] as const) {
      mountCouponConvert({ loyaltyAccount: acc });
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', scope, amountIls: amt })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
    }

    let rCalls = 0; let cCalls = 0; let tCalls = 0;
    mountCouponConvert({ oauthToken: () => ({ access_token: `app-401-${++tCalls}`, expires_in: 3600 }), loyaltyRewards: () => (++rCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : MOCK_WIX_REWARDS), loyaltyCouponsCreate: () => (++cCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : { coupon: { id: 'c-ok', couponReference: { code: 'WIX-RETRY1' } } }) }, { balance: 2000 });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c-401', amountIls: 200 })).toMatchObject({ code: 'WIX-RETRY1', pointsSpent: 1800, remainingBalanceIls: 200 });
    expect({ rCalls, cCalls, tCalls }).toEqual({ rCalls: 2, cCalls: 2, tCalls: 3 });

    mountCouponConvert({ loyaltyCouponsCreate: jsonResponse({ message: 'Not enough points balance' }, 409) });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', amountIls: 200 })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
    mountCouponConvert({ loyaltyRewards: { rewards: [] } });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', amountIls: 200 })).rejects.toMatchObject({ status: 503 });

    let recentCoupons: Array<Record<string, unknown>> = [{ id: 'lc-no-rwd', status: 'ACTIVE', createdDate: new Date(Date.now() - 10_000).toISOString(), couponReference: { code: 'CREW-NORWD-1', specification: { scope: { namespace: 'bookings' }, moneyOffAmount: 200 } } }];
    mountCouponConvert({ loyaltyCouponsQuery: () => ({ loyaltyCoupons: recentCoupons }), loyaltyCouponsCreate: { coupon: { id: 'lc-ok-new', status: 'ACTIVE', couponReference: { code: 'WIX-ALLOWED-1' } } } }, { balance: 4000 });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', scope: 'flight', amountIls: 200 })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    recentCoupons = [{ id: 'lc-other-scope', status: 'ACTIVE', createdDate: new Date(Date.now() - 10_000).toISOString(), couponReference: { code: 'CREW-PLAN-1', specification: { scope: { namespace: 'pricingPlans' }, moneyOffAmount: 200 } } }, { id: 'lc-future-35s', status: 'ACTIVE', createdDate: new Date(Date.now() + 35_000).toISOString(), couponReference: { code: 'CREW-FUT-1', specification: { scope: { namespace: 'bookings' }, moneyOffAmount: 200 } } }];
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', scope: 'flight', amountIls: 200 })).toMatchObject({ code: 'WIX-ALLOWED-1', amountIls: 200 });

    expect(await listMemberWixLoyaltyCoupons({})).toEqual([]);
    const wList = mountCouponConvert({ loyaltyMyCoupons: { loyaltyCoupons: [{ id: 'lc-old', status: 'APPLIED', rewardName: 'Flight ₪200', createdDate: '2026-10-01T10:00:00Z', couponReference: { code: 'CODE-OLD', specification: { moneyOffAmount: 200, scope: { namespace: 'bookings' } } } }, { id: 'lc-new', status: 'ACTIVE', rewardName: 'Track ₪800', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-NEW', specification: { scope: { namespace: 'pricingPlans' } } } }, { id: 'lc-del', status: 'FAILED', rewardName: 'Deleted voucher', createdDate: '2026-09-01T10:00:00Z', couponReference: { code: 'CODE-DEL', deleted: true } }, { id: 'lc-refund', refundable: true, status: 'ACTIVE', couponReference: { code: 'SKIP' } }, { id: 'lc-failed', status: 'FAILED', couponReference: { code: 'SKIP' } }, { id: 'lc-nocode', status: 'ACTIVE', couponReference: {} }] } });
    expect(await listMemberWixLoyaltyCoupons({ accountId: 'acc-list', memberAccessToken: 'mem-tok' })).toEqual([
      { id: 'lc-new', code: 'CODE-NEW', name: 'Track ₪800', amountIls: 800, scope: 'plan', status: 'ACTIVE', createdAt: '2026-11-01T10:00:00Z' },
      { id: 'lc-old', code: 'CODE-OLD', name: 'Flight ₪200', amountIls: 200, scope: 'flight', status: 'APPLIED', createdAt: '2026-10-01T10:00:00Z' },
    ]);
    expect(wList.callsFor('/my-coupons')[0]?.headers.authorization).toBe('Bearer mem-tok');

    createWixMockRouter({ loyaltyMyCoupons: jsonResponse({}, 401), loyaltyCouponsQuery: { coupons: [{ _id: 'lc-q1', status: 'UNKNOWN', couponReference: { code: 'CODE-Q1', name: '₪200 Flight' } }] } });
    expect(await listMemberWixLoyaltyCoupons({ accountId: 'acc-q1', memberId: 'm1', memberAccessToken: 'expired' })).toEqual([{ id: 'lc-q1', code: 'CODE-Q1', name: '₪200 Flight', amountIls: 200, scope: 'flight', status: 'PENDING', createdAt: '' }]);

    let myCouponsCalls = 0;
    const wPage2Fail = createWixMockRouter({
      loyaltyMyCoupons: () => (++myCouponsCalls === 1 ? { loyaltyCoupons: [{ id: 'lc-p1', status: 'ACTIVE', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-P1', name: '₪200 Flight' } }], pagingMetadata: { hasNext: true, cursors: { next: 'cur-p2' } } } : jsonResponse({ error: 'transient page 2 failure' }, 502)),
      loyaltyCouponsQuery: { loyaltyCoupons: [{ id: 'lc-full-2', status: 'ACTIVE', createdDate: '2026-11-02T10:00:00Z', couponReference: { code: 'CODE-FULL-2', name: '₪200 Flight' } }, { id: 'lc-full-1', status: 'ACTIVE', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-FULL-1', name: '₪200 Flight' } }] },
    });
    expect((await listMemberWixLoyaltyCoupons({ accountId: 'acc-p2', memberId: 'm1', memberAccessToken: 'mem-tok' })).map((c) => c.id)).toEqual(['lc-full-2', 'lc-full-1']);
    expect(wPage2Fail.callsFor('/loyalty-coupons/v1/coupons/query')).toHaveLength(1);
    expect(await paginateWixCursor<string>({ maxPages: 3, fetchPage: async () => ({ items: ['a', 'b'], hasNext: true, nextCursor: '   ' }) })).toEqual({ items: ['a', 'b'], truncated: true });
    createWixMockRouter({ loyaltyCouponsQuery: jsonResponse({ error: 'boom' }, 500) });
    await expect(listMemberWixLoyaltyCoupons({ accountId: 'acc-q1', memberId: 'm1' })).rejects.toMatchObject({ status: 500 });

    let balance = 4000;
    let activeCoupons: Array<Record<string, unknown>> = [{ id: 'lc-old', status: 'ACTIVE', rewardId: 'rwd-flight-200', createdDate: new Date(Date.now() - 120_000).toISOString(), couponReference: { code: 'WIX-OLD' } }];
    mountCouponConvert({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-fo', contactId: 'c-fo', revision: 2, tier: { id: 'tier-fo', points: 1800 }, balance, earned: 1800 })] }),
      extendedBookings: [], pricingPlanOrders: [], loyaltyCouponsQuery: () => ({ loyaltyCoupons: activeCoupons }),
      loyaltyCouponsCreate: (c) => { const isPlan = (c.body as { rewardId: string }).rewardId === 'rwd-plan-800'; balance -= isPlan ? 2700 : 1000; return { coupon: { id: isPlan ? 'lc-p' : 'lc-f', status: 'ACTIVE', couponReference: { code: isPlan ? 'WIX-FO-PLN' : 'WIX-FO-FLT', specification: { moneyOffAmount: isPlan ? 400 : 100 } } } }; },
    });
    expect(resolveLiveWixAccountRank({ tierPoints: 1800 })).toBe('first_officer');
    expect((await resolveMemberCrewClubSnapshot({ id: 'm-fo', contactId: 'c-fo' }, NOW)).couponRank).toBe('first_officer');
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm-fo', contactId: 'c-fo', scope: 'flight', amountIls: 200, idempotencyKey: 'k-mismatch' })).rejects.toBeInstanceOf(WixLoyaltyTierMismatchError);
    expect(new WixLoyaltyTierMismatchError()).toBeInstanceOf(WixLoyaltyConversionError);
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'm-fo', contactId: 'c-fo', scope: 'flight', amountIls: 100, idempotencyKey: 'k-fo-1111' })).toMatchObject({ code: 'WIX-FO-FLT', amountIls: 100, pointsSpent: 1000 });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm-fo', contactId: 'c-fo', scope: 'flight', amountIls: 100, idempotencyKey: 'k-fo-1111' })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'm-fo', contactId: 'c-fo', scope: 'plan', amountIls: 400, idempotencyKey: 'k-fo-2222' })).toMatchObject({ code: 'WIX-FO-PLN', amountIls: 400, pointsSpent: 2700 });

    balance = 2000;
    resetLoyaltyCouponIdempotencyForTests();
    activeCoupons = [{ id: 'lc-skew', status: 'ACTIVE', rewardId: 'rwd-flight-200', createdDate: new Date(Date.now() + 15_000).toISOString(), couponReference: { code: 'WIX-SKEW' } }];
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm-fo', contactId: 'c-fo', scope: 'flight', amountIls: 100, idempotencyKey: 'k-skew' })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm-fo', contactId: 'c-fo', scope: 'flight', amountIls: 100 })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);

    let releaseCreate!: () => void; let createCalls = 0;
    mountCouponConvert({ loyaltyCouponsCreate: () => { createCalls += 1; return new Promise<Response>((resolve) => { releaseCreate = () => resolve(jsonResponse({ coupon: { id: 'lc-conc', status: 'ACTIVE', couponReference: { code: 'WIX-CONC-1' } } })); }); } }, { id: 'acc-conc', contactId: 'c-conc', revision: '2', balance: 4000 });
    const settled = Promise.allSettled([convertWixLoyaltyCreditsToCoupon({ memberId: 'm-conc', contactId: 'c-conc', scope: 'flight', amountIls: 200, idempotencyKey: 'same-concurrent-key' }), convertWixLoyaltyCreditsToCoupon({ memberId: 'm-conc', contactId: 'c-conc', scope: 'flight', amountIls: 200, idempotencyKey: 'same-concurrent-key' })]);
    await vi.waitFor(() => expect(createCalls).toBe(1));
    releaseCreate();
    const [r1, r2] = await settled;
    expect(createCalls).toBe(1);
    expect([r1, r2].filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect([r1, r2].filter((r) => r.status === 'rejected' && r.reason instanceof WixLoyaltyDuplicateConversionError)).toHaveLength(1);
  });

  it.each([
    ['http-500', 500], ['malformed-json', 502], ['missing-code', 502], ['member-throw', 502],
    ['dup-check-503', 503], ['timeout', 504], ['bad-rewards-json', 502], ['oauth-500', 500], ['missing-creds', 503],
  ] as const)('maps coupon conversion upstream failure (%s -> %i)', async (mode, expectedStatus) => {
    let oa = 0;
    mountCouponConvert({
      oauthToken: () => (++oa > 1 && mode === 'oauth-500' ? jsonResponse({ error: 'oauth' }, 500) : { access_token: 'app-oa', expires_in: 3600 }),
      loyaltyTransactions: () => { if (mode === 'oauth-500') resetManagedWixAppAuthForTests(); if (mode === 'missing-creds') vi.stubEnv('WIX_CLIENT_ID', ''); return { loyaltyTransactions: [] }; },
      loyaltyMyCoupons: mode === 'dup-check-503' ? jsonResponse({ error: '503' }, 503) : { loyaltyCoupons: [] },
      loyaltyCouponsQuery: mode === 'dup-check-503' ? jsonResponse({ error: '503' }, 503) : [],
      loyaltyRewards: () => (mode === 'timeout' ? (() => { throw new DOMException('timed out', 'TimeoutError'); })() : mode === 'bad-rewards-json' ? new Response('not-json', { status: 200 }) : MOCK_WIX_REWARDS),
      loyaltyRedeemCoupon: () => { throw new Error('member net err'); },
      loyaltyCouponsCreate: () => (mode === 'http-500' ? jsonResponse({ error: '500' }, 500) : mode === 'malformed-json' ? new Response('<<<bad', { status: 200 }) : { coupon: { id: 'no-code' } }),
    });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm-f', contactId: 'c-f', amountIls: 200, ...(mode === 'member-throw' || mode === 'dup-check-503' ? { memberAccessToken: 'tok' } : {}) })).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: expectedStatus });
  });

  it('converts Flight Points to Friend Gift Cards with rollback/OCC/email safety and lists/filters member Gift Cards', async () => {
    const wix = mountGiftCard({ oauthToken: 'app-gc-1', giftCardsCreate: { giftCard: { id: 'gc-id-1', code: 'AUTO-WIX-9876' } } }, { id: 'acc-gc', revision: 4 });
    const res = await convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-1', contactId: 'c-gc', senderEmail: 'captain@simdream.test', senderName: 'Captain Dana', friendName: 'Yael', friendEmail: 'yael@friend.test', personalMessage: 'Enjoy your 737 MAX flight!', idempotencyKey: 'retry-gc-01', nowMs: GC_NOW_MS });
    expect(res).toEqual({ giftCardId: 'gc-id-1', code: 'AUTO-WIX-9876', codeSuffix: '9876', amountIls: 200, pointsSpent: 2200, emailSent: true, remainingBalanceIls: 300, nextEligibleAt: null });
    expect(wix.bodiesFor('/adjust-points')).toEqual([{ amount: -2200, description: `Friend Gift Card ₪200 ${await expectedGcTag('retry-gc-01')}`, revision: 4 }]);
    expect(wix.bodiesFor<{ giftCard: Record<string, unknown> }>('/gift-cards/v1/gift-cards', 'POST')[0]?.giftCard).not.toHaveProperty('code');

    const wSelf = mountGiftCard({ giftCardsCreate: { giftCard: { id: 'gc-self-1', code: '************9911', codeSuffix: '9911' } } }, { id: 'acc-self', revision: 2 });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-s', contactId: 'c-s', senderEmail: 'pilot@simdream.test', senderName: 'Captain Avi', nowMs: GC_NOW_MS })).toMatchObject({ giftCardId: 'gc-self-1', codeObfuscated: true, codeSuffix: '9911', emailSent: true });
    expect(wSelf.bodiesFor('/send-email')[0]).toEqual({ recipientEmail: 'pilot@simdream.test' });

    for (const mode of ['no-email', 'email-500', 'email-throw'] as const) {
      const wEm = mountGiftCard({ giftCardsCreate: { giftCard: { id: 'gc-em-1', code: 'WIX-CARD-4321' } }, giftCardSendEmail: () => { if (mode === 'email-throw') throw new Error('smtp drop'); return jsonResponse({ error: 'email fail' }, 500); } }, { id: 'acc-em' });
      expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-em', contactId: 'c-em', ...(mode !== 'no-email' ? { friendEmail: 'friend@test.io' } : {}), nowMs: GC_NOW_MS })).toMatchObject({ giftCardId: 'gc-em-1', code: 'WIX-CARD-4321', pointsSpent: 2200, emailSent: false });
      expect(wEm.callsFor('/send-email')).toHaveLength(mode === 'no-email' ? 0 : 1);
    }

    const dupTag = await expectedGcTag('retry-gc-dup-01');
    mountGiftCard({ loyaltyTransactions: [{ id: 't1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${dupTag}`, createdDate: new Date(GC_NOW_MS - 40 * DAY_MS).toISOString() }] }, { id: 'acc-dup' });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', idempotencyKey: 'retry-gc-dup-01', nowMs: GC_NOW_MS })).rejects.toMatchObject({ name: 'WixGiftCardDuplicateError', code: 'duplicate-request', status: 409 });
    expect(new WixGiftCardDuplicateError()).toBeInstanceOf(Error);

    mountGiftCard({ loyaltyTransactions: [{ id: 't-cd', transactionType: 'ADJUST', amount: -2200, description: 'Friend Gift Card ₪200 [gc-conv:aa11bb22cc33]', createdDate: new Date(GC_NOW_MS - 10 * DAY_MS).toISOString() }], giftCardsCreate: { giftCard: { id: 'gc-u2', code: 'WIX-UNLIM-2222' } } }, { id: 'acc-cd', revision: 7 });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', idempotencyKey: 'second-gc', nowMs: GC_NOW_MS })).toMatchObject({ giftCardId: 'gc-u2', nextEligibleAt: null });

    for (const acc of [makeLoyaltyAccount({ id: 'acc-low', balance: 2199 }), null]) {
      mountGiftCard({ loyaltyAccount: acc });
      await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
    }

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const mode of ['http-400', 'missing-code', 'rollback-also-fails'] as const) {
      const wRb = mountGiftCard({
        loyaltyAccountById: { account: { id: 'acc-rb', revision: 9 } },
        adjustPoints: (c) => { const amt = (c.body as { amount: number }).amount; if (amt === 2200 && mode === 'rollback-also-fails') return jsonResponse({ error: 'rb boom' }, 500); return { account: { id: 'acc-rb', revision: amt === -2200 ? 4 : 10, points: { balance: amt === -2200 ? 400 : 2600 } } }; },
        giftCardsCreate: () => (mode === 'missing-code' ? { giftCard: { id: 'gc-no-code' } } : jsonResponse({ error: 'invalid' }, 400)),
        giftCardDisable: { giftCard: { id: 'gc-no-code', disabledDate: '2026-11-15T12:00:00Z' } },
      }, { id: 'acc-rb', revision: 3, balance: 2600 });
      await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-rb', contactId: 'c-rb', idempotencyKey: `retry-gc-${mode}`, nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
      const tag = await expectedGcTag(`retry-gc-${mode}`);
      expect(wRb.bodiesFor('/adjust-points')).toEqual([{ amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 3 }, { amount: 2200, description: `Friend Gift Card ₪200 rollback ${tag}`, revision: 9 }]);
    }

    for (const [ambigMode, handler] of [['http-502', () => jsonResponse({ error: '502' }, 502)], ['http-504', () => jsonResponse({ error: '504' }, 504)], ['http-408', () => jsonResponse({ error: '408' }, 408)], ['network-throw', () => { throw new Error('socket closed'); }], ['malformed-200', () => new Response('<<<truncated', { status: 200 })]] as const) {
      const wAmb = mountGiftCard({ giftCardsCreate: handler }, { id: 'acc-a', revision: 3, balance: 2600 });
      await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-a', contactId: 'c-a', idempotencyKey: `retry-${ambigMode}`, nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
      expect(wAmb.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200]);
    }
    expect(errSpy).toHaveBeenCalledTimes(6);

    let tokCalls = 0;
    const oauthWix = mountGiftCard({ oauthToken: () => (++tokCalls === 2 ? jsonResponse({ error: 'oauth blip' }, 503) : { access_token: `oa-${tokCalls}`, expires_in: 3600 }), loyaltyAccountById: { account: { id: 'acc-oa', revision: 6 } }, adjustPoints: (c) => { const amt = (c.body as { amount: number }).amount; if (amt === -2200) resetManagedWixAppAuthForTests(); return { account: { id: 'acc-oa', revision: amt === -2200 ? 6 : 7, points: { balance: amt === -2200 ? 300 : 2500 } } }; } }, { id: 'acc-oa', revision: 5 });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-oa', contactId: 'c-oa', idempotencyKey: 'retry-oa', nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
    expect(oauthWix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200, 2200]);

    const rbTag = await expectedGcTag('retry-after-rb');
    mountGiftCard({ loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-rr', points: { balance: 2500 } }] }, loyaltyTransactions: [{ id: 'd1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${rbTag}`, createdDate: '2026-11-15T11:00:00Z' }, { id: 'r1', transactionType: 'ADJUST', amount: 2200, description: `Friend Gift Card ₪200 rollback ${rbTag}`, createdDate: '2026-11-15T11:00:02Z' }], loyaltyAccountById: { account: { id: 'acc-rr', revision: 12 } }, adjustPoints: (c) => { expect((c.body as { revision?: number }).revision).toBe(12); return { account: { id: 'acc-rr', revision: 13, points: { balance: 300 } } }; }, giftCardsCreate: { giftCard: { id: 'gc-rr', code: 'WIX-RETRY-OK' } } });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-rr', contactId: 'c-rr', idempotencyKey: 'retry-after-rb', nowMs: GC_NOW_MS })).toMatchObject({ giftCardId: 'gc-rr', remainingBalanceIls: 300 });

    let liveRev = 9; let rbAttempts = 0;
    const wR15 = mountGiftCard({ loyaltyAccountById: () => ({ account: { id: 'acc-r15', revision: liveRev } }), adjustPoints: (c) => { if ((c.body as { amount: number }).amount === -2200) return { account: { id: 'acc-r15', revision: 4, points: { balance: 300 } } }; if (++rbAttempts === 1) { liveRev = 10; return jsonResponse({ error: 'stale' }, 409); } return { account: { id: 'acc-r15', revision: 11, points: { balance: 2500 } } }; }, giftCardsCreate: jsonResponse({ error: '400' }, 400) }, { id: 'acc-r15', revision: 3 });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-r15', contactId: 'c-r15', idempotencyKey: 'retry-r15', nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
    expect(wR15.bodiesFor<{ amount: number; revision: number }>('/adjust-points').map((b) => ({ amount: b.amount, revision: b.revision }))).toEqual([{ amount: -2200, revision: 3 }, { amount: 2200, revision: 9 }, { amount: 2200, revision: 10 }]);

    const wDf = mountGiftCard({ giftCardsCreate: { giftCard: { id: 'gc-orphan-1' } }, giftCardDisable: jsonResponse({ error: 'disable failed' }, 500) }, { id: 'acc-df', revision: 7 });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-df', contactId: 'c-df', idempotencyKey: 'retry-df', nowMs: GC_NOW_MS })).rejects.toMatchObject({ name: 'WixGiftCardConversionError', status: 502 });
    expect(wDf.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200]);

    // listMemberLoyaltyGiftCards
    expect(await listMemberLoyaltyGiftCards('   ')).toEqual([]);
    let getCalls = 0;
    const wGet = mountGiftCard({ giftCardsGet: () => (++getCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : { giftCards: [{ id: 'gc-1', code: 'WIX-ABCD-7788', initialValue: { amount: '200' }, balance: { amount: 150 }, createdDate: '2026-11-10T10:00:00Z', notificationInfo: { recipient: { email: 'friend@test.io', name: 'Noam' }, sender: { email: 'pilot+vip@test.io', name: 'Captain Pilot' } } }, { _id: 'gc-2', codeSuffix: '9900', initialValue: { amount: 100 }, balance: { amount: '0' }, _createdDate: '2026-10-01T10:00:00Z', disabledDate: '2026-10-15T10:00:00Z', notificationInfo: { recipient: { email: 'PILOT+VIP@test.io' } } }, { code: 'SKIP-NO-ID' }] }) });
    expect(await listMemberLoyaltyGiftCards('pilot+vip@test.io', GC_NOW_MS)).toEqual([
      { id: 'gc-1', codeSuffix: '7788', initialValueIls: 200, balanceIls: 150, recipientEmail: 'friend@test.io', recipientName: 'Noam', senderEmail: 'pilot+vip@test.io', senderName: 'Captain Pilot', createdAt: '2026-11-10T10:00:00Z', disabled: false },
      { id: 'gc-2', codeSuffix: '9900', initialValueIls: 100, balanceIls: 0, recipientEmail: 'PILOT+VIP@test.io', createdAt: '2026-10-01T10:00:00Z', disabled: true },
    ]);
    expect(wGet.callsFor('/gift-cards/v1/gift-cards?email=')[0]?.url).toBe('https://www.wixapis.com/gift-cards/v1/gift-cards?email=pilot%2Bvip%40test.io');

    createWixMockRouter({ giftCardsGet: [{ id: 'gc-unrelated', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z', notificationInfo: { sender: { email: 'stranger@other.test' } } }, { id: 'gc-no-party', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z' }, { id: 'gc-usd', currency: 'USD', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z', notificationInfo: { sender: { email: 'pilot@test.io' } } }, { id: 'gc-expired', currency: 'ILS', balance: { amount: 200 }, createdDate: '2026-11-14T12:00:00Z', expirationDate: '2026-11-01T00:00:00Z', notificationInfo: { sender: { email: 'PILOT@TEST.IO' } } }, { id: 'gc-zero-new', balance: { amount: 0 }, createdDate: '2026-11-13T10:00:00Z', notificationInfo: { recipient: { email: 'pilot@test.io' } } }, { id: 'gc-active-old', balance: { amount: 120 }, createdDate: '2026-10-01T10:00:00Z', expirationDate: '2027-01-01T00:00:00Z', notificationInfo: { recipient: { email: 'pilot@test.io' } } }, { id: 'gc-active-new', balance: { amount: 200 }, createdDate: '2026-11-10T10:00:00Z', notificationInfo: { sender: { email: 'pilot@test.io' } } }] });
    expect((await listMemberLoyaltyGiftCards('pilot@test.io', GC_NOW_MS)).map((c) => ({ id: c.id, disabled: c.disabled, balanceIls: c.balanceIls }))).toEqual([
      { id: 'gc-active-new', disabled: false, balanceIls: 200 }, { id: 'gc-active-old', disabled: false, balanceIls: 120 },
      { id: 'gc-expired', disabled: true, balanceIls: 200 }, { id: 'gc-zero-new', disabled: false, balanceIls: 0 },
    ]);
    createWixMockRouter({ giftCardsGet: jsonResponse({ error: 'down' }, 500) });
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 500 });
    createWixMockRouter({ giftCardsGet: () => { throw new DOMException('timed out', 'TimeoutError'); } });
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 504 });
    // listWixGiftCardsByEmail multi-page cursor pagination & disableWixGiftCardV1 catch warning
    stubManagedWixEnv();
    const wPaged = createWixMockRouter({
      giftCardsGet: (c) =>
        c.url.includes('cursorPaging.cursor=gc-p2')
          ? { giftCards: [{ id: 'gc-page-2', currency: 'ILS', balance: { amount: 100 } }], pagingMetadata: { hasNext: false } }
          : { giftCards: [{ id: 'gc-page-1', currency: 'ILS', balance: { amount: 200 } }], pagingMetadata: { hasNext: true, cursors: { next: 'gc-p2' } } },
    });
    expect((await listWixGiftCardsByEmail('paged@test.io')).map((c) => c.id)).toEqual(['gc-page-1', 'gc-page-2']);
    expect(wPaged.callsFor('/gift-cards/v1/gift-cards?email=').map((c) => c.url)).toEqual([
      'https://www.wixapis.com/gift-cards/v1/gift-cards?email=paged%40test.io',
      'https://www.wixapis.com/gift-cards/v1/gift-cards?email=paged%40test.io&cursorPaging.cursor=gc-p2',
    ]);
    const warnSpyGc = vi.spyOn(console, 'warn').mockImplementation(() => {});
    createWixMockRouter({ giftCardDisable: () => { throw new TypeError('socket closed'); } });
    expect(await disableWixGiftCardV1('gc-boom')).toBe(false);
    expect(warnSpyGc).toHaveBeenCalledWith('Wix Gift Card disable failed', 'WixGiftCardIssueError');
    warnSpyGc.mockRestore();

    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 503 });
  });
});

describe('Wingman Referrals, Gift Card Issuer, Health Check & Phase 2 UI/Copy', () => {
  it('validates referral tokens/env, gift-card issuer, phone variants, contact/order helpers, and referral status', async () => {
    const code = await issueWingmanReferralCode({ contactId: '  contact-ref-1  ', memberId: '  member-ref-1  ', secret: REFERRAL_SECRET });
    expect(code.startsWith(WINGMAN_REFERRAL_CODE_PREFIX)).toBe(true);
    expect(await verifyWingmanReferralCode(`  ${code}  `, REFERRAL_SECRET)).toEqual({ contactId: 'contact-ref-1', memberId: 'member-ref-1' });
    await expect(issueWingmanReferralCode({ contactId: 'c1', memberId: 'm1', secret: 'too-short-secret' })).rejects.toThrow(/at least 32 UTF-8 bytes/i);
    const [payloadB64, sigB64] = code.slice(WINGMAN_REFERRAL_CODE_PREFIX.length).split('.');
    const flipped = `${sigB64[0] === 'A' ? 'B' : 'A'}${sigB64.slice(1)}`;
    const badJsonEnc = encodeBase64Url('not-json{');
    const badSchemaEnc = encodeBase64Url(JSON.stringify({ v: 2, c: 'c1', m: 'm1' }));
    for (const [candidate, sec] of [
      [code, 'short'], [code, OTHER_SECRET], [`${WINGMAN_REFERRAL_CODE_PREFIX}${payloadB64}.${flipped}`, REFERRAL_SECRET],
      [`${WINGMAN_REFERRAL_CODE_PREFIX}${encodeBase64Url(JSON.stringify({ v: 1, c: 'victim', m: 'member-ref-1' }))}.${sigB64}`, REFERRAL_SECRET],
      ['WRONG-PREFIX-abc.def', REFERRAL_SECRET], [`${WINGMAN_REFERRAL_CODE_PREFIX}no-dot-here`, REFERRAL_SECRET],
      [`${WINGMAN_REFERRAL_CODE_PREFIX}${payloadB64}.${sigB64}.extra`, REFERRAL_SECRET], [`${WINGMAN_REFERRAL_CODE_PREFIX}bad+char.${sigB64}`, REFERRAL_SECRET],
      [`${WINGMAN_REFERRAL_CODE_PREFIX}a.${sigB64}`, REFERRAL_SECRET], [`${WINGMAN_REFERRAL_CODE_PREFIX}${badJsonEnc}.${await signHmacBase64Url(badJsonEnc, REFERRAL_SECRET)}`, REFERRAL_SECRET],
      [`${WINGMAN_REFERRAL_CODE_PREFIX}${badSchemaEnc}.${await signHmacBase64Url(badSchemaEnc, REFERRAL_SECRET)}`, REFERRAL_SECRET],
    ]) expect(await verifyWingmanReferralCode(candidate, sec)).toBeNull();

    for (const [refEnv, bdayEnv, expected] of [[`  ${REFERRAL_SECRET}  `, OTHER_SECRET, REFERRAL_SECRET], ['   ', `  ${OTHER_SECRET}  `, OTHER_SECRET], ['', '', null], ['a'.repeat(31), '', null], ['a'.repeat(32), '', 'a'.repeat(32)]] as const) {
      vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, refEnv);
      vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', bdayEnv);
      expect(getWixLoyaltyReferralSecret()).toBe(expected);
    }

    // Gift card issuer + query pagination + errors
    stubManagedWixEnv();
    let tokCalls = 0; let createCalls = 0;
    const wIss = createWixMockRouter({ oauthToken: () => ({ access_token: `tok-${++tokCalls}`, expires_in: 3600 }), giftCardsCreate: () => (++createCalls === 1 ? jsonResponse({ message: 'expired' }, 401) : { giftCard: { id: 'gc-100', code: 'GC-ABCD-1234' } }) });
    expect(await issueWingmanReferrerGiftCard({ referrerContactId: ' contact-ref-1 ', friendOrderId: ' order-friend-42 ', recipientEmail: ' captain@example.com ', recipientName: ' Captain Dana ' })).toEqual({ giftCardId: 'gc-100', code: 'GC-ABCD-1234', amountIls: WINGMAN_REFERRER_GIFTCARD_ILS });
    expect(wIss.bodiesFor<{ giftCard: Record<string, unknown>; idempotencyKey: string }>('/gift-cards/v1/gift-cards', 'POST')[0]).toEqual({ giftCard: { initialValue: { amount: '100' }, currency: 'ILS', source: 'MANUAL', notificationInfo: { personalizedMessage: 'SimDream Crew Club Wingman Reward [wingman-gc:order-friend-42] [ref:contact-ref-1]', recipient: { email: 'captain@example.com', name: 'Captain Dana' } } }, idempotencyKey: 'referral-gc:order-friend-42' });
    for (const bad of [{ referrerContactId: '  ', friendOrderId: 'ord-1' }, { referrerContactId: 'c1', friendOrderId: 'ord-1', amountIls: 0 }, { referrerContactId: 'c1', friendOrderId: 'ord-1', amountIls: 50.5 }]) await expect(issueWingmanReferrerGiftCard(bad)).rejects.toMatchObject({ name: 'WixGiftCardIssueError', status: 400 });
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

    resetManagedWixAppAuthForTests();

    // Phone variants, fetchManagedWixApi, contact & orders helpers
    for (const [raw, expected] of [['', []], ['---', []], ['050-123-4567', ['0501234567', '972501234567']], ['+972 50-123-4567', ['972501234567', '0501234567']], ['03-5551234', ['035551234', '97235551234']], ['+1 (415) 555-0199', ['14155550199']]] as const) expect(phoneDigitVariants(raw)).toEqual(expected);
    const callManaged = () => fetchManagedWixApi('https://www.wixapis.com/x', { method: 'GET', readOnly: true, onError: mkReferralErr });
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(callManaged()).rejects.toMatchObject({ status: 503 });
    stubManagedWixEnv();
    for (const [cfg, match] of [[{ oauthToken: jsonResponse({ error: 'nope' }, 502) }, { code: 'upstream' }], [{ fallback: () => { throw new DOMException('timeout', 'TimeoutError'); } }, { status: 504 }], [{ fallback: () => { throw new Error('socket hang up'); } }, { status: 502 }]] as ReadonlyArray<readonly [WixMockRouterConfig, Record<string, unknown>]>) {
      resetManagedWixAppAuthForTests();
      createWixMockRouter(cfg);
      await expect(callManaged()).rejects.toMatchObject(match);
    }

    createWixMockRouter({
      contactById: (c) => c.pathname.endsWith('/c-404') ? jsonResponse({}, 404) : c.pathname.endsWith('/c-empty') ? {} : c.pathname.endsWith('/c-500') ? jsonResponse({ error: 'down' }, 500) : { contact: { primaryEmail: { email: '  Pilot@Example.COM ' }, primaryInfo: { phone: '050-123-4567' }, info: { name: { first: 'Dana', last: 'Cohen' }, emails: { items: [{ email: 'alt@example.com' }] }, phones: { items: [{ e164Phone: '+972521112222', phone: '052-111-2222' }] } } } },
      ordersSearch: (c) => ((c.body as { search: { cursorPaging?: { cursor?: string } } }).search.cursorPaging?.cursor ? { orders: [{ id: 'ord-2', paymentStatus: 'PAID' }], pagingMetadata: { hasNext: false } } : { orders: [{ id: 'ord-1', paymentStatus: 'PAID' }], metadata: { hasNext: true, cursors: { next: 'next-2' } } }),
    });
    expect(await fetchWixReferralContact('c-404', mkReferralErr)).toBeNull();
    expect(await fetchWixReferralContact('c-empty', mkReferralErr)).toBeNull();
    await expect(fetchWixReferralContact('c-500', mkReferralErr)).rejects.toMatchObject({ status: 500 });
    expect(await fetchWixReferralContact('c-ok', mkReferralErr)).toEqual({ emails: ['pilot@example.com', 'alt@example.com'], phones: ['0501234567', '972501234567', '972521112222', '0521112222'], primaryEmail: 'Pilot@Example.COM', fullName: 'Dana Cohen' });
    expect((await searchPaidWixOrders(mkReferralErr, 5)).map((o) => o.id)).toEqual(['ord-1', 'ord-2']);
    createWixMockRouter({ ordersSearch: jsonResponse({ error: 'bad' }, 503) });
    await expect(searchPaidWixOrders(mkReferralErr)).rejects.toMatchObject({ status: 503 });

    // Referral status: locked/unlocked, dedup, missing secret, graceful fallback, UTC cache & near-cap
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    createWixMockRouter({ loyaltyAccount: null });
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-new', contactId: 'contact-new', now: P2_NOW })).toEqual({ unlocked: false, referralCode: null, annualRewardedCount: 0, pendingCount: 0, annualCap: WINGMAN_ANNUAL_CAP, friendDiscountIls: WINGMAN_FRIEND_PROMO_ILS, referrerGiftCardIls: WINGMAN_REFERRER_GIFTCARD_ILS, minFlightMinutes: WINGMAN_REFERRAL_MIN_DURATION_MINUTES });

    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 120, earned: 180 }), loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' }, { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-a]', createdDate: '2026-05-01T10:00:00Z' }, { id: 't3', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-b]', createdDate: '2026-08-01T10:00:00Z' }, { id: 't4', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-old]', createdDate: '2025-12-31T23:00:00Z' }], giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } }, ordersSearch: { orders: [], metadata: { hasNext: false } } });
    const st = await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: P2_NOW });
    expect(st).toMatchObject({ unlocked: true, annualRewardedCount: 2, pendingCount: 0 });
    expect(await verifyWingmanReferralCode(st.referralCode!, REFERRAL_SECRET)).toEqual({ contactId: 'contact-vet', memberId: 'mem-vet' });
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: P2_NOW })).toMatchObject({ unlocked: true, referralCode: null });

    mountWingmanSettlement({
      inMemoryCms: [
        { id: 'r-p1a', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED', referrerContactId: 'contact-vet', orderId: 'ord-pending-1' } },
        { id: 'r-p1b', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED', referrerContactId: 'contact-vet', orderId: 'ord-pending-1' } },
        { id: 'r-p2', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED', referrerContactId: 'contact-vet', orderId: 'ord-pending-2' } },
        { id: 'r-s1', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED', referrerContactId: 'contact-vet', orderId: 'ord-settled-1' } },
        { id: 'r-stx', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED', referrerContactId: 'contact-vet', orderId: 'ord-settled-tx' } },
        { id: 'r-other', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED', referrerContactId: 'contact-other', orderId: 'ord-other-ref' } },
      ],
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 120, earned: 180 }),
      loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' }, { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-settled-tx]', createdDate: '2026-09-10T10:00:00Z' }],
      giftCardsGet: [{ id: 'gc-1', createdDate: '2026-06-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-settled-1] [ref:contact-vet]' } }, { id: 'gc-2', createdDate: '2026-07-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-settled-2] [ref:CONTACT-VET]' } }, { id: 'gc-other', createdDate: '2026-07-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-other] [ref:contact-someone-else]' } }, { id: 'gc-plain', createdDate: '2026-07-02T10:00:00Z' }],
    }, { [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', email: 'vet@pilots.test', now: P2_NOW })).toMatchObject({ unlocked: true, annualRewardedCount: 2, pendingCount: 2 });

    mountWingmanSettlement({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 60, earned: 60 }), loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' }], cmsQuery: jsonResponse({ error: 'down' }, 503), giftCardsGet: jsonResponse({ error: 'down' }, 503), ordersSearch: () => { throw new Error('timeout'); } }, { [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', email: 'vet@pilots.test', now: P2_NOW })).toMatchObject({ unlocked: true, annualRewardedCount: 0, pendingCount: 0 });

    // O(1) Wingman status NEVER scans /gift-cards/v1/gift-cards/query or /ecom/v1/orders/search
    const qWix = mountWingmanSettlement({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', contactId: 'contact-c', balance: 100, earned: 100 }), loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-01-10T10:00:00Z' }], referrals: jsonResponse({}, 404), pricingPlanOrders: [], giftCardsQuery: jsonResponse({ error: 'must not scan all gift cards' }, 500), ordersSearch: jsonResponse({ error: 'must not scan all orders' }, 500) }, { [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', email: 'c@pilots.test', now: new Date('2026-01-15T10:00:00.100Z') });
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', email: 'c@pilots.test', now: new Date('2026-01-15T10:00:00.600Z') });
    expect(qWix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(0);
    expect(qWix.callsFor('/ecom/v1/orders/search')).toHaveLength(0);
    expect(qWix.callsFor('/gift-cards/v1/gift-cards', 'GET')).toHaveLength(1);
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', email: 'c@pilots.test', now: new Date('2026-11-15T12:34:56.789Z') });
    expect(qWix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(0);
    expect(qWix.callsFor('/ecom/v1/orders/search')).toHaveLength(0);
    createWixMockRouter({ ordersSearch: { orders: [{ id: 'ord-strip', paymentStatus: 'PAID', extraHugeBlob: { nested: 'strip' } }], metadata: { hasNext: false } } });
    expect((await searchPaidWixOrders(mkReferralErr, 1))[0]).not.toHaveProperty('extraHugeBlob');

    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-su', contactId: 'c-su', balance: 50, earned: 50 }), loyaltyTransactions: [{ id: 't-su', transactionType: 'EARN', amount: 50, description: 'Welcome bonus', createdDate: '2026-11-10T10:00:00Z' }], extendedBookings: [], pricingPlanOrders: [] });
    expect(await getMemberWingmanReferralStatus({ memberId: 'm-su', contactId: 'c-su', now: P2_NOW })).toMatchObject({ unlocked: false, referralCode: null });

    mountWingmanSettlement({
      inMemoryCms: ['p1', 'p2', 'p3'].map((id) => ({ id: `r-${id}`, data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'REDEEMED', referrerContactId: 'ref-near-cap', orderId: `ord-${id}` } })),
      referrals: jsonResponse({}, 404),
      giftCardsGet: capGiftCards('ref-near-cap', WINGMAN_ANNUAL_CAP - 1, {}, 'ord-done'),
    }, { [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    expect(await getMemberWingmanReferralStatus({ memberId: 'm-nc', contactId: 'ref-near-cap', email: 'near-cap@pilots.test', snapshot: unlockedSnapshot('acc-nc'), now: P2_NOW })).toMatchObject({ annualRewardedCount: WINGMAN_ANNUAL_CAP - 1, pendingCount: 1 });
  });

  it('mints WINGMAN- coupons with anti-fraud/dedupe/native lookup and settles eligible 60m+ orders with batching & failure isolation', async () => {
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-referrer-1', memberId: 'member-referrer-1', secret: REFERRAL_SECRET });
    let couponAttempt = 0;
    const wix = createWixMockRouter({ oauthToken: () => ({ access_token: `tok-${couponAttempt}`, expires_in: 3600 }), contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } }, contactsQuery: [], extendedBookings: [], giftCardsGet: [], giftCardsQuery: jsonResponse({ error: 'must not scan all gift cards' }, 500), couponsQuery: [], couponsCreate: () => (++couponAttempt === 1 ? jsonResponse({ error: 'expired' }, 401) : { id: 'cpn-wingman-1' }) });
    const res = await claimWingmanFriendCoupon({ referralCode, friendEmail: 'new.friend@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET, now: P2_NOW });
    expect(wix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(0);
    expect(res.code).toMatch(/^WINGMAN-[0-9A-F]{12}$/);
    expect(res.code).toHaveLength(20);
    const legacyUnkeyedCode = `WINGMAN-${(await sha256Hex('new.friend@pilots.test', 12)).slice(0, 8).toUpperCase()}`;
    expect(res.code).not.toBe(legacyUnkeyedCode);
    expect(res.code).toBe(await deriveWingmanCouponCode('new.friend@pilots.test', REFERRAL_SECRET));
    expect(res.code).not.toBe(await deriveWingmanCouponCode('new.friend@pilots.test', OTHER_SECRET));
    const spec = wix.bodiesFor<{ specification: Record<string, unknown> }>(/\/stores\/v2\/coupons$/, 'POST')[0]?.specification;
    const rawTags = spec?.tags as string[];
    const unkeyedEmailTag = await sha256Hex('new.friend@pilots.test', 12);
    const unkeyedPhoneTag = await sha256Hex('972529998877', 12);
    expect(rawTags).not.toContain(`friend:${unkeyedEmailTag}`);
    expect(rawTags).not.toContain(`phone:${unkeyedPhoneTag}`);
    expect(res).toMatchObject({ discountIls: WINGMAN_FRIEND_PROMO_ILS, minOrderIls: WELCOME_JUMPSEAT_MIN_ORDER_ILS });
    expect(spec).toMatchObject({ code: res.code, moneyOffAmount: 50, minimumSubtotal: 690, usageLimit: 1, limitPerCustomer: 1, limitedToOneItem: true, active: true, name: 'Wingman ref:contact-referrer-1' });
    expect(spec).not.toHaveProperty('scope');

    resetWingmanReferralReadCacheForTests();
    const UUID_REF = '11111111-2222-4333-8444-555555555555';
    const uuidCode = await issueWingmanReferralCode({ contactId: UUID_REF, memberId: 'member-uuid-1', secret: REFERRAL_SECRET });
    const uuidWix = createWixMockRouter({ contactById: { contact: { primaryInfo: { email: 'cap.uuid@pilots.test', phone: '+972501112233' } } }, extendedBookings: [], giftCardsGet: [], couponsQuery: [], contactsQuery: [], couponsCreate: () => ({ id: `cpn-uuid-${uuidWix.callsFor(/\/stores\/v2\/coupons$/, 'POST').length}` }), contactCreate: jsonResponse({}, 403), routes: [{ match: '/contacts/v4/labels', handle: jsonResponse({}, 403) }] });
    await claimWingmanFriendCoupon({ referralCode: uuidCode, friendEmail: 'friend.one@pilots.test', friendPhone: '052-101-2020', secret: REFERRAL_SECRET, now: P2_NOW });
    await claimWingmanFriendCoupon({ referralCode: uuidCode, friendEmail: 'friend.two@pilots.test', friendPhone: '052-303-4040', secret: REFERRAL_SECRET, now: P2_NOW });
    expect(uuidWix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(0);
    expect(uuidWix.callsFor('/gift-cards/v1/gift-cards', 'GET')).toHaveLength(1);
    const cpnName = String(uuidWix.bodiesFor<{ specification: { name: string } }>(/\/stores\/v2\/coupons$/, 'POST')[0]?.specification.name);
    expect(cpnName).toBe(`Wingman ref:${UUID_REF}`);
    expect(extractReferrerContactId({ coupon: { name: cpnName }, appliedDiscounts: [], lineItems: [] })).toBe(UUID_REF);

    resetManagedWixAppAuthForTests();
    const refWix = createWixMockRouter({ routes: [{ match: (c) => c.pathname.endsWith('/referral-customers/v1/referring-customers') && c.method === 'POST', handle: { referringCustomer: { id: 'rc-post', contactId: UUID_REF, referralCode: 'AbCdEf123456' } } }, { match: '/code/MissingCode1', handle: jsonResponse({ error: 'not found' }, 404) }, { match: '/code/OutageCode12', handle: jsonResponse({ error: 'service unavailable' }, 503) }, { match: '/code/ForbidCode12', handle: jsonResponse({ error: 'forbidden' }, 403) }] });
    expect(await getOrCreateWixReferringCustomer(UUID_REF)).toEqual({ id: 'rc-post', contactId: UUID_REF, referralCode: 'AbCdEf123456' });
    expect(refWix.callsFor('/referring-customers', 'POST')[0]?.signal).toBeUndefined();
    expect(await lookupWixReferringCustomerByCode('MissingCode1')).toBeNull();
    await expect(lookupWixReferringCustomerByCode('OutageCode12')).rejects.toBeInstanceOf(WixReferralProgramError);
    await expect(lookupWixReferringCustomerByCode('ForbidCode12')).rejects.toMatchObject({ status: 403 });
    await expect(claimWingmanFriendCoupon({ referralCode: 'OutageCode12', friendEmail: 'friend.outage@pilots.test', friendPhone: '052-555-0001', now: P2_NOW })).rejects.toMatchObject({ code: 'upstream', status: 503 });

    await expect(claimWingmanFriendCoupon({ referralCode: 'CREW-REF-tampered.sig', friendEmail: 'f@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET })).rejects.toMatchObject({ code: 'invalid-code', status: 400 });
    const code2 = await issueWingmanReferralCode({ contactId: 'contact-ref-2', memberId: 'member-ref-2', secret: REFERRAL_SECRET });
    createWixMockRouter({ contactById: jsonResponse({}, 404) });
    await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail: 'f@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET })).rejects.toMatchObject({ code: 'invalid-code', status: 400 });

    const refContact = { contact: { primaryInfo: { email: 'Captain.Dana@gmail.com', phone: '+972501234567' } } };
    createWixMockRouter({ contactById: refContact });
    for (const [friendEmail, friendPhone] of [['  captain.dana@gmail.com  ', '054-000-0000'], ['different@pilots.test', '050-123-4567'], ['c.a.p.t.a.i.n.dana+promo@googlemail.com', '054-000-0000']]) {
      await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail, friendPhone, secret: REFERRAL_SECRET })).rejects.toMatchObject({ code: 'self-referral', status: 409 });
    }

    const wAlias = createWixMockRouter({ contactById: refContact, contactsQuery: [], extendedBookings: (c) => { expect(c.rawBody).not.toContain('booking.contactDetails.phone'); const body = c.body as { query: { filter: { $and: Array<Record<string, unknown>> } } }; const inList = (body.query.filter.$and[0]?.['booking.contactDetails.email'] as { $in?: string[] } | undefined)?.$in ?? []; return inList.includes('returning@gmail.com') ? { extendedBookings: [{ booking: { id: 'bk-ret-1', status: 'CONFIRMED' } }], pagingMetadata: { hasNext: true, cursors: { next: 'more' } } } : { extendedBookings: [] }; } });
    await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail: 'r.e.t.u.r.n.i.n.g+1@googlemail.com', friendPhone: '054-777-6655', secret: REFERRAL_SECRET, now: P2_NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect((wAlias.bodiesFor<{ query: { filter: { $and: Array<Record<string, unknown>> } } }>('/extended-bookings/query')[0]?.query.filter.$and[0])?.['booking.contactDetails.email']).toEqual({ $in: ['returning@gmail.com', 'r.e.t.u.r.n.i.n.g+1@googlemail.com'] });

    const wPhone = createWixMockRouter({ contactById: refContact, contactsQuery: (c) => ({ contacts: c.rawBody?.includes('+972528887777') ? [{ id: 'contact-phone-ret' }] : [] }), extendedBookings: (c) => ({ extendedBookings: ((c.body as { query: { filter: { $and: Array<Record<string, unknown>> } } }).query.filter.$and[0]?.['booking.contactDetails.contactId'] as { $eq?: string } | undefined)?.$eq === 'contact-phone-ret' ? [{ booking: { id: 'bk-phone-1', status: 'CONFIRMED' } }] : [] }) });
    await expect(claimWingmanFriendCoupon({ referralCode: code2, friendEmail: 'brand.new.burner@example.com', friendPhone: '052-888-7777', secret: REFERRAL_SECRET, now: P2_NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(wPhone.callsFor('/extended-bookings/query').every((c) => !c.rawBody?.includes('booking.contactDetails.phone'))).toBe(true);

    // Repeat claim dedupe across phone, Gmail alias, and pre-deploy legacy SHA-256 WINGMAN-* coupon
    const codeA4 = await issueWingmanReferralCode({ contactId: 'contact-ref-a4', memberId: 'member-ref-a4', secret: REFERRAL_SECRET });
    const legacyFriendCode = `WINGMAN-${(await sha256Hex('legacy.friend@example.com', 12)).slice(0, 8).toUpperCase()}`;
    const createdCoupons: Array<{ code: string; name: string }> = [{ code: legacyFriendCode, name: 'Wingman ref:contact-ref-a4' }];
    const storedContacts: Array<{ id: string; phones: string[]; labelKeys: string[] }> = [];
    const dedupeWix = createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'ref.a4@pilots.test', phone: '+972501112222' } } }, extendedBookings: [], giftCardsGet: [],
      routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred' } } }],
      contactsQuery: (c) => ({ contacts: storedContacts.filter((x) => x.phones.some((p) => c.rawBody?.includes(p))).map((x) => ({ id: x.id, info: { labelKeys: { items: x.labelKeys } } })) }),
      contactCreate: (c) => { const body = c.body as { info?: { phones?: { items?: Array<{ phone?: string }> }; labelKeys?: { items?: string[] } } }; const phone = body.info?.phones?.items?.[0]?.phone ?? ''; storedContacts.push({ id: `c-f-${storedContacts.length + 1}`, phones: phone ? [phone, phone.replace(/\D/g, ''), '+972524445566'] : [], labelKeys: body.info?.labelKeys?.items ?? [] }); return { contact: { id: `c-f-${storedContacts.length}` } }; },
      couponsQuery: (c) => { const eq = (JSON.parse((c.body as { query: { filter: string } }).query.filter)['specification.code'] as { $eq?: string } | undefined)?.$eq; return { coupons: createdCoupons.filter((x) => eq && x.code === eq).map((x, idx) => ({ id: `cpn-${idx}`, specification: x })) }; },
      couponsCreate: (c) => { const s = (c.body as { specification: { code: string; name: string } }).specification; createdCoupons.push(s); return { id: `cpn-new-${createdCoupons.length}` }; },
    });
    const claimedA4 = await claimWingmanFriendCoupon({ referralCode: codeA4, friendEmail: 'first.friend@gmail.com', friendPhone: '052-444-5566', secret: REFERRAL_SECRET, now: P2_NOW });
    expect(claimedA4.code).toBe(await deriveWingmanCouponCode('firstfriend@gmail.com', REFERRAL_SECRET));
    await expect(claimWingmanFriendCoupon({ referralCode: codeA4, friendEmail: 'burner.second@example.com', friendPhone: '+972 52-444-5566', secret: REFERRAL_SECRET, now: P2_NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    await expect(claimWingmanFriendCoupon({ referralCode: codeA4, friendEmail: 'first.friend+alias@googlemail.com', friendPhone: '054-999-0000', secret: REFERRAL_SECRET, now: P2_NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    // Pre-deploy legacy SHA-256 coupon holder is STILL blocked from claiming a second coupon
    const createCountBeforeLegacy = dedupeWix.callsFor(/\/stores\/v2\/coupons$/, 'POST').length;
    await expect(claimWingmanFriendCoupon({ referralCode: codeA4, friendEmail: 'legacy.friend@example.com', friendPhone: '054-888-9999', secret: REFERRAL_SECRET, now: P2_NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(dedupeWix.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(createCountBeforeLegacy);

    // Pre-widening legacy 8-hex HMAC coupon holder is STILL blocked from claiming a second coupon
    const legacyHmac8Code = (await deriveWingmanCouponCode('hmac8.friend@example.com', REFERRAL_SECRET)).slice(0, 16);
    createdCoupons.push({ code: legacyHmac8Code, name: 'Wingman ref:contact-ref-a4' });
    await expect(claimWingmanFriendCoupon({ referralCode: codeA4, friendEmail: 'hmac8.friend@example.com', friendPhone: '054-888-9998', secret: REFERRAL_SECRET, now: P2_NOW })).rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    expect(dedupeWix.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(createCountBeforeLegacy);

    // Native Wix referral code without explicit `secret` arg uses env WIX_LOYALTY_REFERRAL_SECRET for HMAC derivation
    createWixMockRouter({
      referrals: { referringCustomer: { id: 'rc-env', contactId: 'contact-ref-a4', referralCode: 'NativeCode99' } },
      contactById: { contact: { primaryInfo: { email: 'ref.a4@pilots.test', phone: '+972501112222' } } },
      contactsQuery: [], extendedBookings: [], giftCardsGet: [], couponsQuery: [], couponsCreate: { id: 'cpn-native-env' },
    });
    const nativeEnvClaim = await claimWingmanFriendCoupon({ referralCode: 'NativeCode99', friendEmail: 'env.secret.friend@example.com', friendPhone: '054-777-1122', now: P2_NOW });
    expect(nativeEnvClaim.code).toBe(await deriveWingmanCouponCode('env.secret.friend@example.com', REFERRAL_SECRET));

    // Fails closed (503) instead of falling back to clientSecret or unkeyed SHA-256 when referral secret is unset
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    await expect(claimWingmanFriendCoupon({ referralCode: 'NativeCode99', friendEmail: 'no.secret.friend@example.com', friendPhone: '054-777-1123', now: P2_NOW })).rejects.toMatchObject({ code: 'upstream', status: 503 });
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);

    // Wingman referral settlement (60m+ >=24h, cap, failure isolation, emails, bookingId, anti-fraud, Jan 1 rollover, batching & starvation)
    const over24h = '2026-11-14T10:00:00.000Z';
    const under24h = '2026-11-14T20:00:00.000Z';
    const wMain = mountWingmanSettlement({
      inMemoryCms: capLedgerRows('ref-capped'),
      giftCardsGet: [{ id: 'gc-unrelated', createdDate: '2026-11-01T10:00:00Z' }, { id: 'gc-prev-1', createdDate: '2026-11-10T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-already-gc] [ref:ref-valid]' } }],
      ordersSearch: { orders: [wingmanOrder('ord-valid-60m', { contactId: 'friend-1', lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { slot: { endDate: over24h } } } }], extra: { coupon: { name: 'Wingman ref:ref-valid', code: 'WINGMAN-AAAA1111' } } }), wingmanOrder('ord-valid-60m-second', { contactId: 'friend-1b', ref: null, endDate: over24h, extra: { appliedDiscounts: [{ name: 'Wingman ref:ref-valid' }], createdDate: over24h } }), { _id: 'ord-valid-90m', status: 'APPROVED', paymentStatus: 'PAID', buyerInfo: { contactId: 'friend-2' }, appliedDiscounts: [{ coupon: { name: 'Wingman ref:ref-nocontact', code: 'WINGMAN-BBBB2222' } }], purchasedDate: over24h, lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID, bookingEndDate: over24h }] }, wingmanOrder('ord-too-recent', { contactId: 'friend-3', lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { bookingEndDate: under24h } } }] }), wingmanOrder('ord-canceled', { contactId: 'friend-4', status: 'CANCELED', purchasedDate: over24h }), wingmanOrder('ord-refunded', { contactId: 'friend-5', status: 'REFUNDED', purchasedDate: over24h }), wingmanOrder('ord-30m', { contactId: 'friend-6', serviceId: DISCOVERY_30_SERVICE_ID, purchasedDate: over24h }), wingmanOrder('ord-45m', { contactId: 'friend-7', serviceId: PROMO_45_SERVICE_ID, purchasedDate: over24h }), wingmanOrder('ord-already-gc', { contactId: 'friend-8', purchasedDate: over24h }), wingmanOrder('ord-already-tx', { contactId: 'friend-9', purchasedDate: over24h }), wingmanOrder('ord-over-cap', { contactId: 'friend-10', ref: 'ref-capped', purchasedDate: over24h }), wingmanOrder('ord-self', { contactId: 'ref-valid', purchasedDate: over24h }), wingmanOrder('ord-regular', { contactId: 'friend-11', ref: null, purchasedDate: over24h })], metadata: { hasNext: false } },
      loyaltyAccount: (c) => ({ loyaltyAccounts: (c.body as { query: { filter: { contactId: { $eq: string } } } }).query.filter.contactId.$eq === 'ref-valid' ? [{ id: 'acc-ref-valid', contactId: 'ref-valid', points: { balance: 100 } }] : [] }),
      loyaltyTransactions: [{ id: 'tx-prev', transactionType: 'ADJUST', amount: 0, description: 'Reward [wingman-gc:ord-already-tx]', createdDate: '2026-10-01T00:00:00Z' }],
      contactById: (c) => (c.pathname.endsWith('/ref-valid') ? { contact: { primaryInfo: { email: 'referrer@simdream.test' }, info: { name: { first: 'Avi', last: 'Levi' } } } } : jsonResponse({}, 404)),
    });
    const resMain = await settleEligibleWingmanReferrals({ now: P2_NOW });
    expect(wMain.callsFor('/gift-cards/v1/gift-cards', 'GET')).toHaveLength(0);
    expect(wMain.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(0);
    expect(resMain).toMatchObject({ inspectedCount: 12, issuedCount: 3, skippedCount: 9, failedCount: 0, failed: [] });
    expect(resMain.issued.map((i) => i.orderId)).toEqual(['ord-valid-60m', 'ord-valid-60m-second', 'ord-valid-90m']);
    expect(wMain.bodiesFor(/\/gift-cards\/v1\/gift-cards$/, 'POST')[0]).toMatchObject({ idempotencyKey: 'referral-gc:ord-valid-60m' });

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const wIso = mountWingmanSettlement({
      giftCardsGet: capGiftCards('ref-ok', WINGMAN_ANNUAL_CAP, { disabledDate: '2026-08-02T10:00:00Z' }, 'ord-dis').map((g, i) => (i === 0 ? { ...g, notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-gc-ok] [ref:ref-ok]' } } : g)),
      ordersSearch: { orders: [wingmanOrder('ord-gc-fail', { contactId: 'f-x', ref: 'ref-x', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }), wingmanOrder('ord-gc-ok', { contactId: 'f-ok', ref: 'ref-ok', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' })], metadata: { hasNext: false } },
      contactById: (c) => (c.pathname.endsWith('/ref-ok') ? { contact: { primaryInfo: { email: 'masked.ref@pilots.test' } } } : jsonResponse({}, 404)),
      giftCardsCreate: (c) => ((c.body as { idempotencyKey: string }).idempotencyKey === 'referral-gc:ord-gc-fail' ? jsonResponse({ error: 'gc down' }, 502) : { giftCard: { id: 'gc-masked-1', code: '****-9876' } }),
      giftCardSendEmail: {}, routes: [{ match: 'api.sendgrid.com', handle: new Response(null, { status: 202 }) }],
    }, { SENDGRID_API_KEY: 'SG.test-key-for-unit-tests' });
    expect(await settleEligibleWingmanReferrals({ now: P2_NOW })).toEqual({ inspectedCount: 2, issuedCount: 1, skippedCount: 0, failedCount: 1, emailFailedCount: 0, hasMore: false, issued: [{ orderId: 'ord-gc-ok', referrerContactId: 'ref-ok', giftCardId: 'gc-masked-1', code: '****-9876', amountIls: 100 }], failed: [{ orderId: 'ord-gc-fail', referrerContactId: 'ref-x', status: 502 }] });
    expect(wIso.callsFor('/send-email')).toHaveLength(1);
    expect(wIso.callsFor('api.sendgrid.com')).toHaveLength(0);
    expect(await sendWixGiftCardEmail('   ')).toBe(false);

    for (const [txStatus, apiKey, expectedTxCalls] of [[200, '', 1], [200, 'SG.test-key-for-unit-tests', 1], [500, 'SG.test-key-for-unit-tests', 1]] as const) {
      const wSg = mountWingmanSettlement({ ordersSearch: [wingmanOrder('ord-sg-1', { contactId: 'f-sg', ref: 'ref-sg', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' })], contactById: (c) => (c.pathname.endsWith('/ref-sg') ? { contact: { primaryInfo: { email: 'captain.sg@pilots.test' }, info: { name: { first: 'Noa', last: 'Cohen' } } } } : jsonResponse({}, 404)), giftCardsCreate: { giftCard: { id: 'gc-sg-1', code: 'GC-SG-1001' } }, routes: [{ match: '/email-transmissions/v1/email-transmissions/send', method: 'POST', handle: new Response(txStatus === 200 ? JSON.stringify({ emailTransmission: { id: 'tx-sg-1', status: 'ACCEPTED' } }) : 'tx-err', { status: txStatus }) }] }, { SENDGRID_API_KEY: apiKey });
      expect((await settleEligibleWingmanReferrals({ now: P2_NOW })).issuedCount).toBe(1);
      expect(wSg.callsFor('/email-transmissions/v1/email-transmissions/send')).toHaveLength(expectedTxCalls);
    }

    const [BK_OK, BK_FUT, BK_UNK, BK_CAN, BK_EXP] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444', '55555555-5555-4555-8555-555555555555'];
    mountWingmanSettlement({
      ordersSearch: [wingmanOrder('ord-bk-completed', { contactId: 'fc', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_OK } }] }), wingmanOrder('ord-bk-future', { contactId: 'ff', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_FUT } }] }), wingmanOrder('ord-bk-unknown', { contactId: 'fu', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_UNK } }] }), wingmanOrder('ord-no-enddate', { contactId: 'fn', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }] }), wingmanOrder('ord-bk-canceled', { contactId: 'fca', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, bookingId: BK_CAN }] }), wingmanOrder('ord-bk-explicit-confirmed', { contactId: 'fok', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, bookingId: BK_EXP }] })],
      extendedBookings: [makeExtendedBooking({ id: BK_OK, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-13T10:00:00.000Z', endDate: '2026-11-13T11:00:00.000Z' }), makeExtendedBooking({ id: BK_FUT, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-12-01T10:00:00.000Z', endDate: '2026-12-01T11:00:00.000Z' }), makeExtendedBooking({ id: BK_CAN, status: 'CANCELED', serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-10T11:00:00.000Z' }), makeExtendedBooking({ id: BK_EXP, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-13T10:00:00.000Z', endDate: '2026-11-13T11:00:00.000Z' })],
    });
    expect((await settleEligibleWingmanReferrals({ now: P2_NOW })).issued.map((r) => r.orderId)).toEqual(['ord-bk-completed', 'ord-bk-explicit-confirmed']);

    createWixMockRouter({ ordersSearch: { orders: [{ id: 'ord-p' }], metadata: { hasNext: true, cursors: { next: 'more' } } } });
    await expect(searchPaidWixOrders(mkReferralErr, { maxPages: 1, strict: true })).rejects.toMatchObject({ status: 502 });

    const settledDates = { purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' };
    const wSettle = mountWingmanSettlement({
      ordersSearch: { orders: [wingmanOrder('ord-self-email', { contactId: 'c-alt-e', email: 'ref.a4+second@gmail.com', ref: 'contact-ref-a4', ...settledDates }), wingmanOrder('ord-self-phone', { contactId: 'c-alt-p', email: 'throw@example.com', ref: 'contact-ref-a4', ...settledDates }), wingmanOrder('ord-ret-buyer', { contactId: 'c-ret', email: 'returning@pilots.test', ref: 'contact-ref-a4', ...settledDates }), wingmanOrder('ord-ret-phone', { contactId: 'c-burn-p', email: 'burner.p@pilots.test', phone: '052-888-7777', ref: 'contact-ref-a4', ...settledDates }), wingmanOrder('ord-legit-friend', { contactId: 'c-legit', email: 'brandnew@pilots.test', phone: '054-123-4567', ref: 'contact-ref-a4', ...settledDates })], metadata: { hasNext: false } },
      contactsQuery: (c) => ({ contacts: c.rawBody?.includes('+972528887777') ? [{ id: 'contact-prior-phone-owner' }] : [] }),
      contactById: (c) => c.pathname.endsWith('/contact-ref-a4') ? { contact: { primaryInfo: { email: 'refa4@gmail.com', phone: '+972501112222' } } } : c.pathname.endsWith('/c-alt-p') ? { contact: { primaryInfo: { email: 'throw@example.com', phone: '050-111-2222' } } } : jsonResponse({}, 404),
      extendedBookings: (c) => ({ extendedBookings: ['c-ret', 'returning@pilots.test', 'contact-prior-phone-owner'].some((k) => c.rawBody?.includes(k)) ? [makeExtendedBooking({ id: 'bk-prior', startDate: '2026-10-05T10:00:00.000Z', endDate: '2026-10-05T11:00:00.000Z' })] : [] }),
    });
    expect(await settleEligibleWingmanReferrals({ now: P2_NOW })).toMatchObject({ inspectedCount: 5, issuedCount: 1, skippedCount: 4 });
    expect(wSettle.bodiesFor<{ idempotencyKey: string }>(/\/gift-cards\/v1\/gift-cards$/, 'POST').map((b) => b.idempotencyKey)).toEqual(['referral-gc:ord-legit-friend']);

    const jan1Now = new Date('2027-01-01T12:00:00.000Z');
    mountWingmanSettlement({ inMemoryCms: capLedgerRows('ref-jan1', WINGMAN_ANNUAL_CAP, '2026-12-29T10:00:00Z', 'ord-dec').map((row, i) => (i === 0 ? { ...row, data: { ...row.data, orderId: 'ord-dec-settled' } } : row)), ordersSearch: { orders: [wingmanOrder('ord-dec-settled', { contactId: 'fd1', ref: 'ref-jan1', purchasedDate: '2026-12-28T10:00:00.000Z', endDate: '2026-12-28T11:00:00.000Z' }), wingmanOrder('ord-dec-new', { contactId: 'fd2', ref: 'ref-jan1', purchasedDate: '2026-12-30T10:00:00.000Z', endDate: '2026-12-30T11:00:00.000Z' })], metadata: { hasNext: false } } });
    expect((await settleEligibleWingmanReferrals({ now: jan1Now })).issued.map((r) => r.orderId)).toEqual(['ord-dec-new']);

    const zeroWix = mountWingmanSettlement({ couponsQuery: { coupons: [{ id: 'cpn-u1', numberOfUsages: 0 }], totalResults: 1 } });
    expect(await settleEligibleWingmanReferrals({ now: P2_NOW })).toEqual({ inspectedCount: 0, issuedCount: 0, skippedCount: 0, failedCount: 0, emailFailedCount: 0, hasMore: false, issued: [], failed: [] });
    expect(zeroWix.callsFor('/ecom/v1/orders/search')).toHaveLength(0);

    mountWingmanSettlement({ couponsQuery: { coupons: [{ id: 'cpn-cap-batch', numberOfUsages: 12 }], totalResults: 1 }, ordersSearch: { orders: Array.from({ length: 12 }, (_, idx) => wingmanOrder(`ord-batch-${idx + 1}`, { contactId: `buyer-batch-${idx + 1}`, ref: `ref-batch-${idx + 1}`, ...settledDates })), metadata: { hasNext: false } }, contactById: (c) => ({ contact: { primaryInfo: { email: `${c.pathname.split('/').pop()}@pilots.test` } } }) });
    expect(await settleEligibleWingmanReferrals({ now: P2_NOW })).toMatchObject({ inspectedCount: 10, issuedCount: 10, hasMore: true });

    const starveWix = mountWingmanSettlement({
      inMemoryCms: capLedgerRows('ref-capped', WINGMAN_ANNUAL_CAP, '2026-08-01T10:00:00Z', 'ord-old-cap'),
      couponsQuery: { coupons: [{ id: 'cpn-starve', numberOfUsages: 12 }], totalResults: 1 },
      ordersSearch: { orders: [...Array.from({ length: 5 }, (_, i) => wingmanOrder(`ord-skip-cap-${i + 1}`, { contactId: `buyer-cap-${i + 1}`, ref: 'ref-capped', ...settledDates })), ...Array.from({ length: 5 }, (_, i) => wingmanOrder(`ord-skip-self-${i + 1}`, { contactId: `buyer-self-${i + 1}`, ref: `ref-self-${i + 1}`, email: `same-${i + 1}@pilots.test`, ...settledDates })), ...Array.from({ length: 2 }, (_, i) => wingmanOrder(`ord-eligible-after-skips-${i + 1}`, { contactId: `buyer-ok-${i + 1}`, ref: `ref-ok-${i + 1}`, email: `friend-ok-${i + 1}@pilots.test`, ...settledDates }))], metadata: { hasNext: false } },
      contactById: (c) => { const id = c.pathname.split('/').pop() ?? ''; const m = /^ref-self-(\d+)$/.exec(id); return { contact: { primaryInfo: { email: m ? `same-${m[1]}@pilots.test` : `${id}@pilots.test` } } }; },
    });
    expect(await settleEligibleWingmanReferrals({ now: P2_NOW })).toMatchObject({ inspectedCount: 12, issuedCount: 2, skippedCount: 10, hasMore: false });
    // Disabled cards are evicted in batch before the loop, so capped referrers trigger zero Contacts V4 lookups.
    expect(starveWix.callsFor('/contacts/v4/contacts/ref-capped')).toHaveLength(0);

    const batchWix = createWixMockRouter({ couponsQuery: { coupons: [...Array.from({ length: 52 }, (_, i) => ({ id: `cpn-u-${i + 1}`, numberOfUsages: 1 })), ...Array.from({ length: 10 }, (_, i) => ({ id: `cpn-i-${i + 1}`, numberOfUsages: 0 }))], totalResults: 62 }, ordersSearch: { orders: [{ id: 'ord-shared-dup', paymentStatus: 'PAID' }], metadata: { hasNext: false } } });
    expect(await searchUsedWingmanPaidOrders(mkReferralErr, { strict: true, sinceIso: '2026-06-01T00:00:00.000Z' })).toHaveLength(1);
    expect(batchWix.bodiesFor<{ search: { filter: { 'appliedDiscounts.coupon.id': { $hasSome: string[] } } } }>('/ecom/v1/orders/search').map((b) => b.search.filter['appliedDiscounts.coupon.id'].$hasSome.length)).toEqual([50, 2]);

    mountWingmanSettlement({ ordersSearch: { orders: [wingmanOrder('ord-c500', { contactId: 'f500', ref: 'ref-500', ...settledDates })], metadata: { hasNext: false } }, contactById: jsonResponse({ error: 'contacts outage' }, 500) });
    expect(await settleEligibleWingmanReferrals({ now: P2_NOW })).toMatchObject({ issuedCount: 0, failedCount: 1, failed: [{ orderId: 'ord-c500', referrerContactId: 'ref-500', status: 500 }] });
    createWixMockRouter({ couponsQuery: jsonResponse({ error: 'coupons down' }, 503) });
    await expect(queryUsedWingmanCouponIds(mkReferralErr, { strict: true })).rejects.toMatchObject({ status: 503 });
    errSpy.mockRestore();
  });

  it.each<readonly [string, WixMockRouterConfig, { code: string; status: number }]>([
    ['prior booking', { extendedBookings: [{ booking: { id: 'bk-prior-1', status: 'CONFIRMED' } }] }, { code: 'existing-customer', status: 409 }],
    ['bookings 500', { extendedBookings: jsonResponse({ error: 'bookings down' }, 500) }, { code: 'upstream', status: 503 }],
    ['coupon create 500', { couponsCreate: jsonResponse({ error: 'coupon err' }, 500) }, { code: 'upstream', status: 500 }],
    ['coupon create invalid JSON', { couponsCreate: () => new Response('not-json', { status: 200 }) }, { code: 'upstream', status: 502 }],
    ['coupon create 409', { couponsCreate: jsonResponse({ message: 'Conflict' }, 409) }, { code: 'existing-customer', status: 409 }],
    ['coupon duplicate 400', { couponsCreate: jsonResponse({ message: 'Duplicate coupon code already exists' }, 400) }, { code: 'existing-customer', status: 409 }],
    ['coupon already claimed', { couponsQuery: [{ id: 'cpn-already-claimed' }] }, { code: 'existing-customer', status: 409 }],
    ['contact labeled referred', { contactsQuery: [{ id: 'c-prev-phone', info: { labelKeys: { items: ['custom.wingman-referred'] } } }] }, { code: 'existing-customer', status: 409 }],
    ['contacts 500', { contactsQuery: jsonResponse({ error: 'contacts outage' }, 500) }, { code: 'upstream', status: 503 }],
    ['contacts timeout', { contactsQuery: () => Promise.reject(new DOMException('timed out', 'TimeoutError')) }, { code: 'upstream', status: 503 }],
    ['annual cap reached', { giftCardsGet: capGiftCards('contact-ref-2') }, { code: 'annual-cap', status: 409 }],
  ])('claimWingmanFriendCoupon rejects on %s', async (_label, over, expected) => {
    stubManagedWixEnv();
    resetWingmanReferralReadCacheForTests();
    const refContact = { contact: { primaryInfo: { email: 'Captain.Dana@gmail.com', phone: '+972501234567' } } };
    const code = await issueWingmanReferralCode({ contactId: 'contact-ref-2', memberId: 'member-ref-2', secret: REFERRAL_SECRET });
    const w = createWixMockRouter({ contactById: refContact, contactsQuery: [], extendedBookings: [], giftCardsGet: [], couponsQuery: [], ...over });
    await expect(claimWingmanFriendCoupon({ referralCode: code, friendEmail: 'fresh@pilots.test', friendPhone: '052-888-7777', secret: REFERRAL_SECRET, now: P2_NOW })).rejects.toMatchObject(expected);
    if (over.couponsQuery || over.giftCardsGet) expect(w.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(0);
  });

  it('covers SendGrid Wingman email, health check probes, MemberLedgerList, phase2/member 7-locale copy, and referral-contacts edge branches', async () => {
    const noopFetch = stubNoopFetch();
    vi.stubEnv('SENDGRID_API_KEY', '');
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'c@pilots.test', recipientName: 'Avi', code: 'GC-1', amountIls: 100, friendOrderId: 'o1' })).toBe(false);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    expect(await sendWingmanGiftCardEmail({ recipientEmail: '   ', code: 'GC-1', amountIls: 100, friendOrderId: 'o1' })).toBe(false);
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'c@pilots.test', code: '   ', amountIls: 100, friendOrderId: 'o1' })).toBe(false);
    expect(noopFetch).not.toHaveBeenCalled();

    vi.stubEnv('SENDGRID_FROM_EMAIL', 'ops@simdream.co.il');
    const wSg = createWixMockRouter({ routes: [{ match: 'api.sendgrid.com', handle: new Response(null, { status: 202 }) }] });
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', recipientName: 'Avi <Captain> & Co', code: 'GC-SAFE-9999', amountIls: 100, friendOrderId: 'ord-42', language: 'en' })).toBe(true);
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-NO-NAME', amountIls: 100, friendOrderId: 'ord-43', language: 'en' })).toBe(true);
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-HE-DEFAULT', amountIls: 100, friendOrderId: 'ord-45' })).toBe(true);
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-AR-RTL', amountIls: 100, friendOrderId: 'ord-46', language: 'ar' })).toBe(true);
    const payloads = wSg.bodiesFor<{ subject: string; content: Array<{ type: string; value: string }> }>('api.sendgrid.com');
    expect(payloads[0]!.content.find((c) => c.type === 'text/html')?.value).toContain('Hi Avi &lt;Captain&gt; &amp; Co,');
    expect(payloads[1]!.content.find((c) => c.type === 'text/plain')?.value).toContain('Hi Captain,');
    expect(payloads[2]!.subject).toContain('שובר מתנה');
    expect(payloads[2]!.content.find((c) => c.type === 'text/html')?.value).toContain('dir="rtl"');
    expect(payloads[2]!.content.find((c) => c.type === 'text/html')?.value).toContain('35f77f_6acfef1ded7443098d2035e164201508~mv2.png');
    expect(payloads[2]!.content.find((c) => c.type === 'text/html')?.value).toContain('35f77f_fd607f52fec8449887d21cf564022505~mv2.jpg');
    expect(payloads[2]!.content.find((c) => c.type === 'text/html')?.value).not.toMatch(/\bwix\b/i);
    expect(payloads[3]!.subject).toContain('بطاقة هدية');
    expect(payloads[3]!.content.find((c) => c.type === 'text/html')?.value).toContain('dir="rtl"');
    expect(payloads[3]!.content.find((c) => c.type === 'text/html')?.value).toContain('/ar/book');
    expect(payloads[3]!.content.find((c) => c.type === 'text/html')?.value).toContain('simdream.co.il/ar/book');
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-ORIG-1', amountIls: 100, friendOrderId: 'ord-47', language: 'en', siteOrigin: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com' })).toBe(true);
    expect(wSg.bodiesFor<{ content: Array<{ type: string; value: string }> }>('api.sendgrid.com')[4]!.content.find((c) => c.type === 'text/html')?.value).toContain('headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/en/book');
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    createWixMockRouter({ routes: [{ match: 'api.sendgrid.com', handle: new Response('upstream failure', { status: 500 }) }] });
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-FAIL-500', amountIls: 100, friendOrderId: 'ord-44' })).toBe(false);
    expect(JSON.stringify(errSpy.mock.calls)).not.toMatch(/GC-FAIL-500|pilot@example\.test/);

    // Health check
    clearEnv(['WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']);
    vi.stubEnv('WIX_LOYALTY_ENABLED', 'true');
    expect((await runWixLoyaltyHealthCheck(P2_NOW)).ok).toBe(false);
    stubManagedWixEnv();
    createWixMockRouter({ oauthToken: jsonResponse({ error: 'bad_client' }, 401) });
    expect((await runWixLoyaltyHealthCheck(P2_NOW)).probes.loyaltyProgram).toMatchObject({ ok: false, status: 401 });
    resetManagedWixAppAuthForTests();
    createWixMockRouter({ oauthToken: () => { throw new DOMException('aborted', 'TimeoutError'); } });
    expect(Object.values((await runWixLoyaltyHealthCheck(P2_NOW)).probes).every((p) => p.status === 504)).toBe(true);

    const cron = 'test-cron-secret-0000000000000000'; const tok = 'test-oauth-access-token-0000';
    resetManagedWixAppAuthForTests();
    stubManagedWixEnv({ WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: cron, WIX_LOYALTY_REFERRAL_SECRET: REFERRAL_SECRET, SENDGRID_API_KEY: 'SG.test-key-for-unit-tests' });
    let accCalls = 0; let cpnProbeCalls = 0;
    healthRouter({
      oauthToken: tok,
      loyaltyAccount: () => (++accCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : { loyaltyAccounts: [] }),
      couponsQuery: () => (++cpnProbeCalls === 1 ? jsonResponse({ error: 'transient' }, 502) : { coupons: [] }),
    });
    const healthy = await runWixLoyaltyHealthCheck(P2_NOW);
    expect(healthy.ok).toBe(true);
    expect(accCalls).toBe(2);
    expect(cpnProbeCalls).toBe(2);
    expect(Object.keys(healthy.probes).sort()).toEqual([
      'bookingsReader', 'contacts', 'coupons', 'ecomOrders', 'giftCards', 'loyaltyAccounts', 'loyaltyProgram', 'loyaltyRewards', 'pricingPlans', 'promoLedger',
    ]);
    expect(healthy.config).toMatchObject({ wixNativeEmailConfigured: true, sendgridFallbackConfigured: true, cliWebhookSecretConfigured: false, referralSecretConfigured: true });
    for (const s of [cron, tok, 'managed-client-secret', 'SG.test-key-for-unit-tests', REFERRAL_SECRET]) expect(JSON.stringify(healthy)).not.toContain(s);

    resetManagedWixAppAuthForTests();
    healthRouter({ loyaltyProgram: { loyaltyProgram: { name: 'SimDream Flight Credits' } } });
    expect((await runWixLoyaltyHealthCheck(P2_NOW)).ok).toBe(false);
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    resetManagedWixAppAuthForTests();
    healthRouter();
    expect((await runWixLoyaltyHealthCheck(P2_NOW)).ok).toBe(false);
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);

    resetManagedWixAppAuthForTests();
    healthRouter({ oauthToken: tok, loyaltyRewards: jsonResponse({ error: 'rewards-forbidden' }, 403), giftCardsQuery: jsonResponse({ error: 'gc-forbidden' }, 403), ordersSearch: jsonResponse({ error: 'orders-500' }, 500) });
    const deg = await runWixLoyaltyHealthCheck(P2_NOW);
    expect(deg.ok).toBe(false);
    expect(deg.probes.loyaltyRewards).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
    expect(JSON.stringify(deg)).not.toMatch(/rewards-forbidden|gc-forbidden|orders-500/);

    resetManagedWixAppAuthForTests();
    healthRouter({ loyaltyProgram: { loyaltyProgram: { name: 'SimDream Flight Credits', status: 'PAUSED' } } });
    expect((await runWixLoyaltyHealthCheck(P2_NOW)).ok).toBe(false);

    resetManagedWixAppAuthForTests();
    let oauthCalls = 0;
    healthRouter({ oauthToken: () => (++oauthCalls === 1 ? { access_token: 'tok-initial', expires_in: 3600 } : jsonResponse({ error: 'revoked' }, 403)), contactsQuery: () => { throw new DOMException('probe timed out', 'TimeoutError'); }, giftCardsQuery: () => { throw new Error('ECONNRESET'); }, ordersSearch: jsonResponse({ error: 'expired' }, 401) });
    const probeErrs = await runWixLoyaltyHealthCheck(P2_NOW);
    expect(probeErrs.probes.contacts).toEqual({ ok: false, status: 504, detail: 'Upstream read timed out.' });
    expect(probeErrs.probes.giftCards).toEqual({ ok: false, status: 502, detail: 'Upstream request failed.' });
    expect(probeErrs.probes.ecomOrders).toEqual({ ok: false, status: 403, detail: 'Wix OAuth refresh failed.' });

    // MemberLedgerList + 7-locale member & phase2 copy
    expect(stripInternalLedgerTags('Crew Club checkout hold (pkg-captain-60 2026-11-15) [hold:abc12345]')).toBe('Crew Club checkout hold (pkg-captain-60 2026-11-15)');
    expect(stripInternalLedgerTags('Hold release [HOLD-RELEASE:abc12345] [wingman-gc:ord-9] [ref:contact-7]')).toBe('Hold release');
    expect(stripInternalLedgerTags('  [hold:only-tag]  ')).toBe('');
    expect(stripInternalLedgerTags('Boeing 737 MAX flight (60m) [LLBG-LOWI]')).toBe('Boeing 737 MAX flight (60m) [LLBG-LOWI]');
    expect(renderToStaticMarkup(React.createElement(MemberLedgerList, { transactions: [], language: 'en' }))).toContain('data-crew-club-ledger-empty');
    const txs = [{ id: 'tx-1', type: 'EARN' as const, amountIls: 120, description: 'Captain 60m flight [wingman-gc:ord-1] [ref:c-1]', createdAt: '2026-11-10T10:00:00.000Z' }, { id: 'tx-2', type: 'REDEEM' as const, amountIls: 60, description: 'Crew Club checkout hold [hold:deadbeef]', createdAt: '2026-11-09T10:00:00.000Z' }, { id: 'tx-3', type: 'ADJUST' as const, amountIls: 60, description: '[hold-release:deadbeef]', createdAt: '2026-11-08T10:00:00.000Z' }, ...Array.from({ length: 7 }, (_, i) => ({ id: `tx-e-${i}`, type: 'EARN' as const, amountIls: 30, description: `Flight ${i + 4}`, createdAt: `2026-10-0${i + 1}T10:00:00.000Z` }))];
    const html = renderToStaticMarkup(React.createElement(MemberLedgerList, { transactions: txs, language: 'he' }));
    expect(html.match(/data-crew-club-ledger-row/g)).toHaveLength(8);
    expect(html).not.toMatch(/\[wingman-gc:|\[ref:|\[hold:|\[hold-release:/);
    for (const t of ['Captain 60m flight', CREW_CLUB_PHASE2_COPY_HE.ledger.typeAdjust, '+120 נק׳', '-60 נק׳']) expect(html.replace(/<[^>]+>/g, '')).toContain(t);

    const enP2Keys = collectStrings(CREW_CLUB_PHASE2_COPY.en).map(([p]) => p);
    for (const locale of ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'] as Language[]) {
      const mCopy = resolveNamespaceCopy('crew-club-member', locale);
      expect(collectStrings(mCopy, locale).filter(([, text]) => text.trim() === '')).toEqual([]);
      expect(mCopy.dashboard.convertPlanCta).toContain('{amount}');
      expect(mCopy.dashboard.convertTierCta).toContain('{amount}');
      const p2 = resolveNamespaceCopy('crew-club-phase2', locale);
      expect(collectStrings(p2).map(([p]) => p)).toEqual(enP2Keys);
      const c = p2.referralClaim;
      expect([resolveReferralClaim409Message('self-referral', c), resolveReferralClaim409Message('existing-customer', c), resolveReferralClaim409Message('annual-cap', c), resolveReferralClaim409Message('unknown', c), resolveReferralClaim409Message(undefined, c)]).toEqual([c.errorSelfReferral, c.errorExistingCustomer, c.errorAnnualCap, c.errorSelfOrExisting, c.errorSelfOrExisting]);
    }
    expect(resolveNamespaceCopy('crew-club-member', 'xx' as Language)).toEqual(CREW_CLUB_MEMBER_COPY.en);
    expect(resolveNamespaceCopy('crew-club-phase2', 'xx' as Language)).toBe(CREW_CLUB_PHASE2_COPY.en);

    // loyalty-referral-contacts edge branches
    createWixMockRouter({ routes: [{ match: '/contacts/c-ok/labels', method: 'POST', handle: {} }, { match: '/contacts/c-fail/labels', method: 'POST', handle: jsonResponse({ error: 'denied' }, 500) }, { match: '/contacts/c-throw/labels', method: 'POST', handle: () => { throw new Error('network down'); } }] });
    expect([await attachWixContactLabel('c-ok', 'custom.wingman-referred'), await attachWixContactLabel('c-fail', 'custom.wingman-referred'), await attachWixContactLabel('c-throw', 'custom.wingman-referred')]).toEqual([true, false, false]);
    expect(await findOrCreateWixContactLabelKey('   ')).toBeNull();
    createWixMockRouter({ routes: [{ match: '/contacts/v4/labels', method: 'POST', handle: () => { throw new Error('boom'); } }] });
    expect(await findOrCreateWixContactLabelKey('Transient Label')).toBeNull();

    const phoneWix = createWixMockRouter({ contactsQuery: [{ id: 'c-phone-1', info: { labelKeys: { items: ['custom.Wingman-Referred'] } } }, { _id: 'c-phone-1', info: {} }] });
    expect(await findWixReferralContactsByPhone([])).toEqual({ contactIds: [], hasWingmanReferredLabel: false });
    expect(await findWixReferralContactsByPhone([''])).toEqual({ contactIds: [], hasWingmanReferredLabel: false });
    expect(await findWixReferralContactsByPhone(['+972501234567'])).toEqual({ contactIds: ['c-phone-1'], hasWingmanReferredLabel: true });
    expect(await findWixReferralContactsByPhone(['0501234567'])).toEqual({ contactIds: ['c-phone-1'], hasWingmanReferredLabel: true });
    expect(phoneWix.bodiesFor<{ query: { filter: unknown } }>('/contacts/v4/contacts/query').map((b) => b.query.filter)).toEqual([{ 'info.phones.e164Phone': { $eq: '+972501234567' } }, { 'info.phones.phone': { $eq: '0501234567' } }]);

    for (const status of [400, 403] as const) {
      resetLoyaltyTestCaches();
      let createAttempts = 0;
      const retryWix = createWixMockRouter({ contactsQuery: [], routes: [{ match: '/contacts/v4/labels', method: 'POST', handle: { label: { key: 'custom.wingman-referred' } } }], contactCreate: () => (++createAttempts === 1 ? jsonResponse({ error: 'label forbidden' }, status) : { contact: { id: `c-retried-${status}` } }) });
      expect(await upsertWixWingmanFriendContact({ friendEmail: `friend-${status}@example.com`, friendPhone: '050-987-6543', friendName: 'Dana Friend' })).toEqual({ contactId: `c-retried-${status}`, created: true, labeled: false });
      expect(retryWix.bodiesFor<{ info: { labelKeys?: unknown } }>(/\/contacts\/v4\/contacts$/, 'POST')[1]?.info.labelKeys).toBeUndefined();
    }
    errSpy.mockRestore();
  });
});

describe('Pricing claims, Burn Path #3 upgrades, guest benefits, client claim cache & claim route rollback', () => {
  const priceBooking = (serviceId: string, startDate: string, token: string, contactDetails: WixPricingContactDetails | null = PILOT_CONTACT, extra: Partial<Parameters<typeof calculateWixBookingPrice>[1]> = {}) =>
    calculateWixBookingPrice({ bookedEntity: { slot: { serviceId, startDate, timezone: 'Asia/Jerusalem' } }, additionalFields: [{ id: CLAIM_FIELD_ID, value: token }], ...(contactDetails ? { contactDetails } : {}) }, { config: CONFIG, now: NOW, ...extra });

  it('validates fixed-shekel/loyalty/birthday claim tokens and rejects tampered, expired, or malformed payloads', async () => {
    const legacy = await issuePromotionClaim({ promoKind: 'birthday', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-13', birthdayMonth: 11, birthdayDay: 25, discountPercent: 10, identityKeys: ['pilot-identity-key'], secret: SECRET, now: NOW });
    await expect(verifyPromotionClaim(legacy, SECRET, NOW)).resolves.toMatchObject({ v: 1, packageId: 'pkg-captain-60', birthdayMonthDay: '11-25', promoKind: 'birthday', discountPercent: 10 });

    const keys = await birthdayClaimIdentityKeys({ email: 'captain@example.com' }, SECRET);
    const tokHold = await issuePromotionClaim({ promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', discountIls: 150, holdId: 'hold-abc123', identityKeys: keys, secret: SECRET, now: NOW });
    await expect(verifyPromotionClaim(tokHold, SECRET, NOW)).resolves.toMatchObject({ promoKind: 'loyalty', discountIls: 150, holdId: 'hold-abc123' });
    await expect(verifyPromotionClaim(`${tokHold}x`, SECRET, NOW)).resolves.toBeNull();
    await expect(verifyPromotionClaim(tokHold, SECRET, new Date('2026-11-01T12:11:00.000Z'))).resolves.toBeNull();
    expect((await verifyPromotionClaim(await issuePromotionClaim({ promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', discountIls: 25, identityKeys: keys, secret: SECRET, now: NOW }), SECRET, NOW))?.holdId).toBeUndefined();

    const base = { promoKind: 'loyalty' as const, packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', secret: SECRET, now: NOW };
    for (const bad of [{ ...base, discountIls: 100, identityKeys: [] }, { ...base, discountIls: 100, identityKeys: [''] }, { ...base, discountIls: 24, identityKeys: keys }, { ...base, discountIls: 5001, identityKeys: keys }, { ...base, discountIls: 50.5, identityKeys: keys }, { ...base, discountIls: 100, discountPercent: 10, identityKeys: keys }, { ...base, promoKind: 'prepaid', identityKeys: keys }, { ...base, discountPercent: 10, identityKeys: keys }]) {
      await expect(issuePromotionClaim(bad as unknown as IssuePromotionClaimInput)).rejects.toThrow(RangeError);
    }

    const exp = Math.floor(NOW.getTime() / 1_000) + 600;
    for (const payload of [{ v: 1, p: 'pkg-captain-60', s: CAPTAIN_60_SERVICE_ID, f: '2026-11-15', e: exp, b: '11-15', k: 'birthday', c: 100, i: keys }, { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60_SERVICE_ID, f: '2026-11-15', e: exp, b: '11-15', k: 'birthday', h: 'h1', i: keys }, { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60_SERVICE_ID, f: '2026-11-15', e: exp, k: 'prepaid', c: 100, i: keys }, { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60_SERVICE_ID, f: '2026-11-15', e: exp, k: 'prepaid', h: 'h1' }, { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60_SERVICE_ID, f: '2026-11-15', e: exp, k: 'loyalty', c: 100, d: 10, i: keys }, { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60_SERVICE_ID, f: '2026-11-15', e: exp, k: 'loyalty', c: 100 }]) {
      await expect(verifyPromotionClaim(await signRawClaimPayload(payload, SECRET), SECRET, NOW)).resolves.toBeNull();
    }

    const parseSpy = vi.spyOn(JSON, 'parse');
    await expect(verifyPromotionClaim(`${Buffer.from('{{{bad', 'utf8').toString('base64url')}.${Buffer.from('0'.repeat(32), 'utf8').toString('base64url')}`, SECRET, NOW)).resolves.toBeNull();
    expect(parseSpy).not.toHaveBeenCalled();
    parseSpy.mockRestore();
  });

  it('prices capped loyalty claims, ignores mismatched contacts, and blocks coupon stacking', async () => {
    stubManagedWixEnv();
    createWixMockRouter({ extendedBookings: [] });
    for (const [packageId, serviceId, flightDate, startDate, discountIls, expectedPrice, expectedDiscount] of [
      ['pkg-captain-60', CAPTAIN_60_SERVICE_ID, '2026-11-15', '2026-11-15T09:00:00.000Z', 300, 390, 300],
      ['pkg-captain-60', CAPTAIN_60_SERVICE_ID, '2026-11-15', '2026-11-15T09:00:00.000Z', 400, 390, 300],
      ['pkg-grand-120', GRAND_120_SERVICE_ID, '2026-11-15', '2026-11-15T09:00:00.000Z', 600, 900, 300],
      ['pkg-captain-60', CAPTAIN_60_SERVICE_ID, '2026-11-18', '2026-11-18T17:00:00.000Z', 300, 483, 207],
      ['pkg-pro-60', PRO_60_SERVICE_ID, '2026-11-15', '2026-11-15T09:00:00.000Z', 200, 750, 200],
      ['pkg-fear-of-flying-90', FOF_90_SERVICE_ID, '2026-11-15', '2026-11-15T09:00:00.000Z', 150, 540, 150],
    ] as const) {
      const claim = await issueWixLoyaltyPricingClaimToken({ packageId, serviceId, flightDate, discountIls, holdId: 'hold-cap', identityContacts: [{ email: '  ' }, { email: 'captain@example.com', phone: '050-1234567' }], config: CONFIG, now: NOW });
      await expect(priceBooking(serviceId, startDate, claim.token)).resolves.toEqual({ ok: true, calculatedPrice: expectedPrice, birthdayApplied: false, discountApplied: true, discountPercent: 0, discountIls: expectedDiscount, promoKind: 'loyalty' });
    }
    const promoClaim = await issueWixLoyaltyPricingClaimToken({ packageId: 'pkg-promo-45', serviceId: PROMO_45_SERVICE_ID, flightDate: '2026-11-15', discountIls: 100, identityContacts: [{ email: 'captain@example.com' }], config: CONFIG, now: NOW });
    await expect(priceBooking(PROMO_45_SERVICE_ID, '2026-11-15T09:00:00.000Z', promoClaim.token)).resolves.toMatchObject({ calculatedPrice: 490, discountApplied: false });

    const emailDigest = await signHmacHex('email:captain@example.com', SECRET);
    const claimToken = await issuePromotionClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', promoKind: 'loyalty', discountIls: 150, identityKeys: [emailDigest], secret: SECRET, now: NOW });
    await expect(priceBooking(CAPTAIN_60_SERVICE_ID, '2026-11-15T09:00:00.000Z', claimToken, { email: '  CAPTAIN@Example.com ' })).resolves.toMatchObject({ calculatedPrice: 540, discountApplied: true, discountIls: 150 });
    for (const c of [{ email: 'other@example.com' }, null]) await expect(priceBooking(CAPTAIN_60_SERVICE_ID, '2026-11-15T09:00:00.000Z', claimToken, c)).resolves.toMatchObject({ calculatedPrice: 690, discountApplied: false });
    expect(evaluateBirthdayCouponViolations({ validationInfo: { cart: { appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'CREW-ABCDEFGH' } }], lineItems: [{ catalogReference: { options: { bookingAdditionalFields: [{ id: CLAIM_FIELD_ID, value: claimToken }] } } }] } } }, { claimFieldId: CLAIM_FIELD_ID }).violations).toEqual([{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } }, description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION }]);
    expect(evaluateBirthdayCouponViolations({ validationInfo: { cart: { lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: claimToken }] }] } } }, { claimFieldId: CLAIM_FIELD_ID }).violations).toEqual([]);
  });

  it('validates Burn Path #3 upgrade claims and restores 900 pts on reversal', async () => {
    stubManagedWixEnv();
    const refKeys = await birthdayClaimIdentityKeys(PILOT_CONTACT, REFERRAL_SECRET);
    const upgTok = await mkLoyaltyClaim({ holdId: 'hold-upg-1', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15', discountIls: 160, upgradeId: 'offpeak_plus_30m', identityKeys: refKeys, secret: REFERRAL_SECRET, now: P2_NOW, ttlSeconds: 600 });
    expect(await verifyPromotionClaim(upgTok, REFERRAL_SECRET, P2_NOW)).toMatchObject({ promoKind: 'loyalty', discountIls: 160, upgradeId: 'offpeak_plus_30m' });
    const uBase = { v: 1, p: 'pkg-ultimate-90', s: ULTIMATE_90_SERVICE_ID, f: '2026-11-15', e: Math.floor(P2_NOW.getTime() / 1_000) + 600, i: refKeys };
    for (const p of [{ ...uBase, b: '11-15', k: 'birthday', d: 15, u: 'offpeak_plus_30m' }, { ...uBase, k: 'prepaid', d: 0, u: 'extra_jumpseat' }, { ...uBase, k: 'loyalty', d: 10, u: 'offpeak_module' }, { ...uBase, k: 'loyalty', c: 160, u: 'made_up_upgrade' }]) expect(await verifyPromotionClaim(await signRawClaimPayload(p, REFERRAL_SECRET), REFERRAL_SECRET, P2_NOW)).toBeNull();

    const expiredUpg = await mkLoyaltyClaim({ holdId: 'hold-upg-rev', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15', discountIls: 160, upgradeId: 'offpeak_plus_30m', identityKeys: refKeys, secret: REFERRAL_SECRET, now: new Date(P2_NOW.getTime() - 3_600_000) });
    expect((await verifyPromotionClaimForSettlement(expiredUpg, REFERRAL_SECRET))?.upgradeId).toBe('offpeak_plus_30m');
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-upg', contactId: 'contact-upg', revision: 1, balance: 40 }), loyaltyTransactions: [], adjustPoints: (c) => ({ account: { id: 'acc-upg', revision: 2, points: { balance: 40 + (c.body as { amount: number }).amount } } }) });
    expect(await reverseOrderLoyalty(makeOrderEvent({ orderId: 'ord-upg-c1', eventType: 'order_canceled', contactId: 'contact-upg', lineItems: [{ packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, quantity: 1, priceIls: 690, claimToken: expiredUpg }] }), { claimSecret: REFERRAL_SECRET, now: P2_NOW })).toEqual({ action: 'reversed', restoredIls: 900, revokedIls: 0, newBalanceIls: 940 });
  });

  it('checks guest loyalty benefits without leaking PII or querying unused resources', async () => {
    stubManagedWixEnv();
    expect(await checkGuestLoyaltyBenefits({ email: '  ', phone: '' }, P2_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
    const wEmail = createWixMockRouter({ contactsQuery: [{ id: 'c-email-1' }], loyaltyAccount: makeLoyaltyAccount({ id: 'acc-1', contactId: 'c-email-1', memberId: 'm-email-1', tier: { name: 'First Officer' }, balance: 690, earned: 1690 }), loyaltyCouponsQuery: [{ id: 'lc-used', status: 'APPLIED', couponReference: { code: 'SECRET-USED' } }, { id: 'lc-active', status: 'ACTIVE', couponReference: { code: 'SECRET-LIVE' } }] });
    const gbRes = await checkGuestLoyaltyBenefits({ email: '  Pilot@Example.COM ', phone: '050-123-4567' }, P2_NOW);
    expect(gbRes).toEqual({ hasBenefits: true, benefitKinds: ['points', 'vouchers', 'rank_perks'] });
    expect(JSON.stringify(gbRes)).not.toMatch(/SECRET-LIVE|c-email-1|690/);
    expect(wEmail.calls.filter((c) => !c.url.endsWith('/oauth2/token'))).toHaveLength(3);
    expect(wEmail.bodiesFor<{ query: { filter: unknown } }>('/loyalty-coupons/v1/coupons/query')[0]?.query.filter).toEqual({ memberId: { $eq: 'm-email-1' } });

    const wPhone = createWixMockRouter({ contactsQuery: [{ id: 'c-vet' }], loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'c-vet', memberId: 'm-vet', balance: 0, earned: 1500 }), loyaltyCouponsQuery: [{ id: 'lc-arch', status: 'ARCHIVED', couponReference: { code: 'OLD' } }] });
    expect(await checkGuestLoyaltyBenefits({ phone: '050-123-4567' }, P2_NOW)).toEqual({ hasBenefits: true, benefitKinds: ['rank_perks'] });
    expect(wPhone.bodiesFor<{ query: { filter: unknown } }>('/contacts/v4/contacts/query')[0]?.query.filter).toEqual({
      $or: [
        { 'info.phones.e164Phone': { $eq: '+972501234567' } },
        { 'info.phones.phone': { $in: ['050-123-4567', '0501234567', '972501234567'] } },
      ],
    });

    createWixMockRouter({ contactsQuery: [{ id: 'c-tp' }], loyaltyAccount: makeLoyaltyAccount({ id: 'acc-tp', contactId: 'c-tp', tier: { id: 'tier-fo', points: 1800 }, balance: 0, earned: 0 }), loyaltyCouponsQuery: [] });
    expect(await checkGuestLoyaltyBenefits({ email: 'tierpts@example.com' }, P2_NOW)).toEqual({ hasBenefits: true, benefitKinds: ['rank_perks'] });
    const wCap = createWixMockRouter({ contactsQuery: [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }], loyaltyAccount: null });
    expect(await checkGuestLoyaltyBenefits({ email: 'many@example.com' }, P2_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
    expect(wCap.bodiesFor<{ query: { filter: { contactId: { $eq: string } } } }>('/loyalty-accounts/v1/accounts/query').map((b) => b.query.filter.contactId.$eq)).toEqual(['c1']);
    vi.stubEnv('WIX_CLIENT_ID', '');
    expect(await checkGuestLoyaltyBenefits({ email: 'pilot@example.com' }, P2_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
    stubManagedWixEnv();
    stubNoopFetch().mockRejectedValue(new Error('network down'));
    expect(await checkGuestLoyaltyBenefits({ email: 'err@example.com' }, P2_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
  });

  it('caches client loyalty pricing claims by selection, clears on demand, and handles errors', async () => {
    const BASE_IN = { packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', redeemIls: 150, pilotEmail: ' Captain@Example.com ', pilotPhone: ' 050-1234567 ' };
    await expect(requestWixLoyaltyPricingClaim({ ...BASE_IN, pilotEmail: 'not-an-email' }, 'tok', 'Fallback')).rejects.toBeInstanceOf(WixBirthdayClaimContactError);
    for (const bad of [jsonResponse({ error: 'conflict' }, 409), new Response('not json', { status: 200 }), jsonResponse('primitive', 200), jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID }, 200)]) {
      createWixMockRouter({ routes: [{ match: '/api/wix/loyalty/claim', handle: () => bad }] });
      await expect(requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).rejects.toThrow('Fallback msg');
    }

    let nowMs = Date.parse('2026-11-15T10:00:00.000Z');
    vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    let seq = 0;
    const cacheWix = createWixMockRouter({ routes: [{ match: '/api/wix/loyalty/claim', handle: (c) => { const b = c.body as { redeemIls?: number; upgradeId?: string; phone?: string }; if (!b.phone && !b.upgradeId) return { applied: false }; return { applied: true, fieldId: CLAIM_FIELD_ID, token: `signed.token.${++seq}`, discountIls: b.upgradeId ? 90 : (b.redeemIls ?? 150), ...(b.upgradeId ? { creditsChargedIls: 110, upgradeId: b.upgradeId, remainingBalanceIls: 90 } : {}) }; } }] });
    const first = await requestWixLoyaltyPricingClaim(BASE_IN, 'member-access-token', 'Fallback');
    expect(await requestWixLoyaltyPricingClaim({ ...BASE_IN, pilotEmail: 'captain@example.com', pilotPhone: '050-1234567' }, 'member-access-token', 'Fallback')).toEqual(first);
    expect(cacheWix.calls).toHaveLength(1);
    expect((await requestWixLoyaltyPricingClaim({ ...BASE_IN, redeemIls: 200 }, 'tok', 'Fallback'))?.token).toBe('signed.token.2');
    const upgBase = { packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'extra_jumpseat' as const, pilotEmail: 'captain@example.com', pilotPhone: '050-1234567' };
    const upgA = await requestWixLoyaltyPricingClaim({ ...upgBase, selectedAddonIds: ['addon-extra-seat', 'addon-cold-dark'] }, 'tok', 'Fallback');
    expect(await requestWixLoyaltyPricingClaim({ ...upgBase, selectedAddonIds: ['addon-cold-dark', 'addon-extra-seat'] }, 'tok', 'Fallback')).toEqual(upgA);
    expect((await requestWixLoyaltyPricingClaim({ ...upgBase, selectedAddonIds: ['addon-extra-seat'] }, 'tok', 'Fallback'))?.token).toBe('signed.token.4');
    clearWixLoyaltyClaimCache();
    expect((await requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback'))?.token).toBe('signed.token.5');
    nowMs += LOYALTY_CLAIM_REUSE_MS;
    expect((await requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback'))?.token).toBe('signed.token.6');
    expect(await requestWixLoyaltyPricingClaim({ ...BASE_IN, pilotPhone: '   ' }, 'tok', 'Fallback')).toBeNull();

    clearWixLoyaltyClaimCache();
    stubNoopFetch().mockResolvedValueOnce(jsonResponse({ error: '503' }, 503)).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(jsonResponse({ applied: false })).mockResolvedValueOnce(jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID, token: 'recovered', discountIls: 150 }));
    await expect(requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).rejects.toThrow('Fallback msg');
    await expect(requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).rejects.toThrow('offline');
    await expect(requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).resolves.toBeNull();
    const ok = await requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg');
    expect(await requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).toEqual(ok);
  });

  it.each([
    { label: 'offpeak_plus_30m off-peak 90m', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: true, discountIls: 200 } },
    { label: 'offpeak_plus_30m peak rejected', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 890, discountApplied: false } },
    { label: 'offpeak_plus_30m wrong pkg rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'extra_jumpseat peak with addon', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 90, upgradeId: 'extra_jumpseat' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] }], expected: { calculatedPrice: 600, discountApplied: true, discountIls: 90 } },
    { label: 'extra_jumpseat without addon rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 90, upgradeId: 'extra_jumpseat' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'offpeak_module off-peak with native addon', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark']!.id }], expected: { calculatedPrice: 490, discountApplied: true, discountIls: 200 } },
    { label: 'offpeak_module wrong addon rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] }], expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'offpeak_module peak rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-cold-dark'] }], expected: { calculatedPrice: 690, discountApplied: false } },
  ])('prices Burn Path #3 upgrade: $label', async ({ packageId, serviceId, flightDate, startDate, discountIls, upgradeId, bookedAddOns, expected }) => {
    stubManagedWixEnv();
    createWixMockRouter({ extendedBookings: [] });
    const claim = await issueWixLoyaltyPricingClaimToken({ packageId, serviceId, flightDate, discountIls, holdId: `h-${upgradeId}`, upgradeId, identityContacts: [PILOT_CONTACT], config: REF_CONFIG, now: P2_NOW });
    expect(await calculateWixBookingPrice({ bookedEntity: { slot: { serviceId, startDate } }, ...(bookedAddOns ? { bookedAddOns } : {}), additionalFields: [{ id: CLAIM_FIELD_ID, value: claim.token }], contactDetails: PILOT_CONTACT }, { config: REF_CONFIG, now: P2_NOW })).toEqual({ ok: true, birthdayApplied: false, discountPercent: 0, promoKind: 'loyalty', ...expected });
  });

  it('POST /api/wix/loyalty/claim handles rollback 409 retry and rejects past/beyond-horizon flightDate with 400', async () => {
    async function withClaimRouteMocks(opts: { memberId: string; pricingMock: Record<string, unknown>; loyaltyMock: () => Promise<Record<string, unknown>> }, run: (POST: (req: Request) => Promise<Response>) => Promise<void>) {
      vi.resetModules();
      const mocked = ['@/lib/security/same-origin', '@/lib/security/throttle', '@/lib/auth/request-auth', '@/lib/wix/loyalty-config', '@/lib/wix/birthday-pricing-server', '@/lib/wix/loyalty'];
      vi.doMock('@/lib/security/same-origin', () => ({ rejectCrossOrigin: () => null }));
      vi.doMock('@/lib/security/throttle', async (o) => ({ ...(await o<typeof import('@/lib/security/throttle')>()), throttleRequest: vi.fn().mockResolvedValue(null) }));
      vi.doMock('@/lib/auth/request-auth', async (o) => {
        const a = await o<typeof import('@/lib/auth/request-auth')>();
        const reqAuth = vi.fn().mockResolvedValue({ id: opts.memberId, email: 'captain@example.com', emailVerified: true, contactId: `contact-${opts.memberId}`, provider: 'wix' as const });
        return { ...a, requireAuthenticatedUser: reqAuth, requireVerifiedMember: (r: Request, m: Parameters<typeof a.requireVerifiedMember>[1]) => a.requireVerifiedMember(r, m, reqAuth) };
      });
      vi.doMock('@/lib/wix/loyalty-config', () => ({ isWixLoyaltyFlagEnabled: () => true }));
      vi.doMock('@/lib/wix/birthday-pricing-server', () => ({ getWixBirthdayPricingProviderConfig: () => CONFIG, ...opts.pricingMock }));
      vi.doMock('@/lib/wix/loyalty', opts.loyaltyMock);
      try { await run((await import('@/app/api/wix/loyalty/claim/route')).POST); }
      finally { for (const m of mocked) vi.doUnmock(m); vi.resetModules(); }
    }

    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const adjustCalls: Array<Record<string, unknown>> = [];
    class MockErr extends Error { constructor(m: string, readonly status?: number) { super(m); } }
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await withClaimRouteMocks({
        memberId: 'mem-rb-409', pricingMock: { issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValue(new Error('mint failed')) },
        loyaltyMock: async () => ({
          WixLoyaltyUpstreamError: MockErr, ensureWixLoyaltyAccountRevision: async (_id: string, rev?: string) => rev,
          formatTaggedLoyaltyDescription: (p: string, t: string) => `${p} ${t}`,
          getWixLoyaltyAccountByContactId: vi.fn().mockResolvedValue({ accountId: 'acc-rb-409', contactId: 'contact-mem-rb-409', balanceIls: 3000, totalEarnedIls: 3000, revision: '4', lastActivityAt: null, transactions: [] }),
          adjustWixLoyaltyPoints: vi.fn(async (input: Record<string, unknown>) => { adjustCalls.push(input); if (adjustCalls.length === 1) return { newBalanceIls: 1500, revision: '5' }; if (adjustCalls.length === 2) throw new MockErr('stale revision', 409); return { newBalanceIls: 3000, revision: '7' }; }),
        }),
      }, async (POST) => {
        expect((await POST(new Request('https://simdream.co.il/api/wix/loyalty/claim', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' }, body: JSON.stringify({ packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', email: 'captain@example.com', redeemIls: 150 }) }))).status).toBe(503);
        expect(adjustCalls).toHaveLength(3);
        expect(adjustCalls[2]).not.toHaveProperty('revision');
      });
    } finally { vi.useRealTimers(); }

    const fetchSpy = stubNoopFetch();
    const getAccountSpy = vi.fn();
    await withClaimRouteMocks({ memberId: 'mem-horizon', pricingMock: { issueWixLoyaltyPricingClaimToken: vi.fn() }, loyaltyMock: async () => ({ ...(await vi.importActual<typeof import('@/lib/wix/loyalty')>('@/lib/wix/loyalty')), getWixLoyaltyAccountByContactId: getAccountSpy }) }, async (POST) => {
      for (const flightDate of ['2020-01-01', '2099-01-01']) {
        expect((await POST(new Request('https://simdream.co.il/api/wix/loyalty/claim', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' }, body: JSON.stringify({ packageId: 'pkg-captain-60', flightDate, startTime: '11:00', email: 'captain@example.com', redeemIls: 150 }) }))).status).toBe(400);
      }
      expect(getAccountSpy).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  it('#10, #11, #19c: caps pending Wingman coupons per referrer, fixes payout cache/eviction/disabled-card/pagination/deadlines, and aligns couponRank', async () => {
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });

    // #10: 25 active unredeemed coupons for the referrer blocks minting a 26th with 409 annual-cap
    const spamRefCode = await issueWingmanReferralCode({ contactId: 'contact-spam-ref', memberId: 'mem-spam', secret: REFERRAL_SECRET });
    const spamWix = createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'spam.ref@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [],
      extendedBookings: [],
      giftCardsGet: [],
      couponsQuery: (c) => {
        const filter = JSON.parse((c.body as { query: { filter: string } }).query.filter) as Record<string, unknown>;
        if ('specification.name' in filter) {
          return {
            coupons: [
              ...Array.from({ length: 25 }, (_, i) => ({ id: `cpn-pending-${i}`, numberOfUsages: 0, specification: { active: true } })),
              { id: 'cpn-used-ignored', numberOfUsages: 1, specification: { active: true } },
            ],
          };
        }
        return { coupons: [] };
      },
      couponsCreate: { id: 'must-not-create' },
    });
    await expect(
      claimWingmanFriendCoupon({ referralCode: spamRefCode, friendEmail: 'new26@pilots.test', friendPhone: '052-111-2233', secret: REFERRAL_SECRET, now: P2_NOW })
    ).rejects.toMatchObject({ code: 'annual-cap', status: 409 });
    expect(spamWix.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(0);

    // #11a: email-less payout cache lookup does NOT poison subsequent email-bearing lookup, and recordIssuedWingmanPayout evicts cache
    const {
      clearWingmanPayoutCaches,
      createWingmanPayoutIndex,
      fetchReferrerWingmanPayoutsCached,
      indexWingmanLedgerRows,
      loadBatchWingmanLedgerPayouts,
      mergeLedgerGiftCardStatuses,
      recordIssuedWingmanPayout,
    } = await import('@/lib/wix/loyalty-referral-payouts');
    clearWingmanPayoutCaches();
    let gcCalls = 0;
    createWixMockRouter({
      cmsQuery: { dataItems: [] },
      giftCardsGet: () => {
        gcCalls += 1;
        return {
          giftCards: [
            { id: 'gc-email-1', createdDate: '2026-07-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-email-1] [ref:ref-cache-1]' } },
          ],
        };
      },
    });
    const noEmailRes = await fetchReferrerWingmanPayoutsCached({ referrerContactId: 'ref-cache-1', emails: [], currentYear: 2026, strict: false });
    expect(noEmailRes.annualCount).toBe(0);
    const withEmailRes = await fetchReferrerWingmanPayoutsCached({ referrerContactId: 'ref-cache-1', emails: ['Ref@Pilots.Test'], currentYear: 2026, strict: true });
    expect(withEmailRes.annualCount).toBe(1);
    expect(gcCalls).toBe(1);

    const idxEvict = createWingmanPayoutIndex();
    recordIssuedWingmanPayout(idxEvict, 'ref-cache-1', 'ord-new-1');
    await fetchReferrerWingmanPayoutsCached({ referrerContactId: 'ref-cache-1', emails: ['ref@pilots.test'], currentYear: 2026, strict: true });
    expect(gcCalls).toBe(2); // evicted and reloaded!

    // #11b: disabled Gift Card WITHOUT [wingman-gc:...] tag still supersedes previously indexed ledger row via payoutGiftCardId
    const idxDisabled = createWingmanPayoutIndex();
    indexWingmanLedgerRows(
      idxDisabled,
      [{ id: 'row-dis-1', data: { instrumentKind: 'WINGMAN_REFERRAL', status: 'PAYOUT_SENT', referrerContactId: 'ref-dis-1', orderId: 'ord-dis-1', payoutGiftCardId: 'gc-dis-untagged', settledAt: { $date: '2026-08-01T10:00:00Z' } } }],
      2026
    );
    expect(idxDisabled.issuedOrderIds.has('ord-dis-1')).toBe(true);
    expect(idxDisabled.annualKeysByRefLower.get('ref-dis-1')?.size).toBe(1);
    const gcIdQ = createWixMockRouter({
      giftCardsQuery: [{ id: 'gc-dis-untagged', disabledDate: '2026-08-05T10:00:00Z', notificationInfo: {} }],
    });
    await mergeLedgerGiftCardStatuses({
      index: idxDisabled,
      currentYear: 2026,
      onError: mkReferralErr,
    });
    expect(gcIdQ.bodiesFor<{ query: { filter: { id: { $in: string[] } } } }>('/gift-cards/v1/gift-cards/query')[0]?.query.filter.id.$in).toEqual(['gc-dis-untagged']);
    expect(idxDisabled.issuedOrderIds.has('ord-dis-1')).toBe(false);
    expect(idxDisabled.annualKeysByRefLower.get('ref-dis-1')?.size).toBe(0);

    // #11c: loadBatchWingmanLedgerPayouts cursor-paginates past 100 rows and enforces deadlineAtMs
    let ledgerPage = 0;
    createWixMockRouter({
      cmsQuery: () => {
        ledgerPage += 1;
        return ledgerPage === 1
          ? { dataItems: [{ id: 'p1', data: { orderId: 'ord-p1' } }], pagingMetadata: { hasNext: true, cursors: { next: 'cur-2' } } }
          : { dataItems: [{ id: 'p2', data: { orderId: 'ord-p2' } }], pagingMetadata: { hasNext: false } };
      },
    });
    const pagedRows = await loadBatchWingmanLedgerPayouts({ referrerContactIds: ['ref-paged'], strict: true });
    expect(pagedRows.map((r) => r.id)).toEqual(['p1', 'p2']);
    await expect(
      loadBatchWingmanLedgerPayouts({ referrerContactIds: ['ref-paged'], strict: true, deadlineAtMs: Date.now() - 1 })
    ).rejects.toMatchObject({ status: 504 });

    // countPendingWingmanCouponsForReferrer paginates past 100 coupons
    const { countPendingWingmanCouponsForReferrer } = await import('@/lib/wix/loyalty-referral-payouts');
    let pendingCall = 0;
    createWixMockRouter({
      couponsQuery: () => {
        pendingCall += 1;
        return pendingCall === 1
          ? { coupons: Array.from({ length: 100 }, () => ({ numberOfUsages: 0, specification: { active: true } })), totalResults: 102 }
          : { coupons: [{ numberOfUsages: 0, specification: { active: true } }, { numberOfUsages: 1, specification: { active: true } }], totalResults: 102 };
      },
    });
    expect(await countPendingWingmanCouponsForReferrer('Wingman ref:ref-1', 0, P2_NOW.getTime(), mkReferralErr)).toBe(101);

    // Per-referrer batch queries & Loyalty transactions limit 100
    const batchQueries: unknown[] = [];
    createWixMockRouter({
      cmsQuery: (call) => {
        batchQueries.push((call.body as { query?: { filter?: unknown } })?.query?.filter);
        return { dataItems: [], pagingMetadata: { hasNext: false } };
      },
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-100', contactId: 'c-100', balance: 0, earned: 0 }),
      loyaltyTransactions: [],
    });
    await loadBatchWingmanLedgerPayouts({ referrerContactIds: ['ref-a', 'ref-b'], strict: true });
    expect(batchQueries).toHaveLength(2);
    const txRouter = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-100', contactId: 'c-100', balance: 0, earned: 0 }),
      loyaltyTransactions: [],
    });
    await getWixLoyaltyAccountByContactId('c-100', { strict: true, maxPages: 10 });
    expect((txRouter.callsFor('/loyalty-transactions/v1/loyalty-transactions/query', 'POST')[0]!.body as { query?: { cursorPaging?: { limit?: number } } })?.query?.cursorPaging?.limit).toBe(100);

    // #19c: resolveMemberCrewClubSnapshot derives couponRank from live Wix account only (ignoring qualifyingSpendIls24m fallback)
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rank-sync', contactId: 'c-rank-sync', balance: 100, earned: 100 }),
      loyaltyTransactions: [],
      extendedBookings: [
        makeExtendedBooking({ id: 'bk-spend-1', serviceId: CAPTAIN_60_SERVICE_ID, status: 'CONFIRMED', paymentState: 'PAID', paidAmount: 2500, startDate: '2026-10-01T10:00:00Z' }),
      ],
      pricingPlanOrders: [],
    });
    const snapSync = await resolveMemberCrewClubSnapshot({ id: 'm-rank-sync', contactId: 'c-rank-sync' }, P2_NOW);
    expect(snapSync.qualifyingSpendIls24m).toBe(2500);
    expect(snapSync.couponRank).toBe('cadet');
  });

  it('evicts disabled Wingman gift cards before checking annual cap or previously issued ledger rows', async () => {
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    const settledDates = { purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' };

    // Referrer has 10 PAYOUT_SENT ledger rows, 1 card is disabled in Wix -> active = 9 < 10 -> issues eligible payout (zero GET ?email=)
    const wEvict = mountWingmanSettlement({
      inMemoryCms: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
        id: `ledger-evict-${i}`,
        data: {
          instrumentKind: 'WINGMAN_REFERRAL',
          status: 'PAYOUT_SENT',
          referrerContactId: 'ref-evict-cap',
          orderId: `ord-evict-old-${i}`,
          payoutGiftCardId: `gc-evict-${i}`,
          settledAt: { $date: '2026-08-01T10:00:00Z' },
        },
      })),
      ordersSearch: {
        orders: [wingmanOrder('ord-evict-new', { contactId: 'buyer-evict-new', ref: 'ref-evict-cap', email: 'new.evict@pilots.test', ...settledDates })],
        metadata: { hasNext: false },
      },
      contactById: (c) => ({ contact: { primaryInfo: { email: c.pathname.endsWith('/ref-evict-cap') ? 'ref.evict@pilots.test' : 'new.evict@pilots.test' } } }),
      giftCardsQuery: { giftCards: [{ id: 'gc-evict-0', disabledDate: '2026-08-05T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-evict-old-0] [ref:ref-evict-cap]' } }], pagingMetadata: { hasNext: false } },
    });
    const capRes = await settleEligibleWingmanReferrals({ now: P2_NOW });
    expect(wEvict.callsFor('/gift-cards/v1/gift-cards', 'GET')).toHaveLength(0);
    const idBatches = wEvict.bodiesFor<{ query: { filter: { id: { $in: string[] } } } }>('/gift-cards/v1/gift-cards/query').map((b) => b.query.filter.id.$in);
    expect(idBatches.every((b) => b.length <= 100)).toBe(true);
    expect(idBatches.flat()).toHaveLength(WINGMAN_ANNUAL_CAP);
    expect(capRes).toMatchObject({ inspectedCount: 1, issuedCount: 1, skippedCount: 0, failedCount: 0 });
    expect(capRes.issued.map((r) => r.orderId)).toEqual(['ord-evict-new']);

    // Single order whose previous PAYOUT_SENT gift card was disabled re-issues cleanly
    mountWingmanSettlement({
      inMemoryCms: [{
        id: 'ledger-reissue-1',
        data: {
          instrumentKind: 'WINGMAN_REFERRAL',
          status: 'PAYOUT_SENT',
          referrerContactId: 'ref-reissue',
          orderId: 'ord-reissue-1',
          payoutGiftCardId: 'gc-reissue-disabled',
          settledAt: { $date: '2026-08-01T10:00:00Z' },
        },
      }],
      ordersSearch: {
        orders: [wingmanOrder('ord-reissue-1', { contactId: 'buyer-reissue', ref: 'ref-reissue', email: 'buyer.reissue@pilots.test', ...settledDates })],
        metadata: { hasNext: false },
      },
      contactById: (c) => ({ contact: { primaryInfo: { email: c.pathname.endsWith('/ref-reissue') ? 'ref.reissue@pilots.test' : 'buyer.reissue@pilots.test' } } }),
      giftCardsQuery: { giftCards: [{ id: 'gc-reissue-disabled', disabledDate: '2026-08-10T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-reissue-1] [ref:ref-reissue]' } }], pagingMetadata: { hasNext: false } },
      giftCardSendEmail: { ok: true },
    });
    const reissueRes = await settleEligibleWingmanReferrals({ now: P2_NOW });
    expect(reissueRes).toMatchObject({ inspectedCount: 1, issuedCount: 1, skippedCount: 0, failedCount: 0, emailFailedCount: 0 });
    expect(reissueRes.issued.map((r) => r.orderId)).toEqual(['ord-reissue-1']);

    // PR 2: oldest-first ordering, undefined numberOfUsages ignored, 365d settledAt bound, and email fallback/emailFailedCount
    createWixMockRouter({ couponsQuery: { coupons: [{ id: 'cpn-undef-usages' }, { id: 'cpn-used-real', numberOfUsages: 1 }], totalResults: 2 } });
    expect(await queryUsedWingmanCouponIds(mkReferralErr, { strict: true })).toEqual(['cpn-used-real']);

    const errSpy2 = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const wOrderFallback = mountWingmanSettlement({
      inMemoryCms: true,
      ordersSearch: {
        orders: [
          wingmanOrder('ord-newer', { contactId: 'b-new', ref: 'ref-new', email: 'bnew@pilots.test', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-13T11:00:00.000Z' }),
          wingmanOrder('ord-older', { contactId: 'b-old', ref: 'ref-old', email: 'bold@pilots.test', purchasedDate: '2026-11-05T10:00:00.000Z', endDate: '2026-11-07T11:00:00.000Z' }),
        ],
        metadata: { hasNext: false },
      },
      contactById: (c) => ({ contact: { primaryInfo: { email: `${c.pathname.split('/').pop()}@pilots.test` } } }),
      giftCardSendEmail: (c) => (c.pathname.includes('gc-new-1') ? {} : jsonResponse({ error: 'wix email fail' }, 500)),
      routes: [{ match: '/email-transmissions/v1/email-transmissions/send', method: 'POST', handle: jsonResponse({ error: 'tx fail' }, 500) }],
    }, { SENDGRID_API_KEY: '' });
    const ordRes = await settleEligibleWingmanReferrals({ now: P2_NOW });
    expect(ordRes.issued.map((r) => r.orderId)).toEqual(['ord-older', 'ord-newer']);
    expect(ordRes.emailFailedCount).toBe(1);
    expect(wOrderFallback.cmsStore.find((r) => r.data.orderId === 'ord-older')?.data.notes).toContain('wixEmailSent:1');
    expect(wOrderFallback.cmsStore.find((r) => r.data.orderId === 'ord-newer')?.data.notes).toContain(`emailFailedAt:${P2_NOW.getTime()}`);
    expect(wOrderFallback.bodiesFor<{ query: { filter: { settledAt?: unknown } } }>('/wix-data/v2/items/query')[0]?.query.filter.settledAt).toEqual({
      $gte: { $date: '2025-11-15T00:00:00.000Z' },
    });
    errSpy2.mockRestore();
  });
});
