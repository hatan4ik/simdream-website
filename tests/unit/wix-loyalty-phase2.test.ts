import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemberLedgerList, stripInternalLedgerTags } from '@/components/crew-club/MemberLedgerList';
import { resolveReferralClaim409Message } from '@/components/crew-club/WingmanFriendClaimCard';
import { clearWixLoyaltyClaimCache, requestWixLoyaltyPricingClaim } from '@/lib/booking/client/wix-loyalty-claim';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import type { Language } from '@/lib/i18n/translations';
import {
  WELCOME_JUMPSEAT_MIN_ORDER_ILS,
  WINGMAN_ANNUAL_CAP,
  WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  WINGMAN_REFERRER_GIFTCARD_ILS,
} from '@/lib/loyalty/loyalty-rules';
import { CREW_CLUB_PHASE2_COPY } from '@/lib/loyalty/phase2-copy';
import { CREW_CLUB_PHASE2_COPY_HE } from '@/lib/loyalty/phase2-copy/he';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import {
  issuePromotionClaim,
  verifyPromotionClaim,
  verifyPromotionClaimForSettlement,
} from '@/lib/wix/birthday-pricing-claim';
import {
  calculateWixBookingPrice,
  issueWixLoyaltyPricingClaimToken,
  type WixBirthdayPricingProviderConfig,
} from '@/lib/wix/birthday-pricing-server';
import { wixDepartureFromStartDate } from '@/lib/wix/booking-grid-policy';
import { WIX_ADDON_PRODUCT_IDS, wixServiceIdFor } from '@/lib/wix/catalog';
import {
  issueWingmanReferrerGiftCard,
  queryWixGiftCardsSince,
  sendWixGiftCardEmail,
  WixGiftCardIssueError,
} from '@/lib/wix/gift-card-issuer';
import { getWixLoyaltyReferralSecret, WIX_LOYALTY_REFERRAL_SECRET_ENV } from '@/lib/wix/loyalty-config';
import { runWixLoyaltyHealthCheck } from '@/lib/wix/loyalty-health';
import {
  claimWingmanFriendCoupon,
  getMemberWingmanReferralStatus,
  resetWingmanReferralReadCacheForTests,
  settleEligibleWingmanReferrals,
  WingmanReferralError,
} from '@/lib/wix/loyalty-referral';
import { sendWingmanGiftCardEmail } from '@/lib/wix/loyalty-referral-email';
import {
  issueWingmanReferralCode,
  verifyWingmanReferralCode,
  WINGMAN_REFERRAL_CODE_PREFIX,
} from '@/lib/wix/loyalty-referral-token';
import {
  callManagedWixReferralApi,
  extractReferrerContactId,
  fetchWixReferralContact,
  phoneDigitVariants,
  queryUsedWingmanCouponIds,
  searchPaidWixOrders,
  searchUsedWingmanPaidOrders,
} from '@/lib/wix/loyalty-referral-wix';
import { reverseOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { WIX_NATIVE_ADDON_ENTRIES } from '@/lib/wix/native-addons';
import {
  getOrCreateWixReferringCustomer,
  lookupWixReferringCustomerByCode,
  WixReferralProgramError,
} from '@/lib/wix/wix-referral-program';
import {
  createWixMockRouter,
  encodeBase64Url,
  jsonResponse,
  makeExtendedBooking,
  makeLoyaltyAccount,
  makeOrderEvent,
  resetLoyaltyTestCaches,
  signHmacBase64Url,
  signRawClaimPayload,
  stubManagedWixEnv,
  type WixMockRouterConfig,
} from './_support/wix-mock-harness';

const policy = vi.hoisted(() => ({ offeredWixDepartureFor: vi.fn() }));
vi.mock('@/lib/wix/booking-grid-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/booking-grid-policy')>()),
  offeredWixDepartureFor: policy.offeredWixDepartureFor,
}));

const REFERRAL_SECRET = 'wingman-referral-hmac-secret-at-least-thirty-two-bytes-long';
const OTHER_SECRET = 'different-wingman-referral-secret-at-least-thirty-two-bytes';
const CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
const CONFIG: WixBirthdayPricingProviderConfig = {
  claimFieldId: CLAIM_FIELD_ID,
  claimSecret: REFERRAL_SECRET,
  providerAppId: '66666666-7777-4888-9999-aaaaaaaaaaaa',
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\nphase2-unit-key\n-----END PUBLIC KEY-----',
};
const NOW = new Date('2026-11-15T12:00:00.000Z');
const PILOT_CONTACT = { email: 'captain@example.com', phone: '+972501234567' };

const DISCOVERY_30_SERVICE_ID = wixServiceIdFor('pkg-discovery-30')!;
const PROMO_45_SERVICE_ID = wixServiceIdFor('pkg-promo-45')!;
const CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;
const ULTIMATE_90_SERVICE_ID = wixServiceIdFor('pkg-ultimate-90')!;

const mkReferralErr = (status: number, msg: string) => new WingmanReferralError('upstream', status, msg);

const wingmanOrder = (
  id: string,
  opts: {
    status?: string;
    paymentStatus?: string;
    contactId?: string;
    email?: string;
    phone?: string;
    ref?: string | null;
    serviceId?: string;
    endDate?: string;
    purchasedDate?: string;
    lineItems?: Array<Record<string, unknown>>;
    extra?: Record<string, unknown>;
  } = {}
): Record<string, unknown> => ({
  id,
  status: opts.status ?? 'APPROVED',
  paymentStatus: opts.paymentStatus ?? 'PAID',
  buyerInfo: { contactId: opts.contactId ?? `friend-${id}`, ...(opts.email ? { email: opts.email } : {}) },
  ...(opts.phone ? { billingInfo: { contactDetails: { phone: opts.phone } } } : {}),
  ...(opts.ref !== null ? { coupon: { name: `Wingman ref:${opts.ref ?? 'ref-valid'}` } } : {}),
  ...(opts.purchasedDate ? { purchasedDate: opts.purchasedDate } : {}),
  lineItems: opts.lineItems ?? [
    { serviceId: opts.serviceId ?? CAPTAIN_60_SERVICE_ID, ...(opts.endDate ? { slot: { endDate: opts.endDate } } : {}) },
  ],
  ...opts.extra,
});

const unlockedSnapshot = (accountId: string) => ({
  accountId,
  balanceIls: 690,
  totalEarnedIls: 690,
  rank: { id: 'cadet' as const, minFlights24m: 0, minSpendIls24m: 0, multiplier: 1, trackShortcut: null, annualOffPeakUpgrades: 0, earlyAccessHours: 0 },
  couponRank: 'cadet' as const,
  nextRank: null,
  qualifyingFlights24m: 1,
  qualifyingSpendIls24m: 690,
  withinCurrencyWindow: true,
  currencyWindowEndsAt: '2027-02-01',
  recentTransactions: [],
});

const healthRouter = (overrides: WixMockRouterConfig = {}) =>
  createWixMockRouter({
    loyaltyProgram: { loyaltyProgram: { status: 'ACTIVE', name: 'SimDream Crew Club', pointDefinition: { customName: 'Flight Credits' } } },
    loyaltyAccount: [],
    loyaltyRewards: { rewards: [] },
    contactsQuery: [],
    giftCardsQuery: [],
    ordersSearch: [],
    pricingPlanOrders: [],
    extendedBookings: [],
    ...overrides,
  });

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

describe('lib/wix/loyalty-referral-token & loyalty-config', () => {
  it('roundtrips issueWingmanReferralCode and verifyWingmanReferralCode and rejects short secrets, tampering, and malformed payloads', async () => {
    const code = await issueWingmanReferralCode({ contactId: '  contact-ref-1  ', memberId: '  member-ref-1  ', secret: REFERRAL_SECRET });
    expect(code.startsWith(WINGMAN_REFERRAL_CODE_PREFIX)).toBe(true);
    expect(await verifyWingmanReferralCode(`  ${code}  `, REFERRAL_SECRET)).toEqual({ contactId: 'contact-ref-1', memberId: 'member-ref-1' });

    await expect(issueWingmanReferralCode({ contactId: 'c1', memberId: 'm1', secret: 'too-short-secret' })).rejects.toThrow(/at least 32 UTF-8 bytes/i);
    expect(await verifyWingmanReferralCode(code, 'short')).toBeNull();
    expect(await verifyWingmanReferralCode(code, OTHER_SECRET)).toBeNull();

    const [payloadB64, sigB64] = code.slice(WINGMAN_REFERRAL_CODE_PREFIX.length).split('.');
    const flipped = `${sigB64[0] === 'A' ? 'B' : 'A'}${sigB64.slice(1)}`;
    const alteredPayload = encodeBase64Url(JSON.stringify({ v: 1, c: 'victim-contact', m: 'member-ref-1' }));
    const badJsonEnc = encodeBase64Url('not-json{');
    const badSchemaEnc = encodeBase64Url(JSON.stringify({ v: 2, c: 'c1', m: 'm1' }));

    for (const bad of [
      `${WINGMAN_REFERRAL_CODE_PREFIX}${payloadB64}.${flipped}`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}${alteredPayload}.${sigB64}`,
      'WRONG-PREFIX-abc.def',
      `${WINGMAN_REFERRAL_CODE_PREFIX}no-dot-here`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}${payloadB64}.${sigB64}.extra`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}bad+char.${sigB64}`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}a.${sigB64}`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}${badJsonEnc}.${await signHmacBase64Url(badJsonEnc, REFERRAL_SECRET)}`,
      `${WINGMAN_REFERRAL_CODE_PREFIX}${badSchemaEnc}.${await signHmacBase64Url(badSchemaEnc, REFERRAL_SECRET)}`,
    ]) {
      expect(await verifyWingmanReferralCode(bad, REFERRAL_SECRET)).toBeNull();
    }
  });

  it('resolves getWixLoyaltyReferralSecret priority, fallback, and 32-byte minimum', () => {
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, `  ${REFERRAL_SECRET}  `);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', OTHER_SECRET);
    expect(getWixLoyaltyReferralSecret()).toBe(REFERRAL_SECRET);

    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '   ');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', `  ${OTHER_SECRET}  `);
    expect(getWixLoyaltyReferralSecret()).toBe(OTHER_SECRET);

    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    expect(getWixLoyaltyReferralSecret()).toBeNull();

    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, 'a'.repeat(31));
    expect(getWixLoyaltyReferralSecret()).toBeNull();

    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, 'a'.repeat(32));
    expect(getWixLoyaltyReferralSecret()).toBe('a'.repeat(32));
  });
});

describe('lib/wix/gift-card-issuer', () => {
  it('mints a never-expiring ₪100 Gift Card with idempotencyKey referral-gc:<orderId> and retries once on 401', async () => {
    stubManagedWixEnv();
    let tokenCalls = 0;
    let createCalls = 0;
    const wix = createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${++tokenCalls}`, expires_in: 3600 }),
      giftCardsCreate: () => (++createCalls === 1 ? jsonResponse({ message: 'expired' }, 401) : { giftCard: { id: 'gc-100', code: 'GC-ABCD-1234' } }),
    });

    const minted = await issueWingmanReferrerGiftCard({
      referrerContactId: ' contact-ref-1 ', friendOrderId: ' order-friend-42 ', recipientEmail: ' captain@example.com ', recipientName: ' Captain Dana ',
    });
    expect(minted).toEqual({ giftCardId: 'gc-100', code: 'GC-ABCD-1234', amountIls: WINGMAN_REFERRER_GIFTCARD_ILS });
    expect({ tokenCalls, createCalls }).toEqual({ tokenCalls: 2, createCalls: 2 });
    const body = wix.bodiesFor<{ giftCard: Record<string, unknown>; idempotencyKey: string }>('/gift-cards/v1/gift-cards', 'POST')[0];
    expect(body).toEqual({
      giftCard: {
        initialValue: { amount: '100' },
        currency: 'ILS',
        source: 'MANUAL',
        notificationInfo: {
          personalizedMessage: 'SimDream Crew Club Wingman Reward [wingman-gc:order-friend-42] [ref:contact-ref-1]',
          recipient: { email: 'captain@example.com', name: 'Captain Dana' },
        },
      },
      idempotencyKey: 'referral-gc:order-friend-42',
    });
    expect(body?.giftCard.expirationDate).toBeUndefined();
  });

  it('validates inputs and maps missing creds, auth error, 502, network, malformed JSON, and missing id/code', async () => {
    for (const bad of [
      { referrerContactId: '  ', friendOrderId: 'ord-1' },
      { referrerContactId: 'c1', friendOrderId: 'ord-1', amountIls: 0 },
      { referrerContactId: 'c1', friendOrderId: 'ord-1', amountIls: 50.5 },
    ]) {
      await expect(issueWingmanReferrerGiftCard(bad)).rejects.toMatchObject({ name: 'WixGiftCardIssueError', status: 400 });
    }

    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })).rejects.toMatchObject({ status: 503 });

    stubManagedWixEnv();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'bad_client' }, 500)));
    await expect(issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })).rejects.toBeInstanceOf(WixGiftCardIssueError);

    for (const handler of [
      () => jsonResponse({ error: 'upstream fail' }, 502),
      () => { throw new Error('ECONNRESET'); },
      () => new Response('not-json', { status: 200 }),
      () => jsonResponse({ giftCard: { id: 'gc-only-id' } }),
    ]) {
      resetManagedWixAppAuthForTests();
      createWixMockRouter({ giftCardsCreate: handler });
      await expect(issueWingmanReferrerGiftCard({ referrerContactId: 'c1', friendOrderId: 'ord-1' })).rejects.toMatchObject({ status: 502 });
    }
  });

  it('queries Gift Cards across cursor pages, handles 401 retry, timeout (504), and HTTP 500', async () => {
    stubManagedWixEnv();
    let tokenCalls = 0;
    let queryCalls = 0;
    createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-q-${++tokenCalls}`, expires_in: 3600 }),
      giftCardsQuery: (c) => {
        if (++queryCalls === 1) return jsonResponse({ error: 'unauthorized' }, 401);
        const cursor = (c.body as { query: { cursorPaging?: { cursor?: string } } }).query.cursorPaging?.cursor;
        if (!cursor) {
          return {
            giftCards: [
              { id: 'gc-1', createdDate: '2026-06-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-1] [ref:c1]', recipient: { email: 'c1@test.com' } } },
              { id: '   ' },
            ],
            pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } },
          };
        }
        return { giftCards: [{ _id: 'gc-2', _createdDate: '2026-07-01T10:00:00Z' }], pagingMetadata: { hasNext: false } };
      },
    });

    const cards = await queryWixGiftCardsSince('2026-01-01T00:00:00.000Z');
    expect(tokenCalls).toBe(2);
    expect(cards).toEqual([
      { id: 'gc-1', createdDate: '2026-06-01T10:00:00Z', recipientEmail: 'c1@test.com', personalizedMessage: 'Reward [wingman-gc:ord-1] [ref:c1]' },
      { id: 'gc-2', createdDate: '2026-07-01T10:00:00Z' },
    ]);

    createWixMockRouter({ giftCardsQuery: () => { throw new DOMException('timed out', 'TimeoutError'); } });
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00.000Z')).rejects.toMatchObject({ status: 504 });

    createWixMockRouter({ giftCardsQuery: jsonResponse({ error: 'boom' }, 500) });
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00.000Z')).rejects.toMatchObject({ status: 500 });
  });
});

describe('lib/wix/loyalty-referral-wix helpers', () => {
  it('generates Israeli local and E.164 phone digit variants', () => {
    expect(phoneDigitVariants('')).toEqual([]);
    expect(phoneDigitVariants('---')).toEqual([]);
    expect(phoneDigitVariants('050-123-4567')).toEqual(['0501234567', '972501234567']);
    expect(phoneDigitVariants('+972 50-123-4567')).toEqual(['972501234567', '0501234567']);
    expect(phoneDigitVariants('03-5551234')).toEqual(['035551234', '97235551234']);
    expect(phoneDigitVariants('+1 (415) 555-0199')).toEqual(['14155550199']);
  });

  it('handles callManagedWixReferralApi auth/timeout/network errors and fetchWixReferralContact edge cases', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    await expect(callManagedWixReferralApi('https://www.wixapis.com/x', 'GET', undefined, true, mkReferralErr)).rejects.toMatchObject({ status: 503 });

    stubManagedWixEnv();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ error: 'nope' }, 502)));
    await expect(callManagedWixReferralApi('https://www.wixapis.com/x', 'GET', undefined, true, mkReferralErr)).rejects.toMatchObject({ code: 'upstream' });

    resetManagedWixAppAuthForTests();
    createWixMockRouter({ fallback: () => { throw new DOMException('timeout', 'TimeoutError'); } });
    await expect(callManagedWixReferralApi('https://www.wixapis.com/x', 'GET', undefined, true, mkReferralErr)).rejects.toMatchObject({ status: 504 });

    createWixMockRouter({ fallback: () => { throw new Error('socket hang up'); } });
    await expect(callManagedWixReferralApi('https://www.wixapis.com/x', 'GET', undefined, true, mkReferralErr)).rejects.toMatchObject({ status: 502 });

    createWixMockRouter({
      contactById: (c) => {
        if (c.pathname.endsWith('/c-404')) return jsonResponse({}, 404);
        if (c.pathname.endsWith('/c-empty')) return {};
        if (c.pathname.endsWith('/c-500')) return jsonResponse({ error: 'down' }, 500);
        return {
          contact: {
            primaryEmail: { email: '  Pilot@Example.COM ' },
            primaryInfo: { phone: '050-123-4567' },
            info: {
              name: { first: 'Dana', last: 'Cohen' },
              emails: { items: [{ email: 'alt@example.com' }] },
              phones: { items: [{ e164Phone: '+972521112222', phone: '052-111-2222' }] },
            },
          },
        };
      },
    });
    expect(await fetchWixReferralContact('c-404', mkReferralErr)).toBeNull();
    expect(await fetchWixReferralContact('c-empty', mkReferralErr)).toBeNull();
    await expect(fetchWixReferralContact('c-500', mkReferralErr)).rejects.toMatchObject({ status: 500 });
    expect(await fetchWixReferralContact('c-ok', mkReferralErr)).toEqual({
      emails: ['pilot@example.com', 'alt@example.com'],
      phones: ['0501234567', '972501234567', '972521112222', '0521112222'],
      primaryEmail: 'Pilot@Example.COM',
      fullName: 'Dana Cohen',
    });
  });

  it('paginates searchPaidWixOrders and throws on non-ok HTTP status', async () => {
    stubManagedWixEnv();
    createWixMockRouter({
      ordersSearch: (c) => {
        const cursor = (c.body as { search: { cursorPaging?: { cursor?: string } } }).search.cursorPaging?.cursor;
        return cursor
          ? { orders: [{ id: 'ord-2', paymentStatus: 'PAID' }], pagingMetadata: { hasNext: false } }
          : { orders: [{ id: 'ord-1', paymentStatus: 'PAID' }], metadata: { hasNext: true, cursors: { next: 'next-2' } } };
      },
    });
    expect((await searchPaidWixOrders(mkReferralErr, 5)).map((o) => o.id)).toEqual(['ord-1', 'ord-2']);

    createWixMockRouter({ ordersSearch: jsonResponse({ error: 'bad' }, 503) });
    await expect(searchPaidWixOrders(mkReferralErr)).rejects.toMatchObject({ status: 503 });
  });
});

describe('lib/wix/loyalty-referral (getMemberWingmanReferralStatus)', () => {
  it('stays locked with 0 flights, unlocks with >=1 flight, handles missing secret, aggregates Gift Cards + pending orders, and fails soft on read errors', async () => {
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    createWixMockRouter({ loyaltyAccount: null });
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-new', contactId: 'contact-new', now: NOW })).toEqual({
      unlocked: false, referralCode: null, annualRewardedCount: 0, pendingCount: 0,
      annualCap: WINGMAN_ANNUAL_CAP, friendDiscountIls: WINGMAN_FRIEND_PROMO_ILS,
      referrerGiftCardIls: WINGMAN_REFERRER_GIFTCARD_ILS, minFlightMinutes: WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
    });

    // Unlocked with 2 current-year tx rewards + 1 prior-year tx reward
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 120, earned: 180 }),
      loyaltyTransactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' },
        { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-a]', createdDate: '2026-05-01T10:00:00Z' },
        { id: 't3', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-b]', createdDate: '2026-08-01T10:00:00Z' },
        { id: 't4', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-old]', createdDate: '2025-12-31T23:00:00Z' },
      ],
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      ordersSearch: { orders: [], metadata: { hasNext: false } },
    });
    const status = await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: NOW });
    expect(status).toMatchObject({ unlocked: true, annualRewardedCount: 2, pendingCount: 0 });
    expect(await verifyWingmanReferralCode(status.referralCode!, REFERRAL_SECRET)).toEqual({ contactId: 'contact-vet', memberId: 'mem-vet' });

    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, '');
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: NOW })).toMatchObject({ unlocked: true, referralCode: null });

    // Aggregates Gift Cards V1 [ref:<contactId>] + deduplicates unsettled paid Wingman orders
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    resetWingmanReferralReadCacheForTests();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 120, earned: 180 }),
      loyaltyTransactions: [
        { id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' },
        { id: 't2', transactionType: 'ADJUST', amount: 0, description: 'Wingman Reward [wingman-gc:ord-settled-tx]', createdDate: '2026-09-10T10:00:00Z' },
      ],
      giftCardsQuery: {
        giftCards: [
          { id: 'gc-1', createdDate: '2026-06-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-settled-1] [ref:contact-vet]' } },
          { id: 'gc-2', createdDate: '2026-07-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-settled-2] [ref:CONTACT-VET]' } },
          { id: 'gc-other', createdDate: '2026-07-01T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-other] [ref:contact-someone-else]' } },
          { id: 'gc-plain', createdDate: '2026-07-02T10:00:00Z' },
        ],
        pagingMetadata: { hasNext: false },
      },
      couponsQuery: { coupons: [{ id: 'cpn-vet-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: {
        orders: [
          wingmanOrder('ord-settled-1', { ref: 'contact-vet' }),
          wingmanOrder('ord-settled-tx', { ref: 'contact-vet' }),
          wingmanOrder('ord-pending-1', { ref: 'contact-vet', contactId: 'friend-1' }),
          wingmanOrder('ord-pending-1', { ref: 'contact-vet', contactId: 'friend-1' }), // duplicate
          { _id: 'ord-pending-2', status: 'APPROVED', paymentStatus: 'PAID', buyerInfo: { contactId: 'friend-2' }, appliedDiscounts: [{ coupon: { name: 'Wingman ref:contact-vet' } }], lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID }] },
          wingmanOrder('ord-canceled', { ref: 'contact-vet', status: 'CANCELED' }),
          wingmanOrder('ord-unpaid', { ref: 'contact-vet', paymentStatus: 'NOT_PAID' }),
          wingmanOrder('ord-30m', { ref: 'contact-vet', serviceId: DISCOVERY_30_SERVICE_ID }),
          wingmanOrder('ord-self', { ref: 'contact-vet', contactId: 'contact-vet' }),
          wingmanOrder('ord-other-ref', { ref: 'contact-other' }),
        ],
        metadata: { hasNext: false },
      },
    });
    expect(await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: NOW })).toMatchObject({
      unlocked: true, annualRewardedCount: 2, pendingCount: 2,
    });

    // Graceful fallback to 0 when Gift Cards / Orders fail
    resetWingmanReferralReadCacheForTests();
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-vet', contactId: 'contact-vet', balance: 60, earned: 60 }),
      loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Flight earn [order:o1]', createdDate: '2026-09-01T10:00:00Z' }],
      giftCardsQuery: jsonResponse({ error: 'gift cards unavailable' }, 503),
      ordersSearch: () => { throw new Error('orders network timeout'); },
    });
    const degraded = await getMemberWingmanReferralStatus({ memberId: 'mem-vet', contactId: 'contact-vet', now: NOW });
    expect(degraded).toMatchObject({ unlocked: true, annualRewardedCount: 0, pendingCount: 0 });
    expect(degraded.referralCode).toBeTruthy();
  });
});

describe('lib/wix/loyalty-referral (claimWingmanFriendCoupon & anti-fraud)', () => {
  it('mints a single-use 90-day WINGMAN-XXXXXXXX ₪50 coupon with 401 retry, <=50-char UUID name, 60s gift card cache, and referral lookup 503 handling', async () => {
    stubManagedWixEnv();
    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-referrer-1', memberId: 'member-referrer-1', secret: REFERRAL_SECRET });

    let couponAttempt = 0;
    const wix = createWixMockRouter({
      oauthToken: () => ({ access_token: `tok-${couponAttempt}`, expires_in: 3600 }),
      contactById: { contact: { primaryInfo: { email: 'referrer@pilots.test', phone: '+972501234567' } } },
      contactsQuery: [],
      extendedBookings: [],
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: [],
      couponsCreate: () => (++couponAttempt === 1 ? jsonResponse({ error: 'expired' }, 401) : { id: 'cpn-wingman-1' }),
    });

    const result = await claimWingmanFriendCoupon({
      referralCode, friendEmail: 'new.friend@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET, now: NOW,
    });
    expect(result.code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect(result).toMatchObject({ discountIls: WINGMAN_FRIEND_PROMO_ILS, minOrderIls: WELCOME_JUMPSEAT_MIN_ORDER_ILS });
    expect(couponAttempt).toBe(2);

    const spec = wix.bodiesFor<{ specification: Record<string, unknown> }>(/\/stores\/v2\/coupons$/, 'POST')[0]?.specification;
    expect(spec).toMatchObject({
      code: result.code,
      startTime: String(NOW.getTime()),
      expirationTime: String(NOW.getTime() + 90 * 24 * 60 * 60 * 1000),
      moneyOffAmount: 50,
      minimumSubtotal: 690,
      usageLimit: 1,
      limitPerCustomer: 1,
      limitedToOneItem: true,
      active: true,
    });
    expect(spec).not.toHaveProperty('scope');
    expect(spec?.name).toBe('Wingman ref:contact-referrer-1');

    // 36-char UUID -> 48-char name (<=50) & 2nd claim reuses 60s gift card cache
    resetWingmanReferralReadCacheForTests();
    const UUID_REFERRER = '11111111-2222-4333-8444-555555555555';
    const uuidCode = await issueWingmanReferralCode({ contactId: UUID_REFERRER, memberId: 'member-uuid-1', secret: REFERRAL_SECRET });
    const uuidWix = createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'cap.uuid@pilots.test', phone: '+972501112233' } } },
      extendedBookings: [],
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: [],
      contactsQuery: [],
      couponsCreate: () => ({ id: `cpn-uuid-${uuidWix.callsFor(/\/stores\/v2\/coupons$/, 'POST').length}` }),
      contactCreate: jsonResponse({}, 403),
      routes: [{ match: '/contacts/v4/labels', handle: jsonResponse({}, 403) }],
    });

    expect((await claimWingmanFriendCoupon({ referralCode: uuidCode, friendEmail: 'friend.one@pilots.test', friendPhone: '052-101-2020', secret: REFERRAL_SECRET, now: NOW })).code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect((await claimWingmanFriendCoupon({ referralCode: uuidCode, friendEmail: 'friend.two@pilots.test', friendPhone: '052-303-4040', secret: REFERRAL_SECRET, now: NOW })).code).toMatch(/^WINGMAN-[0-9A-F]{8}$/);
    expect(uuidWix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(1);
    const couponName = String(uuidWix.bodiesFor<{ specification: { name: string } }>(/\/stores\/v2\/coupons$/, 'POST')[0]?.specification.name);
    expect(couponName).toBe(`Wingman ref:${UUID_REFERRER}`);
    expect(couponName.length).toBe(48);
    expect(extractReferrerContactId({ coupon: { name: couponName }, appliedDiscounts: [], lineItems: [] })).toBe(UUID_REFERRER);

    // Contacts V4 phone dedupe catches repeat phone with burner email -> 409 existing-customer
    createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'cap.uuid@pilots.test', phone: '+972501112233' } } },
      extendedBookings: [],
      couponsQuery: [],
      contactsQuery: [{ id: 'c-prev-friend', info: { labelKeys: { items: ['custom.wingman-referred'] } } }],
    });
    await expect(claimWingmanFriendCoupon({ referralCode: uuidCode, friendEmail: 'burner.new@pilots.test', friendPhone: '052-101-2020', secret: REFERRAL_SECRET, now: NOW }))
      .rejects.toMatchObject({ code: 'existing-customer', status: 409 });

    // lookupWixReferringCustomerByCode: 404 -> null, 503/403 -> WixReferralProgramError -> claim returns 503 upstream
    resetManagedWixAppAuthForTests();
    let postReferringSignal: AbortSignal | null | undefined;
    createWixMockRouter({
      routes: [
        {
          match: (c) => c.pathname.endsWith('/referral-customers/v1/referring-customers') && c.method === 'POST',
          handle: () => ({ referringCustomer: { id: 'rc-post', contactId: UUID_REFERRER, referralCode: 'AbCdEf123456' } }),
        },
        { match: '/code/MissingCode1', handle: jsonResponse({ error: 'not found' }, 404) },
        { match: '/code/OutageCode12', handle: jsonResponse({ error: 'service unavailable' }, 503) },
        { match: '/code/ForbidCode12', handle: jsonResponse({ error: 'forbidden' }, 403) },
      ],
    });
    const origFetch = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn((u: string | URL | Request, init?: RequestInit) => {
      if (String(u).endsWith('/referral-customers/v1/referring-customers') && init?.method === 'POST') postReferringSignal = init.signal;
      return origFetch(u, init);
    }));
    expect(await getOrCreateWixReferringCustomer(UUID_REFERRER)).toEqual({ id: 'rc-post', contactId: UUID_REFERRER, referralCode: 'AbCdEf123456' });
    expect(postReferringSignal).toBeUndefined();
    expect(await lookupWixReferringCustomerByCode('MissingCode1')).toBeNull();
    await expect(lookupWixReferringCustomerByCode('OutageCode12')).rejects.toBeInstanceOf(WixReferralProgramError);
    await expect(lookupWixReferringCustomerByCode('ForbidCode12')).rejects.toMatchObject({ status: 403 });
    await expect(claimWingmanFriendCoupon({ referralCode: 'OutageCode12', friendEmail: 'friend.outage@pilots.test', friendPhone: '052-555-0001', now: NOW }))
      .rejects.toMatchObject({ code: 'upstream', status: 503 });
  });

  it('rejects invalid code, missing referrer, self-referral (email/phone/+alias), existing customer, annual cap, duplicate code race, and upstream errors', async () => {
    stubManagedWixEnv();
    await expect(claimWingmanFriendCoupon({ referralCode: 'CREW-REF-tampered.sig', friendEmail: 'friend@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET }))
      .rejects.toMatchObject({ code: 'invalid-code', status: 400 });

    const code = await issueWingmanReferralCode({ contactId: 'contact-ref-2', memberId: 'member-ref-2', secret: REFERRAL_SECRET });
    createWixMockRouter({ contactById: jsonResponse({}, 404) });
    await expect(claimWingmanFriendCoupon({ referralCode: code, friendEmail: 'friend@pilots.test', friendPhone: '052-999-8877', secret: REFERRAL_SECRET }))
      .rejects.toMatchObject({ code: 'invalid-code', status: 400 });

    const refContact = { contact: { primaryInfo: { email: 'Captain.Dana@gmail.com', phone: '+972501234567' } } };
    createWixMockRouter({ contactById: refContact });
    for (const [friendEmail, friendPhone] of [
      ['  captain.dana@gmail.com  ', '054-000-0000'],
      ['different@pilots.test', '050-123-4567'],
      ['c.a.p.t.a.i.n.dana+promo@googlemail.com', '054-000-0000'],
    ]) {
      await expect(claimWingmanFriendCoupon({ referralCode: code, friendEmail, friendPhone, secret: REFERRAL_SECRET }))
        .rejects.toMatchObject({ code: 'self-referral', status: 409 });
    }

    // Prior CONFIRMED booking -> 409; bookings 500 -> 503; coupon 500 -> 500; coupon bad JSON -> 502; coupon 409/400 dup -> 409
    const baseRouter = (over: WixMockRouterConfig) => createWixMockRouter({
      contactById: refContact, contactsQuery: [], extendedBookings: [], giftCardsQuery: [], couponsQuery: [], ...over,
    });
    const cases: Array<{ over: WixMockRouterConfig; expected: { code: string; status: number } }> = [
      { over: { extendedBookings: [{ booking: { id: 'bk-prior-1', status: 'CONFIRMED' } }] }, expected: { code: 'existing-customer', status: 409 } },
      { over: { extendedBookings: jsonResponse({ error: 'bookings down' }, 500) }, expected: { code: 'upstream', status: 503 } },
      { over: { couponsCreate: jsonResponse({ error: 'coupon err' }, 500) }, expected: { code: 'upstream', status: 500 } },
      { over: { couponsCreate: () => new Response('not-json', { status: 200 }) }, expected: { code: 'upstream', status: 502 } },
      { over: { couponsCreate: jsonResponse({ message: 'Conflict' }, 409) }, expected: { code: 'existing-customer', status: 409 } },
      { over: { couponsCreate: jsonResponse({ message: 'Duplicate coupon code already exists' }, 400) }, expected: { code: 'existing-customer', status: 409 } },
      { over: { couponsQuery: [{ id: 'cpn-already-claimed' }] }, expected: { code: 'existing-customer', status: 409 } },
      {
        over: {
          giftCardsQuery: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
            id: `gc-${i}`, createdDate: '2026-06-01T10:00:00Z', notificationInfo: { personalizedMessage: `Reward [wingman-gc:o-${i}] [ref:contact-ref-2]` },
          })),
        },
        expected: { code: 'annual-cap', status: 409 },
      },
    ];
    for (const tc of cases) {
      resetWingmanReferralReadCacheForTests();
      const w = baseRouter(tc.over);
      await expect(claimWingmanFriendCoupon({ referralCode: code, friendEmail: 'fresh@pilots.test', friendPhone: '052-888-7777', secret: REFERRAL_SECRET, now: NOW }))
        .rejects.toMatchObject(tc.expected);
      if (tc.over.couponsQuery || tc.over.giftCardsQuery) {
        expect(w.callsFor(/\/stores\/v2\/coupons$/, 'POST')).toHaveLength(0);
      }
    }
  });

  it('Round 15 #6 & Round-16 #6 regressions: blocks Gmail +alias, phone->contactId bookings, Contacts V4 label dedupe, fail-closed Contacts 500/timeout, and limit=1 pagination', async () => {
    stubManagedWixEnv();
    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-alias-ref', memberId: 'member-alias-ref', secret: REFERRAL_SECRET });
    const refContact = { contact: { primaryInfo: { email: 'referrer@gmail.com', phone: '+972501111111' } } };

    // 1. +alias Gmail matches canonical booking & sends limit=1
    const w1 = createWixMockRouter({
      contactById: refContact,
      contactsQuery: [],
      extendedBookings: (c) => {
        expect(c.rawBody).not.toContain('booking.contactDetails.phone');
        const body = c.body as { query: { filter: { $and: Array<Record<string, unknown>> }; cursorPaging?: { limit?: number } } };
        expect(body.query.cursorPaging?.limit).toBe(1);
        const inList = (body.query.filter.$and[0]?.['booking.contactDetails.email'] as { $in?: string[] } | undefined)?.$in ?? [];
        return inList.includes('returning@gmail.com')
          ? { extendedBookings: [{ booking: { id: 'bk-ret-1', status: 'CONFIRMED' } }], pagingMetadata: { hasNext: true, cursors: { next: 'more' } } }
          : { extendedBookings: [] };
      },
    });
    await expect(claimWingmanFriendCoupon({ referralCode, friendEmail: 'r.e.t.u.r.n.i.n.g+1@googlemail.com', friendPhone: '054-777-6655', secret: REFERRAL_SECRET, now: NOW }))
      .rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    const emailFilter = (w1.bodiesFor<{ query: { filter: { $and: Array<Record<string, unknown>> } } }>('/extended-bookings/query')[0]?.query.filter.$and[0])?.['booking.contactDetails.email'];
    expect(emailFilter).toEqual({ $in: ['returning@gmail.com', 'r.e.t.u.r.n.i.n.g+1@googlemail.com'] });

    // 2. Burner email + returning pilot phone -> Contacts V4 -> Bookings contactId query (never booking.contactDetails.phone)
    const w2 = createWixMockRouter({
      contactById: refContact,
      contactsQuery: (c) => ({ contacts: c.rawBody?.includes('+972528887777') ? [{ id: 'contact-phone-ret' }] : [] }),
      extendedBookings: (c) => {
        const first = (c.body as { query: { filter: { $and: Array<Record<string, unknown>> } } }).query.filter.$and[0] ?? {};
        const cidFilter = first['booking.contactDetails.contactId'] as { $eq?: string; $in?: string[] } | undefined;
        return cidFilter?.$eq === 'contact-phone-ret' || cidFilter?.$in?.includes('contact-phone-ret')
          ? { extendedBookings: [{ booking: { id: 'bk-phone-1', status: 'CONFIRMED' } }] }
          : { extendedBookings: [] };
      },
    });
    await expect(claimWingmanFriendCoupon({ referralCode, friendEmail: 'brand.new.burner@example.com', friendPhone: '052-888-7777', secret: REFERRAL_SECRET, now: NOW }))
      .rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    const bkCalls = w2.callsFor('/extended-bookings/query');
    expect(bkCalls.length).toBeGreaterThanOrEqual(2);
    expect(bkCalls.every((c) => !c.rawBody?.includes('booking.contactDetails.phone'))).toBe(true);
    expect(bkCalls.map((c) => (c.body as { query: { filter: { $and: Array<Record<string, unknown>> } } }).query.filter.$and[0]?.['booking.contactDetails.contactId']).filter(Boolean))
      .toEqual([{ $eq: 'contact-phone-ret' }]);

    // 3. Finding #4: Phone carrying Wingman Referred label + clean { 'specification.code': { $eq } } query
    const w3 = createWixMockRouter({
      contactById: refContact,
      contactsQuery: [{ id: 'c-prev-phone', info: { labelKeys: { items: ['custom.wingman-referred'] } } }],
      extendedBookings: (c) => { expect(c.rawBody).not.toContain('booking.contactDetails.phone'); return { extendedBookings: [] }; },
      giftCardsQuery: [],
      couponsQuery: [],
    });
    await expect(claimWingmanFriendCoupon({ referralCode, friendEmail: 'another.burner@example.com', friendPhone: '+972 52-888-7777', secret: REFERRAL_SECRET, now: NOW }))
      .rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    const cpnFilters = w3.bodiesFor<{ query: { filter: string } }>('/stores/v2/coupons/query').map((b) => JSON.parse(b.query.filter));
    expect(cpnFilters).toHaveLength(1);
    expect(Object.keys(cpnFilters[0]!)).toEqual(['specification.code']);

    // 4. Finding #4 fail-closed: Contacts V4 500 or timeout -> 503 upstream
    for (const handler of [() => jsonResponse({ error: 'contacts outage' }, 500), () => Promise.reject(new DOMException('timed out', 'TimeoutError'))]) {
      resetManagedWixAppAuthForTests();
      createWixMockRouter({ contactById: refContact, extendedBookings: [], contactsQuery: handler });
      await expect(claimWingmanFriendCoupon({ referralCode, friendEmail: 'fresh.during.outage@example.com', friendPhone: '052-888-7777', secret: REFERRAL_SECRET, now: NOW }))
        .rejects.toMatchObject({ code: 'upstream', status: 503 });
    }
  });

  it('Round-16 #5/M2 & #14: quantizes wingmanReadCache keys to UTC midnight, separates 180d orders vs Jan 1 gift cards lookback, and strips extra eCom fields', async () => {
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });
    resetWingmanReferralReadCacheForTests();
    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-c', contactId: 'contact-c', balance: 100, earned: 100 }),
      loyaltyTransactions: [{ id: 't1', transactionType: 'EARN', amount: 60, description: 'Crew Club flight earn [order:o1]', createdDate: '2026-01-10T10:00:00Z' }],
      referrals: jsonResponse({}, 404),
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-cache-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: [{ id: 'ord-strip', paymentStatus: 'PAID', extraHugeBlob: { nested: 'should-be-stripped' } }], metadata: { hasNext: false } },
      extendedBookings: [],
      pricingPlanOrders: [],
    });

    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-01-15T10:00:00.100Z') });
    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-01-15T10:00:00.600Z') });
    expect(wix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(1);
    expect(wix.callsFor('/ecom/v1/orders/search')).toHaveLength(1);

    await getMemberWingmanReferralStatus({ memberId: 'm1', contactId: 'contact-c', now: new Date('2026-11-15T12:34:56.789Z') });
    const gcSince = wix.bodiesFor<{ query: { filter: { createdDate: { $gte: string } } } }>('/gift-cards/v1/gift-cards/query').map((b) => b.query.filter.createdDate.$gte);
    const ordSince = wix.bodiesFor<{ search: { filter?: { createdDate?: { $gte?: string } } } }>('/ecom/v1/orders/search').map((b) => b.search.filter?.createdDate?.$gte);
    expect(gcSince).toEqual(['2025-07-19T00:00:00.000Z', '2026-01-01T00:00:00.000Z']);
    expect(ordSince).toEqual(['2025-07-19T00:00:00.000Z', '2026-05-19T00:00:00.000Z']);

    const parsedOrders = await searchPaidWixOrders(mkReferralErr, 1);
    expect(parsedOrders[0]).not.toHaveProperty('extraHugeBlob');
  });
});

describe('lib/wix/loyalty-referral (settleEligibleWingmanReferrals)', () => {
  it('filters ineligible orders, preserves duplicate cron idempotency, enforces annual cap of 10, and mints ₪100 Gift Cards for valid 60m+ orders >= 24h old', async () => {
    stubManagedWixEnv();
    const over24h = '2026-11-14T10:00:00.000Z';
    const under24h = '2026-11-14T20:00:00.000Z';

    const existingGiftCards = [
      { id: 'gc-unrelated', createdDate: '2026-11-01T10:00:00Z' },
      { id: 'gc-prev-1', createdDate: '2026-11-10T10:00:00Z', notificationInfo: { personalizedMessage: 'Reward [wingman-gc:ord-already-gc] [ref:ref-valid]' } },
      ...Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
        id: `gc-cap-${i + 1}`, createdDate: '2026-08-01T10:00:00Z',
        notificationInfo: { personalizedMessage: `Reward [wingman-gc:ord-cap-old-${i + 1}] [ref:ref-capped]` },
      })),
    ];

    const paidOrders = [
      wingmanOrder('ord-valid-60m', { contactId: 'friend-1', lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { slot: { endDate: over24h } } } }], extra: { coupon: { name: 'Wingman ref:ref-valid', code: 'WINGMAN-AAAA1111' } } }),
      wingmanOrder('ord-valid-60m-second', { contactId: 'friend-1b', ref: null, endDate: over24h, extra: { appliedDiscounts: [{ name: 'Wingman ref:ref-valid' }], createdDate: over24h } }),
      { _id: 'ord-valid-90m', status: 'APPROVED', paymentStatus: 'PAID', buyerInfo: { contactId: 'friend-2' }, appliedDiscounts: [{ coupon: { name: 'Wingman ref:ref-nocontact', code: 'WINGMAN-BBBB2222' } }], purchasedDate: over24h, lineItems: [{ serviceId: ULTIMATE_90_SERVICE_ID, bookingEndDate: over24h }] },
      wingmanOrder('ord-too-recent', { contactId: 'friend-3', lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_SERVICE_ID, options: { bookingEndDate: under24h } } }] }),
      wingmanOrder('ord-canceled', { contactId: 'friend-4', status: 'CANCELED', purchasedDate: over24h }),
      wingmanOrder('ord-refunded', { contactId: 'friend-5', status: 'REFUNDED', purchasedDate: over24h }),
      wingmanOrder('ord-30m', { contactId: 'friend-6', serviceId: DISCOVERY_30_SERVICE_ID, purchasedDate: over24h }),
      wingmanOrder('ord-45m', { contactId: 'friend-7', serviceId: PROMO_45_SERVICE_ID, purchasedDate: over24h }),
      wingmanOrder('ord-already-gc', { contactId: 'friend-8', purchasedDate: over24h }),
      wingmanOrder('ord-already-tx', { contactId: 'friend-9', purchasedDate: over24h }),
      wingmanOrder('ord-over-cap', { contactId: 'friend-10', ref: 'ref-capped', purchasedDate: over24h }),
      wingmanOrder('ord-self', { contactId: 'ref-valid', purchasedDate: over24h }),
      wingmanOrder('ord-regular', { contactId: 'friend-11', ref: null, purchasedDate: over24h }),
    ];

    let gcIdx = 0;
    const wix = createWixMockRouter({
      giftCardsQuery: { giftCards: existingGiftCards, pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-settle-1', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: paidOrders, metadata: { hasNext: false } },
      loyaltyAccount: (c) => {
        const cid = (c.body as { query: { filter: { contactId: { $eq: string } } } }).query.filter.contactId.$eq;
        return { loyaltyAccounts: cid === 'ref-valid' ? [{ id: 'acc-ref-valid', contactId: cid, points: { balance: 100 } }] : [] };
      },
      loyaltyTransactions: [{ id: 'tx-prev', transactionType: 'ADJUST', amount: 0, description: 'Reward [wingman-gc:ord-already-tx]', createdDate: '2026-10-01T00:00:00Z' }],
      contactById: (c) =>
        c.pathname.endsWith('/ref-valid')
          ? { contact: { primaryInfo: { email: 'referrer@simdream.test' }, info: { name: { first: 'Avi', last: 'Levi' } } } }
          : jsonResponse({}, 404),
      extendedBookings: [],
      giftCardsCreate: () => ({ giftCard: { id: `gc-new-${++gcIdx}`, code: `GC-NEW-${gcIdx}` } }),
    });

    const result = await settleEligibleWingmanReferrals({ now: NOW });
    expect(result).toMatchObject({ inspectedCount: 12, issuedCount: 3, skippedCount: 9, failedCount: 0, failed: [] });
    expect(result.issued).toEqual([
      { orderId: 'ord-valid-60m', referrerContactId: 'ref-valid', giftCardId: 'gc-new-1', code: 'GC-NEW-1', amountIls: 100 },
      { orderId: 'ord-valid-60m-second', referrerContactId: 'ref-valid', giftCardId: 'gc-new-2', code: 'GC-NEW-2', amountIls: 100 },
      { orderId: 'ord-valid-90m', referrerContactId: 'ref-nocontact', giftCardId: 'gc-new-3', code: 'GC-NEW-3', amountIls: 100 },
    ]);
    const issuedPayloads = wix.bodiesFor(/\/gift-cards\/v1\/gift-cards$/, 'POST');
    expect(issuedPayloads[0]).toMatchObject({
      idempotencyKey: 'referral-gc:ord-valid-60m',
      giftCard: { initialValue: { amount: '100' }, currency: 'ILS', notificationInfo: { recipient: { email: 'referrer@simdream.test', name: 'Avi Levi' } } },
    });
    expect(issuedPayloads[2]).toMatchObject({ idempotencyKey: 'referral-gc:ord-valid-90m' });
  });

  it('isolates per-order failures, skips disabledDate gift cards, sends Wix /send-email for masked codes, and caps pendingCount at WINGMAN_ANNUAL_CAP', async () => {
    stubManagedWixEnv({ SENDGRID_API_KEY: 'SG.test-key-for-unit-tests' });
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const wix = createWixMockRouter({
      giftCardsQuery: {
        giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
          id: `gc-disabled-${i}`, createdDate: '2026-08-01T10:00:00Z', disabledDate: '2026-08-02T10:00:00Z',
          notificationInfo: { personalizedMessage: `Reward [wingman-gc:${i === 0 ? 'ord-gc-ok' : `ord-dis-${i}`}] [ref:ref-ok]` },
        })),
        pagingMetadata: { hasNext: false },
      },
      couponsQuery: { coupons: [{ id: 'cpn-iso-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: {
        orders: [
          wingmanOrder('ord-gc-fail', { contactId: 'friend-x', ref: 'ref-x', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-gc-ok', { contactId: 'friend-ok', ref: 'ref-ok', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
        ],
        metadata: { hasNext: false },
      },
      loyaltyAccount: null,
      contactById: (c) => (c.pathname.endsWith('/ref-ok') ? { contact: { primaryInfo: { email: 'masked.ref@pilots.test' } } } : jsonResponse({}, 404)),
      extendedBookings: [],
      giftCardsCreate: (c) =>
        (c.body as { idempotencyKey: string }).idempotencyKey === 'referral-gc:ord-gc-fail'
          ? jsonResponse({ error: 'gc down' }, 502)
          : { giftCard: { id: 'gc-masked-1', code: '****-9876' } },
      giftCardSendEmail: {},
      routes: [{ match: 'api.sendgrid.com', handle: new Response(null, { status: 202 }) }],
    });

    expect(await settleEligibleWingmanReferrals({ now: NOW })).toEqual({
      inspectedCount: 2, issuedCount: 1, skippedCount: 0, failedCount: 1,
      issued: [{ orderId: 'ord-gc-ok', referrerContactId: 'ref-ok', giftCardId: 'gc-masked-1', code: '****-9876', amountIls: 100 }],
      failed: [{ orderId: 'ord-gc-fail', referrerContactId: 'ref-x', status: 502 }],
    });
    expect(wix.callsFor('/send-email').map((c) => ({ url: c.url, body: c.body }))).toEqual([
      { url: 'https://www.wixapis.com/gift-cards/v1/gift-cards/gc-masked-1/send-email', body: { recipientEmail: 'masked.ref@pilots.test' } },
    ]);
    expect(wix.callsFor('api.sendgrid.com')).toHaveLength(0);
    expect(errSpy).toHaveBeenCalled();
    expect(await sendWixGiftCardEmail('   ')).toBe(false);

    // pendingCount capped at WINGMAN_ANNUAL_CAP - annualRewardedCount
    resetLoyaltyTestCaches();
    vi.stubEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV, REFERRAL_SECRET);
    createWixMockRouter({
      referrals: jsonResponse({}, 404),
      giftCardsQuery: {
        giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP - 1 }, (_, i) => ({
          id: `gc-near-cap-${i}`, createdDate: '2026-08-01T10:00:00Z',
          notificationInfo: { personalizedMessage: `Reward [wingman-gc:ord-done-${i}] [ref:ref-near-cap]` },
        })),
        pagingMetadata: { hasNext: false },
      },
      couponsQuery: { coupons: [{ id: 'cpn-nc-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: ['p1', 'p2', 'p3'].map((id) => wingmanOrder(`ord-${id}`, { contactId: `friend-${id}`, ref: 'ref-near-cap' })), metadata: { hasNext: false } },
    });
    expect(await getMemberWingmanReferralStatus({ memberId: 'm-nc', contactId: 'ref-near-cap', snapshot: unlockedSnapshot('acc-nc'), now: NOW }))
      .toMatchObject({ annualRewardedCount: WINGMAN_ANNUAL_CAP - 1, pendingCount: 1 });
  });

  it('sends SendGrid Wingman Gift Card email when configured, skips when unconfigured, and never fails settlement on SendGrid 500', async () => {
    stubManagedWixEnv();
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const mountSettle = (sgStatus: number) =>
      createWixMockRouter({
        giftCardsQuery: [],
        couponsQuery: { coupons: [{ id: 'cpn-sg-used', numberOfUsages: 1 }], totalResults: 1 },
        ordersSearch: [wingmanOrder('ord-sg-1', { contactId: 'friend-sg', ref: 'ref-sg', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' })],
        loyaltyAccount: null,
        contactById: (c) =>
          c.pathname.endsWith('/ref-sg')
            ? { contact: { primaryInfo: { email: 'captain.sg@pilots.test' }, info: { name: { first: 'Noa', last: 'Cohen' } } } }
            : jsonResponse({}, 404),
        extendedBookings: [],
        giftCardsCreate: { giftCard: { id: 'gc-sg-1', code: 'GC-SG-1001' } },
        routes: [{ match: 'api.sendgrid.com', handle: new Response(sgStatus === 202 ? null : 'sg-err', { status: sgStatus }) }],
      });

    vi.stubEnv('SENDGRID_API_KEY', '');
    const unconf = mountSettle(202);
    expect((await settleEligibleWingmanReferrals({ now: NOW })).issuedCount).toBe(1);
    expect(unconf.callsFor('api.sendgrid.com')).toHaveLength(0);

    resetManagedWixAppAuthForTests();
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    const conf = mountSettle(202);
    expect((await settleEligibleWingmanReferrals({ now: NOW })).issuedCount).toBe(1);
    const sgCall = conf.callsFor('api.sendgrid.com')[0];
    expect(sgCall?.headers.authorization).toBe('Bearer SG.test-key-for-unit-tests');
    expect(sgCall?.rawBody).toContain('captain.sg@pilots.test');
    expect(sgCall?.rawBody).toContain('GC-SG-1001');

    resetManagedWixAppAuthForTests();
    const failWix = mountSettle(500);
    const resFail = await settleEligibleWingmanReferrals({ now: NOW });
    expect(resFail.issuedCount).toBe(1);
    expect(resFail.issued[0]?.code).toBe('GC-SG-1001');
    expect(failWix.callsFor('api.sendgrid.com')).toHaveLength(1);
    expect(errSpy).toHaveBeenCalled();
  });

  it('Bug #1, #11 & Round 15 #5 regressions: resolves bookingId/catalogItemId, skips future/canceled/no-endDate/unknown-duration orders, and throws on strict pagination truncation', async () => {
    stubManagedWixEnv();
    const BK_COMPLETED = '11111111-1111-4111-8111-111111111111';
    const BK_FUTURE = '22222222-2222-4222-8222-222222222222';
    const BK_UNKNOWN = '33333333-3333-4333-8333-333333333333';
    const BK_CANCELED = '44444444-4444-4444-8444-444444444444';
    const BK_EXPLICIT = '55555555-5555-4555-8555-555555555555';

    createWixMockRouter({
      giftCardsQuery: [],
      couponsQuery: { coupons: [{ id: 'cpn-bk-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: [
        wingmanOrder('ord-bk-completed', { contactId: 'friend-c', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_COMPLETED } }] }),
        wingmanOrder('ord-bk-future', { contactId: 'friend-f', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_FUTURE } }] }),
        wingmanOrder('ord-bk-unknown', { contactId: 'friend-u', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ catalogReference: { catalogItemId: BK_UNKNOWN } }] }),
        wingmanOrder('ord-no-enddate', { contactId: 'friend-noend', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID }] }),
        wingmanOrder('ord-bk-canceled', { contactId: 'friend-can', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, bookingId: BK_CANCELED }] }),
        wingmanOrder('ord-bk-explicit-confirmed', { contactId: 'friend-ok', ref: 'ref-bk', purchasedDate: '2026-11-01T10:00:00.000Z', lineItems: [{ serviceId: CAPTAIN_60_SERVICE_ID, bookingId: BK_EXPLICIT }] }),
      ],
      extendedBookings: [
        makeExtendedBooking({ id: BK_COMPLETED, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-13T10:00:00.000Z', endDate: '2026-11-13T11:00:00.000Z' }),
        makeExtendedBooking({ id: BK_FUTURE, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-12-01T10:00:00.000Z', endDate: '2026-12-01T11:00:00.000Z' }),
        makeExtendedBooking({ id: BK_CANCELED, status: 'CANCELED', serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-10T11:00:00.000Z' }),
        makeExtendedBooking({ id: BK_EXPLICIT, serviceId: CAPTAIN_60_SERVICE_ID, startDate: '2026-11-13T10:00:00.000Z', endDate: '2026-11-13T11:00:00.000Z' }),
      ],
      loyaltyAccount: null,
      contactById: jsonResponse({}, 404),
      giftCardsCreate: () => ({ giftCard: { id: 'gc-bk-1', code: 'GC-BK-1' } }),
    });

    const settled = await settleEligibleWingmanReferrals({ now: NOW });
    expect(settled.issuedCount).toBe(2);
    expect(settled.skippedCount).toBe(4);
    expect(settled.issued.map((r) => r.orderId)).toEqual(['ord-bk-completed', 'ord-bk-explicit-confirmed']);

    // Strict pagination truncation guard
    createWixMockRouter({
      giftCardsQuery: { giftCards: [{ id: 'gc-p' }], pagingMetadata: { hasNext: true, cursors: { next: 'more' } } },
      ordersSearch: { orders: [{ id: 'ord-p' }], metadata: { hasNext: true, cursors: { next: 'more' } } },
    });
    await expect(queryWixGiftCardsSince('2026-01-01T00:00:00Z', { maxPages: 1, strict: true })).rejects.toMatchObject({ status: 502 });
    await expect(searchPaidWixOrders(mkReferralErr, { maxPages: 1, strict: true })).rejects.toMatchObject({ status: 502 });
  });

  it('Audit #4: dedupes repeat email/phone claims via coupon + Contacts V4 label, and skips settlement when buyer matches referrer email/phone or has prior confirmed booking', async () => {
    stubManagedWixEnv();
    const referralCode = await issueWingmanReferralCode({ contactId: 'contact-ref-a4', memberId: 'member-ref-a4', secret: REFERRAL_SECRET });

    const createdCoupons: Array<{ code: string; name: string }> = [];
    const storedContacts: Array<{ id: string; phones: string[]; labelKeys: string[] }> = [];
    createWixMockRouter({
      contactById: { contact: { primaryInfo: { email: 'ref.a4@pilots.test', phone: '+972501112222' } } },
      extendedBookings: [],
      giftCardsQuery: [],
      routes: [{ match: '/contacts/v4/labels', handle: { label: { key: 'custom.wingman-referred' } } }],
      contactsQuery: (c) => ({
        contacts: storedContacts.filter((x) => x.phones.some((p) => c.rawBody?.includes(p))).map((x) => ({ id: x.id, info: { labelKeys: { items: x.labelKeys } } })),
      }),
      contactCreate: (c) => {
        const body = c.body as { info?: { phones?: { items?: Array<{ phone?: string }> }; labelKeys?: { items?: string[] } } };
        const phone = body.info?.phones?.items?.[0]?.phone ?? '';
        storedContacts.push({ id: `c-friend-${storedContacts.length + 1}`, phones: phone ? [phone, phone.replace(/\D/g, ''), '+972524445566'] : [], labelKeys: body.info?.labelKeys?.items ?? [] });
        return { contact: { id: `c-friend-${storedContacts.length}` } };
      },
      couponsQuery: (c) => {
        const filter = JSON.parse((c.body as { query: { filter: string } }).query.filter) as Record<string, unknown>;
        expect(Object.keys(filter)).toEqual(['specification.code']);
        const codeEq = (filter['specification.code'] as { $eq?: string } | undefined)?.$eq;
        return { coupons: createdCoupons.filter((x) => codeEq && x.code === codeEq).map((x, idx) => ({ id: `cpn-${idx}`, specification: x })) };
      },
      couponsCreate: (c) => {
        const spec = (c.body as { specification: { code: string; name: string } }).specification;
        createdCoupons.push({ code: spec.code, name: spec.name });
        return { id: `cpn-new-${createdCoupons.length}` };
      },
    });

    const firstClaim = await claimWingmanFriendCoupon({ referralCode, friendEmail: 'first.friend@gmail.com', friendPhone: '052-444-5566', secret: REFERRAL_SECRET, now: NOW });
    expect(firstClaim.code).toMatch(/^WINGMAN-/);
    expect(createdCoupons).toHaveLength(1);

    await expect(claimWingmanFriendCoupon({ referralCode, friendEmail: 'burner.second@example.com', friendPhone: '+972 52-444-5566', secret: REFERRAL_SECRET, now: NOW }))
      .rejects.toMatchObject({ code: 'existing-customer', status: 409 });
    await expect(claimWingmanFriendCoupon({ referralCode, friendEmail: 'first.friend+alias@googlemail.com', friendPhone: '054-999-0000', secret: REFERRAL_SECRET, now: NOW }))
      .rejects.toMatchObject({ code: 'existing-customer', status: 409 });

    // Settlement self-referral email/phone & prior confirmed booking (email + Contacts V4 phone->contactId)
    resetManagedWixAppAuthForTests();
    const wixSettle = createWixMockRouter({
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-a4', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: {
        orders: [
          wingmanOrder('ord-self-email', { contactId: 'contact-alt-self-email', email: 'ref.a4+second@gmail.com', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-self-phone', { contactId: 'contact-alt-self-phone', email: 'throwaway@example.com', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-returning-buyer', { contactId: 'contact-returning-pilot', email: 'returning@pilots.test', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-returning-phone-buyer', { contactId: 'contact-burner-phone-buyer', email: 'burner.phone@pilots.test', phone: '052-888-7777', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
          wingmanOrder('ord-legit-friend', { contactId: 'contact-legit-friend', email: 'brandnew@pilots.test', phone: '054-123-4567', ref: 'contact-ref-a4', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T11:00:00.000Z' }),
        ],
        metadata: { hasNext: false },
      },
      loyaltyAccount: null,
      contactsQuery: (c) => ({ contacts: c.rawBody?.includes('+972528887777') ? [{ id: 'contact-prior-phone-owner' }] : [] }),
      contactById: (c) => {
        if (c.pathname.endsWith('/contact-ref-a4')) return { contact: { primaryInfo: { email: 'refa4@gmail.com', phone: '+972501112222' } } };
        if (c.pathname.endsWith('/contact-alt-self-phone')) return { contact: { primaryInfo: { email: 'throwaway@example.com', phone: '050-111-2222' } } };
        return jsonResponse({}, 404);
      },
      extendedBookings: (c) => {
        const hit = ['contact-returning-pilot', 'returning@pilots.test', 'contact-prior-phone-owner'].some((k) => c.rawBody?.includes(k));
        return { extendedBookings: hit ? [makeExtendedBooking({ id: 'bk-prior-october', startDate: '2026-10-05T10:00:00.000Z', endDate: '2026-10-05T11:00:00.000Z' })] : [] };
      },
      giftCardsCreate: { giftCard: { id: 'gc-legit-1', code: 'GC-LEGIT-1' } },
    });

    const settleRes = await settleEligibleWingmanReferrals({ now: NOW });
    expect(settleRes).toMatchObject({ inspectedCount: 5, issuedCount: 1, skippedCount: 4 });
    expect(wixSettle.bodiesFor<{ idempotencyKey: string }>(/\/gift-cards\/v1\/gift-cards$/, 'POST').map((b) => b.idempotencyKey)).toEqual(['referral-gc:ord-legit-friend']);
    const bkBodies = wixSettle.callsFor('/extended-bookings/query').map((c) => c.rawBody ?? '');
    expect(bkBodies.length).toBeGreaterThan(0);
    expect(bkBodies.every((raw) => !raw.includes('booking.contactDetails.phone'))).toBe(true);
    expect(bkBodies.some((raw) => raw.includes('booking.contactDetails.contactId') && raw.includes('contact-prior-phone-owner'))).toBe(true);
  });

  it('Audit #3, #6 & Finding #5/#17 regressions: signup bonus stays locked, Jan 1 rollover resets annual cap, read cache bounds fan-out, zero-usage short-circuits, >50 batching, and Contacts 500 isolates failure', async () => {
    stubManagedWixEnv({ [WIX_LOYALTY_REFERRAL_SECRET_ENV]: REFERRAL_SECRET });

    // 1. Signup bonus alone stays locked
    createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-su', contactId: 'c-su', balance: 50, earned: 50 }),
      loyaltyTransactions: [{ id: 't-su', transactionType: 'EARN', amount: 50, description: 'Welcome bonus', createdDate: '2026-11-10T10:00:00Z' }],
      extendedBookings: [],
      pricingPlanOrders: [],
    });
    expect(await getMemberWingmanReferralStatus({ memberId: 'm-su', contactId: 'c-su', now: NOW })).toMatchObject({ unlocked: false, referralCode: null });

    // 2. Jan 1, 2027 rollover: 180d lookback prevents Dec re-mint while resetting 2027 annual cap
    resetManagedWixAppAuthForTests();
    const jan1Now = new Date('2027-01-01T12:00:00.000Z');
    const jan1Wix = createWixMockRouter({
      giftCardsQuery: {
        giftCards: Array.from({ length: WINGMAN_ANNUAL_CAP }, (_, i) => ({
          id: `gc-2026-${i}`, createdDate: i === 0 ? '2026-12-29T10:00:00Z' : '2026-08-01T10:00:00Z',
          notificationInfo: { personalizedMessage: `Reward [wingman-gc:${i === 0 ? 'ord-dec-settled' : `ord-2026-${i}`}] [ref:ref-jan1]` },
        })),
        pagingMetadata: { hasNext: false },
      },
      couponsQuery: { coupons: [{ id: 'cpn-jan1-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: {
        orders: [
          wingmanOrder('ord-dec-settled', { contactId: 'friend-dec-1', ref: 'ref-jan1', purchasedDate: '2026-12-28T10:00:00.000Z', endDate: '2026-12-28T11:00:00.000Z' }),
          wingmanOrder('ord-dec-new', { contactId: 'friend-dec-2', ref: 'ref-jan1', purchasedDate: '2026-12-30T10:00:00.000Z', endDate: '2026-12-30T11:00:00.000Z' }),
        ],
        metadata: { hasNext: false },
      },
      loyaltyAccount: null,
      contactById: jsonResponse({}, 404),
      extendedBookings: [],
      giftCardsCreate: { giftCard: { id: 'gc-2027-1', code: 'GC-2027-1' } },
    });
    const jan1Res = await settleEligibleWingmanReferrals({ now: jan1Now });
    expect(jan1Res.issuedCount).toBe(1);
    expect(jan1Res.issued[0]?.orderId).toBe('ord-dec-new');
    expect(jan1Wix.bodiesFor<{ idempotencyKey: string }>(/\/gift-cards\/v1\/gift-cards$/, 'POST').map((b) => b.idempotencyKey)).toEqual(['referral-gc:ord-dec-new']);
    const expectedLookbackIso = `${new Date(jan1Now.getTime() - 180 * 86_400_000).toISOString().slice(0, 10)}T00:00:00.000Z`;
    expect((jan1Wix.bodiesFor<{ query: { filter: unknown } }>('/gift-cards/v1/gift-cards/query')[0])?.query.filter).toEqual({ createdDate: { $gte: expectedLookbackIso } });
    expect((jan1Wix.bodiesFor<{ search: { filter: unknown } }>('/ecom/v1/orders/search')[0])?.search.filter).toEqual({
      paymentStatus: { $eq: 'PAID' }, 'appliedDiscounts.coupon.id': { $hasSome: ['cpn-jan1-used'] }, createdDate: { $gte: expectedLookbackIso },
    });

    // 3. 60s read cache across repeat dashboard loads
    resetLoyaltyTestCaches();
    const cacheWix = createWixMockRouter({
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-cache-used', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: [], metadata: { hasNext: false } },
      referrals: { referringCustomer: { id: 'rc-1', contactId: 'c-cache', referralCode: 'AbCdEf123456' } },
    });
    const snap = unlockedSnapshot('acc-cache');
    await getMemberWingmanReferralStatus({ memberId: 'm-c1', contactId: 'c-cache', snapshot: snap, now: NOW });
    await getMemberWingmanReferralStatus({ memberId: 'm-c1', contactId: 'c-cache', snapshot: snap, now: NOW });
    expect(cacheWix.callsFor('/gift-cards/v1/gift-cards/query')).toHaveLength(1);
    expect(cacheWix.callsFor('/ecom/v1/orders/search')).toHaveLength(1);

    // 4. Short-circuits eCom orders when 0 Wingman coupons redeemed
    resetLoyaltyTestCaches();
    const zeroWix = createWixMockRouter({
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-unused-1', numberOfUsages: 0 }, { id: 'cpn-unused-2', numberOfUsages: 0 }], totalResults: 2 },
      ordersSearch: { orders: [], metadata: { hasNext: false } },
    });
    expect(await settleEligibleWingmanReferrals({ now: NOW })).toEqual({ inspectedCount: 0, issuedCount: 0, skippedCount: 0, failedCount: 0, issued: [], failed: [] });
    expect(zeroWix.callsFor('/ecom/v1/orders/search')).toHaveLength(0);

    // 5. Batches 52 redeemed coupons into [50, 2] + Finding #17 newest-first sort & dateCreated cutoff
    resetManagedWixAppAuthForTests();
    const batchWix = createWixMockRouter({
      couponsQuery: {
        coupons: [...Array.from({ length: 52 }, (_, i) => ({ id: `cpn-used-${i + 1}`, numberOfUsages: 1 })), ...Array.from({ length: 10 }, (_, i) => ({ id: `cpn-idle-${i + 1}`, numberOfUsages: 0 }))],
        totalResults: 62,
      },
      ordersSearch: { orders: [{ id: 'ord-shared-dup', paymentStatus: 'PAID' }], metadata: { hasNext: false } },
    });
    const sinceIso = '2026-06-01T00:00:00.000Z';
    expect(await searchUsedWingmanPaidOrders(mkReferralErr, { strict: true, sinceIso })).toHaveLength(1);
    expect(batchWix.bodiesFor<{ search: { filter: { 'appliedDiscounts.coupon.id': { $hasSome: string[] } } } }>('/ecom/v1/orders/search').map((b) => b.search.filter['appliedDiscounts.coupon.id'].$hasSome.length)).toEqual([50, 2]);
    const cpnQuery = batchWix.bodiesFor<{ query: { filter: string; sort: string } }>('/stores/v2/coupons/query')[0]!.query;
    expect(JSON.parse(cpnQuery.sort)).toEqual([{ dateCreated: 'desc' }]);
    expect(JSON.parse(cpnQuery.filter)).toEqual({ 'specification.name': { $contains: 'Wingman ref:' }, dateCreated: { $gte: Date.parse(sinceIso) - 90 * 86_400_000 } });

    // 6. Finding #5: Contacts V4 500 during settle fails isolated order without minting Gift Card, and Coupons V2 503 fails closed
    resetManagedWixAppAuthForTests();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const c500Wix = createWixMockRouter({
      giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
      couponsQuery: { coupons: [{ id: 'cpn-500', numberOfUsages: 1 }], totalResults: 1 },
      ordersSearch: { orders: [wingmanOrder('ord-contact-500', { contactId: 'friend-500', ref: 'ref-500', purchasedDate: '2026-11-10T10:00:00.000Z', endDate: '2026-11-12T10:00:00.000Z' })], metadata: { hasNext: false } },
      loyaltyAccount: null,
      contactById: jsonResponse({ error: 'contacts outage' }, 500),
      giftCardsCreate: { giftCard: { id: 'should-not-mint', code: 'BAD' } },
    });
    expect(await settleEligibleWingmanReferrals({ now: NOW })).toMatchObject({
      issuedCount: 0, failedCount: 1, failed: [{ orderId: 'ord-contact-500', referrerContactId: 'ref-500', status: 500 }],
    });
    expect(c500Wix.callsFor(/\/gift-cards\/v1\/gift-cards$/, 'POST')).toHaveLength(0);

    createWixMockRouter({ couponsQuery: jsonResponse({ error: 'coupons down' }, 503) });
    await expect(queryUsedWingmanCouponIds(mkReferralErr, { strict: true })).rejects.toMatchObject({ status: 503 });
  });
});

describe('lib/wix/loyalty-referral-email (sendWingmanGiftCardEmail)', () => {
  it('skips when unconfigured/blank, sends escaped HTML + plain-text SendGrid email, and fails soft without leaking PII on 500', async () => {
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    vi.stubEnv('SENDGRID_API_KEY', '');
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'captain@pilots.test', recipientName: 'Avi', code: 'GC-1234', amountIls: 100, friendOrderId: 'ord-1' })).toBe(false);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-unit-tests');
    expect(await sendWingmanGiftCardEmail({ recipientEmail: '   ', code: 'GC-1234', amountIls: 100, friendOrderId: 'ord-1' })).toBe(false);
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'captain@pilots.test', code: '   ', amountIls: 100, friendOrderId: 'ord-1' })).toBe(false);
    expect(noopFetch).not.toHaveBeenCalled();

    vi.stubEnv('SENDGRID_FROM_EMAIL', 'ops@simdream.co.il');
    const wix = createWixMockRouter({ routes: [{ match: 'api.sendgrid.com', handle: new Response(null, { status: 202 }) }] });
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', recipientName: 'Avi <Captain> & Co', code: 'GC-SAFE-9999', amountIls: 100, friendOrderId: 'ord-ref-42' })).toBe(true);
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-NO-NAME', amountIls: 100, friendOrderId: 'ord-ref-43' })).toBe(true);

    const payloads = wix.bodiesFor<{ personalizations: unknown; from: unknown; subject: string; content: Array<{ type: string; value: string }> }>('api.sendgrid.com');
    expect(payloads[0]).toMatchObject({ personalizations: [{ to: [{ email: 'pilot@example.test' }] }], from: { email: 'ops@simdream.co.il' }, subject: 'Your ₪100 SimDream Crew Club Wingman Gift Card' });
    const text1 = payloads[0]!.content.find((c) => c.type === 'text/plain')?.value ?? '';
    const html1 = payloads[0]!.content.find((c) => c.type === 'text/html')?.value ?? '';
    expect(text1).toContain('Hi Avi <Captain> & Co,');
    expect(text1).toContain('GC-SAFE-9999');
    expect(html1).toContain('Hi Avi &lt;Captain&gt; &amp; Co,');
    expect(html1).not.toContain('<Captain>');
    expect(html1).toContain('GC-SAFE-9999');
    expect(payloads[1]!.content.find((c) => c.type === 'text/plain')?.value).toContain('Hi Captain,');

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('upstream failure', { status: 500 })));
    expect(await sendWingmanGiftCardEmail({ recipientEmail: 'pilot@example.test', code: 'GC-FAIL-500', amountIls: 100, friendOrderId: 'ord-ref-44' })).toBe(false);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(errSpy.mock.calls)).not.toContain('GC-FAIL-500');
    expect(JSON.stringify(errSpy.mock.calls)).not.toContain('pilot@example.test');
  });
});

describe('lib/wix/loyalty-health (runWixLoyaltyHealthCheck)', () => {
  it('handles missing creds/OAuth fail, passes 8 probes with 401 refresh and zero secret leaks, and flags 403/500/PAUSED', async () => {
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');
    vi.stubEnv('WIX_LOYALTY_ENABLED', 'true');
    const noCreds = await runWixLoyaltyHealthCheck(NOW);
    expect(noCreds).toMatchObject({ ok: false, checkedAt: NOW.toISOString(), config: expect.objectContaining({ managedAppCredsPresent: false }) });
    expect(Object.values(noCreds.probes).every((p) => !p.ok && p.status === null)).toBe(true);

    stubManagedWixEnv();
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'bad_client' }, 401)));
    const oauthFail = await runWixLoyaltyHealthCheck(NOW);
    expect(oauthFail.ok).toBe(false);
    expect(oauthFail.probes.loyaltyProgram).toMatchObject({ ok: false, status: 401 });

    // Healthy 8/8 with 401 refresh on accounts
    const lowEntropyCron = 'test-cron-secret-0000000000000000';
    const lowEntropyToken = 'test-oauth-access-token-0000';
    stubManagedWixEnv({ WIX_LOYALTY_ENABLED: 'true', WIX_LOYALTY_CRON_SECRET: lowEntropyCron, SENDGRID_API_KEY: 'SG.test-key-for-unit-tests' });
    let accountsCalls = 0;
    healthRouter({
      oauthToken: lowEntropyToken,
      loyaltyAccount: () => (++accountsCalls === 1 ? jsonResponse({ error: 'expired' }, 401) : { loyaltyAccounts: [] }),
    });
    const healthy = await runWixLoyaltyHealthCheck(NOW);
    expect(healthy.ok).toBe(true);
    expect(healthy.config).toMatchObject({ loyaltyEnabled: true, cronSecretConfigured: true, sendgridConfigured: true, managedAppCredsPresent: true });
    expect(healthy.probes.loyaltyProgram).toEqual({ ok: true, status: 200, programStatus: 'ACTIVE', programName: 'SimDream Crew Club' });
    for (const k of ['loyaltyAccounts', 'loyaltyRewards', 'contacts', 'giftCards', 'ecomOrders', 'pricingPlans', 'bookingsReader'] as const) {
      expect(healthy.probes[k]).toEqual({ ok: true, status: 200 });
    }
    expect(accountsCalls).toBe(2);
    const serialized = JSON.stringify(healthy);
    for (const secret of [lowEntropyCron, lowEntropyToken, 'managed-client-secret', 'SG.test-key-for-unit-tests']) {
      expect(serialized).not.toContain(secret);
    }

    // Degraded probes (403/500) leak zero raw upstream bodies
    resetManagedWixAppAuthForTests();
    healthRouter({
      oauthToken: lowEntropyToken,
      loyaltyRewards: jsonResponse({ error: 'rewards-forbidden' }, 403),
      giftCardsQuery: jsonResponse({ error: 'forbidden-raw-body' }, 403),
      ordersSearch: jsonResponse({ error: 'internal-raw-body' }, 500),
    });
    const degraded = await runWixLoyaltyHealthCheck(NOW);
    expect(degraded.ok).toBe(false);
    expect(degraded.probes.loyaltyRewards).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
    expect(degraded.probes.giftCards).toEqual({ ok: false, status: 403, detail: 'HTTP 403' });
    expect(degraded.probes.ecomOrders).toEqual({ ok: false, status: 500, detail: 'HTTP 500' });
    for (const leaked of ['rewards-forbidden', 'forbidden-raw-body', 'internal-raw-body']) expect(JSON.stringify(degraded)).not.toContain(leaked);

    // PAUSED program -> ok: false
    resetManagedWixAppAuthForTests();
    healthRouter({ loyaltyProgram: { loyaltyProgram: { name: 'SimDream Flight Credits', status: 'PAUSED', pointDefinition: { customName: 'Flight Credits' } } } });
    const paused = await runWixLoyaltyHealthCheck(NOW);
    expect(paused.probes.loyaltyProgram).toEqual({ ok: true, status: 200, programStatus: 'PAUSED', programName: 'SimDream Flight Credits' });
    expect(paused.ok).toBe(false);
  });
});

describe('components/crew-club/MemberLedgerList & stripInternalLedgerTags', () => {
  it('strips internal tags cleanly and renders empty state, sanitized rows, fallback labels, and 8-row cap', () => {
    expect(stripInternalLedgerTags('Crew Club checkout hold (pkg-captain-60 2026-11-15) [hold:abc12345]')).toBe('Crew Club checkout hold (pkg-captain-60 2026-11-15)');
    expect(stripInternalLedgerTags('Hold release [HOLD-RELEASE:abc12345] [wingman-gc:ord-9] [ref:contact-7]')).toBe('Hold release');
    expect(stripInternalLedgerTags('  [hold:only-tag]  ')).toBe('');
    expect(stripInternalLedgerTags('Boeing 737 MAX flight (60m) [LLBG-LOWI]')).toBe('Boeing 737 MAX flight (60m) [LLBG-LOWI]');

    const emptyHtml = renderToStaticMarkup(React.createElement(MemberLedgerList, { transactions: [], language: 'en' }));
    expect(emptyHtml).toContain('data-crew-club-ledger-empty');
    expect(emptyHtml.replace(/<[^>]+>/g, '')).toContain(CREW_CLUB_PHASE2_COPY.en.ledger.empty);

    const transactions = [
      { id: 'tx-1', type: 'EARN' as const, amountIls: 120, description: 'Captain 60m flight [wingman-gc:ord-1] [ref:c-1]', createdAt: '2026-11-10T10:00:00.000Z' },
      { id: 'tx-2', type: 'REDEEM' as const, amountIls: 60, description: 'Crew Club checkout hold [hold:deadbeef]', createdAt: '2026-11-09T10:00:00.000Z' },
      { id: 'tx-3', type: 'ADJUST' as const, amountIls: 60, description: '[hold-release:deadbeef]', createdAt: '2026-11-08T10:00:00.000Z' },
      ...Array.from({ length: 7 }, (_, i) => ({ id: `tx-extra-${i}`, type: 'EARN' as const, amountIls: 30, description: `Flight ${i + 4}`, createdAt: `2026-10-0${i + 1}T10:00:00.000Z` })),
    ];
    const html = renderToStaticMarkup(React.createElement(MemberLedgerList, { transactions, language: 'he' }));
    const plain = html.replace(/<[^>]+>/g, '');
    for (const tag of ['[wingman-gc:', '[ref:', '[hold:', '[hold-release:']) expect(html).not.toContain(tag);
    for (const text of ['Captain 60m flight', 'Crew Club checkout hold', CREW_CLUB_PHASE2_COPY_HE.ledger.typeAdjust, '+120 נק׳', '-60 נק׳']) expect(plain).toContain(text);
    expect(html.match(/data-crew-club-ledger-row/g)).toHaveLength(8);
  });
});

describe('Burn Path #3 Off-Peak Upgrades (claim, pricing provider, settlement, client)', () => {
  it('allows upgradeId (u) on fixed-shekel loyalty claims with c+i and rejects it on birthday/prepaid/percent/unknown claims', async () => {
    const keys = await birthdayClaimIdentityKeys(PILOT_CONTACT, REFERRAL_SECRET);
    const token = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15',
      discountIls: 160, holdId: 'hold-upg-1', upgradeId: 'offpeak_plus_30m', identityKeys: keys, secret: REFERRAL_SECRET, now: NOW,
    });
    expect(await verifyPromotionClaim(token, REFERRAL_SECRET, NOW)).toMatchObject({
      promoKind: 'loyalty', packageId: 'pkg-ultimate-90', discountIls: 160, holdId: 'hold-upg-1', upgradeId: 'offpeak_plus_30m', discountPercent: 0,
    });

    const exp = Math.floor(NOW.getTime() / 1_000) + 600;
    const base = { v: 1, p: 'pkg-ultimate-90', s: ULTIMATE_90_SERVICE_ID, f: '2026-11-15', e: exp, i: keys };
    for (const payload of [
      { ...base, b: '11-15', k: 'birthday', d: 15, u: 'offpeak_plus_30m' },
      { ...base, k: 'prepaid', d: 0, u: 'extra_jumpseat' },
      { ...base, k: 'loyalty', d: 10, u: 'offpeak_module' },
      { ...base, k: 'loyalty', c: 160, u: 'made_up_upgrade' },
    ]) {
      expect(await verifyPromotionClaim(await signRawClaimPayload(payload, REFERRAL_SECRET), REFERRAL_SECRET, NOW)).toBeNull();
    }
  });

  it.each([
    { label: 'offpeak_plus_30m off-peak 90m', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 160, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: true, discountIls: 160 } },
    { label: 'offpeak_plus_30m peak rejected', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 160, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 850, discountApplied: false } },
    { label: 'offpeak_plus_30m wrong pkg rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 160, upgradeId: 'offpeak_plus_30m' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'extra_jumpseat peak with addon', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 90, upgradeId: 'extra_jumpseat' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] }], expected: { calculatedPrice: 600, discountApplied: true, discountIls: 90 } },
    { label: 'extra_jumpseat without addon rejected (Bug #5)', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 90, upgradeId: 'extra_jumpseat' as const, bookedAddOns: undefined, expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'offpeak_module off-peak with native addon', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_NATIVE_ADDON_ENTRIES['addon-cold-dark']!.id }], expected: { calculatedPrice: 490, discountApplied: true, discountIls: 200 } },
    { label: 'offpeak_module wrong addon rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-15', startDate: '2026-11-15T11:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] }], expected: { calculatedPrice: 690, discountApplied: false } },
    { label: 'offpeak_module peak rejected', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_SERVICE_ID, flightDate: '2026-11-18', startDate: '2026-11-18T19:00:00+02:00', discountIls: 200, upgradeId: 'offpeak_module' as const, bookedAddOns: [{ id: WIX_ADDON_PRODUCT_IDS['addon-cold-dark'] }], expected: { calculatedPrice: 690, discountApplied: false } },
  ])('prices Burn Path #3 upgrade: $label', async ({ packageId, serviceId, flightDate, startDate, discountIls, upgradeId, bookedAddOns, expected }) => {
    const claim = await issueWixLoyaltyPricingClaimToken({
      packageId, serviceId, flightDate, discountIls, holdId: `h-${upgradeId}`, upgradeId, identityContacts: [PILOT_CONTACT], config: CONFIG, now: NOW,
    });
    const decision = await calculateWixBookingPrice(
      { bookedEntity: { slot: { serviceId, startDate } }, ...(bookedAddOns ? { bookedAddOns } : {}), additionalFields: [{ id: CLAIM_FIELD_ID, value: claim.token }], contactDetails: PILOT_CONTACT },
      { config: CONFIG, now: NOW }
    );
    expect(decision).toEqual({ ok: true, birthdayApplied: false, discountPercent: 0, promoKind: 'loyalty', ...expected });
  });

  it('reverseOrderLoyalty restores 900 points for offpeak_plus_30m and requestWixLoyaltyPricingClaim parses upgrade response', async () => {
    stubManagedWixEnv();
    const keys = await birthdayClaimIdentityKeys(PILOT_CONTACT, REFERRAL_SECRET);
    const upgradeToken = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, flightDate: '2026-11-15',
      discountIls: 160, holdId: 'hold-upg-rev', upgradeId: 'offpeak_plus_30m', identityKeys: keys, secret: REFERRAL_SECRET,
      now: new Date(NOW.getTime() - 3_600_000), ttlSeconds: 60,
    });
    expect((await verifyPromotionClaimForSettlement(upgradeToken, REFERRAL_SECRET))?.upgradeId).toBe('offpeak_plus_30m');

    const wix = createWixMockRouter({
      loyaltyAccount: makeLoyaltyAccount({ id: 'acc-upg', contactId: 'contact-upg', revision: 1, balance: 40 }),
      loyaltyTransactions: [],
      adjustPoints: (c) => ({ account: { id: 'acc-upg', revision: 2, points: { balance: 40 + (c.body as { amount: number }).amount } } }),
    });
    expect(
      await reverseOrderLoyalty(
        makeOrderEvent({ orderId: 'ord-upg-cancelled-1', eventType: 'order_canceled', contactId: 'contact-upg', lineItems: [{ packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_SERVICE_ID, quantity: 1, priceIls: 690, claimToken: upgradeToken }] }),
        { claimSecret: REFERRAL_SECRET, now: NOW }
      )
    ).toEqual({ action: 'reversed', restoredIls: 900, revokedIls: 0, newBalanceIls: 940 });
    expect(wix.bodiesFor<{ amount: number }>('/adjust-points').map((b) => b.amount)).toEqual([900]);

    let sentBody: Record<string, unknown> | undefined;
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return jsonResponse({ applied: true, fieldId: CLAIM_FIELD_ID, token: 'signed.upgrade.token', discountIls: 160, creditsChargedIls: 110, upgradeId: 'offpeak_plus_30m', remainingBalanceIls: 90 });
    }));
    const result = await requestWixLoyaltyPricingClaim(
      { packageId: 'pkg-ultimate-90', flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'offpeak_plus_30m', pilotEmail: 'Pilot@Example.COM', pilotPhone: '050-1234567' },
      'member-access-token',
      'Fallback error'
    );
    expect(sentBody).toEqual({ packageId: 'pkg-ultimate-90', flightDate: '2026-11-15', startTime: '11:00', upgradeId: 'offpeak_plus_30m', email: 'pilot@example.com', phone: '050-1234567' });
    expect(sentBody).not.toHaveProperty('redeemIls');
    expect(result).toEqual({ fieldId: CLAIM_FIELD_ID, token: 'signed.upgrade.token', discountIls: 160, creditsChargedIls: 110, upgradeId: 'offpeak_plus_30m', remainingBalanceIls: 90 });
  });
});

describe('lib/loyalty/phase2-copy (all 7 locales & fallback)', () => {
  const LOCALES: Language[] = ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de'];

  it('ships complete, non-empty strings for all 7 locales, maps 409 error codes cleanly, and falls back to en', () => {
    const enKeys = collectStrings(CREW_CLUB_PHASE2_COPY.en).map(([path]) => path);
    expect(enKeys.length).toBeGreaterThan(20);

    for (const locale of LOCALES) {
      const copy = resolveNamespaceCopy('crew-club-phase2', locale);
      const entries = collectStrings(copy);
      expect(entries.map(([path]) => path)).toEqual(enKeys);
      for (const [path, text] of entries) expect(text.trim().length, `${locale}.${path}`).toBeGreaterThan(0);
      expect(copy.referralDashboard.pendingLabel).toContain('{count}');
      expect(copy.referralDashboard.pendingLabel).toContain('{amount}');
      const claim = copy.referralClaim;
      expect(resolveReferralClaim409Message('self-referral', claim)).toBe(claim.errorSelfReferral);
      expect(resolveReferralClaim409Message('existing-customer', claim)).toBe(claim.errorExistingCustomer);
      expect(resolveReferralClaim409Message('annual-cap', claim)).toBe(claim.errorAnnualCap);
      expect(resolveReferralClaim409Message('unknown', claim)).toBe(claim.errorSelfOrExisting);
      expect(resolveReferralClaim409Message(undefined, claim)).toBe(claim.errorSelfOrExisting);
      expect(new Set([claim.errorSelfReferral, claim.errorExistingCustomer, claim.errorAnnualCap]).size).toBe(3);
    }
    expect(resolveNamespaceCopy('crew-club-phase2', 'xx' as Language)).toBe(CREW_CLUB_PHASE2_COPY.en);
  });
});
