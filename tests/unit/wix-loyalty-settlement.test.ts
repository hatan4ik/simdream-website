import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportSPKI, generateKeyPair } from 'jose';
import { normalizeWhatsAppPhone } from '@/components/crew-club/WingmanInviteComposer';
import { verifyPromotionClaim, verifyPromotionClaimForSettlement } from '@/lib/wix/birthday-pricing-claim';
import { WIX_GIFT_CARD_PRODUCT_ID, WIX_GIFT_CERTIFICATE_PRODUCT_IDS, wixServiceIdFor } from '@/lib/wix/catalog';
import {
  computeCrewClubRankState,
  createWixLoyaltyAccount,
  ensureWixLoyaltyAccountRevision,
  getOrCreateWixLoyaltyAccountByContactId,
  resolveMemberCrewClubSnapshot,
  WixLoyaltyUpstreamError,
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
  extractResolvedHoldIds,
  formatLoyaltyHoldDescription,
  LOYALTY_HOLD_TTL_MS,
  parseLoyaltyHoldTransaction,
  reconcileExpiredLoyaltyHolds,
  recordSettledLoyaltyHold,
} from '@/lib/wix/loyalty-hold-reconcile';
import { fetchMember24mRankHistory, isBookingPaidWithPlan, resolveExtendedBookingPaidPriceIls } from '@/lib/wix/loyalty-rank-history';
import { resetWingmanContactLabelCacheForTests, upsertWixWingmanFriendContact } from '@/lib/wix/loyalty-referral-contacts';
import { reverseOrderLoyalty, settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { verifyWixLoyaltyWebhookEvent, verifyWixLoyaltyWebhookRequest, type WixOrderWebhookEvent } from '@/lib/wix/loyalty-webhooks';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';
import { isSameWixPlanLane, resetWixPlansCacheForTests } from '@/lib/wix/plans';
import { SUBSCRIPTION_PASSES_META } from '@/lib/data/subscription-passes-meta';
import {
  getOrCreateWixReferringCustomer,
  isWixNativeReferralCode,
  lookupWixReferringCustomerByCode,
  registerWixReferredFriend,
} from '@/lib/wix/wix-referral-program';
import {
  holdAccount,
  holdTx,
  LOYALTY_DEFAULT_APP_ID as APP_ID,
  LOYALTY_DEFAULT_CLAIM_SECRET as CLAIM_SECRET,
  mkBirthdayClaim,
  mkLoyaltyClaim,
  mountHoldReconcile as mountHoldReconcileBase,
  mountSettlement,
  signOrderWebhook,
} from './_support/loyalty-fixtures';
import {
  createWixMockRouter,
  jsonResponse,
  makeExtendedBooking,
  makeLoyaltyAccount,
  makeOrderEvent,
  MANAGED_WIX_TEST_ENV,
  resetLoyaltyTestCaches,
  signCliOrderWebhook,
  stubManagedWixEnv,
  stubNoopFetch,
} from './_support/wix-mock-harness';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';

const FALLBACK_APP_ID = '11111111-2222-4333-8444-555555555555';
const CLAIM_FIELD_ID = '22222222-3333-4444-8555-666666666666';
const NOW = new Date('2026-11-15T12:00:00.000Z');
const NOW_SEC = Math.floor(NOW.getTime() / 1_000);
const CLI_SECRET = 'simdream-test-hmac-secret-32-bytes-minimum!!';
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

const signWebhookJwt = (
  payload: Record<string, unknown>,
  opts: { privateKey?: CryptoKey; aud?: string; iss?: string; iat?: number | null; exp?: number | null } = {}
) => signOrderWebhook(payload, opts.privateKey ?? primaryPrivateKey, { wrapData: false, aud: opts.aud ?? APP_ID, iss: opts.iss, iat: opts.iat, exp: opts.exp, nowSec: NOW_SEC });

const bk = (opts: Parameters<typeof makeExtendedBooking>[0] = {}) =>
  makeExtendedBooking({ serviceId: CAPTAIN_60_SERVICE_ID, claimFieldId: CLAIM_FIELD_ID, ...opts });

const basePaidEvent = (overrides: Partial<WixOrderWebhookEvent> = {}) =>
  makeOrderEvent({ orderId: 'order-100', contactId: 'contact-pilot-1', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690 }], ...overrides });

async function runSettle(mountOpts: Parameters<typeof mountSettlement>[0], eventOverrides: Partial<WixOrderWebhookEvent>, settleOpts: Parameters<typeof settlePaidOrderLoyalty>[1] = {}) {
  resetManagedWixAppAuthForTests();
  const wix = mountSettlement(mountOpts);
  const res = await settlePaidOrderLoyalty(basePaidEvent(eventOverrides), { now: NOW, ...settleOpts });
  return { res, wix };
}

async function runReverse(mountOpts: Parameters<typeof mountSettlement>[0], eventOverrides: Partial<WixOrderWebhookEvent>, revOpts: Parameters<typeof reverseOrderLoyalty>[1] = {}) {
  resetManagedWixAppAuthForTests();
  const wix = mountSettlement(mountOpts);
  const res = await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', ...eventOverrides }), { claimSecret: CLAIM_SECRET, ...revOpts });
  return { res, wix };
}

const mountHoldReconcile = (opts: Omit<Parameters<typeof mountHoldReconcileBase>[0], 'now'>) =>
  mountHoldReconcileBase({ ...opts, now: NOW });

beforeEach(resetLoyaltyTestCaches);
afterEach(() => {
  resetLoyaltyTestCaches();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lib/wix/loyalty-config & verifyPromotionClaimForSettlement', () => {
  const SAMPLE_PEM = '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A\n-----END PUBLIC KEY-----';
  const FALLBACK_PEM = '-----BEGIN PUBLIC KEY-----\nFALLBACKKEY\n-----END PUBLIC KEY-----';

  it('resolves webhook/cron/CLI env vars with fallback and verifies expired-TTL vs tampered HMAC claims', async () => {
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
    for (const [val, expected] of [['', null], ['a'.repeat(31), null], [`  ${'b'.repeat(32)}  `, 'b'.repeat(32)], ['ש'.repeat(16), 'ש'.repeat(16)]] as const) {
      vi.stubEnv(WIX_LOYALTY_CRON_SECRET_ENV, val);
      expect(getWixLoyaltyCronSecret()).toBe(expected);
    }
    vi.stubEnv('WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED', 'false');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', CLAIM_SECRET);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    expect(getWixLoyaltyCliWebhookSecret()).toBe(CLAIM_SECRET);
    expect(getWixLoyaltyClaimFieldId()).toBe(CLAIM_FIELD_ID);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', 'short-secret');
    expect(getWixLoyaltyCliWebhookSecret()).toBeNull();
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', '   ');
    expect(getWixLoyaltyClaimFieldId()).toBeUndefined();

    const issuedAt = new Date('2026-01-01T10:00:00.000Z');
    const loyaltyToken = await mkLoyaltyClaim({ holdId: 'hold-abc-123', flightDate: '2026-01-10', now: issuedAt });
    const birthdayToken = await mkBirthdayClaim({ flightDate: '2026-01-10', month: 1, day: 10, now: issuedAt, ttlSeconds: 60 });
    expect(await verifyPromotionClaim(loyaltyToken, CLAIM_SECRET, NOW)).toBeNull();
    expect(await verifyPromotionClaim(birthdayToken, CLAIM_SECRET, NOW)).toBeNull();
    expect(await verifyPromotionClaimForSettlement(loyaltyToken, CLAIM_SECRET)).toMatchObject({ promoKind: 'loyalty', packageId: 'pkg-captain-60', discountIls: 150, holdId: 'hold-abc-123', discountPercent: 0 });
    expect(await verifyPromotionClaimForSettlement(birthdayToken, CLAIM_SECRET)).toMatchObject({ promoKind: 'birthday', packageId: 'pkg-captain-60', discountPercent: 15, birthdayMonthDay: '01-10' });
    const [encPayload, encSig] = loyaltyToken.split('.');
    const flippedSig = (encSig![0] === 'A' ? 'B' : 'A') + encSig!.slice(1);
    for (const [tok, sec] of [[`${encPayload}.${flippedSig}`, CLAIM_SECRET], [loyaltyToken, 'another-secret-that-is-also-at-least-thirty-two-bytes'], ['not-even-two-parts', CLAIM_SECRET], ['a.b.c', CLAIM_SECRET], ['!!!.???', CLAIM_SECRET], ['e30.AAAA', CLAIM_SECRET]]) {
      expect(await verifyPromotionClaimForSettlement(tok, sec)).toBeNull();
    }
  });
});

describe('lib/wix/loyalty-rank-history & loyalty-hold-reconcile', () => {
  it.each([
    [{ paymentDetails: { planOrderId: 'plan-ord-1', wixPayDetails: { orderId: 'wix-pay-0' } } }, true],
    [{ paymentDetails: { planOrderId: 'plan-ord-1', wixPayDetails: { orderId: 'wix-pay-1', orderAmount: '690' } } }, false],
    [{ paymentDetails: { balance: { finalPrice: { amount: '' } } } }, false],
    [{ paymentDetails: { balance: { finalPrice: { amount: '   ' } } } }, false],
    [{ paymentDetails: { balance: { finalPrice: { amount: '0' } } } }, true],
    [{ selectedPaymentOption: 'MEMBERSHIP' }, true],
    [{ selectedPaymentOption: 'MEMBERSHIP_OFFLINE' }, true],
    [{ selectedPaymentOption: 'ONLINE' }, false],
  ] as const)('isBookingPaidWithPlan(%j) -> %s', (booking, expected) => {
    expect(isBookingPaidWithPlan(booking)).toBe(expected);
  });

  it.each([
    [{ order: { bookingPrice: { amount: '540' }, totalPrice: { amount: '690' } }, booking: { paymentDetails: { balance: { finalPrice: { amount: '999' } } } } }, 540],
    [{ order: { totalPrice: { amount: '0' } } }, 0],
    [{ booking: { price: '690' } }, 690],
  ] as const)('resolveExtendedBookingPaidPriceIls(%j) -> %s', (entry, expected) => {
    expect(resolveExtendedBookingPaidPriceIls(entry)).toBe(expected);
  });

  it.each([
    ['world-tour-80-10x60', 'Around the World 80 Days 10x60', true],
    ['world-tour-80-10x60', 'מסביב לעולם ב-80 יום · 10 × 60 דקות', true],
    ['atpl-concepts-10x60', 'Around the World 80 Days 10x60', false],
    ['atpl-concepts-10x60', 'מסביב לעולם ב-80 יום · 10 × 60 דקות', false],
    ['airline-readiness-10x90', 'World Tour 80 Days 10x90', false],
    ['world-tour-80-10x90', 'World Tour 80 Days 10x90', true],
    ['world-tour-80-10x90', 'מסביב לעולם ב-80 יום · 10 × 90 דקות', true],
    ['pro-interview-5x60', 'Flight Foundations 5x60', false],
    ['pro-interview-5x60', 'יסודות הטיסה · 5 × 60 דקות', false],
    ['flight-foundations-5x60', 'Interview Prep 5x60 PRO', false],
    ['flight-foundations-5x60', 'הכנה למיוני חברות תעופה · 5 × 60 PRO', false],
    ['pro-interview-5x60', 'Interview Prep 5x60 PRO', true],
    ['pro-interview-5x60', 'הכנה למיוני חברות תעופה · 5 × 60 PRO', true],
  ] as const)('isSameWixPlanLane separates %s vs %s -> %s', (passId, planName, expected) => {
    const pass = SUBSCRIPTION_PASSES_META.find((p) => p.id === passId)!;
    expect(isSameWixPlanLane(pass, planName)).toBe(expected);
  });

  it('resolves 24m rank history with 401 retry/PAID filter/degradation and world_tour lane separation', async () => {

    const empty = { qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false };
    const noopFetch = stubNoopFetch();
    expect(await fetchMember24mRankHistory('   ', NOW)).toEqual(empty);
    expect(noopFetch).not.toHaveBeenCalled();

    stubManagedWixEnv({ WIX_PLAN_ID_FOUNDATIONS_5X60: 'wix-plan-5x60' });
    let plansCalls = 0; let tokenCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${++tokenCalls}`, expires_in: 3600 }),
      extendedBookings: [
        bk({ startDate: '2026-09-01T10:00:00Z', endDate: '2026-09-01T11:00:00Z' }),
        bk({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-06-15T10:00:00Z' }),
        bk({ startDate: '2026-12-01T10:00:00Z', endDate: '2026-12-01T11:00:00Z' }),
        bk({ serviceId: CORPORATE_SERVICE_ID, startDate: '2026-05-01T10:00:00Z', endDate: '2026-05-01T14:00:00Z' }),
        bk({ startDate: '2024-01-01T10:00:00Z', endDate: '2024-01-01T11:00:00Z' }),
        bk({ status: 'CANCELED', startDate: '2026-08-01T10:00:00Z' }),
        bk({ startDate: 'invalid-date' }), bk({ serviceId: 'unknown-service-id', startDate: '2026-08-10T10:00:00Z' }), { invalidEntry: true },
      ],
      pricingPlanOrders: () => ++plansCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : {
        orders: [
          { planId: 'wix-plan-5x60', status: 'ACTIVE', buyer: { contactId: 'contact-rank-1' }, createdDate: '2026-08-01T10:00:00Z', priceDetails: { subtotal: { amount: '2750' } } },
          { planName: 'Captains Course 10 × 90 min', status: 'ENDED', buyer: { contactId: 'contact-rank-1' }, _createdDate: '2026-03-01T10:00:00Z', priceDetails: { subtotal: { amount: 0 }, total: 'not-num' } },
          { planId: 'wix-plan-5x60', status: 'ACTIVE', buyer: { contactId: 'other-contact' }, createdDate: '2026-08-15T10:00:00Z', planPrice: 2750 },
          { planId: 'wix-plan-5x60', status: 'CANCELED', buyer: { contactId: 'contact-rank-1' }, createdDate: '2026-07-01T10:00:00Z', planPrice: 2750 },
          { planName: 'Flight Foundations 5x60', status: 'ENDED', buyer: { contactId: 'contact-rank-1' }, createdDate: '2023-01-01T10:00:00Z', planPrice: 2750 },
          { planName: 'Flight Foundations 5x60', status: 'ACTIVE', buyer: { contactId: 'contact-rank-1' }, createdDate: '2027-01-01T10:00:00Z', planPrice: 2750 },
        ],
      },
    });
    expect(await fetchMember24mRankHistory('contact-rank-1', NOW, { memberId: 'mem-rank-1' })).toEqual({ qualifyingFlights24m: 2, qualifyingSpendIls24m: 690 + 890 + 2750 + 5950, hasFivePackTrack: true, hasTenPackTrack: true });
    expect(plansCalls).toBe(2);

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
    expect(await fetchMember24mRankHistory('contact-plans', NOW, { memberId: 'mem-plans' })).toEqual({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 3390 + 4100 + 5000 + 2000 + 999, hasFivePackTrack: true, hasTenPackTrack: true });

    const wPaid = createWixMockRouter({
      extendedBookings: [],
      pricingPlanOrders: [
        { status: 'ACTIVE', lastPaymentStatus: 'UNPAID', buyer: { contactId: 'c-p1' }, planName: 'Flight Foundations 5x60', pricing: { prices: [{ price: { total: '2750' } }] } },
        { status: 'ACTIVE', lastPaymentStatus: 'PAID', buyer: { contactId: 'c-p1' }, planName: 'Flight Foundations 5x60', planPrice: '100', pricing: { prices: [{ price: { total: '2950' } }] } },
      ],
    });
    expect(await fetchMember24mRankHistory('c-p1', NOW, { strict: true, memberId: 'm-p1' })).toEqual({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 2950, hasFivePackTrack: true, hasTenPackTrack: false });
    expect(wPaid.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('paymentStatuses=PAID');

    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    expect(await fetchMember24mRankHistory('contact-nocreds', NOW)).toEqual(empty);
    stubManagedWixEnv();
    createWixMockRouter({ extendedBookings: () => { throw new Error('bookings down'); }, pricingPlanOrders: [{ status: 'ACTIVE', buyer: { contactId: 'contact-partial' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }] });
    expect(await fetchMember24mRankHistory('contact-partial', NOW, { memberId: 'mem-partial' })).toEqual({ qualifyingFlights24m: 0, qualifyingSpendIls24m: 2750, hasFivePackTrack: true, hasTenPackTrack: false });
    for (const plansHandle of [jsonResponse({ error: 'plans down' }, 500), () => { throw new Error('plans reset'); }]) {
      createWixMockRouter({ extendedBookings: [], pricingPlanOrders: plansHandle });
      expect(await fetchMember24mRankHistory('c-err', NOW, { memberId: 'm-err' })).toEqual(empty);
    }
    createWixMockRouter({ extendedBookings: jsonResponse({ error: 'down' }, 500), pricingPlanOrders: [] });
    await expect(fetchMember24mRankHistory('contact-strict', NOW, { strict: true })).rejects.toThrow();
    const wGuestPlan = createWixMockRouter({ extendedBookings: [], pricingPlanOrders: () => { throw new Error('no plans for guests'); } });
    expect(await fetchMember24mRankHistory('c-nomem', NOW)).toEqual(empty);
    expect(await fetchMember24mRankHistory('c-nomem', NOW, { strict: true })).toEqual(empty);
    expect(wGuestPlan.callsFor('/pricing-plans/v2/orders')).toHaveLength(0);

    // World Tour 10x60 order without explicit price resolves via world_tour lane (4850) without matching PRO/standard
    createWixMockRouter({
      extendedBookings: [],
      pricingPlanOrders: [
        { status: 'ACTIVE', buyer: { contactId: 'c-wt' }, planName: 'Around the World 80 Days 10x60' },
        { status: 'ACTIVE', buyer: { contactId: 'c-wt' }, planName: 'World Tour 80 Days 5x60' },
      ],
    });
    expect(await fetchMember24mRankHistory('c-wt', NOW, { memberId: 'm-wt' })).toEqual({
      qualifyingFlights24m: 0,
      qualifyingSpendIls24m: 4850,
      hasFivePackTrack: true,
      hasTenPackTrack: true,
    });
  });

  it('parses/reconciles expired holds across Israel dates, Birthday/PENDING/plan-paid exclusions, causality & 1-to-1 legacy matching', async () => {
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

    expect([...extractResolvedHoldIds([
      { id: '1', type: 'ADJUST', amountIls: 100, description: 'Released [hold-release:h-rel]', createdAt: '' },
      { id: '2', type: 'ADJUST', amountIls: 0, description: 'Settled [hold-settled:h-set]', createdAt: '' },
      { id: '3', type: 'ADJUST', amountIls: 50, description: 'Crew Club claim rollback [hold:h-rb]', createdAt: '' },
      { id: '4', type: 'ADJUST', amountIls: -50, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'h-open'), createdAt: '' },
      { id: '5', type: 'ADJUST', amountIls: 0, description: '', createdAt: '' },
    ])].sort()).toEqual(['h-rb', 'h-rel', 'h-set']);

    const noopFetch = stubNoopFetch();
    const freshTime = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS + 60_000).toISOString();
    const expiredTime = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-no-calls', 200, [
      holdTx('h1', 'pkg-captain-60', '2026-11-20', 'fresh-1', -100, freshTime),
      holdTx('h2', 'pkg-captain-60', '2026-11-21', 'done-1', -80, expiredTime),
      { id: 'h2-rel', type: 'ADJUST', amountIls: 80, description: 'Crew Club expired hold release [hold-release:done-1]', createdAt: expiredTime },
      holdTx('h3', 'pkg-captain-60', '2026-11-22', 'bad-date', -50, 'not-a-timestamp'),
    ], { lastActivityAt: freshTime }), NOW)).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(noopFetch).not.toHaveBeenCalled();

    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const nineDaysEarlierIso = new Date(holdCreatedMs - 9 * 86_400_000).toISOString();
    const oneMinLaterIso = new Date(holdCreatedMs + 60_000).toISOString();

    const r1 = await mountHoldReconcile({
      id: 'acc-rec', bal: 150, extraRouter: { loyaltyAccountById: { account: { id: 'acc-rec', revision: 2 } } },
      bookings: [bk({ startDate: '2026-11-19T22:30:00.000Z' }), bk({ status: 'CANCELED', serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-25T10:00:00.000Z' }), bk({ serviceId: 'unmapped-svc', startDate: '2026-11-25T10:00:00.000Z' })],
      txs: [holdTx('tx-booked', 'pkg-captain-60', '2026-11-20', 'hold-confirmed', -100, holdCreatedIso), holdTx('tx-abandoned-1', 'pkg-ultimate-90', '2026-11-25', 'hold-abandoned', -175, holdCreatedIso), holdTx('tx-abandoned-dup', 'pkg-ultimate-90', '2026-11-25', 'hold-abandoned', -175, holdCreatedIso)],
    });
    expect(r1.res).toEqual({ releasedCount: 1, releasedIls: 175, updatedBalanceIls: 325 });
    expect(r1.wix.bodiesFor('/adjust-points')).toEqual([{ amount: 175, description: 'Crew Club expired hold release (pkg-ultimate-90 2026-11-25) [hold-release:hold-abandoned]', revision: 2 }]);

    const birthdayToken = await mkBirthdayClaim({ now: new Date(nineDaysEarlierIso), ttlSeconds: 600 });
    const unsignedLoyaltyClaim = await mkLoyaltyClaim({ holdId: 'hold-unsigned-only', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID });
    for (const s of [
      { id: 'acc-bday', bal: 200, rev: '3', env: { WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET }, tx: holdTx('tx-hb', 'pkg-captain-60', '2026-11-20', 'hold-after-bday', -150, holdCreatedIso), bookings: [bk({ startDate: '2026-11-20T10:00:00.000Z', createdDate: nineDaysEarlierIso, claimToken: birthdayToken }), bk({ startDate: '2026-11-20T12:00:00.000Z', createdDate: oneMinLaterIso, claimToken: birthdayToken })], expected: { releasedCount: 1, releasedIls: 150, updatedBalanceIls: 350 } },
      { id: 'acc-unsig', bal: 200, rev: '4', env: { WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: '' }, tx: holdTx('tx-hu', 'pkg-ultimate-90', '2026-11-20', 'hold-unsigned-only', -150, holdCreatedIso), bookings: [bk({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-28T10:00:00.000Z', createdDate: nineDaysEarlierIso, claimToken: unsignedLoyaltyClaim })], expected: { releasedCount: 1, releasedIls: 150, updatedBalanceIls: 350 } },
      { id: 'acc-ts', bal: 100, rev: '5', env: {} as Record<string, string>, tx: holdTx('tx-ht', 'pkg-captain-60', '2026-11-20', 'hold-causal-1', -120, holdCreatedIso), bookings: [bk({ startDate: '2026-11-20T10:00:00.000Z', createdDate: nineDaysEarlierIso }), bk({ startDate: '2026-11-20T11:00:00.000Z', _createdDate: new Date(holdCreatedMs - 120_000).toISOString() }), bk({ startDate: '2026-11-20T14:00:00.000Z', createdDate: new Date(holdCreatedMs + 7_200_000).toISOString() })], expected: { releasedCount: 1, releasedIls: 120, updatedBalanceIls: 220 } },
      { id: 'acc-plan-ex', bal: 50, rev: '7', env: {} as Record<string, string>, tx: holdTx('tx-hp', 'pkg-captain-60', '2026-11-20', 'hold-vs-plan', -90, holdCreatedIso), bookings: [bk({ startDate: '2026-11-20T10:00:00.000Z', createdDate: oneMinLaterIso, paymentState: 'PAID_WITH_PLAN' }), bk({ startDate: '2026-11-20T12:00:00.000Z', createdDate: oneMinLaterIso, planOrderId: 'plan-ord-booked' }), bk({ startDate: '2026-11-20T14:00:00.000Z', createdDate: oneMinLaterIso, payPlanOrderId: 'plan-ord-pay' })], expected: { releasedCount: 1, releasedIls: 90, updatedBalanceIls: 140 } },
    ]) expect((await mountHoldReconcile({ id: s.id, bal: s.bal, rev: s.rev, env: s.env, bookings: s.bookings, txs: [s.tx] })).res).toEqual(s.expected);

    const pendingClaim = await mkLoyaltyClaim({ holdId: 'hold-pending-active', now: new Date(holdCreatedIso), ttlSeconds: 600 });
    const rp = await mountHoldReconcile({
      id: 'acc-pend', bal: 200, rev: '6', env: { WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET },
      bookings: [bk({ status: 'PENDING', startDate: '2026-11-20T10:00:00.000Z', createdDate: oneMinLaterIso, claimToken: pendingClaim })],
      txs: [holdTx('tx-hpnd', 'pkg-captain-60', '2026-11-20', 'hold-pending-active', -150, holdCreatedIso)],
      extraRouter: { adjustPoints: () => { throw new Error('must not release PENDING hold'); } },
    });
    expect(rp.res).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });

    const rl = await mountHoldReconcile({
      id: 'acc-leg-pos', bal: 80, rev: '9',
      bookings: [bk({ startDate: '2026-11-20T10:00:00.000Z', createdDate: new Date(holdCreatedMs + 120_000).toISOString() })],
      txs: [holdTx('tx-newer', 'pkg-captain-60', '2026-11-20', 'hold-legacy-matched', -100, holdCreatedIso), holdTx('tx-older', 'pkg-captain-60', '2026-11-20', 'hold-legacy-extra', -110, new Date(holdCreatedMs - 300_000).toISOString())],
    });
    expect(rl.res).toEqual({ releasedCount: 1, releasedIls: 110, updatedBalanceIls: 190 });
    expect(rl.wix.bodiesFor('/adjust-points')[0]).toMatchObject({ amount: 110, description: expect.stringContaining('[hold-release:hold-legacy-extra]') });
  });
});

describe('lib/wix/loyalty account creation & lib/wix/loyalty-webhooks', () => {
  const verifyCli = (rawBody: string, headers: HeadersInit, claimSecret: string | null = CLI_SECRET, claimFieldId?: string) =>
    verifyWixLoyaltyWebhookRequest({ rawBody, headers: new Headers(headers), webhookConfig: null, claimSecret: claimSecret ?? undefined, ...(claimFieldId ? { claimFieldId } : {}), now: NOW });

  it('createWixLoyaltyAccount, getOrCreate, and resolveMemberCrewClubSnapshot handle 401/409/500/502 and degradation', async () => {
    await expect(createWixLoyaltyAccount('   ')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 400 });
    stubManagedWixEnv();
    let createCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${createCalls}`, expires_in: 3600 }),
      loyaltyAccountCreate: () => (++createCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : createCalls === 2 ? { account: { id: 'acc-created', contactId: 'c-new', revision: '1', points: { balance: 0, earned: 0 } } } : { id: 'acc-direct', points: { balance: 50, earned: 50 } }),
    });
    expect(await createWixLoyaltyAccount('c-new')).toEqual({ accountId: 'acc-created', contactId: 'c-new', balanceIls: 0, totalEarnedIls: 0, revision: '1', tierId: null, lastActivityAt: null, transactions: [] });
    expect(createCalls).toBe(2);
    expect(await createWixLoyaltyAccount('c-direct')).toMatchObject({ accountId: 'acc-direct', contactId: 'c-direct', balanceIls: 50 });

    for (const [resp, status] of [[jsonResponse({ error: 'boom' }, 500), 500], [new Response('not-json', { status: 200 }), 502], [jsonResponse({ empty: true }), 502]] as const) {
      createWixMockRouter({ loyaltyAccountCreate: resp });
      await expect(createWixLoyaltyAccount('c-err')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status });
    }
    createWixMockRouter({ loyaltyAccount: makeLoyaltyAccount({ id: 'acc-ex', contactId: 'c-ex', balance: 120 }), loyaltyTransactions: [] });
    expect((await getOrCreateWixLoyaltyAccountByContactId('c-ex')).accountId).toBe('acc-ex');
    createWixMockRouter({ loyaltyAccount: null, loyaltyAccountCreate: { account: { id: 'acc-fresh', contactId: 'c-fresh', points: { balance: 0 } } } });
    expect((await getOrCreateWixLoyaltyAccountByContactId('c-fresh')).accountId).toBe('acc-fresh');

    let qCount = 0;
    createWixMockRouter({ loyaltyAccount: () => ({ loyaltyAccounts: ++qCount === 1 ? [] : [{ id: 'acc-raced', contactId: 'c-race', points: { balance: 10 } }] }), loyaltyAccountCreate: jsonResponse({ error: 'already exists' }, 409), loyaltyTransactions: [] });
    expect((await getOrCreateWixLoyaltyAccountByContactId('c-race')).accountId).toBe('acc-raced');
    expect(qCount).toBe(2);
    createWixMockRouter({ loyaltyAccount: null, loyaltyAccountCreate: jsonResponse({ error: 'conflict' }, 409) });
    await expect(getOrCreateWixLoyaltyAccountByContactId('c-race-fail')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });
    createWixMockRouter({ loyaltyAccount: null, loyaltyAccountCreate: jsonResponse({ error: 'server err' }, 500) });
    await expect(getOrCreateWixLoyaltyAccountByContactId('c-500')).rejects.toBeInstanceOf(WixLoyaltyUpstreamError);

    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 60_000).toISOString();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-snap', contactId: 'c-snap', revision: 1, balance: 100, earned: 300 }),
      loyaltyTransactions: [{ id: 'tx-hold', transactionType: 'ADJUST', amount: -120, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'h-exp-1'), createdDate: expiredAt }],
      loyaltyAccountById: { account: { id: 'acc-snap', revision: 1 } }, extendedBookings: [],
      adjustPoints: { account: { id: 'acc-snap', revision: 2, points: { balance: 220 } } },
      pricingPlanOrders: [{ status: 'ACTIVE', buyer: { contactId: 'c-snap' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }],
    });
    expect(await resolveMemberCrewClubSnapshot({ id: 'mem-snap', contactId: 'c-snap' }, NOW)).toMatchObject({ balanceIls: 220, qualifyingSpendIls24m: 2750, rank: { id: 'captain' }, nextRank: { id: 'fleet_captain' } });
    expect(computeCrewClubRankState([], { qualifyingFlights24m: 0, qualifyingSpendIls24m: 4850, hasFivePackTrack: false, hasTenPackTrack: true }, NOW)).toMatchObject({ rank: { id: 'fleet_captain' }, nextRank: null });
    resetManagedWixAppAuthForTests();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-snap-err', contactId: 'c-snap-err', balance: 180, earned: 180 }),
      loyaltyTransactions: [{ id: 'tx-h-err', transactionType: 'ADJUST', amount: -60, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'h-err-1'), createdDate: expiredAt }],
      extendedBookings: jsonResponse({ error: 'bookings down' }, 500), pricingPlanOrders: [],
    });
    expect((await resolveMemberCrewClubSnapshot({ id: 'mem-snap-err', contactId: 'c-snap-err' }, NOW)).balanceIls).toBe(180);
  });

  it('verifies RS256 JWT envelope variants, enriches duplicate coupons, rejects invalid JWTs, and verifies CLI HMAC webhooks', async () => {
    const config = { appId: APP_ID, publicKey: primaryPublicPem };

    const paidJwt = await signWebhookJwt({ data: { eventType: 'ORDER_PAID', entity: { id: 'order-paid-1', buyerInfo: { contactId: 'contact-1' }, appliedDiscounts: [{ coupon: { code: 'CREW-ABCD2345' }, discountType: 'COUPON', discountAmount: { amount: '100' } }], lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { customFields: [{ fieldId: CLAIM_FIELD_ID, value: 'claim-token-1' }] } }, quantity: 2, totalPriceAfterTax: { amount: '1380' } }, 'non-object-entry-ignored'] } } });
    expect(await verifyWixLoyaltyWebhookEvent(paidJwt, config, CLAIM_FIELD_ID, NOW)).toEqual({
      eventType: 'order_paid', orderId: 'order-paid-1', contactId: 'contact-1', appliedCouponCodes: ['CREW-ABCD2345'],
      appliedCoupons: [{ code: 'CREW-ABCD2345', amountIls: 100 }], hasAnyDiscount: true,
      lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 2, priceIls: 1380, claimToken: 'claim-token-1' }],
    });

    const enrichedJwt = await signWebhookJwt({ data: { eventType: 'ORDER_PAID', entity: { id: 'order-dup-coupon-1', buyerInfo: { contactId: 'contact-dup-cpn' }, appliedDiscounts: [{ coupon: { code: 'WINGMAN-ENR01' }, discountType: 'COUPON' }], coupon: { code: 'WINGMAN-ENR01', name: 'Wingman Welcome ₪50', amount: { amount: '50' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: { amount: '640' } }] } } });
    expect(await verifyWixLoyaltyWebhookEvent(enrichedJwt, config, CLAIM_FIELD_ID, NOW)).toMatchObject({ orderId: 'order-dup-coupon-1', appliedCouponCodes: ['WINGMAN-ENR01'], appliedCoupons: [{ code: 'WINGMAN-ENR01', name: 'Wingman Welcome ₪50', amountIls: 50 }], hasAnyDiscount: true });

    const canceledJwt = await signWebhookJwt({ data: JSON.stringify({ slug: 'wix.ecom.v1.order_canceled', entityAsJson: JSON.stringify({ order: { _id: 'order-cancel-2', contactId: 'contact-2', coupon: { code: 'VIP10' }, lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID, quantity: 0, price: 850, additionalFields: { [CLAIM_FIELD_ID]: { value: 'claim-from-record' } } }] } }) }) });
    expect(await verifyWixLoyaltyWebhookEvent(canceledJwt, config, CLAIM_FIELD_ID, NOW)).toEqual({ eventType: 'order_canceled', orderId: 'order-cancel-2', contactId: 'contact-2', appliedCouponCodes: ['VIP10'], appliedCoupons: [{ code: 'VIP10' }], hasAnyDiscount: true, lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID, packageId: 'pkg-ultimate-90', quantity: 1, priceIls: 850, claimToken: 'claim-from-record' }] });

    const refundedJwt = await signWebhookJwt({ data: { data: JSON.stringify({ buyerInfo: { contactId: 'contact-3' }, actionEvent: { body: { order: { id: 'order-refund-3', paymentStatus: 'FULLY_REFUNDED', priceSummary: { discount: { amount: '50' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { booking: { additionalFields: { [CLAIM_FIELD_ID]: 'claim-booking-nested' } } } }, lineItemPrice: '690' }] } } } }) } });
    expect(await verifyWixLoyaltyWebhookEvent(refundedJwt, config, CLAIM_FIELD_ID, NOW)).toEqual({ eventType: 'order_refunded', orderId: 'order-refund-3', contactId: 'contact-3', appliedCouponCodes: [], hasAnyDiscount: true, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: 'claim-booking-nested' }] });

    expect(await verifyWixLoyaltyWebhookEvent(await signWebhookJwt({ data: { entityId: 'order-upd-4', updatedEvent: { currentEntity: { status: 'CANCELLED', lineItems: [] } } } }), config, undefined, NOW)).toEqual({ eventType: 'order_canceled', orderId: 'order-upd-4', contactId: null, appliedCouponCodes: [], hasAnyDiscount: false, lineItems: [] });
    expect(await verifyWixLoyaltyWebhookEvent(await signWebhookJwt({ data: { order: { id: 'order-unk-5', status: 'INITIALIZED', lineItems: [] } } }), config, CLAIM_FIELD_ID, NOW)).toMatchObject({ eventType: 'unknown', orderId: 'order-unk-5', hasAnyDiscount: false });
    expect(await verifyWixLoyaltyWebhookEvent(await signWebhookJwt({ data: { id: 'order-paid-status', paymentStatus: 'PAID', appliedDiscounts: [{ discountType: 'AUTOMATIC' }], lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, additionalFields: [{ id: 'other', value: 'ignored' }] }] } }), config, CLAIM_FIELD_ID, NOW)).toMatchObject({ eventType: 'order_paid', orderId: 'order-paid-status', hasAnyDiscount: true, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1 }] });

    for (const [hint, paymentStatus] of [['order_unpaid', undefined], ['order_not_paid', undefined], ['order_partially_paid', undefined], ['ORDER_PAID', 'NOT_PAID'], ['ORDER_PAID', 'UNPAID'], ['ORDER_PAID', 'PARTIALLY_PAID'], ['order_partially_refunded', undefined], ['ORDER_REFUNDED', 'PARTIALLY_REFUNDED'], ['order_payment_status_updated', 'PARTIALLY_REFUNDED'], ['order_payment_status_updated', 'PARTIALLY_PAID']] as const) {
      expect((await verifyWixLoyaltyWebhookEvent(await signWebhookJwt({ data: { eventType: hint, entity: { id: `ord-s-${hint}`, ...(paymentStatus ? { paymentStatus } : {}), buyerInfo: { contactId: 'c' }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 690 }] } } }), config, CLAIM_FIELD_ID, NOW))?.eventType).toBe('unknown');
    }
    for (const fullStatus of ['FULLY_REFUNDED', 'REFUNDED'] as const) {
      expect((await verifyWixLoyaltyWebhookEvent(await signWebhookJwt({ data: { eventType: 'order_payment_status_updated', entity: { id: `ord-f-${fullStatus}`, paymentStatus: fullStatus, buyerInfo: { contactId: 'c' } } } }), config, CLAIM_FIELD_ID, NOW))?.eventType).toBe('order_refunded');
    }

    const validData = { data: { eventType: 'ORDER_PAID', entity: { id: 'ord-1' } } };
    const goodParts = (await signWebhookJwt(validData)).split('.');
    goodParts[1] = Buffer.from(JSON.stringify({ data: { entity: { id: 'hacked' } } })).toString('base64url');
    for (const jwt of ['   ', await signWebhookJwt(validData, { exp: NOW_SEC - 120, iat: NOW_SEC - 600 }), await signWebhookJwt(validData, { iat: NOW_SEC + 120, exp: NOW_SEC + 600 }), await signWebhookJwt(validData, { iat: null }), await signWebhookJwt(validData, { exp: null }), await signWebhookJwt(validData, { aud: FALLBACK_APP_ID }), await signWebhookJwt(validData, { iss: 'evil.example' }), await signWebhookJwt(validData, { privateKey: wrongPrivateKey }), goodParts.join('.'), await signWebhookJwt({ data: '{not-valid-json' }), await signWebhookJwt({ data: { eventType: 'ORDER_PAID', entity: {} } })]) {
      expect(await verifyWixLoyaltyWebhookEvent(jwt, config, undefined, NOW)).toBeNull();
    }

    const paidBody = JSON.stringify({ eventType: 'order_paid', order: { _id: 'cli-order-101', paymentStatus: 'PAID', buyerInfo: { contactId: 'contact-cli-1', memberId: 'member-cli-1' }, priceSummary: { total: { amount: '690' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: { amount: '690' } }] } });
    const paidHdrs = await signCliOrderWebhook(paidBody, CLI_SECRET, NOW_SEC);
    expect(await verifyCli(paidBody, paidHdrs, CLI_SECRET, CLAIM_FIELD_ID)).toMatchObject({ eventType: 'order_paid', orderId: 'cli-order-101', contactId: 'contact-cli-1', memberId: 'member-cli-1', orderTotalIls: 690, hasAnyDiscount: false });
    for (const [orderId, extra, expectedTotal] of [['cli-totals-fallback', { totals: { total: { amount: '540' } } }, 540], ['cli-totalprice-fallback', { priceSummary: { totalPrice: { amount: '690' } } }, 690]] as const) {
      const body = JSON.stringify({ eventType: 'order_paid', order: { id: orderId, paymentStatus: 'PAID', buyerInfo: { contactId: 'c-tot' }, ...extra, lineItems: [] } });
      expect(await verifyCli(body, await signCliOrderWebhook(body, CLI_SECRET, NOW_SEC))).toMatchObject({ orderId, orderTotalIls: expectedTotal });
    }
    for (const [body, hdrs, secret] of [
      [paidBody.replace('690', '9999'), paidHdrs, CLI_SECRET], [paidBody, await signCliOrderWebhook(paidBody, CLI_SECRET, NOW_SEC - 301), CLI_SECRET],
      [paidBody, await signCliOrderWebhook(paidBody, CLI_SECRET, NOW_SEC + 301), CLI_SECRET], [paidBody, await signCliOrderWebhook(paidBody, 'another-secret-that-is-at-least-32-bytes!!', NOW_SEC), CLI_SECRET],
      [paidBody, { 'x-simdream-webhook-signature': paidHdrs['x-simdream-webhook-signature'] }, CLI_SECRET], [paidBody, paidHdrs, null], [paidBody, paidHdrs, 'short-under-32-bytes'],
      [paidBody, { 'x-simdream-webhook-timestamp': 'not-a-number', 'x-simdream-webhook-signature': paidHdrs['x-simdream-webhook-signature'] }, CLI_SECRET],
      [paidBody, { 'x-simdream-webhook-timestamp': '1700000000.5', 'x-simdream-webhook-signature': paidHdrs['x-simdream-webhook-signature'] }, CLI_SECRET],
      [paidBody, { 'x-simdream-webhook-timestamp': String(NOW_SEC), 'x-simdream-webhook-signature': '!!!bad+base64url===' }, CLI_SECRET],
      ['not-json-at-all', await signCliOrderWebhook('not-json-at-all', CLI_SECRET, NOW_SEC), CLI_SECRET], ['[1,2,3]', await signCliOrderWebhook('[1,2,3]', CLI_SECRET, NOW_SEC), CLI_SECRET],
    ] as const) expect(await verifyCli(body, hdrs, secret)).toBeNull();
  });
});

describe('lib/wix/loyalty-settlement', () => {
  it('creates accounts, applies rank/currency multipliers, Prime Time/GC/mixed caps, and earns 0 points on Gift Certificates (member & guest)', async () => {
    const cadet = await runSettle({ existingAccount: null }, { orderId: 'ord-cadet-1' });
    expect(cadet.res).toEqual({ action: 'earned', earnedIls: 690, newBalanceIls: 690, accountId: 'acc-created-1' });
    expect(cadet.wix.bodiesFor(/\/loyalty-accounts\/v1\/accounts$/, 'POST')).toEqual([{ contactId: 'contact-pilot-1' }]);
    expect(cadet.wix.bodiesFor('/earn-points')).toEqual([{ amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-cadet-1]', appId: MANAGED_WIX_TEST_ENV.WIX_CLIENT_ID, idempotencyKey: 'earn:ord-cadet-1' }]);

    for (const c of [
      { id: 'acc-fo', bal: 100, orderId: 'ord-fo', txs: [{ id: 'e1', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-old-1]', createdDate: '2026-04-01T10:00:00Z' }, { id: 'e2', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-old-2]', createdDate: '2026-06-01T10:00:00Z' }], plans: [], expected: { action: 'earned', earnedIls: 863, newBalanceIls: 963, accountId: 'acc-fo' } },
      { id: 'acc-cap', bal: 100, orderId: 'ord-cap', memberId: 'mem-cap-1', txs: [], plans: [{ status: 'ACTIVE', buyer: { contactId: 'contact-pilot-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }], expected: { action: 'earned', earnedIls: 1035, newBalanceIls: 1135, accountId: 'acc-cap' } },
      { id: 'acc-curr', bal: 200, orderId: 'ord-curr', memberId: 'mem-curr-1', txs: [{ id: 'e-recent', transactionType: 'EARN', amount: 690, description: 'Prior [order:ord-prev]', createdDate: '2026-10-20T10:00:00Z' }], plans: [{ status: 'ACTIVE', buyer: { contactId: 'contact-pilot-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }], expected: { action: 'earned', earnedIls: 1380, newBalanceIls: 1580, accountId: 'acc-curr' } },
      { id: 'acc-rep', bal: 690, orderId: 'ord-replay', txs: [{ id: 'e-self', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-replay]', createdDate: '2026-11-15T11:55:00Z' }], plans: [], expected: { action: 'earned', earnedIls: 690 } },
    ]) expect((await runSettle({ existingAccount: { id: c.id, balance: c.bal }, transactions: c.txs, planOrders: c.plans }, { orderId: c.orderId, ...(c.memberId ? { memberId: c.memberId } : {}) })).res).toMatchObject(c.expected);

    for (const [orderId, orderTotalIls, priceIls] of [['ord-prime-1', 790, 790], ['ord-gccap-1', 490, 690]] as const) {
      expect((await runSettle({ existingAccount: { id: 'acc-stl', balance: 0 } }, { orderId, orderTotalIls, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls }] })).res).toMatchObject({ action: 'earned', earnedIls: orderTotalIls });
    }

    const mixed = await runSettle({ existingAccount: { id: 'acc-mix-cap', balance: 100 } }, { orderId: 'ord-mixed-cap-1', orderTotalIls: 2000, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690 }, { serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 2750 }] });
    expect(mixed.res).toEqual({ action: 'earned', earnedIls: 2000, newBalanceIls: 2100, accountId: 'acc-mix-cap' });
    expect(mixed.wix.bodiesFor('/earn-points')).toEqual([{ amount: 2000, description: 'Crew Club earn (pkg-captain-60, flight-foundations-5x60) [order:ord-mixed-cap-1]', appId: MANAGED_WIX_TEST_ENV.WIX_CLIENT_ID, idempotencyKey: 'earn:ord-mixed-cap-1' }]);

    // Gift Certificate purchase earns 0 Crew Club points AND still mints the coupon for both member and guest buyers
    for (const [contactId, orderId, expectedAction] of [
      ['contact-pilot-1', 'ord-gc-member-0earn', 'ineligible-package'],
      [null, 'ord-gc-guest-0earn', 'ignored-no-contact'],
    ] as const) {
      const gcRes = await runSettle(
        { existingAccount: { id: 'acc-gc-0', balance: 100 }, extra: { inMemoryCms: true, couponsCreate: { id: `cpn-${orderId}` }, orderPayments: { orderTransactions: { payments: [] } } } },
        { orderId, contactId, orderTotalIls: 690, lineItems: [{ serviceId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-captain-60']!, quantity: 1, priceIls: 690 }] }
      );
      expect(gcRes.res).toEqual({ action: expectedAction, earnedIls: 0 });
      expect(gcRes.wix.callsFor('/earn-points')).toHaveLength(0);
      expect(gcRes.wix.callsFor('/stores/v2/coupons', 'POST')).toHaveLength(1);
    }
  });

  it('handles settled holds, ineligible/discounted blocks, Plan B earnings/refunds, and reverseOrderLoyalty', async () => {
    const noopFetch = stubNoopFetch();
    const expiredLoyaltyToken = await mkLoyaltyClaim({ holdId: 'hold-settled-1', discountIls: 180 });
    const birthdayToken = await mkBirthdayClaim();

    expect(await settlePaidOrderLoyalty(basePaidEvent({ contactId: null }))).toEqual({ action: 'ignored-no-contact', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 510, claimToken: expiredLoyaltyToken }] }), { claimSecret: CLAIM_SECRET, now: NOW })).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-settled-1', discountIls: 180 });
    for (const ev of [basePaidEvent({ lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 586, claimToken: birthdayToken }] }), basePaidEvent({ appliedCouponCodes: ['SAVE15'] }), basePaidEvent({ hasAnyDiscount: true })]) {
      expect(await settlePaidOrderLoyalty(ev, { claimSecret: CLAIM_SECRET, now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    }
    for (const lineItems of [[{ serviceId: PROMO_45_SERVICE_ID, packageId: 'pkg-promo-45', quantity: 1, priceIls: 490 }], [{ serviceId: WIX_GIFT_CARD_PRODUCT_ID, quantity: 1, priceIls: 500 }, { serviceId: 'wix-pricing-plan-5x60', quantity: 1, priceIls: 2750 }]]) {
      expect(await settlePaidOrderLoyalty(basePaidEvent({ lineItems }), { now: NOW })).toEqual({ action: 'ineligible-package', earnedIls: 0 });
    }
    expect(noopFetch).not.toHaveBeenCalled();

    const loyaltyToken = await mkLoyaltyClaim({ holdId: 'hold-rev-1' });
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', contactId: null }))).toEqual({ action: 'ignored-no-contact', restoredIls: 0, revokedIls: 0 });
    expect((await runReverse({ existingAccount: null }, {})).res).toEqual({ action: 'ignored-no-account', restoredIls: 0, revokedIls: 0 });

    const rRestore = await runReverse({ existingAccount: { id: 'acc-rev', balance: 50 } }, { orderId: 'ord-rev-1', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: loyaltyToken }] });
    expect(rRestore.res).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1550 });
    expect(rRestore.wix.bodiesFor('/adjust-points')).toEqual([{ amount: 1500, description: 'Crew Club order reversal restore [restore:ord-rev-1] [hold-release:hold-rev-1]', revision: 1 }]);

    const rRevoke = await runReverse({ existingAccount: { id: 'acc-rev2', balance: 40 }, transactions: [{ id: 'tx-earn-1', transactionType: 'EARN', amount: 120, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-rev-2]', createdDate: '2026-11-10T10:00:00Z' }] }, { eventType: 'order_refunded', orderId: 'ord-rev-2' });
    expect(rRevoke.res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 40, newBalanceIls: 0 });
    expect(rRevoke.wix.bodiesFor('/adjust-points')).toEqual([{ amount: -40, description: 'Crew Club order reversal revoke [revoke:ord-rev-2]', revision: 1 }]);

    const rDup = await runReverse({ existingAccount: { id: 'acc-dup', balance: 300 }, transactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Earn [order:ord-dup]', createdDate: '2026-11-10T10:00:00Z' }, { id: 't2', transactionType: 'ADJUST', amount: 150, description: 'Restore [restore:ord-dup]', createdDate: '2026-11-11T10:00:00Z' }, { id: 't3', transactionType: 'ADJUST', amount: -60, description: 'Revoke [revoke:ord-dup]', createdDate: '2026-11-11T10:00:00Z' }] }, { orderId: 'ord-dup', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: loyaltyToken }] });
    expect(rDup.res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 300 });
    expect(rDup.wix.callsFor('/adjust-points')).toHaveLength(0);

    const [holdA, holdB] = ['11111111-aaaa-4bbb-8ccc-111111111111', '22222222-aaaa-4bbb-8ccc-222222222222'];
    const [tokA, tokB] = await Promise.all([holdA, holdB].map((holdId) => mkLoyaltyClaim({ holdId, discountIls: 100, now: NOW })));
    const rMulti = await runReverse({ existingAccount: { id: 'acc-mrev', balance: 200, revision: 4 } }, { orderId: '33333333-aaaa-4bbb-8ccc-333333333333', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokA }, { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokB }] });
    expect(rMulti.res).toEqual({ action: 'reversed', restoredIls: 2000, revokedIls: 0, newBalanceIls: 2200 });
    expect(rMulti.wix.bodiesFor<{ revision: number }>('/adjust-points').map((b) => b.revision)).toEqual([4, 5]);

    // Plan B: full-price Flight Track plans earn flat 1×, discounted plans earn 0, and plan refunds revoke/clamp
    vi.stubEnv('WIX_PLAN_ID_FOUNDATIONS_5X60', 'wix-plan-foundations-uuid');
    vi.stubEnv('WIX_PLAN_ID_AIRLINE_10X90', 'wix-plan-airline-10x90-uuid');
    for (const [accId, bal, orderId, serviceId, priceIls, expectedDesc] of [
      ['acc-plan-1', 200, 'ord-plan-direct-1', 'flight-foundations-5x60', 2750, 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-direct-1]'],
      ['acc-plan-2', 0, 'ord-plan-mapped-1', 'wix-plan-foundations-uuid', 2750, 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-mapped-1]'],
      ['acc-plan-10x90', 100, 'ord-plan-10x90', 'wix-plan-airline-10x90-uuid', 5950, 'Crew Club plan earn (airline-readiness-10x90) [order:ord-plan-10x90]'],
    ] as const) {
      const { res, wix } = await runSettle({ existingAccount: { id: accId, balance: bal }, transactions: [{ id: 'e-prev', transactionType: 'EARN', amount: 60, description: 'Prior [order:ord-prev]', createdDate: '2026-11-01T10:00:00Z' }] }, { orderId, lineItems: [{ serviceId, quantity: 1, priceIls }] });
      expect(res).toEqual({ action: 'earned', earnedIls: priceIls, newBalanceIls: bal + priceIls, accountId: accId });
      expect(wix.bodiesFor('/earn-points')[0]).toMatchObject({ amount: priceIls, description: expectedDesc, idempotencyKey: `earn:${orderId}` });
    }
    const wDisc = createWixMockRouter({ orderPayments: { orderTransactions: { payments: [] } }, inMemoryCms: true, contactExtendedFields: [] });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-plan-coupon', appliedCouponCodes: ['CREW-PLAN-ABCD2345'], lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 1950 }] }), { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-plan-disc', hasAnyDiscount: true, lineItems: [{ serviceId: 'wix-plan-foundations-uuid', quantity: 1, priceIls: 2500 }] }), { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(wDisc.calls.some((c) => /\/loyalty-accounts\/|\/earn-points|\/adjust-points/.test(c.url))).toBe(false);

    for (const [accId, bal, orderId, revokedIls, newBal] of [['acc-plan-ref', 3000, 'ord-plan-refund', 2750, 250], ['acc-plan-ref-clamp', 1200, 'ord-plan-refund-clamp', 1200, 0]] as const) {
      const { res, wix } = await runReverse({ existingAccount: { id: accId, balance: bal }, transactions: [{ id: 'tx-pe', transactionType: 'EARN', amount: 2750, description: `Crew Club plan earn (flight-foundations-5x60) [order:${orderId}]`, createdDate: '2026-11-12T10:00:00Z' }] }, { eventType: 'order_refunded', orderId, lineItems: [{ serviceId: 'flight-foundations-5x60', quantity: 1, priceIls: 2750 }] });
      expect(res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls, newBalanceIls: newBal });
      expect(wix.bodiesFor('/adjust-points')).toEqual([{ amount: -revokedIls, description: `Crew Club order reversal revoke [revoke:${orderId}]`, revision: 1 }]);
    }
  });

  it('resolves bookingId, prevents double-restore, reconciles expired holds sequentially, and computes 24m rank history', async () => {
    const BOOKING_ID = '99999999-aaaa-4bbb-8ccc-dddddddddddd';
    const rBk = await runSettle({ existingAccount: { id: 'acc-bk', balance: 100 }, extendedBookings: (c) => ({ extendedBookings: 'booking.id' in (c.body as { query: { filter: Record<string, unknown> } }).query.filter ? [bk({ id: BOOKING_ID, serviceId: ULTIMATE_90_SERVICE_ID })] : [] }) }, { orderId: 'ord-booking-id-1', lineItems: [{ serviceId: BOOKING_ID, quantity: 1, priceIls: 890 }] });
    expect(rBk.res).toEqual({ action: 'earned', earnedIls: 890, newBalanceIls: 990, accountId: 'acc-bk' });
    expect(rBk.wix.bodiesFor<{ query: { filter: unknown } }>('/extended-bookings/query')[0]?.query.filter).toEqual({ 'booking.id': { $in: [BOOKING_ID] } });

    const tokNoDbl = await mkLoyaltyClaim({ holdId: 'hold-no-dbl-1' });
    const rDbl = await runReverse({ existingAccount: { id: 'acc-dbl', balance: 50, revision: 3 } }, { orderId: 'ord-long-id-1234567890-abcdef', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: tokNoDbl }] });
    const restoreDesc = String(rDbl.wix.bodiesFor<{ description: string }>('/adjust-points')[0]?.description);
    expect(restoreDesc.length).toBeLessThanOrEqual(100);
    expect(restoreDesc).toContain('[restore:ord-long-id-1234567890-abcdef]');
    expect(restoreDesc).toContain('[hold-release:hold-no-dbl-1]');

    const noopFetch = stubNoopFetch();
    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-dbl', 200, [holdTx('tx-h', 'pkg-captain-60', '2026-11-20', 'hold-no-dbl-1', -150, expiredAt), { id: 'tx-r', type: 'ADJUST', amountIls: 150, description: restoreDesc, createdAt: expiredAt }], { revision: '4' }), NOW)).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(noopFetch).not.toHaveBeenCalled();

    const rSeq = await mountHoldReconcile({ id: 'acc-seq', bal: 100, rev: '5', contactId: 'contact-seq', bookings: [], extraRouter: { loyaltyAccountById: { account: { id: 'acc-seq', revision: 99 } } }, txs: [holdTx('h1', 'pkg-captain-60', '2026-11-28', 'h-later', -50, expiredAt), holdTx('h2', 'pkg-captain-60', '2026-11-20', 'h-older', -60, expiredAt)] });
    expect(rSeq.wix.callsFor('/loyalty-accounts/v1/accounts/acc-seq', 'GET')).toHaveLength(0);
    expect(rSeq.wix.bodiesFor<{ query: { filter: unknown } }>('/extended-bookings/query')[0]?.query.filter).toEqual({ $and: [{ 'booking.contactDetails.contactId': { $eq: 'contact-seq' } }, { 'booking.status': { $in: ['CONFIRMED', 'PENDING'] } }, { 'booking.startDate': { $gte: '2026-11-19T00:00:00.000Z' } }] });
    expect(rSeq.wix.bodiesFor<{ revision: number }>('/adjust-points').map((b) => b.revision)).toEqual([5, 6]);

    const w16 = createWixMockRouter({ extendedBookings: [bk({ serviceId: PROMO_45_SERVICE_ID, startDate: '2026-10-01T10:00:00Z', endDate: '2026-10-01T10:45:00Z' }), bk({ startDate: '2026-10-05T10:00:00Z', endDate: '2026-10-05T11:00:00Z', planOrderId: 'plan-ord-1' }), bk({ startDate: '2026-10-08T10:00:00Z', endDate: '2026-10-08T11:00:00Z', paymentState: 'PAID_WITH_PLAN' }), bk({ startDate: '2026-10-10T10:00:00Z', endDate: '2026-10-10T11:00:00Z', paidAmount: '0' }), bk({ startDate: '2026-10-12T10:00:00Z', endDate: '2026-10-12T11:00:00Z', paidAmount: '690' })], pricingPlanOrders: [{ status: 'ACTIVE', buyer: { memberId: 'mem-track-1' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }] });
    expect(await fetchMember24mRankHistory('contact-16', NOW, { memberId: 'mem-track-1', strict: true })).toEqual({ qualifyingFlights24m: 4, qualifyingSpendIls24m: 690 + 2750, hasFivePackTrack: true, hasTenPackTrack: false });
    expect(w16.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('buyerIds=mem-track-1');

    expect(computeCrewClubRankState([{ type: 'EARN', amountIls: 2750, description: 'Crew Club plan earn (flight-foundations-5x60) [order:ord-plan-1]', createdAt: '2026-11-10T10:00:00Z' }, { type: 'EARN', amountIls: 3390, description: 'Flight Track purchase bonus', createdAt: '2026-11-12T10:00:00Z' }], { qualifyingFlights24m: 0, qualifyingSpendIls24m: 2750, hasFivePackTrack: true, hasTenPackTrack: false }, NOW)).toMatchObject({ qualifyingFlights24m: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null });
  });

  it('skips rescheduled/reconciled holds, rejects zero-delta/plan-paid orders, caps earn, and guards blanket restore & balance clamping', async () => {
    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();
    const expiredEarlier = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 300_000).toISOString();
    const confirmedToken = await mkLoyaltyClaim({ holdId: 'hold-retry-2', discountIls: 100, now: new Date('2026-11-15T10:00:00Z'), ttlSeconds: 600 });
    const rescheduledToken = await mkLoyaltyClaim({ holdId: 'hold-rescheduled', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, now: new Date('2026-11-15T10:00:00Z'), ttlSeconds: 600 });
    const rA5 = await mountHoldReconcile({ id: 'acc-a5', bal: 100, rev: '10', env: { WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET }, bookings: [bk({ startDate: '2026-11-20T10:00:00.000Z', claimToken: confirmedToken }), bk({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-28T10:00:00.000Z', claimToken: rescheduledToken })], txs: [holdTx('h2', 'pkg-captain-60', '2026-11-20', 'hold-retry-2', -1000, expiredAt), holdTx('h1', 'pkg-captain-60', '2026-11-20', 'hold-retry-1', -1000, expiredEarlier), holdTx('h3', 'pkg-ultimate-90', '2026-11-20', 'hold-rescheduled', -1500, expiredEarlier)] });
    expect(rA5.res).toEqual({ releasedCount: 1, releasedIls: 1000, updatedBalanceIls: 1100 });
    expect(rA5.wix.bodiesFor<{ description: string; revision: number }>('/adjust-points').map((b) => [b.description, b.revision])).toEqual([
      ['Crew Club hold settled [hold-settled:hold-retry-2]', 10],
      ['Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-retry-1]', 11],
      ['Crew Club hold settled [hold-settled:hold-rescheduled]', 12],
    ]);

    const rNoDbl = await runReverse({ existingAccount: { id: 'acc-nodbl', balance: 1000 }, transactions: [{ id: 'tx-h', transactionType: 'ADJUST', amount: -1000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-retry-2'), createdDate: expiredAt }, { id: 'tx-rel', transactionType: 'ADJUST', amount: 1000, description: 'Crew Club expired hold release (pkg-captain-60 2026-11-20) [hold-release:hold-retry-2]', createdDate: NOW.toISOString() }] }, { orderId: 'ord-cancel-after-reconcile', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: confirmedToken }] });
    expect(rNoDbl.res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 1000 });
    expect(rNoDbl.wix.callsFor('/adjust-points')).toHaveLength(0);

    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    const zeroParsed = await verifyWixLoyaltyWebhookEvent(await signWebhookJwt({ data: { eventType: 'ORDER_PAID', entity: { id: 'ord-zero-plan-1', buyerInfo: { contactId: 'contact-plan-u', memberId: 'member-plan-u' }, priceSummary: { total: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, price: 0 }] } } }), config, CLAIM_FIELD_ID, NOW);
    const compedParsed = await verifyWixLoyaltyWebhookEvent(await signWebhookJwt({ data: { eventType: 'ORDER_PAID', entity: { id: 'ord-comped', paymentStatus: 'PAID', buyerInfo: { contactId: 'c-comp' }, priceSummary: { total: { amount: '90' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 1, totalPriceAfterTax: { amount: '0' }, price: { amount: '690' } }, { catalogReference: { catalogItemId: '5c873a27-0e54-4736-bccd-9ed7755a23fc' }, quantity: 1, totalPriceAfterTax: { amount: '90' }, price: { amount: '90' } }] } } }), config, CLAIM_FIELD_ID, NOW);
    expect(zeroParsed).toMatchObject({ orderId: 'ord-zero-plan-1', contactId: 'contact-plan-u', memberId: 'member-plan-u', orderTotalIls: 0 });
    expect(compedParsed?.lineItems[0]?.priceIls).toBe(0);
    vi.stubEnv('WIX_CLIENT_ID', '');
    const noopFetch2 = stubNoopFetch();
    expect(await settlePaidOrderLoyalty(zeroParsed!, { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(compedParsed!, { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(noopFetch2).not.toHaveBeenCalled();

    stubManagedWixEnv();
    const PLAN_BK = '88888888-aaaa-4bbb-8ccc-dddddddddddd';
    createWixMockRouter({ extendedBookings: [bk({ id: PLAN_BK, paymentState: 'PAID_WITH_PLAN' })] });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-pwp-1', lineItems: [{ serviceId: PLAN_BK, quantity: 1, priceIls: 690 }] }), { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    createWixMockRouter({ extendedBookings: [bk({ id: PLAN_BK, planOrderId: 'plan-ord-active', paidAmount: '690' })] });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-pwp-planid', lineItems: [{ serviceId: PLAN_BK, quantity: 1, priceIls: 690 }] }), { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    // Multi-line remainingOrderCapIls caps combined flight+plan earn to orderTotalIls
    const rCap = await runSettle(
      { existingAccount: { id: 'acc-cap', balance: 0 } },
      {
        orderId: 'ord-multi-cap',
        orderTotalIls: 800,
        lineItems: [
          { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690 },
          { serviceId: ULTIMATE_90_SERVICE_ID, packageId: 'pkg-ultimate-90', quantity: 1, priceIls: 890 },
        ],
      }
    );
    expect(rCap.res).toEqual({ action: 'earned', earnedIls: 800, newBalanceIls: 800, accountId: 'acc-cap' });

    // hasBlanketRestore skips restoring individual holds when a blanket [restore:<orderId>] exists
    const blanketTok = await mkLoyaltyClaim({ holdId: 'hold-under-blanket', discountIls: 150, now: NOW });
    const rBlanket = await runReverse(
      {
        existingAccount: { id: 'acc-blanket', balance: 100, revision: 2 },
        transactions: [
          { id: 'tx-blanket', transactionType: 'ADJUST', amount: 1500, description: 'Crew Club order reversal restore [restore:ord-blanket-1]', createdDate: '2026-11-12T10:00:00Z' },
        ],
      },
      { orderId: 'ord-blanket-1', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: blanketTok }] }
    );
    expect(rBlanket.res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 100 });
    expect(rBlanket.wix.callsFor('/adjust-points')).toHaveLength(0);

    // earnedTx revocation is capped at currentBalance (and skipped when balance is 0)
    const rRevZeroBal = await runReverse(
      {
        existingAccount: { id: 'acc-zero-bal', balance: 0, revision: 2 },
        transactions: [
          { id: 'tx-e-zero', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-rev-zero]', createdDate: '2026-11-10T10:00:00Z' },
        ],
      },
      { eventType: 'order_refunded', orderId: 'ord-rev-zero' }
    );
    expect(rRevZeroBal.res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 0 });
    expect(rRevZeroBal.wix.callsFor('/adjust-points')).toHaveLength(0);

    const rRevPartialBal = await runReverse(
      {
        existingAccount: { id: 'acc-part-bal', balance: 250, revision: 3 },
        transactions: [
          { id: 'tx-e-part', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn (pkg-captain-60) [order:ord-rev-part]', createdDate: '2026-11-10T10:00:00Z' },
        ],
      },
      { eventType: 'order_refunded', orderId: 'ord-rev-part' }
    );
    expect(rRevPartialBal.res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 250, newBalanceIls: 0 });
    expect(rRevPartialBal.wix.bodiesFor('/adjust-points')).toEqual([
      { amount: -250, description: 'Crew Club order reversal revoke [revoke:ord-rev-part]', revision: 3 },
    ]);
  });

  it('handles booking-level claims, OCC 409/503 retries, duplicate hold lines, and unapplied/settled-hold markers', async () => {
    const expiredAt = new Date(NOW.getTime() - LOYALTY_HOLD_TTL_MS - 120_000).toISOString();
    const rMid = await runSettle({ existingAccount: { id: 'acc-mid', balance: 0 }, planOrders: [{ status: 'ACTIVE', buyer: { memberId: 'member-5pack-77' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }] }, { orderId: 'ord-mid-1', contactId: 'contact-mid', memberId: 'member-5pack-77', orderTotalIls: 690 });
    expect(rMid.res).toMatchObject({ action: 'earned', earnedIls: 1035 });
    expect(rMid.wix.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('buyerIds=member-5pack-77');

    const [BDAY_BK, LOY_BK, DISC_BK] = ['11111111-aaaa-4bbb-8ccc-111111111111', '22222222-aaaa-4bbb-8ccc-222222222222', '33333333-aaaa-4bbb-8ccc-333333333333'];
    const bookingMap: Record<string, Record<string, unknown>> = { [BDAY_BK]: bk({ id: BDAY_BK, claimToken: await mkBirthdayClaim() }), [LOY_BK]: bk({ id: LOY_BK, claimToken: await mkLoyaltyClaim({ holdId: 'hold-booking-only-1' }) }), [DISC_BK]: bk({ id: DISC_BK, paidAmount: '621' }) };
    createWixMockRouter({ extendedBookings: (c) => ({ extendedBookings: (((c.body as { query: { filter: { 'booking.id'?: { $in?: string[] } } } }).query.filter['booking.id']?.$in) ?? []).map((id) => bookingMap[id]).filter(Boolean) }) });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-bday-bk', lineItems: [{ serviceId: BDAY_BK, quantity: 1, priceIls: 690 }] }), { claimSecret: CLAIM_SECRET, now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-loy-bk', lineItems: [{ serviceId: LOY_BK, quantity: 1, priceIls: 690 }] }), { claimSecret: CLAIM_SECRET, now: NOW })).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-booking-only-1', discountIls: 150 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-disc-bk', lineItems: [{ serviceId: DISC_BK, quantity: 1, priceIls: 690 }] }), { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-disc-line', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 621 }] }), { now: NOW })).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });

    const rRevBk = await runReverse({ existingAccount: { id: 'acc-bk-rev', balance: 100, revision: 3 }, extendedBookings: [bookingMap[LOY_BK]!] }, { orderId: 'ord-rev-booking-claim', lineItems: [{ serviceId: LOY_BK, quantity: 1, priceIls: 540 }] });
    expect(rRevBk.res).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1600 });
    expect(computeCrewClubRankState([{ type: 'EARN', amountIls: 690, description: 'Crew Club flight earn [order:ord-1]', createdAt: '2026-11-01T10:00:00Z' }, { type: 'ADJUST', amountIls: -690, description: 'Revoke [revoke:ord-1]', createdAt: '2026-11-02T10:00:00Z' }], { qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false }, NOW)).toMatchObject({ qualifyingFlights24m: 0, withinCurrencyWindow: false, currencyWindowEndsAt: null, rank: { id: 'cadet' } });

    const r409 = await mountHoldReconcile({ id: 'acc-409', bal: 200, rev: '7', bookings: [], txs: [holdTx('h1', 'pkg-captain-60', '2026-11-20', 'hold-race-1', -100, expiredAt), holdTx('h2', 'pkg-captain-60', '2026-11-21', 'hold-race-2', -150, expiredAt)], extraRouter: { adjustPoints: jsonResponse({ error: 'revision conflict' }, 409) } });
    expect(r409.res).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 200 });
    expect(r409.wix.callsFor('/adjust-points')).toHaveLength(1);

    resetManagedWixAppAuthForTests();
    const w409Rev = createWixMockRouter({ loyaltyAccount: { loyaltyAccounts: [{ id: 'acc-rev-409', contactId: 'contact-pilot-1', points: { balance: 300 } }] }, loyaltyTransactions: [{ id: 'tx-e', transactionType: 'EARN', amount: 120, description: 'Earn [order:ord-race-rev]', createdDate: '2026-11-10T10:00:00Z' }], loyaltyAccountById: { account: { id: 'acc-rev-409', revision: 9 } }, adjustPoints: jsonResponse({ error: 'conflict' }, 409) });
    await expect(reverseOrderLoyalty(basePaidEvent({ eventType: 'order_refunded', orderId: 'ord-race-rev' }), { claimSecret: CLAIM_SECRET })).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 409 });
    expect(w409Rev.bodiesFor<{ revision?: unknown }>('/adjust-points')[0]?.revision).toBe(9);
    resetManagedWixAppAuthForTests();
    createWixMockRouter({ loyaltyAccountById: jsonResponse({ error: 'service unavailable' }, 503) });
    await expect(ensureWixLoyaltyAccountRevision('acc-rev-503')).rejects.toMatchObject({ name: 'WixLoyaltyUpstreamError', status: 503 });

    const sharedTok = await mkLoyaltyClaim({ holdId: 'hold-dup-line-1', discountIls: 100 });
    const rDupHold = await runReverse({ existingAccount: { id: 'acc-duphold', balance: 200, revision: 4 }, transactions: [{ id: 'tx-h', transactionType: 'ADJUST', amount: -1000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-20', 'hold-dup-line-1'), createdDate: '2026-11-10T10:00:00Z' }] }, { orderId: 'ord-dup-hold-lines', contactId: 'contact-duphold', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: sharedTok }, { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: sharedTok }] });
    expect(rDupHold.res).toEqual({ action: 'reversed', restoredIls: 1000, revokedIls: 0, newBalanceIls: 1200 });
    expect(rDupHold.wix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([1000]);

    // Ponytail Slice B, Must-Fix #1/#3 & PR #621/#639/#647
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 300_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const threeMinLaterIso = new Date(holdCreatedMs + 180_000).toISOString();
    const claimEnv = { WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET };
    const directFullToken = await mkLoyaltyClaim({ holdId: 'hold-unapplied-full', now: new Date(holdCreatedMs), ttlSeconds: 600 });
    const jumpseatToken = await mkLoyaltyClaim({ holdId: 'hold-jumpseat-ok', flightDate: '2026-11-21', discountIls: 90, upgradeId: 'extra_jumpseat', now: new Date(holdCreatedMs), ttlSeconds: 600 });
    const rB27 = await mountHoldReconcile({
      id: 'acc-b27', bal: 100, rev: '5', env: claimEnv,
      bookings: [bk({ startDate: '2026-11-20T10:00:00.000Z', createdDate: threeMinLaterIso, paidAmount: '690', claimToken: directFullToken }), bk({ startDate: '2026-11-21T10:00:00.000Z', createdDate: threeMinLaterIso, paidAmount: '690', claimToken: jumpseatToken }), bk({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-22T10:00:00.000Z', createdDate: threeMinLaterIso, wixPayAmount: '890' })],
      txs: [holdTx('t-u', 'pkg-captain-60', '2026-11-20', 'hold-unapplied-full', -1500, holdCreatedIso), holdTx('t-j', 'pkg-captain-60', '2026-11-21', 'hold-jumpseat-ok', -500, holdCreatedIso), holdTx('t-c', 'pkg-ultimate-90', '2026-11-22', 'hold-claimless-full', -1000, holdCreatedIso)],
    });
    expect(rB27.res).toMatchObject({ releasedCount: 2, releasedIls: 2500 });

    const FULL_BK = '55555555-aaaa-4bbb-8ccc-555555555555';
    const rFull = await runSettle({ existingAccount: { id: 'acc-sf', balance: 100, revision: 2 }, extendedBookings: (c) => ({ extendedBookings: 'booking.id' in (c.body as { query: { filter: Record<string, unknown> } }).query.filter ? [bk({ id: FULL_BK, paidAmount: '690', claimToken: directFullToken })] : [] }) }, { orderId: 'ord-full-unapplied', lineItems: [{ serviceId: FULL_BK, quantity: 1, priceIls: 690 }] }, { claimSecret: CLAIM_SECRET });
    expect(rFull.res).toMatchObject({ action: 'earned', earnedIls: 690 });
    expect(rFull.wix.callsFor('/adjust-points')).toHaveLength(0);

    const discToken = await mkLoyaltyClaim({ holdId: 'hold-marker-12', flightDate: '2026-11-25', now: new Date(holdCreatedMs), ttlSeconds: 600 });
    const rM12 = await runSettle({ existingAccount: { id: 'acc-m12', balance: 350, revision: 6 }, transactions: [{ id: 'tx-h12', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-marker-12'), createdDate: holdCreatedIso }] }, { orderId: 'ord-marker-12', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: discToken }] }, { claimSecret: CLAIM_SECRET });
    expect(rM12.res).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-marker-12', discountIls: 150 });
    expect(rM12.wix.bodiesFor('/adjust-points')).toEqual([{ balance: 350, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', revision: 6 }]);
  });

  it('handles resolved hold markers, partial restores, unapplied addon claims, unset plan fallbacks, and 4-page snapshots', async () => {
    const holdCreatedMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 300_000;
    const holdCreatedIso = new Date(holdCreatedMs).toISOString();
    const claimEnv = { WIX_BIRTHDAY_CLAIM_FIELD_ID: CLAIM_FIELD_ID, WIX_BIRTHDAY_CLAIM_SECRET: CLAIM_SECRET };
    const config = { appId: APP_ID, publicKey: primaryPublicPem };
    const discToken = await mkLoyaltyClaim({ holdId: 'hold-marker-12', flightDate: '2026-11-25', now: new Date(holdCreatedMs), ttlSeconds: 600 });

    const holdTxs: WixLoyaltyTransaction[] = [holdTx('1', 'pkg-captain-60', '2026-11-25', 'hold-marker-12', -1500, holdCreatedIso), { id: '2', type: 'ADJUST', amountIls: 0, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', createdAt: NOW.toISOString() }, { id: '3', type: 'ADJUST', amountIls: 1000, description: 'Crew Club expired hold release [hold-release:hold-rel-1]', createdAt: NOW.toISOString() }, { id: '4', type: 'ADJUST', amountIls: 500, description: 'Crew Club claim rollback [hold:hold-rb-1]', createdAt: NOW.toISOString() }];
    expect([...extractResolvedHoldIds(holdTxs)].sort()).toEqual(['hold-marker-12', 'hold-rb-1', 'hold-rel-1']);
    expect([...extractResolvedHoldIds(holdTxs, { includeSettled: false })].sort()).toEqual(['hold-rb-1', 'hold-rel-1']);
    const zeroFetch = stubFetchRoutes([]);
    expect(await reconcileExpiredLoyaltyHolds(holdAccount('acc-m12', 350, holdTxs.slice(0, 2), { revision: '7' }), NOW)).toEqual({ releasedCount: 0, releasedIls: 0, updatedBalanceIls: 350 });
    expect(zeroFetch.spy).not.toHaveBeenCalled();

    const settledPair = [{ id: '1', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-marker-12'), createdDate: holdCreatedIso }, { id: '2', transactionType: 'ADJUST', amount: 0, description: 'Crew Club hold settled [hold-settled:hold-marker-12]', createdDate: NOW.toISOString() }];
    expect((await runReverse({ existingAccount: { id: 'acc-mf1', balance: 350, revision: 7 }, transactions: settledPair }, { eventType: 'order_refunded', orderId: 'ord-mf1-cancel', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: discToken }] }, { now: NOW })).res).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1850 });
    expect((await runReverse({ existingAccount: { id: 'acc-mf1', balance: 1850, revision: 8 }, transactions: [...settledPair, { id: '3', transactionType: 'ADJUST', amount: 1500, description: 'Crew Club order reversal restore [restore:ord-mf1-cancel] [hold-release:hold-marker-12]', createdDate: NOW.toISOString() }] }, { eventType: 'order_refunded', orderId: 'ord-mf1-cancel-retry', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: discToken }] }, { now: NOW })).res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 1850 });

    const [tokH1, tokH2] = await Promise.all([mkLoyaltyClaim({ holdId: 'hold-part-1', flightDate: '2026-11-25', discountIls: 100, now: new Date(holdCreatedMs), ttlSeconds: 600 }), mkLoyaltyClaim({ holdId: 'hold-part-2', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-26', now: new Date(holdCreatedMs), ttlSeconds: 600 })]);
    expect((await runReverse({ existingAccount: { id: 'acc-part', balance: 1000, revision: 8 }, transactions: [{ id: 'tx-r1', transactionType: 'ADJUST', amount: 1000, description: 'Crew Club order reversal restore [restore:ord-partial-2h] [hold-release:hold-part-1]', createdDate: NOW.toISOString() }] }, { orderId: 'ord-partial-2h', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 590, claimToken: tokH1 }, { serviceId: ULTIMATE_90_SERVICE_ID, packageId: 'pkg-ultimate-90', quantity: 1, priceIls: 700, claimToken: tokH2 }] })).res).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 2500 });

    // Mixed held (H1, H2) + unheld (U): when H1/H2 already restored on run 1, retry must still restore U
    const [tokMixH1, tokMixH2, tokMixU] = await Promise.all([
      mkLoyaltyClaim({ holdId: 'hold-mix-1', flightDate: '2026-11-25', discountIls: 50, now: new Date(holdCreatedMs), ttlSeconds: 600 }),
      mkLoyaltyClaim({ holdId: 'hold-mix-2', flightDate: '2026-11-26', discountIls: 60, now: new Date(holdCreatedMs), ttlSeconds: 600 }),
      mkLoyaltyClaim({ flightDate: '2026-11-27', discountIls: 30, now: new Date(holdCreatedMs), ttlSeconds: 600 }),
    ]);
    const rMixRetry = await runReverse(
      {
        existingAccount: { id: 'acc-mix-retry', balance: 1100, revision: 5 },
        transactions: [
          { id: 'tx-mh1', transactionType: 'ADJUST', amount: 500, description: 'Crew Club order reversal restore [restore:ord-mix-3] [hold-release:hold-mix-1]', createdDate: NOW.toISOString() },
          { id: 'tx-mh2', transactionType: 'ADJUST', amount: 600, description: 'Crew Club order reversal restore [restore:ord-mix-3] [hold-release:hold-mix-2]', createdDate: NOW.toISOString() },
        ],
      },
      {
        orderId: 'ord-mix-3',
        lineItems: [
          { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 640, claimToken: tokMixH1 },
          { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 630, claimToken: tokMixH2 },
          { serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 660, claimToken: tokMixU },
        ],
      }
    );
    expect(rMixRetry.res).toEqual({ action: 'reversed', restoredIls: 300, revokedIls: 0, newBalanceIls: 1400 });
    expect(rMixRetry.wix.bodiesFor('/adjust-points')).toEqual([
      { amount: 300, description: 'Crew Club order reversal restore [restore:ord-mix-3]', revision: 5 },
    ]);

    const unappliedTok = await mkLoyaltyClaim({ holdId: 'hold-unapplied-mf3', flightDate: '2026-11-25', now: new Date('2026-11-10T10:00:00Z'), ttlSeconds: 600 });
    expect((await runReverse({ existingAccount: { id: 'acc-mf3', balance: 500, revision: 2 } }, { orderId: 'ord-mf3-line-full', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: unappliedTok }] }, { now: NOW })).res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 500 });
    const FULL_BK_MF3 = '77777777-aaaa-4bbb-8ccc-777777777777';
    expect((await runReverse({ existingAccount: { id: 'acc-mf3-bk', balance: 500, revision: 4 }, extendedBookings: [bk({ id: FULL_BK_MF3, paidAmount: '690', claimToken: unappliedTok })], extra: { inMemoryCms: true } }, { orderId: 'ord-mf3-bk-full', lineItems: [{ serviceId: FULL_BK_MF3, quantity: 1, priceIls: 690 }] }, { now: NOW })).res).toEqual({ action: 'reversed', restoredIls: 0, revokedIls: 0, newBalanceIls: 500 });
    expect((await runReverse({ existingAccount: { id: 'acc-mf3-addon', balance: 200, revision: 5 }, transactions: [{ id: 'h-add', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-25', 'hold-unapplied-mf3'), createdDate: '2026-11-10T10:00:00Z' }, { id: 's-add', transactionType: 'ADJUST', amount: 0, description: 'Crew Club hold settled [hold-settled:hold-unapplied-mf3]', createdDate: '2026-11-10T10:05:00Z' }] }, { orderId: 'ord-mf3-bundled-addon', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 750, claimToken: unappliedTok }] }, { now: NOW })).res).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1700 });

    for (const p of ['', 'NEXT_PUBLIC_']) for (const s of ['FOUNDATIONS_5X60', 'ADVANCED_5X90', 'ATPL_10X60', 'AIRLINE_10X90', 'PRO_3X90', 'PRO_5X60']) vi.stubEnv(`${p}WIX_PLAN_ID_${s}`, '');
    resetWixPlansCacheForTests();
    expect((await runSettle({ existingAccount: { id: 'acc-stg-plan', balance: 0 } }, { orderId: 'ord-staging-plan-unset-env', lineItems: [{ serviceId: '4aef54a4-c9bb-4355-9e39-087733a83fd2', quantity: 1, priceIls: 2750 }] })).res).toEqual({ action: 'earned', earnedIls: 2750, newBalanceIls: 2750, accountId: 'acc-stg-plan' });
    resetWixPlansCacheForTests();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'visitor-client-for-plans');
    expect((await runSettle({ existingAccount: { id: 'acc-live-plan', balance: 100 }, extra: { plansQuery: { plans: [{ _id: 'custom-prod-plan-10x90', name: 'Captains Course 10 × 90 min', status: 'ACTIVE', buyable: true, pricingVariants: [{ pricingStrategies: [{ flatRate: { amount: '5950' } }] }] }] } } }, { orderId: 'ord-live-plan-unset-env', lineItems: [{ serviceId: 'custom-prod-plan-10x90', quantity: 1, priceIls: 5950 }] })).res).toEqual({ action: 'earned', earnedIls: 5950, newBalanceIls: 6050, accountId: 'acc-live-plan' });
    resetWixPlansCacheForTests();

    const EXTRA_SEAT_WIX_ID = WIX_NATIVE_ADDON_ENTRIES['addon-extra-seat'].id;
    const COLD_DARK_WIX_ID = WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark'].id;
    stubManagedWixEnv(claimEnv);
    const wV2 = createWixMockRouter({ extendedBookings: [bk({ selectedPaymentOption: 'MEMBERSHIP', startDate: '2026-10-01T10:00:00Z', endDate: '2026-10-01T11:00:00Z', bookingPrice: '0' }), bk({ selectedPaymentOption: 'ONLINE', startDate: '2026-10-05T10:00:00Z', endDate: '2026-10-05T11:00:00Z', bookingPrice: '690' })], pricingPlanOrders: [] });
    expect(await fetchMember24mRankHistory('c-v2-hist', NOW, { strict: true })).toEqual({ qualifyingFlights24m: 2, qualifyingSpendIls24m: 690, hasFivePackTrack: false, hasTenPackTrack: false });
    expect(wV2.bodiesFor<{ withEcomOrder?: boolean }>('/extended-bookings/query')[0]?.withEcomOrder).toBe(true);

    const qty2Jwt = await signWebhookJwt({ data: { eventType: 'ORDER_PAID', entity: { id: 'ord-qty2', paymentStatus: 'PAID', buyerInfo: { contactId: 'c-q2' }, priceSummary: { total: { amount: '1380' } }, lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID }, quantity: 2, price: { amount: '690' } }] } } });
    expect((await verifyWixLoyaltyWebhookEvent(qty2Jwt, config, CLAIM_FIELD_ID, NOW))?.lineItems[0]).toMatchObject({ quantity: 2, priceIls: 1380 });

    const [guestBkId, couponBkId, holdBkId] = ['88888888-aaaa-4bbb-8ccc-888888888888', '99999999-aaaa-4bbb-8ccc-999999999999', 'aaaaaaaa-bbbb-4ccc-8ddd-aaaaaaaaaaaa'];
    const guestBdayTok = await mkBirthdayClaim({ ttlSeconds: 600 });
    const bookingHoldTok = await mkLoyaltyClaim({ holdId: 'hold-booking-hasdiscount', flightDate: '2026-11-25', now: NOW, ttlSeconds: 600 });
    resetManagedWixAppAuthForTests();
    const wF7 = mountSettlement({
      existingAccount: { id: 'acc-f7', balance: 300, revision: 4 },
      extendedBookings: (c) => {
        const ids = ((c.body as { query: { filter: { 'booking.id'?: { $in?: string[] } } } }).query.filter['booking.id']?.$in) ?? [];
        if (ids.includes(guestBkId)) return { extendedBookings: [bk({ id: guestBkId, selectedPaymentOption: 'ONLINE', bookingPrice: '587', claimToken: guestBdayTok })] };
        if (ids.includes(couponBkId)) return { extendedBookings: [bk({ id: couponBkId, bookingPrice: '640' })] };
        if (ids.includes(holdBkId)) return { extendedBookings: [bk({ id: holdBkId, bookingPrice: '540', claimToken: bookingHoldTok })] };
        return { extendedBookings: [] };
      },
      extra: { inMemoryCms: true, orderPayments: { orderTransactions: { payments: [] } }, contactExtendedFields: [] },
    });
    const claimOpts = { claimSecret: CLAIM_SECRET, claimFieldId: CLAIM_FIELD_ID, now: NOW };
    expect(await settlePaidOrderLoyalty(makeOrderEvent({ orderId: 'ord-guest-bday', orderNumber: '10701', contactId: null, customerEmail: 'guest@example.com', orderTotalIls: 587, lineItems: [{ serviceId: guestBkId, quantity: 1, priceIls: 587 }] }), claimOpts)).toEqual({ action: 'ignored-no-contact', earnedIls: 0 });
    expect(wF7.cmsStore).toContainEqual(expect.objectContaining({ id: 'order-ord-guest-bday-birthday', data: expect.objectContaining({ instrumentKind: 'BIRTHDAY', status: 'REDEEMED', bookingId: guestBkId }) }));
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-wing-booking', appliedCouponCodes: ['WINGMAN-BK123456'], appliedCoupons: [{ code: 'WINGMAN-BK123456', amountIls: 50 }], hasAnyDiscount: true, orderTotalIls: 640, lineItems: [{ serviceId: couponBkId, quantity: 1, priceIls: 640 }] }), claimOpts)).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-hold-flagged-discount', hasAnyDiscount: true, orderTotalIls: 540, lineItems: [{ serviceId: holdBkId, quantity: 1, priceIls: 540 }] }), claimOpts)).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-booking-hasdiscount', discountIls: 150 });
    expect(wF7.bodiesFor('/adjust-points')).toEqual([{ balance: 300, description: 'Crew Club hold settled [hold-settled:hold-booking-hasdiscount]', revision: 4 }]);

    const rGuestMid = await runSettle({ existingAccount: { id: 'acc-guest-mid', balance: 0, revision: 2, memberId: 'member-from-acct-99' }, planOrders: [{ status: 'ACTIVE', buyer: { memberId: 'member-from-acct-99' }, planName: 'Flight Foundations 5x60', planPrice: 2750 }], extra: { orderPayments: { orderTransactions: { payments: [] } } } }, { orderId: 'ord-guest-memberid', contactId: 'contact-guest-mid', orderTotalIls: 690 });
    expect(rGuestMid.res).toMatchObject({ action: 'earned', earnedIls: 1035 });
    expect(rGuestMid.wix.callsFor('/pricing-plans/v2/orders?')[0]?.url).toContain('buyerIds=member-from-acct-99');

    const hMs = NOW.getTime() - LOYALTY_HOLD_TTL_MS - 600_000;
    const hIso = new Date(hMs).toISOString();
    const [tDirectAddon, tJsUnapp, tJsApp, tPlus30Unapp, tModUnapp, tUnknownAddon] = await Promise.all([
      mkLoyaltyClaim({ holdId: 'hold-direct-addon', flightDate: '2026-11-20', discountIls: 150, now: new Date(hMs), ttlSeconds: 600 }),
      mkLoyaltyClaim({ holdId: 'hold-jumpseat-unapplied', flightDate: '2026-11-21', discountIls: 90, upgradeId: 'extra_jumpseat', now: new Date(hMs), ttlSeconds: 600 }),
      mkLoyaltyClaim({ holdId: 'hold-jumpseat-applied', flightDate: '2026-11-22', discountIls: 90, upgradeId: 'extra_jumpseat', now: new Date(hMs), ttlSeconds: 600 }),
      mkLoyaltyClaim({ holdId: 'hold-plus30-unapplied', flightDate: '2026-11-23', discountIls: 200, packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, upgradeId: 'offpeak_plus_30m', now: new Date(hMs), ttlSeconds: 600 }),
      mkLoyaltyClaim({ holdId: 'hold-module-unapplied', flightDate: '2026-11-24', discountIls: 200, upgradeId: 'offpeak_module', now: new Date(hMs), ttlSeconds: 600 }),
      mkLoyaltyClaim({ holdId: 'hold-unknown-addon', flightDate: '2026-11-25', discountIls: 150, now: new Date(hMs), ttlSeconds: 600 }),
    ]);
    const rF2Rec = await mountHoldReconcile({
      id: 'acc-f2', bal: 100, rev: '10', env: claimEnv,
      bookings: [bk({ startDate: '2026-11-20T10:00:00.000Z', bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], claimToken: tDirectAddon, bookingPrice: '780' }), bk({ startDate: '2026-11-21T10:00:00.000Z', bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], claimToken: tJsUnapp, bookingPrice: '780' }), bk({ startDate: '2026-11-22T10:00:00.000Z', bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], claimToken: tJsApp, bookingPrice: '690' }), bk({ serviceId: ULTIMATE_90_SERVICE_ID, startDate: '2026-11-23T10:00:00.000Z', bookedAddOns: [], claimToken: tPlus30Unapp, bookingPrice: '890' }), bk({ startDate: '2026-11-24T10:00:00.000Z', bookedAddOns: [{ id: COLD_DARK_WIX_ID }], claimToken: tModUnapp, bookingPrice: '890' }), bk({ startDate: '2026-11-25T10:00:00.000Z', bookedAddOns: [{ id: 'unknown-addon-guid' }], claimToken: tUnknownAddon, bookingPrice: '780' })],
      txs: [holdTx('t1', 'pkg-captain-60', '2026-11-20', 'hold-direct-addon', -1500, hIso), holdTx('t2', 'pkg-captain-60', '2026-11-21', 'hold-jumpseat-unapplied', -450, hIso), holdTx('t3', 'pkg-captain-60', '2026-11-22', 'hold-jumpseat-applied', -450, hIso), holdTx('t4', 'pkg-ultimate-90', '2026-11-23', 'hold-plus30-unapplied', -900, hIso), holdTx('t5', 'pkg-captain-60', '2026-11-24', 'hold-module-unapplied', -1100, hIso), holdTx('t6', 'pkg-captain-60', '2026-11-25', 'hold-unknown-addon', -1500, hIso)],
    });
    expect(rF2Rec.res).toMatchObject({ releasedCount: 4, releasedIls: 1500 + 450 + 900 + 1100 });

    resetManagedWixAppAuthForTests();
    const [BK_UNAPP_JS, BK_UNAPP_P30] = ['bbbbbbbb-1111-4222-8333-bbbbbbbbbbbb', 'cccccccc-1111-4222-8333-cccccccccccc'];
    mountSettlement({
      existingAccount: { id: 'acc-f2s', balance: 100, revision: 3, memberId: 'mem-f2s' },
      extendedBookings: (c) => {
        const ids = ((c.body as { query: { filter: { 'booking.id'?: { $in?: string[] } } } }).query.filter['booking.id']?.$in) ?? [];
        if (ids.includes(BK_UNAPP_JS)) return { extendedBookings: [bk({ id: BK_UNAPP_JS, bookedAddOns: [{ id: EXTRA_SEAT_WIX_ID, quantity: 1 }], claimToken: tJsUnapp, bookingPrice: '780' })] };
        if (ids.includes(BK_UNAPP_P30)) return { extendedBookings: [bk({ id: BK_UNAPP_P30, serviceId: ULTIMATE_90_SERVICE_ID, bookedAddOns: [], claimToken: tPlus30Unapp, bookingPrice: '890' })] };
        return { extendedBookings: [] };
      },
      extra: { orderPayments: { orderTransactions: { payments: [] } } },
    });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-f2-js-full', orderTotalIls: 780, lineItems: [{ serviceId: BK_UNAPP_JS, quantity: 1, priceIls: 780 }] }), claimOpts)).toMatchObject({ action: 'earned', earnedIls: 780 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-f2-plus30-full', orderTotalIls: 890, lineItems: [{ serviceId: BK_UNAPP_P30, quantity: 1, priceIls: 890 }] }), claimOpts)).toMatchObject({ action: 'earned', earnedIls: 890 });

    resetManagedWixAppAuthForTests();
    const wF10 = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-f10', contactId: 'contact-f10', revision: 4, balance: 900, earned: 900 }),
      loyaltyTransactions: (c) => !(c.body as { query: { cursorPaging: { cursor?: string } } }).query.cursorPaging.cursor
        ? { loyaltyTransactions: Array.from({ length: 100 }, (_, i) => ({ id: `tx-adj-${i}`, transactionType: 'ADJUST', amount: 10, description: 'Misc bonus', createdDate: '2026-11-10T10:00:00.000Z' })), pagingMetadata: { hasNext: true, cursors: { next: 'cur-page-2' } } }
        : { loyaltyTransactions: [{ id: 'tx-p2-1', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-p2-1]', createdDate: '2026-10-20T10:00:00.000Z' }, { id: 'tx-p2-2', transactionType: 'EARN', amount: 690, description: 'Crew Club flight earn [order:ord-p2-2]', createdDate: '2026-09-20T10:00:00.000Z' }], pagingMetadata: { hasNext: false } },
      extendedBookings: [], pricingPlanOrders: [],
    });
    const snapF10 = await resolveMemberCrewClubSnapshot({ id: 'mem-f10', contactId: 'contact-f10' }, NOW);
    expect(wF10.callsFor('/loyalty-transactions/v1/loyalty-transactions/query')).toHaveLength(2);
    expect(snapF10).toMatchObject({ qualifyingFlights24m: 2, withinCurrencyWindow: true, rank: { id: 'first_officer' } });
    expect(snapF10.recentTransactions).toHaveLength(102);

    resetManagedWixAppAuthForTests();
    const BK_COLD_DARK = 'dddddddd-1111-4222-8333-dddddddddddd';
    const direct200Tok = await mkLoyaltyClaim({ holdId: 'hold-direct-cold-dark', flightDate: '2026-11-26', discountIls: 200, now: NOW, ttlSeconds: 600 });
    const wA1 = mountSettlement({ existingAccount: { id: 'acc-a1', balance: 100, revision: 4 }, transactions: [{ id: 'tx-h-cd', transactionType: 'ADJUST', amount: -2000, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-26', 'hold-direct-cold-dark'), createdDate: '2026-11-15T11:00:00.000Z' }], extendedBookings: [bk({ id: BK_COLD_DARK, bookedAddOns: [{ id: COLD_DARK_WIX_ID, quantity: 1 }], bookingPrice: '690' })], extra: { orderPayments: { orderTransactions: { payments: [] } } } });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-a1-booking', orderTotalIls: 690, lineItems: [{ serviceId: BK_COLD_DARK, quantity: 1, priceIls: 690, claimToken: direct200Tok }] }), claimOpts)).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-direct-cold-dark', discountIls: 200 });
    expect(await settlePaidOrderLoyalty(basePaidEvent({ orderId: 'ord-a1-no-addons', orderTotalIls: 690, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: direct200Tok }] }), claimOpts)).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-direct-cold-dark', discountIls: 200 });
    expect(wA1.callsFor('/earn-points')).toHaveLength(0);
    expect(await reverseOrderLoyalty(basePaidEvent({ eventType: 'order_canceled', orderId: 'ord-a1-cancel', orderTotalIls: 690, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690, claimToken: direct200Tok }] }), claimOpts)).toEqual({ action: 'reversed', restoredIls: 2000, revokedIls: 0, newBalanceIls: 2100 });

    const BK_MIXED = 'eeeeeeee-1111-4222-8333-eeeeeeeeeeee';
    const inlineBdayTok = await mkBirthdayClaim({ packageId: 'pkg-discovery-30', serviceId: DISCOVERY_30_SERVICE_ID, flightDate: '2026-11-27', day: 27, discountPercent: 15, ttlSeconds: 600 });
    const bookingLoyTok = await mkLoyaltyClaim({ holdId: 'hold-mixed-bk2', flightDate: '2026-11-28', now: NOW, ttlSeconds: 600 });
    const rA9 = await runReverse({ existingAccount: { id: 'acc-a9', balance: 250, revision: 8 }, transactions: [{ id: 'tx-h-mixed', transactionType: 'ADJUST', amount: -1500, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', 'hold-mixed-bk2'), createdDate: '2026-11-15T11:00:00.000Z' }], extendedBookings: [bk({ id: BK_MIXED, status: 'CANCELED', claimToken: bookingLoyTok, bookingPrice: '540' })] }, { orderId: 'ord-a9-mixed', orderTotalIls: 922, lineItems: [{ serviceId: DISCOVERY_30_SERVICE_ID, packageId: 'pkg-discovery-30', quantity: 1, priceIls: 382, claimToken: inlineBdayTok }, { serviceId: BK_MIXED, quantity: 1, priceIls: 540 }] }, claimOpts);
    expect(rA9.res).toEqual({ action: 'reversed', restoredIls: 1500, revokedIls: 0, newBalanceIls: 1750 });

    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', '');
    const [FALLBACK_BK, PLAIN_FB_BK] = ['ffffffff-1111-4222-8333-ffffffffffff', 'ffffffff-2222-4333-8444-ffffffffffff'];
    const fallbackTok = await mkLoyaltyClaim({ holdId: 'hold-fallback-scan-1', flightDate: '2026-11-28', discountIls: 150, now: NOW, ttlSeconds: 600 });
    expect((await runSettle({ existingAccount: { id: 'acc-fb', balance: 200, revision: 2 }, extendedBookings: [{ booking: { id: FALLBACK_BK, status: 'CONFIRMED', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } }, additionalFields: [{ id: 'field-blank', value: '   ' }, { id: 'field-notes', value: 'Window seat' }, { id: 'unknown-hidden-claim-field', value: fallbackTok }] }, order: { bookingPrice: { amount: '540' } } }] }, { orderId: 'ord-fb-scan', lineItems: [{ serviceId: FALLBACK_BK, quantity: 1, priceIls: 540 }] }, { claimSecret: CLAIM_SECRET })).res).toEqual({ action: 'settled-hold', earnedIls: 0, holdId: 'hold-fallback-scan-1', discountIls: 150 });
    expect((await runSettle({ existingAccount: { id: 'acc-fb-plain', balance: 0, revision: 1 }, extendedBookings: [{ booking: { id: PLAIN_FB_BK, status: 'CONFIRMED', bookedEntity: { slot: { serviceId: CAPTAIN_60_SERVICE_ID } }, additionalFields: [{ id: 'field-notes', value: 'No token here' }] }, order: { bookingPrice: { amount: '690' } } }] }, { orderId: 'ord-fb-plain', lineItems: [{ serviceId: PLAIN_FB_BK, quantity: 1, priceIls: 690 }] }, { claimSecret: CLAIM_SECRET })).res).toMatchObject({ action: 'earned', earnedIls: 690 });
  });
});

describe('wix-referral-program, WhatsApp phone normalization & Wingman friend contacts', () => {
  it('handles native referral codes, 401 retry, friend registration, phone normalization, and contact labeling', async () => {
    for (const [val, ok] of [['zu9EAVVQPYDi', true], ['  AbC123xYz789  ', true], ['short123456', false], ['toolong123456', false], ['CREW-REF-123', false], ['', false]] as const) expect(isWixNativeReferralCode(val)).toBe(ok);

    expect(await getOrCreateWixReferringCustomer('   ')).toBeNull();
    vi.stubEnv('WIX_CLIENT_ID', '');
    expect(await getOrCreateWixReferringCustomer('c-1')).toBeNull();
    stubManagedWixEnv();
    let calls = 0;
    createWixMockRouter({ referrals: () => (++calls === 1 ? jsonResponse({ error: 'expired' }, 401) : { referringCustomer: { id: 'rc-1', contactId: 'c-1', referralCode: 'zu9EAVVQPYDi' } }) });
    expect(await getOrCreateWixReferringCustomer('c-1')).toEqual({ id: 'rc-1', contactId: 'c-1', referralCode: 'zu9EAVVQPYDi' });
    stubFetchSequence([new Error('network')]);
    expect(await getOrCreateWixReferringCustomer('c-1')).toBeNull();

    const noop = stubNoopFetch();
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

    for (const [raw, norm] of [['050-123-4567', '972501234567'], ['+972 52 123 4567', '972521234567'], ['+972 052 123 4567', '972521234567'], ['00972541234567', '972541234567'], ['+1 (415) 555-0100', '14155550100'], ['', ''], ['   ', ''], ['abc-def', ''], ['12345', ''], ['1234567890123456', '']] as const) expect(normalizeWhatsAppPhone(raw)).toBe(norm);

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

  it('throws on timeout in fetchPricingPlanTracks24m when strict is true', async () => {
    vi.useFakeTimers({ now: NOW });
    try {
      const { fetchMember24mRankHistory } = await import('@/lib/wix/loyalty-rank-history');
      stubManagedWixEnv();
      createWixMockRouter({
        extendedBookings: [],
        routes: [{
          match: '/pricing-plans/v2/orders',
          handle: () => {
            vi.advanceTimersByTime(7_000);
            return {
              orders: Array.from({ length: 100 }, (_, i) => ({
                id: `po-${i}`, status: 'ACTIVE', lastPaymentStatus: 'PAID', createdDate: '2026-10-01T10:00:00.000Z',
                buyer: { contactId: 'contact-timeout', memberId: 'member-timeout' },
              })),
              pagingMetadata: { count: 100, total: 200 },
            };
          },
        }],
      });
      await expect(
        fetchMember24mRankHistory('contact-timeout', NOW, { strict: true, memberId: 'member-timeout' })
      ).rejects.toThrow(/deadline/i);
    } finally {
      vi.useRealTimers();
    }
  });

  it('covers hold-reconcile non-409 rethrow, recordSettledLoyaltyHold, zero-earn, and reverse tag overflow fallback', async () => {
    const expiredTx = holdTx('tx-old', 'pkg-captain-60', '2026-11-28', 'hold-err-500', -150, '2026-11-14T10:00:00.000Z');
    await expect(
      mountHoldReconcile({
        id: 'acc-err-500', bal: 100, rev: '2', bookings: [], txs: [expiredTx],
        extraRouter: { adjustPoints: () => jsonResponse({ error: 'boom' }, 500) },
      })
    ).rejects.toBeInstanceOf(WixLoyaltyUpstreamError);

    // recordSettledLoyaltyHold posts zero-delta marker once, skips already-resolved, and swallows errors
    resetManagedWixAppAuthForTests();
    stubManagedWixEnv();
    const wRec = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rec', contactId: 'c-rec', revision: 4, balance: 300 }),
      loyaltyTransactions: [],
      adjustPoints: { account: { id: 'acc-rec', revision: 5, points: { balance: 300 } } },
    });
    await recordSettledLoyaltyHold('c-rec', 'hold-settle-1');
    expect(String((wRec.bodiesFor(/\/adjust/)[0] as { description?: string })?.description)).toContain('[hold-settled:hold-settle-1]');
    wRec.calls.length = 0;
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-rec2', contactId: 'c-rec2', revision: 4, balance: 300 }),
      loyaltyTransactions: [{ id: 't1', type: 'ADJUST', amount: 0, description: 'settled [hold-settled:hold-done]', createdDate: '2026-11-15T10:00:00.000Z' }],
      adjustPoints: { account: { id: 'acc-rec2', revision: 5, points: { balance: 300 } } },
    });
    await expect(recordSettledLoyaltyHold('c-rec2', 'hold-done')).resolves.toBeUndefined();
    createWixMockRouter({ loyaltyAccount: () => { throw new Error('503'); } });
    await expect(recordSettledLoyaltyHold('c-rec3', 'hold-swallow')).resolves.toBeUndefined();

    // zero-earn when capped paid amount rounds down to 0 credits
    const zero = await runSettle(
      { existingAccount: { id: 'acc-zero', balance: 100, revision: 1 } },
      { orderId: 'ord-zero', orderTotalIls: 0.1 },
    );
    expect(zero.res).toEqual({ action: 'zero-earn', earnedIls: 0 });

    // reverseOrderLoyalty drops [restore:...] when combined tag length > 100, preserving [hold-release:...]
    const longOrder = `ord-${'a'.repeat(55)}`;
    const longHold = `hold-${'b'.repeat(55)}`;
    const longClaim = await mkLoyaltyClaim({ holdId: longHold, discountIls: 150, flightDate: '2026-11-28', now: NOW, ttlSeconds: 600 });
    const revLong = await runReverse(
      { existingAccount: { id: 'acc-long', balance: 100, revision: 1 }, transactions: [{ id: 'th', type: 'ADJUST', amount: -150, description: formatLoyaltyHoldDescription('pkg-captain-60', '2026-11-28', longHold), createdDate: '2026-11-15T10:00:00.000Z' }] },
      { orderId: longOrder, lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 540, claimToken: longClaim }] },
    );
    expect(revLong.res.action).toBe('reversed');
    expect(String((revLong.wix.bodiesFor(/\/adjust/)[0] as { description?: string })?.description)).toContain(`[hold-release:${longHold}]`);
    expect(String((revLong.wix.bodiesFor(/\/adjust/)[0] as { description?: string })?.description)).not.toContain(`[restore:${longOrder}]`);
  });

  it('writes zero-delta [revoke:<orderId>] tombstone on out-of-order reversal and blocks delayed order-paid free points', async () => {
    const rev = await runReverse(
      { existingAccount: { id: 'acc-tomb', balance: 200, revision: 3 } },
      { orderId: 'ord-ooo-pts', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690 }] },
    );
    expect(rev.wix.bodiesFor('/adjust-points')).toEqual([
      { balance: 200, description: 'Crew Club order reversed tombstone [revoke:ord-ooo-pts]', revision: 3 },
    ]);

    const late = await runSettle(
      {
        existingAccount: { id: 'acc-tomb', balance: 200, revision: 4 },
        transactions: [{ id: 'tx-tomb', type: 'ADJUST', amount: 0, description: 'Crew Club order reversed tombstone [revoke:ord-ooo-pts]', createdDate: NOW.toISOString() }],
      },
      { orderId: 'ord-ooo-pts', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, packageId: 'pkg-captain-60', quantity: 1, priceIls: 690 }] },
    );
    expect(late.res).toEqual({ action: 'ineligible-discounted', earnedIls: 0 });
    expect(late.wix.callsFor('/earn-points')).toHaveLength(0);
  });
});
