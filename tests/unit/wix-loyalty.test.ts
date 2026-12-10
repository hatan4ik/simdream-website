import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Language } from '@/lib/i18n/translations';
import {
  clearWixLoyaltyClaimCache,
  LOYALTY_CLAIM_REUSE_MS,
  requestWixLoyaltyPricingClaim,
} from '@/lib/booking/client/wix-loyalty-claim';
import { WixBirthdayClaimContactError } from '@/lib/booking/client/wix-birthday-claim';
import { isCrewClubOffPeakDeparture } from '@/lib/loyalty/loyalty-rules';
import { loadCrewClubMemberCopy } from '@/lib/loyalty/load-member-copy';
import { CREW_CLUB_MEMBER_COPY_EN } from '@/lib/loyalty/member-copy/en';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import {
  BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
  evaluateBirthdayCouponViolations,
} from '@/lib/wix/birthday-coupon-validation';
import {
  issuePromotionClaim,
  verifyPromotionClaim,
  type IssuePromotionClaimInput,
} from '@/lib/wix/birthday-pricing-claim';
import {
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
import {
  getWixLoyaltyProgramId,
  isWixLoyaltyFlagEnabled,
  WIX_LOYALTY_ENABLED_ENV,
  WIX_LOYALTY_PROGRAM_ID_ENV,
} from '@/lib/wix/loyalty-config';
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
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/booking-grid-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/booking-grid-policy')>()),
  offeredWixDepartureFor: policy.offeredWixDepartureFor,
}));

const MANAGED_APP_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
};

const SECRET = 'crew-club-loyalty-secret-that-is-longer-than-thirty-two-bytes';
const CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
const CONFIG: WixBirthdayPricingProviderConfig = {
  claimFieldId: CLAIM_FIELD_ID,
  claimSecret: SECRET,
  providerAppId: '66666666-7777-4888-9999-aaaaaaaaaaaa',
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\nunit-test-key\n-----END PUBLIC KEY-----',
};
const NOW = new Date('2026-11-01T12:00:00.000Z');
const PILOT_CONTACT: WixPricingContactDetails = {
  email: 'captain@example.com',
  phone: '+972501234567',
};

function stubManagedAppEnv() {
  for (const [k, v] of Object.entries(MANAGED_APP_ENV)) vi.stubEnv(k, v);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function signRawPayloadForTests(payload: Record<string, unknown>, secret: string): Promise<string> {
  const encodeBase64Url = (bytes: Uint8Array) =>
    Buffer.from(bytes).toString('base64').replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  const encoded = encodeBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded)));
  return `${encoded}.${encodeBase64Url(sig)}`;
}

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
  resetManagedWixAppAuthForTests();
  resetLoyaltyRewardCacheForTests();
  policy.offeredWixDepartureFor.mockReset();
  policy.offeredWixDepartureFor.mockImplementation(async (_packageId: string, startDate: string | undefined) =>
    wixDepartureFromStartDate(startDate)
  );
});

afterEach(() => {
  clearWixLoyaltyClaimCache();
  resetManagedWixAppAuthForTests();
  resetLoyaltyRewardCacheForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('isCrewClubOffPeakDeparture', () => {
  it('returns true for Sun, Mon, and Tue departures between 10:00 and 17:59', () => {
    // 2026-11-01 = Sun, 2026-11-02 = Mon, 2026-11-03 = Tue
    expect(isCrewClubOffPeakDeparture('2026-11-01', '10:00')).toBe(true);
    expect(isCrewClubOffPeakDeparture('2026-11-01', '17:59')).toBe(true);
    expect(isCrewClubOffPeakDeparture('2026-11-02', '14:30')).toBe(true);
    expect(isCrewClubOffPeakDeparture('2026-11-03', '11:15')).toBe(true);
  });

  it('returns false for Wed–Sat departures and out-of-window Sun–Tue hours', () => {
    // 2026-11-04 = Wed .. 2026-11-07 = Sat
    expect(isCrewClubOffPeakDeparture('2026-11-04', '12:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-05', '12:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-06', '12:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-07', '12:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-01', '09:30')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-01', '09:59')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-01', '18:00')).toBe(false);
  });

  it('returns false for malformed, out-of-range, or impossible calendar dates and times', () => {
    expect(isCrewClubOffPeakDeparture('not-a-date', '11:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-01', '9:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-13-01', '11:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-00-01', '11:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-01', '24:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-01', '11:60')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-02-30', '11:00')).toBe(false);
    expect(isCrewClubOffPeakDeparture('2026-11-31', '11:00')).toBe(false);
  });
});

describe('lib/wix/loyalty-config', () => {
  it('defaults to false and recognizes true case-insensitively', () => {
    vi.stubEnv(WIX_LOYALTY_ENABLED_ENV, '');
    expect(isWixLoyaltyFlagEnabled()).toBe(false);

    vi.stubEnv(WIX_LOYALTY_ENABLED_ENV, 'false');
    expect(isWixLoyaltyFlagEnabled()).toBe(false);

    vi.stubEnv(WIX_LOYALTY_ENABLED_ENV, 'true');
    expect(isWixLoyaltyFlagEnabled()).toBe(true);

    vi.stubEnv(WIX_LOYALTY_ENABLED_ENV, '  TRUE  ');
    expect(isWixLoyaltyFlagEnabled()).toBe(true);
  });

  it('returns trimmed program id or null when unset/blank', () => {
    vi.stubEnv(WIX_LOYALTY_PROGRAM_ID_ENV, '');
    expect(getWixLoyaltyProgramId()).toBeNull();

    vi.stubEnv(WIX_LOYALTY_PROGRAM_ID_ENV, '   ');
    expect(getWixLoyaltyProgramId()).toBeNull();

    vi.stubEnv(WIX_LOYALTY_PROGRAM_ID_ENV, '  prog-crew-123  ');
    expect(getWixLoyaltyProgramId()).toBe('prog-crew-123');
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
    stubManagedAppEnv();
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-token-1', expires_in: 3600 });
      if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
        return jsonResponse({
          accounts: [
            {
              id: 'acc-1',
              revision: 7,
              updatedDate: '2026-10-20T10:00:00Z',
              points: { balance: '240.4', totalEarned: 'bad-num' },
            },
          ],
        });
      }
      if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
        return jsonResponse({
          transactions: [
            { id: 'tx-1', type: 'earn', amount: 120, description: '  Captain 60  ', createdDate: '2026-10-20T10:00:00Z' },
            { _id: 'tx-2', type: 'REDEEM', amount: '-50', _createdDate: '2026-10-21T10:00:00Z' },
            { type: 'OTHER', amount: undefined },
          ],
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const summary = await getWixLoyaltyAccountByContactId('contact-1');
    expect(summary).toEqual({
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
    stubManagedAppEnv();
    let txQueryBody: Record<string, unknown> | undefined;
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-token-v1', expires_in: 3600 });
      if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/query') {
        return jsonResponse({
          loyaltyAccounts: [
            {
              id: 'acc-v1',
              contactId: 'contact-v1',
              revision: '12',
              lastActivityDate: '2026-10-25T14:30:00Z',
              points: { balance: 180, earned: 420 },
            },
          ],
        });
      }
      if (url === 'https://www.wixapis.com/loyalty-transactions/v1/loyalty-transactions/query') {
        txQueryBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return jsonResponse({
          loyaltyTransactions: [
            {
              id: 'ltx-1',
              transactionType: 'EARN',
              amount: 90,
              description: 'Crew Club flight earn (pkg-ultimate-90)',
              createdDate: '2026-10-25T14:30:00Z',
            },
            {
              id: 'ltx-2',
              transactionType: 'REDEEM',
              amount: -60,
              description: 'Checkout hold',
              createdDate: '2026-10-20T09:00:00Z',
            },
          ],
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const summary = await getWixLoyaltyAccountByContactId('contact-v1');
    expect(txQueryBody).toEqual({
      query: {
        filter: { accountId: { $eq: 'acc-v1' } },
        sort: [{ fieldName: 'createdDate', order: 'DESC' }],
        cursorPaging: { limit: 25 },
      },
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
        {
          id: 'ltx-1',
          type: 'EARN',
          amountIls: 90,
          description: 'Crew Club flight earn (pkg-ultimate-90)',
          createdAt: '2026-10-25T14:30:00Z',
        },
        {
          id: 'ltx-2',
          type: 'REDEEM',
          amountIls: -60,
          description: 'Checkout hold',
          createdAt: '2026-10-20T09:00:00Z',
        },
      ],
    });
  });

  it('returns null when accounts array is empty and degrades gracefully if transactions query fails', async () => {
    stubManagedAppEnv();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok', expires_in: 3600 }))
      .mockResolvedValueOnce(jsonResponse({ loyaltyAccounts: [] }))
      .mockResolvedValueOnce(
        jsonResponse({
          loyaltyAccounts: [{ id: 'acc-2', contactId: 'contact-2', points: { balance: -15, earned: 90 } }],
        })
      )
      .mockResolvedValueOnce(jsonResponse({ message: 'err' }, 500));
    vi.stubGlobal('fetch', fetchMock);

    expect(await getWixLoyaltyAccountByContactId('missing-contact')).toBeNull();
    const acc2 = await getWixLoyaltyAccountByContactId('contact-2');
    expect(acc2).toEqual({
      accountId: 'acc-2',
      contactId: 'contact-2',
      balanceIls: 0,
      totalEarnedIls: 90,
      tierId: null,
      lastActivityAt: null,
      transactions: [],
    });
  });

  it('handles transactions query throwing by returning empty transactions', async () => {
    stubManagedAppEnv();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'tok', expires_in: 3600 }))
      .mockResolvedValueOnce(jsonResponse({ loyaltyAccounts: [{ id: 'acc-3', points: { balance: 100 } }] }))
      .mockRejectedValueOnce(new Error('network blip'));
    vi.stubGlobal('fetch', fetchMock);

    const acc = await getWixLoyaltyAccountByContactId('contact-3');
    expect(acc?.transactions).toEqual([]);
  });

  it('invalidates token and retries once on HTTP 401, failing on second 401', async () => {
    stubManagedAppEnv();
    let tokenCalls = 0;
    let queryCalls = 0;
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/oauth2/token')) {
        tokenCalls += 1;
        return jsonResponse({ access_token: `tok-${tokenCalls}`, expires_in: 3600 });
      }
      if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
        queryCalls += 1;
        if (queryCalls === 1) return jsonResponse({ error: 'expired' }, 401);
        expect((init?.headers as Record<string, string>).Authorization).toBe('tok-2');
        return jsonResponse({ loyaltyAccounts: [] });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await getWixLoyaltyAccountByContactId('contact-retry')).toBeNull();
    expect(tokenCalls).toBe(2);
    expect(queryCalls).toBe(2);

    // Consecutive 401s stop after a single retry
    const always401 = vi.fn(async (url: string) => {
      if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-fresh', expires_in: 3600 });
      return jsonResponse({ error: 'unauthorized' }, 401);
    });
    vi.stubGlobal('fetch', always401);
    await expect(getWixLoyaltyAccountByContactId('contact-401')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 401,
    });
  });

  it('maps upstream 500, malformed JSON, timeout, network, and auth errors to WixLoyaltyUpstreamError', async () => {
    // Missing managed credentials
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 503,
    });

    stubManagedAppEnv();

    // OAuth 500 -> WixManagedAppAuthError mapped to WixLoyaltyUpstreamError(500)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'oauth down' }, 500)));
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 500,
    });

    // OAuth network error -> mapped to 503
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('ECONNREFUSED')));
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 503,
    });

    // Upstream 500 on accounts query
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ access_token: 'tok', expires_in: 3600 }))
        .mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500))
    );
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 500,
    });

    // Malformed accounts payload
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ loyaltyAccounts: [{ id: '' }] }))
    );
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 502,
    });

    // TimeoutError on read
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'))
    );
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 504,
    });

    // Generic network failure
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('socket hang up')));
    await expect(getWixLoyaltyAccountByContactId('c1')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 502,
    });
  });

  it('adjusts points (deduction, rollback, 401 retry) and rejects invalid/upstream errors', async () => {
    stubManagedAppEnv();

    // Validation errors before any network call
    await expect(
      adjustWixLoyaltyPoints({ accountId: '', amount: -50, description: 'd', idempotencyKey: 'k1' })
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: 0, description: 'd', idempotencyKey: 'k1' })
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: 12.5, description: 'd', idempotencyKey: 'k1' })
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: 50, description: 'd', idempotencyKey: '   ' })
    ).rejects.toMatchObject({ status: 400 });

    // Happy deduction + 401 retry + rollback (with GET revision lookup when omitted)
    let adjustCall = 0;
    let revisionLookupCalls = 0;
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-adj', expires_in: 3600 });
      if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-1' && init?.method === 'GET') {
        revisionLookupCalls += 1;
        return jsonResponse({ account: { id: 'acc-1', revision: 4 } });
      }
      if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-1/adjust-points') {
        adjustCall += 1;
        const parsed = JSON.parse(String(init?.body)) as Record<string, unknown>;
        if (adjustCall === 1) return jsonResponse({ error: 'expired' }, 401);
        if (adjustCall === 2) {
          expect(parsed).toEqual({ amount: -100, description: 'hold', revision: 3 });
          return jsonResponse({ account: { id: 'acc-1', revision: 4, points: { balance: 200 } }, transaction: { id: 'tx-deduct' } });
        }
        expect(parsed).toEqual({ amount: 100, description: 'rollback', revision: 4 });
        return jsonResponse({ account: { id: 'acc-1', revision: 5, points: { balance: 300 } }, transaction: { _id: 'tx-rb' } });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(
      await adjustWixLoyaltyPoints({
        accountId: 'acc-1',
        amount: -100,
        description: 'hold',
        idempotencyKey: 'k-hold',
        revision: '3',
      })
    ).toEqual({ newBalanceIls: 200, transactionId: 'tx-deduct', revision: '4' });
    expect(revisionLookupCalls).toBe(0);

    expect(
      await adjustWixLoyaltyPoints({
        accountId: 'acc-1',
        amount: 100,
        description: 'rollback',
        idempotencyKey: 'k-rb',
      })
    ).toEqual({ newBalanceIls: 300, transactionId: 'tx-rb', revision: '5' });
    expect(revisionLookupCalls).toBe(1);

    // Upstream 500, malformed JSON, and missing updated balance
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'fail' }, 500)));
    await expect(
      adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -50, description: 'd', idempotencyKey: 'k-err', revision: '5' })
    ).rejects.toBeInstanceOf(WixLoyaltyUpstreamError);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('not-json', { status: 200 })));
    await expect(
      adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -50, description: 'd', idempotencyKey: 'k-bad', revision: '5' })
    ).rejects.toMatchObject({ status: 502 });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ account: { id: 'acc-1', points: {} } })));
    await expect(
      adjustWixLoyaltyPoints({ accountId: 'acc-1', amount: -50, description: 'd', idempotencyKey: 'k-nobal', revision: '5' })
    ).rejects.toMatchObject({ status: 502 });
  });

  it('calls earn-points with appId + idempotencyKey in earn mode and truncates descriptions to 100 chars', async () => {
    stubManagedAppEnv();
    const longDescription = `Crew Club flight earn ${'x'.repeat(120)}`;
    let capturedEarnBody: Record<string, unknown> | undefined;
    let capturedAdjustBody: Record<string, unknown> | undefined;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-earn', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-earn/earn-points') {
          capturedEarnBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonResponse({
            account: { id: 'acc-earn', revision: 2, points: { balance: 120 } },
            transactionId: 'tx-earn-1',
          });
        }
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-earn' && init?.method === 'GET') {
          return jsonResponse({ error: 'not found' }, 404);
        }
        if (url === 'https://www.wixapis.com/loyalty-accounts/v1/accounts/acc-earn/adjust-points') {
          capturedAdjustBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonResponse({ account: { id: 'acc-earn', points: { balance: 70 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const earned = await adjustWixLoyaltyPoints({
      accountId: 'acc-earn',
      amount: 120,
      description: longDescription,
      idempotencyKey: 'earn:ord-900',
      mode: 'earn',
    });
    expect(earned).toEqual({ newBalanceIls: 120, transactionId: 'tx-earn-1', revision: '2' });
    expect(capturedEarnBody).toEqual({
      amount: 120,
      description: longDescription.slice(0, 100),
      appId: MANAGED_APP_ENV.WIX_CLIENT_ID,
      idempotencyKey: 'earn:ord-900',
    });
    expect(String(capturedEarnBody?.description).length).toBe(100);

    // Adjust mode truncates description to <= 100 chars and omits revision if GET lookup fails
    const adjusted = await adjustWixLoyaltyPoints({
      accountId: 'acc-earn',
      amount: -50,
      description: longDescription,
      idempotencyKey: 'adj-long-desc',
    });
    expect(adjusted).toEqual({ newBalanceIls: 70 });
    expect(capturedAdjustBody).toEqual({
      amount: -50,
      description: longDescription.slice(0, 100),
    });
  });

  it('resolves Cadet snapshot when contactId or Wix account is missing', async () => {
    const noContact = await resolveMemberCrewClubSnapshot({ id: 'm-1' }, NOW);
    expect(noContact.accountId).toBeNull();
    expect(noContact.balanceIls).toBe(0);
    expect(noContact.rank.id).toBe('cadet');
    expect(noContact.nextRank?.id).toBe('first_officer');
    expect(noContact.withinCurrencyWindow).toBe(false);
    expect(noContact.currencyWindowEndsAt).toBeNull();

    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ access_token: 'tok', expires_in: 3600 }))
        .mockResolvedValueOnce(jsonResponse({ loyaltyAccounts: [] }))
    );
    const noAccount = await resolveMemberCrewClubSnapshot({ id: 'm-2', contactId: 'c-missing' }, NOW);
    expect(noAccount).toEqual(noContact);
  });

  it('resolves First Officer, Captain, and Fleet Captain ranks and 90-day currency window from 24m EARN transactions', async () => {
    stubManagedAppEnv();
    const mockAccountWithEarns = (earnDates: string[], extraTx: Array<Record<string, unknown>> = []) => {
      resetManagedWixAppAuthForTests();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-rank', contactId: 'c-rank', points: { balance: 320, earned: 900 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({
              loyaltyTransactions: [
                ...earnDates.map((createdDate, idx) => ({
                  id: `e-${idx}`,
                  transactionType: 'EARN',
                  amount: 60,
                  description: `Crew Club flight earn [order:ord-${idx}]`,
                  createdDate,
                })),
                ...extraTx,
              ],
            });
          }
          return jsonResponse({ extendedBookings: [], orders: [] });
        })
      );
    };

    // 2 qualifying earns in 24m + 1 older than 24m + 1 future + 1 invalid + 1 REDEEM + 1 zero EARN
    mockAccountWithEarns(
      ['2026-10-15T10:00:00Z', '2026-05-01T10:00:00Z', '2024-01-01T10:00:00Z', '2026-12-01T10:00:00Z', 'not-a-date'],
      [
        { id: 'r-1', transactionType: 'REDEEM', amount: -50, createdDate: '2026-10-20T10:00:00Z' },
        { id: 'z-1', transactionType: 'EARN', amount: 0, createdDate: '2026-10-22T10:00:00Z' },
      ]
    );
    const fo = await resolveMemberCrewClubSnapshot({ id: 'm-fo', contactId: 'c-rank' }, NOW);
    expect(fo.rank.id).toBe('first_officer');
    expect(fo.nextRank?.id).toBe('captain');
    expect(fo.qualifyingFlights24m).toBe(2);
    expect(fo.withinCurrencyWindow).toBe(true);
    expect(fo.currencyWindowEndsAt).toBe('2027-01-13');

    // 4 qualifying earns, last one > 90 days ago -> Captain, outside currency window
    mockAccountWithEarns([
      '2026-07-01T10:00:00Z',
      '2026-04-01T10:00:00Z',
      '2026-02-01T10:00:00Z',
      '2025-11-01T10:00:00Z',
    ]);
    const cap = await resolveMemberCrewClubSnapshot({ id: 'm-cap', contactId: 'c-rank' }, NOW);
    expect(cap.rank.id).toBe('captain');
    expect(cap.nextRank?.id).toBe('fleet_captain');
    expect(cap.qualifyingFlights24m).toBe(4);
    expect(cap.withinCurrencyWindow).toBe(false);
    expect(cap.currencyWindowEndsAt).toBeNull();

    // 7 qualifying earns -> Fleet Captain, nextRank null
    mockAccountWithEarns([
      '2026-10-30T10:00:00Z',
      '2026-09-01T10:00:00Z',
      '2026-08-01T10:00:00Z',
      '2026-07-01T10:00:00Z',
      '2026-06-01T10:00:00Z',
      '2026-05-01T10:00:00Z',
      '2026-04-01T10:00:00Z',
    ]);
    const fcSnap = await resolveMemberCrewClubSnapshot({ id: 'm-fc', contactId: 'c-rank' }, NOW);
    expect(fcSnap.rank.id).toBe('fleet_captain');
    expect(fcSnap.nextRank).toBeNull();
    expect(fcSnap.qualifyingFlights24m).toBe(7);
    expect(fcSnap.withinCurrencyWindow).toBe(true);
  });

  it('Audit #3 & #10 regression: ignores Wix engagement EARN bonuses (signup/social/birthday) for rank & 2× window and enforces requireRevision OCC', async () => {
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-eng', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-eng', contactId: 'c-eng', points: { balance: 450, earned: 450 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 'eng-1', transactionType: 'EARN', amount: 50, description: 'Sign up for SimDream Crew Club', createdDate: '2026-10-28T10:00:00Z' },
              { id: 'eng-2', transactionType: 'EARN', amount: 50, description: 'Follow on Instagram', createdDate: '2026-10-29T10:00:00Z' },
              { id: 'eng-3', transactionType: 'EARN', amount: 50, description: 'Follow on Facebook', createdDate: '2026-10-29T11:00:00Z' },
              { id: 'eng-4', transactionType: 'EARN', amount: 150, description: 'Happy Birthday bonus', createdDate: '2026-10-30T10:00:00Z' },
              { id: 'eng-5', transactionType: 'EARN', amount: 150, description: 'Manual bonus', createdDate: '2026-10-31T10:00:00Z' },
            ],
          });
        }
        return jsonResponse({ extendedBookings: [], orders: [] });
      })
    );

    const engSnap = await resolveMemberCrewClubSnapshot({ id: 'm-eng', contactId: 'c-eng' }, NOW);
    expect(engSnap.balanceIls).toBe(450);
    expect(engSnap.qualifyingFlights24m).toBe(0);
    expect(engSnap.rank.id).toBe('cadet');
    expect(engSnap.withinCurrencyWindow).toBe(false);
    expect(engSnap.currencyWindowEndsAt).toBeNull();

    // Audit #10: requireRevision: true rejects missing/invalid revision with 409 without fetching fresh revision
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      adjustWixLoyaltyPoints({
        accountId: 'acc-occ',
        amount: -250,
        description: 'Hold',
        requireRevision: true,
      })
    ).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('lib/wix/loyalty-coupon-convert', () => {
  const MOCK_WIX_REWARDS = {
    rewards: [
      {
        id: 'rwd-inactive',
        active: false,
        type: 'COUPON_REWARD',
        couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } },
      },
      {
        id: 'rwd-flight-200',
        active: true,
        type: 'COUPON_REWARD',
        couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } },
      },
      {
        id: 'rwd-plan-800',
        active: true,
        type: 'COUPON_REWARD',
        couponReward: { scope: { namespace: 'pricingPlans' }, fixedAmount: { configsByTier: [{ amount: 800 }] } },
      },
    ],
  };

  it.each([
    { label: 'omitted scope (defaults to flight)', scope: undefined },
    { label: 'explicit flight scope', scope: 'flight' as const },
  ])(
    'discovers Wix Loyalty Reward V1 and redeems ₪200 flight coupon via member redeem-my-coupon with $label',
    async ({ scope }) => {
      stubManagedAppEnv();
      let rewardsFetches = 0;
      let redeemAuth = '';
      let redeemBody: Record<string, unknown> | undefined;

      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-tok-conv', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({
              loyaltyAccounts: [{ id: 'acc-conv', contactId: 'c-conv', revision: '5', tier: { name: 'Fleet Captain' }, points: { balance: 2500 } }],
            });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons') {
            return jsonResponse({ loyaltyCoupons: [] });
          }
          if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
            rewardsFetches += 1;
            return jsonResponse(MOCK_WIX_REWARDS);
          }
          if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/redeem-my-coupon') {
            redeemAuth = (init?.headers as Record<string, string>)?.Authorization ?? '';
            redeemBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
            return jsonResponse({
              coupon: {
                id: 'lcpn-200',
                status: 'ACTIVE',
                couponReference: { code: 'WIX-FLT200A' },
              },
            });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const res = await convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-1',
        contactId: 'c-conv',
        amountIls: 200,
        ...(scope ? { scope } : {}),
        idempotencyKey: scope ? 'req-tier-200-flight' : undefined,
        memberAccessToken: scope ? 'Bearer mem-access-1' : 'mem-access-1',
      });

      expect(res).toEqual({
        id: 'lcpn-200',
        code: 'WIX-FLT200A',
        amountIls: 200,
        pointsSpent: 1800,
        scope: 'flight',
        minOrderIls: 450,
        remainingBalanceIls: 700,
      });
      expect(rewardsFetches).toBe(1);
      expect(redeemAuth).toBe('Bearer mem-access-1');
      expect(redeemBody).toEqual({ rewardId: 'rwd-flight-200' });

      // Cached reward ID is reused without another GET /loyalty-rewards/v1/rewards until reset
      await convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-1',
        contactId: 'c-conv',
        amountIls: 200,
        memberAccessToken: 'mem-access-1',
      });
      expect(rewardsFetches).toBe(1);

      resetLoyaltyRewardCacheForTests();
      await convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-1',
        contactId: 'c-conv',
        amountIls: 200,
        memberAccessToken: 'mem-access-1',
      });
      expect(rewardsFetches).toBe(2);
    }
  );

  it('redeems ₪800 plan voucher via managed /loyalty-coupons/v1/coupons fallback (on 403 or omitted member token) and honors env reward IDs', async () => {
    stubManagedAppEnv();
    const createBodies: Array<Record<string, unknown>> = [];
    let memberRedeemCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-tok-plan', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-plan', contactId: 'c-plan', revision: '7', tier: { name: 'Fleet Captain' }, points: { balance: 6000 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons' || url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonResponse({ loyaltyCoupons: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(MOCK_WIX_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/redeem-my-coupon') {
          memberRedeemCalls += 1;
          return jsonResponse({ error: 'forbidden for member' }, 403);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          createBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({
            coupon: {
              _id: 'lcpn-plan-800',
              status: 'ACTIVE',
              couponReference: { code: 'WIX-PLN800B' },
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await convertWixLoyaltyCreditsToCoupon({
      memberId: 'mem-plan',
      contactId: 'c-plan',
      scope: 'plan',
      amountIls: 800,
      idempotencyKey: 'req-plan-800',
      memberAccessToken: 'mem-403-tok',
    });

    expect(memberRedeemCalls).toBe(1);
    expect(createBodies).toEqual([{ rewardId: 'rwd-plan-800', loyaltyAccountId: 'acc-plan' }]);
    expect(res).toEqual({
      id: 'lcpn-plan-800',
      code: 'WIX-PLN800B',
      amountIls: 800,
      pointsSpent: 5200,
      scope: 'plan',
      minOrderIls: 2500,
      remainingBalanceIls: 800,
    });

    // Env override skips rewards discovery completely and works with no memberAccessToken
    vi.stubEnv('WIX_LOYALTY_PLAN_REWARD_ID', 'rwd-env-plan-800');
    resetLoyaltyRewardCacheForTests();
    let rewardsCalled = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-tok-env', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-plan', contactId: 'c-plan', tier: { name: 'Fleet Captain' }, points: { balance: 5500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          rewardsCalled = true;
          return jsonResponse(MOCK_WIX_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          createBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({ coupon: { couponReference: { code: 'WIX-ENV800' } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const envRes = await convertWixLoyaltyCreditsToCoupon({
      memberId: 'mem-plan',
      contactId: 'c-plan',
      scope: 'plan',
      amountIls: 800,
    });
    expect(rewardsCalled).toBe(false);
    expect(envRes.code).toBe('WIX-ENV800');
    expect(envRes.pointsSpent).toBe(5200);
    expect(envRes.remainingBalanceIls).toBe(300);
    expect(envRes.id).toBeUndefined();
    expect(createBodies[1]).toEqual({ rewardId: 'rwd-env-plan-800', loyaltyAccountId: 'acc-plan' });
  });

  it('supports Option 1 tiered flight (600→₪50, 1,000→₪100, 1,400→₪150, 1,800→₪200) and plan (1,500→₪200, 2,700→₪400, 4,200→₪650, 5,200→₪800) vouchers', async () => {
    stubManagedAppEnv();
    let activeTierName = 'Cadet';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-tok-tiers', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-tiers', contactId: 'c-tiers', revision: '3', tier: { name: activeTierName }, points: { balance: 6000 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(MOCK_WIX_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          return jsonResponse({ coupon: { id: 'lcpn-tier', status: 'ACTIVE', couponReference: { code: 'WIX-TIER1' } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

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
      const result = await convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-tiers',
        contactId: 'c-tiers',
        scope: tc.scope,
        amountIls: tc.amountIls,
      });
      expect(result.amountIls).toBe(tc.amountIls);
      expect(result.pointsSpent).toBe(tc.expectedPoints);
      expect(result.remainingBalanceIls).toBe(6000 - tc.expectedPoints);
    }
  });

  it('rejects unsupported tiers and mismatched scopes and throws WixLoyaltyInsufficientBalanceError for missing account or low balance', async () => {
    const invalidInputs: Array<{ scope?: 'flight' | 'plan'; amountIls: number }> = [
      { amountIls: 25 },
      { amountIls: 75 },
      { amountIls: 300 },
      { scope: 'flight', amountIls: 75 },
      { scope: 'flight', amountIls: 300 },
      { scope: 'flight', amountIls: 800 },
      { scope: 'plan', amountIls: 100 },
      { scope: 'plan', amountIls: 500 },
      { scope: 'plan', amountIls: 999 },
    ];
    for (const invalid of invalidInputs) {
      await expect(
        convertWixLoyaltyCreditsToCoupon({
          memberId: 'mem-1',
          contactId: 'c-1',
          ...invalid,
        })
      ).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 400 });
    }
    await expect(
      convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-1',
        contactId: 'c-1',
        scope: 'invalid' as 'flight',
        amountIls: 200,
      })
    ).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 400 });

    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ access_token: 'tok', expires_in: 3600 }))
        .mockResolvedValueOnce(jsonResponse({ loyaltyAccounts: [] }))
    );
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-none', amountIls: 200 })
    ).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ loyaltyAccounts: [{ id: 'acc-low', tier: { name: 'Fleet Captain' }, points: { balance: 1799 } }] }))
        .mockResolvedValueOnce(jsonResponse({ loyaltyTransactions: [] }))
    );
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-low', amountIls: 200 })
    ).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ loyaltyAccounts: [{ id: 'acc-low-plan', tier: { name: 'Fleet Captain' }, points: { balance: 5199 } }] }))
        .mockResolvedValueOnce(jsonResponse({ loyaltyTransactions: [] }))
    );
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-low-plan', scope: 'plan', amountIls: 800 })
    ).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);
  });

  it('retries managed rewards GET and coupon POST once on HTTP 401', async () => {
    stubManagedAppEnv();
    let rewardsCalls = 0;
    let couponCalls = 0;
    let tokenCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) {
          tokenCalls += 1;
          return jsonResponse({ access_token: `app-401-${tokenCalls}`, expires_in: 3600 });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-401', revision: 1, tier: { name: 'Fleet Captain' }, points: { balance: 2000 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          rewardsCalls += 1;
          return rewardsCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : jsonResponse(MOCK_WIX_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          couponCalls += 1;
          return couponCalls === 1
            ? jsonResponse({ error: 'expired' }, 401)
            : jsonResponse({ coupon: { id: 'c-ok', couponReference: { code: 'WIX-RETRY1' } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-1', contactId: 'c-401', amountIls: 200 });
    expect(rewardsCalls).toBe(2);
    expect(couponCalls).toBe(2);
    expect(tokenCalls).toBe(3);
    expect(res.code).toBe('WIX-RETRY1');
    expect(res.pointsSpent).toBe(1800);
    expect(res.remainingBalanceIls).toBe(200);
  });

  it('maps upstream insufficient-points 409/400 to WixLoyaltyInsufficientBalanceError and surfaces 503/502/504 errors cleanly', async () => {
    stubManagedAppEnv();

    // 1. Upstream 409 with insufficient-points message -> WixLoyaltyInsufficientBalanceError
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-insuff', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-insuff', tier: { name: 'Fleet Captain' }, points: { balance: 2000 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') return jsonResponse(MOCK_WIX_REWARDS);
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          return jsonResponse({ message: 'Not enough points balance to redeem reward' }, 409);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-insuff', contactId: 'c-insuff', amountIls: 200 })
    ).rejects.toBeInstanceOf(WixLoyaltyInsufficientBalanceError);

    // 2. No active reward configured -> WixLoyaltyConversionError(503)
    resetLoyaltyRewardCacheForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-norwd', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-nr', tier: { name: 'Fleet Captain' }, points: { balance: 2000 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') return jsonResponse({ rewards: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-nr', contactId: 'c-nr', amountIls: 200 })
    ).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 503 });

    // 3. Upstream coupon HTTP 500, malformed JSON, missing code, and member network throw
    for (const failureMode of ['http-500', 'malformed-json', 'missing-code', 'member-throw'] as const) {
      resetManagedWixAppAuthForTests();
      resetLoyaltyRewardCacheForTests();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-fail', expires_in: 3600 });
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-f', tier: { name: 'Fleet Captain' }, points: { balance: 2000 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') return jsonResponse(MOCK_WIX_REWARDS);
          if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/redeem-my-coupon') {
            throw new Error('member network failure');
          }
          if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
            if (failureMode === 'http-500') return jsonResponse({ error: 'coupons down' }, 500);
            if (failureMode === 'malformed-json') return new Response('<<<not-json>>>', { status: 200 });
            return jsonResponse({ coupon: { id: 'no-code' } });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      await expect(
        convertWixLoyaltyCreditsToCoupon({
          memberId: 'mem-f',
          contactId: 'c-f',
          amountIls: 200,
          ...(failureMode === 'member-throw' ? { memberAccessToken: 'mem-net-err' } : {}),
        })
      ).rejects.toMatchObject({
        name: 'WixLoyaltyConversionError',
        status: failureMode === 'http-500' ? 500 : 502,
      });
    }
  });

  it('throws WixLoyaltyConversionError when rewards lookup fails, times out, or managed app auth fails', async () => {
    // Missing managed credentials between account lookup and rewards lookup -> 503
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-creds', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-cr', tier: { name: 'Fleet Captain' }, points: { balance: 2000 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          vi.stubEnv('WIX_CLIENT_ID', '');
          return jsonResponse({ loyaltyTransactions: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-cr', contactId: 'c-cr', amountIls: 200 })
    ).rejects.toMatchObject({ name: 'WixLoyaltyConversionError', status: 503 });

    // Timeout on rewards read -> 504; malformed rewards JSON -> 502; OAuth refresh 500 -> 500
    for (const mode of ['timeout', 'bad-rewards-json', 'oauth-500'] as const) {
      resetManagedWixAppAuthForTests();
      resetLoyaltyRewardCacheForTests();
      stubManagedAppEnv();
      let oauthCount = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.endsWith('/oauth2/token')) {
            oauthCount += 1;
            if (mode === 'oauth-500' && oauthCount > 1) return jsonResponse({ error: 'oauth down' }, 500);
            return jsonResponse({ access_token: 'app-oa', expires_in: 3600 });
          }
          if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
            return jsonResponse({ loyaltyAccounts: [{ id: 'acc-oa', tier: { name: 'Fleet Captain' }, points: { balance: 2000 } }] });
          }
          if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
            if (mode === 'oauth-500') resetManagedWixAppAuthForTests();
            return jsonResponse({ loyaltyTransactions: [] });
          }
          if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
            if (mode === 'timeout') throw new DOMException('timed out', 'TimeoutError');
            return new Response('not-json', { status: 200 });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );
      await expect(
        convertWixLoyaltyCreditsToCoupon({ memberId: 'mem-oa', contactId: 'c-oa', amountIls: 200 })
      ).rejects.toMatchObject({
        name: 'WixLoyaltyConversionError',
        status: mode === 'timeout' ? 504 : mode === 'bad-rewards-json' ? 502 : 500,
      });
    }
  });

  it('listMemberWixLoyaltyCoupons lists via member /my-coupons, filters refundable/failed, falls back to managed /query, and sorts newest first', async () => {
    stubManagedAppEnv();

    // Empty when neither memberAccessToken nor accountId is provided
    expect(await listMemberWixLoyaltyCoupons({})).toEqual([]);

    // 1. Happy path via member token GET /loyalty-coupons/v1/coupons/my-coupons
    let myCouponsAuth = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons') {
          myCouponsAuth = (init?.headers as Record<string, string>)?.Authorization ?? '';
          return jsonResponse({
            loyaltyCoupons: [
              {
                id: 'lc-old',
                status: 'APPLIED',
                rewardName: 'Flight ₪200',
                createdDate: '2026-10-01T10:00:00Z',
                couponReference: {
                  code: 'CODE-OLD',
                  specification: { moneyOffAmount: 200, scope: { namespace: 'bookings' } },
                },
              },
              {
                id: 'lc-new',
                status: 'ACTIVE',
                rewardName: 'Track ₪800',
                createdDate: '2026-11-01T10:00:00Z',
                couponReference: {
                  code: 'CODE-NEW',
                  specification: { scope: { namespace: 'pricingPlans' } },
                },
              },
              {
                id: 'lc-del',
                status: 'FAILED',
                rewardName: 'Deleted voucher',
                createdDate: '2026-09-01T10:00:00Z',
                couponReference: { code: 'CODE-DEL', deleted: true },
              },
              {
                id: 'lc-refund',
                refundable: true,
                status: 'ACTIVE',
                couponReference: { code: 'CODE-SKIP-REFUND' },
              },
              {
                id: 'lc-failed',
                status: 'FAILED',
                couponReference: { code: 'CODE-SKIP-FAILED' },
              },
              {
                id: 'lc-nocode',
                status: 'ACTIVE',
                couponReference: {},
              },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const listed = await listMemberWixLoyaltyCoupons({
      accountId: 'acc-list',
      memberAccessToken: 'mem-list-tok',
    });
    expect(myCouponsAuth).toBe('Bearer mem-list-tok');
    expect(listed).toEqual([
      {
        id: 'lc-new',
        code: 'CODE-NEW',
        name: 'Track ₪800',
        amountIls: 800,
        scope: 'plan',
        status: 'ACTIVE',
        createdAt: '2026-11-01T10:00:00Z',
      },
      {
        id: 'lc-old',
        code: 'CODE-OLD',
        name: 'Flight ₪200',
        amountIls: 200,
        scope: 'flight',
        status: 'APPLIED',
        createdAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 'lc-del',
        code: 'CODE-DEL',
        name: 'Deleted voucher',
        amountIls: 0,
        scope: 'other',
        status: 'ARCHIVED',
        createdAt: '2026-09-01T10:00:00Z',
      },
    ]);

    // 2. Fallback to managed POST /loyalty-coupons/v1/coupons/query when member endpoint fails
    let queryBody: Record<string, unknown> | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/my-coupons') {
          return jsonResponse({ error: 'unauthorized' }, 401);
        }
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-q', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          queryBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
          return jsonResponse({
            coupons: [
              {
                _id: 'lc-q1',
                status: 'UNKNOWN_STATUS',
                couponReference: { code: 'CODE-Q1', name: '₪200 Flight' },
              },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const fallbackListed = await listMemberWixLoyaltyCoupons({
      accountId: 'acc-q1',
      memberAccessToken: 'expired-mem-tok',
    });
    expect(queryBody).toEqual({
      query: {
        filter: { accountId: { $eq: 'acc-q1' } },
        sort: [{ fieldName: 'createdDate', order: 'DESC' }],
        cursorPaging: { limit: 50 },
      },
    });
    expect(fallbackListed).toEqual([
      {
        id: 'lc-q1',
        code: 'CODE-Q1',
        name: '₪200 Flight',
        amountIls: 200,
        scope: 'flight',
        status: 'PENDING',
        createdAt: '',
      },
    ]);

    // 3. Managed query HTTP 500 -> throws WixLoyaltyConversionError
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-q2', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonResponse({ error: 'boom' }, 500);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(listMemberWixLoyaltyCoupons({ accountId: 'acc-q1' })).rejects.toMatchObject({
      name: 'WixLoyaltyConversionError',
      status: 500,
    });
  });

  it('Bug #3 regression: accepts revision 0, allows optional idempotencyKey in adjust mode, and blocks duplicate conversion retries', async () => {
    stubManagedAppEnv();
    let getRevCalls = 0;
    const adjustBodies: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-rev0', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-rev0') && init?.method === 'GET') {
          getRevCalls += 1;
          return jsonResponse({ account: { id: 'acc-rev0', revision: 99 } });
        }
        if (url.endsWith('/adjust-points')) {
          adjustBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({ account: { id: 'acc-rev0', revision: 1, points: { balance: 100 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await adjustWixLoyaltyPoints({
      accountId: 'acc-rev0',
      amount: -50,
      description: 'Rev zero adjustment',
      revision: '0',
    });
    expect(res).toEqual({ newBalanceIls: 100, revision: '1' });
    expect(getRevCalls).toBe(0);
    expect(adjustBodies).toEqual([{ amount: -50, description: 'Rev zero adjustment', revision: 0 }]);

    // Earn mode still requires idempotencyKey
    await expect(
      adjustWixLoyaltyPoints({ accountId: 'acc-rev0', amount: 50, description: 'Earn', mode: 'earn' })
    ).rejects.toMatchObject({ status: 400 });

    // Round 15 #7: cross-isolate recent ACTIVE coupon (within 60s) for same reward -> throws WixLoyaltyDuplicateConversionError (409) before mutating
    const duplicateKey = 'retry-key-unique-42';
    let mutatingCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-dup', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-dup', contactId: 'c-dup', revision: '5', tier: { name: 'Fleet Captain' }, points: { balance: 2500 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(MOCK_WIX_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonResponse({
            loyaltyCoupons: [
              {
                id: 'lc-recent-1',
                status: 'ACTIVE',
                rewardId: 'rwd-flight-200',
                createdDate: new Date(Date.now() - 10_000).toISOString(),
                couponReference: { code: 'WIX-RECENT1' },
              },
            ],
          });
        }
        mutatingCalls += 1;
        throw new Error(`Unexpected mutating call: ${url}`);
      })
    );

    await expect(
      convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-dup',
        contactId: 'c-dup',
        amountIls: 200,
        idempotencyKey: duplicateKey,
      })
    ).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect(mutatingCalls).toBe(0);
  });

  it('Round 15 #7 regression: rejects tier mismatch (409 WixLoyaltyTierMismatchError) and allows legitimate conversion when older coupon (>60s) exists', async () => {
    stubManagedAppEnv();
    let redeemCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-r15-7', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-fo', contactId: 'c-fo', revision: '2', tier: { name: 'First Officer' }, points: { balance: 3000 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(MOCK_WIX_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonResponse({
            loyaltyCoupons: [
              {
                id: 'lc-old-active',
                status: 'ACTIVE',
                rewardId: 'rwd-flight-200',
                createdDate: new Date(Date.now() - 120_000).toISOString(),
                couponReference: { code: 'WIX-OLD1' },
              },
            ],
          });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          redeemCalls += 1;
          return jsonResponse({
            coupon: {
              id: 'lc-fo-100',
              status: 'ACTIVE',
              couponReference: { code: 'WIX-FO100', specification: { moneyOffAmount: 100 } },
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    // First Officer (₪100 flight tier) passing amountIls: 200 -> 409 WixLoyaltyTierMismatchError without calling Wix redeem
    await expect(
      convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-fo',
        contactId: 'c-fo',
        scope: 'flight',
        amountIls: 200,
        idempotencyKey: 'test-key-22222222',
      })
    ).rejects.toMatchObject({ name: 'WixLoyaltyTierMismatchError', code: 'tier-mismatch', status: 409 });
    expect(redeemCalls).toBe(0);
    expect(new WixLoyaltyTierMismatchError()).toBeInstanceOf(WixLoyaltyConversionError);

    // Matching First Officer tier (₪100) with older (>60s) active coupon succeeds cleanly
    resetLoyaltyCouponIdempotencyForTests();
    const ok = await convertWixLoyaltyCreditsToCoupon({
      memberId: 'mem-fo',
      contactId: 'c-fo',
      scope: 'flight',
      amountIls: 100,
      idempotencyKey: 'test-key-33333333',
    });
    expect(ok).toMatchObject({ code: 'WIX-FO100', amountIls: 100, pointsSpent: 1000 });
    expect(redeemCalls).toBe(1);
  });

  it('Bug #7, #8 & #11 regression: preserves tags <=100 chars, paginates strict tx reads, and passes memberId buyerIds', async () => {
    // Tag preservation under 100-char limit
    const formatted = formatTaggedLoyaltyDescription(
      'Crew Club flight earn (pkg-captain-60, pkg-ultimate-90, pkg-grand-120, pkg-assessment-prep-120)',
      '[order:11111111-2222-3333-4444-555555555555]'
    );
    expect(formatted.length).toBeLessThanOrEqual(100);
    expect(formatted.endsWith('[order:11111111-2222-3333-4444-555555555555]')).toBe(true);

    // Multi-page cursor transaction pagination & strict error propagation
    stubManagedAppEnv();
    const txCursors: Array<string | undefined> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-pg', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-pg', contactId: 'c-pg', points: { balance: 300 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { cursorPaging: { limit: number; cursor?: string } } };
          txCursors.push(body.query.cursorPaging.cursor);
          if (!body.query.cursorPaging.cursor) {
            return jsonResponse({
              loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({
                id: `tx-${i}`,
                transactionType: 'EARN',
                amount: 10,
                description: `Item ${i}`,
                createdDate: '2026-10-01T10:00:00Z',
              })),
              pagingMetadata: { hasNext: true, cursors: { next: 'tx-cursor-2' } },
            });
          }
          return jsonResponse({
            loyaltyTransactions: [
              { id: 'tx-25', transactionType: 'EARN', amount: 60, description: 'Older [order:ord-old]', createdDate: '2026-09-01T10:00:00Z' },
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const acc = await getWixLoyaltyAccountByContactId('c-pg', { strict: true, maxPages: 5 });
    expect(txCursors).toEqual([undefined, 'tx-cursor-2']);
    expect(acc?.transactions).toHaveLength(26);
    expect(acc?.transactions[25]?.description).toContain('[order:ord-old]');

    // Strict mode throws on HTTP 500 instead of silently returning []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-err', contactId: 'c-err', points: { balance: 100 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ error: 'tx down' }, 500);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(getWixLoyaltyAccountByContactId('c-err', { strict: true })).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 500,
    });

    // resolveMemberCrewClubSnapshot passes member.id as buyerIds to Pricing Plans
    let capturedPlansUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-m', contactId: 'c-m', points: { balance: 100 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) {
          capturedPlansUrl = url;
          return jsonResponse({ orders: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await resolveMemberCrewClubSnapshot({ id: 'member-direct-42', contactId: 'c-m' }, NOW);
    expect(capturedPlansUrl).toContain('buyerIds=member-direct-42');
  });

  it('Audit #7 regression: enforces per-isolate idempotencyKey, re-fetches real Wix balance after redemption, and aligns Wix tier for 5-pack buyers', async () => {
    stubManagedAppEnv();
    let balance = 2750;
    let revision = 5;
    let redeemCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'app-a7', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [
              {
                id: 'acc-a7',
                contactId: 'c-a7',
                revision,
                tier: { name: 'First Officer' },
                points: { balance },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(MOCK_WIX_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonResponse({ loyaltyCoupons: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          redeemCalls += 1;
          balance -= 2700;
          revision += 1;
          return jsonResponse({
            coupon: {
              id: 'lcpn-fo-400',
              status: 'ACTIVE',
              couponReference: { code: 'WIX-FO400', specification: { moneyOffAmount: 400 } },
            },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    // 5-pack buyer has SimDream rank 'captain' (4,200 pts plan tier), but Wix tier is 'First Officer' (2,700 pts -> ₪400)
    const first = await convertWixLoyaltyCreditsToCoupon({
      memberId: 'mem-a7',
      contactId: 'c-a7',
      scope: 'plan',
      idempotencyKey: 'test-key-11111111',
    });
    expect(first).toMatchObject({
      code: 'WIX-FO400',
      amountIls: 400,
      pointsSpent: 2700,
      remainingBalanceIls: 50,
    });
    expect(redeemCalls).toBe(1);

    // Retry with identical idempotencyKey fails with 409 WixLoyaltyDuplicateConversionError without calling Wix redeem again
    balance = 5000;
    await expect(
      convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-a7',
        contactId: 'c-a7',
        scope: 'plan',
        idempotencyKey: 'test-key-11111111',
      })
    ).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
    expect(redeemCalls).toBe(1);
  });

  it('Round-16 #1 & #20a: resolves live Wix tier.points (without tier.name) to first_officer and tolerates -30s clock skew on duplicate guard', async () => {
    stubManagedAppEnv();
    let balance = 4000;
    let revision = 2;
    const redeemBodies: Array<Record<string, unknown>> = [];
    let activeCoupons: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-r16-1', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [
              {
                id: 'acc-fo-pts',
                contactId: 'c-fo-pts',
                revision,
                tier: { id: 'tier-fo', points: 1800 },
                points: { balance, earned: 1800 },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-rewards/v1/rewards') {
          return jsonResponse(MOCK_WIX_REWARDS);
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonResponse({ loyaltyCoupons: activeCoupons });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons') {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          redeemBodies.push(body);
          const isPlan = body.rewardId === 'rwd-plan-800';
          balance -= isPlan ? 2700 : 1000;
          revision += 1;
          return jsonResponse({
            coupon: {
              id: isPlan ? 'lcpn-fo-plan' : 'lcpn-fo-flight',
              status: 'ACTIVE',
              couponReference: {
                code: isPlan ? 'WIX-FO-PLN' : 'WIX-FO-FLT',
                specification: { moneyOffAmount: isPlan ? 400 : 100 },
              },
            },
          });
        }
        return jsonResponse({ extendedBookings: [], orders: [] });
      })
    );

    expect(resolveLiveWixAccountRank({ tierPoints: 1800 })).toBe('first_officer');
    const snap = await resolveMemberCrewClubSnapshot({ id: 'mem-fo-pts', contactId: 'c-fo-pts' }, NOW);
    expect(snap.couponRank).toBe('first_officer');

    const flightRes = await convertWixLoyaltyCreditsToCoupon({
      memberId: 'mem-fo-pts',
      contactId: 'c-fo-pts',
      scope: 'flight',
      amountIls: 100,
      idempotencyKey: 'test-key-44444444',
    });
    expect(flightRes).toMatchObject({
      code: 'WIX-FO-FLT',
      amountIls: 100,
      pointsSpent: 1000,
      remainingBalanceIls: 3000,
    });

    const planRes = await convertWixLoyaltyCreditsToCoupon({
      memberId: 'mem-fo-pts',
      contactId: 'c-fo-pts',
      scope: 'plan',
      amountIls: 400,
      idempotencyKey: 'test-key-55555555',
    });
    expect(planRes).toMatchObject({
      code: 'WIX-FO-PLN',
      amountIls: 400,
      pointsSpent: 2700,
      remainingBalanceIls: 300,
    });
    expect(redeemBodies).toHaveLength(2);

    // #20a: Wix coupon timestamp 15s ahead of Worker clock still triggers duplicate guard (within -30s skew)
    balance = 2000;
    resetLoyaltyCouponIdempotencyForTests();
    activeCoupons = [
      {
        id: 'lcpn-skew',
        status: 'ACTIVE',
        rewardId: 'rwd-flight-200',
        createdDate: new Date(Date.now() + 15_000).toISOString(),
        couponReference: { code: 'WIX-SKEW' },
      },
    ];
    await expect(
      convertWixLoyaltyCreditsToCoupon({
        memberId: 'mem-fo-pts',
        contactId: 'c-fo-pts',
        scope: 'flight',
        amountIls: 100,
        idempotencyKey: 'test-key-66666666',
      })
    ).rejects.toBeInstanceOf(WixLoyaltyDuplicateConversionError);
  });
});

describe('Fixed-shekel Crew Club loyalty claims, pricing provider & coupon non-stacking', () => {
  const CAPTAIN_60 = wixServiceIdFor('pkg-captain-60')!;
  const PRO_60 = wixServiceIdFor('pkg-pro-60')!;
  const FOF_90 = wixServiceIdFor('pkg-fear-of-flying-90')!;
  const PROMO_45 = wixServiceIdFor('pkg-promo-45')!;

  it('issues and verifies fixed-shekel loyalty claims with mandatory identityKeys and optional holdId', async () => {
    const keys = await birthdayClaimIdentityKeys({ email: 'captain@example.com' }, SECRET);

    const tokenWithHold = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      discountIls: 150,
      holdId: 'hold-abc123',
      identityKeys: keys,
      secret: SECRET,
      now: NOW,
    });
    await expect(verifyPromotionClaim(tokenWithHold, SECRET, NOW)).resolves.toMatchObject({
      promoKind: 'loyalty',
      discountPercent: 0,
      discountIls: 150,
      holdId: 'hold-abc123',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      identityKeys: keys,
    });

    const tokenNoHold = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      discountIls: 25,
      identityKeys: keys,
      secret: SECRET,
      now: NOW,
    });
    const verifiedNoHold = await verifyPromotionClaim(tokenNoHold, SECRET, NOW);
    expect(verifiedNoHold?.discountIls).toBe(25);
    expect(verifiedNoHold?.holdId).toBeUndefined();
  });

  it('rejects unbound, out-of-range, mixed-percent, and cross-kind fixed-shekel claims', async () => {
    const keys = await birthdayClaimIdentityKeys({ email: 'captain@example.com' }, SECRET);
    const base = {
      promoKind: 'loyalty' as const,
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      secret: SECRET,
      now: NOW,
    };

    // Unbound fixed-shekel claim
    await expect(issuePromotionClaim({ ...base, discountIls: 100, identityKeys: [] })).rejects.toThrow(RangeError);
    await expect(issuePromotionClaim({ ...base, discountIls: 100, identityKeys: [''] })).rejects.toThrow(RangeError);

    // Out-of-bounds or non-integer discountIls
    await expect(issuePromotionClaim({ ...base, discountIls: 24, identityKeys: keys })).rejects.toThrow(RangeError);
    await expect(issuePromotionClaim({ ...base, discountIls: 5001, identityKeys: keys })).rejects.toThrow(RangeError);
    await expect(issuePromotionClaim({ ...base, discountIls: 50.5, identityKeys: keys })).rejects.toThrow(RangeError);

    // Non-zero discountPercent combined with discountIls
    await expect(
      issuePromotionClaim({
        ...base,
        discountIls: 100,
        discountPercent: 10 as 0,
        identityKeys: keys,
      } as unknown as IssuePromotionClaimInput)
    ).rejects.toThrow(RangeError);

    // Forged raw payloads: c/h on birthday or prepaid, or fixed-shekel loyalty with d!=0 or missing i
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
      const forged = await signRawPayloadForTests(payload, SECRET);
      await expect(verifyPromotionClaim(forged, SECRET, NOW)).resolves.toBeNull();
    }
  });

  it('prices fixed-shekel loyalty claims on recreational, PRO, and Fear of Flying packages while enforcing 30% peak and 50% off-peak caps', async () => {
    // Sun 2026-11-15 11:00 Israel (UTC+2 -> 09:00Z): off-peak (50% cap on ₪690 = ₪345)
    const offPeakClaim = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      discountIls: 300,
      holdId: 'hold-offpeak',
      identityContacts: [{ email: '  ' }, { email: 'captain@example.com', phone: '050-1234567' }],
      config: CONFIG,
      now: NOW,
    });
    expect(offPeakClaim.fieldId).toBe(CLAIM_FIELD_ID);
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z' } },
          additionalFields: [{ id: offPeakClaim.fieldId, value: offPeakClaim.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({
      ok: true,
      calculatedPrice: 390,
      birthdayApplied: false,
      discountApplied: true,
      discountPercent: 0,
      discountIls: 300,
      promoKind: 'loyalty',
    });

    // Over-cap off-peak claim (₪400 > REDEEM_MAX_SINGLE_FLIGHT_ILS ₪300 and 50% of ₪690 = ₪345) is clamped server-side to ₪300
    const overOffPeak = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      discountIls: 400,
      identityContacts: [{ email: 'captain@example.com' }],
      config: CONFIG,
      now: NOW,
    });
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z' } },
          additionalFields: [{ id: overOffPeak.fieldId, value: overOffPeak.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 390, discountApplied: true, discountIls: 300 });

    // pkg-grand-120 (₪1,200) off-peak 50% = ₪600 is also hard-capped server-side at REDEEM_MAX_SINGLE_FLIGHT_ILS (₪300)
    const GRAND_120 = wixServiceIdFor('pkg-grand-120')!;
    const grandOffPeak = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-grand-120',
      serviceId: GRAND_120,
      flightDate: '2026-11-15',
      discountIls: 600,
      identityContacts: [{ email: 'captain@example.com' }],
      config: CONFIG,
      now: NOW,
    });
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: { serviceId: GRAND_120, startDate: '2026-11-15T09:00:00.000Z' } },
          additionalFields: [{ id: grandOffPeak.fieldId, value: grandOffPeak.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 900, discountApplied: true, discountIls: 300 });

    // Wed 2026-11-18 19:00 Israel (UTC+2 -> 17:00Z): peak (30% cap on ₪690 = ₪207)
    const overPeak = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-18',
      discountIls: 300,
      identityContacts: [{ email: 'captain@example.com' }],
      config: CONFIG,
      now: NOW,
    });
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-18T17:00:00.000Z' } },
          additionalFields: [{ id: overPeak.fieldId, value: overPeak.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 483, discountApplied: true, discountIls: 207 });

    // Eligible PRO (pkg-pro-60, ₪950) & Fear of Flying (pkg-fear-of-flying-90, ₪690)
    const proClaim = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-pro-60',
      serviceId: PRO_60,
      flightDate: '2026-11-15',
      discountIls: 200,
      identityContacts: [{ email: 'captain@example.com' }],
      config: CONFIG,
      now: NOW,
    });
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: { serviceId: PRO_60, startDate: '2026-11-15T09:00:00.000Z' } },
          additionalFields: [{ id: proClaim.fieldId, value: proClaim.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 750, discountApplied: true, discountIls: 200, promoKind: 'loyalty' });

    const fofClaim = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-fear-of-flying-90',
      serviceId: FOF_90,
      flightDate: '2026-11-15',
      discountIls: 150,
      identityContacts: [{ email: 'captain@example.com' }],
      config: CONFIG,
      now: NOW,
    });
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: { serviceId: FOF_90, startDate: '2026-11-15T09:00:00.000Z' } },
          additionalFields: [{ id: fofClaim.fieldId, value: fofClaim.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toMatchObject({ ok: true, calculatedPrice: 540, discountApplied: true, discountIls: 150, promoKind: 'loyalty' });
  });

  it('refuses fixed-shekel loyalty claims on pkg-promo-45 and on mismatched or missing contactDetails', async () => {
    const promoClaim = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-promo-45',
      serviceId: PROMO_45,
      flightDate: '2026-11-15',
      discountIls: 100,
      identityContacts: [{ email: 'captain@example.com' }],
      config: CONFIG,
      now: NOW,
    });
    await expect(
      calculateWixBookingPrice(
        {
          bookedEntity: { slot: { serviceId: PROMO_45, startDate: '2026-11-15T09:00:00.000Z' } },
          additionalFields: [{ id: promoClaim.fieldId, value: promoClaim.token }],
          contactDetails: PILOT_CONTACT,
        },
        { config: CONFIG, now: NOW }
      )
    ).resolves.toEqual({
      ok: true,
      calculatedPrice: 490,
      birthdayApplied: false,
      discountApplied: false,
      discountPercent: 0,
      promoKind: 'loyalty',
    });

    const validClaim = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      discountIls: 100,
      identityContacts: [{ email: 'captain@example.com' }],
      config: CONFIG,
      now: NOW,
    });
    for (const contactDetails of [{ email: 'other@example.com' }, undefined]) {
      await expect(
        calculateWixBookingPrice(
          {
            bookedEntity: { slot: { serviceId: CAPTAIN_60, startDate: '2026-11-15T09:00:00.000Z' } },
            additionalFields: [{ id: validClaim.fieldId, value: validClaim.token }],
            ...(contactDetails ? { contactDetails } : {}),
          },
          { config: CONFIG, now: NOW }
        )
      ).resolves.toEqual({
        ok: true,
        calculatedPrice: 690,
        birthdayApplied: false,
        discountApplied: false,
        discountPercent: 0,
        promoKind: 'loyalty',
      });
    }
  });

  it('blocks stacking a Wix promo coupon on top of a line item carrying a loyalty claim', async () => {
    const claim = await issueWixLoyaltyPricingClaimToken({
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60,
      flightDate: '2026-11-15',
      discountIls: 100,
      identityContacts: [{ email: 'captain@example.com' }],
      config: CONFIG,
      now: NOW,
    });

    const stacked = evaluateBirthdayCouponViolations(
      {
        validationInfo: {
          cart: {
            appliedDiscounts: [{ discountType: 'COUPON', coupon: { code: 'CREW-ABCDEFGH' } }],
            lineItems: [
              {
                catalogReference: {
                  options: {
                    bookingAdditionalFields: [{ id: CLAIM_FIELD_ID, value: claim.token }],
                  },
                },
              },
            ],
          },
        },
      },
      { claimFieldId: CLAIM_FIELD_ID }
    );
    expect(stacked.violations).toEqual([
      {
        severity: 'ERROR',
        target: { other: { name: 'OTHER_DEFAULT' } },
        description: BIRTHDAY_COUPON_STACKING_VIOLATION_DESCRIPTION,
      },
    ]);

    const noCoupon = evaluateBirthdayCouponViolations(
      {
        validationInfo: {
          cart: {
            lineItems: [{ additionalFields: [{ id: CLAIM_FIELD_ID, value: claim.token }] }],
          },
        },
      },
      { claimFieldId: CLAIM_FIELD_ID }
    );
    expect(noCoupon.violations).toEqual([]);
  });
});

describe('lib/loyalty/member-copy', () => {
  const LOCALES: readonly Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

  it('ships complete non-empty member copy (including convertPlanCta) across all 7 languages and falls back to English', async () => {
    for (const lang of LOCALES) {
      const copy = await loadCrewClubMemberCopy(lang);
      const leaves = collectStrings(copy, lang);
      expect(leaves.length).toBeGreaterThan(20);
      expect(leaves.filter(([, text]) => text.trim() === '')).toEqual([]);
      expect(copy.dashboard.convertPlanCta.trim().length, `${lang}.dashboard.convertPlanCta`).toBeGreaterThan(0);
      expect(copy.dashboard.convertPlanCta, `${lang}.dashboard.convertPlanCta placeholder`).toContain('{amount}');
      expect(copy.dashboard.convertTierCta, `${lang}.dashboard.convertTierCta placeholder`).toContain('{amount}');
    }
    expect(await loadCrewClubMemberCopy('xx' as Language)).toEqual(CREW_CLUB_MEMBER_COPY_EN);
  });
});

describe('lib/booking/client/wix-loyalty-claim', () => {
  const BASE_INPUT = {
    packageId: 'pkg-captain-60',
    flightDate: '2026-11-15',
    startTime: '11:00',
    redeemIls: 150,
    pilotEmail: ' Captain@Example.com ',
    pilotPhone: ' 050-1234567 ',
  };

  it('posts normalized contact details with Bearer token and returns signed claim result', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID, token: 'signed.token', discountIls: 150 })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await requestWixLoyaltyPricingClaim(BASE_INPUT, 'member-access-token', 'Redemption failed');
    expect(result).toEqual({ fieldId: CLAIM_FIELD_ID, token: 'signed.token', discountIls: 150 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/wix/loyalty/claim',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer member-access-token',
        },
        body: JSON.stringify({
          packageId: 'pkg-captain-60',
          flightDate: '2026-11-15',
          startTime: '11:00',
          redeemIls: 150,
          email: 'captain@example.com',
          phone: '050-1234567',
        }),
      })
    );

    // Omits phone when blank/absent and returns null on { applied: false }
    const noPhoneFetch = vi.fn(async (_input: string, _init?: RequestInit) => jsonResponse({ applied: false }));
    vi.stubGlobal('fetch', noPhoneFetch);
    const notApplied = await requestWixLoyaltyPricingClaim(
      { ...BASE_INPUT, pilotPhone: '   ' },
      'member-access-token',
      'Redemption failed'
    );
    expect(notApplied).toBeNull();
    const sentBody = JSON.parse(String(noPhoneFetch.mock.calls[0]?.[1]?.body)) as Record<string, unknown>;
    expect(sentBody).not.toHaveProperty('phone');
  });

  it('rejects invalid pilot email locally and throws fallbackError on HTTP or malformed responses', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      requestWixLoyaltyPricingClaim({ ...BASE_INPUT, pilotEmail: 'not-an-email' }, 'tok', 'Fallback')
    ).rejects.toBeInstanceOf(WixBirthdayClaimContactError);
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

  it('reuses a cached claim for identical inputs within 5 minutes and busts on TTL, changed inputs, or clearWixLoyaltyClaimCache()', async () => {
    let nowMs = Date.parse('2026-11-15T10:00:00.000Z');
    vi.spyOn(Date, 'now').mockImplementation(() => nowMs);

    let callSeq = 0;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      callSeq += 1;
      const body = JSON.parse(String(init?.body)) as { redeemIls?: number; upgradeId?: string };
      return jsonResponse({
        applied: true,
        fieldId: CLAIM_FIELD_ID,
        token: `signed.token.${callSeq}`,
        discountIls: body.upgradeId === 'extra_jumpseat' ? 90 : (body.redeemIls ?? 150),
        ...(body.upgradeId ? { upgradeId: body.upgradeId, creditsChargedIls: 60 } : {}),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    // 1. Repeated identical calls (and equivalent email casing/whitespace) reuse the cached claim -> 1 fetch
    const first = await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback');
    const second = await requestWixLoyaltyPricingClaim(
      { ...BASE_INPUT, pilotEmail: 'captain@example.com', pilotPhone: '050-1234567' },
      'tok',
      'Fallback'
    );
    expect(first).toEqual(second);
    expect(first?.token).toBe('signed.token.1');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // 2. Changed input (redeemIls) busts the cache key -> 2nd fetch
    const changedAmount = await requestWixLoyaltyPricingClaim({ ...BASE_INPUT, redeemIls: 200 }, 'tok', 'Fallback');
    expect(changedAmount?.token).toBe('signed.token.2');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // 3. Upgrade claim with selectedAddonIds forwards selectedAddonIds and normalizes addon order in cache key
    const upgA = await requestWixLoyaltyPricingClaim(
      {
        packageId: 'pkg-captain-60',
        flightDate: '2026-11-15',
        startTime: '11:00',
        upgradeId: 'extra_jumpseat',
        selectedAddonIds: ['addon-extra-seat', 'addon-cold-dark'],
        pilotEmail: 'captain@example.com',
        pilotPhone: '050-1234567',
      },
      'tok',
      'Fallback'
    );
    const upgB = await requestWixLoyaltyPricingClaim(
      {
        packageId: 'pkg-captain-60',
        flightDate: '2026-11-15',
        startTime: '11:00',
        upgradeId: 'extra_jumpseat',
        selectedAddonIds: ['addon-cold-dark', 'addon-extra-seat'],
        pilotEmail: 'captain@example.com',
        pilotPhone: '050-1234567',
      },
      'tok',
      'Fallback'
    );
    expect(upgA).toEqual(upgB);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const sentUpgBody = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body)) as Record<string, unknown>;
    expect(sentUpgBody.selectedAddonIds).toEqual(['addon-extra-seat', 'addon-cold-dark']);

    // Different selectedAddonIds busts the cache
    const upgDifferentAddons = await requestWixLoyaltyPricingClaim(
      {
        packageId: 'pkg-captain-60',
        flightDate: '2026-11-15',
        startTime: '11:00',
        upgradeId: 'extra_jumpseat',
        selectedAddonIds: ['addon-extra-seat'],
        pilotEmail: 'captain@example.com',
        pilotPhone: '050-1234567',
      },
      'tok',
      'Fallback'
    );
    expect(upgDifferentAddons?.token).toBe('signed.token.4');
    expect(fetchMock).toHaveBeenCalledTimes(4);

    // 4. Explicit clearWixLoyaltyClaimCache() forces a fresh fetch
    clearWixLoyaltyClaimCache();
    const afterClear = await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback');
    expect(afterClear?.token).toBe('signed.token.5');
    expect(fetchMock).toHaveBeenCalledTimes(5);

    // 5. Advancing past the 5-minute TTL (LOYALTY_CLAIM_REUSE_MS) expires the entry
    nowMs += LOYALTY_CLAIM_REUSE_MS;
    const afterTtl = await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback');
    expect(afterTtl?.token).toBe('signed.token.6');
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('does not cache HTTP errors, network rejections, or { applied: false } responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'temporary' }, 503))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(jsonResponse({ applied: false }))
      .mockResolvedValueOnce(
        jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID, token: 'recovered.token', discountIls: 150 })
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg')).rejects.toThrow('Fallback msg');
    await expect(requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg')).rejects.toThrow('offline');
    await expect(requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg')).resolves.toBeNull();

    // Subsequent call after errors and { applied: false } still hits fetch and caches the valid result
    const ok = await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg');
    expect(ok).toEqual({ fieldId: CLAIM_FIELD_ID, token: 'recovered.token', discountIls: 150 });
    expect(fetchMock).toHaveBeenCalledTimes(4);

    // Now the valid result IS cached
    const cached = await requestWixLoyaltyPricingClaim(BASE_INPUT, 'tok', 'Fallback msg');
    expect(cached).toEqual(ok);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
