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
import { reverseOrderLoyalty, settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import {
  verifyWixLoyaltyWebhookEvent,
  verifyWixLoyaltyWebhookRequest,
  type WixOrderWebhookEvent,
} from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';
import { resetWixPlansCacheForTests } from '@/lib/wix/plans';
import {
  createWixMockRouter,
  jsonResponse,
  MANAGED_WIX_TEST_ENV,
  makeLoyaltyAccount,
  makeOrderEvent,
  resetLoyaltyTestCaches,
  signCliOrderWebhook,
  stubManagedWixEnv,
  type WixMockRouterConfig,
} from './_support/wix-mock-harness';

const APP_ID = '66666666-7777-4888-9999-aaaaaaaaaaaa';
const FALLBACK_APP_ID = '11111111-2222-4333-8444-555555555555';
const CLAIM_FIELD_ID = '22222222-3333-4444-8555-666666666666';
const CLAIM_SECRET = 'crew-club-settlement-hmac-secret-at-least-32-bytes-long';
const NOW = new Date('2026-11-15T12:00:00.000Z');
const NOW_SEC = Math.floor(NOW.getTime() / 1_000);

const DISCOVERY_30_SERVICE_ID = wixServiceIdFor('pkg-discovery-30')!;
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

async function signWebhookJwt(
  payload: Record<string, unknown>,
  options: { privateKey?: CryptoKey; aud?: string; iss?: string; iat?: number | null; exp?: number | null } = {}
): Promise<string> {
  const jwt = new SignJWT(payload).setProtectedHeader({ alg: 'RS256', typ: 'JWT' });
  jwt.setAudience(options.aud ?? APP_ID);
  jwt.setIssuer(options.iss ?? 'wix.com');
  if (options.iat !== null) jwt.setIssuedAt(options.iat ?? NOW_SEC - 5);
  if (options.exp !== null) jwt.setExpirationTime(options.exp ?? NOW_SEC + 300);
  return jwt.sign(options.privateKey ?? primaryPrivateKey);
}

const mkLoyaltyClaim = (opts: {
  holdId: string;
  discountIls?: number;
  packageId?: string;
  serviceId?: string;
  flightDate?: string;
  upgradeId?: 'extra_jumpseat' | 'offpeak_plus_30m' | 'offpeak_module';
  now?: Date;
  ttlSeconds?: number;
}) =>
  issuePromotionClaim({
    promoKind: 'loyalty',
    packageId: opts.packageId ?? 'pkg-captain-60',
    serviceId: opts.serviceId ?? CAPTAIN_60_SERVICE_ID,
    flightDate: opts.flightDate ?? '2026-11-20',
    discountIls: opts.discountIls ?? 150,
    holdId: opts.holdId,
    ...(opts.upgradeId ? { upgradeId: opts.upgradeId } : {}),
    identityKeys: ['e:pilot@example.com'],
    secret: CLAIM_SECRET,
    now: opts.now ?? new Date('2026-01-01T00:00:00Z'),
    ttlSeconds: opts.ttlSeconds ?? 60,
  });

const mkBirthdayClaim = (opts: {
  packageId?: string;
  serviceId?: string;
  flightDate?: string;
  month?: number;
  day?: number;
  discountPercent?: Parameters<typeof issuePromotionClaim>[0]['discountPercent'];
  now?: Date;
  ttlSeconds?: number;
} = {}) =>
  issuePromotionClaim({
    promoKind: 'birthday',
    packageId: opts.packageId ?? 'pkg-captain-60',
    serviceId: opts.serviceId ?? CAPTAIN_60_SERVICE_ID,
    flightDate: opts.flightDate ?? '2026-11-20',
    birthdayMonth: opts.month ?? 11,
    birthdayDay: opts.day ?? 20,
    ...(opts.discountPercent ? { discountPercent: opts.discountPercent } : {}),
    identityKeys: ['e:pilot@example.com'],
    secret: CLAIM_SECRET,
    now: opts.now ?? NOW,
    ...(opts.ttlSeconds ? { ttlSeconds: opts.ttlSeconds } : {}),
  });

const mkBooking = (opts: {
  id?: string;
  serviceId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  createdDate?: string;
  _createdDate?: string;
  selectedPaymentOption?: string;
  planOrderId?: string;
  payPlanOrderId?: string;
  paymentState?: string;
  finalPrice?: string;
  wixPayAmount?: string;
  bookingPrice?: string;
  claimToken?: string;
  bookedAddOns?: Array<{ id: string; quantity?: number }>;
} = {}): Record<string, unknown> => {
  const paymentDetails: Record<string, unknown> = {};
  if (opts.paymentState) paymentDetails.state = opts.paymentState;
  if (opts.payPlanOrderId) paymentDetails.planOrderId = opts.payPlanOrderId;
  if (opts.finalPrice !== undefined) paymentDetails.balance = { finalPrice: { amount: opts.finalPrice } };
  if (opts.wixPayAmount !== undefined) paymentDetails.wixPayDetails = { orderAmount: opts.wixPayAmount };
  return {
    ...(opts.bookingPrice !== undefined ? { order: { bookingPrice: { amount: opts.bookingPrice } } } : {}),
    booking: {
      ...(opts.id ? { id: opts.id } : {}),
      status: opts.status ?? 'CONFIRMED',
      ...(opts.selectedPaymentOption ? { selectedPaymentOption: opts.selectedPaymentOption } : {}),
      ...(opts.startDate ? { startDate: opts.startDate } : {}),
      ...(opts.endDate ? { endDate: opts.endDate } : {}),
      ...(opts.createdDate ? { createdDate: opts.createdDate } : {}),
      ...(opts._createdDate ? { _createdDate: opts._createdDate } : {}),
      bookedEntity: {
        slot: { serviceId: opts.serviceId ?? CAPTAIN_60_SERVICE_ID },
        ...(opts.planOrderId ? { planOrderId: opts.planOrderId } : {}),
      },
      ...(Object.keys(paymentDetails).length > 0 ? { paymentDetails } : {}),
      ...(opts.bookedAddOns ? { bookedAddOns: opts.bookedAddOns } : {}),
      ...(opts.claimToken ? { additionalFields: [{ id: CLAIM_FIELD_ID, value: opts.claimToken }] } : {}),
    },
  };
};

const holdAccount = (
  accountId: string,
  balanceIls: number,
  transactions: WixLoyaltyTransaction[],
  opts: { contactId?: string; revision?: string; lastActivityAt?: string; totalEarnedIls?: number } = {}
): WixLoyaltyAccountSummary => ({
  accountId,
  contactId: opts.contactId ?? `contact-${accountId}`,
  balanceIls,
  totalEarnedIls: opts.totalEarnedIls ?? 500,
  ...(opts.revision ? { revision: opts.revision } : {}),
  lastActivityAt: opts.lastActivityAt ?? transactions[0]?.createdAt ?? NOW.toISOString(),
  transactions,
});

const holdTx = (id: string, pkg: string, date: string, holdId: string, amountIls: number, createdAt: string): WixLoyaltyTransaction => ({
  id,
  type: 'ADJUST',
  amountIls,
  description: formatLoyaltyHoldDescription(pkg, date, holdId),
  createdAt,
});

beforeEach(resetLoyaltyTestCaches);

afterEach(() => {
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lib/wix/loyalty-config (Phase 1.5 webhook & cron settings)', () => {
  const SAMPLE_PEM = '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A\n-----END PUBLIC KEY-----';
  const FALLBACK_PEM = '-----BEGIN PUBLIC KEY-----\nFALLBACKKEY\n-----END PUBLIC KEY-----';

  it('prefers dedicated webhook env vars, falls back to pricing-provider vars, fails closed when malformed, and enforces >=32-byte cron secret', () => {
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, `  ${APP_ID}  `);
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV, `  ${SAMPLE_PEM}  `);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', FALLBACK_APP_ID);
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', FALLBACK_PEM);
    expect(getWixLoyaltyWebhookConfig()).toEqual({ appId: APP_ID, publicKey: SAMPLE_PEM });

    vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, '');
    vi.stubEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV, '   ');
    expect(getWixLoyaltyWebhookConfig()).toEqual({ appId: FALLBACK_APP_ID, publicKey: FALLBACK_PEM });

    for (const [id, pem] of [['', ''], [APP_ID, ''], ['not-a-valid-uuid', SAMPLE_PEM], [APP_ID, 'raw-not-a-pem-key']]) {
      vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID', '');
      vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY', '');
      vi.stubEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV, id);
      vi.stubEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV, pem);
      expect(getWixLoyaltyWebhookConfig()).toBeNull();
    }

    vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, '');
    expect(getWixLoyaltyCronSecret()).toBeNull();
    vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, 'a'.repeat(31));
    expect(getWixLoyaltyCronSecret()).toBeNull();
    vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, `  ${'b'.repeat(32)}  `);
    expect(getWixLoyaltyCronSecret()).toBe('b'.repeat(32));
    vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, 'ש'.repeat(16));
    expect(getWixLoyaltyCronSecret()).toBe('ש'.repeat(16));
  });
});

describe('verifyPromotionClaimForSettlement', () => {
  it('verifies expired-TTL valid HMAC claims (loyalty & birthday) while rejecting tampered or malformed tokens', async () => {
    const issuedAt = new Date('2026-01-01T10:00:00.000Z');
    const loyaltyToken = await mkLoyaltyClaim({ holdId: 'hold-abc-123', flightDate: '2026-01-10', now: issuedAt });
    const birthdayToken = await mkBirthdayClaim({ flightDate: '2026-01-10', month: 1, day: 10, now: issuedAt, ttlSeconds: 60 });

    expect(await verifyPromotionClaim(loyaltyToken, CLAIM_SECRET, NOW)).toBeNull();
    expect(await verifyPromotionClaim(birthdayToken, CLAIM_SECRET, NOW)).toBeNull();

    expect(await verifyPromotionClaimForSettlement(loyaltyToken, CLAIM_SECRET)).toMatchObject({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', discountIls: 150, holdId: 'hold-abc-123', discountPercent: 0,
    });
    expect(await verifyPromotionClaimForSettlement(birthdayToken, CLAIM_SECRET)).toMatchObject({
      promoKind: 'birthday', packageId: 'pkg-captain-60', discountPercent: 15, birthdayMonthDay: '01-10',
    });

    const [encPayload, encSig] = loyaltyToken.split('.');
    const flippedSig = (encSig![0] === 'A' ? 'B' : 'A') + encSig!.slice(1);
    for (const [tok, sec] of [
      [`${encPayload}.${flippedSig}`, CLAIM_SECRET],
      [loyaltyToken, 'another-secret-that-is-also-at-least-thirty-two-bytes'],
      ['not-even-two-parts', CLAIM_SECRET],
      ['a.b.c', CLAIM_SECRET],
      ['!!!.???', CLAIM_SECRET],
      ['e30.AAAA', CLAIM_SECRET],
    ]) {
      expect(await verifyPromotionClaimForSettlement(tok, sec)).toBeNull();
    }
  });
});

describe('lib/wix/loyalty-rank-history', () => {
  it('returns empty history for blank contactId without network calls and aggregates bookings + 5/10-pack plans with 401 retry & name/price fallbacks', async () => {
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await fetchMember24mRankHistory('   ', NOW)).toEqual({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false });
    expect(noopFetch).not.toHaveBeenCalled();

    stubManagedWixEnv({ WIX_PLAN_ID_FOUNDATIONS_5X60: 'wix-plan-5x60' });
    let plansCalls = 0;
    let tokenCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${++tokenCalls}`, expires_in: 3600 }),
      extendedBookings: [
        mkBooking({ startDate: '2026-09-01T10:00:00Z', endDate: '2026-09-01T11:00:00Z' }),
        mkBooking({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-06-15T10:00:00Z' }),
        mkBooking({ startDate: '2026-12-01T10:00:00Z', endDate: '2026-12-01T11:00:00Z' }), // future
        mkBooking({ serviceId: CORPORATE_SERVICE_ID, startDate: '2026-05-01T10:00:00Z', endDate: '2026-05-01T14:00:00Z' }), // corporate
        mkBooking({ startDate: '2024-01-01T10:00:00Z', endDate: '2024-01-01T11:00:00Z' }), // >24m
        mkBooking({ status: 'CANCELED', startDate: '2026-08-01T10:00:00Z' }),
        mkBooking({ startDate: 'invalid-date' }),
        mkBooking({ serviceId: 'unknown-service-id', startDate: '2026-08-10T10:00:00Z' }),
        { invalidEntry: true },
      ],
      pricingPlanOrders: () => {
        if (++plansCalls === 1) return jsonResponse({ error: 'expired' }, 401);
        return {
          orders: [
            { planId: 'wix-plan-5x60', status: 'ACTIVE', buyer: { contactId: 'contact-rank-1' }, createdDate: '2026-08-01T10:00:00Z', priceDetails: { subtotal: { amount: '2750' } } },
            { planName: 'Captains Course 10 × 90 min', status: 'ENDED', buyer: { contactId: 'contact-rank-1' }, _createdDate: '2026-03-01T10:00:00Z', priceDetails: { subtotal: { amount: 0 }, total: 'not-num' } },
            { planId: 'wix-plan-5x60', status: 'ACTIVE', buyer: { contactId: 'other-contact' }, createdDate: '2026-08-15T10:00:00Z', planPrice: 2750 },
            { planId: 'wix-plan-5x60', status: 'CANCELED', buyer: { contactId: 'contact-rank-1' }, createdDate: '2026-07-01T10:00:00Z', planPrice: 2750 },
            { planName: 'Flight Foundations 5x60', status: 'ENDED', buyer: { contactId: 'contact-rank-1' }, createdDate: '2023-01-01T10:00:00Z', planPrice: 2750 },
            { planName: 'Flight Foundations 5x60', status: 'ACTIVE', buyer: { contactId: 'contact-rank-1' }, createdDate: '2027-01-01T10:00:00Z', planPrice: 2750 },
          ],
        };
      },
    });
    expect(await fetchMember24mRankHistory('contact-rank-1', NOW, { memberId: 'mem-rank-1' })).toEqual({
      qualifyingFlights24m: 2, qualifyingSpendIls24m: 690 + 850 + 2750 + 5950, hasFivePackTrack: true, hasTenPackTrack: true,
    });
    expect(plansCalls).toBe(2);

    // Price fallback, PRO audience name, and custom session-name inference
    createWixMockRouter({
      extendedBookings: [],
      pricingPlanOrders: [
        { status: 'ACTIVE', buyer: { contactId: 'contact-plans' }, priceDetails: { total: 3390 } },
        { status: 'ACTIVE', buyer: { contactId: 'contact-plans' }, planName: 'Interview Prep 5x60 PRO', planPrice: '4100' },
        { status: 'ENDED', buyer: { memberId: 'contact-plans' }, planName: 'VIP 10-pack special', planPrice: 5000 },
        { status: 'ACTIVE', buyer: { contactId: 'contact-plans' }, planName: 'Custom 5 flights', planPrice: 2000 },
        { status: 'ACTIVE', buyer: { contactId: 'contact-plans' }, planName: 'Intro 3 sessions', planPrice: 999 },
      ],
    });
    expect(await fetchMember24mRankHistory('contact-plans', NOW, { memberId: 'mem-plans' })).toEqual({
      qualifyingFlights24m: 0, qualifyingSpendIls24m: 3390 + 4100 + 5000 + 2000 + 999, hasFivePackTrack: true, hasTenPackTrack: true,
    });
  });

  it('degrades gracefully when bookings/plans fail or credentials are absent', async () => {
    const empty = { qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false };
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    expect(await fetchMember24mRankHistory('contact-nocreds', NOW)).toEqual(empty);

    stubManagedWixEnv();
    createWixMockRouter({
      extendedBookings: () => { throw new Error('bookings network down'); },
      pricingPlanOrders: [{ status: 'ACTIVE', buyer: { contactId: 'contact-partial' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
    });
    expect(await fetchMember24mRankHistory('contact-partial', NOW, { memberId: 'mem-partial' })).toEqual({
      qualifyingFlights24m: 0, qualifyingSpendIls24m: 2750, hasFivePackTrack: true, hasTenPackTrack: false,
    });

    createWixMockRouter({ extendedBookings: [], pricingPlanOrders: jsonResponse({ error: 'plans down' }, 500) });
    expect(await fetchMember24mRankHistory('contact-500', NOW, { memberId: 'mem-500' })).toEqual(empty);

    createWixMockRouter({ extendedBookings: [], pricingPlanOrders: () => { throw new Error('plans socket reset'); } });
    expect(await fetchMember24mRankHistory('contact-throw', NOW, { memberId: 'mem-throw' })).toEqual(empty);
  });
});

describe('lib/wix/loyalty-hold-reconcile', () => {
  it('formats, parses, extracts resolved holds, and skips upstream calls when no expired unresolved holds exist', async () => {
    const desc = formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold_99');
    expect(desc).toBe('Crew Club checkout hold (pkg-captain-60 2026-11-20) [hold:hold_99]');
    expect(parseLoyaltyHoldTransaction({ id: 't1', type: 'ADJUST', amountIls: -120, description: `  ${desc}  `, createdAt: '2026-11-15T10:00:00Z' }))
      .toEqual({ holdId: 'hold_99', packageId: 'pkg-captain-60', flightDate: '2026-11-20', amountIls: 120 });

    for (const bad of [
      { id: 't2', type: 'ADJUST' as const, amountIls: 120, description: desc, createdAt: '' },
      { id: 't3', type: 'ADJUST' as const, amountIls: 0, description: desc, createdAt: '' },
      { id: 't4', type: 'ADJUST' as const, amountIls: Number.NaN, description: desc, createdAt: '' },
      { id: 't5', type: 'ADJUST' as const, amountIls: -50, description: 'Other adjustment', createdAt: '' },
    ]) expect(parseLoyaltyHoldTransaction(bad)).toBeNull();

    const resolved = extractResolvedHoldIds([
      { id: '1', type: 'ADJUST', amountIls: 100, description: 'Released [hold-release:h-rel]', createdAt: '' },
      { id: '2', type: 'ADJUST', amountIls: 0, description: 'Settled [hold-settled:h-set]', createdAt: '' },
      { id: '3', type: 'ADJUST', amountIls: 50, description: 'Crew Club claim rollback [hold:h-rb]', createdAt: '' },
      { id: '4', type: 'ADJUST', amountIls: -50, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'h-open'), createdAt: '' },
      { id: '5', type: 'ADJUST', amountIls: 0, description: '', createdAt: '' },
    ]);
    expect([...resolved].sort()).toEqual(['h-rb', 'h-rel', 'h-set']);

    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    const freshTime = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS + 60_000).toISOString();
    const expiredTime = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();
    const account = holdAccount('acc-no-calls', 200, [
      holdTx('h1', 'pkg-captain-60', '2026-11-20', 'fresh-1', -100, freshTime),
      holdTx('h2', 'pkg-captain-60', '2026-11-21', 'done-1', -80, expiredTime),
      { id: 'h2-rel', type: 'ADJUST', amountIls: 80, description: 'Crew Club expired hold release [hold-release:done-1]', createdAt: expiredTime },
      holdTx('h3', 'pkg-captain-60', '2026-11-22', 'bad-date', -50, 'not-a-timestamp'),
    ], { lastActivityAt: freshTime });
    expect(await reconcileExpiredLoyaltyHolds(account, NOW)).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(noopFetch).not.toHaveBeenCalled();
  });

  it('reconciles abandoned holds while respecting Israel-date matches, Birthday claims, timestamp causality, plan-paid exclusions, and 1-to-1 legacy matching', async () => {
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const nineDaysEarlierIso = new Date(holdCreatedMs - 9 * 86_400_000).toISOString();
    const oneMinLaterIso = new Date(holdCreatedMs + 60_000).toISOString();

    // 1. Israel-date confirmed booking skips hold; abandoned + duplicate holdId refunds once
    stubManagedWixEnv();
    const w1 = createWixMockRouter({
      extendedBookings: [
        mkBooking({ startDate: '2026-11-19T22:30:00.000Z' }), // 2026-11-20 00:30 IST
        mkBooking({ status: 'CANCELED', serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-25T10:00:00.000Z' }),
        mkBooking({ serviceId: 'unmapped-svc', startDate: '2026-11-25T10:00:00.000Z' }),
      ],
      loyaltyAccountById: { account: { id: 'acc-rec', revision: 2 } },
      adjustPoints: (c) => ({ account: { id: 'acc-rec', revision: 3, points: { balance: 150 + Number((c.body as { amount: number }).amount) } } }),
    });
    expect(
      await reconcileExpiredLoyaltyHolds(
        holdAccount('acc-rec', 150, [
          holdTx('tx-booked', 'pkg-captain-60', '2026-11-20', 'hold-confirmed', -100, holdCreatedIso),
          holdTx('tx-abandoned-1', 'pkg-ultimate-90', '2026-11-25', 'hold-abandoned', -175, holdCreatedIso),
          holdTx('tx-abandoned-dup', 'pkg-ultimate-90', '2026-11-25', 'hold-abandoned', -175, holdCreatedIso),
        ]),
        NOW
      )
    ).toEqual({ releasedCount: 1, releasedIls: 175, updatedBalanceIls: 325 });
    expect(w1.bodiesFor('/adjust-points')).toEqual([
      { amount: 175, description: 'Crew Club expired hold release (pkg-ultimate-90 2026-11-25) [hold-release:hold-abandoned]', revision: 2 },
    ]);

    // 2. Birthday booking never swallows loyalty hold (verified secret path)
    const birthdayToken = await mkBirthdayClaim({ now: new Date(nineDaysEarlierIso), ttlSeconds: 600 });
    resetManagedWixAppAuthForTests();
    stubManagedWixEnv({ WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET });
    const wb = createWixMockRouter({
      extendedBookings: [
        mkBooking({ startDate: '2026-11-20T10:00:00.000Z', createdDate: nineDaysEarlierIso, claimToken: birthdayToken }),
        mkBooking({ startDate: '2026-11-20T12:00:00.000Z', createdDate: oneMinLaterIso, claimToken: birthdayToken }),
      ],
      adjustPoints: (c) => ({ account: { id: 'acc-bday', revision: 4, points: { balance: 200 + Number((c.body as { amount: number }).amount) } } }),
    });
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-bday', 200, [holdTx('tx-hb', 'pkg-captain-60', '2026-11-20', 'hold-after-bday', -150, holdCreatedIso)], { revision: '3' }), NOW))
      .toEqual({ releasedCount: 1, releasedIls: 150, updatedBalanceIls: 350 });
    expect(wb.bodiesFor('/adjust-points')[0]).toMatchObject({ amount: 150, revision: 3 });

    // 2b. Missing claim secret fails closed (never trusts unsigned base64 loyalty claims)
    resetManagedWixAppAuthForTests();
    stubManagedWixEnv({ WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: '' });
    const unsignedLoyaltyClaim = await mkLoyaltyClaim({ holdId: 'hold-unsigned-only', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID });
    const wu = createWixMockRouter({
      extendedBookings: [
        mkBooking({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-28T10:00:00.000Z', createdDate: nineDaysEarlierIso, claimToken: unsignedLoyaltyClaim }),
      ],
      adjustPoints: (c) => ({ account: { id: 'acc-unsig', revision: 5, points: { balance: 200 + Number((c.body as { amount: number }).amount) } } }),
    });
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-unsig', 200, [holdTx('tx-hu', 'pkg-ultimate-90', '2026-11-20', 'hold-unsigned-only', -150, holdCreatedIso)], { revision: '4' }), NOW))
      .toEqual({ releasedCount: 1, releasedIls: 150, updatedBalanceIls: 350 });
    expect(wu.bodiesFor('/adjust-points')).toHaveLength(1);

    // 2c. Active PENDING booking carrying a signed loyalty claim protects its hold from premature release
    resetManagedWixAppAuthForTests();
    stubManagedWixEnv({ WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET });
    const pendingLoyaltyClaim = await mkLoyaltyClaim({ holdId: 'hold-pending-active', discountIls: 150, now: new Date(holdCreatedIso), ttlSeconds: 600 });
    const wp = createWixMockRouter({
      extendedBookings: [
        mkBooking({ status: 'PENDING', startDate: '2026-11-20T10:00:00.000Z', createdDate: oneMinLaterIso, claimToken: pendingLoyaltyClaim }),
      ],
      adjustPoints: () => { throw new Error('must not release hold protected by PENDING booking'); },
    });
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-pend', 200, [holdTx('tx-hpnd', 'pkg-captain-60', '2026-11-20', 'hold-pending-active', -150, holdCreatedIso)], { revision: '6' }), NOW))
      .toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(wp.callsFor('/adjust-points')).toHaveLength(0);

    // 3. Timestamp causality on claimless legacy bookings (9d before, 2m before via _createdDate, 2h after)
    resetManagedWixAppAuthForTests();
    stubManagedWixEnv();
    const wt = createWixMockRouter({
      extendedBookings: [
        mkBooking({ startDate: '2026-11-20T10:00:00.000Z', createdDate: nineDaysEarlierIso }),
        mkBooking({ startDate: '2026-11-20T11:00:00.000Z', _createdDate: new Date(holdCreatedMs - 120_000).toISOString() }),
        mkBooking({ startDate: '2026-11-20T14:00:00.000Z', createdDate: new Date(holdCreatedMs + 7_200_000).toISOString() }),
      ],
      adjustPoints: (c) => ({ account: { id: 'acc-ts', revision: 6, points: { balance: 100 + Number((c.body as { amount: number }).amount) } } }),
    });
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-ts', 100, [holdTx('tx-ht', 'pkg-captain-60', '2026-11-20', 'hold-causal-1', -120, holdCreatedIso)], { revision: '5' }), NOW))
      .toEqual({ releasedCount: 1, releasedIls: 120, updatedBalanceIls: 220 });
    expect(wt.bodiesFor('/adjust-points')).toHaveLength(1);

    // 4. Plan-paid bookings (PAID_WITH_PLAN & planOrderId) excluded
    resetManagedWixAppAuthForTests();
    createWixMockRouter({
      extendedBookings: [
        mkBooking({ startDate: '2026-11-20T10:00:00.000Z', createdDate: oneMinLaterIso, paymentState: 'PAID_WITH_PLAN' }),
        mkBooking({ startDate: '2026-11-20T12:00:00.000Z', createdDate: oneMinLaterIso, planOrderId: 'plan-ord-booked' }),
        mkBooking({ startDate: '2026-11-20T14:00:00.000Z', createdDate: oneMinLaterIso, payPlanOrderId: 'plan-ord-pay' }),
      ],
      adjustPoints: (c) => ({ account: { id: 'acc-plan-ex', revision: 8, points: { balance: 50 + Number((c.body as { amount: number }).amount) } } }),
    });
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-plan-ex', 50, [holdTx('tx-hp', 'pkg-captain-60', '2026-11-20', 'hold-vs-plan', -90, holdCreatedIso)], { revision: '7' }), NOW))
      .toEqual({ releasedCount: 1, releasedIls: 90, updatedBalanceIls: 140 });

    // 5. Single claimless legacy booking consumes newer hold only, releasing older abandoned hold on same pair
    resetManagedWixAppAuthForTests();
    const olderHoldIso = new Date(holdCreatedMs - 300_000).toISOString();
    const wl = createWixMockRouter({
      extendedBookings: [mkBooking({ startDate: '2026-11-20T10:00:00.000Z', createdDate: new Date(holdCreatedMs + 120_000).toISOString() })],
      adjustPoints: (c) => ({ account: { id: 'acc-leg-pos', revision: 10, points: { balance: 80 + Number((c.body as { amount: number }).amount) } } }),
    });
    expect(
      await reconcileExpiredLoyaltyHolds(
        holdAccount('acc-leg-pos', 80, [
          holdTx('tx-newer', 'pkg-captain-60', '2026-11-20', 'hold-legacy-matched', -100, holdCreatedIso),
          holdTx('tx-older', 'pkg-captain-60', '2026-11-20', 'hold-legacy-extra', -110, olderHoldIso),
        ], { revision: '9' }),
        NOW
      )
    ).toEqual({ releasedCount: 1, releasedIls: 110, updatedBalanceIls: 190 });
    expect(wl.bodiesFor('/adjust-points')[0]).toMatchObject({ amount: 110, description: expect.stringContaining('[hold-release:hold-legacy-extra]') });
  });
});

describe('lib/wix/loyalty (Phase 1.5 account creation & integrated snapshot)', () => {
  it('createWixLoyaltyAccount & getOrCreateWixLoyaltyAccountByContactId handle 401 retry, wrapped/direct, 409 race, and upstream errors', async () => {
    await expect(createWixLoyaltyAccount('   ')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 400 });
    stubManagedWixEnv();

    let createCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${createCalls}`, expires_in: 3600 }),
      loyaltyAccountCreate: () => {
        createCalls += 1;
        if (createCalls === 1) return jsonResponse({ error: 'expired' }, 401);
        if (createCalls === 2) return { account: { id: 'acc-created', contactId: 'c-new', revision: '1', points: { balance: 0, earned: 0 } } };
        return { id: 'acc-direct', points: { balance: 50, earned: 50 } };
      },
    });
    expect(await createWixLoyaltyAccount('c-new')).toEqual({
      accountId: 'acc-created', contactId: 'c-new', balanceIls: 0, totalEarnedIls: 0, revision: '1', tierId: null, lastActivityAt: null, transactions: [],
    });
    expect(createCalls).toBe(2);
    expect(await createWixLoyaltyAccount('c-direct')).toMatchObject({ accountId: 'acc-direct', contactId: 'c-direct', balanceIls: 50 });

    for (const [resp, status] of [
      [jsonResponse({ error: 'boom' }, 500), 500],
      [new Response('not-json', { status: 200 }), 502],
      [jsonResponse({ empty: true }), 502],
    ] as const) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(resp));
      await expect(createWixLoyaltyAccount('c-err')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status });
    }

    // getOrCreate: existing -> absent -> 409 race resolved -> 409 still null -> 500
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-ex', contactId: 'c-ex', balance: 120 }), loyaltyTransactions: [] });
    expect((await getOrCreateWixLoyaltyAccountByContactId('c-ex')).accountId).toBe('acc-ex');

    createWixMockRouter({ loyaltyAccount: null, loyaltyAccountCreate: { account: { id: 'acc-fresh', contactId: 'c-fresh', points: { balance: 0 } } } });
    expect((await getOrCreateWixLoyaltyAccountByContactId('c-fresh')).accountId).toBe('acc-fresh');

    let qCount = 0;
    createWixMockRouter({
      loyaltyAccount: () => ({ loyaltyAccounts: ++qCount === 1 ? [] : [{ id: 'acc-raced', contactId: 'c-race', points: { balance: 10 } }] }),
      loyaltyAccountCreate: jsonResponse({ error: 'already exists' }, 409),
      loyaltyTransactions: [],
    });
    expect((await getOrCreateWixLoyaltyAccountByContactId('c-race')).accountId).toBe('acc-raced');
    expect(qCount).toBe(2);

    createWixMockRouter({ loyaltyAccount: null, loyaltyAccountCreate: jsonResponse({ error: 'conflict' }, 409) });
    await expect(getOrCreateWixLoyaltyAccountByContactId('c-race-fail')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });

    createWixMockRouter({ loyaltyAccount: null, loyaltyAccountCreate: jsonResponse({ error: 'server err' }, 500) });
    await expect(getOrCreateWixLoyaltyAccountByContactId('c-500')).rejects.toBeInstanceOf(WixLoyaltyUpstreamError);
  });

  it('resolveMemberCrewClubSnapshot integrates expired-hold release, 5/10-pack rank progression, and graceful degradation on reconcile failure', async () => {
    stubManagedWixEnv();
    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();

    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-snap', contactId: 'c-snap', revision: 1, balance: 100, earned: 300 }),
      loyaltyTransactions: [{ id: 'tx-hold', transactionType: 'ADJUST', amount: -120, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'h-exp-1'), createdDate: expiredAt }],
      loyaltyAccountById: { account: { id: 'acc-snap', revision: 1 } },
      extendedBookings: [],
      adjustPoints: { account: { id: 'acc-snap', revision: 2, points: { balance: 220 } } },
      pricingPlanOrders: [{ status: 'ACTIVE', buyer: { contactId: 'c-snap' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
    });
    const snapshot = await resolveMemberCrewClubSnapshot({ id: 'mem-snap', contactId: 'c-snap' }, NOW);
    expect(snapshot).toMatchObject({ balanceIls: 220, qualifyingSpendIls24m: 2750 });
    expect(snapshot.rank.id).toBe('captain');
    expect(snapshot.nextRank?.id).toBe('fleet_captain');

    const fcState = computeCrewClubRankState([], { qualifyingFlights24m: 0, qualifyingSpendIls24m: 4850, hasFivePackTrack: false, hasTenPackTrack: true }, NOW);
    expect(fcState.rank.id).toBe('fleet_captain');
    expect(fcState.nextRank).toBeNull();

    // Graceful degradation when bookings fails during reconcile
    resetManagedWixAppAuthForTests();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-snap-err', contactId: 'c-snap-err', balance: 180, earned: 180 }),
      loyaltyTransactions: [{ id: 'tx-h-err', transactionType: 'ADJUST', amount: -60, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'h-err-1'), createdDate: expiredAt }],
      extendedBookings: jsonResponse({ error: 'bookings down' }, 500),
      pricingPlanOrders: [],
    });
    expect((await resolveMemberCrewClubSnapshot({ id: 'mem-snap-err', contactId: 'c-snap-err' }, NOW)).balanceIls).toBe(180);
  });
});

describe('lib/wix/loyalty-webhooks', () => {
  it('verifies RS256 JWTs across Wix envelope variants, rejects invalid/tampered JWTs, and verifies CLI HMAC webhooks', async () => {
    const config = { appId: APP_ID, publicKey: primaryPublicPem };

    const paidJwt = await signWebhookJwt({
      data: {
        eventType: 'ORDER_PAID',
        entity: {
          id: 'order-paid-1',
          buyerInfo: { contactId: 'contact-1' },
          appliedDiscounts: [{ coupon: { code: 'CREW-ABCD2345' }, discountType: 'COUPON', discountAmount: { amount: '100' } }],
          lineItems: [
            { catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { customFields: [{ fieldId: CLAIM_FIELD_ID, value: 'claim-token-1' }] } }, quantity: 2, totalPriceAfterTax: { amount: '1380' } },
            'non-object-entry-ignored',
          ],
        },
      },
    });
    expect(await verifyWixLoyaltyWebhookEvent(paidJwt, config, CLAIM_FIELD_ID, NOW)).toEqual({
      eventType: 'order_paid', orderId: 'order-paid-1', contactId: 'contact-1', appliedCouponCodes: ['CREW-ABCD2345'],
      appliedCoupons: [{ code: 'CREW-ABCD2345', amountIls: 100 }], hasAnyDiscount: true,
      lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 2, priceIls: 1380, claimToken: 'claim-token-1' }],
    });

    const canceledJwt = await signWebhookJwt({
      data: JSON.stringify({
        slug: 'wix.ecom.v1.order_canceled',
        entityAsJson: JSON.stringify({
          order: { _id: 'order-cancel-2', contactId: 'contact-2', coupon: { code: 'VIP10' }, lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID, quantity: 0, price: 850, additionalFields: { [CLAIM_FIELD_ID]: { value: 'claim-from-record' } } }] },
        }),
      }),
    });
    expect(await verifyWixLoyaltyWebhookEvent(canceledJwt, config, CLAIM_FIELD_ID, NOW)).toEqual({
      eventType: 'order_canceled', orderId: 'order-cancel-2', contactId: 'contact-2', appliedCouponCodes: ['VIP10'],
      appliedCoupons: [{ code: 'VIP10' }], hasAnyDiscount: true,
      lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID, packageId: 'pkg-ultimate-90', quantity: 1, priceIls: 850, claimToken: 'claim-from-record' }],
    });

    const refundedJwt = await signWebhookJwt({
      data: {
        data: JSON.stringify({
          buyerInfo: { contactId: 'contact-3' },
          actionEvent: {
            body: {
              order: {
                id: 'order-refund-3', paymentStatus: 'FULLY_REFUNDED', priceSummary: { discount: { amount: '50' } },
                lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { booking: { additionalFields: { [CLAIM_FIELD_ID]: 'claim-booking-nested' } } } }, lineItemPrice: '690' }],
              },
            },
          },
        }),
      },
    });
    expect(await verifyWixLoyaltyWebhookEvent(refundedJwt, config, CLAIM_FIELD_ID, NOW)).toEqual({
      eventType: 'order_refunded', orderId: 'order-refund-3', contactId: 'contact-3', appliedCouponCodes: [], hasAnyDiscount: true,
      lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: 'claim-booking-nested' }],
    });

    const updatedJwt = await signWebhookJwt({ data: { entityId: 'order-upd-4', updatedEvent: { currentEntity: { status: 'CANCELLED', lineItems: [] } } } });
    expect(await verifyWixLoyaltyWebhookEvent(updatedJwt, config, undefined, NOW)).toEqual({
      eventType: 'order_canceled', orderId: 'order-upd-4', contactId: null, appliedCouponCodes: [], hasAnyDiscount: false, lineItems: [],
    });

    expect(await verifyWixLoyaltyWebhookEvent(await signWebhookJwt({ data: { order: { id: 'order-unk-5', status: 'INITIALIZED', lineItems: [] } } }), config, CLAIM_FIELD_ID, NOW))
      .toMatchObject({ eventType: 'unknown', orderId: 'order-unk-5', hasAnyDiscount: false });

    const paidStatusJwt = await signWebhookJwt({
      data: { id: 'order-paid-status', paymentStatus: 'PAID', appliedDiscounts: [{ discountType: 'AUTOMATIC' }], lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, additionalFields: [{ id: 'other', value: 'ignored' }] }] },
    });
    expect(await verifyWixLoyaltyWebhookEvent(paidStatusJwt, config, CLAIM_FIELD_ID, NOW)).toMatchObject({
      eventType: 'order_paid', orderId: 'order-paid-status', hasAnyDiscount: true, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1 }],
    });

    // Rejects invalid / tampered / expired / wrong-claim JWTs
    const validData = { data: { eventType: 'ORDER_PAID', entity: { id: 'ord-1' } } };
    const goodParts = (await signWebhookJwt(validData)).split('.');
    goodParts[1] = Buffer.from(JSON.stringify({ data: { entity: { id: 'hacked' } } })).toString('base64url');
    const badJwts = [
      '   ',
      await signWebhookJwt(validData, { exp: NOW_SEC - 120, iat: NOW_SEC - 600 }),
      await signWebhookJwt(validData, { iat: NOW_SEC + 120, exp: NOW_SEC + 600 }),
      await signWebhookJwt(validData, { iat: null }),
      await signWebhookJwt(validData, { exp: null }),
      await signWebhookJwt(validData, { aud: FALLBACK_APP_ID }),
      await signWebhookJwt(validData, { iss: 'evil.example' }),
      await signWebhookJwt(validData, { privateKey: wrongPrivateKey }),
      goodParts.join('.'),
      await signWebhookJwt({ data: '{not-valid-json' }),
      await signWebhookJwt({ data: { eventType: 'ORDER_PAID', entity: {} } }),
    ];
    for (const jwt of badJwts) expect(await verifyWixLoyaltyWebhookEvent(jwt, config, undefined, NOW)).toBeNull();

    // CLI HMAC-SHA-256 order forwarder verification & replay/tamper rejection
    const cliSecret = 'simdream-test-hmac-secret-32-bytes-minimum!!';
    const paidBody = JSON.stringify({
      eventType: 'order_paid',
      order: { _id: 'cli-order-101', paymentStatus: 'PAID', buyerInfo: { contactId: 'contact-cli-1', memberId: 'member-cli-1' }, priceSummary: { total: { amount: '690' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: { amount: '690' } }] },
    });
    const paidHeaders = new Headers(await signCliOrderWebhook(paidBody, cliSecret, NOW_SEC));
    expect(await verifyWixLoyaltyWebhookRequest({ rawBody: paidBody, headers: paidHeaders, webhookConfig: null, claimSecret: cliSecret, claimFieldId: CLAIM_FIELD_ID, now: NOW }))
      .toMatchObject({ eventType: 'order_paid', orderId: 'cli-order-101', contactId: 'contact-cli-1', memberId: 'member-cli-1', orderTotalIls: 690, hasAnyDiscount: false });

    for (const [body, hdrs] of [
      [paidBody.replace('690', '9999'), paidHeaders],
      [paidBody, new Headers(await signCliOrderWebhook(paidBody, cliSecret, NOW_SEC - 301))],
      [paidBody, new Headers(await signCliOrderWebhook(paidBody, cliSecret, NOW_SEC + 301))],
      [paidBody, new Headers(await signCliOrderWebhook(paidBody, 'another-secret-that-is-at-least-32-bytes!!', NOW_SEC))],
    ] as const) {
      expect(await verifyWixLoyaltyWebhookRequest({ rawBody: body, headers: hdrs, webhookConfig: null, claimSecret: cliSecret, now: NOW })).toBeNull();
    }
  });
});

describe('lib/wix/loyalty-settlement', () => {
  const basePaidEvent = (overrides: Partial<WixOrderWebhookEvent> = {}) =>
    makeOrderEvent({
      orderId: 'order-100',
      contactId: 'contact-pilot-1',
      lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690 }],
      ...overrides,
    });

  function mountSettlement(
    options: {
      existingAccount?: { id: string; balance: number; totalEarned?: number; revision?: number; memberId?: string } | null;
      transactions?: Array<Record<string, unknown>>;
      extendedBookings?: Array<Record<string, unknown>> | WixMockRouterConfig['extendedBookings'];
      planOrders?: Array<Record<string, unknown>> | WixMockRouterConfig['pricingPlanOrders'];
      extra?: WixMockRouterConfig;
    } = {}
  ) {
    stubManagedWixEnv();
    let balance = options.existingAccount?.balance ?? 0;
    let revision = options.existingAccount?.revision ?? 1;
    const accId = options.existingAccount?.id ?? 'acc-created-1';

    return createWixMockRouter({
      loyaltyAccount: options.existingAccount
        ? () => ({
            loyaltyAccounts: [
              {
                id: options.existingAccount!.id,
                contactId: 'contact-pilot-1',
                ...(options.existingAccount!.memberId ? { memberId: options.existingAccount!.memberId } : {}),
                revision,
                points: { balance: options.existingAccount!.balance, earned: options.existingAccount!.totalEarned ?? options.existingAccount!.balance },
              },
            ],
          })
        : null,
      loyaltyAccountCreate: (c) => ({ account: { id: accId, contactId: (c.body as { contactId: string }).contactId, revision: 1, points: { balance: 0, earned: 0 } } }),
      loyaltyTransactions: options.transactions ?? [],
      extendedBookings: options.extendedBookings ?? [],
      pricingPlanOrders: options.planOrders ?? [],
      earnPoints: (c) => {
        balance = Math.max(0, balance + Number((c.body as { amount: number }).amount));
        revision += 1;
        return { account: { id: accId, revision, points: { balance } } };
      },
      adjustPoints: (c) => {
        const body = c.body as { amount?: number; balance?: number };
        if (body.amount !== undefined) balance = Math.max(0, balance + Number(body.amount));
        revision += 1;
        return { account: { id: accId, revision, points: { balance } } };
      },
      ...options.extra,
    });
  }

  it('creates missing loyalty account and applies Cadet (1×), First Officer (1.25×), Captain (1.5×), and 90-day Currency (2× cap, excluding self-replay) multipliers', async () => {
    const wCadet = mountSettlement({ existingAccount: null });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-cadet-1' }), { now: NOW }))
      .toEqual({ action: 'earned', earnedIls: 690, newBalanceIls: 690, accountId: 'acc-created-1' });
    expect(wCadet.bodiesFor(/\/loyalty-accounts\/v1\/accounts$/, 'POST')).toEqual([{ contactId: 'contact-pilot-1' }]);
    expect(wCadet.bodiesFor('/earn-points')).toEqual([
      { amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-cadet-1]', appId: MANAGED_WIX_TEST_ENV.WIX_CLIENT_ID, idempotencyKey: 'earn:ord-cadet-1' },
    ]);

    resetManagedWixAppAuthForTests();
    mountSettlement({
      existingAccount: { id: 'acc-fo', balance: 100 },
      transactions: [
        { id: 'e1', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-old-1]', createdDate: '2026-04-01T10:00:00Z' },
        { id: 'e2', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-old-2]', createdDate: '2026-06-01T10:00:00Z' },
      ],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-fo' }), { now: NOW })).toEqual({ action: 'earned', earnedIls: 863, newBalanceIls: 963, accountId: 'acc-fo' });

    resetManagedWixAppAuthForTests();
    mountSettlement({
      existingAccount: { id: 'acc-cap', balance: 100 },
      planOrders: [{ status: 'ACTIVE', buyer: { contactId: 'contact-pilot-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-cap', memberId: 'mem-cap-1' }), { now: NOW })).toEqual({ action: 'earned', earnedIls: 1035, newBalanceIls: 1135, accountId: 'acc-cap' });

    resetManagedWixAppAuthForTests();
    mountSettlement({
      existingAccount: { id: 'acc-curr', balance: 200 },
      planOrders: [{ status: 'ACTIVE', buyer: { contactId: 'contact-pilot-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
      transactions: [{ id: 'e-recent', transactionType: 'EARN', amount: 690, description: 'Prior [order:ord-prev]', createdDate: '2026-10-20T10:00:00Z' }],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-curr', memberId: 'mem-curr-1' }), { now: NOW })).toEqual({ action: 'earned', earnedIls: 1380, newBalanceIls: 1580, accountId: 'acc-curr' });

    resetManagedWixAppAuthForTests();
    mountSettlement({
      existingAccount: { id: 'acc-rep', balance: 690 },
      transactions: [{ id: 'e-self', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-replay]', createdDate: '2026-11-15T11:55:00Z' }],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-replay' }), { now: NOW })).toMatchObject({ action: 'earned', earnedIls: 690 });
  });

  it('recognizes settled loyalty holds and blocks earn on birthday claims, coupons, discounts, ineligible packages, and missing contactId', async () => {
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    const expiredLoyaltyToken = await mkLoyaltyClaim({ holdId: 'hold-settled-1', discountIls: 180 });
    const birthdayToken = await mkBirthdayClaim();

    expect(await settlePaidOrderLoyalty(basePaidEvent({ contactId: null }))).toEqual({ action: 'ignored-no-contact', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 510, claimToken: expiredLoyaltyToken }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-settled-1', discountIls: 180 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 586, claimToken: birthdayToken }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ appliedCouponCodes: ['SAVE15'] }), { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ hasAnyDiscount: true }), { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ lineItems: [{ serviceId: PROMO_45_SERVICE_ID, packageId: 'pkg-promo-45', quantity: 1, priceIls: 490 }] }), { now: NOW })).toEqual({ action: 'ineligible-package', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ lineItems: [{ serviceId: WIX_GIFT_CARD_PRODUCT_ID, quantity: 1, priceIls: 500 }, { serviceId: 'wix-pricing-plan-5x60', quantity: 1, priceIls: 2750 }] }), { now: NOW }))
      .toEqual({ action: 'ineligible-package', earnedIls: 0 });
    expect(noopFetch).not.toHaveBeenCalled();
  });

  it('reverseOrderLoyalty restores spent credits, revokes earned credits (clamped), and skips duplicates or missing accounts', async () => {
    const loyaltyToken = await mkLoyaltyClaim({ holdId: 'hold-rev-1' });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', contactId: null }))).toEqual({ action: 'ignored-no-contact', restoredIls: 0, revokedIls: 0 });

    mountSettlement({ existingAccount: null });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled' }))).toEqual({ action: 'ignored-no-account', restoredIls: 0, revokedIls: 0 });

    resetManagedWixAppAuthForTests();
    const wRestore = mountSettlement({ existingAccount: { id: 'acc-rev', balance: 50 } });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-rev-1', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: loyaltyToken }] }), { claimSecret: CLAIM_SECRET }))
      .toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1550 });
    expect(wRestore.bodiesFor('/adjust-points')).toEqual([{ amount: 1500, description: 'Crew Club order reversal restore [restore:ord-rev-1] [hold-release:hold-rev-1]', revision: 1 }]);

    resetManagedWixAppAuthForTests();
    const wRevoke = mountSettlement({
      existingAccount: { id: 'acc-rev2', balance: 40 },
      transactions: [{ id: 'tx-earn-1', transactionType: 'EARN', amount: 120, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-rev-2]', createdDate: '2026-11-10T10:00:00Z' }],
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-rev-2' }), { claimSecret: CLAIM_SECRET }))
      .toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 40, newBalanceIls: 0 });
    expect(wRevoke.bodiesFor('/adjust-points')).toEqual([{ amount: -40, description: 'Crew Club order reversal revoke [revoke:ord-rev-2]', revision: 1 }]);

    resetManagedWixAppAuthForTests();
    const wDup = mountSettlement({
      existingAccount: { id: 'acc-dup', balance: 300 },
      transactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Earn [order:ord-dup]', createdDate: '2026-11-10T10:00:00Z' },
        { id: 't2', transactionType: 'ADJUST', amount: 150, description: 'Restore [restore:ord-dup]', createdDate: '2026-11-11T10:00:00Z' },
        { id: 't3', transactionType: 'ADJUST', amount: -60, description: 'Revoke [revoke:ord-dup]', createdDate: '2026-11-11T10:00:00Z' },
      ],
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-dup', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: loyaltyToken }] }), { claimSecret: CLAIM_SECRET }))
      .toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 300 });
    expect(wDup.callsFor('/adjust-points')).toHaveLength(0);
  });

  it('Plan B: full-price Flight Track plans earn flat 1× (never 2×), discounted plans earn 0, and plan refunds revoke (and clamp) earned credits', async () => {
    const wDirect = mountSettlement({
      existingAccount: { id: 'acc-plan-1', balance: 200 },
      transactions: [{ id: 'e-recent', transactionType: 'EARN', amount: 60, description: 'Prior flight [order:ord-prev]', createdDate: '2026-11-01T10:00:00Z' }],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-plan-direct-1', lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 2750 }] }), { now: NOW }))
      .toEqual({ action: 'earned', earnedIls: 2750, newBalanceIls: 2950, accountId: 'acc-plan-1' });
    expect(wDirect.bodiesFor('/earn-points')).toEqual([
      { amount: 2750, description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-direct-1]', appId: MANAGED_WIX_TEST_ENV.WIX_CLIENT_ID, idempotencyKey: 'earn:ord-plan-direct-1' },
    ]);

    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', 'wix-plan-foundations-uuid');
    vi.stubEnv('WIX_PLAN_ID_AIRLINE_10X90', 'wix-plan-airline-10x90-uuid');
    resetManagedWixAppAuthForTests();
    const wMapped = mountSettlement({
      existingAccount: { id: 'acc-plan-2', balance: 0 },
      transactions: [{ id: 'e-recent-2', transactionType: 'EARN', amount: 120, description: 'Prior [order:ord-prev-2]', createdDate: '2026-11-10T10:00:00Z' }],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-plan-mapped-1', lineItems: [{ serviceId: 'wix-plan-foundations-uuid', quantity: 1, priceIls: 2750 }] }), { now: NOW }))
      .toEqual({ action: 'earned', earnedIls: 2750, newBalanceIls: 2750, accountId: 'acc-plan-2' });
    expect(wMapped.bodiesFor('/earn-points')[0]).toMatchObject({ amount: 2750, description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-mapped-1]' });

    resetManagedWixAppAuthForTests();
    mountSettlement({ existingAccount: { id: 'acc-plan-10x90', balance: 100 } });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-plan-10x90', lineItems: [{ serviceId: 'wix-plan-airline-10x90-uuid', quantity: 1, priceIls: 5950 }] }), { now: NOW }))
      .toEqual({ action: 'earned', earnedIls: 5950, newBalanceIls: 6050, accountId: 'acc-plan-10x90' });

    // Discounted / coupon plan purchase earns 0 and never calls loyalty earn/adjust
    const wDisc = createWixMockRouter({ orderPayments: { orderTransactions: { payments: [] } }, inMemoryCms: true, contactExtendedFields: [] });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-plan-coupon', appliedCouponCodes: ['CREW-PLAN-ABCD2345'], lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 1950 }] }), { now: NOW }))
      .toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-plan-disc', hasAnyDiscount: true, lineItems: [{ serviceId: 'wix-plan-foundations-uuid', quantity: 1, priceIls: 2500 }] }), { now: NOW }))
      .toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(wDisc.calls.some((c) => /\/loyalty-accounts\/|\/earn-points|\/adjust-points/.test(c.url))).toBe(false);

    // Full & clamped plan refund revocation
    resetManagedWixAppAuthForTests();
    const wRef = mountSettlement({
      existingAccount: { id: 'acc-plan-ref', balance: 3000 },
      transactions: [{ id: 'tx-pe-1', transactionType: 'EARN', amount: 2750, description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-refund]', createdDate: '2026-11-12T10:00:00Z' }],
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-plan-refund', lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 2750 }] }), { claimSecret: CLAIM_SECRET }))
      .toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 2750, newBalanceIls: 250 });
    expect(wRef.bodiesFor('/adjust-points')).toEqual([{ amount: -2750, description: 'Crew Club order reversal revoke [revoke:ord-plan-refund]', revision: 1 }]);

    resetManagedWixAppAuthForTests();
    const wClamp = mountSettlement({
      existingAccount: { id: 'acc-plan-ref-clamp', balance: 1200 },
      transactions: [{ id: 'tx-pe-2', transactionType: 'EARN', amount: 2750, description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-refund-clamp]', createdDate: '2026-11-12T10:00:00Z' }],
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-plan-refund-clamp', lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 2750 }] }), { claimSecret: CLAIM_SECRET }))
      .toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 1200, newBalanceIls: 0 });
    expect(wClamp.bodiesFor('/adjust-points')).toEqual([{ amount: -1200, description: 'Crew Club order reversal revoke [revoke:ord-plan-refund-clamp]', revision: 1 }]);
  });

  it('Bug #1, #2, #3, #7, #8 & #16 regressions: resolves bookingId, prevents cancel+reconcile double-refund, scopes hold queries, excludes pkg-promo-45 & plan-paid spend, and ignores plan EARN for 2× window', async () => {
    const BOOKING_ID = '99999999-aaaa-4bbb-8ccc-dddddddddddd';
    const wBk = mountSettlement({
      existingAccount: { id: 'acc-bk', balance: 100 },
      extendedBookings: (c) => {
        const filter = (c.body as { query: { filter: Record<string, unknown> } }).query.filter;
        return { extendedBookings: 'booking.id' in filter ? [mkBooking({ id: BOOKING_ID, serviceId: ULTIMATE_90_SERVICE_ID })] : [] };
      },
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-booking-id-1', lineItems: [{ serviceId: BOOKING_ID, quantity: 1, priceIls: 850 }] }), { now: NOW }))
      .toEqual({ action: 'earned', earnedIls: 850, newBalanceIls: 950, accountId: 'acc-bk' });
    expect(wBk.bodiesFor<{ query: { filter: unknown } }>('/extended-bookings/query')[0]?.query.filter).toEqual({ 'booking.id': { $in: [BOOKING_ID] } });
    expect(wBk.bodiesFor('/earn-points')[0]).toMatchObject({ amount: 850, description: 'Crew Club flight earn (pkg-ultimate-90) [order:ord-booking-id-1]' });

    // Bug #2 & #3: cancel tags [hold-release:<holdId>] <=100 chars -> reconcile skips; multi-hold scopes startDate & steps revision
    resetManagedWixAppAuthForTests();
    const tokNoDbl = await mkLoyaltyClaim({ holdId: 'hold-no-dbl-1' });
    const wDbl = mountSettlement({ existingAccount: { id: 'acc-dbl', balance: 50, revision: 3 } });
    await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-long-id-1234567890-abcdef', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: tokNoDbl }] }), { claimSecret: CLAIM_SECRET });
    const restoreDesc = String(wDbl.bodiesFor<{ description: string }>('/adjust-points')[0]?.description);
    expect(restoreDesc.length).toBeLessThanOrEqual(100);
    expect(restoreDesc).toContain('[restore:ord-long-id-1234567890-abcdef]');
    expect(restoreDesc).toContain('[hold-release:hold-no-dbl-1]');

    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();
    expect(
      await reconcileExpiredLoyaltyHolds(
        holdAccount('acc-dbl', 200, [
          holdTx('tx-h', 'pkg-captain-60', '2026-11-20', 'hold-no-dbl-1', -150, expiredAt),
          { id: 'tx-r', type: 'ADJUST', amountIls: 150, description: restoreDesc, createdAt: expiredAt },
        ], { revision: '4' }),
        NOW
      )
    ).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(noopFetch).not.toHaveBeenCalled();

    resetManagedWixAppAuthForTests();
    stubManagedWixEnv();
    const wSeq = createWixMockRouter({
      extendedBookings: [],
      loyaltyAccountById: { account: { id: 'acc-seq', revision: 99 } },
      adjustPoints: (c) => {
        const body = c.body as { amount: number; revision: number };
        return { account: { id: 'acc-seq', revision: body.revision + 1, points: { balance: 100 + body.amount } } };
      },
    });
    await reconcileExpiredLoyaltyHolds(
      holdAccount('acc-seq', 100, [
        holdTx('h1', 'pkg-captain-60', '2026-11-28', 'h-later', -50, expiredAt),
        holdTx('h2', 'pkg-captain-60', '2026-11-20', 'h-older', -60, expiredAt),
      ], { contactId: 'contact-seq', revision: '5' }),
      NOW
    );
    expect(wSeq.callsFor('/loyalty-accounts/v1/accounts/acc-seq', 'GET')).toHaveLength(0);
    expect(wSeq.bodiesFor<{ query: { filter: unknown } }>('/extended-bookings/query')[0]?.query.filter).toEqual({
      $and: [{ 'booking.contactDetails.contactId': { $eq: 'contact-seq' } }, { 'booking.status': { $in: ['CONFIRMED', 'PENDING'] } }, { 'booking.startDate': { $gte: '2026-11-19T00:00:00.000Z' } }],
    });
    expect(wSeq.bodiesFor<{ revision: number }>('/adjust-points').map((b) => b.revision)).toEqual([5, 6]);

    // Bug #7, #8 & #16: strict throws on 500, excludes pkg-promo-45 & plan-paid spend, ignores plan EARN for 2× window
    createWixMockRouter({ extendedBookings: jsonResponse({ error: 'down' }, 500), pricingPlanOrders: [] });
    await expect(fetchMember24mRankHistory('contact-strict', NOW, { strict: true })).rejects.toThrow();

    const w16 = createWixMockRouter({
      extendedBookings: [
        mkBooking({ serviceId: PROMO_45_SERVICE_ID, startDate: '2026-10-01T10:00:00Z', endDate: '2026-10-01T10:45:00Z' }),
        mkBooking({ startDate: '2026-10-05T10:00:00Z', endDate: '2026-10-05T11:00:00Z', planOrderId: 'plan-ord-1' }),
        mkBooking({ startDate: '2026-10-08T10:00:00Z', endDate: '2026-10-08T11:00:00Z', paymentState: 'PAID_WITH_PLAN' }),
        mkBooking({ startDate: '2026-10-10T10:00:00Z', endDate: '2026-10-10T11:00:00Z', finalPrice: '0' }),
        mkBooking({ startDate: '2026-10-12T10:00:00Z', endDate: '2026-10-12T11:00:00Z', finalPrice: '690' }),
      ],
      pricingPlanOrders: [{ status: 'ACTIVE', buyer: { memberId: 'mem-track-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
    });
    expect(await fetchMember24mRankHistory('contact-16', NOW, { memberId: 'mem-track-1', strict: true })).toEqual({
      qualifyingFlights24m: 4, qualifyingSpendIls24m: 690 + 2750, hasFivePackTrack: true, hasTenPackTrack: false,
    });
    expect(w16.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('buyerIds=mem-track-1');

    const rankAfterPlanOnly = computeCrewClubRankState(
      [
        { type: 'EARN', amountIls: 2750, description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-1]', createdAt: '2026-11-10T10:00:00Z' },
        { type: 'EARN', amountIls: 3390, description: 'Flight Track purchase bonus', createdAt: '2026-11-12T10:00:00Z' },
      ],
      { qualifyingFlights24m: 0, qualifyingSpendIls24m: 2750, hasFivePackTrack: true, hasTenPackTrack: false },
      NOW
    );
    expect(rankAfterPlanOnly).toMatchObject({ qualifyingFlights24m: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null });
  });

  it('Audit #5, #8, #13 & Round-15 #2/#3/#9/#13 regressions: reschedule-safe holdId, ₪0/plan-paid blocks, booking-only claims, revoked tx exclusion, and 409 OCC', async () => {
    stubManagedWixEnv({ WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET });
    const expiredEarlier = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 300_000).toISOString();
    const expiredNewer = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();

    // Audit #5: matches holdId on rescheduled booking, releases abandoned earlier retry, and avoids cancel+reconcile double-refund
    const confirmedToken = await mkLoyaltyClaim({ holdId: 'hold-retry-2', discountIls: 100, now: new Date('2026-11-15T10:00:00Z'), ttlSeconds: 600 });
    const rescheduledToken = await mkLoyaltyClaim({ holdId: 'hold-rescheduled', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, now: new Date('2026-11-15T10:00:00Z'), ttlSeconds: 600 });
    const wA5 = createWixMockRouter({
      extendedBookings: [
        mkBooking({ startDate: '2026-11-20T10:00:00.000Z', claimToken: confirmedToken }),
        mkBooking({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-28T10:00:00.000Z', claimToken: rescheduledToken }),
      ],
      adjustPoints: (c) => {
        const b = c.body as { amount: number; revision: number };
        return { account: { id: 'acc-a5', revision: b.revision + 1, points: { balance: 100 + b.amount } } };
      },
    });
    expect(
      await reconcileExpiredLoyaltyHolds(
        holdAccount('acc-a5', 100, [
          holdTx('h2', 'pkg-captain-60', '2026-11-20', 'hold-retry-2', -1000, expiredNewer),
          holdTx('h1', 'pkg-captain-60', '2026-11-20', 'hold-retry-1', -1000, expiredEarlier),
          holdTx('h3', 'pkg-ultimate-90', '2026-11-20', 'hold-rescheduled', -1500, expiredEarlier),
        ], { revision: '10' }),
        NOW
      )
    ).toEqual({ releasedCount: 1, releasedIls: 1000, updatedBalanceIls: 1100 });
    expect(wA5.bodiesFor<{ description: string }>('/adjust-points').map((b) => b.description)).toEqual([
      'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-retry-1]',
    ]);

    resetManagedWixAppAuthForTests();
    const wNoDbl = mountSettlement({
      existingAccount: { id: 'acc-nodbl', balance: 1000 },
      transactions: [
        { id: 'tx-h', transactionType: 'ADJUST', amount: -1000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-retry-2'), createdDate: expiredNewer },
        { id: 'tx-rel', transactionType: 'ADJUST', amount: 1000, description: 'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-retry-2]', createdDate: NOW.toISOString() },
      ],
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-cancel-after-reconcile', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: confirmedToken }] }), { claimSecret: CLAIM_SECRET }))
      .toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 1000 });
    expect(wNoDbl.callsFor('/adjust-points')).toHaveLength(0);

    // Audit #8 & #13: orderTotalIls === 0, PAID_WITH_PLAN bookingId, and forwarding memberId to Pricing Plans
    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    const zeroOrderJwt = await signWebhookJwt({
      data: { eventType: 'ORDER_PAID', entity: { id: 'ord-zero-plan-1', buyerInfo: { contactId: 'contact-plan-u', memberId: 'member-plan-u' }, priceSummary: { total: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 0 }] } },
    });
    const parsedZero = await verifyWixLoyaltyWebhookEvent(zeroOrderJwt, config, CLAIM_FIELD_ID, NOW);
    expect(parsedZero).toMatchObject({ orderId: 'ord-zero-plan-1', contactId: 'contact-plan-u', memberId: 'member-plan-u', orderTotalIls: 0 });
    const noopFetch = vi.fn();
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubGlobal('fetch', noopFetch);
    expect(await settlePaidOrderLoyalty(parsedZero!, { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(noopFetch).not.toHaveBeenCalled();
    stubManagedWixEnv();

    const PLAN_BOOKING_ID = '88888888-aaaa-4bbb-8ccc-dddddddddddd';
    createWixMockRouter({ extendedBookings: [mkBooking({ id: PLAN_BOOKING_ID, paymentState: 'PAID_WITH_PLAN' })] });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-pwp-1', lineItems: [{ serviceId: PLAN_BOOKING_ID, quantity: 1, priceIls: 690 }] }), { now: NOW }))
      .toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    resetManagedWixAppAuthForTests();
    const wMid = mountSettlement({
      existingAccount: { id: 'acc-mid', balance: 0 },
      planOrders: [{ status: 'ACTIVE', buyer: { memberId: 'member-5pack-77' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-mid-1', contactId: 'contact-mid', memberId: 'member-5pack-77', orderTotalIls: 690 }), { now: NOW }))
      .toMatchObject({ action: 'earned', earnedIls: 1035 });
    expect(wMid.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('buyerIds=member-5pack-77');

    // Round-15 #2: booking-only birthday/loyalty claims, discounted booking/line prices, and booking-fallback reversal
    const BDAY_BK = '11111111-aaaa-4bbb-8ccc-111111111111';
    const LOY_BK = '22222222-aaaa-4bbb-8ccc-222222222222';
    const DISC_BK = '33333333-aaaa-4bbb-8ccc-333333333333';
    const bdayTok = await mkBirthdayClaim();
    const loyTok = await mkLoyaltyClaim({ holdId: 'hold-booking-only-1' });
    const bookingMap: Record<string, Record<string, unknown>> = {
      [BDAY_BK]: mkBooking({ id: BDAY_BK, claimToken: bdayTok }),
      [LOY_BK]: mkBooking({ id: LOY_BK, claimToken: loyTok }),
      [DISC_BK]: mkBooking({ id: DISC_BK, finalPrice: '621' }),
    };
    createWixMockRouter({
      extendedBookings: (c) => {
        const ids = ((c.body as { query: { filter: { 'booking.id'?: { $in?: string[] } } } }).query.filter['booking.id']?.$in) ?? [];
        return { extendedBookings: ids.map((id) => bookingMap[id]).filter(Boolean) };
      },
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-bday-booking-only', lineItems: [{ serviceId: BDAY_BK, quantity: 1, priceIls: 690 }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-loyalty-booking-only', lineItems: [{ serviceId: LOY_BK, quantity: 1, priceIls: 690 }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-booking-only-1', discountIls: 150 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-disc-booking-price', lineItems: [{ serviceId: DISC_BK, quantity: 1, priceIls: 690 }] }), { now: NOW }))
      .toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-disc-line-price', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 621 }] }), { now: NOW }))
      .toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    resetManagedWixAppAuthForTests();
    const wRevBk = mountSettlement({ existingAccount: { id: 'acc-bk-rev', balance: 100, revision: 3 }, extendedBookings: [bookingMap[LOY_BK]!] });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-rev-booking-claim', lineItems: [{ serviceId: LOY_BK, quantity: 1, priceIls: 540 }] }), { claimSecret: CLAIM_SECRET }))
      .toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1600 });
    expect(wRevBk.bodiesFor('/adjust-points')).toEqual([{ amount: 1500, description: 'Crew Club order reversal restore [restore:ord-rev-booking-claim] [hold-release:hold-booking-only-1]', revision: 3 }]);

    // Round-15 #3: revoked [order:<id>] excluded from rank & currency window
    expect(
      computeCrewClubRankState(
        [
          { type: 'EARN', amountIls: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-1]', createdAt: '2026-11-01T10:00:00Z' },
          { type: 'ADJUST', amountIls: -690, description: 'Crew Club order reversal revoke [revoke:ord-1]', createdAt: '2026-11-02T10:00:00Z' },
        ],
        { qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false },
        NOW
      )
    ).toMatchObject({ qualifyingFlights24m: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null, rank: expect.objectContaining({ id: 'cadet' }) });

    // Round-15 #9 & #13 + Round-16 #3: isBookingPaidWithPlan, 409 OCC on reconcile & reverse, ensureWixLoyaltyAccountRevision 503
    expect(isBookingPaidWithPlan({ paymentDetails: { planOrderId: 'plan-ord-1', wixPayDetails: { orderId: 'wix-pay-0' } } })).toBe(true);
    expect(isBookingPaidWithPlan({ paymentDetails: { planOrderId: 'plan-ord-1', wixPayDetails: { orderId: 'wix-pay-1', orderAmount: '690' } } })).toBe(false);

    resetManagedWixAppAuthForTests();
    const w409Rec = createWixMockRouter({ extendedBookings: [], adjustPoints: jsonResponse({ error: 'revision conflict' }, 409) });
    expect(
      await reconcileExpiredLoyaltyHolds(
        holdAccount('acc-409', 200, [
          holdTx('h1', 'pkg-captain-60', '2026-11-20', 'hold-race-1', -100, expiredNewer),
          holdTx('h2', 'pkg-captain-60', '2026-11-21', 'hold-race-2', -150, expiredNewer),
        ], { revision: '7' }),
        NOW
      )
    ).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(w409Rec.callsFor('/adjust-points')).toHaveLength(1);

    resetManagedWixAppAuthForTests();
    const w409Rev = createWixMockRouter({
      loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-rev-409', contactId: 'contact-pilot-1', points: { balance: 300 } }] },
      loyaltyTransactions: [{ id: 'tx-e', transactionType: 'EARN', amount: 120, description: 'Earn [order:ord-race-rev]', createdDate: '2026-11-10T10:00:00Z' }],
      loyaltyAccountById: { account: { id: 'acc-rev-409', revision: 9 } },
      adjustPoints: jsonResponse({ error: 'conflict' }, 409),
    });
    await expect(reverseOrderLoyalty(basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-race-rev' }), { claimSecret: CLAIM_SECRET }))
      .rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });
    expect(w409Rev.callsFor('/loyalty-accounts/v1/accounts/acc-rev-409', 'GET')).toHaveLength(1);
    expect(w409Rev.bodiesFor<{ revision?: unknown }>('/adjust-points')[0]?.revision).toBe(9);

    resetManagedWixAppAuthForTests();
    createWixMockRouter({ loyaltyAccountById: jsonResponse({ error: 'service unavailable' }, 503) });
    await expect(ensureWixLoyaltyAccountRevision('acc-rev-503')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 503 });
  });

  it('Round-16 #7/#13 & Audit #1/#6/#8/#15: guards blank finalPrice & comped ₪0 items, strict webhook statuses, duplicate holdId dedup, decoupled CLI config, and guest plan scan skip', async () => {
    expect(isBookingPaidWithPlan({ paymentDetails: { balance: { finalPrice: { amount: '' } } } })).toBe(false);
    expect(isBookingPaidWithPlan({ paymentDetails: { balance: { finalPrice: { amount: '   ' } } } })).toBe(false);
    expect(isBookingPaidWithPlan({ paymentDetails: { balance: { finalPrice: { amount: '0' } } } })).toBe(true);

    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    const compedJwt = await signWebhookJwt({
      data: {
        eventType: 'ORDER_PAID',
        entity: {
          id: 'ord-comped-flight-addon', paymentStatus: 'PAID', buyerInfo: { contactId: 'contact-comp-1' }, priceSummary: { total: { amount: '90' } },
          lineItems: [
            { catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, totalPriceAfterTax: { amount: '0' }, price: { amount: '690' } },
            { catalogReference: { catalogItemId: '5c873a27-0e54-4736-bccd-9ed7755a23fc' }, quantity: 1, totalPriceAfterTax: { amount: '90' }, price: { amount: '90' } },
          ],
        },
      },
    });
    const parsedComped = await verifyWixLoyaltyWebhookEvent(compedJwt, config, CLAIM_FIELD_ID, NOW);
    expect(parsedComped?.lineItems[0]?.priceIls).toBe(0);
    expect(parsedComped?.orderTotalIls).toBe(90);
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    expect(await settlePaidOrderLoyalty(parsedComped!, { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(noopFetch).not.toHaveBeenCalled();

    // CLI HMAC config works even when birthday pricing provider is disabled
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CLAIM_SECRET);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    expect(getWixLoyaltyCliWebhookSecret()).toBe(CLAIM_SECRET);
    expect(getWixLoyaltyClaimFieldId()).toBe(CLAIM_FIELD_ID);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', 'short-secret');
    expect(getWixLoyaltyCliWebhookSecret()).toBeNull();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', '   ');
    expect(getWixLoyaltyClaimFieldId()).toBeUndefined();

    // Strict webhook event-type matching
    for (const [hint, paymentStatus] of [
      ['order_unpaid', undefined], ['order_not_paid', undefined], ['order_partially_paid', undefined],
      ['ORDER_PAID', 'NOT_PAID'], ['ORDER_PAID', 'UNPAID'], ['ORDER_PAID', 'PARTIALLY_PAID'],
      ['order_partially_refunded', undefined], ['ORDER_REFUNDED', 'PARTIALLY_REFUNDED'],
      ['order_payment_status_updated', 'PARTIALLY_REFUNDED'], ['order_payment_status_updated', 'PARTIALLY_PAID'],
    ] as const) {
      const jwt = await signWebhookJwt({ data: { eventType: hint, entity: { id: `ord-s-${hint}`, ...(paymentStatus ? { paymentStatus } : {}), buyerInfo: { contactId: 'c' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] } } });
      expect((await verifyWixLoyaltyWebhookEvent(jwt, config, CLAIM_FIELD_ID, NOW))?.eventType, `${hint}/${paymentStatus}`).toBe('unknown');
    }
    for (const fullStatus of ['FULLY_REFUNDED', 'REFUNDED'] as const) {
      const jwt = await signWebhookJwt({ data: { eventType: 'order_payment_status_updated', entity: { id: `ord-f-${fullStatus}`, paymentStatus: fullStatus, buyerInfo: { contactId: 'c' } } } });
      expect((await verifyWixLoyaltyWebhookEvent(jwt, config, CLAIM_FIELD_ID, NOW))?.eventType).toBe('order_refunded');
    }

    // Duplicate holdId across two line items restores once
    const sharedHoldToken = await mkLoyaltyClaim({ holdId: 'hold-dup-line-1', discountIls: 100 });
    const wDupHold = mountSettlement({
      existingAccount: { id: 'acc-duphold', balance: 200, revision: 4 },
      transactions: [{ id: 'tx-h', transactionType: 'ADJUST', amount: -1000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-dup-line-1'), createdDate: '2026-11-10T10:00:00Z' }],
    });
    expect(
      await reverseOrderLoyalty(
        basePaidEvent({
          eventType: 'order_canceled', orderId: 'ord-dup-hold-lines', contactId: 'contact-duphold',
          lineItems: [
            { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: sharedHoldToken },
            { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: sharedHoldToken },
          ],
        }),
        { claimSecret: CLAIM_SECRET }
      )
    ).toEqual({ action: 'reversed', restoredIls: 1000, revokedIls: 0, newBalanceIls: 1200 });
    expect(wDupHold.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([1000]);

    // Guest without memberId skips unfiltered Pricing Plans scan (strict and non-strict)
    resetManagedWixAppAuthForTests();
    const wGuestPlan = createWixMockRouter({
      extendedBookings: [],
      pricingPlanOrders: () => { throw new Error('Must not scan site-wide Pricing Plans orders for guests without memberId'); },
    });
    expect(await fetchMember24mRankHistory('contact-missing-memberid', NOW)).toEqual({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false });
    expect(await fetchMember24mRankHistory('contact-guest-no-memberid', NOW, { strict: true })).toEqual({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false });
    expect(wGuestPlan.callsFor('/pricing-plans/v2/orders')).toHaveLength(0);
  });

  it('Ponytail Slice B & Must-Fix #1/#3: full-price hold release, zero-delta [hold-settled], multi-hold partial retry, unset WIX_PLAN_ID fallback, paid hold reversal, and bundled add-on reversal', async () => {
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 300_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const threeMinLaterIso = new Date(holdCreatedMs + 180_000).toISOString();
    stubManagedWixEnv({ WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET });

    // 1. Full-price non-upgrade & claimless full-price release hold; extra_jumpseat upgrade keeps hold
    const directFullToken = await mkLoyaltyClaim({ holdId: 'hold-unapplied-full', now: new Date(holdCreatedMs), ttlSeconds: 600 });
    const jumpseatToken = await mkLoyaltyClaim({ holdId: 'hold-jumpseat-ok', flightDate: '2026-11-21', discountIls: 90, upgradeId: 'extra_jumpseat', now: new Date(holdCreatedMs), ttlSeconds: 600 });
    const wB27 = createWixMockRouter({
      extendedBookings: [
        mkBooking({ startDate: '2026-11-20T10:00:00.000Z', createdDate: threeMinLaterIso, finalPrice: '690', claimToken: directFullToken }),
        mkBooking({ startDate: '2026-11-21T10:00:00.000Z', createdDate: threeMinLaterIso, finalPrice: '690', claimToken: jumpseatToken }),
        mkBooking({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-22T10:00:00.000Z', createdDate: threeMinLaterIso, wixPayAmount: '850' }),
      ],
      adjustPoints: (c) => {
        const b = c.body as { amount: number; revision: number };
        return { account: { id: 'acc-b27', revision: b.revision + 1, points: { balance: 100 + b.amount } } };
      },
    });
    const recFull = await reconcileExpiredLoyaltyHolds(
      holdAccount('acc-b27', 100, [
        holdTx('t-u', 'pkg-captain-60', '2026-11-20', 'hold-unapplied-full', -1500, holdCreatedIso),
        holdTx('t-j', 'pkg-captain-60', '2026-11-21', 'hold-jumpseat-ok', -500, holdCreatedIso),
        holdTx('t-c', 'pkg-ultimate-90', '2026-11-22', 'hold-claimless-full', -1000, holdCreatedIso),
      ], { revision: '5' }),
      NOW
    );
    expect(recFull).toMatchObject({ releasedCount: 2, releasedIls: 2500 });
    expect(wB27.bodiesFor<{ description: string }>('/adjust-points').map((b) => b.description)).toEqual([
      'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-unapplied-full]',
      'Crew Club expired hold release (pkg-ultimate-90 2026-11-22) [hold-release:hold-claimless-full]',
    ]);

    // 2. Full-price non-upgrade booking earns instead of forfeiting hold
    resetManagedWixAppAuthForTests();
    const FULL_BK = '55555555-aaaa-4bbb-8ccc-555555555555';
    const wFull = mountSettlement({
      existingAccount: { id: 'acc-sf', balance: 100, revision: 2 },
      extendedBookings: (c) => ({ extendedBookings: 'booking.id' in (c.body as { query: { filter: Record<string, unknown> } }).query.filter ? [mkBooking({ id: FULL_BK, finalPrice: '690', claimToken: directFullToken })] : [] }),
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-full-unapplied', lineItems: [{ serviceId: FULL_BK, quantity: 1, priceIls: 690 }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toMatchObject({ action: 'earned', earnedIls: 690 });
    expect(wFull.callsFor('/adjust-points')).toHaveLength(0);

    // 3. Zero-delta [hold-settled:<id>] marker stops reconcile API calls, while Must-Fix #1 still restores on cancel/refund without double-restoring
    resetManagedWixAppAuthForTests();
    const discToken = await mkLoyaltyClaim({ holdId: 'hold-marker-12', flightDate: '2026-11-25', now: new Date(holdCreatedMs), ttlSeconds: 600 });
    const wM12 = mountSettlement({
      existingAccount: { id: 'acc-m12', balance: 350, revision: 6 },
      transactions: [{ id: 'tx-h12', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-marker-12'), createdDate: holdCreatedIso }],
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-marker-12', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: discToken }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-marker-12', discountIls: 150 });
    expect(wM12.bodiesFor('/adjust-points')).toEqual([{ balance: 350, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', revision: 6 }]);

    const holdTxs: WixLoyaltyTransaction[] = [
      holdTx('1', 'pkg-captain-60', '2026-11-25', 'hold-marker-12', -1500, holdCreatedIso),
      { id: '2', type: 'ADJUST', amountIls: 0, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', createdAt: NOW.toISOString() },
      { id: '3', type: 'ADJUST', amountIls: 1000, description: 'Crew Club expired hold release [hold-release:hold-rel-1]', createdAt: NOW.toISOString() },
      { id: '4', type: 'ADJUST', amountIls: 500, description: 'Crew Club claim rollback [hold:hold-rb-1]', createdAt: NOW.toISOString() },
    ];
    expect([...extractResolvedHoldIds(holdTxs)].sort()).toEqual(['hold-marker-12', 'hold-rb-1', 'hold-rel-1']);
    expect([...extractResolvedHoldIds(holdTxs, { includeSettled: false })].sort()).toEqual(['hold-rb-1', 'hold-rel-1']);

    const zeroFetch = vi.fn();
    vi.stubGlobal('fetch', zeroFetch);
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-m12', 350, holdTxs.slice(0, 2), { revision: '7' }), NOW)).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 350 });
    expect(zeroFetch).not.toHaveBeenCalled();

    resetManagedWixAppAuthForTests();
    const wMf1 = mountSettlement({
      existingAccount: { id: 'acc-mf1', balance: 350, revision: 7 },
      transactions: [
        { id: '1', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-marker-12'), createdDate: holdCreatedIso },
        { id: '2', transactionType: 'ADJUST', amount: 0, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', createdDate: NOW.toISOString() },
      ],
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-mf1-cancel', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: discToken }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1850 });
    expect(wMf1.bodiesFor('/adjust-points')).toEqual([{ amount: 1500, description: 'Crew Club order reversal restore [restore:ord-mf1-cancel] [hold-release:hold-marker-12]', revision: 7 }]);

    resetManagedWixAppAuthForTests();
    const wMf1Dup = mountSettlement({
      existingAccount: { id: 'acc-mf1', balance: 1850, revision: 8 },
      transactions: [
        { id: '1', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-marker-12'), createdDate: holdCreatedIso },
        { id: '2', transactionType: 'ADJUST', amount: 0, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', createdDate: NOW.toISOString() },
        { id: '3', transactionType: 'ADJUST', amount: 1500, description: 'Crew Club order reversal restore [restore:ord-mf1-cancel] [hold-release:hold-marker-12]', createdDate: NOW.toISOString() },
      ],
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-mf1-cancel-retry', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: discToken }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 1850 });
    expect(wMf1Dup.callsFor('/adjust-points')).toHaveLength(0);

    // 4. Multi-hold partial retry restores only remaining hold H2
    resetManagedWixAppAuthForTests();
    const [tokH1, tokH2] = await Promise.all([
      mkLoyaltyClaim({ holdId: 'hold-part-1', flightDate: '2026-11-25', discountIls: 100, now: new Date(holdCreatedMs), ttlSeconds: 600 }),
      mkLoyaltyClaim({ holdId: 'hold-part-2', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-26', now: new Date(holdCreatedMs), ttlSeconds: 600 }),
    ]);
    const wPart = mountSettlement({
      existingAccount: { id: 'acc-part', balance: 1000, revision: 8 },
      transactions: [{ id: 'tx-r1', transactionType: 'ADJUST', amount: 1000, description: 'Crew Club order reversal restore [restore:ord-partial-2h] [hold-release:hold-part-1]', createdDate: NOW.toISOString() }],
    });
    expect(
      await reverseOrderLoyalty(
        basePaidEvent({
          eventType: 'order_canceled', orderId: 'ord-partial-2h',
          lineItems: [
            { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokH1 },
            { serviceId: ULTIMATE_90_SERVICE_ID, packageId: 'pkg-ultimate-90', quantity: 1, priceIls: 700, claimToken: tokH2 },
          ],
        }),
        { claimSecret: CLAIM_SECRET }
      )
    ).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 2500 });
    expect(wPart.bodiesFor('/adjust-points')).toEqual([{ amount: 1500, description: 'Crew Club order reversal restore [restore:ord-partial-2h] [hold-release:hold-part-2]', revision: 8 }]);

    // 5. Must-Fix #3: skips unapplied full-price replayed claims (line item & booking) while preserving bundled add-on (> base price)
    const unappliedTok = await mkLoyaltyClaim({ holdId: 'hold-unapplied-mf3', flightDate: '2026-11-25', now: new Date('2026-11-10T10:00:00Z'), ttlSeconds: 600 });
    resetManagedWixAppAuthForTests();
    const wLineFull = mountSettlement({ existingAccount: { id: 'acc-mf3', balance: 500, revision: 2 } });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-mf3-line-full', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: unappliedTok }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 500 });
    expect(wLineFull.callsFor('/adjust-points')).toHaveLength(0);

    resetManagedWixAppAuthForTests();
    const FULL_BK_MF3 = '77777777-aaaa-4bbb-8ccc-777777777777';
    const wBkFull = mountSettlement({
      existingAccount: { id: 'acc-mf3-bk', balance: 500, revision: 4 },
      extendedBookings: [mkBooking({ id: FULL_BK_MF3, finalPrice: '690', claimToken: unappliedTok })],
      extra: { inMemoryCms: true },
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-mf3-bk-full', lineItems: [{ serviceId: FULL_BK_MF3, quantity: 1, priceIls: 690 }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 500 });
    expect(wBkFull.callsFor('/adjust-points')).toHaveLength(0);

    resetManagedWixAppAuthForTests();
    const wAddon = mountSettlement({
      existingAccount: { id: 'acc-mf3-addon', balance: 200, revision: 5 },
      transactions: [
        { id: 'h-add', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-unapplied-mf3'), createdDate: '2026-11-10T10:00:00Z' },
        { id: 's-add', transactionType: 'ADJUST', amount: 0, description: 'Crew Club hold settled [hold-settled:hold-unapplied-mf3]', createdDate: '2026-11-10T10:05:00Z' },
      ],
    });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-mf3-bundled-addon', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 750, claimToken: unappliedTok }] }), { claimSecret: CLAIM_SECRET, now: NOW }))
      .toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1700 });
    expect(wAddon.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([1500]);

    // 6. Unset WIX_PLAN_ID_* resolves staging UUID & cached listWixPlans() fallback
    for (const prefix of ['', 'NEXT_PUBLIC_']) {
      for (const s of ['FOUNDATIONS_5X60', 'ADVANCED_5X90', 'ATPL_10X60', 'AIRLINE_10X90', 'PRO_3X90', 'PRO_5X60']) {
        vi.stubEnv(`${prefix}WIX_PLAN_ID_${s}`, '');
      }
    }
    resetManagedWixAppAuthForTests();
    resetWixPlansCacheForTests();
    mountSettlement({ existingAccount: { id: 'acc-stg-plan', balance: 0 } });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-staging-plan-unset-env', lineItems: [{ serviceId: '4aef54a4-c9bb-4355-9e39-087733a83fd2', quantity: 1, priceIls: 2750 }] }), { now: NOW }))
      .toEqual({ action: 'earned', earnedIls: 2750, newBalanceIls: 2750, accountId: 'acc-stg-plan' });

    resetManagedWixAppAuthForTests();
    resetWixPlansCacheForTests();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-for-plans');
    mountSettlement({
      existingAccount: { id: 'acc-live-plan', balance: 100 },
      extra: {
        routes: [{
          match: '/pricing-plans/v3/plans/query',
          handle: { plans: [{ _id: 'custom-prod-plan-10x90', name: 'Captains Course 10 × 90 min', status: 'ACTIVE', buyable: true, pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '5950' } }] }] }] },
        }],
      },
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-live-plan-unset-env', lineItems: [{ serviceId: 'custom-prod-plan-10x90', quantity: 1, priceIls: 5950 }] }), { now: NOW }))
      .toEqual({ action: 'earned', earnedIls: 5950, newBalanceIls: 6050, accountId: 'acc-live-plan' });
    resetWixPlansCacheForTests();
  });

  it('PR #621 / #639 / #647 regressions: Bookings Reader V2 withEcomOrder, guest traceability, account.memberId plan filter, add-on/perk holds, 4-page snapshot, direct ₪200 add-on claim, and mixed birthday+booking reversal', async () => {
    const EXTRA_SEAT_WIX_ID = WIX_NATIVE_ADDON_ENTRIES['addon-extra-seat'].id;
    const COLD_DARK_WIX_ID = WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark'].id;
    stubManagedWixEnv({ WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET });

    // 1. V2 selectedPaymentOption, resolveExtendedBookingPaidPriceIls, withEcomOrder, and qty*price webhook fallback
    expect(isBookingPaidWithPlan({ selectedPaymentOption: 'MEMBERSHIP' })).toBe(true);
    expect(isBookingPaidWithPlan({ selectedPaymentOption: 'MEMBERSHIP_OFFLINE' })).toBe(true);
    expect(isBookingPaidWithPlan({ selectedPaymentOption: 'ONLINE' })).toBe(false);
    expect(resolveExtendedBookingPaidPriceIls({ order: { bookingPrice: { amount: '540' }, totalPrice: { amount: '690' } }, booking: { paymentDetails: { balance: { finalPrice: { amount: '999' } } } } })).toBe(540);
    expect(resolveExtendedBookingPaidPriceIls({ order: { totalPrice: { amount: '0' } } })).toBe(0);
    expect(resolveExtendedBookingPaidPriceIls({ booking: { price: '690' } })).toBe(690);

    const wV2 = createWixMockRouter({
      extendedBookings: [
        mkBooking({ selectedPaymentOption: 'MEMBERSHIP', startDate: '2026-10-01T10:00:00Z', endDate: '2026-10-01T11:00:00Z', bookingPrice: '0' }),
        mkBooking({ selectedPaymentOption: 'ONLINE', startDate: '2026-10-05T10:00:00Z', endDate: '2026-10-05T11:00:00Z', bookingPrice: '690' }),
      ],
      pricingPlanOrders: [],
    });
    expect(await fetchMember24mRankHistory('c-v2-hist', NOW, { strict: true })).toEqual({ qualifyingFlights24m: 2, qualifyingSpendIls24m: 690, hasFivePackTrack: false, hasTenPackTrack: false });
    expect(wV2.bodiesFor<{ withEcomOrder?: boolean }>('/extended-bookings/query')[0]?.withEcomOrder).toBe(true);

    const qty2Jwt = await signWebhookJwt({
      data: { eventType: 'ORDER_PAID', entity: { id: 'ord-qty2', paymentStatus: 'PAID', buyerInfo: { contactId: 'c-q2' }, priceSummary: { total: { amount: '1380' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 2, price: { amount: '690' } }] } },
    });
    expect((await verifyWixLoyaltyWebhookEvent(qty2Jwt, { appId: APP_ID, publicKey: primaryPublicPem }, CLAIM_FIELD_ID, NOW))?.lineItems[0]).toMatchObject({ quantity: 2, priceIls: 1380 });

    // 2. Guest Birthday booking traceability + coupon bookingId + booking loyalty hold on hasAnyDiscount: true
    resetManagedWixAppAuthForTests();
    const guestBkId = '88888888-aaaa-4bbb-8ccc-888888888888';
    const couponBkId = '99999999-aaaa-4bbb-8ccc-999999999999';
    const holdBkId = 'aaaaaaaa-bbbb-4ccc-8ddd-aaaaaaaaaaaa';
    const guestBdayTok = await mkBirthdayClaim({ ttlSeconds: 600 });
    const bookingHoldTok = await mkLoyaltyClaim({ holdId: 'hold-booking-hasdiscount', flightDate: '2026-11-25', now: NOW, ttlSeconds: 600 });

    const wF7 = mountSettlement({
      existingAccount: { id: 'acc-f7', balance: 300, revision: 4 },
      extendedBookings: (c) => {
        const ids = ((c.body as { query: { filter: { 'booking.id'?: { $in?: string[] } } } }).query.filter['booking.id']?.$in) ?? [];
        if (ids.includes(guestBkId)) return { extendedBookings: [mkBooking({ id: guestBkId, selectedPaymentOption: 'ONLINE', bookingPrice: '587', claimToken: guestBdayTok })] };
        if (ids.includes(couponBkId)) return { extendedBookings: [mkBooking({ id: couponBkId, bookingPrice: '640' })] };
        if (ids.includes(holdBkId)) return { extendedBookings: [mkBooking({ id: holdBkId, bookingPrice: '540', claimToken: bookingHoldTok })] };
        return { extendedBookings: [] };
      },
      extra: { inMemoryCms: true, orderPayments: { orderTransactions: { payments: [] } }, contactExtendedFields: [] },
    });

    expect(await settlePaidOrderLoyalty(makeOrderEvent({ orderId: 'ord-guest-bday', orderNumber: '10701', contactId: null, customerEmail: 'guest@example.com', orderTotalIls: 587, lineItems: [{ serviceId: guestBkId, quantity: 1, priceIls: 587 }] }), { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }))
      .toEqual({ action: 'ignored-no-contact', earnedIls: 0 });
    expect(wF7.bodiesFor<{ withEcomOrder?: boolean }>('/extended-bookings/query')[0]?.withEcomOrder).toBe(true);
    expect(wF7.callsFor('/contacts/')).toHaveLength(0);
    expect(wF7.cmsStore).toContainEqual(expect.objectContaining({ id: 'order-ord-guest-bday-birthday', data: expect.objectContaining({ instrumentKind: 'BIRTHDAY', status: 'REDEEMED', bookingId: guestBkId, customerEmail: 'guest@example.com' }) }));

    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-wing-booking', appliedCouponCodes: ['WINGMAN-BK123456'], appliedCoupons: [{ code: 'WINGMAN-BK123456', amountIls: 50 }], hasAnyDiscount: true, orderTotalIls: 640, lineItems: [{ serviceId: couponBkId, quantity: 1, priceIls: 640 }] }), { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }))
      .toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(wF7.cmsStore).toContainEqual(expect.objectContaining({ data: expect.objectContaining({ code: 'WINGMAN-BK123456', instrumentKind: 'WINGMAN_REFERRAL', bookingId: couponBkId }) }));

    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-hold-flagged-discount', hasAnyDiscount: true, orderTotalIls: 540, lineItems: [{ serviceId: holdBkId, quantity: 1, priceIls: 540 }] }), { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }))
      .toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-booking-hasdiscount', discountIls: 150 });
    expect(wF7.bodiesFor('/adjust-points')).toEqual([{ balance: 300, description: 'Crew Club hold settled [hold-settled:hold-booking-hasdiscount]', revision: 4 }]);
    expect(wF7.cmsStore).toContainEqual(expect.objectContaining({ data: expect.objectContaining({ code: 'HOLD-hold-booking-hasdiscount', instrumentKind: 'LOYALTY_POINTS', bookingId: holdBkId }) }));

    // 3. Guest checkout resolves memberId from Loyalty Account for Pricing Plans filter
    resetManagedWixAppAuthForTests();
    const wGuestMid = mountSettlement({
      existingAccount: { id: 'acc-guest-mid', balance: 0, revision: 2, memberId: 'member-from-acct-99' },
      planOrders: [{ status: 'ACTIVE', buyer: { memberId: 'member-from-acct-99' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
      extra: { orderPayments: { orderTransactions: { payments: [] } } },
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-guest-memberid', contactId: 'contact-guest-mid', orderTotalIls: 690 }), { now: NOW })).toMatchObject({ action: 'earned', earnedIls: 1035 });
    expect(wGuestMid.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('buyerIds=member-from-acct-99');

    // 4. Contact-mismatched add-on & Cockpit Perk holds release on reconcile and earn on settle
    resetManagedWixAppAuthForTests();
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 600_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const mkF2 = (holdId: string, flightDate: string, discountIls: number, opts: { pkg?: string; svc?: string; upg?: 'extra_jumpseat' | 'offpeak_plus_30m' | 'offpeak_module' } = {}) =>
      mkLoyaltyClaim({ holdId, flightDate, discountIls, packageId: opts.pkg, serviceId: opts.svc, upgradeId: opts.upg, now: new Date(holdCreatedMs), ttlSeconds: 600 });

    const [tDirectAddon, tJsUnapp, tJsApp, tPlus30Unapp, tModUnapp, tUnknownAddon] = await Promise.all([
      mkF2('hold-direct-addon', '2026-11-20', 150),
      mkF2('hold-jumpseat-unapplied', '2026-11-21', 90, { upg: 'extra_jumpseat' }),
      mkF2('hold-jumpseat-applied', '2026-11-22', 90, { upg: 'extra_jumpseat' }),
      mkF2('hold-plus30-unapplied', '2026-11-23', 160, { pkg: 'pkg-ultimate-90', svc: ULTIMATE_90_SERVICE_ID, upg: 'offpeak_plus_30m' }),
      mkF2('hold-module-unapplied', '2026-11-24', 200, { upg: 'offpeak_module' }),
      mkF2('hold-unknown-addon', '2026-11-25', 150),
    ]);
    const wF2Rec = createWixMockRouter({
      extendedBookings: [
        mkBooking({ startDate: '2026-11-20T10:00:00.000Z', bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], claimToken: tDirectAddon, bookingPrice: '780' }),
        mkBooking({ startDate: '2026-11-21T10:00:00.000Z', bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], claimToken: tJsUnapp, bookingPrice: '780' }),
        mkBooking({ startDate: '2026-11-22T10:00:00.000Z', bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], claimToken: tJsApp, bookingPrice: '690' }),
        mkBooking({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-23T10:00:00.000Z', claimToken: tPlus30Unapp, bookingPrice: '850' }),
        mkBooking({ startDate: '2026-11-24T10:00:00.000Z', bookedAddOns: [{ id: COLD_DARK_WIX_ID }], claimToken: tModUnapp, bookingPrice: '890' }),
        mkBooking({ startDate: '2026-11-25T10:00:00.000Z', bookedAddOns: [{ id: 'unknown-addon-guid' }], claimToken: tUnknownAddon, bookingPrice: '780' }),
      ],
      adjustPoints: (c) => {
        const b = c.body as { amount: number; revision: number };
        return { account: { id: 'acc-f2', revision: b.revision + 1, points: { balance: 100 + b.amount } } };
      },
    });
    const recF2 = await reconcileExpiredLoyaltyHolds(
      holdAccount('acc-f2', 100, [
        holdTx('t1', 'pkg-captain-60', '2026-11-20', 'hold-direct-addon', -1500, holdCreatedIso),
        holdTx('t2', 'pkg-captain-60', '2026-11-21', 'hold-jumpseat-unapplied', -450, holdCreatedIso),
        holdTx('t3', 'pkg-captain-60', '2026-11-22', 'hold-jumpseat-applied', -450, holdCreatedIso),
        holdTx('t4', 'pkg-ultimate-90', '2026-11-23', 'hold-plus30-unapplied', -900, holdCreatedIso),
        holdTx('t5', 'pkg-captain-60', '2026-11-24', 'hold-module-unapplied', -1100, holdCreatedIso),
        holdTx('t6', 'pkg-captain-60', '2026-11-25', 'hold-unknown-addon', -1500, holdCreatedIso),
      ], { revision: '10' }),
      NOW
    );
    expect(recF2).toMatchObject({ releasedCount: 4, releasedIls: 1500 + 450 + 900 + 1100 });
    expect(wF2Rec.bodiesFor<{ description: string }>('/adjust-points').map((b) => b.description)).toEqual([
      expect.stringContaining('[hold-release:hold-direct-addon]'),
      expect.stringContaining('[hold-release:hold-jumpseat-unapplied]'),
      expect.stringContaining('[hold-release:hold-plus30-unapplied]'),
      expect.stringContaining('[hold-release:hold-module-unapplied]'),
    ]);

    resetManagedWixAppAuthForTests();
    const BK_UNAPP_JS = 'bbbbbbbb-1111-4222-8333-bbbbbbbbbbbb';
    const BK_UNAPP_P30 = 'cccccccc-1111-4222-8333-cccccccccccc';
    mountSettlement({
      existingAccount: { id: 'acc-f2s', balance: 100, revision: 3, memberId: 'mem-f2s' },
      extendedBookings: (c) => {
        const ids = ((c.body as { query: { filter: { 'booking.id'?: { $in?: string[] } } } }).query.filter['booking.id']?.$in) ?? [];
        if (ids.includes(BK_UNAPP_JS)) return { extendedBookings: [mkBooking({ id: BK_UNAPP_JS, bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], claimToken: tJsUnapp, bookingPrice: '780' })] };
        if (ids.includes(BK_UNAPP_P30)) return { extendedBookings: [mkBooking({ id: BK_UNAPP_P30, serviceId: ULTIMATE_90_SERVICE_ID, claimToken: tPlus30Unapp, bookingPrice: '850' })] };
        return { extendedBookings: [] };
      },
      extra: { orderPayments: { orderTransactions: { payments: [] } } },
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-f2-js-full', orderTotalIls: 780, lineItems: [{ serviceId: BK_UNAPP_JS, quantity: 1, priceIls: 780 }] }), { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW })).toMatchObject({ action: 'earned', earnedIls: 780 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-f2-plus30-full', orderTotalIls: 850, lineItems: [{ serviceId: BK_UNAPP_P30, quantity: 1, priceIls: 850 }] }), { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW })).toMatchObject({ action: 'earned', earnedIls: 850 });

    // 5. Finding #10: dashboard snapshot paginates up to 4 pages of transactions
    resetManagedWixAppAuthForTests();
    const wF10 = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-f10', contactId: 'contact-f10', revision: 4, balance: 900, earned: 900 }),
      loyaltyTransactions: (c) => {
        const cursor = (c.body as { query: { cursorPaging: { cursor?: string } } }).query.cursorPaging.cursor;
        return !cursor
          ? { loyaltyTransactions: Array.from({ length: 25 }, (_, i) => ({ id: `tx-adj-${i}`, transactionType: 'ADJUST', amount: 10, description: 'Misc bonus', createdDate: '2026-11-10T10:00:00.000Z' })), pagingMetadata: { hasNext: true, cursors: { next: 'cur-page-2' } } }
          : { loyaltyTransactions: [{ id: 'tx-p2-1', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-p2-1]', createdDate: '2026-10-20T10:00:00.000Z' }, { id: 'tx-p2-2', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-p2-2]', createdDate: '2026-09-20T10:00:00.000Z' }], pagingMetadata: { hasNext: false } };
      },
      extendedBookings: [],
      pricingPlanOrders: [],
    });
    const snapF10 = await resolveMemberCrewClubSnapshot({ id: 'mem-f10', contactId: 'contact-f10' }, NOW);
    expect(wF10.callsFor('/loyalty-transactions/v1/loyalty-transactions/query')).toHaveLength(2);
    expect(snapF10).toMatchObject({ qualifyingFlights24m: 2, withinCurrencyWindow: true, rank: expect.objectContaining({ id: 'first_officer' }) });
    expect(snapF10.recentTransactions).toHaveLength(27);

    // 6. PR #647 Audit #1 & #9: direct ₪200 discount on Captain 60 + Cold & Dark settles/restores hold, and mixed inline birthday + booking loyalty claim restores points
    resetManagedWixAppAuthForTests();
    const BK_COLD_DARK = 'dddddddd-1111-4222-8333-dddddddddddd';
    const direct200Tok = await mkLoyaltyClaim({ holdId: 'hold-direct-cold-dark', flightDate: '2026-11-26', discountIls: 200, now: NOW, ttlSeconds: 600 });
    const wA1 = mountSettlement({
      existingAccount: { id: 'acc-a1', balance: 100, revision: 4 },
      transactions: [{ id: 'tx-h-cd', transactionType: 'ADJUST', amount: -2000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-26', 'hold-direct-cold-dark'), createdDate: '2026-11-15T11:00:00.000Z' }],
      extendedBookings: [mkBooking({ id: BK_COLD_DARK, bookedAddOns: [{ id: COLD_DARK_WIX_ID, quantity: 1 }], bookingPrice: '690' })],
      extra: { orderPayments: { orderTransactions: { payments: [] } } },
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-a1-booking', orderTotalIls: 690, lineItems: [{ serviceId: BK_COLD_DARK, quantity: 1, priceIls: 690, claimToken: direct200Tok }] }), { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }))
      .toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-direct-cold-dark', discountIls: 200 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-a1-no-addons', orderTotalIls: 690, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: direct200Tok }] }), { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }))
      .toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-direct-cold-dark', discountIls: 200 });
    expect(wA1.callsFor('/earn-points')).toHaveLength(0);
    expect(wA1.bodiesFor<{ balance?: number; description: string }>('/adjust-points').filter((b) => b.balance !== undefined).map((b) => b.description)).toContainEqual(expect.stringContaining('[hold-settled:hold-direct-cold-dark]'));

    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-a1-cancel', orderTotalIls: 690, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: direct200Tok }] }), { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }))
      .toEqual({ action: 'reversed', restoredIls: 2000, revokedIls: 0, newBalanceIls: 2100 });
    expect(wA1.bodiesFor<{ amount?: number; description: string }>('/adjust-points').filter((b) => b.amount !== undefined)).toEqual([
      { amount: 2000, description: expect.stringContaining('[hold-release:hold-direct-cold-dark]'), revision: 6 },
    ]);

    resetManagedWixAppAuthForTests();
    const BK_MIXED = 'eeeeeeee-1111-4222-8333-eeeeeeeeeeee';
    const inlineBdayTok = await mkBirthdayClaim({ packageId: 'pkg-discovery-30', serviceId: DISCOVERY_30_SERVICE_ID, flightDate: '2026-11-27', day: 27, discountPercent: 15, ttlSeconds: 600 });
    const bookingLoyTok = await mkLoyaltyClaim({ holdId: 'hold-mixed-bk2', flightDate: '2026-11-28', now: NOW, ttlSeconds: 600 });
    const wA9 = mountSettlement({
      existingAccount: { id: 'acc-a9', balance: 250, revision: 8 },
      transactions: [{ id: 'tx-h-mixed', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'hold-mixed-bk2'), createdDate: '2026-11-15T11:00:00.000Z' }],
      extendedBookings: [mkBooking({ id: BK_MIXED, status: 'CANCELED', claimToken: bookingLoyTok, bookingPrice: '540' })],
    });
    expect(
      await reverseOrderLoyalty(
        basePaidEvent({
          eventType: 'order_canceled', orderId: 'ord-a9-mixed', orderTotalIls: 922,
          lineItems: [
            { serviceId: DISCOVERY_30_SERVICE_ID, packageId: 'pkg-discovery-30', quantity: 1, priceIls: 382, claimToken: inlineBdayTok },
            { serviceId: BK_MIXED, quantity: 1, priceIls: 540 },
          ],
        }),
        { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW }
      )
    ).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1750 });
    expect(wA9.bodiesFor<{ amount: number; description: string }>('/adjust-points')).toEqual([
      { amount: 1500, description: expect.stringContaining('[hold-release:hold-mixed-bk2]'), revision: 8 },
    ]);
  });
});
