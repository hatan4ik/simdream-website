import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportSPKI, generateKeyPair, SignJWT } from 'jose';
import {
  issuePromotionClaim,
  verifyPromotionClaim,
  verifyPromotionClaimForSettlement,
} from '@/lib/wix/birthday-pricing-claim';
import { WIX_GIFT_CARD_PRODUCT_ID, wixServiceIdFor } from '@/lib/wix/catalog';
import {
  computeCrewClubRankState,
  createWixLoyaltyAccount,
  getOrCreateWixLoyaltyAccountByContactId,
  resolveMemberCrewClubSnapshot,
  WixLoyaltyUpstreamError,
  type WixLoyaltyAccountSummary,
  type WixLoyaltyTransaction,
} from '@/lib/wix/loyalty';
import {
  getWixLoyaltyClaimFieldId,
  getWixLoyaltyCliWebhookSecret,
  getWixLoyaltyCronSecret,
  getWixLoyaltyWebhookConfig,
  WIX_LOYALTY_CRON_SECRET_ENV,
  WIX_LOYALTY_WEBHOOK_APP_ID_ENV,
  WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV,
} from '@/lib/wix/loyalty-config';
import {
  ensureWixLoyaltyAccountRevision,
  extractResolvedHoldIds,
  formatLoyaltyHoldDescription,
  LOYALTY_HOLD_TTL_MS,
  parseLoyaltyHoldTransaction,
  reconcileExpiredLoyaltyHolds,
} from '@/lib/wix/loyalty-hold-reconcile';
import {
  fetchMember24mRankHistory,
  isBookingPaidWithPlan,
  resolveExtendedBookingPaidPriceIls,
} from '@/lib/wix/loyalty-rank-history';
import {
  reverseOrderLoyalty,
  settlePaidOrderLoyalty,
} from '@/lib/wix/loyalty-settlement';
import {
  verifyWixLoyaltyWebhookEvent,
  verifyWixLoyaltyWebhookRequest,
  type WixOrderWebhookEvent,
} from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';

const MANAGED_APP_ENV = {
  WIX_CLIENT_ID: 'managed-client-id',
  WIX_CLIENT_SECRET: 'managed-client-secret',
  WIX_CLIENT_INSTANCE_ID: 'managed-instance-id',
};

const APP_ID = '66666666-7777-4888-9999-aaaaaaaaaaaa';
const FALLBACK_APP_ID = '11111111-2222-4333-8444-555555555555';
const CLAIM_FIELD_ID = '22222222-3333-4444-8555-666666666666';
const CLAIM_SECRET = 'crew-club-settlement-hmac-secret-at-least-32-bytes-long';
const NOW = new Date('2026-11-15T12:00:00.000Z');
const NOW_SEC = Math.floor(NOW.getTime() / 1_000);

const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;
const ULTIMATE_90_SERVICE_ID = wixServiceIdFor('pkg-ultimate-90')!;
const PROMO_45_SERVICE_ID = wixServiceIdFor('pkg-promo-45')!;
const CORPORATE_SERVICE_ID = wixServiceIdFor('pkg-corporate-crm')!;

let primaryPrivateKey: CryptoKey;
let primaryPublicPem: string;
let wrongPrivateKey: CryptoKey;

beforeAll(async () => {
  const [primary, wrong] = await Promise.all([generateKeyPair('RS256'), generateKeyPair('RS256')]);
  primaryPrivateKey = primary.privateKey;
  primaryPublicPem = await exportSPKI(primary.publicKey);
  wrongPrivateKey = wrong.privateKey;
});

function stubManagedAppEnv() {
  for (const [k, v] of Object.entries(MANAGED_APP_ENV)) vi.stubEnv(k, v);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function signWebhookJwt(
  payload: Record<string, unknown>,
  options: {
    privateKey?: CryptoKey;
    aud?: string;
    iss?: string;
    iat?: number | null;
    exp?: number | null;
  } = {}
): Promise<string> {
  const jwt = new SignJWT(payload).setProtectedHeader({ alg: 'RS256', typ: 'JWT' });
  jwt.setAudience(options.aud ?? APP_ID);
  jwt.setIssuer(options.iss ?? 'wix.com');
  if (options.iat !== null) jwt.setIssuedAt(options.iat ?? NOW_SEC - 5);
  if (options.exp !== null) jwt.setExpirationTime(options.exp ?? NOW_SEC + 300);
  return jwt.sign(options.privateKey ?? primaryPrivateKey);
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

describe('lib/wix/loyalty-config (Phase 1.5 webhook & cron settings)', () => {
  const SAMPLE_PEM = '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A\n-----END PUBLIC KEY-----';
  const FALLBACK_PEM = '-----BEGIN PUBLIC KEY-----\nFALLBACKKEY\n-----END PUBLIC KEY-----';

  it('prefers dedicated webhook env vars and falls back to pricing-provider vars', () => {
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, `  ${APP_ID}  `);
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV, `  ${SAMPLE_PEM}  `);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', FALLBACK_APP_ID);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', FALLBACK_PEM);

    expect(getWixLoyaltyWebhookConfig()).toEqual({ appId: APP_ID, publicKey: SAMPLE_PEM });

    // Unset dedicated -> falls back to birthday pricing provider vars
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, '');
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV, '   ');
    expect(getWixLoyaltyWebhookConfig()).toEqual({ appId: FALLBACK_APP_ID, publicKey: FALLBACK_PEM });
  });

  it('fails closed when webhook appId or PEM is missing or malformed', () => {
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, '');
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', '');
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', '');
    expect(getWixLoyaltyWebhookConfig()).toBeNull();

    // Missing public key
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, APP_ID);
    expect(getWixLoyaltyWebhookConfig()).toBeNull();

    // Invalid UUID
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, 'not-a-valid-uuid');
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV, SAMPLE_PEM);
    expect(getWixLoyaltyWebhookConfig()).toBeNull();

    // Invalid PEM (no BEGIN PUBLIC KEY header)
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, APP_ID);
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV, 'raw-not-a-pem-key');
    expect(getWixLoyaltyWebhookConfig()).toBeNull();
  });

  it('enforces >=32 UTF-8 byte minimum for WIX_LOYALTY_CRON_SECRET', () => {
    vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, '');
    expect(getWixLoyaltyCronSecret()).toBeNull();

    vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, 'a'.repeat(31));
    expect(getWixLoyaltyCronSecret()).toBeNull();

    const valid32 = 'b'.repeat(32);
    vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, `  ${valid32}  `);
    expect(getWixLoyaltyCronSecret()).toBe(valid32);

    // 16 two-byte UTF-8 characters = 32 bytes
    const utf8Secret = 'ש'.repeat(16);
    vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, utf8Secret);
    expect(getWixLoyaltyCronSecret()).toBe(utf8Secret);
  });
});

describe('verifyPromotionClaimForSettlement', () => {
  it('verifies expired-TTL valid HMAC claims (loyalty & birthday) while rejecting tampered or malformed tokens', async () => {
    const issuedAt = new Date('2026-01-01T10:00:00.000Z');
    const loyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-01-10',
      discountIls: 150,
      holdId: 'hold-abc-123',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: issuedAt,
      ttlSeconds: 60,
    });

    const birthdayToken = await issuePromotionClaim({
      promoKind: 'birthday',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-01-10',
      birthdayMonth: 1,
      birthdayDay: 10,
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: issuedAt,
      ttlSeconds: 60,
    });

    // Standard checkout verifier rejects expired claims
    expect(await verifyPromotionClaim(loyaltyToken, CLAIM_SECRET, NOW)).toBeNull();
    expect(await verifyPromotionClaim(birthdayToken, CLAIM_SECRET, NOW)).toBeNull();

    // Settlement verifier ignores TTL expiry while still checking HMAC & schema
    expect(await verifyPromotionClaimForSettlement(loyaltyToken, CLAIM_SECRET)).toMatchObject({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      discountIls: 150,
      holdId: 'hold-abc-123',
      discountPercent: 0,
    });
    expect(await verifyPromotionClaimForSettlement(birthdayToken, CLAIM_SECRET)).toMatchObject({
      promoKind: 'birthday',
      packageId: 'pkg-captain-60',
      discountPercent: 15,
      birthdayMonthDay: '01-10',
    });

    // Tampered signature, tampered payload, wrong secret, and malformed tokens fail closed
    const [encPayload, encSig] = loyaltyToken.split('.');
    const flippedSig = (encSig![0] === 'A' ? 'B' : 'A') + encSig!.slice(1);
    expect(await verifyPromotionClaimForSettlement(`${encPayload}.${flippedSig}`, CLAIM_SECRET)).toBeNull();
    expect(
      await verifyPromotionClaimForSettlement(loyaltyToken, 'another-secret-that-is-also-at-least-thirty-two-bytes')
    ).toBeNull();
    expect(await verifyPromotionClaimForSettlement('not-even-two-parts', CLAIM_SECRET)).toBeNull();
    expect(await verifyPromotionClaimForSettlement('a.b.c', CLAIM_SECRET)).toBeNull();
    expect(await verifyPromotionClaimForSettlement('!!!.???', CLAIM_SECRET)).toBeNull();
    expect(await verifyPromotionClaimForSettlement('e30.AAAA', CLAIM_SECRET)).toBeNull();
  });
});

describe('lib/wix/loyalty-rank-history', () => {
  it('returns empty history for blank contactId without making network calls', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchMember24mRankHistory('   ', NOW)).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 0,
      hasFivePackTrack: false,
      hasTenPackTrack: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('aggregates completed non-corporate bookings and ACTIVE/ENDED 5-pack & 10-pack Pricing Plans orders with 401 retry', async () => {
    stubManagedAppEnv();
    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', 'wix-plan-5x60');

    let plansCalls = 0;
    let tokenCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) {
          tokenCalls += 1;
          return jsonResponse({ access_token: `tok-${tokenCalls}`, expires_in: 3600 });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              // Eligible completed Captain 60 (₪690)
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-09-01T10:00:00Z',
                  endDate: '2026-09-01T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              // Eligible completed Ultimate 90 without endDate (falls back to startDate, ₪850)
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-06-15T10:00:00Z',
                  bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID } },
                },
              },
              // Excluded: future booking
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-12-01T10:00:00Z',
                  endDate: '2026-12-01T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              // Excluded: corporate package
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-05-01T10:00:00Z',
                  endDate: '2026-05-01T14:00:00Z',
                  bookedEntity: { slot: { serviceId: CORPORATE_SERVICE_ID } },
                },
              },
              // Excluded: older than 24m
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2024-01-01T10:00:00Z',
                  endDate: '2024-01-01T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              // Excluded: canceled, invalid date, unmapped service
              {
                booking: {
                  status: 'CANCELED',
                  startDate: '2026-08-01T10:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: 'invalid-date',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-08-10T10:00:00Z',
                  bookedEntity: { slot: { serviceId: 'unknown-service-id' } },
                },
              },
              { invalidEntry: true },
            ],
          });
        }
        if (url.includes('/pricing-plans/v2/orders?')) {
          plansCalls += 1;
          if (plansCalls === 1) return jsonResponse({ error: 'expired' }, 401);
          return jsonResponse({
            orders: [
              // Matched by planId -> 5x60 (ACTIVE), price from subtotal object
              {
                planId: 'wix-plan-5x60',
                status: 'ACTIVE',
                buyer: { contactId: 'contact-rank-1' },
                createdDate: '2026-08-01T10:00:00Z',
                priceDetails: { subtotal: { amount: '2750' } },
              },
              // Matched by planName (ENDED) -> 10x90, falls back to matched pass priceIls (5950)
              {
                planName: 'Captains Course 10 × 90 min',
                status: 'ENDED',
                buyer: { contactId: 'contact-rank-1' },
                _createdDate: '2026-03-01T10:00:00Z',
                priceDetails: { subtotal: { amount: 0 }, total: 'not-num' },
              },
              // Excluded: different buyer contactId
              {
                planId: 'wix-plan-5x60',
                status: 'ACTIVE',
                buyer: { contactId: 'other-contact' },
                createdDate: '2026-08-15T10:00:00Z',
                planPrice: 2750,
              },
              // Excluded: CANCELED status
              {
                planId: 'wix-plan-5x60',
                status: 'CANCELED',
                buyer: { contactId: 'contact-rank-1' },
                createdDate: '2026-07-01T10:00:00Z',
                planPrice: 2750,
              },
              // Excluded: older than 24m
              {
                planName: 'Flight Foundations 5x60',
                status: 'ENDED',
                buyer: { contactId: 'contact-rank-1' },
                createdDate: '2023-01-01T10:00:00Z',
                planPrice: 2750,
              },
              // Excluded: future date
              {
                planName: 'Flight Foundations 5x60',
                status: 'ACTIVE',
                buyer: { contactId: 'contact-rank-1' },
                createdDate: '2027-01-01T10:00:00Z',
                planPrice: 2750,
              },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const history = await fetchMember24mRankHistory('contact-rank-1', NOW, { memberId: 'mem-rank-1' });
    expect(plansCalls).toBe(2);
    expect(history).toEqual({
      qualifyingFlights24m: 2,
      qualifyingSpendIls24m: 690 + 850 + 2750 + 5950,
      hasFivePackTrack: true,
      hasTenPackTrack: true,
    });
  });

  it('matches pricing plans by price fallback, PRO audience name, and custom session-name inference', async () => {
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-plan', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) {
          return jsonResponse({
            orders: [
              // Matched via explicit priceDetails.total -> advanced-captain-5x90 (3390)
              { status: 'ACTIVE', buyer: { contactId: 'contact-plans' }, priceDetails: { total: 3390 } },
              // Matched via PRO planName (pro-interview-5x60)
              { status: 'ACTIVE', buyer: { contactId: 'contact-plans' }, planName: 'Interview Prep 5x60 PRO', planPrice: '4100' },
              // Fallback to inferSessionsFromName (10-pack) with no catalog match
              { status: 'ENDED', buyer: { memberId: 'contact-plans' }, planName: 'VIP 10-pack special', planPrice: 5000 },
              // Fallback to inferSessionsFromName (5-pack) with no catalog match
              { status: 'ACTIVE', buyer: { contactId: 'contact-plans' }, planName: 'Custom 5 flights', planPrice: 2000 },
              // Unrecognized name and unmapped price -> spend still counted, neither shortcut
              { status: 'ACTIVE', buyer: { contactId: 'contact-plans' }, planName: 'Intro 3 sessions', planPrice: 999 },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const history = await fetchMember24mRankHistory('contact-plans', NOW, { memberId: 'mem-plans' });
    expect(history).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 3390 + 4100 + 5000 + 2000 + 999,
      hasFivePackTrack: true,
      hasTenPackTrack: true,
    });
  });

  it('degrades gracefully when bookings upstream throws, plans upstream returns 500/throws, or credentials are absent', async () => {
    // Missing credentials -> bookings reader throws, plans returns null
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    expect(await fetchMember24mRankHistory('contact-nocreds', NOW)).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 0,
      hasFivePackTrack: false,
      hasTenPackTrack: false,
    });

    // Bookings throws, plans succeeds -> keeps plans data
    stubManagedAppEnv();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-part', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) throw new Error('bookings network down');
        if (url.includes('/pricing-plans/v2/orders?')) {
          return jsonResponse({
            orders: [{ status: 'ACTIVE', buyer: { contactId: 'contact-partial' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await fetchMember24mRankHistory('contact-partial', NOW, { memberId: 'mem-partial' })).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 2750,
      hasFivePackTrack: true,
      hasTenPackTrack: false,
    });

    // Plans returns HTTP 500, then throws -> graceful zero
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-500', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ error: 'plans down' }, 500);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await fetchMember24mRankHistory('contact-500', NOW, { memberId: 'mem-500' })).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 0,
      hasFivePackTrack: false,
      hasTenPackTrack: false,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-throw', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) throw new Error('plans socket reset');
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await fetchMember24mRankHistory('contact-throw', NOW, { memberId: 'mem-throw' })).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 0,
      hasFivePackTrack: false,
      hasTenPackTrack: false,
    });
  });
});

describe('lib/wix/loyalty-hold-reconcile', () => {
  it('formats, parses, and extracts resolved hold IDs accurately', () => {
    const desc = formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold_99');
    expect(desc).toBe('Crew Club checkout hold (pkg-captain-60 2026-11-20) [hold:hold_99]');

    expect(
      parseLoyaltyHoldTransaction({
        id: 't1',
        type: 'ADJUST',
        amountIls: -120,
        description: `  ${desc}  `,
        createdAt: '2026-11-15T10:00:00Z',
      })
    ).toEqual({
      holdId: 'hold_99',
      packageId: 'pkg-captain-60',
      flightDate: '2026-11-20',
      amountIls: 120,
    });

    // Rejects positive, zero, non-finite, and unrelated descriptions
    expect(
      parseLoyaltyHoldTransaction({ id: 't2', type: 'ADJUST', amountIls: 120, description: desc, createdAt: '' })
    ).toBeNull();
    expect(
      parseLoyaltyHoldTransaction({ id: 't3', type: 'ADJUST', amountIls: 0, description: desc, createdAt: '' })
    ).toBeNull();
    expect(
      parseLoyaltyHoldTransaction({ id: 't4', type: 'ADJUST', amountIls: Number.NaN, description: desc, createdAt: '' })
    ).toBeNull();
    expect(
      parseLoyaltyHoldTransaction({ id: 't5', type: 'ADJUST', amountIls: -50, description: 'Other adjustment', createdAt: '' })
    ).toBeNull();

    const resolved = extractResolvedHoldIds([
      { id: '1', type: 'ADJUST', amountIls: 100, description: 'Released [hold-release:h-rel]', createdAt: '' },
      { id: '2', type: 'ADJUST', amountIls: 0, description: 'Settled [hold-settled:h-set]', createdAt: '' },
      { id: '3', type: 'ADJUST', amountIls: 50, description: 'Crew Club claim rollback [hold:h-rb]', createdAt: '' },
      { id: '4', type: 'ADJUST', amountIls: -50, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'h-open'), createdAt: '' },
      { id: '5', type: 'ADJUST', amountIls: 0, description: '', createdAt: '' },
    ]);
    expect([...resolved].sort()).toEqual(['h-rb', 'h-rel', 'h-set']);
  });

  it('makes zero upstream API calls when no expired unresolved holds exist', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const freshTime = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS + 60_000).toISOString();
    const expiredTime = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();

    const account: WixLoyaltyAccountSummary = {
      accountId: 'acc-no-calls',
      contactId: 'contact-no-calls',
      balanceIls: 200,
      totalEarnedIls: 500,
      lastActivityAt: freshTime,
      transactions: [
        // Fresh hold (< 20m)
        {
          id: 'h1',
          type: 'ADJUST',
          amountIls: -100,
          description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'fresh-1'),
          createdAt: freshTime,
        },
        // Expired hold, already released
        {
          id: 'h2',
          type: 'ADJUST',
          amountIls: -80,
          description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-21', 'done-1'),
          createdAt: expiredTime,
        },
        {
          id: 'h2-rel',
          type: 'ADJUST',
          amountIls: 80,
          description: 'Crew Club expired hold release [hold-release:done-1]',
          createdAt: expiredTime,
        },
        // Expired hold with invalid createdAt
        {
          id: 'h3',
          type: 'ADJUST',
          amountIls: -50,
          description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-22', 'bad-date'),
          createdAt: 'not-a-timestamp',
        },
      ],
    };

    const result = await reconcileExpiredLoyaltyHolds(account, NOW);
    expect(result).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('skips holds matching a CONFIRMED booking for same package + Israel date and refunds expired abandoned holds', async () => {
    stubManagedAppEnv();
    const expiredTime = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();
    const adjustBodies: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-rec', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              // Confirmed Captain 60 on 2026-11-20 Israel date (2026-11-19T22:30:00Z = 2026-11-20 00:30 IST!)
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-19T22:30:00.000Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              // Ignored: CANCELED booking for the abandoned hold's date
              {
                booking: {
                  status: 'CANCELED',
                  startDate: '2026-11-25T10:00:00.000Z',
                  bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID } },
                },
              },
              // Ignored: unmapped service
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-25T10:00:00.000Z',
                  bookedEntity: { slot: { serviceId: 'unmapped-svc' } },
                },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-rec') && init?.method === 'GET') {
          return jsonResponse({ account: { id: 'acc-rec', revision: 2 } });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-rec/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          adjustBodies.push(body);
          return jsonResponse({
            account: { id: 'acc-rec', revision: 3, points: { balance: 150 + Number(body.amount) } },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const account: WixLoyaltyAccountSummary = {
      accountId: 'acc-rec',
      contactId: 'contact-rec',
      balanceIls: 150,
      totalEarnedIls: 400,
      lastActivityAt: expiredTime,
      transactions: [
        // Matches confirmed booking on Israel date 2026-11-20 -> must NOT be released
        {
          id: 'tx-booked',
          type: 'ADJUST',
          amountIls: -100,
          description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-confirmed'),
          createdAt: expiredTime,
        },
        // Abandoned hold (and duplicate entry with same holdId -> deduplicated)
        {
          id: 'tx-abandoned-1',
          type: 'ADJUST',
          amountIls: -175,
          description: formatLoyaltyHoldDescription('pkg-ultimate-90', '2026-11-25', 'hold-abandoned'),
          createdAt: expiredTime,
        },
        {
          id: 'tx-abandoned-dup',
          type: 'ADJUST',
          amountIls: -175,
          description: formatLoyaltyHoldDescription('pkg-ultimate-90', '2026-11-25', 'hold-abandoned'),
          createdAt: expiredTime,
        },
      ],
    };

    const res = await reconcileExpiredLoyaltyHolds(account, NOW);
    expect(res).toEqual({
      releasedCount: 1,
      releasedIls: 175,
      updatedBalanceIls: 325,
    });
    expect(adjustBodies).toHaveLength(1);
    expect(adjustBodies[0]).toEqual({
      amount: 175,
      description: 'Crew Club expired hold release (pkg-ultimate-90 2026-11-25) [hold-release:hold-abandoned]',
      revision: 2,
    });
  });

  it('does not let a confirmed Birthday booking block releasing an expired loyalty hold (verified & unverified claim paths)', async () => {
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const nineDaysEarlierIso = new Date(holdCreatedMs - 9 * 24 * 60 * 60 * 1000).toISOString();
    const oneMinuteAfterHoldIso = new Date(holdCreatedMs + 60_000).toISOString();

    const birthdayToken = await issuePromotionClaim({
      promoKind: 'birthday',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      birthdayMonth: 11,
      birthdayDay: 20,
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date(nineDaysEarlierIso),
      ttlSeconds: 600,
    });

    for (const secretValue of [CLAIM_SECRET, '']) {
      resetManagedWixAppAuthForTests();
      stubManagedAppEnv();
      vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
      vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', secretValue);

      const adjustBodies: Array<Record<string, unknown>> = [];
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-bday', expires_in: 3600 });
          if (url.includes('/extended-bookings/query')) {
            return jsonResponse({
              extendedBookings: [
                // Live bug shape: older confirmed Birthday booking from 9 days earlier on exact same package + date
                {
                  booking: {
                    status: 'CONFIRMED',
                    startDate: '2026-11-20T10:00:00.000Z',
                    createdDate: nineDaysEarlierIso,
                    bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                    additionalFields: [{ id: CLAIM_FIELD_ID, value: birthdayToken }],
                  },
                },
                // Even a Birthday booking created 1m after the hold (inside legacy window) must be excluded by claim kind
                {
                  booking: {
                    status: 'CONFIRMED',
                    startDate: '2026-11-20T12:00:00.000Z',
                    createdDate: oneMinuteAfterHoldIso,
                    bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                    additionalFields: [{ id: CLAIM_FIELD_ID, value: birthdayToken }],
                  },
                },
              ],
            });
          }
          if (url.endsWith('/loyalty-accounts/v1/accounts/acc-bday/adjust-points')) {
            const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
            adjustBodies.push(body);
            return jsonResponse({
              account: { id: 'acc-bday', revision: 4, points: { balance: 200 + Number(body.amount) } },
            });
          }
          throw new Error(`Unexpected URL: ${url}`);
        })
      );

      const res = await reconcileExpiredLoyaltyHolds(
        {
          accountId: 'acc-bday',
          contactId: 'contact-bday',
          balanceIls: 200,
          totalEarnedIls: 1000,
          revision: '3',
          lastActivityAt: holdCreatedIso,
          transactions: [
            {
              id: 'tx-hold-bday',
              type: 'ADJUST',
              amountIls: -150,
              description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-after-bday'),
              createdAt: holdCreatedIso,
            },
          ],
        },
        NOW
      );

      expect(res).toEqual({ releasedCount: 1, releasedIls: 150, updatedBalanceIls: 350 });
      expect(adjustBodies).toHaveLength(1);
      expect(adjustBodies[0]).toMatchObject({
        amount: 150,
        description: 'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-after-bday]',
        revision: 3,
      });
    }
  });

  it('enforces timestamp causality on claimless legacy bookings (rejects 9d earlier, 2m earlier, and 2h later)', async () => {
    stubManagedAppEnv();
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const adjustBodies: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ts', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              // 9 days before hold creation
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-20T10:00:00.000Z',
                  createdDate: new Date(holdCreatedMs - 9 * 24 * 60 * 60 * 1000).toISOString(),
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              // 2 minutes before hold creation (outside -60s clock skew) via _createdDate
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-20T11:00:00.000Z',
                  _createdDate: new Date(holdCreatedMs - 2 * 60 * 1000).toISOString(),
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
              // 2 hours after hold creation (outside +30m match window)
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-20T14:00:00.000Z',
                  createdDate: new Date(holdCreatedMs + 2 * 60 * 60 * 1000).toISOString(),
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-ts/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          adjustBodies.push(body);
          return jsonResponse({
            account: { id: 'acc-ts', revision: 6, points: { balance: 100 + Number(body.amount) } },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-ts',
        contactId: 'contact-ts',
        balanceIls: 100,
        totalEarnedIls: 500,
        revision: '5',
        lastActivityAt: holdCreatedIso,
        transactions: [
          {
            id: 'tx-hold-ts',
            type: 'ADJUST',
            amountIls: -120,
            description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-causal-1'),
            createdAt: holdCreatedIso,
          },
        ],
      },
      NOW
    );

    expect(res).toEqual({ releasedCount: 1, releasedIls: 120, updatedBalanceIls: 220 });
    expect(adjustBodies).toHaveLength(1);
    expect(adjustBodies[0]).toMatchObject({
      amount: 120,
      description: 'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-causal-1]',
    });
  });

  it('excludes PAID_WITH_PLAN and planOrderId bookings from swallowing expired loyalty holds', async () => {
    stubManagedAppEnv();
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const oneMinuteAfterHoldIso = new Date(holdCreatedMs + 60_000).toISOString();
    const adjustBodies: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-plan-ex', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-20T10:00:00.000Z',
                  createdDate: oneMinuteAfterHoldIso,
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { state: 'PAID_WITH_PLAN' },
                },
              },
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-20T12:00:00.000Z',
                  createdDate: oneMinuteAfterHoldIso,
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID }, planOrderId: 'plan-ord-booked' },
                },
              },
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-20T14:00:00.000Z',
                  createdDate: oneMinuteAfterHoldIso,
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { planOrderId: 'plan-ord-pay' },
                },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-plan-ex/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          adjustBodies.push(body);
          return jsonResponse({
            account: { id: 'acc-plan-ex', revision: 8, points: { balance: 50 + Number(body.amount) } },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-plan-ex',
        contactId: 'contact-plan-ex',
        balanceIls: 50,
        totalEarnedIls: 500,
        revision: '7',
        lastActivityAt: holdCreatedIso,
        transactions: [
          {
            id: 'tx-hold-plan',
            type: 'ADJUST',
            amountIls: -90,
            description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-vs-plan'),
            createdAt: holdCreatedIso,
          },
        ],
      },
      NOW
    );

    expect(res).toEqual({ releasedCount: 1, releasedIls: 90, updatedBalanceIls: 140 });
    expect(adjustBodies).toHaveLength(1);
    expect(adjustBodies[0]).toMatchObject({
      amount: 90,
      description: 'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-vs-plan]',
    });
  });

  it('matches a single claimless legacy booking created within the window while still releasing a second abandoned hold on the same pair', async () => {
    stubManagedAppEnv();
    const newerHoldMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000;
    const olderHoldMs = newerHoldMs - 5 * 60 * 1000;
    const bookingCreatedIso = new Date(newerHoldMs + 2 * 60 * 1000).toISOString();
    const adjustBodies: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-leg-pos', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              // Single claimless legacy booking created 2m after the newer hold -> consumes newer hold only
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-20T10:00:00.000Z',
                  createdDate: bookingCreatedIso,
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-leg-pos/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          adjustBodies.push(body);
          return jsonResponse({
            account: { id: 'acc-leg-pos', revision: 10, points: { balance: 80 + Number(body.amount) } },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-leg-pos',
        contactId: 'contact-leg-pos',
        balanceIls: 80,
        totalEarnedIls: 600,
        revision: '9',
        lastActivityAt: new Date(newerHoldMs).toISOString(),
        transactions: [
          {
            id: 'tx-hold-newer',
            type: 'ADJUST',
            amountIls: -100,
            description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-legacy-matched'),
            createdAt: new Date(newerHoldMs).toISOString(),
          },
          {
            id: 'tx-hold-older',
            type: 'ADJUST',
            amountIls: -110,
            description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-legacy-extra'),
            createdAt: new Date(olderHoldMs).toISOString(),
          },
        ],
      },
      NOW
    );

    expect(res).toEqual({ releasedCount: 1, releasedIls: 110, updatedBalanceIls: 190 });
    expect(adjustBodies).toHaveLength(1);
    expect(adjustBodies[0]).toMatchObject({
      amount: 110,
      description: 'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-legacy-extra]',
    });
  });
});

describe('lib/wix/loyalty (Phase 1.5 account creation & integrated snapshot)', () => {
  it('createWixLoyaltyAccount handles 200 wrapped/direct responses, 401 retry, and error mappings', async () => {
    await expect(createWixLoyaltyAccount('   ')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 400,
    });

    stubManagedAppEnv();
    let createCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: `tok-${createCalls}`, expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts')) {
          createCalls += 1;
          if (createCalls === 1) return jsonResponse({ error: 'expired' }, 401);
          if (createCalls === 2) {
            return jsonResponse({
              account: { id: 'acc-created', contactId: 'c-new', revision: '1', points: { balance: 0, earned: 0 } },
            });
          }
          // Direct (unwrapped) account object
          return jsonResponse({ id: 'acc-direct', points: { balance: 50, earned: 50 } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const created = await createWixLoyaltyAccount('c-new');
    expect(createCalls).toBe(2);
    expect(created).toEqual({
      accountId: 'acc-created',
      contactId: 'c-new',
      balanceIls: 0,
      totalEarnedIls: 0,
      revision: '1',
      tierId: null,
      lastActivityAt: null,
      transactions: [],
    });

    const direct = await createWixLoyaltyAccount('c-direct');
    expect(direct.accountId).toBe('acc-direct');
    expect(direct.contactId).toBe('c-direct');
    expect(direct.balanceIls).toBe(50);

    // HTTP 500
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500)));
    await expect(createWixLoyaltyAccount('c-err')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 500,
    });

    // Malformed JSON
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('not-json', { status: 200 })));
    await expect(createWixLoyaltyAccount('c-bad-json')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 502,
    });

    // Valid JSON missing account
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ empty: true })));
    await expect(createWixLoyaltyAccount('c-missing-acc')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 502,
    });
  });

  it('getOrCreateWixLoyaltyAccountByContactId returns existing, creates absent, and resolves 409 race', async () => {
    stubManagedAppEnv();

    // 1. Existing account -> never calls POST /accounts
    const fetchExisting = vi.fn(async (url: string) => {
      if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-ex', expires_in: 3600 });
      if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
        return jsonResponse({ loyaltyAccounts: [{ id: 'acc-ex', contactId: 'c-ex', points: { balance: 120 } }] });
      }
      if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
        return jsonResponse({ loyaltyTransactions: [] });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchExisting);
    expect((await getOrCreateWixLoyaltyAccountByContactId('c-ex')).accountId).toBe('acc-ex');

    // 2. Absent -> creates
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/loyalty-accounts/v1/accounts')) {
          return jsonResponse({ account: { id: 'acc-fresh', contactId: 'c-fresh', points: { balance: 0 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect((await getOrCreateWixLoyaltyAccountByContactId('c-fresh')).accountId).toBe('acc-fresh');

    // 3. 409 race -> re-reads existing account
    let queryCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          queryCount += 1;
          if (queryCount === 1) return jsonResponse({ loyaltyAccounts: [] });
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-raced', contactId: 'c-race', points: { balance: 10 } }] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts')) return jsonResponse({ error: 'already exists' }, 409);
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const raced = await getOrCreateWixLoyaltyAccountByContactId('c-race');
    expect(raced.accountId).toBe('acc-raced');
    expect(queryCount).toBe(2);

    // 4. 409 race where re-read still returns null -> rethrows 409
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/loyalty-accounts/v1/accounts')) return jsonResponse({ error: 'conflict' }, 409);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(getOrCreateWixLoyaltyAccountByContactId('c-race-fail')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 409,
    });

    // 5. Non-409 error -> rethrows directly
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) return jsonResponse({ loyaltyAccounts: [] });
        if (url.endsWith('/loyalty-accounts/v1/accounts')) return jsonResponse({ error: 'server err' }, 500);
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(getOrCreateWixLoyaltyAccountByContactId('c-500')).rejects.toBeInstanceOf(WixLoyaltyUpstreamError);
  });

  it('resolveMemberCrewClubSnapshot integrates expired-hold release + 24m spend & 5/10-pack rank progression', async () => {
    stubManagedAppEnv();
    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-snap', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-snap', contactId: 'c-snap', revision: 1, points: { balance: 100, earned: 300 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              {
                id: 'tx-hold',
                transactionType: 'ADJUST',
                amount: -120,
                description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'h-exp-1'),
                createdDate: expiredAt,
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-snap') && init?.method === 'GET') {
          return jsonResponse({ account: { id: 'acc-snap', revision: 1 } });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/adjust-points')) {
          return jsonResponse({ account: { id: 'acc-snap', revision: 2, points: { balance: 220 } } });
        }
        if (url.includes('/pricing-plans/v2/orders?')) {
          return jsonResponse({
            orders: [{ status: 'ACTIVE', buyer: { contactId: 'c-snap' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const snapshot = await resolveMemberCrewClubSnapshot({ id: 'mem-snap', contactId: 'c-snap' }, NOW);
    expect(snapshot.balanceIls).toBe(220);
    expect(snapshot.qualifyingSpendIls24m).toBe(2750);
    expect(snapshot.rank.id).toBe('captain');
    expect(snapshot.nextRank?.id).toBe('fleet_captain');

    // Pure computeCrewClubRankState with 10-pack shortcut -> fleet_captain
    const fcState = computeCrewClubRankState(
      [],
      { qualifyingFlights24m: 0, qualifyingSpendIls24m: 4850, hasFivePackTrack: false, hasTenPackTrack: true },
      NOW
    );
    expect(fcState.rank.id).toBe('fleet_captain');
    expect(fcState.nextRank).toBeNull();

    // Graceful degradation when reconcileExpiredLoyaltyHolds fails during snapshot resolution
    resetManagedWixAppAuthForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-snap-err', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-snap-err', contactId: 'c-snap-err', points: { balance: 180, earned: 180 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              {
                id: 'tx-h-err',
                transactionType: 'ADJUST',
                amount: -60,
                description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'h-err-1'),
                createdDate: expiredAt,
              },
            ],
          });
        }
        if (url.includes('/extended-bookings/query')) return jsonResponse({ error: 'bookings down' }, 500);
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const degraded = await resolveMemberCrewClubSnapshot({ id: 'mem-snap-err', contactId: 'c-snap-err' }, NOW);
    expect(degraded.balanceIls).toBe(180);
  });
});

describe('lib/wix/loyalty-webhooks', () => {
  it('verifies valid ORDER_PAID, ORDER_CANCELED, and ORDER_REFUNDED RS256 JWTs across object and JSON-string envelopes', async () => {
    const config = { appId: APP_ID, publicKey: primaryPublicPem };

    // 1. Object `data` envelope with nested catalogReference options claim & discounts
    const paidJwt = await signWebhookJwt({
      data: {
        eventType: 'ORDER_PAID',
        entity: {
          id: 'order-paid-1',
          buyerInfo: { contactId: 'contact-1' },
          appliedDiscounts: [
            { coupon: { code: 'CREW-ABCD2345' }, discountType: 'COUPON', discountAmount: { amount: '100' } },
          ],
          lineItems: [
            {
              catalogReference: {
                catalogItemId: CAPTAIN_60_SERVICE_ID,
                options: {
                  customFields: [{ fieldId: CLAIM_FIELD_ID, value: 'claim-token-1' }],
                },
              },
              quantity: 2,
              totalPriceAfterTax: { amount: '1380' },
            },
            'non-object-entry-ignored',
          ],
        },
      },
    });

    const paidEvent = await verifyWixLoyaltyWebhookEvent(paidJwt, config, CLAIM_FIELD_ID, NOW);
    expect(paidEvent).toEqual({
      eventType: 'order_paid',
      orderId: 'order-paid-1',
      contactId: 'contact-1',
      appliedCouponCodes: ['CREW-ABCD2345'],
      appliedCoupons: [{ code: 'CREW-ABCD2345', amountIls: 100 }],
      hasAnyDiscount: true,
      lineItems: [
        {
          serviceId: CAPTAIN_60_SERVICE_ID,
          packageId: 'pkg-captain-60',
          quantity: 2,
          priceIls: 1380,
          claimToken: 'claim-token-1',
        },
      ],
    });

    // 2. JSON-string `data` + `entityAsJson` envelope (Wix Webhooks V2 style) + ORDER_CANCELED
    const canceledJwt = await signWebhookJwt({
      data: JSON.stringify({
        slug: 'wix.ecom.v1.order_canceled',
        entityAsJson: JSON.stringify({
          order: {
            _id: 'order-cancel-2',
            contactId: 'contact-2',
            coupon: { code: 'VIP10' },
            lineItems: [
              {
                serviceId: ULTIMATE_90_SERVICE_ID,
                quantity: 0, // invalid -> normalized to 1
                price: 850,
                additionalFields: { [CLAIM_FIELD_ID]: { value: 'claim-from-record' } },
              },
            ],
          },
        }),
      }),
    });

    const canceledEvent = await verifyWixLoyaltyWebhookEvent(canceledJwt, config, CLAIM_FIELD_ID, NOW);
    expect(canceledEvent).toEqual({
      eventType: 'order_canceled',
      orderId: 'order-cancel-2',
      contactId: 'contact-2',
      appliedCouponCodes: ['VIP10'],
      appliedCoupons: [{ code: 'VIP10' }],
      hasAnyDiscount: true,
      lineItems: [
        {
          serviceId: ULTIMATE_90_SERVICE_ID,
          packageId: 'pkg-ultimate-90',
          quantity: 1,
          priceIls: 850,
          claimToken: 'claim-from-record',
        },
      ],
    });

    // 3. `actionEvent.body.order` + `paymentStatus: REFUNDED` fallback + `priceSummary.discount` + booking.additionalFields claim
    const refundedJwt = await signWebhookJwt({
      data: {
        data: JSON.stringify({
          buyerInfo: { contactId: 'contact-3' },
          actionEvent: {
            body: {
              order: {
                id: 'order-refund-3',
                paymentStatus: 'FULLY_REFUNDED',
                priceSummary: { discount: { amount: '50' } },
                lineItems: [
                  {
                    catalogReference: {
                      catalogItemId: CAPTAIN_60_SERVICE_ID,
                      options: {
                        booking: { additionalFields: { [CLAIM_FIELD_ID]: 'claim-booking-nested' } },
                      },
                    },
                    lineItemPrice: '690',
                  },
                ],
              },
            },
          },
        }),
      },
    });

    const refundedEvent = await verifyWixLoyaltyWebhookEvent(refundedJwt, config, CLAIM_FIELD_ID, NOW);
    expect(refundedEvent).toEqual({
      eventType: 'order_refunded',
      orderId: 'order-refund-3',
      contactId: 'contact-3',
      appliedCouponCodes: [],
      hasAnyDiscount: true,
      lineItems: [
        {
          serviceId: CAPTAIN_60_SERVICE_ID,
          packageId: 'pkg-captain-60',
          quantity: 1,
          priceIls: 690,
          claimToken: 'claim-booking-nested',
        },
      ],
    });

    // 4. `updatedEvent.currentEntity` + status-based event detection (PAID / CANCELED / unknown) + omitted claimFieldId
    const updatedJwt = await signWebhookJwt({
      data: {
        entityId: 'order-upd-4',
        updatedEvent: {
          currentEntity: {
            status: 'CANCELLED',
            lineItems: [],
          },
        },
      },
    });
    expect(await verifyWixLoyaltyWebhookEvent(updatedJwt, config, undefined, NOW)).toEqual({
      eventType: 'order_canceled',
      orderId: 'order-upd-4',
      contactId: null,
      appliedCouponCodes: [],
      hasAnyDiscount: false,
      lineItems: [],
    });

    const unknownStatusJwt = await signWebhookJwt({
      data: {
        order: { id: 'order-unk-5', status: 'INITIALIZED', lineItems: [] },
      },
    });
    expect(await verifyWixLoyaltyWebhookEvent(unknownStatusJwt, config, CLAIM_FIELD_ID, NOW)).toMatchObject({
      eventType: 'unknown',
      orderId: 'order-unk-5',
      hasAnyDiscount: false,
    });

    const paidByPaymentStatusJwt = await signWebhookJwt({
      data: {
        id: 'order-paid-status',
        paymentStatus: 'PAID',
        appliedDiscounts: [{ discountType: 'AUTOMATIC' }],
        lineItems: [
          {
            serviceId: CAPTAIN_60_SERVICE_ID,
            additionalFields: [{ id: 'some-other-field', value: 'ignored' }],
          },
        ],
      },
    });
    expect(await verifyWixLoyaltyWebhookEvent(paidByPaymentStatusJwt, config, CLAIM_FIELD_ID, NOW)).toMatchObject({
      eventType: 'order_paid',
      orderId: 'order-paid-status',
      hasAnyDiscount: true,
      lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1 }],
    });
  });

  it('rejects empty, expired, future-iat, missing-claims, wrong-audience, wrong-issuer, tampered, and malformed JWTs', async () => {
    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    const validData = { data: { eventType: 'ORDER_PAID', entity: { id: 'ord-1' } } };

    // Blank JWT
    expect(await verifyWixLoyaltyWebhookEvent('   ', config, undefined, NOW)).toBeNull();

    // Expired JWT (past clock skew)
    const expired = await signWebhookJwt(validData, { exp: NOW_SEC - 120, iat: NOW_SEC - 600 });
    expect(await verifyWixLoyaltyWebhookEvent(expired, config, undefined, NOW)).toBeNull();

    // Future iat (beyond 30s clock skew)
    const futureIat = await signWebhookJwt(validData, { iat: NOW_SEC + 120, exp: NOW_SEC + 600 });
    expect(await verifyWixLoyaltyWebhookEvent(futureIat, config, undefined, NOW)).toBeNull();

    // Missing iat or exp
    const noIat = await signWebhookJwt(validData, { iat: null });
    expect(await verifyWixLoyaltyWebhookEvent(noIat, config, undefined, NOW)).toBeNull();
    const noExp = await signWebhookJwt(validData, { exp: null });
    expect(await verifyWixLoyaltyWebhookEvent(noExp, config, undefined, NOW)).toBeNull();

    // Wrong audience
    const wrongAud = await signWebhookJwt(validData, { aud: FALLBACK_APP_ID });
    expect(await verifyWixLoyaltyWebhookEvent(wrongAud, config, undefined, NOW)).toBeNull();

    // Wrong issuer
    const wrongIss = await signWebhookJwt(validData, { iss: 'evil.example' });
    expect(await verifyWixLoyaltyWebhookEvent(wrongIss, config, undefined, NOW)).toBeNull();

    // Signed with different RS256 keypair (tampered / wrong key)
    const wrongKey = await signWebhookJwt(validData, { privateKey: wrongPrivateKey });
    expect(await verifyWixLoyaltyWebhookEvent(wrongKey, config, undefined, NOW)).toBeNull();

    // Tampered payload segment
    const good = await signWebhookJwt(validData);
    const parts = good.split('.');
    parts[1] = Buffer.from(JSON.stringify({ data: { entity: { id: 'hacked' } } })).toString('base64url');
    expect(await verifyWixLoyaltyWebhookEvent(parts.join('.'), config, undefined, NOW)).toBeNull();

    // Non-record `data` / invalid JSON string `data` / missing orderId
    const badData = await signWebhookJwt({ data: '{not-valid-json' });
    expect(await verifyWixLoyaltyWebhookEvent(badData, config, undefined, NOW)).toBeNull();
    const noOrderId = await signWebhookJwt({ data: { eventType: 'ORDER_PAID', entity: {} } });
    expect(await verifyWixLoyaltyWebhookEvent(noOrderId, config, undefined, NOW)).toBeNull();
  });

  it('verifies HMAC-SHA-256 signed Wix CLI Custom App order event forwards and rejects invalid or replayed requests', async () => {
    const secret = 'simdream-test-hmac-secret-32-bytes-minimum!!';
    const nowSec = Math.floor(NOW.getTime() / 1_000);
    async function signCli(body: string, tsSec: number, keyStr = secret): Promise<Headers> {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(keyStr),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const mac = new Uint8Array(
        await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${tsSec}.${body}`))
      );
      const sig = Buffer.from(mac).toString('base64url');
      return new Headers({
        'x-simdream-webhook-timestamp': String(tsSec),
        'x-simdream-webhook-signature': sig,
      });
    }

    const paidBody = JSON.stringify({
      eventType: 'order_paid',
      order: {
        _id: 'cli-order-101',
        paymentStatus: 'PAID',
        buyerInfo: { contactId: 'contact-cli-1', memberId: 'member-cli-1' },
        priceSummary: { total: { amount: '690' } },
        lineItems: [
          {
            catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID },
            quantity: 1,
            price: { amount: '690' },
          },
        ],
      },
    });
    const paidHeaders = await signCli(paidBody, nowSec);
    const verified = await verifyWixLoyaltyWebhookRequest({
      rawBody: paidBody,
      headers: paidHeaders,
      webhookConfig: null,
      claimSecret: secret,
      claimFieldId: CLAIM_FIELD_ID,
      now: NOW,
    });
    expect(verified).toMatchObject({
      eventType: 'order_paid',
      orderId: 'cli-order-101',
      contactId: 'contact-cli-1',
      memberId: 'member-cli-1',
      orderTotalIls: 690,
      hasAnyDiscount: false,
    });

    // Tampered body rejected
    expect(
      await verifyWixLoyaltyWebhookRequest({
        rawBody: paidBody.replace('690', '9999'),
        headers: paidHeaders,
        webhookConfig: null,
        claimSecret: secret,
        now: NOW,
      })
    ).toBeNull();

    // Expired (> 5 min old) & future (> 5 min ahead) timestamps rejected
    const staleHeaders = await signCli(paidBody, nowSec - 301);
    expect(
      await verifyWixLoyaltyWebhookRequest({
        rawBody: paidBody,
        headers: staleHeaders,
        webhookConfig: null,
        claimSecret: secret,
        now: NOW,
      })
    ).toBeNull();
    const futureHeaders = await signCli(paidBody, nowSec + 301);
    expect(
      await verifyWixLoyaltyWebhookRequest({
        rawBody: paidBody,
        headers: futureHeaders,
        webhookConfig: null,
        claimSecret: secret,
        now: NOW,
      })
    ).toBeNull();

    // Wrong secret rejected
    const wrongSigHeaders = await signCli(paidBody, nowSec, 'another-secret-that-is-at-least-32-bytes!!');
    expect(
      await verifyWixLoyaltyWebhookRequest({
        rawBody: paidBody,
        headers: wrongSigHeaders,
        webhookConfig: null,
        claimSecret: secret,
        now: NOW,
      })
    ).toBeNull();
  });
});

describe('lib/wix/loyalty-settlement', () => {
  function basePaidEvent(overrides: Partial<WixOrderWebhookEvent> = {}): WixOrderWebhookEvent {
    return {
      eventType: 'order_paid',
      orderId: 'order-100',
      contactId: 'contact-pilot-1',
      appliedCouponCodes: [],
      hasAnyDiscount: false,
      lineItems: [
        {
          serviceId: CAPTAIN_60_SERVICE_ID,
          packageId: 'pkg-captain-60',
          quantity: 1,
          priceIls: 690,
        },
      ],
      ...overrides,
    };
  }

  function mockSettlementFetch(options: {
    existingAccount?: { id: string; balance: number; totalEarned?: number; revision?: number } | null;
    transactions?: Array<Record<string, unknown>>;
    extendedBookings?: unknown[];
    planOrders?: unknown[];
    onAdjust?: (body: Record<string, unknown>) => void;
    onEarn?: (body: Record<string, unknown>) => void;
    onCreate?: (body: Record<string, unknown>) => void;
  }) {
    stubManagedAppEnv();
    let balance = options.existingAccount?.balance ?? 0;
    let revision = options.existingAccount?.revision ?? 1;
    const accId = options.existingAccount?.id ?? 'acc-created-1';

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-settle', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: options.existingAccount
              ? [
                  {
                    id: options.existingAccount.id,
                    contactId: 'contact-pilot-1',
                    revision,
                    points: {
                      balance: options.existingAccount.balance,
                      earned: options.existingAccount.totalEarned ?? options.existingAccount.balance,
                    },
                  },
                ]
              : [],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          options.onCreate?.(body);
          return jsonResponse({
            account: { id: accId, contactId: body.contactId, revision: 1, points: { balance: 0, earned: 0 } },
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: options.transactions ?? [] });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({ extendedBookings: options.extendedBookings ?? [] });
        }
        if (url.includes('/pricing-plans/v2/orders?')) {
          return jsonResponse({ orders: options.planOrders ?? [] });
        }
        if (url.endsWith('/earn-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          options.onEarn?.(body);
          balance = Math.max(0, balance + Number(body.amount));
          revision += 1;
          return jsonResponse({ account: { id: accId, revision, points: { balance } } });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          options.onAdjust?.(body);
          balance = Math.max(0, balance + Number(body.amount));
          revision += 1;
          return jsonResponse({ account: { id: accId, revision, points: { balance } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
  }

  it('creates missing loyalty account and awards 1× Cadet Flight Points with idempotent earn:<orderId>', async () => {
    const createCalls: Array<Record<string, unknown>> = [];
    const earnCalls: Array<Record<string, unknown>> = [];

    mockSettlementFetch({
      existingAccount: null,
      onCreate: (b) => createCalls.push(b),
      onEarn: (b) => earnCalls.push(b),
    });

    const result = await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-cadet-1' }), { now: NOW });
    expect(result).toEqual({
      action: 'earned',
      earnedIls: 690,
      newBalanceIls: 690,
      accountId: 'acc-created-1',
    });
    expect(createCalls).toEqual([{ contactId: 'contact-pilot-1' }]);
    expect(earnCalls).toEqual([
      {
        amount: 690,
        description: 'Crew Club flight earn (pkg-captain-60) [order:ord-cadet-1]',
        appId: MANAGED_APP_ENV.WIX_CLIENT_ID,
        idempotencyKey: 'earn:ord-cadet-1',
      },
    ]);
  });

  it('applies First Officer (1.25×), Captain (1.5×), and 90-day Currency (2× cap, never stacked) multipliers', async () => {
    // 1. First Officer (2 prior completed flights > 90d ago -> 1.25× of ₪690 = 863 pts)
    mockSettlementFetch({
      existingAccount: { id: 'acc-fo', balance: 100 },
      transactions: [
        { id: 'e1', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-old-1]', createdDate: '2026-04-01T10:00:00Z' },
        { id: 'e2', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-old-2]', createdDate: '2026-06-01T10:00:00Z' },
      ],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-fo' }), { now: NOW })).toEqual({
      action: 'earned',
      earnedIls: 863,
      newBalanceIls: 963,
      accountId: 'acc-fo',
    });

    // 2. Captain via 5-pack track (no earn within 90d -> 1.5× of ₪690 = 1,035 pts)
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-cap', balance: 100 },
      planOrders: [{ status: 'ACTIVE', buyer: { contactId: 'contact-pilot-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-cap', memberId: 'mem-cap-1' }), { now: NOW })).toEqual({
      action: 'earned',
      earnedIls: 1035,
      newBalanceIls: 1135,
      accountId: 'acc-cap',
    });

    // 3. Captain + within 90-day currency window -> capped at 2× (₪690 × 2 = 1,380 pts, never 3×)
    // Also verifies same-order `[order:ord-curr]` transaction is excluded from prior currency check!
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-curr', balance: 200 },
      planOrders: [{ status: 'ACTIVE', buyer: { contactId: 'contact-pilot-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
      transactions: [
        { id: 'e-recent', transactionType: 'EARN', amount: 690, description: 'Prior [order:ord-prev]', createdDate: '2026-10-20T10:00:00Z' },
      ],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-curr', memberId: 'mem-curr-1' }), { now: NOW })).toEqual({
      action: 'earned',
      earnedIls: 1380,
      newBalanceIls: 1580,
      accountId: 'acc-curr',
    });

    // 4. Replay of same order with only its own `[order:ord-replay]` tx does NOT trigger 2× currency window
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-rep', balance: 690 },
      transactions: [
        { id: 'e-self', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-replay]', createdDate: '2026-11-15T11:55:00Z' },
      ],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-replay' }), { now: NOW })).toMatchObject({
      action: 'earned',
      earnedIls: 690,
    });
  });

  it('recognizes settled loyalty holds and blocks earn on birthday claims, coupons, discounts, ineligible packages, and missing contactId', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    // 1. Missing contactId
    expect(await settlePaidOrderLoyalty(basePaidEvent({ contactId: null }))).toEqual({
      action: 'ignored-no-contact',
      earnedIls: 0,
    });

    // 2. Settled loyalty hold (even with expired checkout claim TTL) -> settled-hold, 0 earn
    const expiredLoyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      discountIls: 180,
      holdId: 'hold-settled-1',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-01-01T00:00:00Z'),
      ttlSeconds: 60,
    });
    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          lineItems: [
            {
              serviceId: CAPTAIN_60_SERVICE_ID,
              packageId: 'pkg-captain-60',
              quantity: 1,
              priceIls: 510,
              claimToken: expiredLoyaltyToken,
            },
          ],
        }),
        { claimSecret: CLAIM_SECRET, now: NOW }
      )
    ).toEqual({
      action: 'settled-hold',
      earnedIls: 0,
      holdId: 'hold-settled-1',
      discountIls: 180,
    });

    // 3. Birthday claim -> ineligible-discounted
    const birthdayToken = await issuePromotionClaim({
      promoKind: 'birthday',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      birthdayMonth: 11,
      birthdayDay: 20,
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: NOW,
    });
    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          lineItems: [
            {
              serviceId: CAPTAIN_60_SERVICE_ID,
              packageId: 'pkg-captain-60',
              quantity: 1,
              priceIls: 586,
              claimToken: birthdayToken,
            },
          ],
        }),
        { claimSecret: CLAIM_SECRET, now: NOW }
      )
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    // 4. Wix coupon code -> ineligible-discounted
    expect(
      await settlePaidOrderLoyalty(basePaidEvent({ appliedCouponCodes: ['SAVE15'] }), { now: NOW })
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    // 5. Any discount flag -> ineligible-discounted
    expect(
      await settlePaidOrderLoyalty(basePaidEvent({ hasAnyDiscount: true }), { now: NOW })
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    // 6. pkg-promo-45 -> ineligible-package
    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          lineItems: [{ serviceId: PROMO_45_SERVICE_ID, packageId: 'pkg-promo-45', quantity: 1, priceIls: 490 }],
        }),
        { now: NOW }
      )
    ).toEqual({ action: 'ineligible-package', earnedIls: 0 });

    // 7. Flight Track / Gift Card (no packageId) -> ineligible-package
    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          lineItems: [
            { serviceId: WIX_GIFT_CARD_PRODUCT_ID, quantity: 1, priceIls: 500 },
            { serviceId: 'wix-pricing-plan-5x60', quantity: 1, priceIls: 2750 },
          ],
        }),
        { now: NOW }
      )
    ).toEqual({ action: 'ineligible-package', earnedIls: 0 });

    // None of the ignored/ineligible branches touched Wix APIs
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reverseOrderLoyalty restores spent loyalty credits, revokes earned credits (clamped), and skips duplicates or missing accounts', async () => {
    const loyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      discountIls: 150,
      holdId: 'hold-rev-1',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-01-01T00:00:00Z'),
      ttlSeconds: 60,
    });

    // 1. Missing contactId -> ignored-no-contact
    expect(
      await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', contactId: null }))
    ).toEqual({ action: 'ignored-no-contact', restoredIls: 0, revokedIls: 0 });

    // 2. No loyalty account -> ignored-no-account
    mockSettlementFetch({ existingAccount: null });
    expect(
      await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled' }))
    ).toEqual({ action: 'ignored-no-account', restoredIls: 0, revokedIls: 0 });

    // 3. Restores spent loyalty credits (`restore:<orderId>`)
    const restoreCalls: Array<Record<string, unknown>> = [];
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-rev', balance: 50 },
      transactions: [],
      onAdjust: (b) => restoreCalls.push(b),
    });
    const restored = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled',
        orderId: 'ord-rev-1',
        lineItems: [
          {
            serviceId: CAPTAIN_60_SERVICE_ID,
            packageId: 'pkg-captain-60',
            quantity: 1,
            priceIls: 540,
            claimToken: loyaltyToken,
          },
        ],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(restored).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1550 });
    expect(restoreCalls).toEqual([
      {
        amount: 1500,
        description: 'Crew Club order reversal restore [restore:ord-rev-1] [hold-release:hold-rev-1]',
        revision: 1,
      },
    ]);

    // 4. Revokes previously earned `[order:<orderId>]` credits, clamped to currentBalance
    const revokeCalls: Array<Record<string, unknown>> = [];
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-rev2', balance: 40 },
      transactions: [
        {
          id: 'tx-earn-1',
          transactionType: 'EARN',
          amount: 120,
          description: 'Crew Club flight earn (pkg-captain-60) [order:ord-rev-2]',
          createdDate: '2026-11-10T10:00:00Z',
        },
      ],
      onAdjust: (b) => revokeCalls.push(b),
    });
    const revoked = await reverseOrderLoyalty(
      basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-rev-2' }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(revoked).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 40, newBalanceIls: 0 });
    expect(revokeCalls).toEqual([
      {
        amount: -40,
        description: 'Crew Club order reversal revoke [revoke:ord-rev-2]',
        revision: 1,
      },
    ]);

    // 5. Skips restore and revoke when already present in ledger
    const dupCalls: Array<Record<string, unknown>> = [];
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-dup', balance: 300 },
      transactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Earn [order:ord-dup]', createdDate: '2026-11-10T10:00:00Z' },
        { id: 't2', transactionType: 'ADJUST', amount: 150, description: 'Restore [restore:ord-dup]', createdDate: '2026-11-11T10:00:00Z' },
        { id: 't3', transactionType: 'ADJUST', amount: -60, description: 'Revoke [revoke:ord-dup]', createdDate: '2026-11-11T10:00:00Z' },
      ],
      onAdjust: (b) => dupCalls.push(b),
    });
    const skipped = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled',
        orderId: 'ord-dup',
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: loyaltyToken }],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(skipped).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 300 });
    expect(dupCalls).toHaveLength(0);
  });

  it('Plan B: full-price Flight Track plans earn flat 1× (never 2× even inside 90d), discounted plans earn 0, and plan refunds revoke earned credits', async () => {
    // 1. Direct SubscriptionPassId (flight-foundations-5x60, ₪2,750) with recent EARN inside 90d window -> flat 1× (2,750, NEVER 5,500)
    const directEarnCalls: Array<Record<string, unknown>> = [];
    mockSettlementFetch({
      existingAccount: { id: 'acc-plan-1', balance: 200 },
      transactions: [
        { id: 'e-recent', transactionType: 'EARN', amount: 60, description: 'Prior flight [order:ord-prev]', createdDate: '2026-11-01T10:00:00Z' },
      ],
      onEarn: (b) => directEarnCalls.push(b),
    });

    const directPlanRes = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-plan-direct-1',
        lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 2750 }],
      }),
      { now: NOW }
    );
    expect(directPlanRes).toEqual({
      action: 'earned',
      earnedIls: 2750,
      newBalanceIls: 2950,
      accountId: 'acc-plan-1',
    });
    expect(directEarnCalls).toEqual([
      {
        amount: 2750,
        description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-direct-1]',
        appId: MANAGED_APP_ENV.WIX_CLIENT_ID,
        idempotencyKey: 'earn:ord-plan-direct-1',
      },
    ]);

    // 2. Mapped Wix Pricing Plan ID (WIX_PLAN_ID_FOUNDATIONS_5X60 & WIX_PLAN_ID_AIRLINE_10X90) -> flat 1×
    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', 'wix-plan-foundations-uuid');
    vi.stubEnv('WIX_PLAN_ID_AIRLINE_10X90', 'wix-plan-airline-10x90-uuid');
    const mappedEarnCalls: Array<Record<string, unknown>> = [];
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-plan-2', balance: 0 },
      transactions: [
        { id: 'e-recent-2', transactionType: 'EARN', amount: 120, description: 'Prior [order:ord-prev-2]', createdDate: '2026-11-10T10:00:00Z' },
      ],
      onEarn: (b) => mappedEarnCalls.push(b),
    });

    const mappedPlanRes = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-plan-mapped-1',
        lineItems: [{ serviceId: 'wix-plan-foundations-uuid', quantity: 1, priceIls: 2750 }],
      }),
      { now: NOW }
    );
    expect(mappedPlanRes).toEqual({
      action: 'earned',
      earnedIls: 2750,
      newBalanceIls: 2750,
      accountId: 'acc-plan-2',
    });
    expect(mappedEarnCalls[0]).toMatchObject({
      amount: 2750,
      description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-mapped-1]',
      idempotencyKey: 'earn:ord-plan-mapped-1',
    });

    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-plan-10x90', balance: 100 },
    });
    const tenPackRes = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-plan-10x90',
        lineItems: [{ serviceId: 'wix-plan-airline-10x90-uuid', quantity: 1, priceIls: 5950 }],
      }),
      { now: NOW }
    );
    expect(tenPackRes).toEqual({
      action: 'earned',
      earnedIls: 5950,
      newBalanceIls: 6050,
      accountId: 'acc-plan-10x90',
    });

    // 3. Discounted / coupon plan purchase earns 0 (strict No Double Discounts; never calls loyalty earn/adjust)
    const calledUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calledUrls.push(url);
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-disc-plan', expires_in: 3600 });
        if (url.includes('/ecom/v1/payments/orders/')) return jsonResponse({ orderTransactions: { payments: [] } });
        if (url.endsWith('/wix-data/v2/items/query')) return jsonResponse({ dataItems: [] });
        if (url.endsWith('/wix-data/v2/items/save')) return jsonResponse({ dataItem: { id: 'led-plan-1' } });
        if (url.endsWith('/contacts/v4/extended-fields/query')) return jsonResponse({ fields: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          orderId: 'ord-plan-coupon',
          appliedCouponCodes: ['CREW-PLAN-ABCD2345'],
          lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 1950 }],
        }),
        { now: NOW }
      )
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          orderId: 'ord-plan-disc',
          hasAnyDiscount: true,
          lineItems: [{ serviceId: 'wix-plan-foundations-uuid', quantity: 1, priceIls: 2500 }],
        }),
        { now: NOW }
      )
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(calledUrls.some((u) => u.includes('/loyalty-accounts/') || u.includes('/earn-points') || u.includes('/adjust-points'))).toBe(false);

    // 4. Refunding a Flight Track plan order automatically revokes the earned credits
    const planRevokeCalls: Array<Record<string, unknown>> = [];
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-plan-ref', balance: 3000 },
      transactions: [
        {
          id: 'tx-plan-earn-1',
          transactionType: 'EARN',
          amount: 2750,
          description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-refund]',
          createdDate: '2026-11-12T10:00:00Z',
        },
      ],
      onAdjust: (b) => planRevokeCalls.push(b),
    });

    const planReversed = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_refunded',
        orderId: 'ord-plan-refund',
        lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 2750 }],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(planReversed).toEqual({
      action: 'reversed',
      restoredIls: 0,
      revokedIls: 2750,
      newBalanceIls: 250,
    });
    expect(planRevokeCalls).toEqual([
      {
        amount: -2750,
        description: 'Crew Club order reversal revoke [revoke:ord-plan-refund]',
        revision: 1,
      },
    ]);

    // 5. Partial-spend plan refund clamps revocation to remaining balance (never goes negative)
    const clampedPlanRevokeCalls: Array<Record<string, unknown>> = [];
    resetManagedWixAppAuthForTests();
    mockSettlementFetch({
      existingAccount: { id: 'acc-plan-ref-clamp', balance: 1200 },
      transactions: [
        {
          id: 'tx-plan-earn-2',
          transactionType: 'EARN',
          amount: 2750,
          description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-refund-clamp]',
          createdDate: '2026-11-12T10:00:00Z',
        },
      ],
      onAdjust: (b) => clampedPlanRevokeCalls.push(b),
    });

    const clampedPlanReversed = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_refunded',
        orderId: 'ord-plan-refund-clamp',
        lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 2750 }],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(clampedPlanReversed).toEqual({
      action: 'reversed',
      restoredIls: 0,
      revokedIls: 1200,
      newBalanceIls: 0,
    });
    expect(clampedPlanRevokeCalls).toEqual([
      {
        amount: -1200,
        description: 'Crew Club order reversal revoke [revoke:ord-plan-refund-clamp]',
        revision: 1,
      },
    ]);
  });

  it('Bug #1 regression: settlePaidOrderLoyalty resolves Wix Bookings bookingId in catalogItemId via extended-bookings/query', async () => {
    stubManagedAppEnv();
    const bookingQueries: Array<Record<string, unknown>> = [];
    const earnCalls: Array<Record<string, unknown>> = [];
    const BOOKING_ID = '99999999-aaaa-4bbb-8ccc-dddddddddddd';

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-bk', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          const parsed = JSON.parse(String(init?.body)) as { query: { filter: Record<string, unknown> } };
          bookingQueries.push(parsed.query.filter);
          if ('booking.id' in parsed.query.filter) {
            return jsonResponse({
              extendedBookings: [
                {
                  booking: {
                    id: BOOKING_ID,
                    status: 'CONFIRMED',
                    bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID } },
                  },
                },
              ],
            });
          }
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-bk', contactId: 'contact-pilot-1', revision: 1, points: { balance: 100 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        if (url.endsWith('/earn-points')) {
          earnCalls.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({ account: { id: 'acc-bk', revision: 2, points: { balance: 950 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const res = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-booking-id-1',
        lineItems: [{ serviceId: BOOKING_ID, quantity: 1, priceIls: 850 }],
      }),
      { now: NOW }
    );
    expect(res).toEqual({
      action: 'earned',
      earnedIls: 850,
      newBalanceIls: 950,
      accountId: 'acc-bk',
    });
    expect(bookingQueries[0]).toEqual({ 'booking.id': { $in: [BOOKING_ID] } });
    expect(earnCalls[0]).toMatchObject({
      amount: 850,
      description: 'Crew Club flight earn (pkg-ultimate-90) [order:ord-booking-id-1]',
      idempotencyKey: 'earn:ord-booking-id-1',
    });
  });

  it('Bug #2 & #3 regression: canceled booking restore tags [hold-release:<holdId>] preventing double-refund, bounds hold query by oldestHoldDate, and passes revision sequentially', async () => {
    const loyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      discountIls: 150,
      holdId: 'hold-no-dbl-1',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-01-01T00:00:00Z'),
      ttlSeconds: 60,
    });

    const restoreCalls: Array<Record<string, unknown>> = [];
    mockSettlementFetch({
      existingAccount: { id: 'acc-dbl', balance: 50, revision: 3 },
      transactions: [],
      onAdjust: (b) => restoreCalls.push(b),
    });

    const reversed = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled',
        orderId: 'ord-long-id-1234567890-abcdef',
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: loyaltyToken }],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(reversed.action).toBe('reversed');
    expect(restoreCalls).toHaveLength(1);
    const restoreDesc = String(restoreCalls[0]?.description);
    expect(restoreDesc.length).toBeLessThanOrEqual(100);
    expect(restoreDesc).toContain('[restore:ord-long-id-1234567890-abcdef]');
    expect(restoreDesc).toContain('[hold-release:hold-no-dbl-1]');

    // Reconciling expired holds afterward must treat hold-no-dbl-1 as resolved -> ZERO upstream calls!
    const reconcileFetch = vi.fn();
    vi.stubGlobal('fetch', reconcileFetch);
    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();
    const recAfterCancel = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-dbl',
        contactId: 'contact-pilot-1',
        balanceIls: 200,
        totalEarnedIls: 300,
        revision: '4',
        lastActivityAt: expiredAt,
        transactions: [
          {
            id: 'tx-h',
            type: 'ADJUST',
            amountIls: -150,
            description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-no-dbl-1'),
            createdAt: expiredAt,
          },
          {
            id: 'tx-r',
            type: 'ADJUST',
            amountIls: 150,
            description: restoreDesc,
            createdAt: expiredAt,
          },
        ],
      },
      NOW
    );
    expect(recAfterCancel).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(reconcileFetch).not.toHaveBeenCalled();

    // Multi-hold reconcile scopes Bookings Reader query by startDate >= oldestHoldDate - 1d and steps revision (5 -> 6) without GET revision
    resetManagedWixAppAuthForTests();
    stubManagedAppEnv();
    let capturedBookingFilter: Record<string, unknown> | undefined;
    let getRevisionCalls = 0;
    const adjustBodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-seq', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          capturedBookingFilter = (JSON.parse(String(init?.body)) as { query: { filter: Record<string, unknown> } }).query.filter;
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-seq') && init?.method === 'GET') {
          getRevisionCalls += 1;
          return jsonResponse({ account: { id: 'acc-seq', revision: 99 } });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          adjustBodies.push(body);
          const nextRev = Number(body.revision) + 1;
          return jsonResponse({ account: { id: 'acc-seq', revision: nextRev, points: { balance: 100 + Number(body.amount) } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-seq',
        contactId: 'contact-seq',
        balanceIls: 100,
        totalEarnedIls: 300,
        revision: '5',
        lastActivityAt: expiredAt,
        transactions: [
          { id: 'h1', type: 'ADJUST', amountIls: -50, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'h-later'), createdAt: expiredAt },
          { id: 'h2', type: 'ADJUST', amountIls: -60, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'h-older'), createdAt: expiredAt },
        ],
      },
      NOW
    );
    expect(getRevisionCalls).toBe(0);
    expect(capturedBookingFilter).toEqual({
      $and: [
        { 'booking.contactDetails.contactId': { $eq: 'contact-seq' } },
        { 'booking.status': { $eq: 'CONFIRMED' } },
        { 'booking.startDate': { $gte: '2026-11-19T00:00:00.000Z' } },
      ],
    });
    expect(adjustBodies.map((b) => b.revision)).toEqual([5, 6]);
  });

  it('Bug #7, #8 & #16 regression: strict settlement throws on read failure, excludes pkg-promo-45 & plan-paid booking spend, and ignores plan-purchase EARN for currency window', async () => {
    stubManagedAppEnv();

    // 1. Strict fetchMember24mRankHistory throws on upstream 500
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-st', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ error: 'down' }, 500);
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(fetchMember24mRankHistory('contact-strict', NOW, { strict: true })).rejects.toThrow();

    // 2. Excludes pkg-promo-45 completely; counts plan-paid flight toward flights24m WITHOUT double-counting spend
    let plansUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-16', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              // Excluded: pkg-promo-45
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-10-01T10:00:00Z',
                  endDate: '2026-10-01T10:45:00Z',
                  bookedEntity: { slot: { serviceId: PROMO_45_SERVICE_ID } },
                },
              },
              // Paid with plan (planOrderId) -> +1 flight, +₪0 spend
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-10-05T10:00:00Z',
                  endDate: '2026-10-05T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID }, planOrderId: 'plan-ord-1' },
                },
              },
              // Paid with plan (PAID_WITH_PLAN) -> +1 flight, +₪0 spend
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-10-08T10:00:00Z',
                  endDate: '2026-10-08T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { state: 'PAID_WITH_PLAN' },
                },
              },
              // Paid with plan (finalPrice 0) -> +1 flight, +₪0 spend
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-10-10T10:00:00Z',
                  endDate: '2026-10-10T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { balance: { finalPrice: { amount: '0' } } },
                },
              },
              // Regular paid Captain 60 -> +1 flight, +₪690 spend
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-10-12T10:00:00Z',
                  endDate: '2026-10-12T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { balance: { finalPrice: { amount: '690' } } },
                },
              },
            ],
          });
        }
        if (url.includes('/pricing-plans/v2/orders?')) {
          plansUrl = url;
          return jsonResponse({
            orders: [{ status: 'ACTIVE', buyer: { memberId: 'mem-track-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const hist = await fetchMember24mRankHistory('contact-16', NOW, { memberId: 'mem-track-1', strict: true });
    expect(plansUrl).toContain('buyerIds=mem-track-1');
    expect(hist).toEqual({
      qualifyingFlights24m: 4,
      qualifyingSpendIls24m: 690 + 2750,
      hasFivePackTrack: true,
      hasTenPackTrack: false,
    });

    // 3. Plan-purchase EARN transactions do NOT trigger 90-day 2× flight currency window or txEarnCount24m
    const rankAfterPlanOnly = computeCrewClubRankState(
      [
        {
          type: 'EARN',
          amountIls: 2750,
          description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-1]',
          createdAt: '2026-11-10T10:00:00Z',
        },
        {
          type: 'EARN',
          amountIls: 3390,
          description: 'Flight Track purchase bonus',
          createdAt: '2026-11-12T10:00:00Z',
        },
      ],
      { qualifyingFlights24m: 0, qualifyingSpendIls24m: 2750, hasFivePackTrack: true, hasTenPackTrack: false },
      NOW
    );
    expect(rankAfterPlanOnly.qualifyingFlights24m).toBe(0);
    expect(rankAfterPlanOnly.withinCurrencyWindow).toBe(false);
    expect(rankAfterPlanOnly.currencyWindowEndsAt).toBeNull();
  });

  it('Audit #5 regression: matches confirmed holds by signed additionalFields holdId (reschedule-safe), releases earlier abandoned retry holds, and prevents reverseOrderLoyalty double-refund', async () => {
    stubManagedAppEnv();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CLAIM_SECRET);

    const expiredEarlier = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 300_000).toISOString();
    const expiredNewer = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();

    const confirmedToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      discountIls: 100,
      holdId: 'hold-retry-2',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-11-15T10:00:00Z'),
      ttlSeconds: 600,
    });
    const rescheduledToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-ultimate-90',
      serviceId: ULTIMATE_90_SERVICE_ID,
      flightDate: '2026-11-20',
      discountIls: 150,
      holdId: 'hold-rescheduled',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-11-15T10:00:00Z'),
      ttlSeconds: 600,
    });

    const releasedDescriptions: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-a5', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              // Confirmed booking for retry hold-retry-2 on 2026-11-20
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-20T10:00:00.000Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: confirmedToken }],
                },
              },
              // Rescheduled booking: hold was for 2026-11-20, booking moved to 2026-11-28, still carries hold-rescheduled!
              {
                booking: {
                  status: 'CONFIRMED',
                  startDate: '2026-11-28T10:00:00.000Z',
                  bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: rescheduledToken }],
                },
              },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as { amount: number; description: string; revision: number };
          releasedDescriptions.push(body.description);
          return jsonResponse({ account: { id: 'acc-a5', revision: body.revision + 1, points: { balance: 100 + body.amount } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const reconcileRes = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-a5',
        contactId: 'contact-a5',
        balanceIls: 100,
        totalEarnedIls: 3000,
        revision: '10',
        lastActivityAt: expiredNewer,
        transactions: [
          // Retry #2 (confirmed) -> MUST NOT release
          { id: 'h2', type: 'ADJUST', amountIls: -1000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-retry-2'), createdAt: expiredNewer },
          // Retry #1 (abandoned earlier attempt for SAME package+date) -> MUST RELEASE!
          { id: 'h1', type: 'ADJUST', amountIls: -1000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-retry-1'), createdAt: expiredEarlier },
          // Rescheduled booking hold -> MUST NOT release despite moved startDate!
          { id: 'h3', type: 'ADJUST', amountIls: -1500, description: formatLoyaltyHoldDescription('pkg-ultimate-90', '2026-11-20', 'hold-rescheduled'), createdAt: expiredEarlier },
        ],
      },
      NOW
    );
    expect(reconcileRes).toEqual({ releasedCount: 1, releasedIls: 1000, updatedBalanceIls: 1100 });
    expect(releasedDescriptions).toEqual([
      'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-retry-1]',
    ]);

    // Cancel + Reconcile race: if hold-retry-2 was ALREADY released by reconcile, reverseOrderLoyalty must NOT double-refund!
    resetManagedWixAppAuthForTests();
    const adjustCalls: Array<Record<string, unknown>> = [];
    mockSettlementFetch({
      existingAccount: { id: 'acc-nodbl', balance: 1000 },
      transactions: [
        { id: 'tx-h', transactionType: 'ADJUST', amount: -1000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-retry-2'), createdDate: expiredNewer },
        { id: 'tx-rel', transactionType: 'ADJUST', amount: 1000, description: 'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-retry-2]', createdDate: NOW.toISOString() },
      ],
      onAdjust: (b) => adjustCalls.push(b),
    });
    const revAfterReconcile = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled',
        orderId: 'ord-cancel-after-reconcile',
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: confirmedToken }],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(revAfterReconcile).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 1000 });
    expect(adjustCalls).toHaveLength(0);
  });

  it('Audit #8 & #13 regression: blocks double-earn on ₪0 / PAID_WITH_PLAN bookings and passes buyerInfo.memberId to rank history', async () => {
    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    const zeroOrderJwt = await signWebhookJwt({
      data: {
        eventType: 'ORDER_PAID',
        entity: {
          id: 'ord-zero-plan-1',
          buyerInfo: { contactId: 'contact-plan-u', memberId: 'member-plan-u' },
          priceSummary: { total: { amount: '0' } },
          lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 0 }],
        },
      },
    });
    const parsedZero = await verifyWixLoyaltyWebhookEvent(zeroOrderJwt, config, CLAIM_FIELD_ID, NOW);
    expect(parsedZero).toMatchObject({
      orderId: 'ord-zero-plan-1',
      contactId: 'contact-plan-u',
      memberId: 'member-plan-u',
      orderTotalIls: 0,
    });

    // 1. orderTotalIls === 0 -> ineligible-discounted (zero Wix calls)
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await settlePaidOrderLoyalty(parsedZero!, { now: NOW })).toEqual({
      action: 'ineligible-discounted',
      earnedIls: 0,
    });
    expect(noopFetch).not.toHaveBeenCalled();

    // 2. Booking resolved by bookingId with paymentDetails.state === 'PAID_WITH_PLAN' -> ineligible-discounted
    stubManagedAppEnv();
    const PLAN_BOOKING_ID = '88888888-aaaa-4bbb-8ccc-dddddddddddd';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-pwp', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              {
                booking: {
                  id: PLAN_BOOKING_ID,
                  status: 'CONFIRMED',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { state: 'PAID_WITH_PLAN' },
                },
              },
            ],
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          orderId: 'ord-pwp-1',
          lineItems: [{ serviceId: PLAN_BOOKING_ID, quantity: 1, priceIls: 690 }],
        }),
        { now: NOW }
      )
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    // 3. Audit #13: settlePaidOrderLoyalty forwards event.memberId to Pricing Plans v2 buyerIds query
    resetManagedWixAppAuthForTests();
    let capturedPlansUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-mid', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-mid', contactId: 'contact-mid', revision: 1, points: { balance: 0 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) {
          capturedPlansUrl = url;
          return jsonResponse({
            orders: [{ status: 'ACTIVE', buyer: { memberId: 'member-5pack-77' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
          });
        }
        if (url.endsWith('/earn-points')) {
          return jsonResponse({ account: { id: 'acc-mid', revision: 2, points: { balance: 1035 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const settledWithMember = await settlePaidOrderLoyalty(
      basePaidEvent({ orderId: 'ord-mid-1', contactId: 'contact-mid', memberId: 'member-5pack-77', orderTotalIls: 690 }),
      { now: NOW }
    );
    expect(capturedPlansUrl).toContain('buyerIds=member-5pack-77');
    expect(settledWithMember).toMatchObject({ action: 'earned', earnedIls: 1035 }); // Captain 1.5x via 5-pack matched by memberId!
  });

  it('Round-15 #2: blocks earn on booking-only birthday/loyalty claims and discounted paid totals, and restores points from booking additionalFields on reversal', async () => {
    stubManagedAppEnv();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);

    const BDAY_BOOKING_ID = '11111111-aaaa-4bbb-8ccc-111111111111';
    const LOYALTY_BOOKING_ID = '22222222-aaaa-4bbb-8ccc-222222222222';
    const DISCOUNTED_BOOKING_ID = '33333333-aaaa-4bbb-8ccc-333333333333';

    const birthdayToken = await issuePromotionClaim({
      promoKind: 'birthday',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      birthdayMonth: 11,
      birthdayDay: 20,
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: NOW,
    });
    const loyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      discountIls: 150,
      holdId: 'hold-booking-only-1',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-01-01T00:00:00Z'),
      ttlSeconds: 60,
    });

    // (a) ORDER_PAID without lineItem additionalFields -> resolved booking's additionalFields blocks earn
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-r15-2', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          const filter = (JSON.parse(String(init?.body)) as { query: { filter: { 'booking.id'?: { $in?: string[] } } } }).query.filter;
          const ids = filter['booking.id']?.$in ?? [];
          if (ids.includes(BDAY_BOOKING_ID)) {
            return jsonResponse({
              extendedBookings: [
                {
                  booking: {
                    id: BDAY_BOOKING_ID,
                    bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                    additionalFields: [{ id: CLAIM_FIELD_ID, value: birthdayToken }],
                  },
                },
              ],
            });
          }
          if (ids.includes(LOYALTY_BOOKING_ID)) {
            return jsonResponse({
              extendedBookings: [
                {
                  booking: {
                    id: LOYALTY_BOOKING_ID,
                    bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                    additionalFields: [{ id: CLAIM_FIELD_ID, value: loyaltyToken }],
                  },
                },
              ],
            });
          }
          if (ids.includes(DISCOUNTED_BOOKING_ID)) {
            return jsonResponse({
              extendedBookings: [
                {
                  booking: {
                    id: DISCOUNTED_BOOKING_ID,
                    bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                    paymentDetails: { balance: { finalPrice: { amount: '621' } } },
                  },
                },
              ],
            });
          }
          return jsonResponse({ extendedBookings: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          orderId: 'ord-bday-booking-only',
          lineItems: [{ serviceId: BDAY_BOOKING_ID, quantity: 1, priceIls: 690 }],
        }),
        { claimSecret: CLAIM_SECRET, now: NOW }
      )
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          orderId: 'ord-loyalty-booking-only',
          lineItems: [{ serviceId: LOYALTY_BOOKING_ID, quantity: 1, priceIls: 690 }],
        }),
        { claimSecret: CLAIM_SECRET, now: NOW }
      )
    ).toEqual({
      action: 'settled-hold',
      earnedIls: 0,
      holdId: 'hold-booking-only-1',
      discountIls: 150,
    });

    // (b) Paid price strictly below pkg.priceIls (both on booking paymentDetails and directly on line item) -> 0 earn
    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          orderId: 'ord-disc-booking-price',
          lineItems: [{ serviceId: DISCOUNTED_BOOKING_ID, quantity: 1, priceIls: 690 }],
        }),
        { now: NOW }
      )
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    expect(
      await settlePaidOrderLoyalty(
        basePaidEvent({
          orderId: 'ord-disc-line-price',
          lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 621 }],
        }),
        { now: NOW }
      )
    ).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    // (c) reverseOrderLoyalty restores points when loyalty claim exists only on booking.additionalFields
    const restoreCalls: Array<Record<string, unknown>> = [];
    resetManagedWixAppAuthForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-r15-rev', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-bk-rev', contactId: 'contact-pilot-1', revision: 3, points: { balance: 100 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({ loyaltyTransactions: [] });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              {
                booking: {
                  id: LOYALTY_BOOKING_ID,
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: loyaltyToken }],
                },
              },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          restoreCalls.push(body);
          return jsonResponse({ account: { id: 'acc-bk-rev', revision: 4, points: { balance: 100 + Number(body.amount) } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const reversedFromBooking = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled',
        orderId: 'ord-rev-booking-claim',
        lineItems: [{ serviceId: LOYALTY_BOOKING_ID, quantity: 1, priceIls: 540 }],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(reversedFromBooking).toEqual({
      action: 'reversed',
      restoredIls: 1500,
      revokedIls: 0,
      newBalanceIls: 1600,
    });
    expect(restoreCalls).toEqual([
      {
        amount: 1500,
        description: 'Crew Club order reversal restore [restore:ord-rev-booking-claim] [hold-release:hold-booking-only-1]',
        revision: 3,
      },
    ]);
  });

  it('Round-15 #3: computeCrewClubRankState excludes revoked [order:<id>] transactions from flights24m and 90-day 2× window', () => {
    const state = computeCrewClubRankState(
      [
        {
          type: 'EARN',
          amountIls: 690,
          description: 'Crew Club flight earn (pkg-captain-60) [order:ord-1]',
          createdAt: '2026-11-01T10:00:00Z',
        },
        {
          type: 'ADJUST',
          amountIls: -690,
          description: 'Crew Club order reversal revoke [revoke:ord-1]',
          createdAt: '2026-11-02T10:00:00Z',
        },
      ],
      { qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false },
      NOW
    );
    expect(state.qualifyingFlights24m).toBe(0);
    expect(state.withinCurrencyWindow).toBe(false);
    expect(state.currencyWindowEndsAt).toBeNull();
    expect(state.rank.id).toBe('cadet');
  });

  it('Round-15 #9 & #13: enforces upfront revision + requireRevision with graceful 409 handling and unifies isBookingPaidWithPlan', async () => {
    // Unified plan-payment helper: planOrderId with a ₪0 wixPayDetails order reference is still paid with plan; nonzero wixPay is not
    expect(
      isBookingPaidWithPlan({
        paymentDetails: { planOrderId: 'plan-ord-1', wixPayDetails: { orderId: 'wix-pay-0' } },
      })
    ).toBe(true);
    expect(
      isBookingPaidWithPlan({
        paymentDetails: { planOrderId: 'plan-ord-1', wixPayDetails: { orderId: 'wix-pay-1', orderAmount: '690' } },
      })
    ).toBe(false);

    // 1. reconcileExpiredLoyaltyHolds handles HTTP 409 gracefully without throwing or double-crediting
    stubManagedAppEnv();
    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();
    let reconcileAdjustCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-409', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/adjust-points')) {
          reconcileAdjustCalls += 1;
          return jsonResponse({ error: 'revision conflict' }, 409);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const reconcileConflict = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-409',
        contactId: 'contact-409',
        balanceIls: 200,
        totalEarnedIls: 500,
        revision: '7',
        lastActivityAt: expiredAt,
        transactions: [
          { id: 'h1', type: 'ADJUST', amountIls: -100, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-race-1'), createdAt: expiredAt },
          { id: 'h2', type: 'ADJUST', amountIls: -150, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-21', 'hold-race-2'), createdAt: expiredAt },
        ],
      },
      NOW
    );
    expect(reconcileConflict).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(reconcileAdjustCalls).toBe(1); // stopped immediately on 409

    // 2. Round-16 #3: reverseOrderLoyalty fetches revision upfront and propagates 409 (so webhook returns 503 for retry)
    resetManagedWixAppAuthForTests();
    let fetchedRevisionUpfront = false;
    let capturedRevokeRevision: unknown;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-rev-409', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-rev-409', contactId: 'contact-pilot-1', points: { balance: 300 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 'tx-e', transactionType: 'EARN', amount: 120, description: 'Earn [order:ord-race-rev]', createdDate: '2026-11-10T10:00:00Z' },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/acc-rev-409') && init?.method === 'GET') {
          fetchedRevisionUpfront = true;
          return jsonResponse({ account: { id: 'acc-rev-409', revision: 9 } });
        }
        if (url.endsWith('/adjust-points')) {
          capturedRevokeRevision = (JSON.parse(String(init?.body)) as { revision?: unknown }).revision;
          return jsonResponse({ error: 'conflict' }, 409);
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(
      reverseOrderLoyalty(basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-race-rev' }), { claimSecret: CLAIM_SECRET })
    ).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });
    expect(fetchedRevisionUpfront).toBe(true);
    expect(capturedRevokeRevision).toBe(9);

    // ensureWixLoyaltyAccountRevision throws WixLoyaltyUpstreamError on non-ok response instead of returning undefined
    resetManagedWixAppAuthForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-rev-503', expires_in: 3600 });
        return jsonResponse({ error: 'service unavailable' }, 503);
      })
    );
    await expect(ensureWixLoyaltyAccountRevision('acc-rev-503')).rejects.toMatchObject({
      name: 'WixLoyaltyUpstreamError',
      status: 503,
    });
  });

  it('Round-16 #7 & #13: guards blank finalPrice.amount in isBookingPaidWithPlan and preserves explicit ₪0 line items as ineligible-discounted', async () => {
    // #7: Blank string finalPrice.amount must NOT evaluate to Number("") === 0 -> true
    expect(isBookingPaidWithPlan({ paymentDetails: { balance: { finalPrice: { amount: '' } } } })).toBe(false);
    expect(isBookingPaidWithPlan({ paymentDetails: { balance: { finalPrice: { amount: '   ' } } } })).toBe(false);
    expect(isBookingPaidWithPlan({ paymentDetails: { balance: { finalPrice: { amount: '0' } } } })).toBe(true);

    // #13: Multi-item order with comped ₪0 flight (totalPriceAfterTax=0, catalog price=690) + paid ₪90 add-on awards 0 points
    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    const compedJwt = await signWebhookJwt({
      data: {
        eventType: 'ORDER_PAID',
        entity: {
          id: 'ord-comped-flight-addon',
          paymentStatus: 'PAID',
          buyerInfo: { contactId: 'contact-comp-1' },
          priceSummary: { total: { amount: '90' } },
          lineItems: [
            {
              catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID },
              quantity: 1,
              totalPriceAfterTax: { amount: '0' },
              price: { amount: '690' },
            },
            {
              catalogReference: { catalogItemId: '5c873a27-0e54-4736-bccd-9ed7755a23fc' },
              quantity: 1,
              totalPriceAfterTax: { amount: '90' },
              price: { amount: '90' },
            },
          ],
        },
      },
    });
    const parsed = await verifyWixLoyaltyWebhookEvent(compedJwt, config, CLAIM_FIELD_ID, NOW);
    expect(parsed?.lineItems[0]?.priceIls).toBe(0);
    expect(parsed?.orderTotalIls).toBe(90);

    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await settlePaidOrderLoyalty(parsed!, { now: NOW })).toEqual({
      action: 'ineligible-discounted',
      earnedIls: 0,
    });
    expect(noopFetch).not.toHaveBeenCalled();
  });

  it('Audit #1, #6, #8, #15: deduplicates duplicate holdId reversals, rejects unpaid/partially_paid/PARTIALLY_REFUNDED webhooks, decouples CLI HMAC config, and bounds unfiltered Pricing Plans scan', async () => {
    // #8: CLI HMAC secret & claim field ID work even when birthday pricing provider is disabled
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CLAIM_SECRET);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    expect(getWixLoyaltyCliWebhookSecret()).toBe(CLAIM_SECRET);
    expect(getWixLoyaltyClaimFieldId()).toBe(CLAIM_FIELD_ID);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', 'short-secret');
    expect(getWixLoyaltyCliWebhookSecret()).toBeNull();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', '   ');
    expect(getWixLoyaltyClaimFieldId()).toBeUndefined();

    // #6: Strict webhook event-type matching rejects unpaid, not_paid, partially_paid, and PARTIALLY_REFUNDED
    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    for (const [hint, paymentStatus] of [
      ['order_unpaid', undefined],
      ['order_not_paid', undefined],
      ['order_partially_paid', undefined],
      ['ORDER_PAID', 'NOT_PAID'],
      ['ORDER_PAID', 'UNPAID'],
      ['ORDER_PAID', 'PARTIALLY_PAID'],
      ['order_partially_refunded', undefined],
      ['ORDER_REFUNDED', 'PARTIALLY_REFUNDED'],
      ['order_payment_status_updated', 'PARTIALLY_REFUNDED'],
      ['order_payment_status_updated', 'PARTIALLY_PAID'],
    ] as const) {
      const jwt = await signWebhookJwt({
        data: {
          eventType: hint,
          entity: {
            id: `ord-strict-${hint}-${paymentStatus ?? 'none'}`,
            ...(paymentStatus ? { paymentStatus } : {}),
            buyerInfo: { contactId: 'contact-strict' },
            lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }],
          },
        },
      });
      const evt = await verifyWixLoyaltyWebhookEvent(jwt, config, CLAIM_FIELD_ID, NOW);
      expect(evt?.eventType, `${hint} / ${paymentStatus}`).toBe('unknown');
    }

    // Full refund ('FULLY_REFUNDED' and 'REFUNDED') still resolves to 'order_refunded'
    for (const fullStatus of ['FULLY_REFUNDED', 'REFUNDED'] as const) {
      const jwt = await signWebhookJwt({
        data: {
          eventType: 'order_payment_status_updated',
          entity: { id: `ord-full-${fullStatus}`, paymentStatus: fullStatus, buyerInfo: { contactId: 'contact-strict' } },
        },
      });
      expect((await verifyWixLoyaltyWebhookEvent(jwt, config, CLAIM_FIELD_ID, NOW))?.eventType).toBe('order_refunded');
    }

    // #1: reverseOrderLoyalty deduplicates restoreByHold when two line items share the same holdId
    stubManagedAppEnv();
    const sharedHoldToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      discountIls: 100,
      holdId: 'hold-dup-line-1',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: new Date('2026-01-01T00:00:00Z'),
      ttlSeconds: 60,
    });
    const dupHoldAdjusts: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-duphold', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-duphold', contactId: 'contact-duphold', revision: 4, points: { balance: 200 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 'tx-h', transactionType: 'ADJUST', amount: -1000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-dup-line-1'), createdDate: '2026-11-10T10:00:00Z' },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          dupHoldAdjusts.push(body);
          return jsonResponse({ account: { id: 'acc-duphold', revision: 5, points: { balance: 200 + Number(body.amount) } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const dupRev = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled',
        orderId: 'ord-dup-hold-lines',
        contactId: 'contact-duphold',
        lineItems: [
          { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: sharedHoldToken },
          { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: sharedHoldToken },
        ],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(dupRev).toEqual({ action: 'reversed', restoredIls: 1000, revokedIls: 0, newBalanceIls: 1200 });
    expect(dupHoldAdjusts).toHaveLength(1);
    expect(dupHoldAdjusts[0]?.amount).toBe(1000);

    // #2: fetchMember24mRankHistory without memberId (guest) skips unfiltered Pricing Plans scan completely
    resetManagedWixAppAuthForTests();
    let planPageCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-cap-pages', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) {
          planPageCount += 1;
          throw new Error('Must not scan site-wide Pricing Plans orders for guests without memberId');
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    expect(await fetchMember24mRankHistory('contact-missing-memberid', NOW)).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 0,
      hasFivePackTrack: false,
      hasTenPackTrack: false,
    });
    expect(planPageCount).toBe(0);
  });

  it('Ponytail Slice B (#2, #6, #7, #12, #13): full-price hold preservation, multi-hold partial retry, claimless full-price release, zero-delta hold-settled marker, and unset WIX_PLAN_ID_* fallback', async () => {
    const { resetWixPlansCacheForTests } = await import('@/lib/wix/plans');
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 5 * 60_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const threeMinLaterIso = new Date(holdCreatedMs + 3 * 60_000).toISOString();

    // --- #2 & #7: Confirmed full-price non-upgrade booking (with or without loyalty claim) does NOT swallow abandoned hold; upgrade booking DOES keep hold ---
    stubManagedAppEnv();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CLAIM_SECRET);

    const directFullPriceToken = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20', discountIls: 150, holdId: 'hold-unapplied-full',
      identityKeys: ['e:pilot@example.com'], secret: CLAIM_SECRET, now: new Date(holdCreatedMs), ttlSeconds: 600,
    });
    const upgradeJumpseatToken = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-21', discountIls: 90, holdId: 'hold-jumpseat-ok', upgradeId: 'extra_jumpseat',
      identityKeys: ['e:pilot@example.com'], secret: CLAIM_SECRET, now: new Date(holdCreatedMs), ttlSeconds: 600,
    });

    const releasedDescs: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-b27', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              // #2: Non-upgrade loyalty claim booking that paid full ₪690 -> discount NOT applied -> release hold!
              {
                booking: {
                  status: 'CONFIRMED', startDate: '2026-11-20T10:00:00.000Z', createdDate: threeMinLaterIso,
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { balance: { finalPrice: { amount: '690' } } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: directFullPriceToken }],
                },
              },
              // #2 guard: extra_jumpseat upgrade at ₪690 base price -> hold WAS used -> MUST NOT release!
              {
                booking: {
                  status: 'CONFIRMED', startDate: '2026-11-21T10:00:00.000Z', createdDate: threeMinLaterIso,
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { balance: { finalPrice: { amount: '690' } } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: upgradeJumpseatToken }],
                },
              },
              // #7: Claimless full-price booking confirmed 3m after hold -> must NOT swallow abandoned hold!
              {
                booking: {
                  status: 'CONFIRMED', startDate: '2026-11-22T10:00:00.000Z', createdDate: threeMinLaterIso,
                  bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID } },
                  paymentDetails: { wixPayDetails: { orderAmount: '850' } },
                },
              },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as { amount: number; description: string; revision: number };
          releasedDescs.push(body.description);
          return jsonResponse({ account: { id: 'acc-b27', revision: body.revision + 1, points: { balance: 100 + body.amount } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const reconcileFull = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-b27', contactId: 'contact-b27', balanceIls: 100, totalEarnedIls: 2000, revision: '5', lastActivityAt: holdCreatedIso,
        transactions: [
          { id: 't-u', type: 'ADJUST', amountIls: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-unapplied-full'), createdAt: holdCreatedIso },
          { id: 't-j', type: 'ADJUST', amountIls: -500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-21', 'hold-jumpseat-ok'), createdAt: holdCreatedIso },
          { id: 't-c', type: 'ADJUST', amountIls: -1000, description: formatLoyaltyHoldDescription('pkg-ultimate-90', '2026-11-22', 'hold-claimless-full'), createdAt: holdCreatedIso },
        ],
      },
      NOW
    );
    expect(reconcileFull.releasedCount).toBe(2);
    expect(reconcileFull.releasedIls).toBe(2500);
    expect(releasedDescs).toEqual([
      'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-unapplied-full]',
      'Crew Club expired hold release (pkg-ultimate-90 2026-11-22) [hold-release:hold-claimless-full]',
    ]);

    // #2 in settlePaidOrderLoyalty: confirmed full-price non-upgrade booking does NOT forfeit hold (earns instead of settled-hold)
    resetManagedWixAppAuthForTests();
    const FULL_BOOKING_ID = '55555555-aaaa-4bbb-8ccc-555555555555';
    const settleFullAdjusts: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-sf', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: Record<string, unknown> } };
          if ('booking.id' in body.query.filter) {
            return jsonResponse({
              extendedBookings: [{
                booking: {
                  id: FULL_BOOKING_ID, status: 'CONFIRMED',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  paymentDetails: { balance: { finalPrice: { amount: '690' } } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: directFullPriceToken }],
                },
              }],
            });
          }
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-sf', contactId: 'contact-pilot-1', revision: 2, points: { balance: 100 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        if (url.endsWith('/earn-points')) return jsonResponse({ account: { id: 'acc-sf', revision: 3, points: { balance: 790 } } });
        if (url.endsWith('/adjust-points')) {
          settleFullAdjusts.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({ account: { id: 'acc-sf', revision: 3, points: { balance: 100 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const fullBookingRes = await settlePaidOrderLoyalty(
      basePaidEvent({ orderId: 'ord-full-unapplied', lineItems: [{ serviceId: FULL_BOOKING_ID, quantity: 1, priceIls: 690 }] }),
      { claimSecret: CLAIM_SECRET, now: NOW }
    );
    expect(fullBookingRes).toMatchObject({ action: 'earned', earnedIls: 690 });
    expect(settleFullAdjusts).toHaveLength(0);

    // --- #12: settlePaidOrderLoyalty writes zero-delta [hold-settled:<holdId>] via { balance, revision }, preventing future reconcile Bookings Reader calls ---
    resetManagedWixAppAuthForTests();
    const discountedToken = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-25', discountIls: 150, holdId: 'hold-marker-12',
      identityKeys: ['e:pilot@example.com'], secret: CLAIM_SECRET, now: new Date(holdCreatedMs), ttlSeconds: 600,
    });
    const markerAdjusts: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-m12', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-m12', contactId: 'contact-pilot-1', revision: 6, points: { balance: 350 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              { id: 'tx-h12', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-marker-12'), createdDate: holdCreatedIso },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          markerAdjusts.push(body);
          return jsonResponse({ account: { id: 'acc-m12', revision: 7, points: { balance: 350 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const settledWithMarker = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-marker-12',
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: discountedToken }],
      }),
      { claimSecret: CLAIM_SECRET, now: NOW }
    );
    expect(settledWithMarker).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-marker-12', discountIls: 150 });
    expect(markerAdjusts).toEqual([
      { balance: 350, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', revision: 6 },
    ]);

    // Reconciling after [hold-settled:hold-marker-12] makes ZERO upstream Bookings Reader calls!
    const zeroFetch = vi.fn();
    vi.stubGlobal('fetch', zeroFetch);
    const afterMarker = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-m12', contactId: 'contact-pilot-1', balanceIls: 350, totalEarnedIls: 1850, revision: '7', lastActivityAt: NOW.toISOString(),
        transactions: [
          { id: 'tx-h12', type: 'ADJUST', amountIls: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-marker-12'), createdAt: holdCreatedIso },
          { id: 'tx-s12', type: 'ADJUST', amountIls: 0, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', createdAt: NOW.toISOString() },
        ],
      },
      NOW
    );
    expect(afterMarker).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 350 });
    expect(zeroFetch).not.toHaveBeenCalled();

    // --- #6: Multi-hold order-reversed partial-retry dedup (H1 succeeded on attempt 1, H2 failed -> retry restores H2 cleanly) ---
    resetManagedWixAppAuthForTests();
    const [tokH1, tokH2] = await Promise.all([
      issuePromotionClaim({
        promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID,
        flightDate: '2026-11-25', discountIls: 100, holdId: 'hold-part-1',
        identityKeys: ['e:pilot@example.com'], secret: CLAIM_SECRET, now: new Date(holdCreatedMs), ttlSeconds: 600,
      }),
      issuePromotionClaim({
        promoKind: 'loyalty', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID,
        flightDate: '2026-11-26', discountIls: 150, holdId: 'hold-part-2',
        identityKeys: ['e:pilot@example.com'], secret: CLAIM_SECRET, now: new Date(holdCreatedMs), ttlSeconds: 600,
      }),
    ]);
    const retryRestoreCalls: Array<Record<string, unknown>> = [];
    mockSettlementFetch({
      existingAccount: { id: 'acc-part', balance: 1000, revision: 8 },
      transactions: [
        { id: 'tx-r1', transactionType: 'ADJUST', amount: 1000, description: 'Crew Club order reversal restore [restore:ord-partial-2h] [hold-release:hold-part-1]', createdDate: NOW.toISOString() },
      ],
      onAdjust: (b) => retryRestoreCalls.push(b),
    });
    const partialRetryRes = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled', orderId: 'ord-partial-2h',
        lineItems: [
          { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokH1 },
          { serviceId: ULTIMATE_90_SERVICE_ID, packageId: 'pkg-ultimate-90', quantity: 1, priceIls: 700, claimToken: tokH2 },
        ],
      }),
      { claimSecret: CLAIM_SECRET }
    );
    expect(partialRetryRes).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 2500 });
    expect(retryRestoreCalls).toEqual([
      { amount: 1500, description: 'Crew Club order reversal restore [restore:ord-partial-2h] [hold-release:hold-part-2]', revision: 8 },
    ]);

    // --- #13: Plan earn resolves Flight Tracks when WIX_PLAN_ID_* env vars are unset (both staging UUID & live listWixPlans fallback) ---
    for (const envKey of [
      'WIX_PLAN_ID_FOUNDATIONS_5X60', 'WIX_PLAN_ID_ADVANCED_5X90', 'WIX_PLAN_ID_ATPL_10X60',
      'WIX_PLAN_ID_AIRLINE_10X90', 'WIX_PLAN_ID_PRO_3X90', 'WIX_PLAN_ID_PRO_5X60',
      'NEXT_PUBLIC_WIX_PLAN_ID_FOUNDATIONS_5X60', 'NEXT_PUBLIC_WIX_PLAN_ID_ADVANCED_5X90',
      'NEXT_PUBLIC_WIX_PLAN_ID_ATPL_10X60', 'NEXT_PUBLIC_WIX_PLAN_ID_AIRLINE_10X90',
      'NEXT_PUBLIC_WIX_PLAN_ID_PRO_3X90', 'NEXT_PUBLIC_WIX_PLAN_ID_PRO_5X60',
    ]) vi.stubEnv(envKey, '');
    resetManagedWixAppAuthForTests();
    resetWixPlansCacheForTests();

    // (a) Staging plan UUID resolves directly with zero extra plan queries
    mockSettlementFetch({ existingAccount: { id: 'acc-stg-plan', balance: 0 } });
    const stagingPlanRes = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-staging-plan-unset-env',
        lineItems: [{ serviceId: '4aef54a4-c9bb-4355-9e39-087733a83fd2', quantity: 1, priceIls: 2750 }],
      }),
      { now: NOW }
    );
    expect(stagingPlanRes).toEqual({ action: 'earned', earnedIls: 2750, newBalanceIls: 2750, accountId: 'acc-stg-plan' });

    // (b) Custom/production plan UUID resolves via cached listWixPlans() fallback when NEXT_PUBLIC_WIX_CLIENT_ID is configured
    resetManagedWixAppAuthForTests();
    resetWixPlansCacheForTests();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-for-plans');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-live-plan', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.endsWith('/pricing-plans/v3/plans/query')) {
          return jsonResponse({
            plans: [{
              _id: 'custom-prod-plan-10x90', name: 'Captains Course 10 × 90 min', status: 'ACTIVE', buyable: true,
              pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '5950' } }] }],
            }],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-live-plan', contactId: 'contact-pilot-1', revision: 1, points: { balance: 100 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
        if (url.endsWith('/earn-points')) {
          const body = JSON.parse(String(init?.body)) as { amount: number };
          return jsonResponse({ account: { id: 'acc-live-plan', revision: 2, points: { balance: 100 + body.amount } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const livePlanRes = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-live-plan-unset-env',
        lineItems: [{ serviceId: 'custom-prod-plan-10x90', quantity: 1, priceIls: 5950 }],
      }),
      { now: NOW }
    );
    expect(livePlanRes).toEqual({ action: 'earned', earnedIls: 5950, newBalanceIls: 6050, accountId: 'acc-live-plan' });
    resetWixPlansCacheForTests();
  });

  it('Must-Fix #1 regression: reverseOrderLoyalty restores paid [hold-settled:<id>] holds on cancel/refund, reconciler still skips them, and second cancel does not double-restore', async () => {
    const holdTxs: WixLoyaltyTransaction[] = [
      { id: '1', type: 'ADJUST', amountIls: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-paid-1'), createdAt: '2026-11-10T10:00:00Z' },
      { id: '2', type: 'ADJUST', amountIls: 0, description: 'Crew Club hold settled [hold-settled:hold-paid-1]', createdAt: '2026-11-10T10:05:00Z' },
      { id: '3', type: 'ADJUST', amountIls: 1000, description: 'Crew Club expired hold release [hold-release:hold-rel-1]', createdAt: '2026-11-10T10:06:00Z' },
      { id: '4', type: 'ADJUST', amountIls: 500, description: 'Crew Club claim rollback [hold:hold-rb-1]', createdAt: '2026-11-10T10:07:00Z' },
    ];
    // Default (includeSettled = true): reconciler treats settled holds as resolved
    expect([...extractResolvedHoldIds(holdTxs)].sort()).toEqual(['hold-paid-1', 'hold-rb-1', 'hold-rel-1']);
    // Reversal mode (includeSettled = false): settled holds are NOT excluded, only released/rolled-back holds are
    expect([...extractResolvedHoldIds(holdTxs, { includeSettled: false })].sort()).toEqual(['hold-rb-1', 'hold-rel-1']);

    const token = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-25', discountIls: 150, holdId: 'hold-paid-1',
      identityKeys: ['e:pilot@example.com'], secret: CLAIM_SECRET, now: new Date('2026-11-10T10:00:00Z'), ttlSeconds: 600,
    });

    // 1. Abandoned-hold reconciler STILL skips [hold-settled:hold-paid-1] with ZERO API calls
    const zeroFetch = vi.fn();
    vi.stubGlobal('fetch', zeroFetch);
    const recRes = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-mf1', contactId: 'contact-pilot-1', balanceIls: 350, totalEarnedIls: 1850,
        revision: '7', lastActivityAt: '2026-11-10T10:05:00Z', transactions: holdTxs.slice(0, 2),
      },
      NOW
    );
    expect(recRes).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 350 });
    expect(zeroFetch).not.toHaveBeenCalled();

    // 2. Customer cancels/refunds the paid order -> reverseOrderLoyalty MUST restore 1500 points despite [hold-settled:hold-paid-1]!
    const restoreCalls: Array<Record<string, unknown>> = [];
    mockSettlementFetch({
      existingAccount: { id: 'acc-mf1', balance: 350, revision: 7 },
      transactions: [
        { id: '1', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-paid-1'), createdDate: '2026-11-10T10:00:00Z' },
        { id: '2', transactionType: 'ADJUST', amount: 0, description: 'Crew Club hold settled [hold-settled:hold-paid-1]', createdDate: '2026-11-10T10:05:00Z' },
      ],
      onAdjust: (b) => restoreCalls.push(b),
    });
    const rev1 = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_refunded', orderId: 'ord-mf1-cancel',
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: token }],
      }),
      { claimSecret: CLAIM_SECRET, now: NOW }
    );
    expect(rev1).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1850 });
    expect(restoreCalls).toEqual([
      { amount: 1500, description: 'Crew Club order reversal restore [restore:ord-mf1-cancel] [hold-release:hold-paid-1]', revision: 7 },
    ]);

    // 3. Replayed second reversal after [hold-release:hold-paid-1] MUST NOT double-restore!
    resetManagedWixAppAuthForTests();
    const secondCalls: Array<Record<string, unknown>> = [];
    mockSettlementFetch({
      existingAccount: { id: 'acc-mf1', balance: 1850, revision: 8 },
      transactions: [
        { id: '1', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-paid-1'), createdDate: '2026-11-10T10:00:00Z' },
        { id: '2', transactionType: 'ADJUST', amount: 0, description: 'Crew Club hold settled [hold-settled:hold-paid-1]', createdDate: '2026-11-10T10:05:00Z' },
        { id: '3', transactionType: 'ADJUST', amount: 1500, description: 'Crew Club order reversal restore [restore:ord-mf1-cancel] [hold-release:hold-paid-1]', createdDate: NOW.toISOString() },
      ],
      onAdjust: (b) => secondCalls.push(b),
    });
    const rev2 = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_refunded', orderId: 'ord-mf1-cancel-retry',
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: token }],
      }),
      { claimSecret: CLAIM_SECRET, now: NOW }
    );
    expect(rev2).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 1850 });
    expect(secondCalls).toHaveLength(0);
  });

  it('Must-Fix #3 regression: reverseOrderLoyalty skips unapplied full-price replayed claims (line item & booking fallback) while preserving discounted inline add-on orders (> base price)', async () => {
    const unappliedToken = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-25', discountIls: 150, holdId: 'hold-unapplied-mf3',
      identityKeys: ['e:pilot@example.com'], secret: CLAIM_SECRET, now: new Date('2026-11-10T10:00:00Z'), ttlSeconds: 600,
    });

    // (a) Line-item unapplied claim on exact full-price ₪690 cancelled order -> 0 restored!
    const lineAdjusts: Array<Record<string, unknown>> = [];
    mockSettlementFetch({
      existingAccount: { id: 'acc-mf3', balance: 500, revision: 2 },
      transactions: [],
      onAdjust: (b) => lineAdjusts.push(b),
    });
    const revLineFull = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled', orderId: 'ord-mf3-line-full',
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: unappliedToken }],
      }),
      { claimSecret: CLAIM_SECRET, now: NOW }
    );
    expect(revLineFull).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 500 });
    expect(lineAdjusts).toHaveLength(0);

    // (b) Booking-fallback unapplied claim where booking paid full ₪690 without add-ons -> 0 restored!
    resetManagedWixAppAuthForTests();
    stubManagedAppEnv();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    const FULL_BK_ID = '77777777-aaaa-4bbb-8ccc-777777777777';
    const bookingAdjusts: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-mf3-bk', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-mf3-bk', contactId: 'contact-pilot-1', revision: 4, points: { balance: 500 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [{
              booking: {
                id: FULL_BK_ID,
                bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                paymentDetails: { balance: { finalPrice: { amount: '690' } } },
                additionalFields: [{ id: CLAIM_FIELD_ID, value: unappliedToken }],
              },
            }],
          });
        }
        if (url.endsWith('/adjust-points')) {
          bookingAdjusts.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({ account: { id: 'acc-mf3-bk', revision: 5, points: { balance: 2000 } } });
        }
        if (url.endsWith('/wix-data/v2/items/query')) return jsonResponse({ dataItems: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const revBkFull = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled', orderId: 'ord-mf3-bk-full',
        lineItems: [{ serviceId: FULL_BK_ID, quantity: 1, priceIls: 690 }],
      }),
      { claimSecret: CLAIM_SECRET, now: NOW }
    );
    expect(revBkFull).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 500 });
    expect(bookingAdjusts).toHaveLength(0);

    // (c) Discounted flight + inline bundled add-on (690 - 150 + 210 = 750 > 690, no bookedAddOns) MUST NOT be falsely skipped!
    resetManagedWixAppAuthForTests();
    const addonAdjusts: Array<Record<string, unknown>> = [];
    mockSettlementFetch({
      existingAccount: { id: 'acc-mf3-addon', balance: 200, revision: 5 },
      transactions: [
        { id: 'h-add', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-unapplied-mf3'), createdDate: '2026-11-10T10:00:00Z' },
        { id: 's-add', transactionType: 'ADJUST', amount: 0, description: 'Crew Club hold settled [hold-settled:hold-unapplied-mf3]', createdDate: '2026-11-10T10:05:00Z' },
      ],
      onAdjust: (b) => addonAdjusts.push(b),
    });
    const revBundledAddon = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled', orderId: 'ord-mf3-bundled-addon',
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 750, claimToken: unappliedToken }],
      }),
      { claimSecret: CLAIM_SECRET, now: NOW }
    );
    expect(revBundledAddon).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1700 });
    expect(addonAdjusts).toHaveLength(1);
    expect(addonAdjusts[0]?.amount).toBe(1500);
  });

  it('Audit #1, #7, #16, #20: Bookings Reader V2 withEcomOrder/selectedPaymentOption/order.bookingPrice, guest Birthday & coupon bookingId traceability, booking loyalty hold on hasAnyDiscount, and quantity * unit price webhook fallback', async () => {
    // #1 + #20: V2 selectedPaymentOption & resolveExtendedBookingPaidPriceIls
    expect(isBookingPaidWithPlan({ selectedPaymentOption: 'MEMBERSHIP' })).toBe(true);
    expect(isBookingPaidWithPlan({ selectedPaymentOption: 'MEMBERSHIP_OFFLINE' })).toBe(true);
    expect(isBookingPaidWithPlan({ selectedPaymentOption: 'ONLINE' })).toBe(false);
    expect(
      resolveExtendedBookingPaidPriceIls({
        order: { bookingPrice: { amount: '540' }, totalPrice: { amount: '690' } },
        booking: { paymentDetails: { balance: { finalPrice: { amount: '999' } } } },
      })
    ).toBe(540);
    expect(resolveExtendedBookingPaidPriceIls({ order: { totalPrice: { amount: '0' } } })).toBe(0);
    expect(resolveExtendedBookingPaidPriceIls({ booking: { price: '690' } })).toBe(690);

    // #1: fetchMember24mRankHistory sends withEcomOrder: true and honors V2 selectedPaymentOption: MEMBERSHIP + order.bookingPrice
    stubManagedAppEnv();
    const readerBodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-v2-hist', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          readerBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({
            extendedBookings: [
              // V2 MEMBERSHIP booking -> +1 flight, +₪0 spend
              {
                booking: {
                  status: 'CONFIRMED',
                  selectedPaymentOption: 'MEMBERSHIP',
                  startDate: '2026-10-01T10:00:00Z',
                  endDate: '2026-10-01T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
                order: { bookingPrice: { amount: '0' } },
              },
              // V2 paid booking with order.bookingPrice -> +1 flight, +₪690 spend
              {
                booking: {
                  status: 'CONFIRMED',
                  selectedPaymentOption: 'ONLINE',
                  startDate: '2026-10-05T10:00:00Z',
                  endDate: '2026-10-05T11:00:00Z',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                },
                order: { bookingPrice: { amount: '690' } },
              },
            ],
          });
        }
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const v2Hist = await fetchMember24mRankHistory('c-v2-hist', NOW, { strict: true });
    expect(readerBodies[0]?.withEcomOrder).toBe(true);
    expect(v2Hist).toEqual({
      qualifyingFlights24m: 2,
      qualifyingSpendIls24m: 690,
      hasFivePackTrack: false,
      hasTenPackTrack: false,
    });

    // #16: Webhook rawItem.price fallback multiplied by quantity
    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    const qty2Jwt = await signWebhookJwt({
      data: {
        eventType: 'ORDER_PAID',
        entity: {
          id: 'ord-qty2-unit-price',
          paymentStatus: 'PAID',
          buyerInfo: { contactId: 'contact-qty2' },
          priceSummary: { total: { amount: '1380' } },
          lineItems: [
            { catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 2, price: { amount: '690' } },
          ],
        },
      },
    });
    const qty2Event = await verifyWixLoyaltyWebhookEvent(qty2Jwt, config, CLAIM_FIELD_ID, NOW);
    expect(qty2Event?.lineItems[0]).toMatchObject({ quantity: 2, priceIls: 1380 });

    // #7: Guest Birthday booking (contactId: null) logs BIRTHDAY row with bookingId & skips Contact patch
    resetManagedWixAppAuthForTests();
    stubManagedAppEnv();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    const guestBookingId = '88888888-aaaa-4bbb-8ccc-888888888888';
    const guestBirthdayToken = await issuePromotionClaim({
      promoKind: 'birthday',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-20',
      birthdayMonth: 11,
      birthdayDay: 20,
      identityKeys: ['e:guest@example.com'],
      secret: CLAIM_SECRET,
      now: NOW,
      ttlSeconds: 600,
    });
    const savedLedgerRows: Array<{ id?: string; data: Record<string, unknown> }> = [];
    let contactPatchCount = 0;
    const v2ReaderRequests: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-f7', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          v2ReaderRequests.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({
            extendedBookings: [
              {
                booking: {
                  id: guestBookingId,
                  status: 'CONFIRMED',
                  selectedPaymentOption: 'ONLINE',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: guestBirthdayToken }],
                },
                order: { bookingPrice: { amount: '587' } },
              },
            ],
          });
        }
        if (url.includes('/ecom/v1/payments/orders/')) return jsonResponse({ orderTransactions: { payments: [] } });
        if (url.endsWith('/wix-data/v2/items/query')) return jsonResponse({ dataItems: [] });
        if (url.endsWith('/wix-data/v2/items/save')) {
          const body = JSON.parse(String(init?.body)) as { dataItem: { id?: string; data: Record<string, unknown> } };
          savedLedgerRows.push(body.dataItem);
          return jsonResponse({ dataItem: body.dataItem });
        }
        if (url.includes('/contacts/')) {
          contactPatchCount += 1;
          return jsonResponse({ fields: [] });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const guestRes = await settlePaidOrderLoyalty(
      {
        eventType: 'order_paid',
        orderId: 'ord-guest-bday',
        orderNumber: '10701',
        contactId: null,
        customerEmail: 'guest@example.com',
        orderTotalIls: 587,
        appliedCouponCodes: [],
        hasAnyDiscount: false,
        lineItems: [{ serviceId: guestBookingId, quantity: 1, priceIls: 587 }],
      },
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(guestRes).toEqual({ action: 'ignored-no-contact', earnedIls: 0 });
    expect(v2ReaderRequests[0]?.withEcomOrder).toBe(true);
    expect(contactPatchCount).toBe(0);
    expect(savedLedgerRows).toContainEqual(
      expect.objectContaining({
        id: 'order-ord-guest-bday-birthday',
        data: expect.objectContaining({
          instrumentKind: 'BIRTHDAY',
          status: 'REDEEMED',
          orderId: 'ord-guest-bday',
          bookingId: guestBookingId,
          customerEmail: 'guest@example.com',
        }),
      })
    );

    // #7: Coupon/Wingman booking order resolves bookingId before early return + booking loyalty hold settles even when hasAnyDiscount is true
    resetManagedWixAppAuthForTests();
    stubManagedAppEnv();
    const couponBookingId = '99999999-aaaa-4bbb-8ccc-999999999999';
    const holdBookingId = 'aaaaaaaa-bbbb-4ccc-8ddd-aaaaaaaaaaaa';
    const bookingHoldToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-25',
      discountIls: 150,
      holdId: 'hold-booking-hasdiscount',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: NOW,
      ttlSeconds: 600,
    });
    const couponAndHoldSaves: Array<{ id?: string; data: Record<string, unknown> }> = [];
    const settledHoldAdjusts: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-f7-b', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: { 'booking.id'?: { $in?: string[] } } } };
          const ids = body.query.filter['booking.id']?.$in ?? [];
          if (ids.includes(couponBookingId)) {
            return jsonResponse({
              extendedBookings: [{
                booking: { id: couponBookingId, status: 'CONFIRMED', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } } },
                order: { bookingPrice: { amount: '640' } },
              }],
            });
          }
          if (ids.includes(holdBookingId)) {
            return jsonResponse({
              extendedBookings: [{
                booking: {
                  id: holdBookingId,
                  status: 'CONFIRMED',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: bookingHoldToken }],
                },
                order: { bookingPrice: { amount: '540' } },
              }],
            });
          }
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.includes('/ecom/v1/payments/orders/')) return jsonResponse({ orderTransactions: { payments: [] } });
        if (url.endsWith('/wix-data/v2/items/query')) return jsonResponse({ dataItems: [] });
        if (url.endsWith('/wix-data/v2/items/save')) {
          const body = JSON.parse(String(init?.body)) as { dataItem: { id?: string; data: Record<string, unknown> } };
          couponAndHoldSaves.push(body.dataItem);
          return jsonResponse({ dataItem: body.dataItem });
        }
        if (url.endsWith('/contacts/v4/extended-fields/query')) return jsonResponse({ fields: [] });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-f7', contactId: 'contact-pilot-1', revision: 4, points: { balance: 300 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
        if (url.endsWith('/adjust-points')) {
          settledHoldAdjusts.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return jsonResponse({ account: { id: 'acc-f7', revision: 5, points: { balance: 300 } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const couponOrderRes = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-wing-booking',
        appliedCouponCodes: ['WINGMAN-BK123456'],
        appliedCoupons: [{ code: 'WINGMAN-BK123456', amountIls: 50 }],
        hasAnyDiscount: true,
        orderTotalIls: 640,
        lineItems: [{ serviceId: couponBookingId, quantity: 1, priceIls: 640 }],
      }),
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(couponOrderRes).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(couponAndHoldSaves).toContainEqual(
      expect.objectContaining({
        data: expect.objectContaining({
          code: 'WINGMAN-BK123456',
          instrumentKind: 'WINGMAN_REFERRAL',
          orderId: 'ord-wing-booking',
          bookingId: couponBookingId,
        }),
      })
    );

    const holdWithDiscountFlagRes = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-hold-flagged-discount',
        hasAnyDiscount: true,
        orderTotalIls: 540,
        lineItems: [{ serviceId: holdBookingId, quantity: 1, priceIls: 540 }],
      }),
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(holdWithDiscountFlagRes).toEqual({
      action: 'settled-hold',
      earnedIls: 0,
      holdId: 'hold-booking-hasdiscount',
      discountIls: 150,
    });
    expect(settledHoldAdjusts).toEqual([
      { balance: 300, description: 'Crew Club hold settled [hold-settled:hold-booking-hasdiscount]', revision: 4 },
    ]);
    expect(couponAndHoldSaves).toContainEqual(
      expect.objectContaining({
        data: expect.objectContaining({
          code: 'HOLD-hold-booking-hasdiscount',
          instrumentKind: 'LOYALTY_POINTS',
          orderId: 'ord-hold-flagged-discount',
          bookingId: holdBookingId,
        }),
      })
    );
  });

  it('Audit #1, #2, #10: guest checkout filters Pricing Plans via account.memberId, strict unfiltered scan throws on truncation, contact-mismatched add-on/Cockpit Perk holds release & earn, and dashboard snapshot paginates up to 4 pages', async () => {
    const { WIX_NATIVE_ADDON_ENTRIES } = await import('@/lib/wix/native-addons');
    const EXTRA_SEAT_WIX_ID = WIX_NATIVE_ADDON_ENTRIES['addon-extra-seat'].id;
    const COLD_DARK_WIX_ID = WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark'].id;
    stubManagedAppEnv();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CLAIM_SECRET);

    // 1. Finding #1a: Guest checkout (no event.memberId) resolves memberId from Loyalty Account & filters Pricing Plans by buyerIds
    let guestPlansUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-f1a', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({
            loyaltyAccounts: [{ id: 'acc-guest-mid', contactId: 'contact-guest-mid', memberId: 'member-from-acct-99', revision: 2, points: { balance: 0 } }],
          });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) {
          guestPlansUrl = url;
          return jsonResponse({
            orders: [{ status: 'ACTIVE', buyer: { memberId: 'member-from-acct-99' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
          });
        }
        if (url.endsWith('/earn-points')) return jsonResponse({ account: { id: 'acc-guest-mid', revision: 3, points: { balance: 1035 } } });
        if (url.includes('/ecom/v1/payments/orders/')) return jsonResponse({ orderTransactions: { payments: [] } });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const guestEarned = await settlePaidOrderLoyalty(
      basePaidEvent({ orderId: 'ord-guest-memberid', contactId: 'contact-guest-mid', orderTotalIls: 690 }),
      { now: NOW }
    );
    expect(guestPlansUrl).toContain('buyerIds=member-from-acct-99');
    expect(guestEarned).toMatchObject({ action: 'earned', earnedIls: 1035 }); // Captain 1.5x via 5-pack!

    // 2. Audit #2: Guest checkout (no memberId) under strict:true skips Pricing Plans scan completely
    // so guest flight webhooks never fail with 503 even when the site has >100 Flight Track orders.
    resetManagedWixAppAuthForTests();
    let guestPlanCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-f1b', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) {
          guestPlanCalls += 1;
          throw new Error('Unexpected unfiltered Pricing Plans scan for guest');
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    await expect(fetchMember24mRankHistory('contact-guest-no-memberid', NOW, { strict: true })).resolves.toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 0,
      hasFivePackTrack: false,
      hasTenPackTrack: false,
    });
    expect(guestPlanCalls).toBe(0);

    // 3. Finding #2: Contact-mismatched loyalty holds WITH bookedAddOns or Cockpit Perks release hold on reconcile & earn points on settle
    resetManagedWixAppAuthForTests();
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 10 * 60_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const mkHoldClaim = (opts: { packageId: string; serviceId: string; flightDate: string; discountIls: number; holdId: string; upgradeId?: 'extra_jumpseat' | 'offpeak_plus_30m' | 'offpeak_module' }) =>
      issuePromotionClaim({
        promoKind: 'loyalty',
        ...opts,
        identityKeys: ['e:pilot@example.com'],
        secret: CLAIM_SECRET,
        now: new Date(holdCreatedMs),
        ttlSeconds: 600,
      });

    const directAddonToken = await mkHoldClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-20', discountIls: 150, holdId: 'hold-direct-addon' });
    const perkJumpseatUnappliedToken = await mkHoldClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-21', discountIls: 90, holdId: 'hold-jumpseat-unapplied', upgradeId: 'extra_jumpseat' });
    const perkJumpseatAppliedToken = await mkHoldClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-22', discountIls: 90, holdId: 'hold-jumpseat-applied', upgradeId: 'extra_jumpseat' });
    const perkPlus30UnappliedToken = await mkHoldClaim({ packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-23', discountIls: 160, holdId: 'hold-plus30-unapplied', upgradeId: 'offpeak_plus_30m' });
    const perkModuleUnappliedToken = await mkHoldClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-24', discountIls: 200, holdId: 'hold-module-unapplied', upgradeId: 'offpeak_module' });
    const unknownAddonToken = await mkHoldClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-25', discountIls: 150, holdId: 'hold-unknown-addon' });

    const releasedHoldDescs: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-f2-rec', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              // Direct discount hold + Extra Jumpseat add-on, paid full 690 + 90 = 780 -> UNAPPLIED -> release!
              {
                booking: { status: 'CONFIRMED', startDate: '2026-11-20T10:00:00.000Z', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } }, bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], additionalFields: [{ id: CLAIM_FIELD_ID, value: directAddonToken }] },
                order: { bookingPrice: { amount: '780' } },
              },
              // extra_jumpseat perk + Extra Jumpseat add-on, paid full 690 + 90 = 780 -> UNAPPLIED -> release!
              {
                booking: { status: 'CONFIRMED', startDate: '2026-11-21T10:00:00.000Z', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } }, bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], additionalFields: [{ id: CLAIM_FIELD_ID, value: perkJumpseatUnappliedToken }] },
                order: { bookingPrice: { amount: '780' } },
              },
              // extra_jumpseat perk + Extra Jumpseat add-on, paid discounted 690 -> APPLIED -> MUST NOT release!
              {
                booking: { status: 'CONFIRMED', startDate: '2026-11-22T10:00:00.000Z', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } }, bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], additionalFields: [{ id: CLAIM_FIELD_ID, value: perkJumpseatAppliedToken }] },
                order: { bookingPrice: { amount: '690' } },
              },
              // offpeak_plus_30m perk on 90m, paid full 850 -> UNAPPLIED -> release!
              {
                booking: { status: 'CONFIRMED', startDate: '2026-11-23T10:00:00.000Z', bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID } }, additionalFields: [{ id: CLAIM_FIELD_ID, value: perkPlus30UnappliedToken }] },
                order: { bookingPrice: { amount: '850' } },
              },
              // offpeak_module perk + Cold & Dark add-on (200), paid full 690 + 200 = 890 -> UNAPPLIED -> release!
              {
                booking: { status: 'CONFIRMED', startDate: '2026-11-24T10:00:00.000Z', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } }, bookedAddOns: [{ id: COLD_DARK_WIX_ID }], additionalFields: [{ id: CLAIM_FIELD_ID, value: perkModuleUnappliedToken }] },
                order: { bookingPrice: { amount: '890' } },
              },
              // Unknown unpriceable add-on -> fail safe -> MUST NOT release!
              {
                booking: { status: 'CONFIRMED', startDate: '2026-11-25T10:00:00.000Z', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } }, bookedAddOns: [{ id: 'unknown-addon-guid' }], additionalFields: [{ id: CLAIM_FIELD_ID, value: unknownAddonToken }] },
                order: { bookingPrice: { amount: '780' } },
              },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as { amount: number; description: string; revision: number };
          releasedHoldDescs.push(body.description);
          return jsonResponse({ account: { id: 'acc-f2', revision: body.revision + 1, points: { balance: 100 + body.amount } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const recRes = await reconcileExpiredLoyaltyHolds(
      {
        accountId: 'acc-f2', contactId: 'contact-f2', balanceIls: 100, totalEarnedIls: 5000, revision: '10', lastActivityAt: holdCreatedIso,
        transactions: [
          { id: 't1', type: 'ADJUST', amountIls: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-direct-addon'), createdAt: holdCreatedIso },
          { id: 't2', type: 'ADJUST', amountIls: -450, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-21', 'hold-jumpseat-unapplied'), createdAt: holdCreatedIso },
          { id: 't3', type: 'ADJUST', amountIls: -450, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-22', 'hold-jumpseat-applied'), createdAt: holdCreatedIso },
          { id: 't4', type: 'ADJUST', amountIls: -900, description: formatLoyaltyHoldDescription('pkg-ultimate-90', '2026-11-23', 'hold-plus30-unapplied'), createdAt: holdCreatedIso },
          { id: 't5', type: 'ADJUST', amountIls: -1100, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-24', 'hold-module-unapplied'), createdAt: holdCreatedIso },
          { id: 't6', type: 'ADJUST', amountIls: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-unknown-addon'), createdAt: holdCreatedIso },
        ],
      },
      NOW
    );
    expect(recRes.releasedCount).toBe(4);
    expect(recRes.releasedIls).toBe(1500 + 450 + 900 + 1100);
    expect(releasedHoldDescs).toEqual([
      expect.stringContaining('[hold-release:hold-direct-addon]'),
      expect.stringContaining('[hold-release:hold-jumpseat-unapplied]'),
      expect.stringContaining('[hold-release:hold-plus30-unapplied]'),
      expect.stringContaining('[hold-release:hold-module-unapplied]'),
    ]);

    // Settlement side: contact-mismatched extra_jumpseat booking paid full ₪780 earns 780 pts instead of forfeiting hold!
    resetManagedWixAppAuthForTests();
    const BK_UNAPPLIED_JS = 'bbbbbbbb-1111-4222-8333-bbbbbbbbbbbb';
    const BK_UNAPPLIED_PLUS30 = 'cccccccc-1111-4222-8333-cccccccccccc';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-f2-set', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          const body = JSON.parse(String(init?.body)) as { query: { filter: { 'booking.id'?: { $in?: string[] } } } };
          const ids = body.query.filter['booking.id']?.$in ?? [];
          if (ids.includes(BK_UNAPPLIED_JS)) {
            return jsonResponse({
              extendedBookings: [{
                booking: { id: BK_UNAPPLIED_JS, status: 'CONFIRMED', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } }, bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], additionalFields: [{ id: CLAIM_FIELD_ID, value: perkJumpseatUnappliedToken }] },
                order: { bookingPrice: { amount: '780' } },
              }],
            });
          }
          if (ids.includes(BK_UNAPPLIED_PLUS30)) {
            return jsonResponse({
              extendedBookings: [{
                booking: { id: BK_UNAPPLIED_PLUS30, status: 'CONFIRMED', bookedEntity: { slot: { serviceId: ULTIMATE_90_SERVICE_ID } }, additionalFields: [{ id: CLAIM_FIELD_ID, value: perkPlus30UnappliedToken }] },
                order: { bookingPrice: { amount: '850' } },
              }],
            });
          }
          return jsonResponse({ extendedBookings: [] });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-f2s', contactId: 'contact-pilot-1', memberId: 'mem-f2s', revision: 3, points: { balance: 100 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) return jsonResponse({ loyaltyTransactions: [] });
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        if (url.endsWith('/earn-points')) {
          const body = JSON.parse(String(init?.body)) as { amount: number };
          return jsonResponse({ account: { id: 'acc-f2s', revision: 4, points: { balance: 100 + body.amount } } });
        }
        if (url.includes('/ecom/v1/payments/orders/')) return jsonResponse({ orderTransactions: { payments: [] } });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const settleJsFull = await settlePaidOrderLoyalty(
      basePaidEvent({ orderId: 'ord-f2-js-full', orderTotalIls: 780, lineItems: [{ serviceId: BK_UNAPPLIED_JS, quantity: 1, priceIls: 780 }] }),
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(settleJsFull).toMatchObject({ action: 'earned', earnedIls: 780 });

    const settlePlus30Full = await settlePaidOrderLoyalty(
      basePaidEvent({ orderId: 'ord-f2-plus30-full', orderTotalIls: 850, lineItems: [{ serviceId: BK_UNAPPLIED_PLUS30, quantity: 1, priceIls: 850 }] }),
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(settlePlus30Full).toMatchObject({ action: 'earned', earnedIls: 850 });

    // 4. Finding #10: resolveMemberCrewClubSnapshot reads up to 4 pages of transactions (beyond 25) while single-page accounts still make 1 request
    resetManagedWixAppAuthForTests();
    let txPageCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-f10', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-f10', contactId: 'contact-f10', memberId: 'mem-f10', revision: 4, points: { balance: 900, earned: 900 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          txPageCalls += 1;
          const body = JSON.parse(String(init?.body)) as { query: { cursorPaging: { cursor?: string } } };
          if (!body.query.cursorPaging.cursor) {
            return jsonResponse({
              loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({
                id: `tx-adj-${i}`, transactionType: 'ADJUST', amount: 10, description: 'Misc bonus', createdDate: '2026-11-10T10:00:00.000Z',
              })),
              pagingMetadata: { hasNext: true, cursors: { next: 'cur-page-2' } },
            });
          }
          return jsonResponse({
            loyaltyTransactions: [
              { id: 'tx-flight-p2', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-p2-1]', createdDate: '2026-10-20T10:00:00.000Z' },
              { id: 'tx-flight-p2b', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-p2-2]', createdDate: '2026-09-20T10:00:00.000Z' },
            ],
            pagingMetadata: { hasNext: false },
          });
        }
        if (url.includes('/extended-bookings/query')) return jsonResponse({ extendedBookings: [] });
        if (url.includes('/pricing-plans/v2/orders?')) return jsonResponse({ orders: [] });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );
    const snapF10 = await resolveMemberCrewClubSnapshot({ id: 'mem-f10', contactId: 'contact-f10' }, NOW);
    expect(txPageCalls).toBe(2);
    expect(snapF10.recentTransactions).toHaveLength(27);
    expect(snapF10.qualifyingFlights24m).toBe(2);
    expect(snapF10.rank.id).toBe('first_officer');
    expect(snapF10.withinCurrencyWindow).toBe(true);
  });

  it('Audit #1 & #9 regressions: direct ₪200 discount on Captain 60 + Cold & Dark settles/restores hold, and reverseOrderLoyalty restores booking-level claim alongside inline birthday claim', async () => {
    const { WIX_NATIVE_ADDON_ENTRIES } = await import('@/lib/wix/native-addons');
    const COLD_DARK_WIX_ID = WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark'].id;
    const DISCOVERY_30_SERVICE_ID = wixServiceIdFor('pkg-discovery-30')!;
    stubManagedAppEnv();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CLAIM_SECRET);

    // --- Audit #1: Captain 60 (₪690) + Cold & Dark (+₪200) with direct ₪200 (2,000-pt) discount -> paidPriceIls = 690 ---
    const direct200Token = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-26',
      discountIls: 200,
      holdId: 'hold-direct-cold-dark',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: NOW,
      ttlSeconds: 600,
    });

    // (1a) Inline line-item claim with booking ID -> bookingServiceMap resolves bookedAddOns BEFORE extractVerifiedLineItemClaims
    const BK_COLD_DARK = 'dddddddd-1111-4222-8333-dddddddddddd';
    const settleMarkers: string[] = [];
    const earnCalls: unknown[] = [];
    const reverseRestores: Array<{ amount: number; description: string }> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-a1', expires_in: 3600 });
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              {
                booking: {
                  id: BK_COLD_DARK,
                  status: 'CONFIRMED',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  bookedAddOns: [{ id: COLD_DARK_WIX_ID, quantity: 1 }],
                },
                order: { bookingPrice: { amount: '690' } },
              },
            ],
          });
        }
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-a1', contactId: 'contact-pilot-1', revision: 4, points: { balance: 100 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              {
                id: 'tx-h-cd',
                transactionType: 'ADJUST',
                amount: -2000,
                description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-26', 'hold-direct-cold-dark'),
                createdDate: '2026-11-15T11:00:00.000Z',
              },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as { amount?: number; balance?: number; description: string; revision: number };
          if (body.balance !== undefined) settleMarkers.push(body.description);
          if (body.amount !== undefined) reverseRestores.push({ amount: body.amount, description: body.description });
          return jsonResponse({ account: { id: 'acc-a1', revision: body.revision + 1, points: { balance: 100 + (body.amount ?? 0) } } });
        }
        if (url.endsWith('/earn-points')) {
          earnCalls.push(init?.body);
          return jsonResponse({ account: { id: 'acc-a1', revision: 5, points: { balance: 790 } } });
        }
        if (url.includes('/ecom/v1/payments/orders/')) return jsonResponse({ orderTransactions: { payments: [] } });
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const settledWithBookingAddOn = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-a1-booking',
        orderTotalIls: 690,
        lineItems: [{ serviceId: BK_COLD_DARK, quantity: 1, priceIls: 690, claimToken: direct200Token }],
      }),
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(settledWithBookingAddOn).toEqual({
      action: 'settled-hold',
      earnedIls: 0,
      holdId: 'hold-direct-cold-dark',
      discountIls: 200,
    });
    expect(earnCalls).toHaveLength(0);
    expect(settleMarkers).toEqual([expect.stringContaining('[hold-settled:hold-direct-cold-dark]')]);

    // (1b) Inline line-item claim WITHOUT bookedAddOns (packageId directly on line item) -> fail-safe protects ₪200 reachable add-on price!
    const settledWithoutBookedAddOns = await settlePaidOrderLoyalty(
      basePaidEvent({
        orderId: 'ord-a1-no-addons',
        orderTotalIls: 690,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: direct200Token }],
      }),
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(settledWithoutBookedAddOns).toEqual({
      action: 'settled-hold',
      earnedIls: 0,
      holdId: 'hold-direct-cold-dark',
      discountIls: 200,
    });
    expect(earnCalls).toHaveLength(0);

    // (1c) Cancellation of Captain 60 + Cold & Dark with direct ₪200 discount restores all 2,000 points!
    const reversedDirect200 = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled',
        orderId: 'ord-a1-cancel',
        orderTotalIls: 690,
        lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: direct200Token }],
      }),
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(reversedDirect200).toEqual({
      action: 'reversed',
      restoredIls: 2000,
      revokedIls: 0,
      newBalanceIls: 2100,
    });
    expect(reverseRestores).toEqual([
      { amount: 2000, description: expect.stringContaining('[hold-release:hold-direct-cold-dark]') },
    ]);

    // --- Audit #9: 2-item order with item 1 inline birthday claim + item 2 booking-level loyalty hold claim ---
    resetManagedWixAppAuthForTests();
    const BK_MIXED_LOYALTY = 'eeeeeeee-1111-4222-8333-eeeeeeeeeeee';
    const inlineBirthdayToken = await issuePromotionClaim({
      promoKind: 'birthday',
      packageId: 'pkg-discovery-30',
      serviceId: DISCOVERY_30_SERVICE_ID,
      flightDate: '2026-11-27',
      birthdayMonth: 11,
      birthdayDay: 27,
      discountPercent: 15,
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: NOW,
      ttlSeconds: 600,
    });
    const bookingLoyaltyToken = await issuePromotionClaim({
      promoKind: 'loyalty',
      packageId: 'pkg-captain-60',
      serviceId: CAPTAIN_60_SERVICE_ID,
      flightDate: '2026-11-28',
      discountIls: 150,
      holdId: 'hold-mixed-bk2',
      identityKeys: ['e:pilot@example.com'],
      secret: CLAIM_SECRET,
      now: NOW,
      ttlSeconds: 600,
    });
    const mixedRestores: Array<{ amount: number; description: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith('/oauth2/token')) return jsonResponse({ access_token: 'tok-a9', expires_in: 3600 });
        if (url.endsWith('/loyalty-accounts/v1/accounts/query')) {
          return jsonResponse({ loyaltyAccounts: [{ id: 'acc-a9', contactId: 'contact-pilot-1', revision: 8, points: { balance: 250 } }] });
        }
        if (url.endsWith('/loyalty-transactions/v1/loyalty-transactions/query')) {
          return jsonResponse({
            loyaltyTransactions: [
              {
                id: 'tx-h-mixed',
                transactionType: 'ADJUST',
                amount: -1500,
                description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'hold-mixed-bk2'),
                createdDate: '2026-11-15T11:00:00.000Z',
              },
            ],
          });
        }
        if (url.includes('/extended-bookings/query')) {
          return jsonResponse({
            extendedBookings: [
              {
                booking: {
                  id: BK_MIXED_LOYALTY,
                  status: 'CANCELED',
                  bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } },
                  additionalFields: [{ id: CLAIM_FIELD_ID, value: bookingLoyaltyToken }],
                },
                order: { bookingPrice: { amount: '540' } },
              },
            ],
          });
        }
        if (url.endsWith('/adjust-points')) {
          const body = JSON.parse(String(init?.body)) as { amount: number; description: string; revision: number };
          mixedRestores.push({ amount: body.amount, description: body.description });
          return jsonResponse({ account: { id: 'acc-a9', revision: body.revision + 1, points: { balance: 250 + body.amount } } });
        }
        throw new Error(`Unexpected URL: ${url}`);
      })
    );

    const reversedMixed = await reverseOrderLoyalty(
      basePaidEvent({
        eventType: 'order_canceled',
        orderId: 'ord-a9-mixed',
        orderTotalIls: 922,
        lineItems: [
          { serviceId: DISCOVERY_30_SERVICE_ID, packageId: 'pkg-discovery-30', quantity: 1, priceIls: 382, claimToken: inlineBirthdayToken },
          { serviceId: BK_MIXED_LOYALTY, quantity: 1, priceIls: 540 },
        ],
      }),
      { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
    );
    expect(reversedMixed).toEqual({
      action: 'reversed',
      restoredIls: 1500,
      revokedIls: 0,
      newBalanceIls: 1750,
    });
    expect(mixedRestores).toEqual([
      { amount: 1500, description: expect.stringContaining('[hold-release:hold-mixed-bk2]') },
    ]);
  });
});
