import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Language } from '@/lib/i18n/translations';
import {
  clearWixLoyaltyClaimCache,
  LOYALTY_CLAIM_REUSE_MS,
  requestWixLoyaltyPricingClaim,
} from '@/lib/booking/client/wix-loyalty-claim';
import { WixBirthdayClaimContactError } from '@/lib/booking/client/wix-birthday-claim';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { isCrewClubOffPeakDeparture } from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_MEMBER_COPY } from '@/lib/loyalty/member-copy';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import {
  BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
  evaluateBirthdayCouponViolations,
} from '@/lib/wix/birthday-coupon-validation';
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
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import {
  createWixMockRouter,
  jsonResponse,
  MANAGED_WIX_TEST_ENV,
  makeLoyaltyAccount,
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

function collectStrings(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((child, idx) => collectStrings(child, `${path}[${idx}]`));
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => collectStrings(v, path ? `${path}.${k}` : k));
  }
  return [];
}

beforeEach(() => {
  clearWixLoyaltyClaimCache();
  resetLoyaltyTestCaches();
  policy.offeredWixDepartureFor.mockReset();
  policy.offeredWixDepartureFor.mockImplementation(async (_packageId: string, startDate: string | undefined) =>
    wixDepartureFromStartDate(startDate)
  );
});

afterEach(() => {
  clearWixLoyaltyClaimCache();
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('isCrewClubOffPeakDeparture', () => {
  it('returns true for Sun–Tue 10:00–17:59 and false for Wed–Sat, out-of-window, or malformed inputs', () => {
    for (const [d, t] of [['2026-11-01', '10:00'], ['2026-11-01', '17:59'], ['2026-11-02', '14:30'], ['2026-11-03', '11:15']]) {
      expect(isCrewClubOffPeakDeparture(d, t)).toBe(true);
    }
    for (const [d, t] of [
      ['2026-11-04', '12:00'], ['2026-11-05', '12:00'], ['2026-11-06', '12:00'], ['2026-11-07', '12:00'],
      ['2026-11-01', '09:30'], ['2026-11-01', '09:59'], ['2026-11-01', '18:00'],
      ['not-a-date', '11:00'], ['2026-11-01', '9:00'], ['2026-13-01', '11:00'], ['2026-00-01', '11:00'],
      ['2026-11-01', '24:00'], ['2026-11-01', '11:60'], ['2026-02-30', '11:00'], ['2026-11-31', '11:00'],
    ]) {
      expect(isCrewClubOffPeakDeparture(d, t)).toBe(false);
    }
  });
});

describe('lib/wix/loyalty-config', () => {
  it('defaults to false and recognizes true case-insensitively', () => {
    for (const [val, expected] of [['', false], ['false', false], ['true', true], ['  TRUE  ', true]] as const) {
      vi.stubEnv(WIX_LOYALTY_ENABLED_ENV, val);
      expect(isWixLoyaltyFlagEnabled()).toBe(expected);
    }
  });
});

describe('lib/wix/loyalty', () => {
  it('returns null for blank contactId without hitting Wix', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await getWixLoyaltyAccountByContactId('   ')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches account and transactions with field normalization and fallbacks', async () => {
    stubManagedWixEnv();
    createWixMockRouter({
      loyaltyAccount: jsonResponse({ accounts: [{ id: 'acc-1', revision: 7, updatedDate: '2026-10-20T10:00:00Z', points: { balance: '240.4', totalEarned: 'bad-num' } }] }),
      loyaltyTransactions: {
        transactions: [
          { id: 'tx-1', type: 'earn', amount: 120, description: '  Captain 60  ', createdDate: '2026-10-20T10:00:00Z' },
          { _id: 'tx-2', type: 'REDEEM', amount: '-50', _createdDate: '2026-10-21T10:00:00Z' },
          { type: 'OTHER', amount: undefined },
        ],
      },
    });

    expect(await getWixLoyaltyAccountByContactId('contact-1')).toEqual({
      accountId: 'acc-1',
      contactId: 'contact-1',
      balanceIls: 240,
      totalEarnedIls: 0,
      revision: '7',
      tierId: null,
      lastActivityAt: '2026-10-20T10:00:00Z',
      transactions: [
        { id: 'tx-1', type: 'EARN', amountIls: 120, description: 'Captain 60', createdAt: '2026-10-20T10:00:00Z' },
        { id: 'tx-2', type: 'REDEEM', amountIls: -50, description: '', createdAt: '2026-10-21T10:00:00Z' },
        { id: '', type: 'ADJUST', amountIls: 0, description: '', createdAt: '' },
      ],
    });
  });

  it('parses live Wix Loyalty V1 loyaltyAccounts (points.earned) and loyaltyTransactions (transactionType) payloads', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-v1', contactId: 'contact-v1', revision: '12', lastActivityDate: '2026-10-25T14:30:00Z', balance: 180, earned: 420 }),
      loyaltyTransactions: [
        { id: 'ltx-1', transactionType: 'EARN', amount: 90, description: 'Crew Club flight earn (pkg-ultimate-90)', createdDate: '2026-10-25T14:30:00Z' },
        { id: 'ltx-2', transactionType: 'REDEEM', amount: -60, description: 'Checkout hold', createdDate: '2026-10-20T09:00:00Z' },
      ],
    });

    const summary = await getWixLoyaltyAccountByContactId('contact-v1');
    expect(wix.bodiesFor('/loyalty-transactions/v1/loyalty-transactions/query')[0]).toEqual({
      query: { filter: { accountId: { $eq: 'acc-v1' } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 25 } },
    });
    expect(summary).toEqual({
      accountId: 'acc-v1',
      contactId: 'contact-v1',
      balanceIls: 180,
      totalEarnedIls: 420,
      revision: '12',
      tierId: null,
      lastActivityAt: '2026-10-25T14:30:00Z',
      transactions: [
        { id: 'ltx-1', type: 'EARN', amountIls: 90, description: 'Crew Club flight earn (pkg-ultimate-90)', createdAt: '2026-10-25T14:30:00Z' },
        { id: 'ltx-2', type: 'REDEEM', amountIls: -60, description: 'Checkout hold', createdAt: '2026-10-20T09:00:00Z' },
      ],
    });
  });

  it('returns null when accounts array is empty and degrades gracefully if transactions query fails or throws', async () => {
    stubManagedWixEnv();
    createWixMockRouter({ loyaltyAccount: null });
    expect(await getWixLoyaltyAccountByContactId('missing-contact')).toBeNull();

    createWixMockRouter({
      loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-2', contactId: 'contact-2', points: { balance: -15, earned: 90 } }] },
      loyaltyTransactions: jsonResponse({ message: 'err' }, 500),
    });
    expect(await getWixLoyaltyAccountByContactId('contact-2')).toEqual({
      accountId: 'acc-2', contactId: 'contact-2', balanceIls: 0, totalEarnedIls: 90, tierId: null, lastActivityAt: null, transactions: [],
    });

    createWixMockRouter({
      loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-3', points: { balance: 100 } }] },
      loyaltyTransactions: () => { throw new Error('network blip'); },
    });
    expect((await getWixLoyaltyAccountByContactId('contact-3'))?.transactions).toEqual([]);
  });

  it('invalidates token and retries once on HTTP 401, failing on second 401', async () => {
    stubManagedWixEnv();
    let tokenCalls = 0;
    let queryCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${++tokenCalls}`, expires_in: 3600 }),
      loyaltyAccount: (c) => {
        if (++queryCalls === 1) return jsonResponse({ error: 'expired' }, 401);
        expect(c.headers.authorization).toBe('tok-2');
        return { loyaltyAccounts: [] };
      },
    });
    expect(await getWixLoyaltyAccountByContactId('contact-retry')).toBeNull();
    expect(tokenCalls).toBe(2);
    expect(queryCalls).toBe(2);

    createWixMockRouter({ loyaltyAccount: jsonResponse({ error: 'unauthorized' }, 401) });
    await expect(getWixLoyaltyAccountByContactId('contact-401')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 401 });
  });

  it('maps upstream 500, malformed JSON, timeout, network, and auth errors to WixLoyaltyUpstreamError', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 503 });

    stubManagedWixEnv();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'oauth down' }, 500)));
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 500 });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('ECONNREFUSED')));
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 503 });

    createWixMockRouter({ loyaltyAccount: jsonResponse({ error: 'boom' }, 500) });
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 500 });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ loyaltyAccounts: [{ id: '' }] })));
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 502 });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError')));
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 504 });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('socket hang up')));
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 502 });
  });

  it('adjusts points (deduction, rollback, 401 retry) and rejects invalid/upstream errors', async () => {
    stubManagedWixEnv();
    for (const bad of [
      { accountId: '', amount: -50, description: 'd', idempotencyKey: 'k1' },
      { accountId: 'acc-1', amount: 0, description: 'd', idempotencyKey: 'k1' },
      { accountId: 'acc-1', amount: 12.5, description: 'd', idempotencyKey: 'k1' },
      { accountId: 'acc-1', amount: 50, description: 'd', idempotencyKey: '   ' },
    ]) {
      await expect(adjustWixLoyaltyPoints(bad)).rejects.toMatchObject({ status: 400 });
    }

    let adjustCall = 0;
    const wix = createWixMockRouter({
      loyaltyAccountById: { account: { id: 'acc-1', revision: 4 } },
      adjustPoints: (c) => {
        adjustCall += 1;
        if (adjustCall === 1) return jsonResponse({ error: 'expired' }, 401);
        if (adjustCall === 2) {
          expect(c.body).toEqual({ amount: -100, description: 'hold', revision: 3 });
          return { account: { id: 'acc-1', revision: 4, points: { balance: 200 } }, transaction: { id: 'tx-deduct' } };
        }
        expect(c.body).toEqual({ amount: 100, description: 'rollback', revision: 4 });
        return { account: { id: 'acc-1', revision: 5, points: { balance: 300 } }, transaction: { _id: 'tx-rb' } };
      },
    });

    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -100, description: 'hold', idempotencyKey: 'k-hold', revision: '3' })).toEqual({
      newBalanceIls: 200, transactionId: 'tx-deduct', revision: '4',
    });
    expect(wix.callsFor('/loyalty-accounts/v1/accounts/acc-1', 'GET')).toHaveLength(0);

    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: 100, description: 'rollback', idempotencyKey: 'k-rb' })).toEqual({
      newBalanceIls: 300, transactionId: 'tx-rb', revision: '5',
    });
    expect(wix.callsFor('/loyalty-accounts/v1/accounts/acc-1', 'GET')).toHaveLength(1);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'fail' }, 500)));
    await expect(adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -50, description: 'd', idempotencyKey: 'k-err', revision: '5' })).rejects.toBeInstanceOf(WixLoyaltyUpstreamError);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('not-json', { status: 200 })));
    await expect(adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -50, description: 'd', idempotencyKey: 'k-bad', revision: '5' })).rejects.toMatchObject({ status: 502 });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ account: { id: 'acc-1', points: {} } })));
    await expect(adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -50, description: 'd', idempotencyKey: 'k-nobal', revision: '5' })).rejects.toMatchObject({ status: 502 });
  });

  it('calls earn-points with appId + idempotencyKey in earn mode and truncates descriptions to 100 chars', async () => {
    stubManagedWixEnv();
    const longDescription = `Crew Club flight earn ${'x'.repeat(120)}`;
    const wix = createWixMockRouter({
      earnPoints: { account: { id: 'acc-earn', revision: 2, points: { balance: 120 } }, transactionId: 'tx-earn-1' },
      loyaltyAccountById: jsonResponse({ error: 'not found' }, 404),
      adjustPoints: { account: { id: 'acc-earn', points: { balance: 70 } } },
    });

    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-earn', amount: 120, description: longDescription, idempotencyKey: 'earn:ord-900', mode: 'earn' })).toEqual({
      newBalanceIls: 120, transactionId: 'tx-earn-1', revision: '2',
    });
    const earnBody = wix.bodiesFor<{ description: string }>('/earn-points')[0];
    expect(earnBody).toEqual({
      amount: 120, description: longDescription.slice(0, 100), appId: MANAGED_WIX_TEST_ENV.WIX_CLIENT_ID, idempotencyKey: 'earn:ord-900',
    });
    expect(earnBody?.description.length).toBe(100);

    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-earn', amount: -50, description: longDescription, idempotencyKey: 'adj-long-desc' })).toEqual({
      newBalanceIls: 70,
    });
    expect(wix.bodiesFor('/adjust-points')[0]).toEqual({ amount: -50, description: longDescription.slice(0, 100) });
  });

  it('resolves Cadet snapshot when contactId or Wix account is missing', async () => {
    const noContact = await resolveMemberCrewClubSnapshot({ id: 'm-1' }, NOW);
    expect(noContact).toMatchObject({ accountId: null, balanceIls: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null });
    expect(noContact.rank.id).toBe('cadet');
    expect(noContact.nextRank?.id).toBe('first_officer');

    stubManagedWixEnv();
    createWixMockRouter({ loyaltyAccount: null });
    expect(await resolveMemberCrewClubSnapshot({ id: 'm-2', contactId: 'c-missing' }, NOW)).toEqual(noContact);
  });

  it('resolves First Officer, Captain, and Fleet Captain ranks and 90-day currency window from 24m EARN transactions', async () => {
    stubManagedWixEnv();
    const mockAccountWithEarns = (earnDates: string[], extraTx: Array<Record<string, unknown>> = []) => {
      resetManagedWixAppAuthForTests();
      createWixMockRouter({
        loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rank', contactId: 'c-rank', balance: 320, earned: 900 }),
        loyaltyTransactions: [
          ...earnDates.map((createdDate, idx) => ({ id: `e-${idx}`, transactionType: 'EARN', amount: 60, description: `Crew Club flight earn [order:ord-${idx}]`, createdDate })),
          ...extraTx,
        ],
        extendedBookings: [],
        pricingPlanOrders: [],
      });
    };

    mockAccountWithEarns(
      ['2026-10-15T10:00:00Z', '2026-05-01T10:00:00Z', '2024-01-01T10:00:00Z', '2026-12-01T10:00:00Z', 'not-a-date'],
      [
        { id: 'r-1', transactionType: 'REDEEM', amount: -50, createdDate: '2026-10-20T10:00:00Z' },
        { id: 'z-1', transactionType: 'EARN', amount: 0, createdDate: '2026-10-22T10:00:00Z' },
      ]
    );
    const fo = await resolveMemberCrewClubSnapshot({ id: 'm-fo', contactId: 'c-rank' }, NOW);
    expect(fo).toMatchObject({ qualifyingFlights24m: 2, withinCurrencyWindow: true, currencyWindowEndsAt: '2027-01-13' });
    expect(fo.rank.id).toBe('first_officer');
    expect(fo.nextRank?.id).toBe('captain');

    mockAccountWithEarns(['2026-07-01T10:00:00Z', '2026-04-01T10:00:00Z', '2026-02-01T10:00:00Z', '2025-11-01T10:00:00Z']);
    const cap = await resolveMemberCrewClubSnapshot({ id: 'm-cap', contactId: 'c-rank' }, NOW);
    expect(cap).toMatchObject({ qualifyingFlights24m: 4, withinCurrencyWindow: false, currencyWindowEndsAt: null });
    expect(cap.rank.id).toBe('captain');
    expect(cap.nextRank?.id).toBe('fleet_captain');

    mockAccountWithEarns([
      '2026-10-30T10:00:00Z', '2026-09-01T10:00:00Z', '2026-08-01T10:00:00Z',
      '2026-07-01T10:00:00Z', '2026-06-01T10:00:00Z', '2026-05-01T10:00:00Z', '2026-04-01T10:00:00Z',
    ]);
    const fcSnap = await resolveMemberCrewClubSnapshot({ id: 'm-fc', contactId: 'c-rank' }, NOW);
    expect(fcSnap).toMatchObject({ qualifyingFlights24m: 7, withinCurrencyWindow: true, nextRank: null });
    expect(fcSnap.rank.id).toBe('fleet_captain');
  });

  it('Audit #3 & #10 regression: ignores Wix engagement EARN bonuses (signup/social/birthday) for rank & 2× window and enforces requireRevision OCC', async () => {
    stubManagedWixEnv();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-eng', contactId: 'c-eng', balance: 450, earned: 450 }),
      loyaltyTransactions: [
        { id: 'eng-1', transactionType: 'EARN', amount: 50, description: 'Sign up for SimDream Crew Club', createdDate: '2026-10-28T10:00:00Z' },
        { id: 'eng-2', transactionType: 'EARN', amount: 50, description: 'Follow on Instagram', createdDate: '2026-10-29T10:00:00Z' },
        { id: 'eng-3', transactionType: 'EARN', amount: 50, description: 'Follow on Facebook', createdDate: '2026-10-29T11:00:00Z' },
        { id: 'eng-4', transactionType: 'EARN', amount: 150, description: 'Happy Birthday bonus', createdDate: '2026-10-30T10:00:00Z' },
        { id: 'eng-5', transactionType: 'EARN', amount: 150, description: 'Manual bonus', createdDate: '2026-10-31T10:00:00Z' },
      ],
      extendedBookings: [],
      pricingPlanOrders: [],
    });

    const engSnap = await resolveMemberCrewClubSnapshot({ id: 'm-eng', contactId: 'c-eng' }, NOW);
    expect(engSnap).toMatchObject({ balanceIls: 450, qualifyingFlights24m: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null });
    expect(engSnap.rank.id).toBe('cadet');

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(adjustWixLoyaltyPoints({ accountId: 'acc-occ', amount: -250, description: 'Hold', requireRevision: true }))
      .rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });
    expect(fetchMock).not.toHaveBeenCalled();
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

  it.each([
    { label: 'omitted scope (defaults to flight)', scope: undefined },
    { label: 'explicit flight scope', scope: 'flight' as const },
  ])('discovers Wix Loyalty Reward V1 and redeems ₪200 flight coupon via member redeem-my-coupon with $label', async ({ scope }) => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-conv', contactId: 'c-conv', revision: '5', tier: { name: 'Fleet Captain' }, balance: 2500 }),
      loyaltyTransactions: [],
      loyaltyMyCoupons: { loyaltyCoupons: [] },
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyRedeemCoupon: { coupon: { id: 'lcpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200A' } } },
    });

    const res = await convertWixLoyaltyCreditsToCoupon({
      memberId: 'mem-1',
      contactId: 'c-conv',
      amountIls: 200,
      ...(scope ? { scope } : {}),
      idempotencyKey: scope ? 'req-tier-200-flight' : undefined,
      memberAccessToken: scope ? 'Bearer mem-access-1' : 'mem-access-1',
    });
    expect(res).toEqual({ id: 'lcpn-200', code: 'WIX-FLT200A', amountIls: 200, pointsSpent: 1800, scope: 'flight', minOrderIls: 450, remainingBalanceIls: 700 });
    expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(1);
    const redeemCall = wix.callsFor('/redeem-my-coupon')[0];
    expect(redeemCall?.headers.authorization).toBe('Bearer mem-access-1');
    expect(redeemCall?.body).toEqual({ rewardId: 'rwd-flight-200' });

    await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, memberAccessToken: 'mem-access-1' });
    expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(1);

    resetLoyaltyRewardCacheForTests();
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-conv', amountIls: 200, memberAccessToken: 'mem-access-1' });
    expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(2);
  });

  it('redeems ₪800 plan voucher via managed /loyalty-coupons/v1/coupons fallback (on 403 or omitted member token) and honors env reward IDs', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-plan', contactId: 'c-plan', revision: '7', tier: { name: 'Fleet Captain' }, balance: 6000 }),
      loyaltyTransactions: [],
      loyaltyMyCoupons: { loyaltyCoupons: [] },
      loyaltyCouponsQuery: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyRedeemCoupon: jsonResponse({ error: 'forbidden for member' }, 403),
      loyaltyCouponsCreate: { coupon: { _id: 'lcpn-plan-800', status: 'ACTIVE', couponReference: { code: 'WIX-PLN800B' } } },
    });

    const res = await convertWixLoyaltyCreditsToCoupon({
      memberId: 'mem-plan', contactId: 'c-plan', scope: 'plan', amountIls: 800, idempotencyKey: 'req-plan-800', memberAccessToken: 'mem-403-tok',
    });
    expect(wix.callsFor('/redeem-my-coupon')).toHaveLength(1);
    expect(wix.bodiesFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toEqual([{ rewardId: 'rwd-plan-800', loyaltyAccountId: 'acc-plan' }]);
    expect(res).toEqual({ id: 'lcpn-plan-800', code: 'WIX-PLN800B', amountIls: 800, pointsSpent: 5200, scope: 'plan', minOrderIls: 2500, remainingBalanceIls: 800 });

    vi.stubEnv('WIX_LOYALTY_PLAN_REWARD_ID', 'rwd-env-plan-800');
    resetLoyaltyRewardCacheForTests();
    const envWix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-plan', contactId: 'c-plan', tier: { name: 'Fleet Captain' }, balance: 5500 }),
      loyaltyTransactions: [],
      loyaltyCouponsQuery: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsCreate: { coupon: { couponReference: { code: 'WIX-ENV800' } } },
    });
    const envRes = await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-plan', contactId: 'c-plan', scope: 'plan', amountIls: 800 });
    expect(envWix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(0);
    expect(envRes).toMatchObject({ code: 'WIX-ENV800', pointsSpent: 5200, remainingBalanceIls: 300 });
    expect(envRes.id).toBeUndefined();
    expect(envWix.bodiesFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')[0]).toEqual({ rewardId: 'rwd-env-plan-800', loyaltyAccountId: 'acc-plan' });
  });

  it('supports Option 1 tiered flight (600→₪50..1,800→₪200) and plan (1,500→₪200..5,200→₪800) vouchers', async () => {
    stubManagedWixEnv();
    let activeTierName = 'Cadet';
    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-tiers', contactId: 'c-tiers', revision: '3', tier: { name: activeTierName }, balance: 6000 })] }),
      loyaltyTransactions: [],
      loyaltyCouponsQuery: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsCreate: { coupon: { id: 'lcpn-tier', status: 'ACTIVE', couponReference: { code: 'WIX-TIER1' } } },
    });

    const tierCases: Array<{ scope: 'flight' | 'plan'; tierName: string; amountIls: number; expectedPoints: number }> = [
      { scope: 'flight', tierName: 'Cadet', amountIls: 50, expectedPoints: 600 },
      { scope: 'flight', tierName: 'First Officer', amountIls: 100, expectedPoints: 1000 },
      { scope: 'flight', tierName: 'Captain', amountIls: 150, expectedPoints: 1400 },
      { scope: 'flight', tierName: 'Fleet Captain', amountIls: 200, expectedPoints: 1800 },
      { scope: 'plan', tierName: 'Cadet', amountIls: 200, expectedPoints: 1500 },
      { scope: 'plan', tierName: 'First Officer', amountIls: 400, expectedPoints: 2700 },
      { scope: 'plan', tierName: 'Captain', amountIls: 650, expectedPoints: 4200 },
      { scope: 'plan', tierName: 'Fleet Captain', amountIls: 800, expectedPoints: 5200 },
    ];
    for (const tc of tierCases) {
      activeTierName = tc.tierName;
      const result = await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-tiers', contactId: 'c-tiers', scope: tc.scope, amountIls: tc.amountIls });
      expect(result).toMatchObject({ amountIls: tc.amountIls, pointsSpent: tc.expectedPoints, remainingBalanceIls: 6000 - tc.expectedPoints });
    }
  });

  it('rejects unsupported tiers/scopes and throws WixLoyaltyInsufficientBalanceError for missing account or low balance', async () => {
    const invalidInputs: Array<{ scope?: 'flight' | 'plan'; amountIls: number }> = [
      { amountIls: 25 }, { amountIls: 75 }, { amountIls: 300 },
      { scope: 'flight', amountIls: 75 }, { scope: 'flight', amountIls: 300 }, { scope: 'flight', amountIls: 800 },
      { scope: 'plan', amountIls: 100 }, { scope: 'plan', amountIls: 500 }, { scope: 'plan', amountIls: 999 },
    ];
    for (const invalid of invalidInputs) {
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-1', ...invalid }))
        .rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 400 });
    }
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-1', scope: 'invalid' as 'flight', amountIls: 200 }))
      .rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 400 });

    stubManagedWixEnv();
    createWixMockRouter({ loyaltyAccount: null });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-none', amountIls: 200 })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-low', tier: { name: 'Fleet Captain' }, balance: 1799 }), loyaltyTransactions: [] });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-low', amountIls: 200 })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-low-plan', tier: { name: 'Fleet Captain' }, balance: 5199 }), loyaltyTransactions: [] });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-low-plan', scope: 'plan', amountIls: 800 })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
  });

  it('retries managed rewards GET and coupon POST once on HTTP 401', async () => {
    stubManagedWixEnv();
    let rewardsCalls = 0;
    let couponCalls = 0;
    let tokenCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `app-401-${++tokenCalls}`, expires_in: 3600 }),
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-401', revision: 1, tier: { name: 'Fleet Captain' }, balance: 2000 }),
      loyaltyTransactions: [],
      loyaltyCouponsQuery: [],
      loyaltyRewards: () => (++rewardsCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : MOCK_WIX_REWARDS),
      loyaltyCouponsCreate: () => (++couponCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : { coupon: { id: 'c-ok', couponReference: { code: 'WIX-RETRY1' } } }),
    });

    const res = await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-401', amountIls: 200 });
    expect({ rewardsCalls, couponCalls, tokenCalls }).toEqual({ rewardsCalls: 2, couponCalls: 2, tokenCalls: 3 });
    expect(res).toMatchObject({ code: 'WIX-RETRY1', pointsSpent: 1800, remainingBalanceIls: 200 });
  });

  it('maps upstream insufficient-points 409/400 and surfaces 503/502/504/500 conversion & rewards errors cleanly', async () => {
    stubManagedWixEnv();
    const fcAccount = makeLoyaltyAccount({ id: 'acc-fc', tier: { name: 'Fleet Captain' }, balance: 2000 });

    createWixMockRouter({
      loyaltyAccount: fcAccount, loyaltyTransactions: [], loyaltyCouponsQuery: [], loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsCreate: jsonResponse({ message: 'Not enough points balance to redeem reward' }, 409),
    });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-insuff', contactId: 'c-insuff', amountIls: 200 }))
      .rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    resetLoyaltyRewardCacheForTests();
    createWixMockRouter({ loyaltyAccount: fcAccount, loyaltyTransactions: [], loyaltyRewards: { rewards: [] } });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-nr', contactId: 'c-nr', amountIls: 200 }))
      .rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 503 });

    for (const [mode, expectedStatus] of [['http-500', 500], ['malformed-json', 502], ['missing-code', 502], ['member-throw', 502]] as const) {
      resetLoyaltyTestCaches();
      createWixMockRouter({
        loyaltyAccount: fcAccount, loyaltyTransactions: [], loyaltyMyCoupons: { loyaltyCoupons: [] }, loyaltyCouponsQuery: [], loyaltyRewards: MOCK_WIX_REWARDS,
        loyaltyRedeemCoupon: () => { throw new Error('member network failure'); },
        loyaltyCouponsCreate: () =>
          mode === 'http-500' ? jsonResponse({ error: 'coupons down' }, 500)
          : mode === 'malformed-json' ? new Response('<<<not-json>>>', { status: 200 })
          : { coupon: { id: 'no-code' } },
      });
      await expect(
        convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-f', contactId: 'c-f', amountIls: 200, ...(mode === 'member-throw' ? { memberAccessToken: 'mem-net-err' } : {}) })
      ).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: expectedStatus });
    }

    // Transient /my-coupons + /coupons/query failure fails closed with 503 without minting
    resetLoyaltyTestCaches();
    const failClosedWix = createWixMockRouter({
      loyaltyAccount: fcAccount,
      loyaltyTransactions: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyMyCoupons: jsonResponse({ error: 'upstream 503' }, 503),
      loyaltyCouponsQuery: jsonResponse({ error: 'upstream 503' }, 503),
      loyaltyCouponsCreate: () => { throw new Error('must not mint when duplicate check fails'); },
    });
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-503', contactId: 'c-503', amountIls: 200, memberAccessToken: 'mem-tok-503' })
    ).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 503 });
    expect(failClosedWix.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(0);
    expect(failClosedWix.callsFor('/redeem-my-coupon', 'POST')).toHaveLength(0);

    // Missing managed credentials between account lookup and rewards lookup -> 503
    resetLoyaltyTestCaches();
    createWixMockRouter({
      loyaltyAccount: fcAccount,
      loyaltyTransactions: () => { vi.stubEnv('WIX_CLIENT_ID', ''); return { loyaltyTransactions: [] }; },
    });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-cr', contactId: 'c-cr', amountIls: 200 }))
      .rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 503 });

    for (const [mode, expectedStatus] of [['timeout', 504], ['bad-rewards-json', 502], ['oauth-500', 500]] as const) {
      resetLoyaltyTestCaches();
      stubManagedWixEnv();
      let oauthCount = 0;
      createWixMockRouter({
        oauthToken: () => (++oauthCount > 1 && mode === 'oauth-500' ? jsonResponse({ error: 'oauth down' }, 500) : { access_token: 'app-oa', expires_in: 3600 }),
        loyaltyAccount: fcAccount,
        loyaltyTransactions: () => { if (mode === 'oauth-500') resetManagedWixAppAuthForTests(); return { loyaltyTransactions: [] }; },
        loyaltyRewards: () => {
          if (mode === 'timeout') throw new DOMException('timed out', 'TimeoutError');
          return new Response('not-json', { status: 200 });
        },
      });
      await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-oa', contactId: 'c-oa', amountIls: 200 }))
        .rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: expectedStatus });
    }
  });

  it('listMemberWixLoyaltyCoupons lists via member /my-coupons, filters refundable/failed, falls back to managed /query, and sorts newest first', async () => {
    stubManagedWixEnv();
    expect(await listMemberWixLoyaltyCoupons({})).toEqual([]);

    const wix1 = createWixMockRouter({
      loyaltyMyCoupons: {
        loyaltyCoupons: [
          { id: 'lc-old', status: 'APPLIED', rewardName: 'Flight ₪200', createdDate: '2026-10-01T10:00:00Z', couponReference: { code: 'CODE-OLD', specification: { moneyOffAmount: 200, scope: { namespace: 'bookings' } } } },
          { id: 'lc-new', status: 'ACTIVE', rewardName: 'Track ₪800', createdDate: '2026-11-01T10:00:00Z', couponReference: { code: 'CODE-NEW', specification: { scope: { namespace: 'pricingPlans' } } } },
          { id: 'lc-del', status: 'FAILED', rewardName: 'Deleted voucher', createdDate: '2026-09-01T10:00:00Z', couponReference: { code: 'CODE-DEL', deleted: true } },
          { id: 'lc-refund', refundable: true, status: 'ACTIVE', couponReference: { code: 'CODE-SKIP-REFUND' } },
          { id: 'lc-failed', status: 'FAILED', couponReference: { code: 'CODE-SKIP-FAILED' } },
          { id: 'lc-nocode', status: 'ACTIVE', couponReference: {} },
        ],
      },
    });
    const listed = await listMemberWixLoyaltyCoupons({ accountId: 'acc-list', memberAccessToken: 'mem-list-tok' });
    expect(wix1.callsFor('/my-coupons')[0]?.headers.authorization).toBe('Bearer mem-list-tok');
    expect(listed).toEqual([
      { id: 'lc-new', code: 'CODE-NEW', name: 'Track ₪800', amountIls: 800, scope: 'plan', status: 'ACTIVE', createdAt: '2026-11-01T10:00:00Z' },
      { id: 'lc-old', code: 'CODE-OLD', name: 'Flight ₪200', amountIls: 200, scope: 'flight', status: 'APPLIED', createdAt: '2026-10-01T10:00:00Z' },
      { id: 'lc-del', code: 'CODE-DEL', name: 'Deleted voucher', amountIls: 0, scope: 'other', status: 'ARCHIVED', createdAt: '2026-09-01T10:00:00Z' },
    ]);

    const wix2 = createWixMockRouter({
      loyaltyMyCoupons: jsonResponse({ error: 'unauthorized' }, 401),
      loyaltyCouponsQuery: { coupons: [{ _id: 'lc-q1', status: 'UNKNOWN_STATUS', couponReference: { code: 'CODE-Q1', name: '₪200 Flight' } }] },
    });
    const fallbackListed = await listMemberWixLoyaltyCoupons({ accountId: 'acc-q1', memberAccessToken: 'expired-mem-tok' });
    expect(wix2.bodiesFor('/loyalty-coupons/v1/coupons/query')[0]).toEqual({
      query: { filter: { accountId: { $eq: 'acc-q1' } }, sort: [{ fieldName: 'createdDate', order: 'DESC' }], cursorPaging: { limit: 50 } },
    });
    expect(fallbackListed).toEqual([{ id: 'lc-q1', code: 'CODE-Q1', name: '₪200 Flight', amountIls: 200, scope: 'flight', status: 'PENDING', createdAt: '' }]);

    createWixMockRouter({ loyaltyCouponsQuery: jsonResponse({ error: 'boom' }, 500) });
    await expect(listMemberWixLoyaltyCoupons({ accountId: 'acc-q1' })).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 500 });
  });

  it('Bug #3 regression: accepts revision 0, allows optional idempotencyKey in adjust mode, and blocks duplicate conversion retries', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      loyaltyAccountById: { account: { id: 'acc-rev0', revision: 99 } },
      adjustPoints: { account: { id: 'acc-rev0', revision: 1, points: { balance: 100 } } },
    });
    expect(await adjustWixLoyaltyPoints({ accountId: 'acc-rev0', amount: -50, description: 'Rev zero adjustment', revision: '0' })).toEqual({ newBalanceIls: 100, revision: '1' });
    expect(wix.callsFor('/loyalty-accounts/v1/accounts/acc-rev0', 'GET')).toHaveLength(0);
    expect(wix.bodiesFor('/adjust-points')).toEqual([{ amount: -50, description: 'Rev zero adjustment', revision: 0 }]);

    await expect(adjustWixLoyaltyPoints({ accountId: 'acc-rev0', amount: 50, description: 'Earn', mode: 'earn' })).rejects.toMatchObject({ status: 400 });

    // Round 15 #7: cross-isolate recent ACTIVE coupon (within 60s) throws 409 before mutating
    const dupWix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-dup', contactId: 'c-dup', revision: '5', tier: { name: 'Fleet Captain' }, balance: 2500 }),
      loyaltyTransactions: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsQuery: [{ id: 'lc-recent-1', status: 'ACTIVE', rewardId: 'rwd-flight-200', createdDate: new Date(Date.now() - 10_000).toISOString(), couponReference: { code: 'WIX-RECENT1' } }],
    });
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-dup', contactId: 'c-dup', amountIls: 200, idempotencyKey: 'retry-key-unique-42' }))
      .rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect(dupWix.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(0);
  });

  it('Round 15 #7 regression: rejects tier mismatch (409 WixLoyaltyTierMismatchError) and allows legitimate conversion when older coupon (>60s) exists', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-fo', contactId: 'c-fo', revision: '2', tier: { name: 'First Officer' }, balance: 3000 }),
      loyaltyTransactions: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsQuery: [{ id: 'lc-old-active', status: 'ACTIVE', rewardId: 'rwd-flight-200', createdDate: new Date(Date.now() - 120_000).toISOString(), couponReference: { code: 'WIX-OLD1' } }],
      loyaltyCouponsCreate: { coupon: { id: 'lc-fo-100', status: 'ACTIVE', couponReference: { code: 'WIX-FO100', specification: { moneyOffAmount: 100 } } } },
    });

    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-fo', contactId: 'c-fo', scope: 'flight', amountIls: 200, idempotencyKey: 'test-key-22222222' }))
      .rejects.toMatchObject({ name: 'WixLoyaltyTierMismatchError', code: 'tier-mismatch', status: 409 });
    expect(wix.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(0);
    expect(new WixLoyaltyTierMismatchError()).toBeInstanceOf(WixLoyaltyConversionError);

    resetLoyaltyCouponIdempotencyForTests();
    const ok = await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-fo', contactId: 'c-fo', scope: 'flight', amountIls: 100, idempotencyKey: 'test-key-33333333' });
    expect(ok).toMatchObject({ code: 'WIX-FO100', amountIls: 100, pointsSpent: 1000 });
    expect(wix.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(1);
  });

  it('Bug #7, #8 & #11 regression: preserves tags <=100 chars, paginates strict tx reads, and passes memberId buyerIds', async () => {
    const formatted = formatTaggedLoyaltyDescription(
      'Crew Club flight earn (pkg-captain-60, pkg-ultimate-90, pkg-grand-120, pkg-assessment-prep-120)',
      '[order:11111111-2222-3333-4444-555555555555]'
    );
    expect(formatted.length).toBeLessThanOrEqual(100);
    expect(formatted.endsWith('[order:11111111-2222-3333-4444-555555555555]')).toBe(true);

    stubManagedWixEnv();
    const pgWix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-pg', contactId: 'c-pg', balance: 300 }),
      loyaltyTransactions: (c) => {
        const cursor = (c.body as { query: { cursorPaging: { cursor?: string } } }).query.cursorPaging.cursor;
        if (!cursor) {
          return {
            loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({ id: `tx-${i}`, transactionType: 'EARN', amount: 10, description: `Item ${i}`, createdDate: '2026-10-01T10:00:00Z' })),
            pagingMetadata: { hasNext: true, cursors: { next: 'tx-cursor-2' } },
          };
        }
        return { loyaltyTransactions: [{ id: 'tx-25', transactionType: 'EARN', amount: 60, description: 'Older [order:ord-old]', createdDate: '2026-09-01T10:00:00Z' }], pagingMetadata: { hasNext: false } };
      },
    });
    const acc = await getWixLoyaltyAccountByContactId('c-pg', { strict: true, maxPages: 5 });
    expect(pgWix.bodiesFor<{ query: { cursorPaging: { cursor?: string } } }>('/loyalty-transactions/v1/loyalty-transactions/query').map((b) => b.query.cursorPaging.cursor)).toEqual([undefined, 'tx-cursor-2']);
    expect(acc?.transactions).toHaveLength(26);
    expect(acc?.transactions[25]?.description).toContain('[order:ord-old]');

    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-err', contactId: 'c-err', balance: 100 }), loyaltyTransactions: jsonResponse({ error: 'tx down' }, 500) });
    await expect(getWixLoyaltyAccountByContactId('c-err', { strict: true })).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 500 });

    const buyerWix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-m', contactId: 'c-m', balance: 100 }),
      loyaltyTransactions: [],
      extendedBookings: [],
      pricingPlanOrders: [],
    });
    await resolveMemberCrewClubSnapshot({ id: 'member-direct-42', contactId: 'c-m' }, NOW);
    expect(buyerWix.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('buyerIds=member-direct-42');
  });

  it('Audit #7 & Round-16 #1/#20a: enforces per-isolate idempotencyKey, aligns Wix tier, resolves tier.points without tier.name, and tolerates -30s skew on duplicate guard', async () => {
    stubManagedWixEnv();
    let balance = 2750;
    let revision = 5;
    const wixA7 = createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-a7', contactId: 'c-a7', revision, tier: { name: 'First Officer' }, balance })] }),
      loyaltyTransactions: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsQuery: [],
      loyaltyCouponsCreate: () => {
        balance -= 2700;
        revision += 1;
        return { coupon: { id: 'lcpn-fo-400', status: 'ACTIVE', couponReference: { code: 'WIX-FO400', specification: { moneyOffAmount: 400 } } } };
      },
    });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-a7', contactId: 'c-a7', scope: 'plan', idempotencyKey: 'test-key-11111111' }))
      .toMatchObject({ code: 'WIX-FO400', amountIls: 400, pointsSpent: 2700, remainingBalanceIls: 50 });
    expect(wixA7.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(1);

    balance = 5000;
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-a7', contactId: 'c-a7', scope: 'plan', idempotencyKey: 'test-key-11111111' }))
      .rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect(wixA7.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(1);

    // Round-16 #1 & #20a
    balance = 4000;
    revision = 2;
    let activeCoupons: Array<Record<string, unknown>> = [];
    const wixR16 = createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-fo-pts', contactId: 'c-fo-pts', revision, tier: { id: 'tier-fo', points: 1800 }, balance, earned: 1800 })] }),
      loyaltyTransactions: [],
      loyaltyRewards: MOCK_WIX_REWARDS,
      loyaltyCouponsQuery: () => ({ loyaltyCoupons: activeCoupons }),
      loyaltyCouponsCreate: (c) => {
        const isPlan = (c.body as { rewardId: string }).rewardId === 'rwd-plan-800';
        balance -= isPlan ? 2700 : 1000;
        revision += 1;
        return { coupon: { id: isPlan ? 'lcpn-fo-plan' : 'lcpn-fo-flight', status: 'ACTIVE', couponReference: { code: isPlan ? 'WIX-FO-PLN' : 'WIX-FO-FLT', specification: { moneyOffAmount: isPlan ? 400 : 100 } } } };
      },
      extendedBookings: [],
      pricingPlanOrders: [],
    });

    expect(resolveLiveWixAccountRank({ tierPoints: 1800 })).toBe('first_officer');
    expect((await resolveMemberCrewClubSnapshot({ id: 'mem-fo-pts', contactId: 'c-fo-pts' }, NOW)).couponRank).toBe('first_officer');
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-fo-pts', contactId: 'c-fo-pts', scope: 'flight', amountIls: 100, idempotencyKey: 'test-key-44444444' }))
      .toMatchObject({ code: 'WIX-FO-FLT', amountIls: 100, pointsSpent: 1000, remainingBalanceIls: 3000 });
    expect(await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-fo-pts', contactId: 'c-fo-pts', scope: 'plan', amountIls: 400, idempotencyKey: 'test-key-55555555' }))
      .toMatchObject({ code: 'WIX-FO-PLN', amountIls: 400, pointsSpent: 2700, remainingBalanceIls: 300 });
    expect(wixR16.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(2);

    // #20a: Wix coupon timestamp 15s ahead still triggers duplicate guard (within -30s skew) — even when idempotencyKey is omitted
    balance = 2000;
    resetLoyaltyCouponIdempotencyForTests();
    activeCoupons = [{ id: 'lcpn-skew', status: 'ACTIVE', rewardId: 'rwd-flight-200', createdDate: new Date(Date.now() + 15_000).toISOString(), couponReference: { code: 'WIX-SKEW' } }];
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-fo-pts', contactId: 'c-fo-pts', scope: 'flight', amountIls: 100, idempotencyKey: 'test-key-66666666' }))
      .rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    await expect(convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-fo-pts', contactId: 'c-fo-pts', scope: 'flight', amountIls: 100 }))
      .rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
  });
});

describe('Fixed-shekel Crew Club loyalty claims, pricing provider, legacy birthday contract & coupon non-stacking', () => {
  const CAPTAIN_60 = wixServiceIdFor('pkg-captain-60')!;
  const GRAND_120 = wixServiceIdFor('pkg-grand-120')!;
  const PRO_60 = wixServiceIdFor('pkg-pro-60')!;
  const FOF_90 = wixServiceIdFor('pkg-fear-of-flying-90')!;
  const PROMO_45 = wixServiceIdFor('pkg-promo-45')!;

  const priceBooking = (
    serviceId: string,
    startDate: string,
    token: string,
    contactDetails: WixPricingContactDetails | null = PILOT_CONTACT,
    extra: Partial<Parameters<typeof calculateWixBookingPrice>[1]> = {}
  ) =>
    calculateWixBookingPrice(
      {
        bookedEntity: { slot: { serviceId, startDate, timezone: 'Asia/Jerusalem' } },
        additionalFields: [{ id: CLAIM_FIELD_ID, value: token }],
        ...(contactDetails ? { contactDetails } : {}),
      },
      { config: CONFIG, now: NOW, ...extra }
    );

  it('preserves backwards compatibility for birthday claims and issues/verifies fixed-shekel loyalty claims with tamper & TTL checks', async () => {
    const legacyToken = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-13',
      birthdayMonth: 11, birthdayDay: 25, identityKeys: ['pilot-identity-key'], secret: SECRET, now: NOW,
    });
    await expect(verifyWixBirthdayPricingClaim(legacyToken, SECRET, NOW)).resolves.toMatchObject({ v: 1, p: 'pkg-captain-60', b: '11-25', f: '2026-11-13' });
    await expect(verifyPromotionClaim(legacyToken, SECRET, NOW)).resolves.toMatchObject({ promoKind: 'birthday', discountPercent: 10, packageId: 'pkg-captain-60', birthdayMonthDay: '11-25' });

    const keys = await birthdayClaimIdentityKeys({ email: 'captain@example.com' }, SECRET);
    const tokenWithHold = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15',
      discountIls: 150, holdId: 'hold-abc123', identityKeys: keys, secret: SECRET, now: NOW,
    });
    await expect(verifyPromotionClaim(tokenWithHold, SECRET, NOW)).resolves.toMatchObject({
      promoKind: 'loyalty', discountPercent: 0, discountIls: 150, holdId: 'hold-abc123', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', identityKeys: keys,
    });
    await expect(verifyPromotionClaim(`${tokenWithHold}x`, SECRET, NOW)).resolves.toBeNull();
    await expect(verifyPromotionClaim(tokenWithHold, SECRET, new Date('2026-11-01T12:11:00.000Z'))).resolves.toBeNull();

    const tokenNoHold = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15',
      discountIls: 25, identityKeys: keys, secret: SECRET, now: NOW,
    });
    const verifiedNoHold = await verifyPromotionClaim(tokenNoHold, SECRET, NOW);
    expect(verifiedNoHold?.discountIls).toBe(25);
    expect(verifiedNoHold?.holdId).toBeUndefined();
  });

  it('rejects unbound, out-of-range, retired prepaid, mixed-percent, and forged raw fixed-shekel claims', async () => {
    const keys = await birthdayClaimIdentityKeys({ email: 'captain@example.com' }, SECRET);
    const base = { promoKind: 'loyalty' as const, packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', secret: SECRET, now: NOW };

    for (const bad of [
      { ...base, discountIls: 100, identityKeys: [] },
      { ...base, discountIls: 100, identityKeys: [''] },
      { ...base, discountIls: 24, identityKeys: keys },
      { ...base, discountIls: 5001, identityKeys: keys },
      { ...base, discountIls: 50.5, identityKeys: keys },
      { ...base, discountIls: 100, discountPercent: 10, identityKeys: keys },
      { ...base, promoKind: 'prepaid', identityKeys: keys },
      { ...base, discountPercent: 10, identityKeys: keys },
    ]) {
      await expect(issuePromotionClaim(bad as unknown as IssuePromotionClaimInput)).rejects.toThrow(RangeError);
    }

    const exp = Math.floor(NOW.getTime() / 1_000) + 600;
    const forbiddenPayloads: Array<Record<string, unknown>> = [
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, b: '11-15', k: 'birthday', c: 100, i: keys },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, b: '11-15', k: 'birthday', h: 'h1', i: keys },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, k: 'prepaid', c: 100, i: keys },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, k: 'prepaid', h: 'h1' },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, k: 'loyalty', c: 100, d: 10, i: keys },
      { v: 1, p: 'pkg-captain-60', s: CAPTAIN_60, f: '2026-11-15', e: exp, k: 'loyalty', c: 100 },
    ];
    for (const payload of forbiddenPayloads) {
      await expect(verifyPromotionClaim(await signRawClaimPayload(payload, SECRET), SECRET, NOW)).resolves.toBeNull();
    }

    // Verify-before-parse HMAC: malformed JSON with bad signature fails at HMAC before JSON.parse is ever invoked
    const parseSpy = vi.spyOn(JSON, 'parse');
    const malformedPayload = Buffer.from('{{{not-valid-json', 'utf8').toString('base64url');
    const badSignature = Buffer.from('0'.repeat(32), 'utf8').toString('base64url');
    await expect(verifyPromotionClaim(`${malformedPayload}.${badSignature}`, SECRET, NOW)).resolves.toBeNull();
    expect(parseSpy).not.toHaveBeenCalled();
    parseSpy.mockRestore();
  });

  it('prices fixed-shekel loyalty claims across eligible packages with 30% peak, 50% off-peak, and ₪300 hard caps', async () => {
    const cases: Array<{ packageId: string; serviceId: string; flightDate: string; startDate: string; discountIls: number; expectedPrice: number; expectedDiscount: number }> = [
      { packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', startDate: '2026-11-15T09:00:00.000Z', discountIls: 300, expectedPrice: 390, expectedDiscount: 300 },
      { packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', startDate: '2026-11-15T09:00:00.000Z', discountIls: 400, expectedPrice: 390, expectedDiscount: 300 },
      { packageId: 'pkg-grand-120', serviceId: GRAND_120, flightDate: '2026-11-15', startDate: '2026-11-15T09:00:00.000Z', discountIls: 600, expectedPrice: 900, expectedDiscount: 300 },
      { packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-18', startDate: '2026-11-18T17:00:00.000Z', discountIls: 300, expectedPrice: 483, expectedDiscount: 207 },
      { packageId: 'pkg-pro-60', serviceId: PRO_60, flightDate: '2026-11-15', startDate: '2026-11-15T09:00:00.000Z', discountIls: 200, expectedPrice: 750, expectedDiscount: 200 },
      { packageId: 'pkg-fear-of-flying-90', serviceId: FOF_90, flightDate: '2026-11-15', startDate: '2026-11-15T09:00:00.000Z', discountIls: 150, expectedPrice: 540, expectedDiscount: 150 },
    ];
    for (const c of cases) {
      const claim = await issueWixLoyaltyPricingClaimToken({
        packageId: c.packageId, serviceId: c.serviceId, flightDate: c.flightDate, discountIls: c.discountIls,
        holdId: 'hold-cap-check', identityContacts: [{ email: '  ' }, { email: 'captain@example.com', phone: '050-1234567' }],
        config: CONFIG, now: NOW,
      });
      expect(claim.fieldId).toBe(CLAIM_FIELD_ID);
      await expect(priceBooking(c.serviceId, c.startDate, claim.token)).resolves.toEqual({
        ok: true, calculatedPrice: c.expectedPrice, birthdayApplied: false, discountApplied: true, discountPercent: 0, discountIls: c.expectedDiscount, promoKind: 'loyalty',
      });
    }
  });

  it('refuses loyalty claims on pkg-promo-45, mismatched/missing contactDetails, and custom verifyIdentity rejection, and keeps calculateWixBirthdayBookingPrice backwards compatible', async () => {
    const promoClaim = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-promo-45', serviceId: PROMO_45, flightDate: '2026-11-15', discountIls: 100,
      identityContacts: [{ email: 'captain@example.com' }], config: CONFIG, now: NOW,
    });
    await expect(priceBooking(PROMO_45, '2026-11-15T09:00:00.000Z', promoClaim.token)).resolves.toEqual({
      ok: true, calculatedPrice: 490, birthdayApplied: false, discountApplied: false, discountPercent: 0, promoKind: 'loyalty',
    });

    const emailDigest = await signHmacHex('email:captain@example.com', SECRET);
    const claimToken = await issuePromotionClaim({
      packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15',
      promoKind: 'loyalty', discountIls: 150, identityKeys: [emailDigest], secret: SECRET, now: NOW,
    });

    // Normalized uppercase email matches; calculateWixBirthdayBookingPrice reports birthdayApplied: false
    const matchingInput = {
      bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z', timezone: 'Asia/Jerusalem' } },
      additionalFields: [{ id: CLAIM_FIELD_ID, value: claimToken }],
      contactDetails: { email: '  CAPTAIN@Example.com ' },
    };
    await expect(calculateWixBookingPrice(matchingInput, { config: CONFIG, now: NOW })).resolves.toMatchObject({ ok: true, calculatedPrice: 540, discountApplied: true, discountIls: 150 });
    await expect(calculateWixBirthdayBookingPrice(matchingInput, { config: CONFIG, now: NOW })).resolves.toEqual({ ok: true, calculatedPrice: 540, birthdayApplied: false });

    for (const contactDetails of [{ email: 'other@example.com' }, null]) {
      await expect(priceBooking(CAPTAIN_60, '2026-11-15T09:00:00.000Z', claimToken, contactDetails)).resolves.toEqual({
        ok: true, calculatedPrice: 690, birthdayApplied: false, discountApplied: false, discountPercent: 0, promoKind: 'loyalty',
      });
    }

    const verifyIdentity = vi.fn().mockReturnValue(false);
    await expect(priceBooking(CAPTAIN_60, '2026-11-15T09:00:00.000Z', claimToken, { email: 'captain@example.com' }, { verifyIdentity }))
      .resolves.toMatchObject({ ok: true, calculatedPrice: 690, discountApplied: false });
    expect(verifyIdentity).toHaveBeenCalledWith({ email: 'captain@example.com' }, [emailDigest]);
  });

  it('blocks stacking a Wix promo coupon on top of a line item carrying a loyalty claim', async () => {
    const claim = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60', serviceId: CAPTAIN_60, flightDate: '2026-11-15', discountIls: 100,
      identityContacts: [{ email: 'captain@example.com' }], config: CONFIG, now: NOW,
    });

    expect(
      evaluateBirthdayCouponViolations(
        {
          validationInfo: {
            cart: {
              appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'CREW-ABCDEFGH' } }],
              lineItems: [{ catalogReference: { options: { bookingAdditionalFields: [{ id: CLAIM_FIELD_ID, value: claim.token }] } } }],
            },
          },
        },
        { claimFieldId: CLAIM_FIELD_ID }
      ).violations
    ).toEqual([{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } }, description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION }]);

    expect(
      evaluateBirthdayCouponViolations(
        { validationInfo: { cart: { lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: claim.token }] }] } } },
        { claimFieldId: CLAIM_FIELD_ID }
      ).violations
    ).toEqual([]);
  });

  it('POST /api/wix/loyalty/claim rollback 409 resilience (Audit #8): retries compensating rollback once without stale revision', async () => {
    vi.resetModules();
    const adjustCalls: Array<Record<string, unknown>> = [];
    class MockUpstreamError extends Error {
      constructor(message: string, readonly status?: number) { super(message); }
    }
    vi.doMock('@/lib/security/same-origin', () => ({ rejectCrossOrigin: () => null }));
    vi.doMock('@/lib/security/throttle', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/security/throttle')>();
      return { ...actual, throttleRequest: vi.fn().mockResolvedValue(null) };
    });
    vi.doMock('@/lib/auth/request-auth', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/auth/request-auth')>();
      const requireAuthenticatedUser = vi.fn().mockResolvedValue({ id: 'mem-rb-409', email: 'captain@example.com', emailVerified: true, contactId: 'contact-rb-409', provider: 'wix' as const });
      return {
        ...actual,
        requireAuthenticatedUser,
        requireVerifiedMember: (req: Request, msgs: Parameters<typeof actual.requireVerifiedMember>[1]) => actual.requireVerifiedMember(req, msgs, requireAuthenticatedUser),
      };
    });
    vi.doMock('@/lib/wix/loyalty-config', () => ({ isWixLoyaltyFlagEnabled: () => true }));
    vi.doMock('@/lib/wix/birthday-pricing-server', () => ({
      getWixBirthdayPricingProviderConfig: () => CONFIG,
      issueWixLoyaltyPricingClaimToken: vi.fn().mockRejectedValue(new Error('mint failed')),
    }));
    vi.doMock('@/lib/wix/loyalty', () => ({
      WixLoyaltyUpstreamError: MockUpstreamError,
      formatTaggedLoyaltyDescription: (prefix: string, tags: string) => `${prefix} ${tags}`,
      getWixLoyaltyAccountByContactId: vi.fn().mockResolvedValue({
        accountId: 'acc-rb-409', contactId: 'contact-rb-409', balanceIls: 3000, totalEarnedIls: 3000, revision: '4', lastActivityAt: null, transactions: [],
      }),
      adjustWixLoyaltyPoints: vi.fn(async (input: Record<string, unknown>) => {
        adjustCalls.push(input);
        if (adjustCalls.length === 1) return { newBalanceIls: 1500, revision: '5' };
        if (adjustCalls.length === 2) throw new MockUpstreamError('stale revision conflict', 409);
        return { newBalanceIls: 3000, revision: '7' };
      }),
    }));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const { POST } = await import('@/app/api/wix/loyalty/claim/route');
      const res = await POST(
        new Request('https://simdream.co.il/api/wix/loyalty/claim', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il' },
          body: JSON.stringify({ packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', email: 'captain@example.com', redeemIls: 150 }),
        })
      );
      expect(res.status).toBe(503);
      expect(adjustCalls).toHaveLength(3);
      expect(adjustCalls[0]).toMatchObject({ amount: -1500, revision: '4', requireRevision: true });
      expect(adjustCalls[1]).toMatchObject({ amount: 1500, revision: '5' });
      expect(adjustCalls[2]).toMatchObject({ amount: 1500 });
      expect(adjustCalls[2]).not.toHaveProperty('revision');
    } finally {
      for (const m of ['@/lib/security/same-origin', '@/lib/security/throttle', '@/lib/auth/request-auth', '@/lib/wix/loyalty-config', '@/lib/wix/birthday-pricing-server', '@/lib/wix/loyalty']) {
        vi.doUnmock(m);
      }
    }
  });
});

describe('lib/wix/loyalty-guest-benefits (checkGuestLoyaltyBenefits)', () => {
  const GUEST_NOW = new Date('2026-11-15T12:00:00.000Z');

  it('returns empty benefits without calling Wix when both email and phone are blank', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await checkGuestLoyaltyBenefits({ email: '  ', phone: '' }, GUEST_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('detects points, active vouchers, and rank_perks in <= 3 bounded Wix calls without Pricing Plans, Bookings, or PII leaks', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      contactsQuery: [{ id: 'c-email-1' }],
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-1', contactId: 'c-email-1', tier: { name: 'First Officer' }, balance: 690, earned: 1690 }),
      loyaltyCouponsQuery: [
        { id: 'lc-used', status: 'APPLIED', couponReference: { code: 'SECRET-USED' } },
        { id: 'lc-active', status: 'ACTIVE', couponReference: { code: 'SECRET-LIVE' } },
      ],
    });

    const res = await checkGuestLoyaltyBenefits({ email: '  Pilot@Example.COM ', phone: '050-123-4567' }, GUEST_NOW);
    expect(res).toEqual({ hasBenefits: true, benefitKinds: ['points', 'vouchers', 'rank_perks'] });
    expect(Object.keys(res).sort()).toEqual(['benefitKinds', 'hasBenefits']);
    for (const secret of ['SECRET-LIVE', 'c-email-1', '690']) expect(JSON.stringify(res)).not.toContain(secret);
    expect(wix.bodiesFor<{ query: { filter: Record<string, unknown> } }>('/contacts/v4/contacts/query').map((b) => b.query.filter))
      .toEqual([{ 'info.emails.email': { $eq: 'pilot@example.com' } }]);
    const apiUrls = wix.calls.map((c) => c.url).filter((u) => !u.endsWith('/oauth2/token'));
    expect(apiUrls).toHaveLength(3);
    expect(apiUrls.some((u) => u.includes('pricing-plans') || u.includes('extended-bookings') || u.includes('loyalty-transactions'))).toBe(false);
  });

  it('falls back to Israeli E.164 phone lookup, derives rank_perks from points.earned or tier.points, and ignores non-ACTIVE vouchers', async () => {
    stubManagedWixEnv();
    const wixPhone = createWixMockRouter({
      contactsQuery: [{ id: 'c-vet' }],
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'c-vet', balance: 0, earned: 1500 }),
      loyaltyCouponsQuery: [{ id: 'lc-arch', status: 'ARCHIVED', couponReference: { code: 'OLD' } }],
    });
    expect(await checkGuestLoyaltyBenefits({ phone: '050-123-4567' }, GUEST_NOW)).toEqual({ hasBenefits: true, benefitKinds: ['rank_perks'] });
    expect(wixPhone.bodiesFor<{ query: { filter: Record<string, unknown> } }>('/contacts/v4/contacts/query').map((b) => b.query.filter))
      .toEqual([{ 'info.phones.e164Phone': { $eq: '+972501234567' } }]);

    // Round-16 #1: resolves live Wix tier.points (without tier.name) to rank_perks even when points.balance & earned are 0
    resetManagedWixAppAuthForTests();
    createWixMockRouter({
      contactsQuery: [{ id: 'c-tier-pts' }],
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-tp', contactId: 'c-tier-pts', tier: { id: 'tier-fo', points: 1800 }, balance: 0, earned: 0 }),
      loyaltyCouponsQuery: [],
    });
    expect(await checkGuestLoyaltyBenefits({ email: 'tierpts@example.com' }, GUEST_NOW)).toEqual({ hasBenefits: true, benefitKinds: ['rank_perks'] });
  });

  it('caps matched contacts at 1 primary contact and fails soft on upstream errors or missing credentials', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    expect(await checkGuestLoyaltyBenefits({ email: 'pilot@example.com' }, GUEST_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });

    stubManagedWixEnv();
    const wix = createWixMockRouter({
      contactsQuery: [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }, { id: 'c4' }, { id: 'c5' }],
      loyaltyAccount: null,
    });
    expect(await checkGuestLoyaltyBenefits({ email: 'many@example.com' }, GUEST_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
    expect(wix.bodiesFor<{ query: { filter: { contactId: { $eq: string } } } }>('/loyalty-accounts/v1/accounts/query').map((b) => b.query.filter.contactId.$eq)).toEqual(['c1']);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    expect(await checkGuestLoyaltyBenefits({ email: 'err@example.com' }, GUEST_NOW)).toEqual({ hasBenefits: false, benefitKinds: [] });
  });
});

describe('lib/loyalty/member-copy', () => {
  const LOCALES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

  it('ships complete non-empty member copy (including convertPlanCta) across all 7 languages and falls back to English', () => {
    for (const lang of LOCALES) {
      const copy = resolveNamespaceCopy('crew-club-member', lang);
      const leaves = collectStrings(copy, lang);
      expect(leaves.length).toBeGreaterThan(20);
      expect(leaves.filter(([, text]) => text.trim() === '')).toEqual([]);
      expect(copy.dashboard.convertPlanCta.trim().length, `${lang}.dashboard.convertPlanCta`).toBeGreaterThan(0);
      expect(copy.dashboard.convertPlanCta, `${lang}.dashboard.convertPlanCta placeholder`).toContain('{amount}');
      expect(copy.dashboard.convertTierCta, `${lang}.dashboard.convertTierCta placeholder`).toContain('{amount}');
    }
    expect(resolveNamespaceCopy('crew-club-member', 'xx' as Language)).toEqual(CREW_CLUB_MEMBER_COPY.en);
  });
});

describe('lib/booking/client/wix-loyalty-claim', () => {
  const BASE_INPUT = {
    packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00',
    redeemIls: 150, pilotEmail: ' Captain@Example.com ', pilotPhone: ' 050-1234567 ',
  };

  it('posts normalized contact details with Bearer token and returns signed claim result', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID, token: 'signed.token', discountIls: 150 }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await requestWixLoyaltyPricingClaim(BASE_INPUT, 'member-access-token', 'Redemption failed')).toEqual({
      fieldId: CLAIM_FIELD_ID, token: 'signed.token', discountIls: 150,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/wix/loyalty/claim',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer member-access-token' },
        body: JSON.stringify({ packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', redeemIls: 150, email: 'captain@example.com', phone: '050-1234567' }),
      })
    );

    const noPhoneFetch = vi.fn(async (_input: string, _init?: RequestInit) => jsonResponse({ applied: false }));
    vi.stubGlobal('fetch', noPhoneFetch);
    expect(await requestWixLoyaltyPricingClaim({ ...BASE_INPUT, pilotPhone: '   ' }, 'member-access-token', 'Redemption failed')).toBeNull();
    expect(JSON.parse(String(noPhoneFetch.mock.calls[0]?.[1]?.body))).not.toHaveProperty('phone');
  });

  it('rejects invalid pilot email locally and throws fallbackError on HTTP or malformed responses', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(requestWixLoyaltyPricingClaim({ ...BASE_INPUT, pilotEmail: 'not-an-email' }, 'tok', 'Fallback')).rejects.toBeInstanceOf(WixBirthdayClaimContactError);
    expect(fetchMock).not.toHaveBeenCalled();

    for (const badResponse of [
      jsonResponse({ error: 'conflict' }, 409),
      new Response('not json', { status: 200 }),
      jsonResponse('primitive-json', 200),
      jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID }, 200),
    ]) {
      vi.stubGlobal('fetch', vi.fn(async () => badResponse));
      await expect(requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg')).rejects.toThrow('Fallback msg');
    }
  });

  it('reuses a cached claim within 5 minutes and busts on TTL, changed inputs, addon order, or clearWixLoyaltyClaimCache()', async () => {
    let nowMs = Date.parse('2026-11-15T10:00:00.000Z');
    vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    let callSeq = 0;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { redeemIls?: number; upgradeId?: string };
      return jsonResponse({
        applied: true, fieldId: CLAIM_FIELD_ID, token: `signed.token.${++callSeq}`,
        discountIls: body.upgradeId === 'extra_jumpseat' ? 90 : (body.redeemIls ?? 150),
        ...(body.upgradeId ? { upgradeId: body.upgradeId, creditsChargedIls: 60 } : {}),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback');
    const second = await requestWixLoyaltyPricingClaim({ ...BASE_INPUT, pilotEmail: 'captain@example.com', pilotPhone: '050-1234567' }, 'tok', 'Fallback');
    expect(first).toEqual(second);
    expect(first?.token).toBe('signed.token.1');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect((await requestWixLoyaltyPricingClaim({ ...BASE_INPUT, redeemIls: 200 }, 'tok', 'Fallback'))?.token).toBe('signed.token.2');

    const upgBase = { packageId: 'pkg-captain-60', flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'extra_jumpseat' as const, pilotEmail: 'captain@example.com', pilotPhone: '050-1234567' };
    const upgA = await requestWixLoyaltyPricingClaim({ ...upgBase, selectedAddonIds: ['addon-extra-seat', 'addon-cold-dark'] }, 'tok', 'Fallback');
    const upgB = await requestWixLoyaltyPricingClaim({ ...upgBase, selectedAddonIds: ['addon-cold-dark', 'addon-extra-seat'] }, 'tok', 'Fallback');
    expect(upgA).toEqual(upgB);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body)).selectedAddonIds).toEqual(['addon-extra-seat', 'addon-cold-dark']);

    expect((await requestWixLoyaltyPricingClaim({ ...upgBase, selectedAddonIds: ['addon-extra-seat'] }, 'tok', 'Fallback'))?.token).toBe('signed.token.4');

    clearWixLoyaltyClaimCache();
    expect((await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback'))?.token).toBe('signed.token.5');

    nowMs += LOYALTY_CLAIM_REUSE_MS;
    expect((await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback'))?.token).toBe('signed.token.6');
  });

  it('does not cache HTTP errors, network rejections, or { applied: false } responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'temporary' }, 503))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(jsonResponse({ applied: false }))
      .mockResolvedValueOnce(jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID, token: 'recovered.token', discountIls: 150 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg')).rejects.toThrow('Fallback msg');
    await expect(requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg')).rejects.toThrow('offline');
    await expect(requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg')).resolves.toBeNull();

    const ok = await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg');
    expect(ok).toEqual({ fieldId: CLAIM_FIELD_ID, token: 'recovered.token', discountIls: 150 });
    expect(await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg')).toEqual(ok);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
