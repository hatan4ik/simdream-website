import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WixBirthdayClaimContactError } from '@/lib/booking/client/wix-birthday-claim';
import { clearWixLoyaltyClaimCache, LOYALTY_CLAIM_REUSE_MS, requestWixLoyaltyPricingClaim } from '@/lib/booking/client/wix-loyalty-claim';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import type { Language } from '@/lib/i18n/translations';
import { isCrewClubOffPeakDeparture } from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_MEMBER_COPY } from '@/lib/loyalty/member-copy';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION, evaluateBirthdayCouponViolations } from '@/lib/wix/birthday-coupon-validation';
import {
  createWixBirthdayPricingClaim,
  issuePromotionClaim,
  verifyPromotionClaim,
  verifyWixBirthdayPricingClaim,
  type IssuePromotionClaimInput,
} from '@/lib/wix/birthday-pricing-claim';
import {
  calculateWixBirthdayBookingPrice,
  calculateWixBookingPrice,
  issueWixLoyaltyPricingClaimToken,
  type WixBirthdayPricingProviderConfig,
  type WixPricingContactDetails,
} from '@/lib/wix/birthday-pricing-server';
import { wixDepartureFromStartDate } from '@/lib/wix/booking-grid-policy';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import {
  adjustWixLoyaltyPoints,
  formatTaggedLoyaltyDescription,
  getWixLoyaltyAccountByContactId,
  resolveLiveWixAccountRank,
  resolveMemberCrewClubSnapshot,
  WixLoyaltyUpstreamError,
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
import { checkGuestLoyaltyBenefits } from '@/lib/wix/loyalty-guest-benefits';
import { paginateWixCursor } from '@/lib/wix/pagination';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { stringLeaves as collectStrings } from './_support/i18n-helpers';
import {
  createWixMockRouter,
  jsonResponse,
  makeLoyaltyAccount,
  MANAGED_WIX_TEST_ENV,
  resetLoyaltyTestCaches,
  signHmacHex,
  signRawClaimPayload,
  stubManagedWixEnv,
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
const PILOT_CONTACT: WixPricingContactDetails = { email: 'captain@example.com', phone: '+972501234567' };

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
  it('fetches/normalizes accounts & transactions, degrades on tx errors, retries 401 once, and maps upstream errors', async () => {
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
    const summary = await getWixLoyaltyAccountByContactId('contact-v1');
    expect(wV1.bodiesFor('/loyalty-transactions/v1/loyalty-transactions/query')[0]).toEqual({ query: { filter: { accountId: { $eq: 'acc-v1' } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 25 } } });
    expect(summary).toMatchObject({ accountId: 'acc-v1', balanceIls: 180, totalEarnedIls: 420, revision: '12', lastActivityAt: '2026-10-25T14:30:00Z' });

    createWixMockRouter({ loyaltyAccount: null });
    expect(await getWixLoyaltyAccountByContactId('missing-contact')).toBeNull();

    createWixMockRouter({ loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-2', contactId: 'contact-2', points: { balance: -15, earned: 90 } }] }, loyaltyTransactions: jsonResponse({ message: 'err' }, 500) });
    expect(await getWixLoyaltyAccountByContactId('contact-2')).toEqual({ accountId: 'acc-2', contactId: 'contact-2', balanceIls: 0, totalEarnedIls: 90, tierId: null, lastActivityAt: null, transactions: [] });
    createWixMockRouter({ loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-3', points: { balance: 100 } }] }, loyaltyTransactions: () => { throw new Error('blip'); } });
    expect((await getWixLoyaltyAccountByContactId('contact-3'))?.transactions).toEqual([]);

    // 401 retry + second 401 failure
    resetManagedWixAppAuthForTests();
    let tokCalls = 0;
    let qCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${++tokCalls}`, expires_in: 3600 }),
      loyaltyAccount: (c) => (++qCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : (expect(c.headers.authorization).toBe('tok-2'), { loyaltyAccounts: [] })),
    });
    expect(await getWixLoyaltyAccountByContactId('contact-retry')).toBeNull();
    expect({ tokCalls, qCalls }).toEqual({ tokCalls: 2, qCalls: 2 });

    createWixMockRouter({ loyaltyAccount: jsonResponse({ error: 'unauthorized' }, 401) });
    await expect(getWixLoyaltyAccountByContactId('contact-401')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 401 });

    // Upstream error mapping
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 503 });
    stubManagedWixEnv();
    for (const [setup, status] of [
      [() => createWixMockRouter({ oauthToken: jsonResponse({ error: 'oauth' }, 500) }), 500],
      [() => createWixMockRouter({ oauthToken: () => { throw new Error('ECONNREFUSED'); } }), 503],
      [() => createWixMockRouter({ loyaltyAccount: jsonResponse({ error: 'boom' }, 500) }), 500],
      [() => createWixMockRouter({ loyaltyAccount: { loyaltyAccounts: [{ id: '' }] } }), 502],
      [() => createWixMockRouter({ loyaltyAccount: () => { throw new DOMException('timed out', 'TimeoutError'); } }), 504],
      [() => createWixMockRouter({ loyaltyAccount: () => { throw new Error('socket hang up'); } }), 502],
    ] as const) {
      resetManagedWixAppAuthForTests();
      setup();
      await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status });
    }
  });

  it('adjusts/earns points with 401 retry, revision OCC, and 100-char description truncation', async () => {
    stubManagedWixEnv();
    for (const bad of [{ accountId: '', amount: -50, description: 'd', idempotencyKey: 'k1' }, { accountId: 'acc-1', amount: 0, description: 'd', idempotencyKey: 'k1' }, { accountId: 'acc-1', amount: 12.5, description: 'd', idempotencyKey: 'k1' }, { accountId: 'acc-1', amount: 50, description: 'd', idempotencyKey: '   ' }]) {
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

    // requireRevision OCC without revision fails 409 before network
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
  const MOCK_WIX_REWARDS = {
    rewards: [
      { id: 'rwd-inactive', active: false, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } } },
      { id: 'rwd-flight-200', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } } },
      { id: 'rwd-plan-800', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'pricingPlans' }, fixedAmount: { configsByTier: [{ amount: 800 }] } } },
    ],
  };

  it('redeems flight/plan/tiered vouchers via member & managed fallback, honors env reward IDs, and caches rewards', async () => {
    stubManagedWixEnv();
    for (const scope of [undefined, 'flight'] as const) {
      resetLoyaltyTestCaches();
      const wix = createWixMockRouter({
        loyaltyAccount: makeLoyaltyAccount({ id: 'acc-conv', contactId: 'c-conv', revision: '5', tier: { name: 'Fleet Captain' }, balance: 2500 }),
        loyaltyTransactions: [], loyaltyMyCoupons: { loyaltyCoupons: [] }, loyaltyRewards: MOCK_WIX_REWARDS,
        loyaltyRedeemCoupon: { coupon: { id: 'lcpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200A' } } },
      });
      expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, ...(scope ? { scope } : {}), memberAccessToken: scope ? 'Bearer mem-access-1' : 'mem-access-1' }))
        .toEqual({ id: 'lcpn-200', code: 'WIX-FLT200A', amountIls: 200, pointsSpent: 1800, scope: 'flight', minOrderIls: 450, remainingBalanceIls: 700 });
      expect(wix.callsFor('/redeem-my-coupon')[0]).toMatchObject({ headers: { authorization: 'Bearer mem-access-1' }, body: { rewardId: 'rwd-flight-200' } });
      await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, memberAccessToken: 'mem-access-1' });
      expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(1);
      resetLoyaltyRewardCacheForTests();
      await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, memberAccessToken: 'mem-access-1' });
      expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(2);
    }

    // Managed fallback on 403 + env reward ID
    resetLoyaltyTestCaches();
    const wPlan = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-plan', contactId: 'c-plan', revision: '7', tier: { name: 'Fleet Captain' }, balance: 6000 }),
      loyaltyTransactions: [], loyaltyMyCoupons: { loyaltyCoupons: [] }, loyaltyCouponsQuery: [], loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyRedeemCoupon: jsonResponse({ error: 'forbidden' }, 403),
      loyaltyCouponsCreate: { coupon: { _id: 'lcpn-plan-800', status: 'ACTIVE', couponReference: { code: 'WIX-PLN800B' } } },
    });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-plan', contactId: 'c-plan', scope: 'plan', amountIls: 800, idempotencyKey: 'req-plan-800', memberAccessToken: 'mem-403-tok' }))
      .toEqual({ id: 'lcpn-plan-800', code: 'WIX-PLN800B', amountIls: 800, pointsSpent: 5200, scope: 'plan', minOrderIls: 2500, remainingBalanceIls: 800 });
    expect(wPlan.bodiesFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toEqual([{ rewardId: 'rwd-plan-800', loyaltyAccountId: 'acc-plan' }]);

    vi.stubEnv('WIX_LOYALTY_PLAN_REWARD_ID', 'rwd-env-plan-800');
    resetLoyaltyRewardCacheForTests();
    const wEnv = createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-plan', contactId: 'c-plan', tier: { name: 'Fleet Captain' }, balance: 5500 }), loyaltyTransactions: [], loyaltyCouponsQuery: [], loyaltyRewards: MOCK_WIX_REWARDS, loyaltyCouponsCreate: { coupon: { couponReference: { code: 'WIX-ENV800' } } } });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-plan', contactId: 'c-plan', scope: 'plan', amountIls: 800 })).toMatchObject({ code: 'WIX-ENV800', pointsSpent: 5200, remainingBalanceIls: 300 });
    expect(wEnv.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(0);
    vi.stubEnv('WIX_LOYALTY_PLAN_REWARD_ID', '');

    // Option 1 all 8 tiered conversions
    let activeTierName = 'Cadet';
    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-tiers', contactId: 'c-tiers', revision: '3', tier: { name: activeTierName }, balance: 6000 })] }),
      loyaltyTransactions: [], loyaltyCouponsQuery: [], loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsCreate: { coupon: { id: 'lcpn-tier', status: 'ACTIVE', couponReference: { code: 'WIX-TIER1' } } },
    });
    for (const [scope, tierName, amountIls, expectedPoints] of [
      ['flight', 'Cadet', 50, 600], ['flight', 'First Officer', 100, 1000], ['flight', 'Captain', 150, 1400], ['flight', 'Fleet Captain', 200, 1800],
      ['plan', 'Cadet', 200, 1500], ['plan', 'First Officer', 400, 2700], ['plan', 'Captain', 650, 4200], ['plan', 'Fleet Captain', 800, 5200],
    ] as const) {
      activeTierName = tierName;
      expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-t', contactId: 'c-tiers', scope, amountIls })).toMatchObject({ amountIls, pointsSpent: expectedPoints, remainingBalanceIls: 6000 - expectedPoints });
    }
  });

  it('rejects invalid tiers/low balance, retries 401, maps upstream errors, lists coupons, and enforces duplicate/tier/skew guards', async () => {
    for (const invalid of [{ amountIls: 25 }, { amountIls: 75 }, { amountIls: 300 }, { scope: 'flight' as const, amountIls: 75 }, { scope: 'flight' as const, amountIls: 800 }, { scope: 'plan' as const, amountIls: 100 }, { scope: 'plan' as const, amountIls: 999 }, { scope: 'invalid' as 'flight', amountIls: 200 }]) {
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', ...invalid })).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 400 });
    }

    stubManagedWixEnv();
    const fcAccount = makeLoyaltyAccount({ id: 'acc-fc', tier: { name: 'Fleet Captain' }, balance: 2000 });
    for (const [acc, scope, amt] of [[null, 'flight', 200], [makeLoyaltyAccount({ id: 'a', tier: { name: 'Fleet Captain' }, balance: 1799 }), 'flight', 200], [makeLoyaltyAccount({ id: 'a', tier: { name: 'Fleet Captain' }, balance: 5199 }), 'plan', 800]] as const) {
      createWixMockRouter({ loyaltyAccount: acc, loyaltyTransactions: [] });
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', scope, amountIls: amt })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
    }

    // 401 retries on rewards & create
    resetLoyaltyTestCaches();
    let rCalls = 0; let cCalls = 0; let tCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `app-401-${++tCalls}`, expires_in: 3600 }),
      loyaltyAccount: fcAccount, loyaltyTransactions: [], loyaltyCouponsQuery: [],
      loyaltyRewards: () => (++rCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : MOCK_WIX_REWARDS),
      loyaltyCouponsCreate: () => (++cCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : { coupon: { id: 'c-ok', couponReference: { code: 'WIX-RETRY1' } } }),
    });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c-401', amountIls: 200 })).toMatchObject({ code: 'WIX-RETRY1', pointsSpent: 1800, remainingBalanceIls: 200 });
    expect({ rCalls, cCalls, tCalls }).toEqual({ rCalls: 2, cCalls: 2, tCalls: 3 });

    // Upstream 409 insufficient points + 503/500/502/504 errors
    createWixMockRouter({ loyaltyAccount: fcAccount, loyaltyTransactions: [], loyaltyCouponsQuery: [], loyaltyRewards: MOCK_WIX_REWARDS, loyaltyCouponsCreate: jsonResponse({ message: 'Not enough points balance' }, 409) });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', amountIls: 200 })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    resetLoyaltyRewardCacheForTests();
    createWixMockRouter({ loyaltyAccount: fcAccount, loyaltyTransactions: [], loyaltyRewards: { rewards: [] } });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c1', amountIls: 200 })).rejects.toMatchObject({ status: 503 });

    for (const [mode, expectedStatus] of [['http-500', 500], ['malformed-json', 502], ['missing-code', 502], ['member-throw', 502], ['dup-check-503', 503], ['timeout', 504], ['bad-rewards-json', 502], ['oauth-500', 500], ['missing-creds', 503]] as const) {
      resetLoyaltyTestCaches();
      stubManagedWixEnv();
      let oa = 0;
      createWixMockRouter({
        oauthToken: () => (++oa > 1 && mode === 'oauth-500' ? jsonResponse({ error: 'oauth' }, 500) : { access_token: 'app-oa', expires_in: 3600 }),
        loyaltyAccount: fcAccount,
        loyaltyTransactions: () => { if (mode === 'oauth-500') resetManagedWixAppAuthForTests(); if (mode === 'missing-creds') vi.stubEnv('WIX_CLIENT_ID', ''); return { loyaltyTransactions: [] }; },
        loyaltyMyCoupons: mode === 'dup-check-503' ? jsonResponse({ error: '503' }, 503) : { loyaltyCoupons: [] },
        loyaltyCouponsQuery: mode === 'dup-check-503' ? jsonResponse({ error: '503' }, 503) : [],
        loyaltyRewards: () => (mode === 'timeout' ? (() => { throw new DOMException('timed out', 'TimeoutError'); })() : mode === 'bad-rewards-json' ? new Response('not-json', { status: 200 }) : MOCK_WIX_REWARDS),
        loyaltyRedeemCoupon: () => { throw new Error('member net err'); },
        loyaltyCouponsCreate: () => (mode === 'http-500' ? jsonResponse({ error: '500' }, 500) : mode === 'malformed-json' ? new Response('<<<bad', { status: 200 }) : { coupon: { id: 'no-code' } }),
      });
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'm-f', contactId: 'c-f', amountIls: 200, ...(mode === 'member-throw' || mode === 'dup-check-503' ? { memberAccessToken: 'tok' } : {}) })).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: expectedStatus });
    }

    // listMemberWixLoyaltyCoupons + member/managed fallback + 500
    stubManagedWixEnv();
    expect(await listMemberWixLoyaltyCoupons({})).toEqual([]);
    const wList = createWixMockRouter({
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
    // Multi-page /my-coupons failure on page 2 falls back to managed-app POST /query instead of truncating
    let myCouponsCalls = 0;
    const wPage2Fail = createWixMockRouter({
      loyaltyMyCoupons: () => {
        myCouponsCalls += 1;
        return myCouponsCalls === 1
          ? {
              loyaltyCoupons: [{ id: 'lc-p1', status: 'ACTIVE', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-P1', name: '₪200 Flight' } }],
              pagingMetadata: { hasNext: true, cursors: { next: 'cur-p2' } },
            }
          : jsonResponse({ error: 'transient page 2 failure' }, 502);
      },
      loyaltyCouponsQuery: {
        loyaltyCoupons: [
          { id: 'lc-full-2', status: 'ACTIVE', createdDate: '2026-11-02T10:00:00Z', couponReference: { code: 'CODE-FULL-2', name: '₪200 Flight' } },
          { id: 'lc-full-1', status: 'ACTIVE', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-FULL-1', name: '₪200 Flight' } },
        ],
      },
    });
    expect(await listMemberWixLoyaltyCoupons({ accountId: 'acc-p2', memberAccessToken: 'mem-tok' })).toEqual([
      { id: 'lc-full-2', code: 'CODE-FULL-2', name: '₪200 Flight', amountIls: 200, scope: 'flight', status: 'ACTIVE', createdAt: '2026-11-02T10:00:00Z' },
      { id: 'lc-full-1', code: 'CODE-FULL-1', name: '₪200 Flight', amountIls: 200, scope: 'flight', status: 'ACTIVE', createdAt: '2026-11-01T10:00:00Z' },
    ]);
    expect(wPage2Fail.callsFor('/my-coupons')).toHaveLength(2);
    expect(wPage2Fail.callsFor('/loyalty-coupons/v1/coupons/query')).toHaveLength(1);

    // paginateWixCursor marks truncated=true when hasNext=true but nextCursor is missing in non-strict mode
    const missingCursorRes = await paginateWixCursor<string>({
      maxPages: 3,
      fetchPage: async () => ({ items: ['a', 'b'], hasNext: true, nextCursor: '   ' }),
    });
    expect(missingCursorRes).toEqual({ items: ['a', 'b'], truncated: true });

    createWixMockRouter({ loyaltyCouponsQuery: jsonResponse({ error: 'boom' }, 500) });
    await expect(listMemberWixLoyaltyCoupons({ accountId: 'acc-q1' })).rejects.toMatchObject({ status: 500 });

    // Revision 0, tag truncation, pagination, tier mismatch, per-isolate idempotency, tier.points, and -30s clock skew
    resetLoyaltyTestCaches();
    const wRev0 = createWixMockRouter({ loyaltyAccountById: { account: { id: 'acc-rev0', revision: 99 } }, adjustPoints: { account: { id: 'acc-rev0', revision: 1, points: { balance: 100 } } } });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-rev0', amount: -50, description: 'Rev zero', revision: '0' })).toEqual({ newBalanceIls: 100, revision: '1' });
    expect(wRev0.callsFor('/loyalty-accounts/v1/accounts/acc-rev0', 'GET')).toHaveLength(0);
    await expect(adjustWixLoyaltyPoints({ accountId: 'acc-rev0', amount: 50, description: 'Earn', mode: 'earn' })).rejects.toMatchObject({ status: 400 });

    const tagged = formatTaggedLoyaltyDescription('Crew Club flight earn (pkg-captain-60, pkg-ultimate-90, pkg-grand-120, pkg-assessment-prep-120)', '[order:11111111-2222-3333-4444-555555555555]');
    expect(tagged.length).toBeLessThanOrEqual(100);
    expect(tagged.endsWith('[order:11111111-2222-3333-4444-555555555555]')).toBe(true);

    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-pg', contactId: 'c-pg', balance: 300 }),
      loyaltyTransactions: (c) =>
        !(c.body as { query: { cursorPaging: { cursor?: string } } }).query.cursorPaging.cursor
          ? { loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({ id: `tx-${i}`, transactionType: 'EARN', amount: 10, description: `Item ${i}`, createdDate: '2026-10-01T10:00:00Z' })), pagingMetadata: { hasNext: true, cursors: { next: 'tx-cursor-2' } } }
          : { loyaltyTransactions: [{ id: 'tx-25', transactionType: 'EARN', amount: 60, description: 'Older [order:ord-old]', createdDate: '2026-09-01T10:00:00Z' }], pagingMetadata: { hasNext: false } },
    });
    expect((await getWixLoyaltyAccountByContactId('c-pg', { strict: true, maxPages: 5 }))?.transactions).toHaveLength(26);
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-e', balance: 100 }), loyaltyTransactions: jsonResponse({}, 500) });
    await expect(getWixLoyaltyAccountByContactId('c-e', { strict: true })).rejects.toMatchObject({ status: 500 });

    // Tier mismatch + older coupon allowed + per-isolate idempotency + tier.points + clock skew
    resetLoyaltyTestCaches();
    let balance = 4000;
    let activeCoupons: Array<Record<string, unknown>> = [{ id: 'lc-old', status: 'ACTIVE', rewardId: 'rwd-flight-200', createdDate: new Date(Date.now() - 120_000).toISOString(), couponReference: { code: 'WIX-OLD' } }];
    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-fo', contactId: 'c-fo', revision: 2, tier: { id: 'tier-fo', points: 1800 }, balance, earned: 1800 })] }),
      loyaltyTransactions: [], loyaltyRewards: MOCK_WIX_REWARDS, extendedBookings: [], pricingPlanOrders: [],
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
    stubManagedWixEnv();
    resetLoyaltyTestCaches();
    let releaseCreate!: () => void;
    let createCalls = 0;
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-conc', contactId: 'c-conc', revision: '2', tier: { name: 'Fleet Captain' }, balance: 4000 }),
      loyaltyTransactions: [],
      loyaltyCouponsQuery: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsCreate: () => {
        createCalls += 1;
        return new Promise<Response>((resolve) => {
          releaseCreate = () => resolve(jsonResponse({ coupon: { id: 'lc-conc', status: 'ACTIVE', couponReference: { code: 'WIX-CONC-1' } } }));
        });
      },
    });

    const first = convertWixLoyaltyCreditsToCoupon({ memberId: 'm-conc', contactId: 'c-conc', scope: 'flight', amountIls: 200, idempotencyKey: 'same-concurrent-key' });
    const second = convertWixLoyaltyCreditsToCoupon({ memberId: 'm-conc', contactId: 'c-conc', scope: 'flight', amountIls: 200, idempotencyKey: 'same-concurrent-key' });
    const settled = Promise.allSettled([first, second]);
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

describe('Fixed-shekel claims, pricing provider, guest benefits, member copy & client claim cache', () => {
  const CAPTAIN_60 = wixServiceIdFor('pkg-captain-60')!;
  const GRAND_120 = wixServiceIdFor('pkg-grand-120')!;
  const PRO_60 = wixServiceIdFor('pkg-pro-60')!;
  const FOF_90 = wixServiceIdFor('pkg-fear-of-flying-90')!;
  const PROMO_45 = wixServiceIdFor('pkg-promo-45')!;

  const priceBooking = (serviceId: string, startDate: string, token: string, contactDetails: WixPricingContactDetails | null = PILOT_CONTACT, extra: Partial<Parameters<typeof calculateWixBookingPrice>[1]> = {}) =>
    calculateWixBookingPrice({ bookedEntity: { slot: { serviceId, startDate, timezone: 'Asia/Jerusalem' } }, additionalFields: [{ id: CLAIM_FIELD_ID, value: token }], ...(contactDetails ? { contactDetails } : {}) }, { config: CONFIG, now: NOW, ...extra });

  it('validates legacy birthday & fixed-shekel loyalty claims, rejects forged/unbound claims, prices with caps, and blocks coupon stacking', async () => {
    const legacy = await createWixBirthdayPricingClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-13', birthdayMonth: 11, birthdayDay: 25, identityKeys: ['pilot-identity-key'], secret: SECRET, now: NOW });
    await expect(verifyWixBirthdayPricingClaim(legacy, SECRET, NOW)).resolves.toMatchObject({ v: 1, p: 'pkg-captain-60', b: '11-25', f: '2026-11-13' });
    await expect(verifyPromotionClaim(legacy, SECRET, NOW)).resolves.toMatchObject({ promoKind: 'birthday', discountPercent: 10 });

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
    const matchIn = { bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z', timezone: 'Asia/Jerusalem' } }, additionalFields: [{ id: CLAIM_FIELD_ID, value: claimToken }], contactDetails: { email: '  CAPTAIN@Example.com ' } };
    await expect(calculateWixBookingPrice(matchIn, { config: CONFIG, now: NOW })).resolves.toMatchObject({ calculatedPrice: 540, discountApplied: true, discountIls: 150 });
    await expect(calculateWixBirthdayBookingPrice(matchIn, { config: CONFIG, now: NOW })).resolves.toEqual({ ok: true, calculatedPrice: 540, birthdayApplied: false });
    for (const c of [{ email: 'other@example.com' }, null]) await expect(priceBooking(CAPTAIN_60, '2026-11-15T09:00:00.000Z', claimToken, c)).resolves.toMatchObject({ calculatedPrice: 690, discountApplied: false });
    const verifyIdentity = vi.fn().mockReturnValue(false);
    await expect(priceBooking(CAPTAIN_60, '2026-11-15T09:00:00.000Z', claimToken, { email: 'captain@example.com' }, { verifyIdentity })).resolves.toMatchObject({ calculatedPrice: 690, discountApplied: false });

    expect(evaluateBirthdayCouponViolations({ validationInfo: { cart: { appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'CREW-ABCDEFGH' } }], lineItems: [{ catalogReference: { options: { bookingAdditionalFields: [{ id: CLAIM_FIELD_ID, value: claimToken }] } } }] } } }, { claimFieldId: CLAIM_FIELD_ID }).violations)
      .toEqual([{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } }, description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION }]);
    expect(evaluateBirthdayCouponViolations({ validationInfo: { cart: { lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: claimToken }] }] } } }, { claimFieldId: CLAIM_FIELD_ID }).violations).toEqual([]);
  });

  it('POST /api/wix/loyalty/claim rollback 409 resilience retries once without stale revision', async () => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const adjustCalls: Array<Record<string, unknown>> = [];
    class MockErr extends Error { constructor(m: string, readonly status?: number) { super(m); } }
    vi.doMock('@/lib/security/same-origin', () => ({ rejectCrossOrigin: () => null }));
    vi.doMock('@/lib/security/throttle', async (o) => ({ ...(await o<typeof import('@/lib/security/throttle')>()), throttleRequest: vi.fn().mockResolvedValue(null) }));
    vi.doMock('@/lib/auth/request-auth', async (o) => {
      const a = await o<typeof import('@/lib/auth/request-auth')>();
      const reqAuth = vi.fn().mockResolvedValue({ id: 'mem-rb-409', email: 'captain@example.com', emailVerified: true, contactId: 'contact-rb-409', provider: 'wix' as const });
      return { ...a, requireAuthenticatedUser: reqAuth, requireVerifiedMember: (r: Request, m: Parameters<typeof a.requireVerifiedMember>[1]) => a.requireVerifiedMember(r, m, reqAuth) };
    });
    vi.doMock('@/lib/wix/loyalty-config', () => ({ isWixLoyaltyFlagEnabled: () => true }));
    vi.doMock('@/lib/wix/birthday-pricing-server', () => ({ getWixBirthdayPricingProviderConfig: () => CONFIG, issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValue(new Error('mint failed')) }));
    vi.doMock('@/lib/wix/loyalty', () => ({
      WixLoyaltyUpstreamError: MockErr,
      formatTaggedLoyaltyDescription: (p: string, t: string) => `${p} ${t}`,
      getWixLoyaltyAccountByContactId: vi.fn().mockResolvedValue({ accountId: 'acc-rb-409', contactId: 'contact-rb-409', balanceIls: 3000, totalEarnedIls: 3000, revision: '4', lastActivityAt: null, transactions: [] }),
      adjustWixLoyaltyPoints: vi.fn(async (input: Record<string, unknown>) => {
        adjustCalls.push(input);
        if (adjustCalls.length === 1) return { newBalanceIls: 1500, revision: '5' };
        if (adjustCalls.length === 2) throw new MockErr('stale revision', 409);
        return { newBalanceIls: 3000, revision: '7' };
      }),
    }));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const { POST } = await import('@/app/api/wix/loyalty/claim/route');
      const res = await POST(new Request('https://simdream.co.il/api/wix/loyalty/claim', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' }, body: JSON.stringify({ packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', email: 'captain@example.com', redeemIls: 150 }) }));
      expect(res.status).toBe(503);
      expect(adjustCalls).toHaveLength(3);
      expect(adjustCalls[0]).toMatchObject({ amount: -1500, revision: '4', requireRevision: true });
      expect(adjustCalls[1]).toMatchObject({ amount: 1500, revision: '5' });
      expect(adjustCalls[2]).not.toHaveProperty('revision');
    } finally {
      vi.useRealTimers();
      for (const m of ['@/lib/security/same-origin', '@/lib/security/throttle', '@/lib/auth/request-auth', '@/lib/wix/loyalty-config', '@/lib/wix/birthday-pricing-server', '@/lib/wix/loyalty']) vi.doUnmock(m);
    }
  });

  it('POST /api/wix/loyalty/claim rejects past and beyond-horizon flightDate with 400 and zero Wix fetch calls', async () => {
    vi.resetModules();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const getAccountSpy = vi.fn();
    vi.doMock('@/lib/security/same-origin', () => ({ rejectCrossOrigin: () => null }));
    vi.doMock('@/lib/security/throttle', async (o) => ({ ...(await o<typeof import('@/lib/security/throttle')>()), throttleRequest: vi.fn().mockResolvedValue(null) }));
    vi.doMock('@/lib/auth/request-auth', async (o) => {
      const a = await o<typeof import('@/lib/auth/request-auth')>();
      const reqAuth = vi.fn().mockResolvedValue({ id: 'mem-horizon', email: 'captain@example.com', emailVerified: true, contactId: 'contact-horizon', provider: 'wix' as const });
      return { ...a, requireAuthenticatedUser: reqAuth, requireVerifiedMember: (r: Request, m: Parameters<typeof a.requireVerifiedMember>[1]) => a.requireVerifiedMember(r, m, reqAuth) };
    });
    vi.doMock('@/lib/wix/loyalty-config', () => ({ isWixLoyaltyFlagEnabled: () => true }));
    vi.doMock('@/lib/wix/birthday-pricing-server', () => ({ getWixBirthdayPricingProviderConfig: () => CONFIG, issueWixLoyaltyPricingClaimToken: vi.fn() }));
    vi.doMock('@/lib/wix/loyalty', async (o) => ({ ...(await o<typeof import('@/lib/wix/loyalty')>()), getWixLoyaltyAccountByContactId: getAccountSpy }));
    try {
      const { POST } = await import('@/app/api/wix/loyalty/claim/route');
      for (const flightDate of ['2020-01-01', '2099-01-01']) {
        const res = await POST(
          new Request('https://simdream.co.il/api/wix/loyalty/claim', {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' },
            body: JSON.stringify({ packageId: 'pkg-captain-60', flightDate, startTime: '11:00', email: 'captain@example.com', redeemIls: 150 }),
          })
        );
        expect(res.status).toBe(400);
      }
      expect(getAccountSpy).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      for (const m of ['@/lib/security/same-origin', '@/lib/security/throttle', '@/lib/auth/request-auth', '@/lib/wix/loyalty-config', '@/lib/wix/birthday-pricing-server', '@/lib/wix/loyalty']) vi.doUnmock(m);
    }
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

    // Non-cached failures followed by recovery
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
