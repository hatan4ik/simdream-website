import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeWhatsAppPhone } from '@/components/crew-club/WingmanInviteComposer';
import { issuePromotionClaim } from '@/lib/wix/birthday-pricing-claim';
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

async function expectedGcTag(reqId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(reqId));
  const hex = Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
  return `[gc-conv:${hex}]`;
}

beforeEach(resetLoyaltyTestCaches);

afterEach(() => {
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('convertWixLoyaltyCreditsToGiftCard', () => {
  it('omits code so Wix auto-generates it, deducts 2,200 points for ₪200, and calls send-email when friendEmail is provided', async () => {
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
      memberId: 'mem-1',
      contactId: 'c-gc',
      senderEmail: 'captain@simdream.test',
      senderName: 'Captain Dana',
      friendName: 'Yael',
      friendEmail: 'yael@friend.test',
      personalMessage: 'Enjoy your 737 MAX flight!',
      idempotencyKey: 'retry-gc-01',
      nowMs: NOW_MS,
    });

    const tag = await expectedGcTag('retry-gc-01');
    expect(res).toEqual({
      giftCardId: 'gc-id-1',
      code: 'AUTO-WIX-9876',
      codeSuffix: '9876',
      amountIls: 200,
      pointsSpent: 2200,
      emailSent: true,
      remainingBalanceIls: 300,
      nextEligibleAt: null,
    });
    expect(wix.bodiesFor('/adjust-points')).toEqual([
      { amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 4 },
    ]);
    const cardPayload = wix.bodiesFor<{ giftCard: Record<string, unknown> }>('/gift-cards/v1/gift-cards', 'POST')[0]?.giftCard;
    expect(cardPayload).not.toHaveProperty('code');
    expect(cardPayload).toMatchObject({
      initialValue: { amount: '200' },
      currency: 'ILS',
      source: 'MANUAL',
      notificationInfo: {
        recipient: { email: 'yael@friend.test', name: 'Yael' },
        sender: { email: 'captain@simdream.test', name: 'Captain Dana' },
        personalizedMessage: 'Enjoy your 737 MAX flight!',
      },
    });
    expect(String((cardPayload?.notificationInfo as Record<string, unknown>).personalizedMessage)).not.toContain('[gc-conv:');
    const emailCall = wix.callsFor('/send-email')[0];
    expect(emailCall?.url).toBe('https://www.wixapis.com/gift-cards/v1/gift-cards/gc-id-1/send-email');
    expect(emailCall?.body).toEqual({ recipientEmail: 'yael@friend.test' });
  });

  it('flags codeObfuscated when Wix returns a masked gift card code', async () => {
    stubManagedWixEnv();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-m', revision: 1, balance: 2500 }),
      loyaltyTransactions: [],
      adjustPoints: { account: { id: 'acc-m', revision: 2, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-masked', code: '************4444', codeSuffix: '4444' } },
    });
    const res = await convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-m', contactId: 'c-m', nowMs: NOW_MS });
    expect(res.codeObfuscated).toBe(true);
    expect(res.codeSuffix).toBe('4444');
  });

  it.each(['no-email', 'email-500', 'email-throw'] as const)(
    'returns emailSent: false without losing the card on %s',
    async (mode) => {
      stubManagedWixEnv();
      const wix = createWixMockRouter({
        loyaltyAccount: makeLoyaltyAccount({ id: 'acc-em', revision: 1, balance: 2500 }),
        loyaltyTransactions: [],
        adjustPoints: { account: { id: 'acc-em', revision: 2, points: { balance: 300 } } },
        giftCardsCreate: { giftCard: { id: 'gc-em-1', code: 'WIX-CARD-4321' } },
        giftCardSendEmail: () => {
          if (mode === 'email-throw') throw new Error('smtp drop');
          return jsonResponse({ error: 'email fail' }, 500);
        },
      });

      const res = await convertWixLoyaltyCreditsToGiftCard({
        memberId: 'mem-em',
        contactId: 'c-em',
        ...(mode !== 'no-email' ? { friendEmail: 'friend@test.io' } : {}),
        nowMs: NOW_MS,
      });

      expect(res).toMatchObject({ giftCardId: 'gc-em-1', code: 'WIX-CARD-4321', pointsSpent: 2200, emailSent: false });
      expect(wix.callsFor('/send-email')).toHaveLength(mode === 'no-email' ? 0 : 1);
    }
  );

  it('rejects duplicate-request and insufficient-balance before mutating, and allows unlimited back-to-back conversions', async () => {
    stubManagedWixEnv();
    const dupReqId = 'retry-gc-dup-01';
    const dupTag = await expectedGcTag(dupReqId);

    // 1. Duplicate request
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-dup', balance: 2500 }),
      loyaltyTransactions: [
        { id: 't1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${dupTag}`, createdDate: new Date(NOW_MS - 40 * DAY_MS).toISOString() },
      ],
    });
    await expect(
      convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', idempotencyKey: dupReqId, nowMs: NOW_MS })
    ).rejects.toMatchObject({ name: 'WixGiftCardDuplicateError', code: 'duplicate-request', status: 409 });

    // 2. Back-to-back conversion succeeds (no 30-day cooldown limit!)
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-cd', revision: 7, balance: 2500 }),
      loyaltyTransactions: [
        { id: 't-cd', transactionType: 'ADJUST', amount: -2200, description: 'Friend Gift Card ₪200 [gc-conv:aa11bb22cc33]', createdDate: new Date(NOW_MS - 10 * DAY_MS).toISOString() },
      ],
      adjustPoints: { account: { id: 'acc-cd', revision: 8, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-unlimited-2', code: 'WIX-UNLIM-2222' } },
    });
    expect(
      await convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', idempotencyKey: 'second-gc-in-same-month', nowMs: NOW_MS })
    ).toMatchObject({ giftCardId: 'gc-unlimited-2', code: 'WIX-UNLIM-2222', nextEligibleAt: null });
    expect(new WixGiftCardDuplicateError()).toBeInstanceOf(Error);

    // 3. Insufficient balance (< 2,200) and missing account
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-low', balance: 2199 }), loyaltyTransactions: [] });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', nowMs: NOW_MS })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    createWixMockRouter({ loyaltyAccount: null });
    await expect(convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c-none', nowMs: NOW_MS })).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
  });

  it('atomically rolls back +2,200 points on definite HTTP 4xx, disabled missing-code card, or pre-POST OAuth failure, and SKIPS blind refund on ambiguous 5xx/408/network/parse failure', async () => {
    stubManagedWixEnv();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    for (const mode of ['http-400', 'missing-code', 'rollback-also-fails'] as const) {
      resetManagedWixAppAuthForTests();
      const wix = createWixMockRouter({
        loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rb', revision: 3, balance: 2600 }),
        loyaltyTransactions: [],
        loyaltyAccountById: { account: { id: 'acc-rb', revision: 9 } },
        adjustPoints: (c) => {
          const body = c.body as { amount: number };
          if (body.amount === 2200 && mode === 'rollback-also-fails') return jsonResponse({ error: 'rollback boom' }, 500);
          return { account: { id: 'acc-rb', revision: body.amount === -2200 ? 4 : 10, points: { balance: body.amount === -2200 ? 400 : 2600 } } };
        },
        giftCardsCreate: () =>
          mode === 'missing-code' ? { giftCard: { id: 'gc-no-code' } } : jsonResponse({ error: 'invalid gift card request' }, 400),
        giftCardDisable: { giftCard: { id: 'gc-no-code', disabledDate: '2026-11-15T12:00:00Z' } },
      });

      await expect(
        convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-rb', contactId: 'c-rb', idempotencyKey: `retry-gc-${mode}`, nowMs: NOW_MS })
      ).rejects.toBeInstanceOf(WixGiftCardConversionError);

      const tag = await expectedGcTag(`retry-gc-${mode}`);
      expect(wix.bodiesFor('/adjust-points')).toEqual([
        { amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 3 },
        { amount: 2200, description: `Friend Gift Card ₪200 rollback ${tag}`, revision: 9 },
      ]);
    }
    expect(errSpy).toHaveBeenCalledTimes(1);

    // Audit #5: Ambiguous 502/504/408/network drop or malformed HTTP 200 without giftCardId must NOT blindly refund +2,200 pts
    const ambigHandlers: Record<string, () => Response> = {
      'http-502': () => jsonResponse({ error: 'bad gateway' }, 502),
      'http-504': () => jsonResponse({ error: 'gateway timeout' }, 504),
      'http-408': () => jsonResponse({ error: 'request timeout' }, 408),
      'network-throw': () => { throw new Error('socket closed'); },
      'malformed-200-json': () => new Response('<<<truncated-200>>>', { status: 200 }),
    };
    for (const [ambigMode, handler] of Object.entries(ambigHandlers)) {
      resetManagedWixAppAuthForTests();
      const wix = createWixMockRouter({
        loyaltyAccount: makeLoyaltyAccount({ id: 'acc-ambig', revision: 3, balance: 2600 }),
        loyaltyTransactions: [],
        adjustPoints: { account: { id: 'acc-ambig', revision: 4, points: { balance: 400 } } },
        giftCardsCreate: handler,
      });

      await expect(
        convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-ambig', contactId: 'c-ambig', idempotencyKey: `retry-gc-${ambigMode}`, nowMs: NOW_MS })
      ).rejects.toBeInstanceOf(WixGiftCardConversionError);
      expect(wix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200]);
    }
    expect(errSpy).toHaveBeenCalledTimes(6);

    // Audit #5: Pre-POST OAuth failure (before gift-cards POST is ever dispatched) DOES roll back +2,200 pts!
    resetManagedWixAppAuthForTests();
    let tokenCalls = 0;
    const oauthWix = createWixMockRouter({
      oauthToken: () => {
        tokenCalls += 1;
        return tokenCalls === 2 ? jsonResponse({ error: 'oauth blip' }, 503) : { access_token: `app-oauth-${tokenCalls}`, expires_in: 3600 };
      },
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-oa', revision: 5, balance: 2500 }),
      loyaltyTransactions: [],
      loyaltyAccountById: { account: { id: 'acc-oa', revision: 6 } },
      adjustPoints: (c) => {
        const amount = (c.body as { amount: number }).amount;
        if (amount === -2200) {
          resetManagedWixAppAuthForTests();
          return { account: { id: 'acc-oa', revision: 6, points: { balance: 300 } } };
        }
        return { account: { id: 'acc-oa', revision: 7, points: { balance: 2500 } } };
      },
    });
    await expect(
      convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-oa', contactId: 'c-oa', idempotencyKey: 'retry-gc-oauth-prepost', nowMs: NOW_MS })
    ).rejects.toBeInstanceOf(WixGiftCardConversionError);
    expect(oauthWix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200, 2200]);

    // Audit #5: Retrying with the SAME idempotencyKey after a rollback (net delta === 0) SUCCEEDS!
    resetManagedWixAppAuthForTests();
    const retryAfterRbKey = 'retry-after-rollback-01';
    const retryAfterRbTag = await expectedGcTag(retryAfterRbKey);
    const retryWix = createWixMockRouter({
      // Omit revision here to also cover Audit #9 upfront ensureWixLoyaltyAccountRevision fetch!
      loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-retry-rb', points: { balance: 2500 } }] },
      loyaltyTransactions: [
        { id: 't-d1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${retryAfterRbTag}`, createdDate: '2026-11-15T11:00:00Z' },
        { id: 't-r1', transactionType: 'ADJUST', amount: 2200, description: `Friend Gift Card ₪200 rollback ${retryAfterRbTag}`, createdDate: '2026-11-15T11:00:02Z' },
      ],
      loyaltyAccountById: { account: { id: 'acc-retry-rb', revision: 12 } },
      adjustPoints: (c) => {
        expect((c.body as { revision?: number }).revision).toBe(12);
        return { account: { id: 'acc-retry-rb', revision: 13, points: { balance: 300 } } };
      },
      giftCardsCreate: { giftCard: { id: 'gc-retry-ok', code: 'WIX-RETRY-OK' } },
    });
    expect(
      await convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-retry-rb', contactId: 'c-retry-rb', idempotencyKey: retryAfterRbKey, nowMs: NOW_MS })
    ).toMatchObject({ giftCardId: 'gc-retry-ok', code: 'WIX-RETRY-OK', remainingBalanceIls: 300 });
    expect(retryWix.callsFor('/adjust-points')).toHaveLength(1);
  });

  it('falls back to senderEmail for recipient and calls send-email when friendEmail is blank', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-self', revision: 2, balance: 2500 }),
      loyaltyTransactions: [],
      adjustPoints: { account: { id: 'acc-self', revision: 3, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-self-1', code: '************9911', codeSuffix: '9911' } },
      giftCardSendEmail: { ok: true },
    });

    const res = await convertWixLoyaltyCreditsToGiftCard({
      memberId: 'mem-self',
      contactId: 'c-self',
      senderEmail: 'pilot@simdream.test',
      senderName: 'Captain Avi',
      nowMs: NOW_MS,
    });
    expect(res).toMatchObject({ giftCardId: 'gc-self-1', codeObfuscated: true, emailSent: true, nextEligibleAt: null });
    const gcBody = wix.bodiesFor<{ giftCard: { notificationInfo: Record<string, unknown> } }>('/gift-cards/v1/gift-cards', 'POST')[0];
    expect(gcBody?.giftCard.notificationInfo).toMatchObject({
      recipient: { email: 'pilot@simdream.test', name: 'Captain Avi' },
      sender: { email: 'pilot@simdream.test', name: 'Captain Avi' },
    });
    expect(wix.bodiesFor('/send-email')[0]).toEqual({ recipientEmail: 'pilot@simdream.test' });
  });

  it('Round 15 #8 regression: omits stale debit revision on rollback and retries once on concurrent HTTP 409', async () => {
    stubManagedWixEnv();
    let liveRevision = 9;
    let rollbackAttempts = 0;

    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-r15', revision: 3, balance: 2500 }),
      loyaltyTransactions: [],
      loyaltyAccountById: () => ({ account: { id: 'acc-r15', revision: liveRevision } }),
      adjustPoints: (c) => {
        const body = c.body as { amount: number };
        if (body.amount === -2200) return { account: { id: 'acc-r15', revision: 4, points: { balance: 300 } } };
        rollbackAttempts += 1;
        if (rollbackAttempts === 1) {
          liveRevision = 10;
          return jsonResponse({ error: 'stale revision conflict' }, 409);
        }
        return { account: { id: 'acc-r15', revision: 11, points: { balance: 2500 } } };
      },
      giftCardsCreate: jsonResponse({ error: 'wix gc validation error' }, 400),
    });

    await expect(
      convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-r15', contactId: 'c-r15', idempotencyKey: 'retry-r15-8', nowMs: NOW_MS })
    ).rejects.toBeInstanceOf(WixGiftCardConversionError);

    expect(rollbackAttempts).toBe(2);
    expect(wix.bodiesFor<{ amount: number; revision: number }>('/adjust-points').map((b) => ({ amount: b.amount, revision: b.revision }))).toEqual([
      { amount: -2200, revision: 3 },
      { amount: 2200, revision: 9 },
      { amount: 2200, revision: 10 },
    ]);
  });

  it('Audit #10 regression: disables created Gift Card before rollback and SKIPS points refund if disable fails (preventing live card + refunded points leak)', async () => {
    stubManagedWixEnv();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-df', revision: 7, balance: 2500 }),
      loyaltyTransactions: [],
      adjustPoints: { account: { id: 'acc-df', revision: 8, points: { balance: 300 } } },
      giftCardsCreate: { giftCard: { id: 'gc-orphan-1' } },
      giftCardDisable: jsonResponse({ error: 'disable failed' }, 500),
    });

    await expect(
      convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-df', contactId: 'c-df', idempotencyKey: 'retry-gc-disable-fail', nowMs: NOW_MS })
    ).rejects.toMatchObject({ name: 'WixGiftCardConversionError', status: 502 });

    expect(wix.callsFor('/disable')).toHaveLength(1);
    expect(wix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([-2200]);
    expect(errSpy).toHaveBeenCalled();
  });
});

describe('listMemberLoyaltyGiftCards', () => {
  it('returns [] for blank email, maps GET /gift-cards/v1/gift-cards?email=..., retries 401, and throws on 500/504/503', async () => {
    expect(await listMemberLoyaltyGiftCards('   ')).toEqual([]);

    stubManagedWixEnv();
    let getCalls = 0;
    const wix = createWixMockRouter({
      giftCardsGet: () => {
        getCalls += 1;
        if (getCalls === 1) return jsonResponse({ error: 'expired' }, 401);
        return {
          giftCards: [
            {
              id: 'gc-1',
              code: 'WIX-ABCD-7788',
              initialValue: { amount: '200' },
              balance: { amount: 150 },
              createdDate: '2026-11-10T10:00:00Z',
              notificationInfo: {
                recipient: { email: 'friend@test.io', name: 'Noam' },
                sender: { email: 'pilot+vip@test.io', name: 'Captain Pilot' },
              },
            },
            {
              _id: 'gc-2',
              codeSuffix: '9900',
              initialValue: { amount: 100 },
              balance: { amount: '0' },
              _createdDate: '2026-10-01T10:00:00Z',
              disabledDate: '2026-10-15T10:00:00Z',
              notificationInfo: { recipient: { email: 'PILOT+VIP@test.io' } },
            },
            { code: 'SKIP-NO-ID' },
          ],
        };
      },
    });

    const cards = await listMemberLoyaltyGiftCards('pilot+vip@test.io', NOW_MS);
    expect(getCalls).toBe(2);
    expect(wix.callsFor('/gift-cards/v1/gift-cards?email=')[0]?.url).toBe(
      'https://www.wixapis.com/gift-cards/v1/gift-cards?email=pilot%2Bvip%40test.io'
    );
    expect(cards).toEqual([
      {
        id: 'gc-1',
        codeSuffix: '7788',
        initialValueIls: 200,
        balanceIls: 150,
        recipientEmail: 'friend@test.io',
        recipientName: 'Noam',
        senderEmail: 'pilot+vip@test.io',
        senderName: 'Captain Pilot',
        createdAt: '2026-11-10T10:00:00Z',
        disabled: false,
      },
      {
        id: 'gc-2',
        codeSuffix: '9900',
        initialValueIls: 100,
        balanceIls: 0,
        recipientEmail: 'PILOT+VIP@test.io',
        createdAt: '2026-10-01T10:00:00Z',
        disabled: true,
      },
    ]);

    createWixMockRouter({ giftCardsGet: jsonResponse({ error: 'down' }, 500) });
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ name: 'WixGiftCardConversionError', status: 500 });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError')));
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ name: 'WixGiftCardConversionError', status: 504 });

    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({ name: 'WixGiftCardConversionError', status: 503 });
  });

  it('filters unrelated emails and non-ILS cards, marks past expirationDate disabled, and sorts active-first then newest-first', async () => {
    stubManagedWixEnv();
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

    const cards = await listMemberLoyaltyGiftCards('pilot@test.io', NOW_MS);
    expect(cards.map((c) => ({ id: c.id, disabled: c.disabled, balanceIls: c.balanceIls }))).toEqual([
      { id: 'gc-active-new', disabled: false, balanceIls: 200 },
      { id: 'gc-active-old', disabled: false, balanceIls: 120 },
      { id: 'gc-expired', disabled: true, balanceIls: 200 },
      { id: 'gc-zero-new', disabled: false, balanceIls: 0 },
    ]);
  });
});

describe('Core Loyalty Backend ponytail fixes contract tests', () => {
  it('resolveLiveWixAccountRank reads totalEarnedIls and getWixLoyaltyAccountByContactId populates tierId + paginates transactions via cursorPaging', async () => {
    expect(resolveLiveWixAccountRank({ totalEarnedIls: 3600 })).toBe('captain');
    expect(resolveLiveWixAccountRank({ totalEarnedIls: 1600 })).toBe('first_officer');
    expect(resolveLiveWixAccountRank({ totalEarnedIls: 500 })).toBe('cadet');

    stubManagedWixEnv();
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-cur', contactId: 'c-cur', revision: 2, tier: { id: 'tier-cap-uuid' }, balance: 1000, earned: 3600 }),
      loyaltyTransactions: (c) => {
        const cursor = (c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor;
        if (!cursor) {
          return {
            loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({
              id: `tx-${i}`,
              transactionType: 'EARN',
              amount: 10,
              description: `Item ${i}`,
              createdDate: '2026-11-01T10:00:00Z',
            })),
            pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } },
          };
        }
        return {
          loyaltyTransactions: [{ id: 'tx-25', transactionType: 'EARN', amount: 50, description: 'Page 2 tx', createdDate: '2026-10-01T10:00:00Z' }],
          pagingMetadata: { hasNext: false },
        };
      },
    });

    const acc = await getWixLoyaltyAccountByContactId('c-cur', { strict: true, maxPages: 4 });
    expect(acc?.tierId).toBe('tier-cap-uuid');
    expect(resolveLiveWixAccountRank(acc)).toBe('captain');
    expect(acc?.transactions).toHaveLength(26);
    const txBodies = wix.bodiesFor<{ query: { cursorPaging?: Record<string, unknown>; paging?: unknown } }>('/loyalty-transactions/v1/loyalty-transactions/query');
    expect(txBodies.map((b) => b.query.cursorPaging)).toEqual([{ limit: 25 }, { limit: 25, cursor: 'cursor-page-2' }]);
    expect(txBodies[0]?.query.paging).toBeUndefined();
  });

  it('matches distinct rewards per rank without cache poisoning, supports minimumSubtotal/tierId matching, locks idemCacheKey on HTTP 200 parse error, detects PENDING duplicates, and paginates coupons', async () => {
    stubManagedWixEnv();
    let currentAccount = makeLoyaltyAccount({ id: 'acc-cadet', contactId: 'c-cadet', revision: 1, tier: { id: 'tier-cadet', name: 'Cadet' }, balance: 2000 });
    const MULTI_REWARDS = {
      rewards: [
        { id: 'rwd-flight-cadet', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: 450, fixedAmount: { amount: 50 }, pointsCost: 600 } },
        { id: 'rwd-flight-fc', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: '450', fixedAmount: { configsByTier: [{ tierId: 'tier-fc', amount: 200, costInPoints: 1800 }] } } },
        { id: 'rwd-plan-minsub', active: true, type: 'COUPON_REWARD', couponReward: { minimumSubtotal: { amount: '2500' }, fixedAmount: { amount: 800 }, pointsCost: 5200 } },
      ],
    };

    const wix = createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }),
      loyaltyTransactions: [],
      loyaltyCouponsQuery: [],
      loyaltyRewards: MULTI_REWARDS,
      loyaltyCouponsCreate: (c) => {
        const rewardId = (c.body as { rewardId: string }).rewardId;
        return { coupon: { id: `cpn-${rewardId}`, status: 'ACTIVE', couponReference: { code: `CREW-${wix.callsFor('/loyalty-coupons/v1/coupons', 'POST').length}` } } };
      },
    });

    // 1. Cadet matches rwd-flight-cadet; Fleet Captain matches rwd-flight-fc using the SAME cached rewards list (1 fetch!)
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c-cadet', scope: 'flight', amountIls: 50 });
    currentAccount = makeLoyaltyAccount({ id: 'acc-fc', contactId: 'c-fc', revision: 2, tier: { id: 'tier-fc', name: 'Fleet Captain' }, balance: 6000 });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200 });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'plan', amountIls: 800 });
    expect(wix.callsFor('/loyalty-rewards/v1/rewards')).toHaveLength(1);
    expect(wix.bodiesFor<{ rewardId: string }>(/\/loyalty-coupons\/v1\/coupons$/, 'POST').map((b) => b.rewardId)).toEqual([
      'rwd-flight-cadet',
      'rwd-flight-fc',
      'rwd-plan-minsub',
    ]);

    // 2. HTTP 200 with malformed body locks idemCacheKey so retry throws WixLoyaltyDuplicateConversionError instead of double-spending
    const lockWix = createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }),
      loyaltyTransactions: [],
      loyaltyCouponsQuery: [],
      loyaltyCouponsCreate: () => new Response('<<<bad-json-after-200>>>', { status: 200 }),
    });
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'lock-on-200-key' })
    ).rejects.toBeInstanceOf(WixLoyaltyConversionError);
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'lock-on-200-key' })
    ).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect(lockWix.callsFor(/\/loyalty-coupons\/v1\/coupons$/, 'POST')).toHaveLength(1);

    // 3. PENDING coupon blocks cross-isolate duplicate AND listMemberWixLoyaltyCoupons paginates + infers scope without namespace
    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [currentAccount] }),
      loyaltyTransactions: [],
      loyaltyCouponsQuery: (c) => {
        const cursor = (c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor;
        if (!cursor) {
          return {
            loyaltyCoupons: [
              { id: 'c-pend', status: 'PENDING', rewardId: 'rwd-flight-fc', createdDate: new Date(Date.now() - 5_000).toISOString(), couponReference: { code: 'CREW-FLT1', specification: { minimumSubtotal: 450, moneyOffAmount: 200 } } },
            ],
            pagingMetadata: { hasNext: true, cursors: { next: 'cpn-page-2' } },
          };
        }
        return {
          loyaltyCoupons: [{ id: 'c-plan-name', status: 'ACTIVE', rewardName: 'Track ₪400', createdDate: '2026-10-01T10:00:00Z', couponReference: { code: 'CREW-PLAN-99' } }],
          pagingMetadata: { hasNext: false },
        };
      },
    });
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'pending-dup-key' })
    ).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);

    const listed = await listMemberWixLoyaltyCoupons({ accountId: 'acc-fc' });
    expect(listed.map((c) => ({ id: c.id, scope: c.scope }))).toEqual([
      { id: 'c-pend', scope: 'flight' },
      { id: 'c-plan-name', scope: 'plan' },
    ]);
  });

  it('fetchMember24mRankHistory queries paymentStatuses=PAID, skips unpaid orders, and prefers pricing.prices[0].price.total', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      extendedBookings: [],
      pricingPlanOrders: [
        { status: 'ACTIVE', lastPaymentStatus: 'UNPAID', buyer: { contactId: 'c-plan-1' }, planName: 'Flight Foundations 5x60', pricing: { prices: [{ price: { total: '2750' } }] } },
        { status: 'ACTIVE', lastPaymentStatus: 'PAID', buyer: { contactId: 'c-plan-1' }, planName: 'Flight Foundations 5x60', planPrice: '100', pricing: { prices: [{ price: { total: '2950' } }] } },
      ],
    });

    const history = await fetchMember24mRankHistory('c-plan-1', new Date(NOW_MS), { strict: true, memberId: 'mem-plan-1' });
    expect(wix.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('paymentStatuses=PAID');
    expect(history).toEqual({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 2950, hasFivePackTrack: true, hasTenPackTrack: false });
  });

  it('settlePaidOrderLoyalty earns Prime Time paid amount, caps by orderTotalIls (Gift Card), and reverseOrderLoyalty posts per-hold restores without truncating tags', async () => {
    stubManagedWixEnv();
    const captainServiceId = wixServiceIdFor('pkg-captain-60')!;
    const earnedAmounts: number[] = [];

    const mockSettle = () =>
      createWixMockRouter({
        loyaltyAccount: makeLoyaltyAccount({ id: 'acc-stl', contactId: 'c-stl', revision: 1, balance: 0 }),
        loyaltyTransactions: [],
        extendedBookings: [],
        pricingPlanOrders: [],
        earnPoints: (c) => {
          const amount = (c.body as { amount: number }).amount;
          earnedAmounts.push(amount);
          return { account: { id: 'acc-stl', revision: 2, points: { balance: amount } } };
        },
      });

    // 1. Prime Time paid ₪790 on ₪690 base package earns 790 pts
    mockSettle();
    expect(
      await settlePaidOrderLoyalty(
        makeOrderEvent({ orderId: 'ord-prime-1', contactId: 'c-stl', orderTotalIls: 790, lineItems: [{ serviceId: captainServiceId, packageId: 'pkg-captain-60', quantity: 1, priceIls: 790 }] }),
        { now: new Date(NOW_MS) }
      )
    ).toMatchObject({ action: 'earned', earnedIls: 790 });

    // 2. Gift Card covered ₪200 of ₪690 flight (orderTotalIls = 490) -> earns 490 pts, not 690
    mockSettle();
    expect(
      await settlePaidOrderLoyalty(
        makeOrderEvent({ orderId: 'ord-gccap-1', contactId: 'c-stl', orderTotalIls: 490, lineItems: [{ serviceId: captainServiceId, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690 }] }),
        { now: new Date(NOW_MS) }
      )
    ).toMatchObject({ action: 'earned', earnedIls: 490 });
    expect(earnedAmounts).toEqual([790, 490]);

    // 3. reverseOrderLoyalty with 2 long-UUID holds posts one adjustment per hold with intact <=100-char [hold-release:<id>] tags
    const claimSecret = 'settlement-multi-hold-test-secret-over-32-bytes';
    const holdA = '11111111-aaaa-4bbb-8ccc-111111111111';
    const holdB = '22222222-aaaa-4bbb-8ccc-222222222222';
    const [tokA, tokB] = await Promise.all(
      [holdA, holdB].map((holdId) =>
        issuePromotionClaim({
          promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: captainServiceId,
          flightDate: '2026-11-20', discountIls: 100, holdId, identityKeys: ['e:pilot@test.io'],
          secret: claimSecret, now: new Date(NOW_MS),
        })
      )
    );
    let rev = 4;
    let bal = 200;
    const revWix = createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: [makeLoyaltyAccount({ id: 'acc-mrev', contactId: 'c-mrev', revision: rev, balance: bal })] }),
      loyaltyTransactions: [],
      adjustPoints: (c) => {
        const body = c.body as { amount: number };
        bal += body.amount;
        rev += 1;
        return { account: { id: 'acc-mrev', revision: rev, points: { balance: bal } } };
      },
    });
    const revRes = await reverseOrderLoyalty(
      makeOrderEvent({
        eventType: 'order_canceled',
        orderId: '33333333-aaaa-4bbb-8ccc-333333333333',
        contactId: 'c-mrev',
        lineItems: [
          { serviceId: captainServiceId, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokA },
          { serviceId: captainServiceId, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokB },
        ],
      }),
      { claimSecret }
    );
    expect(revRes).toEqual({ action: 'reversed', restoredIls: 2000, revokedIls: 0, newBalanceIls: 2200 });
    const reverseBodies = revWix.bodiesFor<{ amount: number; description: string; revision: number }>('/adjust-points');
    expect(reverseBodies).toHaveLength(2);
    expect(reverseBodies[0]?.description.length).toBeLessThanOrEqual(100);
    expect(reverseBodies[1]?.description.length).toBeLessThanOrEqual(100);
    expect(reverseBodies[0]?.description).toContain(`[hold-release:${holdA}]`);
    expect(reverseBodies[1]?.description).toContain(`[hold-release:${holdB}]`);
    expect(reverseBodies.map((b) => b.revision)).toEqual([4, 5]);
  });
});

describe('lib/wix/wix-referral-program', () => {
  it('validates 12-character alphanumeric native Wix referral codes', () => {
    expect(isWixNativeReferralCode('zu9EAVVQPYDi')).toBe(true);
    expect(isWixNativeReferralCode('  AbC123xYz789  ')).toBe(true);
    expect(isWixNativeReferralCode('short123456')).toBe(false);
    expect(isWixNativeReferralCode('toolong123456')).toBe(false);
    expect(isWixNativeReferralCode('CREW-REF-123')).toBe(false);
    expect(isWixNativeReferralCode('')).toBe(false);
  });

  it('getOrCreateWixReferringCustomer creates/returns customer with 401 retry and degrades cleanly to null', async () => {
    expect(await getOrCreateWixReferringCustomer('   ')).toBeNull();
    vi.stubEnv('WIX_CLIENT_ID', '');
    expect(await getOrCreateWixReferringCustomer('c-1')).toBeNull();

    stubManagedWixEnv();
    let calls = 0;
    createWixMockRouter({
      referrals: () => {
        calls += 1;
        return calls === 1
          ? jsonResponse({ error: 'expired' }, 401)
          : { referringCustomer: { id: 'rc-1', contactId: 'c-1', referralCode: 'zu9EAVVQPYDi' } };
      },
    });
    expect(await getOrCreateWixReferringCustomer('c-1')).toEqual({ id: 'rc-1', contactId: 'c-1', referralCode: 'zu9EAVVQPYDi' });
    expect(calls).toBe(2);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network')));
    expect(await getOrCreateWixReferringCustomer('c-1')).toBeNull();
  });

  it('lookupWixReferringCustomerByCode validates code before fetch and resolves customer or null', async () => {
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await lookupWixReferringCustomerByCode('CREW-REF-legacy')).toBeNull();
    expect(noopFetch).not.toHaveBeenCalled();

    stubManagedWixEnv();
    createWixMockRouter({
      referrals: (c) =>
        c.pathname.endsWith('/code/zu9EAVVQPYDi')
          ? { id: 'rc-2', contactId: 'c-ref-2', referralCode: 'zu9EAVVQPYDi' }
          : jsonResponse({ error: 'not found' }, 404),
    });
    expect(await lookupWixReferringCustomerByCode('zu9EAVVQPYDi')).toEqual({ id: 'rc-2', contactId: 'c-ref-2', referralCode: 'zu9EAVVQPYDi' });
    expect(await lookupWixReferringCustomerByCode('AbCdEf123456')).toBeNull();
  });

  it('registerWixReferredFriend validates inputs, sends Bearer header, and returns boolean', async () => {
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await registerWixReferredFriend('', 'zu9EAVVQPYDi')).toBe(false);
    expect(await registerWixReferredFriend('mem-1', 'bad-code')).toBe(false);
    expect(noopFetch).not.toHaveBeenCalled();

    const wix = createWixMockRouter({ referrals: { referredFriend: { id: 'rf-1' } } });
    expect(await registerWixReferredFriend('mem-access-99', 'zu9EAVVQPYDi')).toBe(true);
    const call = wix.calls[0];
    expect(call?.url).toBe('https://www.wixapis.com/referral_friends/v1/referred-friends');
    expect(call?.headers.authorization).toBe('Bearer mem-access-99');
    expect(call?.body).toEqual({ referralCode: 'zu9EAVVQPYDi' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'dup' }, 409)));
    expect(await registerWixReferredFriend('Bearer mem-access-99', 'zu9EAVVQPYDi')).toBe(false);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('timeout')));
    expect(await registerWixReferredFriend('mem-access-99', 'zu9EAVVQPYDi')).toBe(false);
  });
});

describe('normalizeWhatsAppPhone', () => {
  it('normalizes Israeli local, +972, +972 0XX, 00972, and international numbers to E.164 digits', () => {
    expect(normalizeWhatsAppPhone('050-123-4567')).toBe('972501234567');
    expect(normalizeWhatsAppPhone('+972 52 123 4567')).toBe('972521234567');
    expect(normalizeWhatsAppPhone('+972 052 123 4567')).toBe('972521234567');
    expect(normalizeWhatsAppPhone('00972541234567')).toBe('972541234567');
    expect(normalizeWhatsAppPhone('+1 (415) 555-0100')).toBe('14155550100');
  });

  it('returns empty string for blank, non-numeric, too-short, or too-long inputs', () => {
    for (const bad of ['', '   ', 'abc-def', '12345', '1234567890123456']) {
      expect(normalizeWhatsAppPhone(bad)).toBe('');
    }
  });
});

describe('upsertWixWingmanFriendContact', () => {
  beforeEach(resetWingmanContactLabelCacheForTests);

  it('creates a new Wix Contact V4 with name, Israeli mobile phone, and Wingman Referred label', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      contactsQuery: [],
      contactCreate: { contact: { id: 'ct-new-1' } },
      routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred', displayName: 'Wingman Referred' } } }],
    });

    expect(
      await upsertWixWingmanFriendContact({ friendEmail: '  Noa.Cohen@Example.com ', friendPhone: '052-123-4567', friendName: 'Noa Cohen' })
    ).toEqual({ contactId: 'ct-new-1', created: true, labeled: true });
    expect(wix.bodiesFor(/\/contacts\/v4\/contacts$/, 'POST')[0]).toEqual({
      info: {
        name: { first: 'Noa', last: 'Cohen' },
        emails: { items: [{ tag: 'MAIN', email: 'noa.cohen@example.com', primary: true }] },
        phones: { items: [{ tag: 'MOBILE', countryCode: 'IL', phone: '052-123-4567', primary: true }] },
        labelKeys: { items: ['custom.wingman-referred'] },
      },
      allowDuplicates: false,
    });
  });

  it('labels an existing contact instead of creating a duplicate, and falls back gracefully on label/write failures', async () => {
    stubManagedWixEnv();
    const wix = createWixMockRouter({
      contactsQuery: [{ id: 'ct-existing-9' }],
      routes: [
        { match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred' } } },
        { match: '/contacts/v4/contacts/ct-existing-9/labels', handle: { contact: { id: 'ct-existing-9' } } },
      ],
    });
    expect(
      await upsertWixWingmanFriendContact({ friendEmail: 'existing@example.com', friendPhone: '+14155550100' })
    ).toEqual({ contactId: 'ct-existing-9', created: false, labeled: true });
    expect(wix.callsFor('/contacts/v4/contacts/ct-existing-9/labels')).toHaveLength(1);

    // Graceful null when Contacts write permission is missing (403)
    resetWingmanContactLabelCacheForTests();
    createWixMockRouter({
      contactsQuery: [],
      fallback: () => jsonResponse({ error: 'forbidden' }, 403),
    });
    expect(await upsertWixWingmanFriendContact({ friendEmail: 'no-perm@example.com', friendPhone: '050-000-0000' })).toBeNull();
  });
});
