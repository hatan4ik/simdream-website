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
import {
  verifyPromotionClaimForSettlement,
  type VerifiedPromotionClaim,
} from './birthday-pricing-claim';
import { hasWixBookingsReaderCredentials, queryWixExtendedBookings } from './bookings-reader';
import {
  packageIdForWixService,
  subscriptionPassIdForWixPlan,
  WIX_ADDON_PRODUCT_IDS,
  WIX_GIFT_CARD_PRODUCT_ID,
} from './catalog';
import {
  adjustWixLoyaltyPoints,
  computeCrewClubRankState,
  formatTaggedLoyaltyDescription,
  getOrCreateWixLoyaltyAccountByContactId,
  getWixLoyaltyAccountByContactId,
} from './loyalty';
import { extractResolvedHoldIds } from './loyalty-hold-reconcile';
import { fetchMember24mRankHistory } from './loyalty-rank-history';
import type { WixOrderWebhookEvent, WixOrderWebhookLineItem } from './loyalty-webhooks';

const MINIMUM_CLAIM_SECRET_BYTES = 32;
const NON_BOOKING_CATALOG_IDS: ReadonlySet<string> = new Set([
  WIX_GIFT_CARD_PRODUCT_ID,
  ...Object.values(WIX_ADDON_PRODUCT_IDS),
]);

const numericLike = z.union([z.number(), z.string()]);
const bookingServiceSchema = z
  .object({
    booking: z
      .object({
        id: z.string().optional(),
        bookedEntity: z
          .object({
            slot: z.object({ serviceId: z.string().optional() }).loose().optional(),
            planOrderId: z.string().optional(),
          })
          .loose()
          .optional(),
        paymentDetails: z
          .object({
            state: z.string().optional(),
            planOrderId: z.string().optional(),
            wixPayDetails: z.object({ orderId: z.string().optional() }).loose().optional(),
            balance: z
              .object({
                finalPrice: z.object({ amount: numericLike.optional() }).loose().optional(),
              })
              .loose()
              .optional(),
          })
          .loose()
          .optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

interface ResolvedBookingSettlementInfo {
  serviceId?: string;
  paidWithPlan: boolean;
}

export interface LoyaltySettlementOptions {
  claimSecret?: string;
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

function hasUsableClaimSecret(secret: string | undefined): secret is string {
  return Boolean(secret && new TextEncoder().encode(secret).byteLength >= MINIMUM_CLAIM_SECRET_BYTES);
}

async function extractVerifiedLineItemClaims(
  event: WixOrderWebhookEvent,
  claimSecret: string | undefined
): Promise<VerifiedPromotionClaim[]> {
  if (!hasUsableClaimSecret(claimSecret)) return [];
  const claims: VerifiedPromotionClaim[] = [];
  for (const item of event.lineItems) {
    if (!item.claimToken) continue;
    const verified = await verifyPromotionClaimForSettlement(item.claimToken, claimSecret);
    if (verified) claims.push(verified);
  }
  return claims;
}

function resolveEligiblePlanPass(serviceId: string | undefined): SubscriptionPass | undefined {
  if (!serviceId) return undefined;
  const passId = subscriptionPassIdForWixPlan(serviceId);
  if (passId) {
    return SUBSCRIPTION_PASSES.find((candidate) => candidate.id === passId);
  }
  return SUBSCRIPTION_PASSES.find((candidate) => candidate.id === serviceId);
}

function isBookingPaidWithPlan(booking: NonNullable<z.infer<typeof bookingServiceSchema>['booking']>): boolean {
  if (booking.bookedEntity?.planOrderId?.trim()) return true;
  if (booking.paymentDetails?.state?.trim().toUpperCase() === 'PAID_WITH_PLAN') return true;
  if (booking.paymentDetails?.planOrderId?.trim() && !booking.paymentDetails.wixPayDetails?.orderId?.trim()) return true;
  const finalAmount = booking.paymentDetails?.balance?.finalPrice?.amount;
  if (finalAmount !== undefined) {
    const num = typeof finalAmount === 'number' ? finalAmount : Number(String(finalAmount).trim());
    if (Number.isFinite(num) && num === 0) return true;
  }
  return false;
}

async function resolveBookingServiceIds(bookingIds: readonly string[]): Promise<Map<string, ResolvedBookingSettlementInfo>> {
  const uniqueIds = [...new Set(bookingIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0 || !hasWixBookingsReaderCredentials()) return new Map();

  const resolved = new Map<string, ResolvedBookingSettlementInfo>();
  for (let i = 0; i < uniqueIds.length; i += 100) {
    const chunk = uniqueIds.slice(i, i + 100);
    const { extendedBookings } = await queryWixExtendedBookings({ 'booking.id': { $in: chunk } }, 100, 1);
    for (const raw of extendedBookings) {
      const parsed = bookingServiceSchema.safeParse(raw);
      const booking = parsed.success ? parsed.data.booking : undefined;
      const id = booking?.id?.trim();
      if (!id || !booking) continue;
      const serviceId = booking.bookedEntity?.slot?.serviceId?.trim();
      resolved.set(id, {
        ...(serviceId ? { serviceId } : {}),
        paidWithPlan: isBookingPaidWithPlan(booking),
      });
    }
  }
  return resolved;
}

/**
 * Settles a paid Wix eCommerce order against SimDream Crew Club:
 * - Recognizes loyalty redemption holds (`settled-hold`, zero earn).
 * - Enforces strict No Double Discounts (0 earn on birthday/prepaid claims, coupons, or any discount).
 * - Credits full-price eligible single-flight packages using live 24m Crew Rank & 90-day 2× window.
 * - Credits full-price eligible Flight Track / Pricing Plan orders at flat 1.0× (1 Flight Credit per ₪1 paid).
 */
export async function settlePaidOrderLoyalty(
  event: WixOrderWebhookEvent,
  options: LoyaltySettlementOptions = {}
): Promise<LoyaltyPaidSettlementResult> {
  const contactId = event.contactId?.trim();
  if (!contactId) return { action: 'ignored-no-contact', earnedIls: 0 };

  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret);
  const loyaltyClaim = verifiedClaims.find((claim) => claim.promoKind === 'loyalty');
  if (loyaltyClaim) {
    return {
      action: 'settled-hold',
      earnedIls: 0,
      ...(loyaltyClaim.holdId ? { holdId: loyaltyClaim.holdId } : {}),
      ...(loyaltyClaim.discountIls !== undefined ? { discountIls: loyaltyClaim.discountIls } : {}),
    };
  }

  const hasOtherPromotionClaim = verifiedClaims.length > 0;
  if (hasOtherPromotionClaim || event.hasAnyDiscount || event.appliedCouponCodes.length > 0 || event.orderTotalIls === 0) {
    return { action: 'ineligible-discounted', earnedIls: 0 };
  }

  const eligibleFlightItems: Array<{ item: WixOrderWebhookLineItem; pkg: SimulatorPackage }> = [];
  const eligiblePlanItems: Array<{ item: WixOrderWebhookLineItem; pass: SubscriptionPass }> = [];
  const unresolvedBookingItems: Array<{ item: WixOrderWebhookLineItem; candidateBookingId: string }> = [];

  for (const item of event.lineItems) {
    const resolvedPackageId = item.packageId ?? (item.serviceId ? packageIdForWixService(item.serviceId) : null);
    const pkg = resolvedPackageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === resolvedPackageId) : undefined;
    if (pkg) {
      if (isEligibleLoyaltyPackage(pkg.id)) eligibleFlightItems.push({ item, pkg });
      continue;
    }

    const pass = resolveEligiblePlanPass(item.serviceId);
    if (pass) {
      eligiblePlanItems.push({ item, pass });
      continue;
    }

    const rawId = item.serviceId?.trim();
    if (rawId && !NON_BOOKING_CATALOG_IDS.has(rawId)) {
      unresolvedBookingItems.push({ item, candidateBookingId: rawId });
    }
  }

  if (unresolvedBookingItems.length > 0) {
    const bookingServiceMap = await resolveBookingServiceIds(
      unresolvedBookingItems.map((entry) => entry.candidateBookingId)
    );
    for (const { item, candidateBookingId } of unresolvedBookingItems) {
      const bookingInfo = bookingServiceMap.get(candidateBookingId);
      if (bookingInfo?.paidWithPlan) {
        return { action: 'ineligible-discounted', earnedIls: 0 };
      }
      const realServiceId = bookingInfo?.serviceId;
      const resolvedPackageId = realServiceId ? packageIdForWixService(realServiceId) : null;
      const pkg = resolvedPackageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === resolvedPackageId) : undefined;
      if (pkg && isEligibleLoyaltyPackage(pkg.id)) {
        eligibleFlightItems.push({ item, pkg });
      }
    }
  }

  if (eligibleFlightItems.length === 0 && eligiblePlanItems.length === 0) {
    return { action: 'ineligible-package', earnedIls: 0 };
  }

  const now = options.now ?? new Date();
  const [account, history] =
    eligibleFlightItems.length > 0
      ? await Promise.all([
          getOrCreateWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 }),
          fetchMember24mRankHistory(contactId, now, {
            strict: true,
            ...(event.memberId?.trim() ? { memberId: event.memberId.trim() } : {}),
          }),
        ])
      : [await getOrCreateWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 }), null];

  const orderTag = `[order:${event.orderId}]`;
  let earnedIls = 0;
  const earnedIds: string[] = [];

  if (eligibleFlightItems.length > 0 && history) {
    const priorTransactions = account.transactions.filter((tx) => !tx.description.includes(orderTag));
    const rankState = computeCrewClubRankState(priorTransactions, history, now);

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
    const perPlanEarn = calculatePlanOrderCreditsEarn({
      paidAmountIls: pass.priceIls,
      hasAnyDiscountApplied: false,
    });
    if (perPlanEarn > 0) {
      earnedIls += perPlanEarn * item.quantity;
      earnedIds.push(pass.id);
    }
  }

  if (earnedIls <= 0) {
    return { action: 'zero-earn', earnedIls: 0 };
  }

  const summary = [...new Set(earnedIds)].join(', ');
  const earnLabel =
    eligibleFlightItems.length > 0 && eligiblePlanItems.length > 0
      ? 'Crew Club earn'
      : eligiblePlanItems.length > 0
        ? 'Crew Club plan earn'
        : 'Crew Club flight earn';

  const adjusted = await adjustWixLoyaltyPoints({
    accountId: account.accountId,
    amount: earnedIls,
    description: formatTaggedLoyaltyDescription(`${earnLabel} (${summary})`, orderTag),
    idempotencyKey: `earn:${event.orderId}`,
    mode: 'earn',
  });

  return {
    action: 'earned',
    earnedIls,
    newBalanceIls: adjusted.newBalanceIls,
    accountId: account.accountId,
  };
}

/**
 * Reverses loyalty ledger effects when an order is canceled or refunded:
 * - Restores spent fixed-shekel loyalty credits (`idempotencyKey: restore:<orderId>`),
 *   tagging `[hold-release:<holdId>]` so hold reconciliation never double-refunds them.
 * - Revokes previously earned credits up to current balance (`idempotencyKey: revoke:<orderId>`).
 */
export async function reverseOrderLoyalty(
  event: WixOrderWebhookEvent,
  options: LoyaltySettlementOptions = {}
): Promise<LoyaltyReverseSettlementResult> {
  const contactId = event.contactId?.trim();
  if (!contactId) return { action: 'ignored-no-contact', restoredIls: 0, revokedIls: 0 };

  const account = await getWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 });
  if (!account) return { action: 'ignored-no-account', restoredIls: 0, revokedIls: 0 };

  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret);
  const resolvedHoldIds = extractResolvedHoldIds(account.transactions);
  const loyaltyClaims = verifiedClaims.filter(
    (claim) => claim.promoKind === 'loyalty' && (!claim.holdId || !resolvedHoldIds.has(claim.holdId.trim()))
  );
  const spendToRestore = loyaltyClaims
    .filter((claim) => (claim.discountIls ?? 0) > 0)
    .reduce((sum, claim) => {
      if (claim.holdId) {
        const holdTag = `[hold:${claim.holdId}]`;
        const holdTx = account.transactions.find(
          (tx) => tx.amountIls < 0 && tx.description.includes(holdTag)
        );
        if (holdTx) return sum + Math.abs(holdTx.amountIls);
      }
      if (claim.upgradeId) {
        const spec = OFFPEAK_UPGRADES.find((item) => item.id === claim.upgradeId);
        return sum + (spec ? spec.creditsCostIls : 0);
      }
      return sum + pointsRequiredForDirectRedeemIls(claim.discountIls ?? 0);
    }, 0);
  const loyaltyHoldIds = [
    ...new Set(loyaltyClaims.map((claim) => claim.holdId?.trim()).filter((id): id is string => Boolean(id))),
  ];

  let currentBalance = account.balanceIls;
  let currentRevision = account.revision;
  let restoredIls = 0;
  let revokedIls = 0;

  const restoreTag = `[restore:${event.orderId}]`;
  const alreadyRestored = account.transactions.some((tx) => tx.description.includes(restoreTag));
  if (spendToRestore > 0 && !alreadyRestored) {
    const holdReleaseTags = loyaltyHoldIds.map((holdId) => `[hold-release:${holdId}]`).join(' ');
    const restoreTags = holdReleaseTags ? `${restoreTag} ${holdReleaseTags}` : restoreTag;
    const restored = await adjustWixLoyaltyPoints({
      accountId: account.accountId,
      amount: spendToRestore,
      description: formatTaggedLoyaltyDescription('Crew Club order reversal restore', restoreTags),
      idempotencyKey: `restore:${event.orderId}`,
      ...(currentRevision !== undefined ? { revision: currentRevision } : {}),
    });
    restoredIls = spendToRestore;
    currentBalance = restored.newBalanceIls;
    if (restored.revision !== undefined) currentRevision = restored.revision;
  }

  const orderTag = `[order:${event.orderId}]`;
  const revokeTag = `[revoke:${event.orderId}]`;
  const alreadyRevoked = account.transactions.some((tx) => tx.description.includes(revokeTag));
  const earnedTx = account.transactions.find((tx) => tx.amountIls > 0 && tx.description.includes(orderTag));
  if (earnedTx && !alreadyRevoked && currentBalance > 0) {
    const revokeAmount = Math.min(earnedTx.amountIls, currentBalance);
    if (revokeAmount > 0) {
      const revoked = await adjustWixLoyaltyPoints({
        accountId: account.accountId,
        amount: -revokeAmount,
        description: formatTaggedLoyaltyDescription('Crew Club order reversal revoke', revokeTag),
        idempotencyKey: `revoke:${event.orderId}`,
        ...(currentRevision !== undefined ? { revision: currentRevision } : {}),
      });
      revokedIls = revokeAmount;
      currentBalance = revoked.newBalanceIls;
    }
  }

  return {
    action: 'reversed',
    restoredIls,
    revokedIls,
    newBalanceIls: currentBalance,
  };
}
