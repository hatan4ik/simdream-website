import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_PASSES, type SubscriptionPass } from '@/lib/data/subscription-passes';
import {
  calculateFlightCreditsEarn,
  calculatePlanOrderCreditsEarn,
  isEligibleLoyaltyPackage,
  OFFPEAK_UPGRADES,
  pointsRequiredForDirectRedeemIls,
} from '@/lib/loyalty/loyalty-rules';
import type { SimulatorPackage } from '@/types';
import { findClaimFieldValue } from './birthday-coupon-validation';
import { verifyPromotionClaimForSettlement, type VerifiedPromotionClaim } from './birthday-pricing-claim';
import { hasWixBookingsReaderCredentials, queryWixExtendedBookings } from './bookings-reader';
import { packageIdForWixService, subscriptionPassIdForWixPlan, WIX_ADDON_PRODUCT_IDS, WIX_GIFT_CARD_PRODUCT_ID } from './catalog';
import {
  adjustWixLoyaltyPoints,
  computeCrewClubRankState,
  formatTaggedLoyaltyDescription,
  getOrCreateWixLoyaltyAccountByContactId,
  getWixLoyaltyAccountByContactId,
  WixLoyaltyUpstreamError,
} from './loyalty';
import { ensureWixLoyaltyAccountRevision, extractResolvedHoldIds } from './loyalty-hold-reconcile';
import { fetchMember24mRankHistory, isBookingPaidWithPlan } from './loyalty-rank-history';
import type { WixOrderWebhookEvent, WixOrderWebhookLineItem } from './loyalty-webhooks';

const MINIMUM_CLAIM_SECRET_BYTES = 32;
const NON_BOOKING_CATALOG_IDS: ReadonlySet<string> = new Set([WIX_GIFT_CARD_PRODUCT_ID, ...Object.values(WIX_ADDON_PRODUCT_IDS)]);

const numericLike = z.union([z.number(), z.string()]);
const moneyLike = z.union([numericLike, z.object({ amount: numericLike.optional() }).loose()]);
const bookingAdditionalFieldSchema = z.object({ id: z.string().optional(), _id: z.string().optional(), fieldId: z.string().optional(), key: z.string().optional(), value: z.string().optional() }).loose();
const bookingServiceSchema = z.object({
  booking: z.object({
    id: z.string().optional(),
    bookedEntity: z.object({ slot: z.object({ serviceId: z.string().optional() }).loose().optional(), planOrderId: z.string().optional() }).loose().optional(),
    additionalFields: z.array(bookingAdditionalFieldSchema).optional(),
    price: moneyLike.optional(),
    finalPrice: moneyLike.optional(),
    paymentDetails: z.object({
      state: z.string().optional(),
      planOrderId: z.string().optional(),
      wixPayDetails: z.object({ orderId: z.string().optional(), orderAmount: moneyLike.optional() }).loose().optional(),
      balance: z.object({ finalPrice: z.object({ amount: numericLike.optional() }).loose().optional() }).loose().optional(),
    }).loose().optional(),
  }).loose().optional(),
}).loose();

type BookingAdditionalFields = Array<z.infer<typeof bookingAdditionalFieldSchema>>;

interface ResolvedBookingSettlementInfo {
  serviceId?: string;
  paidWithPlan: boolean;
  paidPriceIls?: number;
  additionalFields?: BookingAdditionalFields;
}

export interface LoyaltySettlementOptions {
  claimSecret?: string;
  claimFieldId?: string;
  now?: Date;
}

export type LoyaltyPaidSettlementResult =
  | { action: 'ignored-no-contact'; earnedIls: 0 }
  | { action: 'settled-hold'; earnedIls: 0; holdId?: string; discountIls?: number }
  | { action: 'ineligible-discounted'; earnedIls: 0 }
  | { action: 'ineligible-package'; earnedIls: 0 }
  | { action: 'zero-earn'; earnedIls: 0 }
  | { action: 'earned'; earnedIls: number; newBalanceIls: number; accountId: string };

export type LoyaltyReverseSettlementResult =
  | { action: 'ignored-no-contact'; restoredIls: 0; revokedIls: 0 }
  | { action: 'ignored-no-account'; restoredIls: 0; revokedIls: 0 }
  | { action: 'reversed'; restoredIls: number; revokedIls: number; newBalanceIls: number };

const hasUsableClaimSecret = (secret: string | undefined): secret is string =>
  Boolean(secret && new TextEncoder().encode(secret).byteLength >= MINIMUM_CLAIM_SECRET_BYTES);

const settledHoldResult = (claim: VerifiedPromotionClaim): LoyaltyPaidSettlementResult => ({
  action: 'settled-hold',
  earnedIls: 0,
  ...(claim.holdId ? { holdId: claim.holdId } : {}),
  ...(claim.discountIls !== undefined ? { discountIls: claim.discountIls } : {}),
});

const resolveClaimFieldId = (options: LoyaltySettlementOptions): string | undefined =>
  options.claimFieldId?.trim() || process.env.WIX_BIRTHDAY_CLAIM_FIELD_ID?.trim() || undefined;

const resolveEligiblePlanPass = (serviceId: string | undefined): SubscriptionPass | undefined => {
  if (!serviceId) return undefined;
  const passId = subscriptionPassIdForWixPlan(serviceId);
  return SUBSCRIPTION_PASSES.find((candidate) => candidate.id === (passId ?? serviceId));
};

function parseNonNegativeMoney(value: z.infer<typeof moneyLike> | undefined): number | undefined {
  if (value === undefined) return undefined;
  const raw = typeof value === 'object' ? value.amount : value;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : undefined;
}

async function extractVerifiedLineItemClaims(event: WixOrderWebhookEvent, claimSecret: string | undefined): Promise<VerifiedPromotionClaim[]> {
  if (!hasUsableClaimSecret(claimSecret)) return [];
  const claims: VerifiedPromotionClaim[] = [];
  for (const item of event.lineItems) {
    if (!item.claimToken) continue;
    const verified = await verifyPromotionClaimForSettlement(item.claimToken, claimSecret);
    if (verified) claims.push(verified);
  }
  return claims;
}

async function extractVerifiedBookingClaim(
  additionalFields: BookingAdditionalFields | undefined,
  claimFieldId: string | undefined,
  claimSecret: string | undefined
): Promise<VerifiedPromotionClaim | null> {
  if (!additionalFields?.length || !hasUsableClaimSecret(claimSecret)) return null;
  if (claimFieldId) {
    const token = findClaimFieldValue(additionalFields, claimFieldId);
    return token ? verifyPromotionClaimForSettlement(token, claimSecret) : null;
  }
  for (const field of additionalFields) {
    const value = field.value?.trim();
    if (!value) continue;
    const verified = await verifyPromotionClaimForSettlement(value, claimSecret);
    if (verified) return verified;
  }
  return null;
}

function candidateBookingIdsFromLineItems(lineItems: readonly WixOrderWebhookLineItem[]): string[] {
  const ids: string[] = [];
  for (const item of lineItems) {
    const rawId = item.serviceId?.trim();
    if (!rawId || NON_BOOKING_CATALOG_IDS.has(rawId)) continue;
    if (item.packageId || packageIdForWixService(rawId) || resolveEligiblePlanPass(rawId)) continue;
    ids.push(rawId);
  }
  return ids;
}

async function resolveBookingServiceIds(bookingIds: readonly string[]): Promise<Map<string, ResolvedBookingSettlementInfo>> {
  const uniqueIds = [...new Set(bookingIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0 || !hasWixBookingsReaderCredentials()) return new Map();

  const resolved = new Map<string, ResolvedBookingSettlementInfo>();
  for (let i = 0; i < uniqueIds.length; i += 100) {
    const { extendedBookings } = await queryWixExtendedBookings({ 'booking.id': { $in: uniqueIds.slice(i, i + 100) } }, 100, 1);
    for (const raw of extendedBookings) {
      const parsed = bookingServiceSchema.safeParse(raw);
      const booking = parsed.success ? parsed.data.booking : undefined;
      const id = booking?.id?.trim();
      if (!id || !booking) continue;
      const serviceId = booking.bookedEntity?.slot?.serviceId?.trim();
      const paidPriceIls =
        parseNonNegativeMoney(booking.paymentDetails?.balance?.finalPrice) ??
        parseNonNegativeMoney(booking.paymentDetails?.wixPayDetails?.orderAmount) ??
        parseNonNegativeMoney(booking.finalPrice) ??
        parseNonNegativeMoney(booking.price);
      resolved.set(id, {
        ...(serviceId ? { serviceId } : {}),
        paidWithPlan: isBookingPaidWithPlan(booking),
        ...(paidPriceIls !== undefined ? { paidPriceIls } : {}),
        ...(booking.additionalFields?.length ? { additionalFields: booking.additionalFields } : {}),
      });
    }
  }
  return resolved;
}

async function adjustPointsOrSkip409(input: { accountId: string; amount: number; description: string; idempotencyKey: string; revision?: string }) {
  try {
    return await adjustWixLoyaltyPoints({ ...input, requireRevision: true });
  } catch (error) {
    if (error instanceof WixLoyaltyUpstreamError && error.status === 409) return null;
    throw error;
  }
}

/** Settles a paid Wix eCom order against Crew Club (holds, No Double Discounts, single flights, Flight Tracks). */
export async function settlePaidOrderLoyalty(event: WixOrderWebhookEvent, options: LoyaltySettlementOptions = {}): Promise<LoyaltyPaidSettlementResult> {
  const contactId = event.contactId?.trim();
  if (!contactId) return { action: 'ignored-no-contact', earnedIls: 0 };

  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret);
  const loyaltyClaim = verifiedClaims.find((claim) => claim.promoKind === 'loyalty');
  if (loyaltyClaim) return settledHoldResult(loyaltyClaim);
  if (verifiedClaims.length > 0 || event.hasAnyDiscount || event.appliedCouponCodes.length > 0 || event.orderTotalIls === 0) {
    return { action: 'ineligible-discounted', earnedIls: 0 };
  }

  const eligibleFlightItems: Array<{ item: WixOrderWebhookLineItem; pkg: SimulatorPackage }> = [];
  const eligiblePlanItems: Array<{ item: WixOrderWebhookLineItem; pass: SubscriptionPass }> = [];
  const unresolvedBookingItems: Array<{ item: WixOrderWebhookLineItem; candidateBookingId: string }> = [];

  for (const item of event.lineItems) {
    const resolvedPackageId = item.packageId ?? (item.serviceId ? packageIdForWixService(item.serviceId) : null);
    const pkg = resolvedPackageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === resolvedPackageId) : undefined;
    if (pkg) {
      if (isEligibleLoyaltyPackage(pkg.id)) {
        if (item.priceIls > 0 && item.priceIls < pkg.priceIls * item.quantity) return { action: 'ineligible-discounted', earnedIls: 0 };
        eligibleFlightItems.push({ item, pkg });
      }
      continue;
    }

    const pass = resolveEligiblePlanPass(item.serviceId);
    if (pass) {
      if (item.priceIls > 0 && item.priceIls < pass.priceIls * item.quantity) return { action: 'ineligible-discounted', earnedIls: 0 };
      eligiblePlanItems.push({ item, pass });
      continue;
    }

    const rawId = item.serviceId?.trim();
    if (rawId && !NON_BOOKING_CATALOG_IDS.has(rawId)) unresolvedBookingItems.push({ item, candidateBookingId: rawId });
  }

  if (unresolvedBookingItems.length > 0) {
    const bookingServiceMap = await resolveBookingServiceIds(unresolvedBookingItems.map((entry) => entry.candidateBookingId));
    const claimFieldId = resolveClaimFieldId(options);
    const bookingClaims: VerifiedPromotionClaim[] = [];
    for (const { candidateBookingId } of unresolvedBookingItems) {
      const claim = await extractVerifiedBookingClaim(bookingServiceMap.get(candidateBookingId)?.additionalFields, claimFieldId, options.claimSecret);
      if (claim) bookingClaims.push(claim);
    }
    const bookingLoyalty = bookingClaims.find((claim) => claim.promoKind === 'loyalty');
    if (bookingLoyalty) return settledHoldResult(bookingLoyalty);
    if (bookingClaims.length > 0) return { action: 'ineligible-discounted', earnedIls: 0 };

    for (const { item, candidateBookingId } of unresolvedBookingItems) {
      const bookingInfo = bookingServiceMap.get(candidateBookingId);
      if (bookingInfo?.paidWithPlan) return { action: 'ineligible-discounted', earnedIls: 0 };
      const resolvedPackageId = bookingInfo?.serviceId ? packageIdForWixService(bookingInfo.serviceId) : null;
      const pkg = resolvedPackageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === resolvedPackageId) : undefined;
      if (pkg && isEligibleLoyaltyPackage(pkg.id)) {
        const lineDiscounted = item.priceIls > 0 && item.priceIls < pkg.priceIls * item.quantity;
        const bookingDiscounted = bookingInfo?.paidPriceIls !== undefined && bookingInfo.paidPriceIls < pkg.priceIls;
        if (lineDiscounted || bookingDiscounted) return { action: 'ineligible-discounted', earnedIls: 0 };
        eligibleFlightItems.push({ item, pkg });
      }
    }
  }

  if (eligibleFlightItems.length === 0 && eligiblePlanItems.length === 0) return { action: 'ineligible-package', earnedIls: 0 };

  const now = options.now ?? new Date();
  const [account, history] =
    eligibleFlightItems.length > 0
      ? await Promise.all([
          getOrCreateWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 }),
          fetchMember24mRankHistory(contactId, now, { strict: true, ...(event.memberId?.trim() ? { memberId: event.memberId.trim() } : {}) }),
        ])
      : [await getOrCreateWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 }), null];

  const orderTag = `[order:${event.orderId}]`;
  let earnedIls = 0;
  const earnedIds: string[] = [];

  if (eligibleFlightItems.length > 0 && history) {
    const rankState = computeCrewClubRankState(account.transactions.filter((tx) => !tx.description.includes(orderTag)), history, now);
    for (const { item, pkg } of eligibleFlightItems) {
      const perFlightEarn = calculateFlightCreditsEarn({
        packageId: pkg.id,
        paidAmountIls: pkg.priceIls,
        rankId: rankState.rank.id,
        withinCurrencyWindow: rankState.withinCurrencyWindow,
        hasAnyDiscountApplied: false,
      });
      if (perFlightEarn > 0) {
        earnedIls += perFlightEarn * item.quantity;
        earnedIds.push(pkg.id);
      }
    }
  }

  for (const { item, pass } of eligiblePlanItems) {
    const perPlanEarn = calculatePlanOrderCreditsEarn({ paidAmountIls: pass.priceIls, hasAnyDiscountApplied: false });
    if (perPlanEarn > 0) {
      earnedIls += perPlanEarn * item.quantity;
      earnedIds.push(pass.id);
    }
  }

  if (earnedIls <= 0) return { action: 'zero-earn', earnedIls: 0 };

  const summary = [...new Set(earnedIds)].join(', ');
  const earnLabel =
    eligibleFlightItems.length > 0 && eligiblePlanItems.length > 0 ? 'Crew Club earn' : eligiblePlanItems.length > 0 ? 'Crew Club plan earn' : 'Crew Club flight earn';
  const adjusted = await adjustWixLoyaltyPoints({
    accountId: account.accountId,
    amount: earnedIls,
    description: formatTaggedLoyaltyDescription(`${earnLabel} (${summary})`, orderTag),
    idempotencyKey: `earn:${event.orderId}`,
    mode: 'earn',
  });
  return { action: 'earned', earnedIls, newBalanceIls: adjusted.newBalanceIls, accountId: account.accountId };
}

/** Reverses loyalty ledger effects on order cancel/refund (restores spent holds, revokes earned credits up to balance). */
export async function reverseOrderLoyalty(event: WixOrderWebhookEvent, options: LoyaltySettlementOptions = {}): Promise<LoyaltyReverseSettlementResult> {
  const contactId = event.contactId?.trim();
  if (!contactId) return { action: 'ignored-no-contact', restoredIls: 0, revokedIls: 0 };

  const account = await getWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 });
  if (!account) return { action: 'ignored-no-account', restoredIls: 0, revokedIls: 0 };

  let currentRevision = await ensureWixLoyaltyAccountRevision(account.accountId, account.revision);
  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret);
  if (verifiedClaims.length === 0 && hasUsableClaimSecret(options.claimSecret)) {
    const candidateIds = candidateBookingIdsFromLineItems(event.lineItems);
    if (candidateIds.length > 0) {
      const bookingMap = await resolveBookingServiceIds(candidateIds);
      const claimFieldId = resolveClaimFieldId(options);
      for (const info of bookingMap.values()) {
        const claim = await extractVerifiedBookingClaim(info.additionalFields, claimFieldId, options.claimSecret);
        if (claim) verifiedClaims.push(claim);
      }
    }
  }

  const resolvedHoldIds = extractResolvedHoldIds(account.transactions);
  const loyaltyClaims = verifiedClaims.filter(
    (claim) => claim.promoKind === 'loyalty' && (!claim.holdId || !resolvedHoldIds.has(claim.holdId.trim()))
  );
  const spendToRestore = loyaltyClaims
    .filter((claim) => (claim.discountIls ?? 0) > 0)
    .reduce((sum, claim) => {
      if (claim.holdId) {
        const holdTx = account.transactions.find((tx) => tx.amountIls < 0 && tx.description.includes(`[hold:${claim.holdId}]`));
        if (holdTx) return sum + Math.abs(holdTx.amountIls);
      }
      if (claim.upgradeId) {
        const spec = OFFPEAK_UPGRADES.find((item) => item.id === claim.upgradeId);
        return sum + (spec ? spec.creditsCostIls : 0);
      }
      return sum + pointsRequiredForDirectRedeemIls(claim.discountIls ?? 0);
    }, 0);
  const loyaltyHoldIds = [...new Set(loyaltyClaims.map((claim) => claim.holdId?.trim()).filter((id): id is string => Boolean(id)))];

  let currentBalance = account.balanceIls;
  let restoredIls = 0;
  let revokedIls = 0;

  const restoreTag = `[restore:${event.orderId}]`;
  if (spendToRestore > 0 && !account.transactions.some((tx) => tx.description.includes(restoreTag))) {
    const holdReleaseTags = loyaltyHoldIds.map((holdId) => `[hold-release:${holdId}]`).join(' ');
    const restored = await adjustPointsOrSkip409({ accountId: account.accountId, amount: spendToRestore, description: formatTaggedLoyaltyDescription('Crew Club order reversal restore', holdReleaseTags ? `${restoreTag} ${holdReleaseTags}` : restoreTag), idempotencyKey: `restore:${event.orderId}`, revision: currentRevision });
    if (!restored) return { action: 'reversed', restoredIls, revokedIls, newBalanceIls: currentBalance };
    restoredIls = spendToRestore;
    currentBalance = restored.newBalanceIls;
    if (restored.revision !== undefined) currentRevision = restored.revision;
  }

  const revokeTag = `[revoke:${event.orderId}]`;
  const earnedTx = account.transactions.find((tx) => tx.amountIls > 0 && tx.description.includes(`[order:${event.orderId}]`));
  if (earnedTx && !account.transactions.some((tx) => tx.description.includes(revokeTag)) && currentBalance > 0) {
    const revokeAmount = Math.min(earnedTx.amountIls, currentBalance);
    if (revokeAmount > 0) {
      const revoked = await adjustPointsOrSkip409({ accountId: account.accountId, amount: -revokeAmount, description: formatTaggedLoyaltyDescription('Crew Club order reversal revoke', revokeTag), idempotencyKey: `revoke:${event.orderId}`, revision: currentRevision });
      if (!revoked) return { action: 'reversed', restoredIls, revokedIls, newBalanceIls: currentBalance };
      revokedIls = revokeAmount;
      currentBalance = revoked.newBalanceIls;
    }
  }

  return { action: 'reversed', restoredIls, revokedIls, newBalanceIls: currentBalance };
}
