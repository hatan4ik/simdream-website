import 'server-only';

import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_PASSES, type SubscriptionPass } from '@/lib/data/subscription-passes';
import {
  calculateFlightCreditsEarn,
  calculatePlanOrderCreditsEarn,
  isEligibleLoyaltyPackage,
  OFFPEAK_UPGRADES,
} from '@/lib/loyalty/loyalty-rules';
import type { SimulatorPackage } from '@/types';
import {
  verifyPromotionClaimForSettlement,
  type VerifiedPromotionClaim,
} from './birthday-pricing-claim';
import { packageIdForWixService, subscriptionPassIdForWixPlan } from './catalog';
import {
  adjustWixLoyaltyPoints,
  computeCrewClubRankState,
  getOrCreateWixLoyaltyAccountByContactId,
  getWixLoyaltyAccountByContactId,
} from './loyalty';
import { fetchMember24mRankHistory } from './loyalty-rank-history';
import type { WixOrderWebhookEvent, WixOrderWebhookLineItem } from './loyalty-webhooks';

const MINIMUM_CLAIM_SECRET_BYTES = 32;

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
  if (hasOtherPromotionClaim || event.hasAnyDiscount || event.appliedCouponCodes.length > 0) {
    return { action: 'ineligible-discounted', earnedIls: 0 };
  }

  const eligibleFlightItems: Array<{ item: WixOrderWebhookLineItem; pkg: SimulatorPackage }> = [];
  const eligiblePlanItems: Array<{ item: WixOrderWebhookLineItem; pass: SubscriptionPass }> = [];

  for (const item of event.lineItems) {
    const resolvedPackageId = item.packageId ?? (item.serviceId ? packageIdForWixService(item.serviceId) : null);
    const pkg = resolvedPackageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === resolvedPackageId) : undefined;
    if (pkg && isEligibleLoyaltyPackage(pkg.id)) {
      eligibleFlightItems.push({ item, pkg });
      continue;
    }

    const pass = resolveEligiblePlanPass(item.serviceId);
    if (pass) {
      eligiblePlanItems.push({ item, pass });
    }
  }

  if (eligibleFlightItems.length === 0 && eligiblePlanItems.length === 0) {
    return { action: 'ineligible-package', earnedIls: 0 };
  }

  const now = options.now ?? new Date();
  const [account, history] =
    eligibleFlightItems.length > 0
      ? await Promise.all([
          getOrCreateWixLoyaltyAccountByContactId(contactId),
          fetchMember24mRankHistory(contactId, now),
        ])
      : [await getOrCreateWixLoyaltyAccountByContactId(contactId), null];

  const orderTag = `[order:${event.orderId}]`;
  let earnedIls = 0;
  const earnedIds: string[] = [];

  if (eligibleFlightItems.length > 0 && history) {
    const priorTransactions = account.transactions.filter((tx) => !tx.description.includes(orderTag));
    const rankState = computeCrewClubRankState(priorTransactions, history, now);

    for (const { item, pkg } of eligibleFlightItems) {
      const perFlightEarn = calculateFlightCreditsEarn({
        packageId: pkg.id,
        paidDurationMinutes: pkg.durationMinutes,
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
    description: `${earnLabel} (${summary}) [order:${event.orderId}]`,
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
 * - Restores spent fixed-shekel loyalty credits (`idempotencyKey: restore:<orderId>`).
 * - Revokes previously earned credits up to current balance (`idempotencyKey: revoke:<orderId>`).
 */
export async function reverseOrderLoyalty(
  event: WixOrderWebhookEvent,
  options: LoyaltySettlementOptions = {}
): Promise<LoyaltyReverseSettlementResult> {
  const contactId = event.contactId?.trim();
  if (!contactId) return { action: 'ignored-no-contact', restoredIls: 0, revokedIls: 0 };

  const account = await getWixLoyaltyAccountByContactId(contactId);
  if (!account) return { action: 'ignored-no-account', restoredIls: 0, revokedIls: 0 };

  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret);
  const spendToRestore = verifiedClaims
    .filter((claim) => claim.promoKind === 'loyalty' && (claim.discountIls ?? 0) > 0)
    .reduce((sum, claim) => {
      if (claim.upgradeId) {
        const spec = OFFPEAK_UPGRADES.find((item) => item.id === claim.upgradeId);
        return sum + (spec ? spec.creditsCostIls : 0);
      }
      return sum + (claim.discountIls ?? 0);
    }, 0);

  let currentBalance = account.balanceIls;
  let currentRevision = account.revision;
  let restoredIls = 0;
  let revokedIls = 0;

  const restoreTag = `[restore:${event.orderId}]`;
  const alreadyRestored = account.transactions.some((tx) => tx.description.includes(restoreTag));
  if (spendToRestore > 0 && !alreadyRestored) {
    const restored = await adjustWixLoyaltyPoints({
      accountId: account.accountId,
      amount: spendToRestore,
      description: `Crew Club order reversal restore ${restoreTag}`,
      idempotencyKey: `restore:${event.orderId}`,
      ...(currentRevision ? { revision: currentRevision } : {}),
    });
    restoredIls = spendToRestore;
    currentBalance = restored.newBalanceIls;
    if (restored.revision) currentRevision = restored.revision;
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
        description: `Crew Club order reversal revoke ${revokeTag}`,
        idempotencyKey: `revoke:${event.orderId}`,
        ...(currentRevision ? { revision: currentRevision } : {}),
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
