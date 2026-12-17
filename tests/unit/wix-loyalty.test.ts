import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WixBirthdayClaimContactError } from '@/lib/booking/client/wix-birthday-claim';
import { clearWixLoyaltyClaimCache, LOYALTY_CLAIM_REUSE_MS, requestWixLoyaltyPricingClaim } from '@/lib/booking/client/wix-loyalty-claim';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import type { Language } from '@/lib/i18n/translations';
import { isCrewClubOffPeakDeparture } from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_MEMBER_COPY } from '@/lib/loyalty/member-copy';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION, evaluateBirthdayCouponViolations } from '@/lib/wix/birthday-coupon-validation';
import { issuePromotionClaim, verifyPromotionClaim, type IssuePromotionClaimInput } from '@/lib/wix/birthday-pricing-claim';
import { calculateWixBookingPrice, issueWixLoyaltyPricingClaimToken, type WixBirthdayPricingProviderConfig, type WixPricingContactDetails } from '@/lib/wix/birthday-pricing-server';
import { wixDepartureFromStartDate } from '@/lib/wix/booking-grid-policy';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import {
  adjustWixLoyaltyPoints,
  formatTaggedLoyaltyDescription,
  getWixLoyaltyAccountByContactId,
  resolveLiveWixAccountRank,
  resolveMemberCrewClubSnapshot,
} from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled, WIX_LOYALTY_ENABLED_ENV } from '@/lib/wix/loyalty-config';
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
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { paginateWixCursor } from '@/lib/wix/pagination';
import { stringLeaves as collectStrings } from './_support/i18n-helpers';
import { expectedGcTag } from './_support/loyalty-fixtures';
import {
  createWixMockRouter,
  jsonResponse,
  makeLoyaltyAccount,
  MANAGED_WIX_TEST_ENV,
  resetLoyaltyTestCaches,
  signHmacHex,
  signRawClaimPayload,
  stubManagedWixEnv,
  type WixMockRouterConfig,
} from './_support/wix-mock-harness';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/booking-grid-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/booking-grid-policy')>()),
  offeredWixDepartureFor: policy.offeredWixDepartureFor,
}));

const SECRET = 'crew-club-loyalty-secret-that-is-longer-than-thirty-two-bytes';
const CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
const CONFIG: WixBirthdayPricingProviderConfig = {
  claimFieldId: CLAIM_FIELD_ID,
  claimSecret: SECRET,
  providerAppId: '66666666-7777-4888-9999-aaaaaaaaaaaa',
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\nunit-test-key\n-----END PUBLIC KEY-----',
};
const NOW = new Date('2026-11-01T12:00:00.000Z');
const GC_NOW_MS = Date.parse('2026-11-15T12:00:00.000Z');
const DAY_MS = 86_400_000;
const PILOT_CONTACT: WixPricingContactDetails = { email: 'captain@example.com', phone: '+972501234567' };

const MOCK_WIX_REWARDS = {
  rewards: [
    { id: 'rwd-inactive', active: false, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } } },
    { id: 'rwd-flight-200', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } } },
    { id: 'rwd-plan-800', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'pricingPlans' }, fixedAmount: { configsByTier: [{ amount: 800 }] } } },
  ],
};

function mountCouponConvert(overrides: WixMockRouterConfig = {}, accOverrides: Parameters<typeof makeLoyaltyAccount>[0] = {}) {
  resetLoyaltyTestCaches();
  stubManagedWixEnv();
  return createWixMockRouter({
    loyaltyAccount: makeLoyaltyAccount({ id: 'acc-fc', contactId: 'c-fc', revision: '5', tier: { name: 'Fleet Captain' }, balance: 2500, ...accOverrides }),
    loyaltyTransactions: [],
    loyaltyMyCoupons: { loyaltyCoupons: [] },
    loyaltyCouponsQuery: [],
    loyaltyRewards: MOCK_WIX_REWARDS,
    loyaltyRedeemCoupon: { coupon: { id: 'lcpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200A' } } },
    loyaltyCouponsCreate: { coupon: { id: 'lcpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200A' } } },
    ...overrides,
  });
}

function mountGiftCard(overrides: WixMockRouterConfig = {}, accOverrides: Parameters<typeof makeLoyaltyAccount>[0] = {}) {
  resetManagedWixAppAuthForTests();
  stubManagedWixEnv();
  const id = String(accOverrides.id ?? 'acc-gc');
  const rev = Number(accOverrides.revision ?? 1);
  return createWixMockRouter({
    loyaltyAccount: makeLoyaltyAccount({ id, contactId: 'c-gc', revision: rev, balance: 2500, ...accOverrides }),
    loyaltyTransactions: [],
    adjustPoints: { account: { id, revision: rev + 1, points: { balance: 300 } } },
    giftCardsCreate: { giftCard: { id: 'gc-id-1', code: 'WIX-CARD-4321' } },
    giftCardSendEmail: { ok: true },
    ...overrides,
  });
}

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

describe('isCrewClubOffPeakDeparture & loyalty-config', () => {
  it('evaluates Sun–Tue 10:00–17:59 off-peak window and WIX_LOYALTY_ENABLED flag', () => {
    for (const [d, t] of [['2026-11-01', '10:00'], ['2026-11-01', '17:59'], ['2026-11-02', '14:30'], ['2026-11-03', '11:15']]) expect(isCrewClubOffPeakDeparture(d, t)).toBe(true);
    for (const [d, t] of [
      ['2026-11-04', '12:00'], ['2026-11-05', '12:00'], ['2026-11-06', '12:00'], ['2026-11-07', '12:00'],
      ['2026-11-01', '09:30'], ['2026-11-01', '09:59'], ['2026-11-01', '18:00'], ['not-a-date', '11:00'],
      ['2026-11-01', '9:00'], ['2026-13-01', '11:00'], ['2026-00-01', '11:00'], ['2026-11-01', '24:00'],
      ['2026-11-01', '11:60'], ['2026-02-30', '11:00'], ['2026-11-31', '11:00'],
    ]) expect(isCrewClubOffPeakDeparture(d, t)).toBe(false);

    for (const [val, expected] of [['', false], ['false', false], ['true', true], ['  TRUE  ', true]] as const) {
      vi.stubEnv(WIX_LOYALTY_ENABLED_ENV, val);
      expect(isWixLoyaltyFlagEnabled()).toBe(expected);
    }
  });
});

describe('lib/wix/loyalty', () => {
  it('fetches/normalizes accounts & transactions, paginates cursors, degrades on tx errors, retries 401 once, and maps upstream errors', async () => {
    expect([resolveLiveWixAccountRank({ totalEarnedIls: 3600 }), resolveLiveWixAccountRank({ totalEarnedIls: 1600 }), resolveLiveWixAccountRank({ totalEarnedIls: 500 })])
      .toEqual(['captain', 'first_officer', 'cadet']);

    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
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

    const wV1 = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-v1', contactId: 'contact-v1', revision: '12', lastActivityDate: '2026-10-25T14:30:00Z', balance: 180, earned: 420 }),
      loyaltyTransactions: [{ id: 'ltx-1', transactionType: 'EARN', amount: 90, description: 'Crew Club flight earn (pkg-ultimate-90)', createdDate: '2026-10-25T14:30:00Z' }, { id: 'ltx-2', transactionType: 'REDEEM', amount: -60, description: 'Checkout hold', createdDate: '2026-10-20T09:00:00Z' }],
    });
    expect(await getWixLoyaltyAccountByContactId('contact-v1')).toMatchObject({ accountId: 'acc-v1', balanceIls: 180, totalEarnedIls: 420, revision: '12', lastActivityAt: '2026-10-25T14:30:00Z' });
    expect(wV1.bodiesFor('/loyalty-transactions/v1/loyalty-transactions/query')[0]).toEqual({ query: { filter: { accountId: { $eq: 'acc-v1' } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 25 } } });

    const wCur = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-cur', contactId: 'c-cur', revision: 2, tier: { id: 'tier-cap-uuid' }, balance: 1000, earned: 3600 }),
      loyaltyTransactions: (c) =>
        !(c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor
          ? { loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({ id: `tx-${i}`, transactionType: 'EARN', amount: 10, description: `Item ${i}`, createdDate: '2026-11-01T10:00:00Z' })), pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } } }
          : { loyaltyTransactions: [{ id: 'tx-25', transactionType: 'EARN', amount: 50, description: 'Page 2 tx', createdDate: '2026-10-01T10:00:00Z' }], pagingMetadata: { hasNext: false } },
    });
    const curAcc = await getWixLoyaltyAccountByContactId('c-cur', { strict: true, maxPages: 4 });
    expect(curAcc?.tierId).toBe('tier-cap-uuid');
    expect(curAcc?.transactions).toHaveLength(26);
    expect(wCur.bodiesFor<{ query: { cursorPaging?: Record<string, unknown> } }>('/loyalty-transactions/v1/loyalty-transactions/query').map((b) => b.query.cursorPaging)).toEqual([{ limit: 25 }, { limit: 25, cursor: 'cursor-page-2' }]);

    createWixMockRouter({ loyaltyAccount: null });
    expect(await getWixLoyaltyAccountByContactId('missing-contact')).toBeNull();
    createWixMockRouter({ loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-2', contactId: 'contact-2', points: { balance: -15, earned: 90 } }] }, loyaltyTransactions: jsonResponse({ message: 'err' }, 500) });
    expect(await getWixLoyaltyAccountByContactId('contact-2')).toEqual({ accountId: 'acc-2', contactId: 'contact-2', balanceIls: 0, totalEarnedIls: 90, tierId: null, lastActivityAt: null, transactions: [] });
    await expect(getWixLoyaltyAccountByContactId('contact-2', { strict: true })).rejects.toMatchObject({ status: 500 });
    createWixMockRouter({ loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-3', points: { balance: 100 } }] }, loyaltyTransactions: () => { throw new Error('blip'); } });
    expect((await getWixLoyaltyAccountByContactId('contact-3'))?.transactions).toEqual([]);

    resetManagedWixAppAuthForTests();
    let tokCalls = 0; let qCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${++tokCalls}`, expires_in: 3600 }),
      loyaltyAccount: (c) => (++qCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : (expect(c.headers.authorization).toBe('tok-2'), { loyaltyAccounts: [] })),
    });
    expect(await getWixLoyaltyAccountByContactId('contact-retry')).toBeNull();
    expect({ tokCalls, qCalls }).toEqual({ tokCalls: 2, qCalls: 2 });

    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 503 });
    stubManagedWixEnv();
    for (const [cfg, status] of [
      [{ loyaltyAccount: jsonResponse({ error: 'unauthorized' }, 401) }, 401],
      [{ oauthToken: jsonResponse({ error: 'oauth' }, 500) }, 500],
      [{ oauthToken: () => { throw new Error('ECONNREFUSED'); } }, 503],
      [{ loyaltyAccount: jsonResponse({ error: 'boom' }, 500) }, 500],
      [{ loyaltyAccount: { loyaltyAccounts: [{ id: '' }] } }, 502],
      [{ loyaltyAccount: () => { throw new DOMException('timed out', 'TimeoutError'); } }, 504],
      [{ loyaltyAccount: () => { throw new Error('socket hang up'); } }, 502],
    ] as ReadonlyArray<readonly [WixMockRouterConfig, number]>) {
      resetManagedWixAppAuthForTests();
      createWixMockRouter(cfg);
      await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status });
    }
  });

  it('adjusts/earns points with 401 retry, revision 0/OCC, and 100-char description/tag truncation', async () => {
    stubManagedWixEnv();
    for (const bad of [
      { accountId: '', amount: -50, description: 'd', idempotencyKey: 'k1' },
      { accountId: 'acc-1', amount: 0, description: 'd', idempotencyKey: 'k1' },
      { accountId: 'acc-1', amount: 12.5, description: 'd', idempotencyKey: 'k1' },
      { accountId: 'acc-1', amount: 50, description: 'd', idempotencyKey: '   ' },
      { accountId: 'acc-rev0', amount: 50, description: 'Earn', mode: 'earn' as const },
    ]) await expect(adjustWixLoyaltyPoints(bad)).rejects.toMatchObject({ status: 400 });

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
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -100, description: 'hold', idempotencyKey: 'k-hold', revision: '3' })).toEqual({ newBalanceIls: 200, transactionId: 'tx-deduct', revision: '4' });
    expect(wix.callsFor('/loyalty-accounts/v1/accounts/acc-1', 'GET')).toHaveLength(0);
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: 100, description: 'rollback', idempotencyKey: 'k-rb' })).toEqual({ newBalanceIls: 300, transactionId: 'tx-rb', revision: '5' });
    expect(wix.callsFor('/loyalty-accounts/v1/accounts/acc-1', 'GET')).toHaveLength(1);

    for (const [resp, status] of [[jsonResponse({ error: 'fail' }, 500), 500], [new Response('not-json', { status: 200 }), 502], [jsonResponse({ account: { id: 'acc-1', points: {} } }), 502]] as const) {
      createWixMockRouter({ adjustPoints: resp });
      await expect(adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -50, description: 'd', idempotencyKey: 'k-err', revision: '5' })).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status });
    }

    const longDesc = `Crew Club flight earn ${'x'.repeat(120)}`;
    const wEarn = createWixMockRouter({ earnPoints: { account: { id: 'acc-earn', revision: 2, points: { balance: 120 } }, transactionId: 'tx-e1' }, loyaltyAccountById: jsonResponse({}, 404), adjustPoints: { account: { id: 'acc-earn', points: { balance: 70 } } } });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-earn', amount: 120, description: longDesc, idempotencyKey: 'earn:ord-900', mode: 'earn' })).toEqual({ newBalanceIls: 120, transactionId: 'tx-e1', revision: '2' });
    expect(wEarn.bodiesFor('/earn-points')[0]).toEqual({ amount: 120, description: longDesc.slice(0, 100), appId: MANAGED_WIX_TEST_ENV.WIX_CLIENT_ID, idempotencyKey: 'earn:ord-900' });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-earn', amount: -50, description: longDesc, idempotencyKey: 'adj-long' })).toEqual({ newBalanceIls: 70 });
    expect(wEarn.bodiesFor('/adjust-points')[0]).toEqual({ amount: -50, description: longDesc.slice(0, 100) });

    const wRev0 = createWixMockRouter({ loyaltyAccountById: { account: { id: 'acc-rev0', revision: 99 } }, adjustPoints: { account: { id: 'acc-rev0', revision: 1, points: { balance: 100 } } } });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-rev0', amount: -50, description: 'Rev zero', revision: '0' })).toEqual({ newBalanceIls: 100, revision: '1' });
    expect(wRev0.callsFor('/loyalty-accounts/v1/accounts/acc-rev0', 'GET')).toHaveLength(0);

    const tagged = formatTaggedLoyaltyDescription('Crew Club flight earn (pkg-captain-60, pkg-ultimate-90, pkg-grand-120, pkg-assessment-prep-120)', '[order:11111111-2222-3333-4444-555555555555]');
    expect(tagged.length).toBeLessThanOrEqual(100);
    expect(tagged.endsWith('[order:11111111-2222-3333-4444-555555555555]')).toBe(true);

    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    await expect(adjustWixLoyaltyPoints({ accountId: 'acc-occ', amount: -250, description: 'Hold', requireRevision: true })).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });
    expect(noopFetch).not.toHaveBeenCalled();
  });

  it('resolves Cadet/FO/Captain/Fleet Captain ranks, 90-day currency window, and ignores engagement bonuses', async () => {
    const noContact = await resolveMemberCrewClubSnapshot({ id: 'm-1' }, NOW);
    expect(noContact).toMatchObject({ accountId: null, balanceIls: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null, rank: { id: 'cadet' }, nextRank: { id: 'first_officer' } });

    stubManagedWixEnv();
    createWixMockRouter({ loyaltyAccount: null });
    expect(await resolveMemberCrewClubSnapshot({ id: 'm-2', contactId: 'c-missing' }, NOW)).toEqual(noContact);

    const runRank = async (earnDates: string[], extraTx: Array<Record<string, unknown>> = []) => {
      resetManagedWixAppAuthForTests();
      createWixMockRouter({
        loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rank', contactId: 'c-rank', balance: 320, earned: 900 }),
        loyaltyTransactions: [...earnDates.map((createdDate, i) => ({ id: `e-${i}`, transactionType: 'EARN', amount: 60, description: `Crew Club flight earn [order:ord-${i}]`, createdDate })), ...extraTx],
        extendedBookings: [], pricingPlanOrders: [],
      });
      return resolveMemberCrewClubSnapshot({ id: 'm-r', contactId: 'c-rank' }, NOW);
    };

    expect(await runRank(['2026-10-15T10:00:00Z', '2026-05-01T10:00:00Z', '2024-01-01T10:00:00Z', '2026-12-01T10:00:00Z', 'not-a-date'], [{ id: 'r-1', transactionType: 'REDEEM', amount: -50, createdDate: '2026-10-20T10:00:00Z' }, { id: 'z-1', transactionType: 'EARN', amount: 0, createdDate: '2026-10-22T10:00:00Z' }]))
      .toMatchObject({ qualifyingFlights24m: 2, withinCurrencyWindow: true, currencyWindowEndsAt: '2027-01-13', rank: { id: 'first_officer' }, nextRank: { id: 'captain' } });
    expect(await runRank(['2026-07-01T10:00:00Z', '2026-04-01T10:00:00Z', '2026-02-01T10:00:00Z', '2025-11-01T10:00:00Z']))
      .toMatchObject({ qualifyingFlights24m: 4, withinCurrencyWindow: false, currencyWindowEndsAt: null, rank: { id: 'captain' }, nextRank: { id: 'fleet_captain' } });
    expect(await runRank(['2026-10-30T10:00:00Z', '2026-09-01T10:00:00Z', '2026-08-01T10:00:00Z', '2026-07-01T10:00:00Z', '2026-06-01T10:00:00Z', '2026-05-01T10:00:00Z', '2026-04-01T10:00:00Z']))
      .toMatchObject({ qualifyingFlights24m: 7, withinCurrencyWindow: true, rank: { id: 'fleet_captain' }, nextRank: null });
    expect(await runRank([], ['Sign up for SimDream Crew Club', 'Follow on Instagram', 'Follow on Facebook', 'Happy Birthday bonus', 'Manual bonus'].map((description, i) => ({ id: `eng-${i}`, transactionType: 'EARN', amount: 50, description, createdDate: `2026-10-2${i + 5}T10:00:00Z` }))))
      .toMatchObject({ qualifyingFlights24m: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null, rank: { id: 'cadet' } });
  });
});

describe('lib/wix/loyalty-coupon-convert', () => {
  it('redeems flight/plan/tiered/per-rank vouchers via member & managed fallback, honors env reward IDs, and caches rewards', async () => {
    for (const scope of [undefined, 'flight'] as const) {
      const wix = mountCouponConvert({}, { id: 'acc-conv', contactId: 'c-conv' });
      expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, ...(scope ? { scope } : {}), memberAccessToken: scope ? 'Bearer mem-access-1' : 'mem-access-1' }))
        .toEqual({ id: 'lcpn-200', code: 'WIX-FLT200A', amountIls: 200, pointsSpent: 1800, scope: 'flight', minOrderIls: 450, remainingBalanceIls: 700 });
      expect(wix.callsFor('/redeem-my-coupon')[0]).toMatchObject({ headers: { authorization: 'Bearer mem-access-1' }, body: { rewardId: 'rwd-flight-200' } });
      await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, memberAccessToken: 'mem-access-1' });
      expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(1);
      resetLoyaltyRewardCacheForTests();
      await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, memberAccessToken: 'mem-access-1' });
      expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(2);
    }

    const wPlan = mountCouponConvert(
      { loyaltyRedeemCoupon: jsonResponse({ error: 'forbidden' }, 403), loyaltyCouponsCreate: { coupon: { _id: 'lcpn-plan-800', status: 'ACTIVE', couponReference: { code: 'WIX-PLN800B' } } } },
      { id: 'acc-plan', contactId: 'c-plan', revision: '7', balance: 6000 }
    );
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-plan', contactId: 'c-plan', scope: 'plan', amountIls: 800, idempotencyKey: 'req-plan-800', memberAccessToken: 'mem-403-tok' }))
      .toEqual({ id: 'lcpn-plan-800', code: 'WIX-PLN800B', amountIls: 800, pointsSpent: 5200, scope: 'plan', minOrderIls: 2500, remainingBalanceIls: 800 });
    expect(wPlan.bodiesFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toEqual([{ rewardId: 'rwd-plan-800', loyaltyAccountId: 'acc-plan' }]);

    vi.stubEnv('WIX_LOYALTY_PLAN_REWARD_ID', 'rwd-env-plan-800');
    const wEnv = mountCouponConvert({ loyaltyCouponsCreate: { coupon: { couponReference: { code: 'WIX-ENV800' } } } }, { id: 'acc-plan', contactId: 'c-plan', balance: 5500 });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-plan', contactId: 'c-plan', scope: 'plan', amountIls: 800 })).toMatchObject({ code: 'WIX-ENV800', pointsSpent: 5200, remainingBalanceIls: 300 });
    expect(wEnv.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(0);
    vi.stubEnv('WIX_LOYALTY_PLAN_REWARD_ID', '');

    let activeTierName = 'Cadet';
    mountCouponConvert({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-tiers', contactId: 'c-tiers', revision: '3', tier: { name: activeTierName }, balance: 6000 })] }),
      loyaltyCouponsCreate: { coupon: { id: 'lcpn-tier', status: 'ACTIVE', couponReference: { code: 'WIX-TIER1' } } },
    });
    for (const [scope, tierName, amountIls, expectedPoints] of [
      ['flight', 'Cadet', 50, 600], ['flight', 'First Officer', 100, 1000], ['flight', 'Captain', 150, 1400], ['flight', 'Fleet Captain', 200, 1800],
      ['plan', 'Cadet', 200, 1500], ['plan', 'First Officer', 400, 2700], ['plan', 'Captain', 650, 4200], ['plan', 'Fleet Captain', 800, 5200],
    ] as const) {
      activeTierName = tierName;
      expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-t', contactId: 'c-tiers', scope, amountIls })).toMatchObject({ amountIls, pointsSpent: expectedPoints, remainingBalanceIls: 6000 - expectedPoints });
    }

    // Distinct per-rank rewards + 200-parse lock + PENDING duplicate + paginated coupon listing
    let currentAccount = makeLoyaltyAccount({ id: 'acc-cadet', contactId: 'c-cadet', revision: 1, tier: { id: 'tier-cadet', name: 'Cadet' }, balance: 2000 });
    const wRwd = mountCouponConvert({
      loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }),
      loyaltyRewards: {
        rewards: [
          { id: 'rwd-flight-cadet', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: 450, fixedAmount: { amount: 50 }, pointsCost: 600 } },
          { id: 'rwd-flight-fc', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: '450', fixedAmount: { configsByTier: [{ tierId: 'tier-fc', amount: 200, costInPoints: 1800 }] } } },
          { id: 'rwd-plan-minsub', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: { amount: '2500' }, fixedAmount: { amount: 800 }, pointsCost: 5200 } },
        ],
      },
      loyaltyCouponsCreate: (c) => ({ coupon: { id: `cpn-${(c.body as { rewardId: string }).rewardId}`, status: 'ACTIVE', couponReference: { code: `CREW-${wRwd.callsFor('/loyalty-coupons/v1/coupons', 'POST').length}` } } }),
    });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c-cadet', scope: 'flight', amountIls: 50 });
    currentAccount = makeLoyaltyAccount({ id: 'acc-fc', contactId: 'c-fc', revision: 2, tier: { id: 'tier-fc', name: 'Fleet Captain' }, balance: 6000 });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200 });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'plan', amountIls: 800 });
    expect(wRwd.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(1);
    expect(wRwd.bodiesFor<{ rewardId: string }>(/\/loyalty-coupons\/v1\/coupons$/, 'POST').map((b) => b.rewardId)).toEqual(['rwd-flight-cadet', 'rwd-flight-fc', 'rwd-plan-minsub']);

    createWixMockRouter({ loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }), loyaltyTransactions: [], loyaltyCouponsQuery: [], loyaltyCouponsCreate: () => new Response('<<<bad', { status: 200 }) });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'lock-200' })).rejects.toBeInstanceOf(WixLoyaltyConversionError);
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'lock-200' })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);

    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }), loyaltyTransactions: [],
      loyaltyCouponsQuery: (c) =>
        !(c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor
          ? { loyaltyCoupons: [{ id: 'c-pend', status: 'PENDING', rewardId: 'rwd-flight-fc', createdDate: new Date(Date.now() - 5_000).toISOString(), couponReference: { code: 'CREW-FLT1', specification: { minimumSubtotal: 450, moneyOffAmount: 200 } } }], pagingMetadata: { hasNext: true, cursors: { next: 'p2' } } }
          : { loyaltyCoupons: [{ id: 'c-plan-name', status: 'ACTIVE', rewardName: 'Track ₪400', createdDate: '2026-10-01T10:00:00Z', couponReference: { code: 'CREW-PLAN-99' } }], pagingMetadata: { hasNext: false } },
    });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'pend-dup' })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect((await listMemberWixLoyaltyCoupons({ accountId: 'acc-fc' })).map((c) => ({ id: c.id, scope: c.scope }))).toEqual([{ id: 'c-pend', scope: 'flight' }, { id: 'c-plan-name', scope: 'plan' }]);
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

  it('rejects invalid tiers/low balance, retries 401, lists coupons, and enforces duplicate/tier/skew/omitted-rewardId guards', async () => {
    for (const invalid of [{ amountIls: 25 }, { amountIls: 75 }, { amountIls: 300 }, { scope: 'flight' as const, amountIls: 75 }, { scope: 'flight' as const, amountIls: 800 }, { scope: 'plan' as const, amountIls: 100 }, { scope: 'plan' as const, amountIls: 999 }, { scope: 'invalid' as 'flight', amountIls: 200 }]) {
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', ...invalid })).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 400 });
    }

    for (const [acc, scope, amt] of [[null, 'flight', 200], [makeLoyaltyAccount({ id: 'a', tier: { name: 'Fleet Captain' }, balance: 1799 }), 'flight', 200], [makeLoyaltyAccount({ id: 'a', tier: { name: 'Fleet Captain' }, balance: 5199 }), 'plan', 800]] as const) {
      mountCouponConvert({ loyaltyAccount: acc });
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', scope, amountIls: amt })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
    }

    let rCalls = 0; let cCalls = 0; let tCalls = 0;
    mountCouponConvert({
      oauthToken: () => ({ access_token: `app-401-${++tCalls}`, expires_in: 3600 }),
      loyaltyRewards: () => (++rCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : MOCK_WIX_REWARDS),
      loyaltyCouponsCreate: () => (++cCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : { coupon: { id: 'c-ok', couponReference: { code: 'WIX-RETRY1' } } }),
    }, { balance: 2000 });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c-401', amountIls: 200 })).toMatchObject({ code: 'WIX-RETRY1', pointsSpent: 1800, remainingBalanceIls: 200 });
    expect({ rCalls, cCalls, tCalls }).toEqual({ rCalls: 2, cCalls: 2, tCalls: 3 });

    mountCouponConvert({ loyaltyCouponsCreate: jsonResponse({ message: 'Not enough points balance' }, 409) });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', amountIls: 200 })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
    mountCouponConvert({ loyaltyRewards: { rewards: [] } });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', amountIls: 200 })).rejects.toMatchObject({ status: 503 });

    // Cross-isolate 60s coupon guard when Wix omits rewardId: matching scope+amount blocks, while plan scope or +35s future does NOT
    let recentCoupons: Array<Record<string, unknown>> = [
      { id: 'lc-no-rwd', status: 'ACTIVE', createdDate: new Date(Date.now() - 10_000).toISOString(), couponReference: { code: 'CREW-NORWD-1', specification: { scope: { namespace: 'bookings' }, moneyOffAmount: 200 } } },
    ];
    mountCouponConvert({
      loyaltyCouponsQuery: () => ({ loyaltyCoupons: recentCoupons }),
      loyaltyCouponsCreate: { coupon: { id: 'lc-ok-new', status: 'ACTIVE', couponReference: { code: 'WIX-ALLOWED-1' } } },
    }, { balance: 4000 });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', scope: 'flight', amountIls: 200 })).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    recentCoupons = [
      { id: 'lc-other-scope', status: 'ACTIVE', createdDate: new Date(Date.now() - 10_000).toISOString(), couponReference: { code: 'CREW-PLAN-1', specification: { scope: { namespace: 'pricingPlans' }, moneyOffAmount: 200 } } },
      { id: 'lc-future-35s', status: 'ACTIVE', createdDate: new Date(Date.now() + 35_000).toISOString(), couponReference: { code: 'CREW-FUT-1', specification: { scope: { namespace: 'bookings' }, moneyOffAmount: 200 } } },
    ];
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', scope: 'flight', amountIls: 200 })).toMatchObject({ code: 'WIX-ALLOWED-1', amountIls: 200 });

    // listMemberWixLoyaltyCoupons + multi-page fallback + missing cursor truncation + 500
    expect(await listMemberWixLoyaltyCoupons({})).toEqual([]);
    const wList = mountCouponConvert({
      loyaltyMyCoupons: {
        loyaltyCoupons: [
          { id: 'lc-old', status: 'APPLIED', rewardName: 'Flight ₪200', createdDate: '2026-10-01T10:00:00Z', couponReference: { code: 'CODE-OLD', specification: { moneyOffAmount: 200, scope: { namespace: 'bookings' } } } },
          { id: 'lc-new', status: 'ACTIVE', rewardName: 'Track ₪800', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-NEW', specification: { scope: { namespace: 'pricingPlans' } } } },
          { id: 'lc-del', status: 'FAILED', rewardName: 'Deleted voucher', createdDate: '2026-09-01T10:00:00Z', couponReference: { code: 'CODE-DEL', deleted: true } },
          { id: 'lc-refund', refundable: true, status: 'ACTIVE', couponReference: { code: 'SKIP' } },
          { id: 'lc-failed', status: 'FAILED', couponReference: { code: 'SKIP' } },
          { id: 'lc-nocode', status: 'ACTIVE', couponReference: {} },
        ],
      },
    });
    expect(await listMemberWixLoyaltyCoupons({ accountId: 'acc-list', memberAccessToken: 'mem-tok' })).toEqual([
      { id: 'lc-new', code: 'CODE-NEW', name: 'Track ₪800', amountIls: 800, scope: 'plan', status: 'ACTIVE', createdAt: '2026-11-01T10:00:00Z' },
      { id: 'lc-old', code: 'CODE-OLD', name: 'Flight ₪200', amountIls: 200, scope: 'flight', status: 'APPLIED', createdAt: '2026-10-01T10:00:00Z' },
      { id: 'lc-del', code: 'CODE-DEL', name: 'Deleted voucher', amountIls: 0, scope: 'other', status: 'ARCHIVED', createdAt: '2026-09-01T10:00:00Z' },
    ]);
    expect(wList.callsFor('/my-coupons')[0]?.headers.authorization).toBe('Bearer mem-tok');

    createWixMockRouter({ loyaltyMyCoupons: jsonResponse({}, 401), loyaltyCouponsQuery: { coupons: [{ _id: 'lc-q1', status: 'UNKNOWN', couponReference: { code: 'CODE-Q1', name: '₪200 Flight' } }] } });
    expect(await listMemberWixLoyaltyCoupons({ accountId: 'acc-q1', memberAccessToken: 'expired' })).toEqual([{ id: 'lc-q1', code: 'CODE-Q1', name: '₪200 Flight', amountIls: 200, scope: 'flight', status: 'PENDING', createdAt: '' }]);

    let myCouponsCalls = 0;
    const wPage2Fail = createWixMockRouter({
      loyaltyMyCoupons: () => (++myCouponsCalls === 1
        ? { loyaltyCoupons: [{ id: 'lc-p1', status: 'ACTIVE', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-P1', name: '₪200 Flight' } }], pagingMetadata: { hasNext: true, cursors: { next: 'cur-p2' } } }
        : jsonResponse({ error: 'transient page 2 failure' }, 502)),
      loyaltyCouponsQuery: { loyaltyCoupons: [{ id: 'lc-full-2', status: 'ACTIVE', createdDate: '2026-11-02T10:00:00Z', couponReference: { code: 'CODE-FULL-2', name: '₪200 Flight' } }, { id: 'lc-full-1', status: 'ACTIVE', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-FULL-1', name: '₪200 Flight' } }] },
    });
    expect((await listMemberWixLoyaltyCoupons({ accountId: 'acc-p2', memberAccessToken: 'mem-tok' })).map((c) => c.id)).toEqual(['lc-full-2', 'lc-full-1']);
    expect(wPage2Fail.callsFor('/my-coupons')).toHaveLength(2);
    expect(wPage2Fail.callsFor('/loyalty-coupons/v1/coupons/query')).toHaveLength(1);

    expect(await paginateWixCursor<string>({ maxPages: 3, fetchPage: async () => ({ items: ['a', 'b'], hasNext: true, nextCursor: '   ' }) })).toEqual({ items: ['a', 'b'], truncated: true });
    createWixMockRouter({ loyaltyCouponsQuery: jsonResponse({ error: 'boom' }, 500) });
    await expect(listMemberWixLoyaltyCoupons({ accountId: 'acc-q1' })).rejects.toMatchObject({ status: 500 });

    // Tier mismatch + older coupon allowed + per-isolate idempotency + tier.points + +15s clock skew
    let balance = 4000;
    let activeCoupons: Array<Record<string, unknown>> = [{ id: 'lc-old', status: 'ACTIVE', rewardId: 'rwd-flight-200', createdDate: new Date(Date.now() - 120_000).toISOString(), couponReference: { code: 'WIX-OLD' } }];
    mountCouponConvert({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-fo', contactId: 'c-fo', revision: 2, tier: { id: 'tier-fo', points: 1800 }, balance, earned: 1800 })] }),
      extendedBookings: [], pricingPlanOrders: [],
      loyaltyCouponsQuery: () => ({ loyaltyCoupons: activeCoupons }),
      loyaltyCouponsCreate: (c) => {
        const isPlan = (c.body as { rewardId: string }).rewardId === 'rwd-plan-800';
        balance -= isPlan ? 2700 : 1000;
        return { coupon: { id: isPlan ? 'lc-p' : 'lc-f', status: 'ACTIVE', couponReference: { code: isPlan ? 'WIX-FO-PLN' : 'WIX-FO-FLT', specification: { moneyOffAmount: isPlan ? 400 : 100 } } } };
      },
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
  });

  it('deduplicates concurrent same-key conversions within an isolate so only one coupon POST executes', async () => {
    let releaseCreate!: () => void;
    let createCalls = 0;
    mountCouponConvert({
      loyaltyCouponsCreate: () => {
        createCalls += 1;
        return new Promise<Response>((resolve) => {
          releaseCreate = () => resolve(jsonResponse({ coupon: { id: 'lc-conc', status: 'ACTIVE', couponReference: { code: 'WIX-CONC-1' } } }));
        });
      },
    }, { id: 'acc-conc', contactId: 'c-conc', revision: '2', balance: 4000 });

    const settled = Promise.allSettled([
      convertWixLoyaltyCreditsToCoupon({ memberId: 'm-conc', contactId: 'c-conc', scope: 'flight', amountIls: 200, idempotencyKey: 'same-concurrent-key' }),
      convertWixLoyaltyCreditsToCoupon({ memberId: 'm-conc', contactId: 'c-conc', scope: 'flight', amountIls: 200, idempotencyKey: 'same-concurrent-key' }),
    ]);
    await vi.waitFor(() => expect(createCalls).toBe(1));
    releaseCreate();
    const [r1, r2] = await settled;
    expect(createCalls).toBe(1);
    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(fulfilled[0]?.status === 'fulfilled' && fulfilled[0].value.code).toBe('WIX-CONC-1');
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.status === 'rejected' && rejected[0].reason).toBeInstanceOf(WixLoyaltyDuplicateConversionError);
  });
});

describe('convertWixLoyaltyCreditsToGiftCard & listMemberLoyaltyGiftCards', () => {
  it('omits code for Wix auto-gen, deducts 2,200 pts, emails friend/sender fallback, flags obfuscated code, and handles email errors', async () => {
    const wix = mountGiftCard({ oauthToken: 'app-gc-1', giftCardsCreate: { giftCard: { id: 'gc-id-1', code: 'AUTO-WIX-9876' } } }, { id: 'acc-gc', revision: 4 });
    const res = await convertWixLoyaltyCreditsToGiftCard({
      memberId: 'mem-1', contactId: 'c-gc', senderEmail: 'captain@simdream.test', senderName: 'Captain Dana',
      friendName: 'Yael', friendEmail: 'yael@friend.test', personalMessage: 'Enjoy your 737 MAX flight!', idempotencyKey: 'retry-gc-01', nowMs: GC_NOW_MS,
    });
    const tag = await expectedGcTag('retry-gc-01');
    expect(res).toEqual({ giftCardId: 'gc-id-1', code: 'AUTO-WIX-9876', codeSuffix: '9876', amountIls: 200, pointsSpent: 2200, emailSent: true, remainingBalanceIls: 300, nextEligibleAt: null });
    expect(wix.bodiesFor('/adjust-points')).toEqual([{ amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 4 }]);
    const cardPayload = wix.bodiesFor<{ giftCard: Record<string, unknown> }>('/gift-cards/v1/gift-cards', 'POST')[0]?.giftCard;
    expect(cardPayload).not.toHaveProperty('code');
    expect(cardPayload).toMatchObject({ initialValue: { amount: '200' }, currency: 'ILS', source: 'MANUAL', notificationInfo: { recipient: { email: 'yael@friend.test', name: 'Yael' }, sender: { email: 'captain@simdream.test', name: 'Captain Dana' }, personalizedMessage: 'Enjoy your 737 MAX flight!' } });
    expect(wix.callsFor('/send-email')[0]).toMatchObject({ url: 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-id-1/send-email', body: { recipientEmail: 'yael@friend.test' } });

    const wSelf = mountGiftCard({ giftCardsCreate: { giftCard: { id: 'gc-self-1', code: '************9911', codeSuffix: '9911' } } }, { id: 'acc-self', revision: 2 });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-s', contactId: 'c-s', senderEmail: 'pilot@simdream.test', senderName: 'Captain Avi', nowMs: GC_NOW_MS }))
      .toMatchObject({ giftCardId: 'gc-self-1', codeObfuscated: true, codeSuffix: '9911', emailSent: true });
    expect(wSelf.bodiesFor('/send-email')[0]).toEqual({ recipientEmail: 'pilot@simdream.test' });
  });

  it.each(['no-email', 'email-500', 'email-throw'] as const)('returns emailSent: false without losing the card on %s', async (mode) => {
    const wix = mountGiftCard({
      giftCardsCreate: { giftCard: { id: 'gc-em-1', code: 'WIX-CARD-4321' } },
      giftCardSendEmail: () => { if (mode === 'email-throw') throw new Error('smtp drop'); return jsonResponse({ error: 'email fail' }, 500); },
    }, { id: 'acc-em' });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-em', contactId: 'c-em', ...(mode !== 'no-email' ? { friendEmail: 'friend@test.io' } : {}), nowMs: GC_NOW_MS }))
      .toMatchObject({ giftCardId: 'gc-em-1', code: 'WIX-CARD-4321', pointsSpent: 2200, emailSent: false });
    expect(wix.callsFor('/send-email')).toHaveLength(mode === 'no-email' ? 0 : 1);
  });

  it('rejects duplicates/low-balance, allows unlimited conversions, handles atomic rollback vs ambiguous skip, OCC 409, and disable-fail safety', async () => {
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
      const wix = mountGiftCard({
        loyaltyAccountById: { account: { id: 'acc-rb', revision: 9 } },
        adjustPoints: (c) => {
          const amt = (c.body as { amount: number }).amount;
          if (amt === 2200 && mode === 'rollback-also-fails') return jsonResponse({ error: 'rb boom' }, 500);
          return { account: { id: 'acc-rb', revision: amt === -2200 ? 4 : 10, points: { balance: amt === -2200 ? 400 : 2600 } } };
        },
        giftCardsCreate: () => (mode === 'missing-code' ? { giftCard: { id: 'gc-no-code' } } : jsonResponse({ error: 'invalid' }, 400)),
        giftCardDisable: { giftCard: { id: 'gc-no-code', disabledDate: '2026-11-15T12:00:00Z' } },
      }, { id: 'acc-rb', revision: 3, balance: 2600 });
      await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-rb', contactId: 'c-rb', idempotencyKey: `retry-gc-${mode}`, nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
      const tag = await expectedGcTag(`retry-gc-${mode}`);
      expect(wix.bodiesFor('/adjust-points')).toEqual([{ amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 3 }, { amount: 2200, description: `Friend Gift Card ₪200 rollback ${tag}`, revision: 9 }]);
    }

    for (const [ambigMode, handler] of [
      ['http-502', () => jsonResponse({ error: '502' }, 502)], ['http-504', () => jsonResponse({ error: '504' }, 504)],
      ['http-408', () => jsonResponse({ error: '408' }, 408)], ['network-throw', () => { throw new Error('socket closed'); }],
      ['malformed-200', () => new Response('<<<truncated', { status: 200 })],
    ] as const) {
      const wix = mountGiftCard({ giftCardsCreate: handler }, { id: 'acc-a', revision: 3, balance: 2600 });
      await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-a', contactId: 'c-a', idempotencyKey: `retry-${ambigMode}`, nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
      expect(wix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200]);
    }
    expect(errSpy).toHaveBeenCalledTimes(6);

    let tokCalls = 0;
    const oauthWix = mountGiftCard({
      oauthToken: () => (++tokCalls === 2 ? jsonResponse({ error: 'oauth blip' }, 503) : { access_token: `oa-${tokCalls}`, expires_in: 3600 }),
      loyaltyAccountById: { account: { id: 'acc-oa', revision: 6 } },
      adjustPoints: (c) => { const amt = (c.body as { amount: number }).amount; if (amt === -2200) resetManagedWixAppAuthForTests(); return { account: { id: 'acc-oa', revision: amt === -2200 ? 6 : 7, points: { balance: amt === -2200 ? 300 : 2500 } } }; },
    }, { id: 'acc-oa', revision: 5 });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-oa', contactId: 'c-oa', idempotencyKey: 'retry-oa', nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
    expect(oauthWix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200, 2200]);

    const rbTag = await expectedGcTag('retry-after-rb');
    mountGiftCard({
      loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-rr', points: { balance: 2500 } }] },
      loyaltyTransactions: [{ id: 'd1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${rbTag}`, createdDate: '2026-11-15T11:00:00Z' }, { id: 'r1', transactionType: 'ADJUST', amount: 2200, description: `Friend Gift Card ₪200 rollback ${rbTag}`, createdDate: '2026-11-15T11:00:02Z' }],
      loyaltyAccountById: { account: { id: 'acc-rr', revision: 12 } },
      adjustPoints: (c) => { expect((c.body as { revision?: number }).revision).toBe(12); return { account: { id: 'acc-rr', revision: 13, points: { balance: 300 } } }; },
      giftCardsCreate: { giftCard: { id: 'gc-rr', code: 'WIX-RETRY-OK' } },
    });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-rr', contactId: 'c-rr', idempotencyKey: 'retry-after-rb', nowMs: GC_NOW_MS })).toMatchObject({ giftCardId: 'gc-rr', remainingBalanceIls: 300 });

    let liveRev = 9; let rbAttempts = 0;
    const wR15 = mountGiftCard({
      loyaltyAccountById: () => ({ account: { id: 'acc-r15', revision: liveRev } }),
      adjustPoints: (c) => {
        if ((c.body as { amount: number }).amount === -2200) return { account: { id: 'acc-r15', revision: 4, points: { balance: 300 } } };
        if (++rbAttempts === 1) { liveRev = 10; return jsonResponse({ error: 'stale' }, 409); }
        return { account: { id: 'acc-r15', revision: 11, points: { balance: 2500 } } };
      },
      giftCardsCreate: jsonResponse({ error: '400' }, 400),
    }, { id: 'acc-r15', revision: 3 });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-r15', contactId: 'c-r15', idempotencyKey: 'retry-r15', nowMs: GC_NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
    expect(wR15.bodiesFor<{ amount: number; revision: number }>('/adjust-points').map((b) => ({ amount: b.amount, revision: b.revision }))).toEqual([{ amount: -2200, revision: 3 }, { amount: 2200, revision: 9 }, { amount: 2200, revision: 10 }]);

    const wDf = mountGiftCard({ giftCardsCreate: { giftCard: { id: 'gc-orphan-1' } }, giftCardDisable: jsonResponse({ error: 'disable failed' }, 500) }, { id: 'acc-df', revision: 7 });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-df', contactId: 'c-df', idempotencyKey: 'retry-df', nowMs: GC_NOW_MS })).rejects.toMatchObject({ name: 'WixGiftCardConversionError', status: 502 });
    expect(wDf.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200]);
  });

  it('listMemberLoyaltyGiftCards maps, filters unrelated/non-ILS/expired, sorts active-first, retries 401, and throws on 500/504/503', async () => {
    expect(await listMemberLoyaltyGiftCards('   ')).toEqual([]);
    let getCalls = 0;
    const wix = mountGiftCard({
      giftCardsGet: () => (++getCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : {
        giftCards: [
          { id: 'gc-1', code: 'WIX-ABCD-7788', initialValue: { amount: '200' }, balance: { amount: 150 }, createdDate: '2026-11-10T10:00:00Z', notificationInfo: { recipient: { email: 'friend@test.io', name: 'Noam' }, sender: { email: 'pilot+vip@test.io', name: 'Captain Pilot' } } },
          { _id: 'gc-2', codeSuffix: '9900', initialValue: { amount: 100 }, balance: { amount: '0' }, _createdDate: '2026-10-01T10:00:00Z', disabledDate: '2026-10-15T10:00:00Z', notificationInfo: { recipient: { email: 'PILOT+VIP@test.io' } } },
          { code: 'SKIP-NO-ID' },
        ],
      }),
    });
    const cards = await listMemberLoyaltyGiftCards('pilot+vip@test.io', GC_NOW_MS);
    expect(getCalls).toBe(2);
    expect(wix.callsFor('/gift-cards/v1/gift-cards?email=')[0]?.url).toBe('https://www.wixapis.com/gift-cards/v1/gift-cards?email=pilot%2Bvip%40test.io');
    expect(cards).toEqual([
      { id: 'gc-1', codeSuffix: '7788', initialValueIls: 200, balanceIls: 150, recipientEmail: 'friend@test.io', recipientName: 'Noam', senderEmail: 'pilot+vip@test.io', senderName: 'Captain Pilot', createdAt: '2026-11-10T10:00:00Z', disabled: false },
      { id: 'gc-2', codeSuffix: '9900', initialValueIls: 100, balanceIls: 0, recipientEmail: 'PILOT+VIP@test.io', createdAt: '2026-10-01T10:00:00Z', disabled: true },
    ]);

    createWixMockRouter({
      giftCardsGet: [
        { id: 'gc-unrelated', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z', notificationInfo: { sender: { email: 'stranger@other.test' } } },
        { id: 'gc-no-party', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z' },
        { id: 'gc-usd', currency: 'USD', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z', notificationInfo: { sender: { email: 'pilot@test.io' } } },
        { id: 'gc-expired', currency: 'ILS', balance: { amount: 200 }, createdDate: '2026-11-14T12:00:00Z', expirationDate: '2026-11-01T00:00:00Z', notificationInfo: { sender: { email: 'PILOT@TEST.IO' } } },
        { id: 'gc-zero-new', balance: { amount: 0 }, createdDate: '2026-11-13T10:00:00Z', notificationInfo: { recipient: { email: 'pilot@test.io' } } },
        { id: 'gc-active-old', balance: { amount: 120 }, createdDate: '2026-10-01T10:00:00Z', expirationDate: '2027-01-01T00:00:00Z', notificationInfo: { recipient: { email: 'pilot@test.io' } } },
        { id: 'gc-active-new', balance: { amount: 200 }, createdDate: '2026-11-10T10:00:00Z', notificationInfo: { sender: { email: 'pilot@test.io' } } },
      ],
    });
    expect((await listMemberLoyaltyGiftCards('pilot@test.io', GC_NOW_MS)).map((c) => ({ id: c.id, disabled: c.disabled, balanceIls: c.balanceIls }))).toEqual([
      { id: 'gc-active-new', disabled: false, balanceIls: 200 }, { id: 'gc-active-old', disabled: false, balanceIls: 120 },
      { id: 'gc-expired', disabled: true, balanceIls: 200 }, { id: 'gc-zero-new', disabled: false, balanceIls: 0 },
    ]);

    createWixMockRouter({ giftCardsGet: jsonResponse({ error: 'down' }, 500) });
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 500 });
    createWixMockRouter({ giftCardsGet: () => { throw new DOMException('timed out', 'TimeoutError'); } });
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 504 });
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 503 });
  });
});

describe('Fixed-shekel claims, pricing provider, guest benefits, member copy & client claim cache', () => {
  const CAPTAIN_60 = wixServiceIdFor('pkg-captain-60')!;
  const GRAND_120 = wixServiceIdFor('pkg-grand-120')!;
  const PRO_60 = wixServiceIdFor('pkg-pro-60')!;
  const FOF_90 = wixServiceIdFor('pkg-fear-of-flying-90')!;
  const PROMO_45 = wixServiceIdFor('pkg-promo-45')!;

  const priceBooking = (serviceId: string, startDate: string, token: string, contactDetails: WixPricingContactDetails | null = PILOT_CONTACT, extra: Partial<Parameters<typeof calculateWixBookingPrice>[1]> = {}) =>
    calculateWixBookingPrice({ bookedEntity: { slot: { serviceId, startDate, timezone: 'Asia/Jerusalem' } }, additionalFields: [{ id: CLAIM_FIELD_ID, value: token }], ...(contactDetails ? { contactDetails } : {}) }, { config: CONFIG, now: NOW, ...extra });

  async function withClaimRouteMocks(
    opts: { memberId: string; pricingMock: Record<string, unknown>; loyaltyMock: () => Promise<Record<string, unknown>> },
    run: (POST: (req: Request) => Promise<Response>) => Promise<void>
  ) {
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
    try {
      const { POST } = await import('@/app/api/wix/loyalty/claim/route');
      await run(POST);
    } finally {
      for (const m of mocked) vi.doUnmock(m);
    }
  }

  it('validates legacy birthday & fixed-shekel loyalty claims, rejects forged/unbound claims, prices with caps, and blocks coupon stacking', async () => {
    const legacy = await issuePromotionClaim({ promoKind: 'birthday', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-13', birthdayMonth: 11, birthdayDay: 25, discountPercent: 10, identityKeys: ['pilot-identity-key'], secret: SECRET, now: NOW });
    await expect(verifyPromotionClaim(legacy, SECRET, NOW)).resolves.toMatchObject({ v: 1, packageId: 'pkg-captain-60', birthdayMonthDay: '11-25', flightDate: '2026-11-13', promoKind: 'birthday', discountPercent: 10 });

    const keys = await birthdayClaimIdentityKeys({ email: 'captain@example.com' }, SECRET);
    const tokHold = await issuePromotionClaim({ promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', discountIls: 150, holdId: 'hold-abc123', identityKeys: keys, secret: SECRET, now: NOW });
    await expect(verifyPromotionClaim(tokHold, SECRET, NOW)).resolves.toMatchObject({ promoKind: 'loyalty', discountIls: 150, holdId: 'hold-abc123' });
    await expect(verifyPromotionClaim(`${tokHold}x`, SECRET, NOW)).resolves.toBeNull();
    await expect(verifyPromotionClaim(tokHold, SECRET, new Date('2026-11-01T12:11:00.000Z'))).resolves.toBeNull();
    const tokNoHold = await issuePromotionClaim({ promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', discountIls: 25, identityKeys: keys, secret: SECRET, now: NOW });
    expect((await verifyPromotionClaim(tokNoHold, SECRET, NOW))?.holdId).toBeUndefined();

    const base = { promoKind: 'loyalty' as const, packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', secret: SECRET, now: NOW };
    for (const bad of [{ ...base, discountIls: 100, identityKeys: [] }, { ...base, discountIls: 100, identityKeys: [''] }, { ...base, discountIls: 24, identityKeys: keys }, { ...base, discountIls: 5001, identityKeys: keys }, { ...base, discountIls: 50.5, identityKeys: keys }, { ...base, discountIls: 100, discountPercent: 10, identityKeys: keys }, { ...base, promoKind: 'prepaid', identityKeys: keys }, { ...base, discountPercent: 10, identityKeys: keys }]) {
      await expect(issuePromotionClaim(bad as unknown as IssuePromotionClaimInput)).rejects.toThrow(RangeError);
    }

    const exp = Math.floor(NOW.getTime() / 1_000) + 600;
    for (const payload of [
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, b: '11-15', k: 'birthday', c: 100, i: keys },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, b: '11-15', k: 'birthday', h: 'h1', i: keys },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, k: 'prepaid', c: 100, i: keys },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, k: 'prepaid', h: 'h1' },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, k: 'loyalty', c: 100, d: 10, i: keys },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, k: 'loyalty', c: 100 },
    ]) await expect(verifyPromotionClaim(await signRawClaimPayload(payload, SECRET), SECRET, NOW)).resolves.toBeNull();

    const parseSpy = vi.spyOn(JSON, 'parse');
    await expect(verifyPromotionClaim(`${Buffer.from('{{{bad', 'utf8').toString('base64url')}.${Buffer.from('0'.repeat(32), 'utf8').toString('base64url')}`, SECRET, NOW)).resolves.toBeNull();
    expect(parseSpy).not.toHaveBeenCalled();
    parseSpy.mockRestore();

    stubManagedWixEnv();
    createWixMockRouter({ extendedBookings: [] });
    for (const [packageId, serviceId, flightDate, startDate, discountIls, expectedPrice, expectedDiscount] of [
      ['pkg-captain-60', CAPTAIN_60, '2026-11-15', '2026-11-15T09:00:00.000Z', 300, 390, 300],
      ['pkg-captain-60', CAPTAIN_60, '2026-11-15', '2026-11-15T09:00:00.000Z', 400, 390, 300],
      ['pkg-grand-120', GRAND_120, '2026-11-15', '2026-11-15T09:00:00.000Z', 600, 900, 300],
      ['pkg-captain-60', CAPTAIN_60, '2026-11-18', '2026-11-18T17:00:00.000Z', 300, 483, 207],
      ['pkg-pro-60', PRO_60, '2026-11-15', '2026-11-15T09:00:00.000Z', 200, 750, 200],
      ['pkg-fear-of-flying-90', FOF_90, '2026-11-15', '2026-11-15T09:00:00.000Z', 150, 540, 150],
    ] as const) {
      const claim = await issueWixLoyaltyPricingClaimToken({ packageId, serviceId, flightDate, discountIls, holdId: 'hold-cap', identityContacts: [{ email: '  ' }, { email: 'captain@example.com', phone: '050-1234567' }], config: CONFIG, now: NOW });
      await expect(priceBooking(serviceId, startDate, claim.token)).resolves.toEqual({ ok: true, calculatedPrice: expectedPrice, birthdayApplied: false, discountApplied: true, discountPercent: 0, discountIls: expectedDiscount, promoKind: 'loyalty' });
    }

    const promoClaim = await issueWixLoyaltyPricingClaimToken({ packageId: 'pkg-promo-45', serviceId: PROMO_45, flightDate: '2026-11-15', discountIls: 100, identityContacts: [{ email: 'captain@example.com' }], config: CONFIG, now: NOW });
    await expect(priceBooking(PROMO_45, '2026-11-15T09:00:00.000Z', promoClaim.token)).resolves.toMatchObject({ calculatedPrice: 490, discountApplied: false });

    const emailDigest = await signHmacHex('email:captain@example.com', SECRET);
    const claimToken = await issuePromotionClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', promoKind: 'loyalty', discountIls: 150, identityKeys: [emailDigest], secret: SECRET, now: NOW });
    await expect(priceBooking(CAPTAIN_60, '2026-11-15T09:00:00.000Z', claimToken, { email: '  CAPTAIN@Example.com ' })).resolves.toMatchObject({ calculatedPrice: 540, birthdayApplied: false, discountApplied: true, discountIls: 150 });
    for (const c of [{ email: 'other@example.com' }, null]) await expect(priceBooking(CAPTAIN_60, '2026-11-15T09:00:00.000Z', claimToken, c)).resolves.toMatchObject({ calculatedPrice: 690, discountApplied: false });
    await expect(priceBooking(CAPTAIN_60, '2026-11-15T09:00:00.000Z', claimToken, { email: 'captain@example.com' }, { verifyIdentity: vi.fn().mockReturnValue(false) })).resolves.toMatchObject({ calculatedPrice: 690, discountApplied: false });

    expect(evaluateBirthdayCouponViolations({ validationInfo: { cart: { appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'CREW-ABCDEFGH' } }], lineItems: [{ catalogReference: { options: { bookingAdditionalFields: [{ id: CLAIM_FIELD_ID, value: claimToken }] } } }] } } }, { claimFieldId: CLAIM_FIELD_ID }).violations)
      .toEqual([{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } }, description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION }]);
    expect(evaluateBirthdayCouponViolations({ validationInfo: { cart: { lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: claimToken }] }] } } }, { claimFieldId: CLAIM_FIELD_ID }).violations).toEqual([]);
  });

  it('POST /api/wix/loyalty/claim handles rollback 409 retry and rejects past/beyond-horizon flightDate with 400', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const adjustCalls: Array<Record<string, unknown>> = [];
    class MockErr extends Error { constructor(m: string, readonly status?: number) { super(m); } }
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await withClaimRouteMocks({
        memberId: 'mem-rb-409',
        pricingMock: { issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValue(new Error('mint failed')) },
        loyaltyMock: async () => ({
          WixLoyaltyUpstreamError: MockErr,
          ensureWixLoyaltyAccountRevision: async (_id: string, rev?: string) => rev,
          formatTaggedLoyaltyDescription: (p: string, t: string) => `${p} ${t}`,
          getWixLoyaltyAccountByContactId: vi.fn().mockResolvedValue({ accountId: 'acc-rb-409', contactId: 'contact-mem-rb-409', balanceIls: 3000, totalEarnedIls: 3000, revision: '4', lastActivityAt: null, transactions: [] }),
          adjustWixLoyaltyPoints: vi.fn(async (input: Record<string, unknown>) => {
            adjustCalls.push(input);
            if (adjustCalls.length === 1) return { newBalanceIls: 1500, revision: '5' };
            if (adjustCalls.length === 2) throw new MockErr('stale revision', 409);
            return { newBalanceIls: 3000, revision: '7' };
          }),
        }),
      }, async (POST) => {
        const res = await POST(new Request('https://simdream.co.il/api/wix/loyalty/claim', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' }, body: JSON.stringify({ packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', email: 'captain@example.com', redeemIls: 150 }) }));
        expect(res.status).toBe(503);
        expect(adjustCalls).toHaveLength(3);
        expect(adjustCalls[0]).toMatchObject({ amount: -1500, revision: '4', requireRevision: true });
        expect(adjustCalls[1]).toMatchObject({ amount: 1500, revision: '5' });
        expect(adjustCalls[2]).not.toHaveProperty('revision');
      });
    } finally {
      vi.useRealTimers();
    }

    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const getAccountSpy = vi.fn();
    await withClaimRouteMocks({
      memberId: 'mem-horizon',
      pricingMock: { issueWixLoyaltyPricingClaimToken: vi.fn() },
      loyaltyMock: async () => ({ ...(await vi.importActual<typeof import('@/lib/wix/loyalty')>('@/lib/wix/loyalty')), getWixLoyaltyAccountByContactId: getAccountSpy }),
    }, async (POST) => {
      for (const flightDate of ['2020-01-01', '2099-01-01']) {
        const res = await POST(new Request('https://simdream.co.il/api/wix/loyalty/claim', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' }, body: JSON.stringify({ packageId: 'pkg-captain-60', flightDate, startTime: '11:00', email: 'captain@example.com', redeemIls: 150 }) }));
        expect(res.status).toBe(400);
      }
      expect(getAccountSpy).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  it('checkGuestLoyaltyBenefits detects points/vouchers/rank_perks in <=3 calls, supports phone/tier.points, caps contacts, and fails soft', async () => {
    const GUEST_NOW = new Date('2026-11-15T12:00:00.000Z');
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await checkGuestLoyaltyBenefits({ email: '  ', phone: '' }, GUEST_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
    expect(noopFetch).not.toHaveBeenCalled();

    stubManagedWixEnv();
    const wEmail = createWixMockRouter({
      contactsQuery: [{ id: 'c-email-1' }],
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-1', contactId: 'c-email-1', tier: { name: 'First Officer' }, balance: 690, earned: 1690 }),
      loyaltyCouponsQuery: [{ id: 'lc-used', status: 'APPLIED', couponReference: { code: 'SECRET-USED' } }, { id: 'lc-active', status: 'ACTIVE', couponReference: { code: 'SECRET-LIVE' } }],
    });
    const res = await checkGuestLoyaltyBenefits({ email: '  Pilot@Example.COM ', phone: '050-123-4567' }, GUEST_NOW);
    expect(res).toEqual({ hasBenefits: true, benefitKinds: ['points', 'vouchers', 'rank_perks'] });
    expect(JSON.stringify(res)).not.toMatch(/SECRET-LIVE|c-email-1|690/);
    expect(wEmail.calls.filter((c) => !c.url.endsWith('/oauth2/token'))).toHaveLength(3);

    const wPhone = createWixMockRouter({ contactsQuery: [{ id: 'c-vet' }], loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'c-vet', balance: 0, earned: 1500 }), loyaltyCouponsQuery: [{ id: 'lc-arch', status: 'ARCHIVED', couponReference: { code: 'OLD' } }] });
    expect(await checkGuestLoyaltyBenefits({ phone: '050-123-4567' }, GUEST_NOW)).toEqual({ hasBenefits: true, benefitKinds: ['rank_perks'] });
    expect(wPhone.bodiesFor<{ query: { filter: unknown } }>('/contacts/v4/contacts/query')[0]?.query.filter).toEqual({ 'info.phones.e164Phone': { $eq: '+972501234567' } });

    createWixMockRouter({ contactsQuery: [{ id: 'c-tp' }], loyaltyAccount: makeLoyaltyAccount({ id: 'acc-tp', contactId: 'c-tp', tier: { id: 'tier-fo', points: 1800 }, balance: 0, earned: 0 }), loyaltyCouponsQuery: [] });
    expect(await checkGuestLoyaltyBenefits({ email: 'tierpts@example.com' }, GUEST_NOW)).toEqual({ hasBenefits: true, benefitKinds: ['rank_perks'] });

    const wCap = createWixMockRouter({ contactsQuery: [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }], loyaltyAccount: null });
    expect(await checkGuestLoyaltyBenefits({ email: 'many@example.com' }, GUEST_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
    expect(wCap.bodiesFor<{ query: { filter: { contactId: { $eq: string } } } }>('/loyalty-accounts/v1/accounts/query').map((b) => b.query.filter.contactId.$eq)).toEqual(['c1']);

    vi.stubEnv('WIX_CLIENT_ID', '');
    expect(await checkGuestLoyaltyBenefits({ email: 'pilot@example.com' }, GUEST_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
    stubManagedWixEnv();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    expect(await checkGuestLoyaltyBenefits({ email: 'err@example.com' }, GUEST_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
  });

  it('ships complete 7-locale member copy and caches client claims with TTL/input/addon-order invalidation', async () => {
    for (const lang of ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'] as const) {
      const copy = resolveNamespaceCopy('crew-club-member', lang);
      const leaves = collectStrings(copy, lang);
      expect(leaves.length).toBeGreaterThan(20);
      expect(leaves.filter(([, text]) => text.trim() === '')).toEqual([]);
      expect(copy.dashboard.convertPlanCta).toContain('{amount}');
      expect(copy.dashboard.convertTierCta).toContain('{amount}');
    }
    expect(resolveNamespaceCopy('crew-club-member', 'xx' as Language)).toEqual(CREW_CLUB_MEMBER_COPY.en);

    const BASE_IN = { packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', redeemIls: 150, pilotEmail: ' Captain@Example.com ', pilotPhone: ' 050-1234567 ' };
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    await expect(requestWixLoyaltyPricingClaim({ ...BASE_IN, pilotEmail: 'not-an-email' }, 'tok', 'Fallback')).rejects.toBeInstanceOf(WixBirthdayClaimContactError);
    expect(noopFetch).not.toHaveBeenCalled();

    for (const bad of [jsonResponse({ error: 'conflict' }, 409), new Response('not json', { status: 200 }), jsonResponse('primitive', 200), jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID }, 200)]) {
      vi.stubGlobal('fetch', vi.fn(async () => bad));
      await expect(requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).rejects.toThrow('Fallback msg');
    }

    let nowMs = Date.parse('2026-11-15T10:00:00.000Z');
    vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    let seq = 0;
    const cacheWix = createWixMockRouter({
      routes: [{
        match: '/api/wix/loyalty/claim',
        handle: (c) => {
          const b = c.body as { redeemIls?: number; upgradeId?: string; phone?: string };
          if (!b.phone && !b.upgradeId) return { applied: false };
          return { applied: true, fieldId: CLAIM_FIELD_ID, token: `signed.token.${++seq}`, discountIls: b.upgradeId ? 90 : (b.redeemIls ?? 150) };
        },
      }],
    });
    const first = await requestWixLoyaltyPricingClaim(BASE_IN, 'member-access-token', 'Fallback');
    expect(await requestWixLoyaltyPricingClaim({ ...BASE_IN, pilotEmail: 'captain@example.com', pilotPhone: '050-1234567' }, 'member-access-token', 'Fallback')).toEqual(first);
    expect(cacheWix.calls).toHaveLength(1);
    expect(cacheWix.calls[0]?.headers.authorization).toBe('Bearer member-access-token');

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
    const failFetch = vi.fn().mockResolvedValueOnce(jsonResponse({ error: '503' }, 503)).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(jsonResponse({ applied: false })).mockResolvedValueOnce(jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID, token: 'recovered', discountIls: 150 }));
    vi.stubGlobal('fetch', failFetch);
    await expect(requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).rejects.toThrow('Fallback msg');
    await expect(requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).rejects.toThrow('offline');
    await expect(requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).resolves.toBeNull();
    const ok = await requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg');
    expect(await requestWixLoyaltyPricingClaim(BASE_IN, 'tok', 'Fallback msg')).toEqual(ok);
    expect(failFetch).toHaveBeenCalledTimes(4);
  });
});
