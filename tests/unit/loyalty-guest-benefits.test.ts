import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import { checkGuestLoyaltyBenefits } from '@/lib/wix/loyalty-guest-benefits';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';

const MANAGED_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
};

const NOW = new Date('2026-11-15T12:00:00.000Z');
const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;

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

  it('detects points, active vouchers, and rank_perks across email and Israeli E.164 phone matches without leaking PII or amounts', async () => {
    stubManagedEnv();
    const contactFilters: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-gb', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') {
          const body = JSON.parse(String(init?.body)) as { query: { filter: Record<string, unknown> } };
          contactFilters.push(body.query.filter);
          if ('info.emails.email' in body.query.filter) {
            return jsonRes({ contacts: [{ id: 'c-email-1' }] });
          }
          if ('info.phones.e164Phone' in body.query.filter) {
            return jsonRes({ contacts: [{ id: 'c-phone-2' }] });
          }
          return jsonRes({ contacts: [] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: { contactId: { $eq: string } } } };
          const cid = body.query.filter.contactId.$eq;
          if (cid === 'c-email-1') {
            return jsonRes({
              loyaltyAccounts: [{ id: 'acc-1', contactId: cid, points: { balance: 690, earned: 690 } }],
            });
          }
          return jsonRes({
            loyaltyAccounts: [{ id: 'acc-2', contactId: cid, tier: { name: 'First Officer' }, points: { balance: 0, earned: 1500 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonRes({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          const body = JSON.parse(String(init?.body)) as { query: { filter: { accountId: { $eq: string } } } };
          if (body.query.filter.accountId.$eq === 'acc-1') {
            return jsonRes({
              loyaltyCoupons: [
                { id: 'lc-used', status: 'APPLIED', couponReference: { code: 'SECRET-USED' } },
                { id: 'lc-active', status: 'ACTIVE', couponReference: { code: 'SECRET-LIVE' } },
              ],
            });
          }
          return jsonRes({ loyaltyCoupons: [] });
        }
        if (url.includes('/extended-bookings/query')) return jsonRes({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) return jsonRes({ orders: [] });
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
    expect(contactFilters).toEqual([
      { 'info.emails.email': { $eq: 'pilot@example.com' } },
      { 'info.phones.e164Phone': { $eq: '+972501234567' } },
    ]);
  });

  it('detects rank_perks from 24m completed flights even when balance is 0 and ignores non-ACTIVE vouchers', async () => {
    stubManagedEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonRes({ access_token: 'tok-rank', expires_in: 3600 });
        if (url === 'https://www.wixapis.com/contacts/v4/contacts/query') {
          return jsonRes({ contacts: [{ id: 'c-vet' }] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonRes({ loyaltyAccounts: [{ id: 'acc-vet', contactId: 'c-vet', points: { balance: 0 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonRes({ loyaltyTransactions: [] });
        }
        if (url === 'https://www.wixapis.com/loyalty-coupons/v1/coupons/query') {
          return jsonRes({
            loyaltyCoupons: [{ id: 'lc-arch', status: 'ARCHIVED', couponReference: { code: 'OLD' } }],
          });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonRes({
            extendedBookings: [
              { booking: { status: 'CONFIRMED', startDate: '2026-08-01T10:00:00Z', endDate: '2026-08-01T11:00:00Z', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } } } },
              { booking: { status: 'CONFIRMED', startDate: '2026-09-01T10:00:00Z', endDate: '2026-09-01T11:00:00Z', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } } } },
            ],
          });
        }
        if (url.includes('/pricing-plans/v2/orders?')) return jsonRes({ orders: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    expect(await checkGuestLoyaltyBenefits({ email: 'vet@example.com' }, NOW)).toEqual({
      hasBenefits: true,
      benefitKinds: ['rank_perks'],
    });
  });

  it('caps matched contacts at 3 and fails soft on upstream errors or missing credentials', async () => {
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
        if (url.includes('/extended-bookings/query')) return jsonRes({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) return jsonRes({ orders: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await checkGuestLoyaltyBenefits({ email: 'many@example.com' }, NOW)).toEqual({
      hasBenefits: false,
      benefitKinds: [],
    });
    expect(queriedContactIds).toEqual(['c1', 'c2', 'c3']);

    // Network throw -> fail soft
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    expect(await checkGuestLoyaltyBenefits({ email: 'err@example.com' }, NOW)).toEqual({
      hasBenefits: false,
      benefitKinds: [],
    });
  });
});
