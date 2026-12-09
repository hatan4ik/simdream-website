import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkGuestLoyaltyBenefits } from '@/lib/wix/loyalty-guest-benefits';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';

const MANAGED_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
};

const NOW = new Date('2026-11-15T12:00:00.000Z');

function stubManagedEnv() {
  for (const [k, v] of Object.entries(MANAGED_ENV)) vi.stubEnv(k, v);
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

beforeEach(() => {
  resetManagedWixAppAuthForTests();
});

afterEach(() => {
  resetManagedWixAppAuthForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lib/wix/loyalty-guest-benefits (checkGuestLoyaltyBenefits)', () => {
  it('returns empty benefits without calling Wix when both email and phone are blank', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await checkGuestLoyaltyBenefits({ email: '  ', phone: '' }, NOW)).toEqual({
      hasBenefits: false,
      benefitKinds: [],
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('detects points, active vouchers, and rank_perks in <= 3 bounded Wix calls without Pricing Plans, Bookings, or PII leaks', async () => {
    stubManagedEnv();
    const contactFilters: Array<Record<string, unknown>> = [];
    const calledUrls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calledUrls.push(url);
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-gb', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') {
          const body = JSON.parse(String(init?.body)) as { query: { filter: Record<string, unknown> } };
          contactFilters.push(body.query.filter);
          return jsonRes({ contacts: [{ id: 'c-email-1' }] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({
            loyaltyAccounts: [{ id: 'acc-1', contactId: 'c-email-1', tier: { name: 'First Officer' }, points: { balance: 690, earned: 1690 } }],
          });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonRes({
            loyaltyCoupons: [
              { id: 'lc-used', status: 'APPLIED', couponReference: { code: 'SECRET-USED' } },
              { id: 'lc-active', status: 'ACTIVE', couponReference: { code: 'SECRET-LIVE' } },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await checkGuestLoyaltyBenefits({ email: '  Pilot@Example.COM ', phone: '050-123-4567' }, NOW);
    expect(res).toEqual({
      hasBenefits: true,
      benefitKinds: ['points', 'vouchers', 'rank_perks'],
    });
    expect(Object.keys(res).sort()).toEqual(['benefitKinds', 'hasBenefits']);
    expect(JSON.stringify(res)).not.toContain('SECRET-LIVE');
    expect(JSON.stringify(res)).not.toContain('c-email-1');
    expect(JSON.stringify(res)).not.toContain('690');
    // Email matched the primary contact -> phone query was skipped, and zero Pricing Plans / Bookings / Transactions calls!
    expect(contactFilters).toEqual([{ 'info.emails.email': { $eq: 'pilot@example.com' } }]);
    const apiUrls = calledUrls.filter((u) => !u.endsWith('/oauth2/token'));
    expect(apiUrls).toHaveLength(3);
    expect(apiUrls.some((u) => u.includes('pricing-plans') || u.includes('extended-bookings') || u.includes('loyalty-transactions'))).toBe(false);
  });

  it('falls back to Israeli E.164 phone lookup, derives rank_perks from points.earned >= 1500 when balance is 0, and ignores non-ACTIVE vouchers', async () => {
    stubManagedEnv();
    const contactFilters: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-rank', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') {
          const body = JSON.parse(String(init?.body)) as { query: { filter: Record<string, unknown> } };
          contactFilters.push(body.query.filter);
          return jsonRes({ contacts: [{ id: 'c-vet' }] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-vet', contactId: 'c-vet', points: { balance: 0, earned: 1500 } }] });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonRes({
            loyaltyCoupons: [{ id: 'lc-arch', status: 'ARCHIVED', couponReference: { code: 'OLD' } }],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    expect(await checkGuestLoyaltyBenefits({ phone: '050-123-4567' }, NOW)).toEqual({
      hasBenefits: true,
      benefitKinds: ['rank_perks'],
    });
    expect(contactFilters).toEqual([{ 'info.phones.e164Phone': { $eq: '+972501234567' } }]);

    // Round-16 #1: resolves live Wix tier.points (without tier.name) to rank_perks even when points.balance & earned are 0
    resetManagedWixAppAuthForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-tier-pts', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') return jsonRes({ contacts: [{ id: 'c-tier-pts' }] });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({
            loyaltyAccounts: [{ id: 'acc-tp', contactId: 'c-tier-pts', tier: { id: 'tier-fo', points: 1800 }, points: { balance: 0, earned: 0 } }],
          });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') return jsonRes({ loyaltyCoupons: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await checkGuestLoyaltyBenefits({ email: 'tierpts@example.com' }, NOW)).toEqual({
      hasBenefits: true,
      benefitKinds: ['rank_perks'],
    });
  });

  it('caps matched contacts at 1 primary contact (never scans Pricing Plans) and fails soft on upstream errors or missing credentials', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    expect(await checkGuestLoyaltyBenefits({ email: 'pilot@example.com' }, NOW)).toEqual({
      hasBenefits: false,
      benefitKinds: [],
    });

    stubManagedEnv();
    const queriedContactIds: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-cap', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') {
          return jsonRes({ contacts: [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }, { id: 'c4' }, { id: 'c5' }] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: { contactId: { $eq: string } } } };
          queriedContactIds.push(body.query.filter.contactId.$eq);
          return jsonRes({ loyaltyAccounts: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await checkGuestLoyaltyBenefits({ email: 'many@example.com' }, NOW)).toEqual({
      hasBenefits: false,
      benefitKinds: [],
    });
    expect(queriedContactIds).toEqual(['c1']);

    // Network throw -> fail soft
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    expect(await checkGuestLoyaltyBenefits({ email: 'err@example.com' }, NOW)).toEqual({
      hasBenefits: false,
      benefitKinds: [],
    });
  });
});
