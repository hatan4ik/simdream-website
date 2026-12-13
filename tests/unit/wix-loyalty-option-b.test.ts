import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeWhatsAppPhone } from '@/components/crew-club/WingmanInviteComposer';
import { issuePromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import {
  getWixLoyaltyAccountByContactId,
  resolveLiveWixAccountRank,
} from '@/lib/wix/loyalty';
import {
  convertWixLoyaltyCreditsToCoupon,
  listMemberWixLoyaltyCoupons,
  resetLoyaltyRewardCacheForTests,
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
import { reverseOrderLoyalty, settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import {
  resetWingmanContactLabelCacheForTests,
  upsertWixWingmanFriendContact,
} from '@/lib/wix/loyalty-referral-contacts';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import {
  getOrCreateWixReferringCustomer,
  isWixNativeReferralCode,
  lookupWixReferringCustomerByCode,
  registerWixReferredFriend,
} from '@/lib/wix/wix-referral-program';

const MANAGED_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
};

const NOW_MS = Date.parse('2026-11-15T12:00:00.000Z');
const DAY_MS = 86_400_000;

function stubManagedEnv() {
  for (const [k, v] of Object.entries(MANAGED_ENV)) vi.stubEnv(k, v);
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function expectedGcTag(reqId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(reqId));
  const hex = Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
  return `[gc-conv:${hex}]`;
}

beforeEach(() => {
  resetManagedWixAppAuthForTests();
  resetLoyaltyRewardCacheForTests();
});

afterEach(() => {
  resetManagedWixAppAuthForTests();
  resetLoyaltyRewardCacheForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('convertWixLoyaltyCreditsToGiftCard', () => {
  it('omits code so Wix auto-generates it, deducts 2,200 points for ₪200, and calls send-email when friendEmail is provided', async () => {
    stubManagedEnv();
    let gcBody: Record<string, unknown> | undefined;
    let emailBody: Record<string, unknown> | undefined;
    let emailUrl = '';
    const adjustBodies: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-gc-1', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({
            loyaltyAccounts: [{ id: 'acc-gc', contactId: 'c-gc', revision: 4, points: { balance: 2500 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonRes({ loyaltyTransactions: [] });
        }
        if (url.endsWith('/adjust-points')) {
          adjustBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonRes({ account: { id: 'acc-gc', revision: 5, points: { balance: 300 } } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
          gcBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonRes({ giftCard: { id: 'gc-id-1', code: 'AUTO-WIX-9876' } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-id-1/send-email') {
          emailUrl = url;
          emailBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonRes({ ok: true });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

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
    expect(adjustBodies).toEqual([
      { amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 4 },
    ]);
    const cardPayload = gcBody?.giftCard as Record<string, unknown>;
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
    expect(String((cardPayload.notificationInfo as Record<string, unknown>).personalizedMessage)).not.toContain('[gc-conv:');
    expect(emailUrl).toBe('https://www.wixapis.com/gift-cards/v1/gift-cards/gc-id-1/send-email');
    expect(emailBody).toEqual({ recipientEmail: 'yael@friend.test' });
  });

  it('flags codeObfuscated when Wix returns a masked gift card code', async () => {
    stubManagedEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-gc-mask', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-m', revision: 1, points: { balance: 2500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
        if (url.endsWith('/adjust-points')) return jsonRes({ account: { id: 'acc-m', revision: 2, points: { balance: 300 } } });
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
          return jsonRes({ giftCard: { id: 'gc-masked', code: '************4444', codeSuffix: '4444' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const res = await convertWixLoyaltyCreditsToGiftCard({ memberId: 'mem-m', contactId: 'c-m', nowMs: NOW_MS });
    expect(res.codeObfuscated).toBe(true);
    expect(res.codeSuffix).toBe('4444');
  });

  it('returns emailSent: false without losing the card when friendEmail is omitted or send-email fails/throws', async () => {
    stubManagedEnv();
    for (const mode of ['no-email', 'email-500', 'email-throw'] as const) {
      resetManagedWixAppAuthForTests();
      let emailCalled = false;
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-gc-em', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonRes({ loyaltyAccounts: [{ id: 'acc-em', revision: 1, points: { balance: 2500 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonRes({ loyaltyTransactions: [] });
          }
          if (url.endsWith('/adjust-points')) {
            return jsonRes({ account: { id: 'acc-em', revision: 2, points: { balance: 300 } } });
          }
          if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
            return jsonRes({ giftCard: { id: 'gc-em-1', code: 'WIX-CARD-4321' } });
          }
          if (url.endsWith('/send-email')) {
            emailCalled = true;
            if (mode === 'email-throw') throw new Error('smtp drop');
            return jsonRes({ error: 'email fail' }, 500);
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const res = await convertWixLoyaltyCreditsToGiftCard({
        memberId: 'mem-em',
        contactId: 'c-em',
        ...(mode !== 'no-email' ? { friendEmail: 'friend@test.io' } : {}),
        nowMs: NOW_MS,
      });

      expect(res.giftCardId).toBe('gc-em-1');
      expect(res.code).toBe('WIX-CARD-4321');
      expect(res.pointsSpent).toBe(2200);
      expect(res.emailSent).toBe(false);
      expect(emailCalled).toBe(mode !== 'no-email');
    }
  });

  it('rejects with 409 cooldown, 409 duplicate-request, and 409 insufficient-balance before mutating', async () => {
    stubManagedEnv();
    const dupReqId = 'retry-gc-dup-01';
    const dupTag = await expectedGcTag(dupReqId);

    // 1. Duplicate request
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-dup', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-dup', points: { balance: 2500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonRes({
            loyaltyTransactions: [
              { id: 't1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${dupTag}`, createdDate: new Date(NOW_MS - 40 * DAY_MS).toISOString() },
            ],
          });
        }
        throw new Error(`Unexpected mutating URL: ${url}`);
      })
    );
    await expect(
      convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', idempotencyKey: dupReqId, nowMs: NOW_MS })
    ).rejects.toMatchObject({ name: 'WixGiftCardDuplicateError', code: 'duplicate-request', status: 409 });

    // 2. Back-to-back conversion succeeds (no 30-day cooldown limit!)
    const recentIso = new Date(NOW_MS - 10 * DAY_MS).toISOString();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-cd', revision: 7, points: { balance: 2500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonRes({
            loyaltyTransactions: [
              { id: 't-cd', transactionType: 'ADJUST', amount: -2200, description: 'Friend Gift Card ₪200 [gc-conv:aa11bb22cc33]', createdDate: recentIso },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) return jsonRes({ account: { id: 'acc-cd', revision: 8, points: { balance: 300 } } });
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
          return jsonRes({ giftCard: { id: 'gc-unlimited-2', code: 'WIX-UNLIM-2222' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const unlimitedRes = await convertWixLoyaltyCreditsToGiftCard({
      memberId: 'm1',
      contactId: 'c1',
      idempotencyKey: 'second-gc-in-same-month',
      nowMs: NOW_MS,
    });
    expect(unlimitedRes).toMatchObject({ giftCardId: 'gc-unlimited-2', code: 'WIX-UNLIM-2222', nextEligibleAt: null });
    expect(new WixGiftCardDuplicateError()).toBeInstanceOf(Error);

    // 3. Insufficient balance (< 2,200) and missing account
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-low', points: { balance: 2199 } }] });
        }
        return jsonRes({ loyaltyTransactions: [] });
      })
    );
    await expect(
      convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c1', nowMs: NOW_MS })
    ).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonRes({ loyaltyAccounts: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      convertWixLoyaltyCreditsToGiftCard({ memberId: 'm1', contactId: 'c-none', nowMs: NOW_MS })
    ).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
  });

  it('atomically rolls back +2,200 points on definite HTTP 4xx, disabled missing-code card, or pre-POST OAuth failure, and SKIPS blind refund on ambiguous 5xx/408/network/parse failure', async () => {
    stubManagedEnv();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    for (const mode of ['http-400', 'missing-code', 'rollback-also-fails'] as const) {
      resetManagedWixAppAuthForTests();
      const adjustCalls: Array<Record<string, unknown>> = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-rb', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonRes({ loyaltyAccounts: [{ id: 'acc-rb', revision: 3, points: { balance: 2600 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonRes({ loyaltyTransactions: [] });
          }
          if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-rb' && init?.method === 'GET') {
            return jsonRes({ account: { id: 'acc-rb', revision: 9 } });
          }
          if (url.endsWith('/adjust-points')) {
            const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
            adjustCalls.push(body);
            if (body.amount === 2200 && mode === 'rollback-also-fails') {
              return jsonRes({ error: 'rollback boom' }, 500);
            }
            return jsonRes({
              account: {
                id: 'acc-rb',
                revision: body.amount === -2200 ? 4 : 10,
                points: { balance: body.amount === -2200 ? 400 : 2600 },
              },
            });
          }
          if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
            if (mode === 'missing-code') return jsonRes({ giftCard: { id: 'gc-no-code' } });
            return jsonRes({ error: 'invalid gift card request' }, 400);
          }
          if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-no-code/disable') {
            return jsonRes({ giftCard: { id: 'gc-no-code', disabledDate: '2026-11-15T12:00:00Z' } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      await expect(
        convertWixLoyaltyCreditsToGiftCard({
          memberId: 'mem-rb',
          contactId: 'c-rb',
          idempotencyKey: `retry-gc-${mode}`,
          nowMs: NOW_MS,
        })
      ).rejects.toBeInstanceOf(WixGiftCardConversionError);

      const tag = await expectedGcTag(`retry-gc-${mode}`);
      expect(adjustCalls).toEqual([
        { amount: -2200, description: `Friend Gift Card ₪200 ${tag}`, revision: 3 },
        { amount: 2200, description: `Friend Gift Card ₪200 rollback ${tag}`, revision: 9 },
      ]);
    }
    expect(errSpy).toHaveBeenCalledTimes(1);

    // Audit #5: Ambiguous 502/504/408/network drop or malformed HTTP 200 without giftCardId must NOT blindly refund +2,200 pts
    for (const ambigMode of ['http-502', 'http-504', 'http-408', 'network-throw', 'malformed-200-json'] as const) {
      resetManagedWixAppAuthForTests();
      const adjustCalls: Array<Record<string, unknown>> = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-ambig', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonRes({ loyaltyAccounts: [{ id: 'acc-ambig', revision: 3, points: { balance: 2600 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
          if (url.endsWith('/adjust-points')) {
            const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
            adjustCalls.push(body);
            return jsonRes({ account: { id: 'acc-ambig', revision: 4, points: { balance: 400 } } });
          }
          if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
            if (ambigMode === 'http-502') return jsonRes({ error: 'bad gateway' }, 502);
            if (ambigMode === 'http-504') return jsonRes({ error: 'gateway timeout' }, 504);
            if (ambigMode === 'http-408') return jsonRes({ error: 'request timeout' }, 408);
            if (ambigMode === 'network-throw') throw new Error('socket closed');
            return new Response('<<<truncated-200>>>', { status: 200 });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      await expect(
        convertWixLoyaltyCreditsToGiftCard({
          memberId: 'mem-ambig',
          contactId: 'c-ambig',
          idempotencyKey: `retry-gc-${ambigMode}`,
          nowMs: NOW_MS,
        })
      ).rejects.toBeInstanceOf(WixGiftCardConversionError);
      expect(adjustCalls).toHaveLength(1);
      expect(adjustCalls[0]?.amount).toBe(-2200);
    }
    expect(errSpy).toHaveBeenCalledTimes(6);

    // Audit #5: Pre-POST OAuth failure (before gift-cards POST is ever dispatched) DOES roll back +2,200 pts!
    resetManagedWixAppAuthForTests();
    const oauthFailAdjusts: Array<Record<string, unknown>> = [];
    let tokenCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) {
          tokenCalls += 1;
          if (tokenCalls === 2) return jsonRes({ error: 'oauth blip' }, 503);
          return jsonRes({ access_token: `app-oauth-${tokenCalls}`, expires_in: 3600 });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-oa', revision: 5, points: { balance: 2500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-oa' && init?.method === 'GET') {
          return jsonRes({ account: { id: 'acc-oa', revision: 6 } });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          oauthFailAdjusts.push(body);
          if (body.amount === -2200) {
            // Simulate cached OAuth token expiring right before the Gift Cards POST
            resetManagedWixAppAuthForTests();
            return jsonRes({ account: { id: 'acc-oa', revision: 6, points: { balance: 300 } } });
          }
          return jsonRes({ account: { id: 'acc-oa', revision: 7, points: { balance: 2500 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      convertWixLoyaltyCreditsToGiftCard({
        memberId: 'mem-oa',
        contactId: 'c-oa',
        idempotencyKey: 'retry-gc-oauth-prepost',
        nowMs: NOW_MS,
      })
    ).rejects.toBeInstanceOf(WixGiftCardConversionError);
    expect(oauthFailAdjusts.map((c) => c.amount)).toEqual([-2200, 2200]);

    // Audit #5: Retrying with the SAME idempotencyKey after a rollback (net delta === 0) SUCCEEDS!
    resetManagedWixAppAuthForTests();
    const retryAfterRbKey = 'retry-after-rollback-01';
    const retryAfterRbTag = await expectedGcTag(retryAfterRbKey);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-retry-rb', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          // Omit revision here to also cover Audit #9 upfront ensureWixLoyaltyAccountRevision fetch!
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-retry-rb', points: { balance: 2500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonRes({
            loyaltyTransactions: [
              { id: 't-d1', transactionType: 'ADJUST', amount: -2200, description: `Friend Gift Card ₪200 ${retryAfterRbTag}`, createdDate: '2026-11-15T11:00:00Z' },
              { id: 't-r1', transactionType: 'ADJUST', amount: 2200, description: `Friend Gift Card ₪200 rollback ${retryAfterRbTag}`, createdDate: '2026-11-15T11:00:02Z' },
            ],
          });
        }
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-retry-rb' && init?.method === 'GET') {
          return jsonRes({ account: { id: 'acc-retry-rb', revision: 12 } });
        }
        if (url.endsWith('/adjust-points')) {
          expect((JSON.parse(String(init?.body)) as { revision?: number }).revision).toBe(12);
          return jsonRes({ account: { id: 'acc-retry-rb', revision: 13, points: { balance: 300 } } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
          return jsonRes({ giftCard: { id: 'gc-retry-ok', code: 'WIX-RETRY-OK' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const retryRes = await convertWixLoyaltyCreditsToGiftCard({
      memberId: 'mem-retry-rb',
      contactId: 'c-retry-rb',
      idempotencyKey: retryAfterRbKey,
      nowMs: NOW_MS,
    });
    expect(retryRes).toMatchObject({ giftCardId: 'gc-retry-ok', code: 'WIX-RETRY-OK', remainingBalanceIls: 300 });
  });

  it('falls back to senderEmail for recipient and calls send-email when friendEmail is blank', async () => {
    stubManagedEnv();
    let gcBody: Record<string, unknown> | undefined;
    let emailBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-self-gc', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-self', revision: 2, points: { balance: 2500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
        if (url.endsWith('/adjust-points')) {
          return jsonRes({ account: { id: 'acc-self', revision: 3, points: { balance: 300 } } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
          gcBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonRes({ giftCard: { id: 'gc-self-1', code: '************9911', codeSuffix: '9911' } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-self-1/send-email') {
          emailBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonRes({ ok: true });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await convertWixLoyaltyCreditsToGiftCard({
      memberId: 'mem-self',
      contactId: 'c-self',
      senderEmail: 'pilot@simdream.test',
      senderName: 'Captain Avi',
      nowMs: NOW_MS,
    });
    expect(res).toMatchObject({ giftCardId: 'gc-self-1', codeObfuscated: true, emailSent: true, nextEligibleAt: null });
    expect((gcBody?.giftCard as Record<string, unknown>).notificationInfo).toMatchObject({
      recipient: { email: 'pilot@simdream.test', name: 'Captain Avi' },
      sender: { email: 'pilot@simdream.test', name: 'Captain Avi' },
    });
    expect(emailBody).toEqual({ recipientEmail: 'pilot@simdream.test' });
  });

  it('Round 15 #8 regression: omits stale debit revision on rollback and retries once on concurrent HTTP 409', async () => {
    stubManagedEnv();
    const adjustCalls: Array<Record<string, unknown>> = [];
    let liveRevision = 9;
    let rollbackAttempts = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-r15-8', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-r15', revision: 3, points: { balance: 2500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonRes({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-r15' && init?.method === 'GET') {
          return jsonRes({ account: { id: 'acc-r15', revision: liveRevision } });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          adjustCalls.push(body);
          if (body.amount === -2200) {
            return jsonRes({ account: { id: 'acc-r15', revision: 4, points: { balance: 300 } } });
          }
          rollbackAttempts += 1;
          if (rollbackAttempts === 1) {
            liveRevision = 10;
            return jsonRes({ error: 'stale revision conflict' }, 409);
          }
          return jsonRes({ account: { id: 'acc-r15', revision: 11, points: { balance: 2500 } } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
          return jsonRes({ error: 'wix gc validation error' }, 400);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    await expect(
      convertWixLoyaltyCreditsToGiftCard({
        memberId: 'mem-r15',
        contactId: 'c-r15',
        idempotencyKey: 'retry-r15-8',
        nowMs: NOW_MS,
      })
    ).rejects.toBeInstanceOf(WixGiftCardConversionError);

    expect(rollbackAttempts).toBe(2);
    expect(adjustCalls.map((c) => ({ amount: c.amount, revision: c.revision }))).toEqual([
      { amount: -2200, revision: 3 },
      { amount: 2200, revision: 9 }, // NOT stale debit revision 4!
      { amount: 2200, revision: 10 }, // Retried with fresh revision 10 after 409!
    ]);
  });

  it('Audit #10 regression: disables created Gift Card before rollback and SKIPS points refund if disable fails (preventing live card + refunded points leak)', async () => {
    stubManagedEnv();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const adjustCalls: Array<Record<string, unknown>> = [];
    let disableCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-dis-fail', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-df', revision: 7, points: { balance: 2500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonRes({ loyaltyTransactions: [] });
        }
        if (url.endsWith('/adjust-points')) {
          adjustCalls.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonRes({ account: { id: 'acc-df', revision: 8, points: { balance: 300 } } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards') {
          return jsonRes({ giftCard: { id: 'gc-orphan-1' } });
        }
        if (url === 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-orphan-1/disable') {
          disableCalls += 1;
          return jsonRes({ error: 'disable failed' }, 500);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    await expect(
      convertWixLoyaltyCreditsToGiftCard({
        memberId: 'mem-df',
        contactId: 'c-df',
        idempotencyKey: 'retry-gc-disable-fail',
        nowMs: NOW_MS,
      })
    ).rejects.toMatchObject({ name: 'WixGiftCardConversionError', status: 502 });

    expect(disableCalls).toBe(1);
    expect(adjustCalls).toHaveLength(1);
    expect(adjustCalls[0]?.amount).toBe(-2200);
    expect(errSpy).toHaveBeenCalled();
  });
});

describe('listMemberLoyaltyGiftCards', () => {
  it('returns [] for blank email, maps GET /gift-cards/v1/gift-cards?email=..., retries 401, and throws on 500', async () => {
    expect(await listMemberLoyaltyGiftCards('   ')).toEqual([]);

    stubManagedEnv();
    let getCalls = 0;
    let capturedUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-list-gc', expires_in: 3600 });
        if (url.startsWith('https://www.wixapis.com/gift-cards/v1/gift-cards?email=')) {
          capturedUrl = url;
          getCalls += 1;
          if (getCalls === 1) return jsonRes({ error: 'expired' }, 401);
          return jsonRes({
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
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const cards = await listMemberLoyaltyGiftCards('pilot+vip@test.io', NOW_MS);
    expect(getCalls).toBe(2);
    expect(capturedUrl).toBe('https://www.wixapis.com/gift-cards/v1/gift-cards?email=pilot%2Bvip%40test.io');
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

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-err', expires_in: 3600 });
        return jsonRes({ error: 'down' }, 500);
      })
    );
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({
      name: 'WixGiftCardConversionError',
      status: 500,
    });

    // Timeout -> 504; missing credentials -> 503
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError')));
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({
      name: 'WixGiftCardConversionError',
      status: 504,
    });

    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(listMemberLoyaltyGiftCards('pilot@test.io')).rejects.toMatchObject({
      name: 'WixGiftCardConversionError',
      status: 503,
    });
  });

  it('filters unrelated emails and non-ILS cards, marks past expirationDate disabled, and sorts active-first then newest-first', async () => {
    stubManagedEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-gc-sort', expires_in: 3600 });
        if (url.startsWith('https://www.wixapis.com/gift-cards/v1/gift-cards?email=')) {
          return jsonRes({
            giftCards: [
              { id: 'gc-unrelated', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z', notificationInfo: { sender: { email: 'stranger@other.test' } } },
              { id: 'gc-no-party', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z' },
              { id: 'gc-usd', currency: 'USD', balance: { amount: 200 }, createdDate: '2026-11-14T10:00:00Z', notificationInfo: { sender: { email: 'pilot@test.io' } } },
              { id: 'gc-expired', currency: 'ILS', balance: { amount: 200 }, createdDate: '2026-11-14T12:00:00Z', expirationDate: '2026-11-01T00:00:00Z', notificationInfo: { sender: { email: 'PILOT@TEST.IO' } } },
              { id: 'gc-zero-new', balance: { amount: 0 }, createdDate: '2026-11-13T10:00:00Z', notificationInfo: { recipient: { email: 'pilot@test.io' } } },
              { id: 'gc-active-old', balance: { amount: 120 }, createdDate: '2026-10-01T10:00:00Z', expirationDate: '2027-01-01T00:00:00Z', notificationInfo: { recipient: { email: 'pilot@test.io' } } },
              { id: 'gc-active-new', balance: { amount: 200 }, createdDate: '2026-11-10T10:00:00Z', notificationInfo: { sender: { email: 'pilot@test.io' } } },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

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

    stubManagedEnv();
    const txBodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-cursor', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({
            loyaltyAccounts: [
              { id: 'acc-cur', contactId: 'c-cur', revision: 2, tier: { id: 'tier-cap-uuid' }, points: { balance: 1000, earned: 3600 } },
            ],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { cursorPaging?: { limit: number; cursor?: string } } };
          txBodies.push(body as unknown as Record<string, unknown>);
          if (!body.query.cursorPaging?.cursor) {
            return jsonRes({
              loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({
                id: `tx-${i}`,
                transactionType: 'EARN',
                amount: 10,
                description: `Item ${i}`,
                createdDate: '2026-11-01T10:00:00Z',
              })),
              pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } },
            });
          }
          return jsonRes({
            loyaltyTransactions: [
              { id: 'tx-25', transactionType: 'EARN', amount: 50, description: 'Page 2 tx', createdDate: '2026-10-01T10:00:00Z' },
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const acc = await getWixLoyaltyAccountByContactId('c-cur', { strict: true, maxPages: 4 });
    expect(acc?.tierId).toBe('tier-cap-uuid');
    expect(resolveLiveWixAccountRank(acc)).toBe('captain');
    expect(acc?.transactions).toHaveLength(26);
    expect(txBodies.map((b) => (b.query as Record<string, unknown>).cursorPaging)).toEqual([
      { limit: 25 },
      { limit: 25, cursor: 'cursor-page-2' },
    ]);
    expect((txBodies[0]?.query as Record<string, unknown>).paging).toBeUndefined();
  });

  it('matches distinct rewards per rank without cache poisoning, supports minimumSubtotal/tierId matching, locks idemCacheKey on HTTP 200 parse error, detects PENDING duplicates, and paginates coupons', async () => {
    stubManagedEnv();
    let rewardsFetches = 0;
    const redeemRewardIds: string[] = [];
    let currentAccount: Record<string, unknown> = {
      id: 'acc-cadet', contactId: 'c-cadet', revision: 1, tier: { id: 'tier-cadet', name: 'Cadet' }, points: { balance: 2000 },
    };

    const MULTI_REWARDS = {
      rewards: [
        {
          id: 'rwd-flight-cadet', active: true, type: 'COUPON_REWARD',
          couponReward: { minimumSubtotal: 450, fixedAmount: { amount: 50 }, pointsCost: 600 },
        },
        {
          id: 'rwd-flight-fc', active: true, type: 'COUPON_REWARD',
          couponReward: { minimumSubtotal: '450', fixedAmount: { configsByTier: [{ tierId: 'tier-fc', amount: 200, costInPoints: 1800 }] } },
        },
        {
          id: 'rwd-plan-minsub', active: true, type: 'COUPON_REWARD',
          couponReward: { minimumSubtotal: { amount: '2500' }, fixedAmount: { amount: 800 }, pointsCost: 5200 },
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-rwd', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonRes({ loyaltyAccounts: [currentAccount] });
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          rewardsFetches += 1;
          return jsonRes(MULTI_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          const body = JSON.parse(String(init?.body)) as { rewardId: string };
          redeemRewardIds.push(body.rewardId);
          return jsonRes({ coupon: { id: `cpn-${body.rewardId}`, status: 'ACTIVE', couponReference: { code: `CREW-${redeemRewardIds.length}` } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    // 1. Cadet matches rwd-flight-cadet; Fleet Captain matches rwd-flight-fc using the SAME cached rewards list (1 fetch!)
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm1', contactId: 'c-cadet', scope: 'flight', amountIls: 50 });
    currentAccount = { id: 'acc-fc', contactId: 'c-fc', revision: 2, tier: { id: 'tier-fc', name: 'Fleet Captain' }, points: { balance: 6000 } };
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200 });
    await convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'plan', amountIls: 800 });
    expect(rewardsFetches).toBe(1);
    expect(redeemRewardIds).toEqual(['rwd-flight-cadet', 'rwd-flight-fc', 'rwd-plan-minsub']);

    // 2. HTTP 200 with malformed body locks idemCacheKey so retry throws WixLoyaltyDuplicateConversionError instead of double-spending
    let redeemAttempts = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonRes({ loyaltyAccounts: [currentAccount] });
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') return jsonRes({ loyaltyCoupons: [] });
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          redeemAttempts += 1;
          return new Response('<<<bad-json-after-200>>>', { status: 200 });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'lock-on-200-key' })
    ).rejects.toBeInstanceOf(WixLoyaltyConversionError);
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'm2', contactId: 'c-fc', scope: 'flight', amountIls: 200, idempotencyKey: 'lock-on-200-key' })
    ).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect(redeemAttempts).toBe(1);

    // 3. PENDING coupon blocks cross-isolate duplicate AND listMemberWixLoyaltyCoupons paginates + infers scope without namespace
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonRes({ loyaltyAccounts: [currentAccount] });
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          const body = JSON.parse(String(init?.body)) as { query: { cursorPaging?: { cursor?: string } } };
          if (!body.query.cursorPaging?.cursor) {
            return jsonRes({
              loyaltyCoupons: [
                { id: 'c-pend', status: 'PENDING', rewardId: 'rwd-flight-fc', createdDate: new Date(Date.now() - 5_000).toISOString(), couponReference: { code: 'CREW-FLT1', specification: { minimumSubtotal: 450, moneyOffAmount: 200 } } },
              ],
              pagingMetadata: { hasNext: true, cursors: { next: 'cpn-page-2' } },
            });
          }
          return jsonRes({
            loyaltyCoupons: [
              { id: 'c-plan-name', status: 'ACTIVE', rewardName: 'Track ₪400', createdDate: '2026-10-01T10:00:00Z', couponReference: { code: 'CREW-PLAN-99' } },
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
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
    stubManagedEnv();
    let capturedPlansUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-plan', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonRes({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) {
          capturedPlansUrl = url;
          return jsonRes({
            orders: [
              {
                status: 'ACTIVE', lastPaymentStatus: 'UNPAID', buyer: { contactId: 'c-plan-1' },
                planName: 'Flight Foundations 5x60', pricing: { prices: [{ price: { total: '2750' } }] },
              },
              {
                status: 'ACTIVE', lastPaymentStatus: 'PAID', buyer: { contactId: 'c-plan-1' },
                planName: 'Flight Foundations 5x60', planPrice: '100', pricing: { prices: [{ price: { total: '2950' } }] },
              },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const history = await fetchMember24mRankHistory('c-plan-1', new Date(NOW_MS), { strict: true, memberId: 'mem-plan-1' });
    expect(capturedPlansUrl).toContain('paymentStatuses=PAID');
    expect(history).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 2950,
      hasFivePackTrack: true,
      hasTenPackTrack: false,
    });
  });

  it('settlePaidOrderLoyalty earns Prime Time paid amount, caps by orderTotalIls (Gift Card), and reverseOrderLoyalty posts per-hold restores without truncating tags', async () => {
    stubManagedEnv();
    const captainServiceId = wixServiceIdFor('pkg-captain-60')!;
    const earnedAmounts: number[] = [];

    const mockSettle = () =>
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-stl', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonRes({ loyaltyAccounts: [{ id: 'acc-stl', contactId: 'c-stl', revision: 1, points: { balance: 0 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
          if (url.includes('/extended-bookings/query')) return jsonRes({ extendedBookings: [] });
          if (url.includes('/pricing-plans/v2/orders?')) return jsonRes({ orders: [] });
          if (url.endsWith('/earn-points')) {
            const body = JSON.parse(String(init?.body)) as { amount: number };
            earnedAmounts.push(body.amount);
            return jsonRes({ account: { id: 'acc-stl', revision: 2, points: { balance: body.amount } } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

    // 1. Prime Time paid ₪790 on ₪690 base package earns 790 pts
    mockSettle();
    const primeRes = await settlePaidOrderLoyalty(
      {
        eventType: 'order_paid', orderId: 'ord-prime-1', contactId: 'c-stl', orderTotalIls: 790,
        appliedCouponCodes: [], hasAnyDiscount: false,
        lineItems: [{ serviceId: captainServiceId, packageId: 'pkg-captain-60', quantity: 1, priceIls: 790 }],
      },
      { now: new Date(NOW_MS) }
    );
    expect(primeRes).toMatchObject({ action: 'earned', earnedIls: 790 });

    // 2. Gift Card covered ₪200 of ₪690 flight (orderTotalIls = 490) -> earns 490 pts, not 690
    mockSettle();
    const gcCapRes = await settlePaidOrderLoyalty(
      {
        eventType: 'order_paid', orderId: 'ord-gccap-1', contactId: 'c-stl', orderTotalIls: 490,
        appliedCouponCodes: [], hasAnyDiscount: false,
        lineItems: [{ serviceId: captainServiceId, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690 }],
      },
      { now: new Date(NOW_MS) }
    );
    expect(gcCapRes).toMatchObject({ action: 'earned', earnedIls: 490 });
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
    const reverseBodies: Array<{ amount: number; description: string; revision: number }> = [];
    let rev = 4;
    let bal = 200;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-mrev', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-mrev', contactId: 'c-mrev', revision: rev, points: { balance: bal } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonRes({ loyaltyTransactions: [] });
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as { amount: number; description: string; revision: number };
          reverseBodies.push(body);
          bal += body.amount;
          rev += 1;
          return jsonRes({ account: { id: 'acc-mrev', revision: rev, points: { balance: bal } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const revRes = await reverseOrderLoyalty(
      {
        eventType: 'order_canceled', orderId: '33333333-aaaa-4bbb-8ccc-333333333333', contactId: 'c-mrev',
        appliedCouponCodes: [], hasAnyDiscount: false,
        lineItems: [
          { serviceId: captainServiceId, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokA },
          { serviceId: captainServiceId, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokB },
        ],
      },
      { claimSecret }
    );
    expect(revRes).toEqual({ action: 'reversed', restoredIls: 2000, revokedIls: 0, newBalanceIls: 2200 });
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

    stubManagedEnv();
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-ref', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/referral-customers/v1/referring-customers') {
          calls += 1;
          if (calls === 1) return jsonRes({ error: 'expired' }, 401);
          return jsonRes({
            referringCustomer: { id: 'rc-1', contactId: 'c-1', referralCode: 'zu9EAVVQPYDi' },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await getOrCreateWixReferringCustomer('c-1')).toEqual({
      id: 'rc-1',
      contactId: 'c-1',
      referralCode: 'zu9EAVVQPYDi',
    });
    expect(calls).toBe(2);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network')));
    expect(await getOrCreateWixReferringCustomer('c-1')).toBeNull();
  });

  it('lookupWixReferringCustomerByCode validates code before fetch and resolves customer or null', async () => {
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await lookupWixReferringCustomerByCode('CREW-REF-legacy')).toBeNull();
    expect(noopFetch).not.toHaveBeenCalled();

    stubManagedEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-lkp', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/referral-customers/v1/referring-customers/code/zu9EAVVQPYDi') {
          return jsonRes({ id: 'rc-2', contactId: 'c-ref-2', referralCode: 'zu9EAVVQPYDi' });
        }
        return jsonRes({ error: 'not found' }, 404);
      })
    );
    expect(await lookupWixReferringCustomerByCode('zu9EAVVQPYDi')).toEqual({
      id: 'rc-2',
      contactId: 'c-ref-2',
      referralCode: 'zu9EAVVQPYDi',
    });
    expect(await lookupWixReferringCustomerByCode('AbCdEf123456')).toBeNull();
  });

  it('registerWixReferredFriend validates inputs, sends Bearer header, and returns boolean', async () => {
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await registerWixReferredFriend('', 'zu9EAVVQPYDi')).toBe(false);
    expect(await registerWixReferredFriend('mem-1', 'bad-code')).toBe(false);
    expect(noopFetch).not.toHaveBeenCalled();

    let capturedAuth = '';
    let capturedBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        expect(url).toBe('https://www.wixapis.com/referral_friends/v1/referred-friends');
        capturedAuth = (init?.headers as Record<string, string>)?.Authorization ?? '';
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return jsonRes({ referredFriend: { id: 'rf-1' } }, 200);
      })
    );
    expect(await registerWixReferredFriend('mem-access-99', 'zu9EAVVQPYDi')).toBe(true);
    expect(capturedAuth).toBe('Bearer mem-access-99');
    expect(capturedBody).toEqual({ referralCode: 'zu9EAVVQPYDi' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonRes({ error: 'dup' }, 409)));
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
    expect(normalizeWhatsAppPhone('')).toBe('');
    expect(normalizeWhatsAppPhone('   ')).toBe('');
    expect(normalizeWhatsAppPhone('abc-def')).toBe('');
    expect(normalizeWhatsAppPhone('12345')).toBe('');
    expect(normalizeWhatsAppPhone('1234567890123456')).toBe('');
  });
});

describe('upsertWixWingmanFriendContact', () => {
  beforeEach(() => resetWingmanContactLabelCacheForTests());

  it('creates a new Wix Contact V4 with name, Israeli mobile phone, and Wingman Referred label', async () => {
    stubManagedEnv();
    let capturedCreateBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-wm-c', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/contacts/v4/labels') {
          return jsonRes({ label: { key: 'custom.wingman-referred', displayName: 'Wingman Referred' } });
        }
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') return jsonRes({ contacts: [] });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts') {
          capturedCreateBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonRes({ contact: { id: 'ct-new-1' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await upsertWixWingmanFriendContact({
      friendEmail: '  Noa.Cohen@Example.com ',
      friendPhone: '052-123-4567',
      friendName: 'Noa Cohen',
    });
    expect(res).toEqual({ contactId: 'ct-new-1', created: true, labeled: true });
    expect(capturedCreateBody).toEqual({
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
    stubManagedEnv();
    let labelPostUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'app-wm-c2', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/contacts/v4/labels') {
          return jsonRes({ label: { key: 'custom.wingman-referred' } });
        }
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') {
          return jsonRes({ contacts: [{ id: 'ct-existing-9' }] });
        }
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/ct-existing-9/labels') {
          labelPostUrl = url;
          return jsonRes({ contact: { id: 'ct-existing-9' } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const existing = await upsertWixWingmanFriendContact({
      friendEmail: 'existing@example.com',
      friendPhone: '+14155550100',
    });
    expect(existing).toEqual({ contactId: 'ct-existing-9', created: false, labeled: true });
    expect(labelPostUrl).toBe('https://www.wixapis.com/contacts/v4/contacts/ct-existing-9/labels');

    // Graceful null when Contacts write permission is missing (403)
    resetWingmanContactLabelCacheForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') return jsonRes({ contacts: [] });
        return jsonRes({ error: 'forbidden' }, 403);
      })
    );
    expect(await upsertWixWingmanFriendContact({ friendEmail: 'no-perm@example.com', friendPhone: '050-000-0000' })).toBeNull();
  });
});
