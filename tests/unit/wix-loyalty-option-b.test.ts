import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeWhatsAppPhone } from '@/components/crew-club/WingmanInviteComposer';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { getWixLoyaltyAccountByContactId, resolveLiveWixAccountRank } from '@/lib/wix/loyalty';
import {
  convertWixLoyaltyCreditsToCoupon,
  listMemberWixLoyaltyCoupons,
  WixLoyaltyConversionError,
  WixLoyaltyDuplicateConversionError,
  WixLoyaltyInsufficientBalanceError,
} from '@/lib/wix/loyalty-coupon-convert';
import {
  convertWixLoyaltyCreditsToGiftCard,
  listMemberLoyaltyGiftCards,
  WixGiftCardConversionError,
  WixGiftCardDuplicateError,
} from '@/lib/wix/loyalty-gift-card-convert';
import { fetchMember24mRankHistory } from '@/lib/wix/loyalty-rank-history';
import { resetWingmanContactLabelCacheForTests, upsertWixWingmanFriendContact } from '@/lib/wix/loyalty-referral-contacts';
import { reverseOrderLoyalty, settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import {
  getOrCreateWixReferringCustomer,
  isWixNativeReferralCode,
  lookupWixReferringCustomerByCode,
  registerWixReferredFriend,
} from '@/lib/wix/wix-referral-program';
import { expectedGcTag, mkLoyaltyClaim } from './_support/loyalty-fixtures';
import {
  createWixMockRouter,
  jsonResponse,
  makeLoyaltyAccount,
  makeOrderEvent,
  resetLoyaltyTestCaches,
  stubManagedWixEnv,
} from './_support/wix-mock-harness';

const NOW_MS = Date.parse('2026-11-15T12:00:00.000Z');
const DAY_MS = 86_400_000;

beforeEach(resetLoyaltyTestCaches);

afterEach(() => {
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('convertWixLoyaltyCreditsToGiftCard & listMemberLoyaltyGiftCards', () => {
  it('omits code for Wix auto-gen, deducts 2,200 pts, emails friend/sender fallback, flags obfuscated code, and handles email errors', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      oauthToken: 'app-gc-1',
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-gc', contactId: 'c-gc', revision: 4, balance: 2500 }),
      loyaltyTransactions: [],
      adjustPoints: { account: { id: 'acc-gc', revision: 5, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-id-1', code: 'AUTO-WIX-9876' } },
      giftCardSendEmail: { ok: true },
    });

    const res = await convertWixLoyaltyCreditsToGiftCard({
      memberId: 'mem-1', contactId: 'c-gc', senderEmail: 'captain@simdream.test', senderName: 'Captain Dana',
      friendName: 'Yael', friendEmail: 'yael@friend.test', personalMessage: 'Enjoy your 737 MAX flight!', idempotencyKey: 'retry-gc-01', nowMs: NOW_MS,
    });
    const tag = await expectedGcTag('retry-gc-01');
    expect(res).toEqual({ giftCardId: 'gc-id-1', code: 'AUTO-WIX-9876', codeSuffix: '9876', amountIls: 200, pointsSpent: 2200, emailSent: true, remainingBalanceIls: 300, nextEligibleAt: null });
    expect(wix.bodiesFor('/adjust-points')).toEqual([{ amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 4 }]);
    const cardPayload = wix.bodiesFor<{ giftCard: Record<string, unknown> }>('/gift-cards/v1/gift-cards', 'POST')[0]?.giftCard;
    expect(cardPayload).not.toHaveProperty('code');
    expect(cardPayload).toMatchObject({ initialValue: { amount: '200' }, currency: 'ILS', source: 'MANUAL', notificationInfo: { recipient: { email: 'yael@friend.test', name: 'Yael' }, sender: { email: 'captain@simdream.test', name: 'Captain Dana' }, personalizedMessage: 'Enjoy your 737 MAX flight!' } });
    expect(wix.callsFor('/send-email')[0]).toMatchObject({ url: 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-id-1/send-email', body: { recipientEmail: 'yael@friend.test' } });

    // Self-email fallback + obfuscated code flag
    const wSelf = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-self', revision: 2, balance: 2500 }),
      loyaltyTransactions: [], adjustPoints: { account: { id: 'acc-self', revision: 3, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-self-1', code: '************9911', codeSuffix: '9911' } }, giftCardSendEmail: { ok: true },
    });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-s', contactId: 'c-s', senderEmail: 'pilot@simdream.test', senderName: 'Captain Avi', nowMs: NOW_MS }))
      .toMatchObject({ giftCardId: 'gc-self-1', codeObfuscated: true, codeSuffix: '9911', emailSent: true });
    expect(wSelf.bodiesFor('/send-email')[0]).toEqual({ recipientEmail: 'pilot@simdream.test' });
  });

  it.each(['no-email', 'email-500', 'email-throw'] as const)('returns emailSent: false without losing the card on %s', async (mode) => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-em', revision: 1, balance: 2500 }),
      loyaltyTransactions: [], adjustPoints: { account: { id: 'acc-em', revision: 2, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-em-1', code: 'WIX-CARD-4321' } },
      giftCardSendEmail: () => { if (mode === 'email-throw') throw new Error('smtp drop'); return jsonResponse({ error: 'email fail' }, 500); },
    });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-em', contactId: 'c-em', ...(mode !== 'no-email' ? { friendEmail: 'friend@test.io' } : {}), nowMs: NOW_MS }))
      .toMatchObject({ giftCardId: 'gc-em-1', code: 'WIX-CARD-4321', pointsSpent: 2200, emailSent: false });
    expect(wix.callsFor('/send-email')).toHaveLength(mode === 'no-email' ? 0 : 1);
  });

  it('rejects duplicates/low-balance, allows unlimited conversions, handles atomic rollback vs ambiguous skip, OCC 409, and disable-fail safety', async () => {
    stubManagedWixEnv();
    const dupTag = await expectedGcTag('retry-gc-dup-01');
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-dup', balance: 2500 }), loyaltyTransactions: [{ id: 't1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${dupTag}`, createdDate: new Date(NOW_MS - 40 * DAY_MS).toISOString() }] });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', idempotencyKey: 'retry-gc-dup-01', nowMs: NOW_MS })).rejects.toMatchObject({ name: 'WixGiftCardDuplicateError', code: 'duplicate-request', status: 409 });
    expect(new WixGiftCardDuplicateError()).toBeInstanceOf(Error);

    // Back-to-back conversion succeeds
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-cd', revision: 7, balance: 2500 }), loyaltyTransactions: [{ id: 't-cd', transactionType: 'ADJUST', amount: -2200, description: 'Friend Gift Card ₪200 [gc-conv:aa11bb22cc33]', createdDate: new Date(NOW_MS - 10 * DAY_MS).toISOString() }], adjustPoints: { account: { id: 'acc-cd', revision: 8, points: { balance: 300 } } }, giftCardsCreate: { giftCard: { id: 'gc-u2', code: 'WIX-UNLIM-2222' } } });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', idempotencyKey: 'second-gc', nowMs: NOW_MS })).toMatchObject({ giftCardId: 'gc-u2', nextEligibleAt: null });

    for (const acc of [makeLoyaltyAccount({ id: 'acc-low', balance: 2199 }), null]) {
      createWixMockRouter({ loyaltyAccount: acc, loyaltyTransactions: [] });
      await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', nowMs: NOW_MS })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
    }

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const mode of ['http-400', 'missing-code', 'rollback-also-fails'] as const) {
      resetManagedWixAppAuthForTests();
      const wix = createWixMockRouter({
        loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rb', revision: 3, balance: 2600 }),
        loyaltyTransactions: [], loyaltyAccountById: { account: { id: 'acc-rb', revision: 9 } },
        adjustPoints: (c) => {
          const amt = (c.body as { amount: number }).amount;
          if (amt === 2200 && mode === 'rollback-also-fails') return jsonResponse({ error: 'rb boom' }, 500);
          return { account: { id: 'acc-rb', revision: amt === -2200 ? 4 : 10, points: { balance: amt === -2200 ? 400 : 2600 } } };
        },
        giftCardsCreate: () => (mode === 'missing-code' ? { giftCard: { id: 'gc-no-code' } } : jsonResponse({ error: 'invalid' }, 400)),
        giftCardDisable: { giftCard: { id: 'gc-no-code', disabledDate: '2026-11-15T12:00:00Z' } },
      });
      await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-rb', contactId: 'c-rb', idempotencyKey: `retry-gc-${mode}`, nowMs: NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
      const tag = await expectedGcTag(`retry-gc-${mode}`);
      expect(wix.bodiesFor('/adjust-points')).toEqual([{ amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 3 }, { amount: 2200, description: `Friend Gift Card ₪200 rollback ${tag}`, revision: 9 }]);
    }

    // Ambiguous errors skip blind refund
    for (const [ambigMode, handler] of [
      ['http-502', () => jsonResponse({ error: '502' }, 502)],
      ['http-504', () => jsonResponse({ error: '504' }, 504)],
      ['http-408', () => jsonResponse({ error: '408' }, 408)],
      ['network-throw', () => { throw new Error('socket closed'); }],
      ['malformed-200', () => new Response('<<<truncated', { status: 200 })],
    ] as const) {
      resetManagedWixAppAuthForTests();
      const wix = createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-a', revision: 3, balance: 2600 }), loyaltyTransactions: [], adjustPoints: { account: { id: 'acc-a', revision: 4, points: { balance: 400 } } }, giftCardsCreate: handler });
      await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-a', contactId: 'c-a', idempotencyKey: `retry-${ambigMode}`, nowMs: NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
      expect(wix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200]);
    }
    expect(errSpy).toHaveBeenCalledTimes(6);

    // Pre-POST OAuth failure rolls back; retry after rollback succeeds; 409 rollback retries; disable-500 skips rollback
    resetManagedWixAppAuthForTests();
    let tokCalls = 0;
    const oauthWix = createWixMockRouter({
      oauthToken: () => (++tokCalls === 2 ? jsonResponse({ error: 'oauth blip' }, 503) : { access_token: `oa-${tokCalls}`, expires_in: 3600 }),
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-oa', revision: 5, balance: 2500 }), loyaltyTransactions: [], loyaltyAccountById: { account: { id: 'acc-oa', revision: 6 } },
      adjustPoints: (c) => { const amt = (c.body as { amount: number }).amount; if (amt === -2200) resetManagedWixAppAuthForTests(); return { account: { id: 'acc-oa', revision: amt === -2200 ? 6 : 7, points: { balance: amt === -2200 ? 300 : 2500 } } }; },
    });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-oa', contactId: 'c-oa', idempotencyKey: 'retry-oa', nowMs: NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
    expect(oauthWix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200, 2200]);

    resetManagedWixAppAuthForTests();
    const rbTag = await expectedGcTag('retry-after-rb');
    createWixMockRouter({
      loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-rr', points: { balance: 2500 } }] },
      loyaltyTransactions: [{ id: 'd1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${rbTag}`, createdDate: '2026-11-15T11:00:00Z' }, { id: 'r1', transactionType: 'ADJUST', amount: 2200, description: `Friend Gift Card ₪200 rollback ${rbTag}`, createdDate: '2026-11-15T11:00:02Z' }],
      loyaltyAccountById: { account: { id: 'acc-rr', revision: 12 } },
      adjustPoints: (c) => { expect((c.body as { revision?: number }).revision).toBe(12); return { account: { id: 'acc-rr', revision: 13, points: { balance: 300 } } }; },
      giftCardsCreate: { giftCard: { id: 'gc-rr', code: 'WIX-RETRY-OK' } },
    });
    expect(await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-rr', contactId: 'c-rr', idempotencyKey: 'retry-after-rb', nowMs: NOW_MS })).toMatchObject({ giftCardId: 'gc-rr', remainingBalanceIls: 300 });

    // Round 15 #8: 409 OCC retry on rollback
    let liveRev = 9; let rbAttempts = 0;
    const wR15 = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-r15', revision: 3, balance: 2500 }), loyaltyTransactions: [],
      loyaltyAccountById: () => ({ account: { id: 'acc-r15', revision: liveRev } }),
      adjustPoints: (c) => {
        if ((c.body as { amount: number }).amount === -2200) return { account: { id: 'acc-r15', revision: 4, points: { balance: 300 } } };
        if (++rbAttempts === 1) { liveRev = 10; return jsonResponse({ error: 'stale' }, 409); }
        return { account: { id: 'acc-r15', revision: 11, points: { balance: 2500 } } };
      },
      giftCardsCreate: jsonResponse({ error: '400' }, 400),
    });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-r15', contactId: 'c-r15', idempotencyKey: 'retry-r15', nowMs: NOW_MS })).rejects.toBeInstanceOf(WixGiftCardConversionError);
    expect(wR15.bodiesFor<{ amount: number; revision: number }>('/adjust-points').map((b) => ({ amount: b.amount, revision: b.revision }))).toEqual([{ amount: -2200, revision: 3 }, { amount: 2200, revision: 9 }, { amount: 2200, revision: 10 }]);

    // Audit #10: disable 500 skips points refund
    const wDf = createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-df', revision: 7, balance: 2500 }), loyaltyTransactions: [], adjustPoints: { account: { id: 'acc-df', revision: 8, points: { balance: 300 } } }, giftCardsCreate: { giftCard: { id: 'gc-orphan-1' } }, giftCardDisable: jsonResponse({ error: 'disable failed' }, 500) });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm-df', contactId: 'c-df', idempotencyKey: 'retry-df', nowMs: NOW_MS })).rejects.toMatchObject({ name: 'WixGiftCardConversionError', status: 502 });
    expect(wDf.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200]);
  });

  it('listMemberLoyaltyGiftCards maps, filters unrelated/non-ILS/expired, sorts active-first, retries 401, and throws on 500/504/503', async () => {
    expect(await listMemberLoyaltyGiftCards('   ')).toEqual([]);
    stubManagedWixEnv();
    let getCalls = 0;
    const wix = createWixMockRouter({
      giftCardsGet: () =>
        ++getCalls === 1
          ? jsonResponse({ error: 'expired' }, 401)
          : {
              giftCards: [
                { id: 'gc-1', code: 'WIX-ABCD-7788', initialValue: { amount: '200' }, balance: { amount: 150 }, createdDate: '2026-11-10T10:00:00Z', notificationInfo: { recipient: { email: 'friend@test.io', name: 'Noam' }, sender: { email: 'pilot+vip@test.io', name: 'Captain Pilot' } } },
                { _id: 'gc-2', codeSuffix: '9900', initialValue: { amount: 100 }, balance: { amount: '0' }, _createdDate: '2026-10-01T10:00:00Z', disabledDate: '2026-10-15T10:00:00Z', notificationInfo: { recipient: { email: 'PILOT+VIP@test.io' } } },
                { code: 'SKIP-NO-ID' },
              ],
            },
    });
    const cards = await listMemberLoyaltyGiftCards('pilot+vip@test.io', NOW_MS);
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
    expect((await listMemberLoyaltyGiftCards('pilot@test.io', NOW_MS)).map((c) => ({ id: c.id, disabled: c.disabled, balanceIls: c.balanceIls }))).toEqual([
      { id: 'gc-active-new', disabled: false, balanceIls: 200 },
      { id: 'gc-active-old', disabled: false, balanceIls: 120 },
      { id: 'gc-expired', disabled: true, balanceIls: 200 },
      { id: 'gc-zero-new', disabled: false, balanceIls: 0 },
    ]);

    createWixMockRouter({ giftCardsGet: jsonResponse({ error: 'down' }, 500) });
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 500 });
    createWixMockRouter({ giftCardsGet: () => { throw new DOMException('timed out', 'TimeoutError'); } });
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 504 });
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ status: 503 });
  });
});

describe('Core Loyalty Backend ponytail fixes, referrals, WhatsApp phone & Wingman contacts', () => {
  it('resolves rank/cursor pagination, distinct per-rank rewards, 200-parse lock, PENDING dup, PAID plans, Prime Time/GC settlement, and per-hold reversal', async () => {
    expect(resolveLiveWixAccountRank({ totalEarnedIls: 3600 })).toBe('captain');
    expect(resolveLiveWixAccountRank({ totalEarnedIls: 1600 })).toBe('first_officer');
    expect(resolveLiveWixAccountRank({ totalEarnedIls: 500 })).toBe('cadet');

    stubManagedWixEnv();
    const wCur = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-cur', contactId: 'c-cur', revision: 2, tier: { id: 'tier-cap-uuid' }, balance: 1000, earned: 3600 }),
      loyaltyTransactions: (c) =>
        !(c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor
          ? { loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({ id: `tx-${i}`, transactionType: 'EARN', amount: 10, description: `Item ${i}`, createdDate: '2026-11-01T10:00:00Z' })), pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } } }
          : { loyaltyTransactions: [{ id: 'tx-25', transactionType: 'EARN', amount: 50, description: 'Page 2 tx', createdDate: '2026-10-01T10:00:00Z' }], pagingMetadata: { hasNext: false } },
    });
    const acc = await getWixLoyaltyAccountByContactId('c-cur', { strict: true, maxPages: 4 });
    expect(acc?.tierId).toBe('tier-cap-uuid');
    expect(acc?.transactions).toHaveLength(26);
    expect(wCur.bodiesFor<{ query: { cursorPaging?: Record<string, unknown> } }>('/loyalty-transactions/v1/loyalty-transactions/query').map((b) => b.query.cursorPaging)).toEqual([{ limit: 25 }, { limit: 25, cursor: 'cursor-page-2' }]);

    // Per-rank rewards + 200 parse lock + PENDING duplicate + paginated coupon listing
    let currentAccount = makeLoyaltyAccount({ id: 'acc-cadet', contactId: 'c-cadet', revision: 1, tier: { id: 'tier-cadet', name: 'Cadet' }, balance: 2000 });
    const wRwd = createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }),
      loyaltyTransactions: [], loyaltyCouponsQuery: [],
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

    // PAID plans + Prime Time / Gift Card settlement + multi-hold reversal
    const wPlan = createWixMockRouter({ extendedBookings: [], pricingPlanOrders: [{ status: 'ACTIVE', lastPaymentStatus: 'UNPAID', buyer: { contactId: 'c-p1' }, planName: 'Flight Foundations 5x60', pricing: { prices: [{ price: { total: '2750' } }] } }, { status: 'ACTIVE', lastPaymentStatus: 'PAID', buyer: { contactId: 'c-p1' }, planName: 'Flight Foundations 5x60', planPrice: '100', pricing: { prices: [{ price: { total: '2950' } }] } }] });
    expect(await fetchMember24mRankHistory('c-p1', new Date(NOW_MS), { strict: true, memberId: 'm-p1' })).toEqual({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 2950, hasFivePackTrack: true, hasTenPackTrack: false });
    expect(wPlan.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('paymentStatuses=PAID');

    const captainSvc = wixServiceIdFor('pkg-captain-60')!;
    const earned: number[] = [];
    for (const [orderId, orderTotalIls, priceIls] of [['ord-prime-1', 790, 790], ['ord-gccap-1', 490, 690]] as const) {
      createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-stl', contactId: 'c-stl', revision: 1, balance: 0 }), loyaltyTransactions: [], extendedBookings: [], pricingPlanOrders: [], earnPoints: (c) => { const a = (c.body as { amount: number }).amount; earned.push(a); return { account: { id: 'acc-stl', revision: 2, points: { balance: a } } }; } });
      expect(await settlePaidOrderLoyalty(makeOrderEvent({ orderId, contactId: 'c-stl', orderTotalIls, lineItems: [{ serviceId: captainSvc, packageId: 'pkg-captain-60', quantity: 1, priceIls }] }), { now: new Date(NOW_MS) })).toMatchObject({ action: 'earned', earnedIls: orderTotalIls });
    }
    expect(earned).toEqual([790, 490]);

    const secret = 'settlement-multi-hold-test-secret-over-32-bytes';
    const [holdA, holdB] = ['11111111-aaaa-4bbb-8ccc-111111111111', '22222222-aaaa-4bbb-8ccc-222222222222'];
    const [tokA, tokB] = await Promise.all([holdA, holdB].map((holdId) => mkLoyaltyClaim({ holdId, discountIls: 100, secret, now: new Date(NOW_MS) })));
    let rev = 4; let bal = 200;
    const wRev = createWixMockRouter({ loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-mrev', contactId: 'c-mrev', revision: rev, balance: bal })] }), loyaltyTransactions: [], adjustPoints: (c) => { bal += (c.body as { amount: number }).amount; rev += 1; return { account: { id: 'acc-mrev', revision: rev, points: { balance: bal } } }; } });
    expect(await reverseOrderLoyalty(makeOrderEvent({ eventType: 'order_canceled', orderId: '33333333-aaaa-4bbb-8ccc-333333333333', contactId: 'c-mrev', lineItems: [{ serviceId: captainSvc, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokA }, { serviceId: captainSvc, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokB }] }), { claimSecret: secret }))
      .toEqual({ action: 'reversed', restoredIls: 2000, revokedIls: 0, newBalanceIls: 2200 });
    const revBodies = wRev.bodiesFor<{ description: string; revision: number }>('/adjust-points');
    expect(revBodies.map((b) => b.revision)).toEqual([4, 5]);
    expect(revBodies[0]?.description).toContain(`[hold-release:${holdA}]`);
    expect(revBodies[1]?.description).toContain(`[hold-release:${holdB}]`);
  });

  it('covers wix-referral-program, normalizeWhatsAppPhone, and upsertWixWingmanFriendContact', async () => {
    for (const [val, ok] of [['zu9EAVVQPYDi', true], ['  AbC123xYz789  ', true], ['short123456', false], ['toolong123456', false], ['CREW-REF-123', false], ['', false]] as const) {
      expect(isWixNativeReferralCode(val)).toBe(ok);
    }

    expect(await getOrCreateWixReferringCustomer('   ')).toBeNull();
    vi.stubEnv('WIX_CLIENT_ID', '');
    expect(await getOrCreateWixReferringCustomer('c-1')).toBeNull();
    stubManagedWixEnv();
    let calls = 0;
    createWixMockRouter({ referrals: () => (++calls === 1 ? jsonResponse({ error: 'expired' }, 401) : { referringCustomer: { id: 'rc-1', contactId: 'c-1', referralCode: 'zu9EAVVQPYDi' } }) });
    expect(await getOrCreateWixReferringCustomer('c-1')).toEqual({ id: 'rc-1', contactId: 'c-1', referralCode: 'zu9EAVVQPYDi' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network')));
    expect(await getOrCreateWixReferringCustomer('c-1')).toBeNull();

    const noop = vi.fn();
    vi.stubGlobal('fetch', noop);
    expect(await lookupWixReferringCustomerByCode('CREW-REF-legacy')).toBeNull();
    expect(await registerWixReferredFriend('', 'zu9EAVVQPYDi')).toBe(false);
    expect(await registerWixReferredFriend('mem-1', 'bad-code')).toBe(false);
    expect(noop).not.toHaveBeenCalled();

    createWixMockRouter({ referrals: (c) => (c.pathname.endsWith('/code/zu9EAVVQPYDi') ? { id: 'rc-2', contactId: 'c-ref-2', referralCode: 'zu9EAVVQPYDi' } : jsonResponse({}, 404)) });
    expect(await lookupWixReferringCustomerByCode('zu9EAVVQPYDi')).toEqual({ id: 'rc-2', contactId: 'c-ref-2', referralCode: 'zu9EAVVQPYDi' });
    expect(await lookupWixReferringCustomerByCode('AbCdEf123456')).toBeNull();

    const wReg = createWixMockRouter({ referrals: { referredFriend: { id: 'rf-1' } } });
    expect(await registerWixReferredFriend('mem-access-99', 'zu9EAVVQPYDi')).toBe(true);
    expect(wReg.calls[0]).toMatchObject({ url: 'https://www.wixapis.com/referral_friends/v1/referred-friends', headers: { authorization: 'Bearer mem-access-99' }, body: { referralCode: 'zu9EAVVQPYDi' } });
    createWixMockRouter({ referrals: jsonResponse({ error: 'dup' }, 409) });
    expect(await registerWixReferredFriend('Bearer mem-access-99', 'zu9EAVVQPYDi')).toBe(false);
    createWixMockRouter({ referrals: () => { throw new Error('timeout'); } });
    expect(await registerWixReferredFriend('mem-access-99', 'zu9EAVVQPYDi')).toBe(false);

    for (const [raw, norm] of [['050-123-4567', '972501234567'], ['+972 52 123 4567', '972521234567'], ['+972 052 123 4567', '972521234567'], ['00972541234567', '972541234567'], ['+1 (415) 555-0100', '14155550100'], ['', ''], ['   ', ''], ['abc-def', ''], ['12345', ''], ['1234567890123456', '']] as const) {
      expect(normalizeWhatsAppPhone(raw)).toBe(norm);
    }

    resetWingmanContactLabelCacheForTests();
    const wNew = createWixMockRouter({ contactsQuery: [], contactCreate: { contact: { id: 'ct-new-1' } }, routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred', displayName: 'Wingman Referred' } } }] });
    expect(await upsertWixWingmanFriendContact({ friendEmail: '  Noa.Cohen@Example.com ', friendPhone: '052-123-4567', friendName: 'Noa Cohen' })).toEqual({ contactId: 'ct-new-1', created: true, labeled: true });
    expect(wNew.bodiesFor(/\/contacts\/v4\/contacts$/, 'POST')[0]).toEqual({ info: { name: { first: 'Noa', last: 'Cohen' }, emails: { items: [{ tag: 'MAIN', email: 'noa.cohen@example.com', primary: true }] }, phones: { items: [{ tag: 'MOBILE', countryCode: 'IL', phone: '052-123-4567', primary: true }] }, labelKeys: { items: ['custom.wingman-referred'] } }, allowDuplicates: false });

    const wEx = createWixMockRouter({ contactsQuery: [{ id: 'ct-existing-9' }], routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred' } } }, { match: '/contacts/v4/contacts/ct-existing-9/labels', handle: { contact: { id: 'ct-existing-9' } } }] });
    expect(await upsertWixWingmanFriendContact({ friendEmail: 'existing@example.com', friendPhone: '+14155550100' })).toEqual({ contactId: 'ct-existing-9', created: false, labeled: true });
    expect(wEx.callsFor('/contacts/v4/contacts/ct-existing-9/labels')).toHaveLength(1);

    resetWingmanContactLabelCacheForTests();
    createWixMockRouter({ contactsQuery: [], fallback: () => jsonResponse({ error: 'forbidden' }, 403) });
    expect(await upsertWixWingmanFriendContact({ friendEmail: 'no-perm@example.com', friendPhone: '050-000-0000' })).toBeNull();
  });
});
