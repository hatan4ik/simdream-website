import { SignJWT } from 'jose';
import { WINGMAN_ANNUAL_CAP } from '@/lib/loyalty/loyalty-rules';
import { issuePromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import type { WixBirthdayPricingProviderConfig } from '@/lib/wix/birthday-pricing-server';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import type { WixLoyaltyAccountSummary, WixLoyaltyTransaction } from '@/lib/wix/loyalty';
import { formatLoyaltyHoldDescription, reconcileExpiredLoyaltyHolds } from '@/lib/wix/loyalty-hold-reconcile';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import {
  createWixMockRouter,
  jsonResponse,
  makeLoyaltyAccount,
  resetLoyaltyTestCaches,
  stubManagedWixEnv,
  type WixMockRouterConfig,
} from './wix-mock-harness';

const LOYALTY_CAPTAIN_60_SERVICE_ID = wixServiceIdFor('pkg-captain-60')!;

export const LOYALTY_CLAIM_FIELD_ID = '11111111-2222-4333-8444-555555555555';
export const LOYALTY_DEFAULT_CLAIM_SECRET = 'crew-club-settlement-hmac-secret-at-least-32-bytes-long';
export const LOYALTY_DEFAULT_APP_ID = '66666666-7777-4888-9999-aaaaaaaaaaaa';

export const BIRTHDAY_TEST_SECRET = 'birthday-pricing-secret-that-is-longer-than-thirty-two-bytes';

export const BIRTHDAY_TEST_CONFIG: WixBirthdayPricingProviderConfig = {
  claimFieldId: LOYALTY_CLAIM_FIELD_ID,
  claimSecret: BIRTHDAY_TEST_SECRET,
  providerAppId: LOYALTY_DEFAULT_APP_ID,
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\ntest-pricing-provider-key\n-----END PUBLIC KEY-----',
};

export function makePricingProviderEnv(
  overrides: Partial<{
    enabled: string;
    claimFieldId: string;
    claimSecret: string;
    providerAppId: string;
    providerPublicKey: string;
  }> = {}
): Record<string, string> {
  return {
    WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED: overrides.enabled ?? 'true',
    WIX_BIRTHDAY_CLAIM_FIELD_ID: overrides.claimFieldId ?? LOYALTY_CLAIM_FIELD_ID,
    WIX_BIRTHDAY_CLAIM_SECRET: overrides.claimSecret ?? BIRTHDAY_TEST_SECRET,
    WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID: overrides.providerAppId ?? LOYALTY_DEFAULT_APP_ID,
    WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY:
      overrides.providerPublicKey ?? BIRTHDAY_TEST_CONFIG.providerPublicKey,
  };
}

export async function mkLoyaltyClaim(opts: {
  holdId?: string;
  discountIls?: number;
  packageId?: string;
  serviceId?: string;
  flightDate?: string;
  startTime?: string;
  upgradeId?: 'extra_jumpseat' | 'offpeak_plus_30m' | 'offpeak_module';
  identityKeys?: string[];
  secret?: string;
  now?: Date;
  ttlSeconds?: number;
}): Promise<string> {
  return issuePromotionClaim({
    promoKind: 'loyalty',
    packageId: opts.packageId ?? 'pkg-captain-60',
    serviceId: opts.serviceId ?? LOYALTY_CAPTAIN_60_SERVICE_ID,
    flightDate: opts.flightDate ?? '2026-11-20',
    ...(opts.startTime ? { startTime: opts.startTime } : {}),
    discountIls: opts.discountIls ?? 150,
    ...(opts.holdId ? { holdId: opts.holdId } : {}),
    ...(opts.upgradeId ? { upgradeId: opts.upgradeId } : {}),
    identityKeys: opts.identityKeys ?? ['e:pilot@example.com'],
    secret: opts.secret ?? LOYALTY_DEFAULT_CLAIM_SECRET,
    now: opts.now ?? new Date('2026-01-01T00:00:00Z'),
    ttlSeconds: opts.ttlSeconds ?? 60,
  });
}

export async function mkBirthdayClaim(opts: {
  packageId?: string;
  serviceId?: string;
  flightDate?: string;
  month?: number;
  day?: number;
  discountPercent?: Parameters<typeof issuePromotionClaim>[0]['discountPercent'];
  identityKeys?: string[];
  secret?: string;
  now?: Date;
  ttlSeconds?: number;
} = {}): Promise<string> {
  return issuePromotionClaim({
    promoKind: 'birthday',
    packageId: opts.packageId ?? 'pkg-captain-60',
    serviceId: opts.serviceId ?? LOYALTY_CAPTAIN_60_SERVICE_ID,
    flightDate: opts.flightDate ?? '2026-11-20',
    birthdayMonth: opts.month ?? 11,
    birthdayDay: opts.day ?? 20,
    ...(opts.discountPercent ? { discountPercent: opts.discountPercent } : {}),
    identityKeys: opts.identityKeys ?? ['e:pilot@example.com'],
    secret: opts.secret ?? LOYALTY_DEFAULT_CLAIM_SECRET,
    now: opts.now ?? new Date('2026-11-15T12:00:00.000Z'),
    ...(opts.ttlSeconds ? { ttlSeconds: opts.ttlSeconds } : {}),
  });
}

export async function signOrderWebhook(
  payload: Record<string, unknown>,
  privateKey: CryptoKey,
  options: {
    wrapData?: boolean;
    aud?: string;
    iss?: string;
    iat?: number | null;
    exp?: number | null;
    nowSec?: number;
  } = {}
): Promise<string> {
  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1_000);
  const body = options.wrapData === false ? payload : { data: payload };
  const jwt = new SignJWT(body)
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setAudience(options.aud ?? LOYALTY_DEFAULT_APP_ID)
    .setIssuer(options.iss ?? 'wix.com');
  if (options.iat !== null) jwt.setIssuedAt(options.iat ?? nowSec - 5);
  if (options.exp !== null) jwt.setExpirationTime(options.exp ?? nowSec + 300);
  return jwt.sign(privateKey);
}

export function wingmanOrder(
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
): Record<string, unknown> {
  return {
    id,
    status: opts.status ?? 'APPROVED',
    paymentStatus: opts.paymentStatus ?? 'PAID',
    buyerInfo: { contactId: opts.contactId ?? `friend-${id}`, ...(opts.email ? { email: opts.email } : {}) },
    ...(opts.phone ? { billingInfo: { contactDetails: { phone: opts.phone } } } : {}),
    ...(opts.ref !== null ? { coupon: { name: `Wingman ref:${opts.ref ?? 'ref-valid'}` } } : {}),
    ...(opts.purchasedDate ? { purchasedDate: opts.purchasedDate } : {}),
    lineItems: opts.lineItems ?? [
      { serviceId: opts.serviceId ?? LOYALTY_CAPTAIN_60_SERVICE_ID, ...(opts.endDate ? { slot: { endDate: opts.endDate } } : {}) },
    ],
    ...opts.extra,
  };
}

export function unlockedSnapshot(accountId: string) {
  return {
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
  };
}

export function healthRouter(overrides: WixMockRouterConfig = {}) {
  return createWixMockRouter({
    loyaltyProgram: { loyaltyProgram: { status: 'ACTIVE', name: 'SimDream Crew Club', pointDefinition: { customName: 'Flight Credits' } } },
    loyaltyAccount: [],
    loyaltyRewards: { rewards: [] },
    contactsQuery: [],
    giftCardsQuery: [],
    ordersSearch: [],
    pricingPlanOrders: [],
    extendedBookings: [],
    couponsQuery: { coupons: [] },
    cmsQuery: { dataItems: [] },
    ...overrides,
  });
}

export function holdAccount(
  accountId: string,
  balanceIls: number,
  transactions: WixLoyaltyTransaction[],
  opts: { contactId?: string; revision?: string; lastActivityAt?: string; totalEarnedIls?: number; now?: Date } = {}
): WixLoyaltyAccountSummary {
  return {
    accountId,
    contactId: opts.contactId ?? `contact-${accountId}`,
    balanceIls,
    totalEarnedIls: opts.totalEarnedIls ?? 500,
    ...(opts.revision ? { revision: opts.revision } : {}),
    lastActivityAt: opts.lastActivityAt ?? transactions[0]?.createdAt ?? (opts.now ?? new Date('2026-11-15T12:00:00.000Z')).toISOString(),
    transactions,
  };
}

export function holdTx(id: string, pkg: string, date: string, holdId: string, amountIls: number, createdAt: string): WixLoyaltyTransaction {
  return { id, type: 'ADJUST', amountIls, description: formatLoyaltyHoldDescription(pkg, date, holdId), createdAt };
}

export function mountSettlement(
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
      const body = c.body as { amount?: number };
      if (body.amount !== undefined) balance = Math.max(0, balance + Number(body.amount));
      revision += 1;
      return { account: { id: accId, revision, points: { balance } } };
    },
    ...options.extra,
  });
}

export async function expectedGcTag(reqId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(reqId));
  const hex = Array.from(new Uint8Array(digest).slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
  return `[gc-conv:${hex}]`;
}

export const LOYALTY_MOCK_REWARDS = {
  rewards: [
    { id: 'rwd-inactive', active: false, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } } },
    { id: 'rwd-flight-200', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'bookings' }, fixedAmount: { amount: 200 } } },
    { id: 'rwd-plan-800', active: true, type: 'COUPON_REWARD', couponReward: { scope: { namespace: 'pricingPlans' }, fixedAmount: { configsByTier: [{ amount: 800 }] } } },
  ],
};

export function mountCouponConvert(overrides: WixMockRouterConfig = {}, accOverrides: Parameters<typeof makeLoyaltyAccount>[0] = {}) {
  resetLoyaltyTestCaches();
  stubManagedWixEnv();
  return createWixMockRouter({
    loyaltyAccount: makeLoyaltyAccount({ id: 'acc-fc', contactId: 'c-fc', revision: '5', tier: { name: 'Fleet Captain' }, balance: 2500, ...accOverrides }),
    loyaltyTransactions: [],
    loyaltyMyCoupons: { loyaltyCoupons: [] },
    loyaltyCouponsQuery: [],
    loyaltyRewards: LOYALTY_MOCK_REWARDS,
    loyaltyRedeemCoupon: { coupon: { id: 'lcpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200A' } } },
    loyaltyCouponsCreate: { coupon: { id: 'lcpn-200', status: 'ACTIVE', couponReference: { code: 'WIX-FLT200A' } } },
    ...overrides,
  });
}

export function mountGiftCardConvert(overrides: WixMockRouterConfig = {}, accOverrides: Parameters<typeof makeLoyaltyAccount>[0] = {}) {
  resetManagedWixAppAuthForTests();
  stubManagedWixEnv();
  const id = String(accOverrides.id ?? 'acc-gc');
  const rev = Number(accOverrides.revision ?? 1);
  return createWixMockRouter({
    loyaltyAccount: makeLoyaltyAccount({ id, contactId: 'c-gc', revision: rev, balance: 2500, ...accOverrides }),
    loyaltyTransactions: [],
    adjustPoints: { account: { id, revision: rev + 1, points: { balance: 300 } } },
    giftCardsCreate: { giftCard: { id: 'gc-id-1', code: 'WIX-CARD-4321' } },
    giftCardSendEmail: { ok: true },
    ...overrides,
  });
}

export function capLedgerRows(
  refId: string,
  count = WINGMAN_ANNUAL_CAP,
  settledAt = '2026-08-01T10:00:00Z',
  prefix = 'ord-cap'
) {
  return Array.from({ length: count }, (_, i) => ({
    id: `ledger-${refId}-${i}`,
    data: {
      instrumentKind: 'WINGMAN_REFERRAL',
      status: 'PAYOUT_SENT',
      referrerContactId: refId,
      orderId: `${prefix}-${i}`,
      payoutGiftCardId: `gc-${prefix}-${i}`,
      settledAt: { $date: settledAt },
    },
  }));
}

export function capGiftCards(refId: string, count = WINGMAN_ANNUAL_CAP, extra: Record<string, unknown> = {}, prefix = 'ord-cap') {
  return Array.from({ length: count }, (_, i) => ({
    id: `gc-${prefix}-${i}`,
    createdDate: '2026-08-01T10:00:00Z',
    ...extra,
    notificationInfo: { personalizedMessage: `Reward [wingman-gc:${prefix}-${i}] [ref:${refId}]` },
  }));
}

export function mountWingmanSettlement(overrides: WixMockRouterConfig = {}, env?: Record<string, string>) {
  resetLoyaltyTestCaches();
  stubManagedWixEnv(env);
  let gcIdx = 0;
  return createWixMockRouter({
    giftCardsQuery: { giftCards: [], pagingMetadata: { hasNext: false } },
    giftCardsGet: [],
    couponsQuery: { coupons: [{ id: 'cpn-used-1', numberOfUsages: 1 }], totalResults: 1 },
    ordersSearch: { orders: [], metadata: { hasNext: false } },
    loyaltyAccount: null,
    contactById: jsonResponse({}, 404),
    extendedBookings: [],
    giftCardsCreate: () => ({ giftCard: { id: `gc-new-${++gcIdx}`, code: `GC-NEW-${gcIdx}` } }),
    ...overrides,
  });
}

export async function mountHoldReconcile(opts: {
  id: string;
  bal: number;
  rev?: string;
  contactId?: string;
  env?: Record<string, string>;
  bookings: Array<Record<string, unknown>>;
  txs: WixLoyaltyTransaction[];
  now: Date;
  extraRouter?: WixMockRouterConfig;
}) {
  resetManagedWixAppAuthForTests();
  stubManagedWixEnv(opts.env);
  const wix = createWixMockRouter({
    extendedBookings: opts.bookings,
    adjustPoints: (c) => {
      const body = c.body as { amount?: number; balance?: number; revision?: number };
      const nextBal = typeof body.balance === 'number' ? body.balance : opts.bal + Number(body.amount ?? 0);
      return { account: { id: opts.id, revision: Number(body.revision ?? opts.rev ?? 1) + 1, points: { balance: nextBal } } };
    },
    ...opts.extraRouter,
  });
  const res = await reconcileExpiredLoyaltyHolds(holdAccount(opts.id, opts.bal, opts.txs, { ...(opts.rev ? { revision: opts.rev } : {}), ...(opts.contactId ? { contactId: opts.contactId } : {}), now: opts.now }), opts.now);
  return { res, wix };
}

export async function resetLoyaltyTestCachesDynamic(): Promise<void> {
  const [auth, coupon, ref, contacts, promoContacts] = await Promise.all([
    import('@/lib/wix/managed-app-auth'),
    import('@/lib/wix/loyalty-coupon-convert'),
    import('@/lib/wix/loyalty-referral'),
    import('@/lib/wix/loyalty-referral-contacts'),
    import('@/lib/wix/promo-traceability-contacts'),
  ]);
  auth.resetManagedWixAppAuthForTests();
  coupon.resetLoyaltyRewardCacheForTests();
  coupon.resetLoyaltyCouponIdempotencyForTests();
  ref.resetWingmanReferralReadCacheForTests();
  contacts.resetWingmanContactLabelCacheForTests();
  promoContacts.resetPromoTraceabilityCachesForTests();
}
