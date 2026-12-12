import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_PASSES, type SubscriptionPass, type SubscriptionPassId } from '@/lib/data/subscription-passes';
import { calculateFlightCreditsEarn, calculatePlanOrderCreditsEarn, isEligibleLoyaltyPackage, OFFPEAK_UPGRADES, pointsRequiredForDirectRedeemIls } from '@/lib/loyalty/loyalty-rules';
import type { SimulatorPackage } from '@/types';
import { findClaimFieldValue } from './birthday-coupon-validation';
import { verifyPromotionClaimForSettlement, type VerifiedPromotionClaim } from './birthday-pricing-claim';
import { hasWixBookingsReaderCredentials, queryWixExtendedBookings } from './bookings-reader';
import { packageIdForWixService, subscriptionPassIdForWixPlan, WIX_ADDON_PRODUCT_IDS, WIX_GIFT_CARD_PRODUCT_ID } from './catalog';
import { adjustWixLoyaltyPoints, computeCrewClubRankState, formatTaggedLoyaltyDescription, getOrCreateWixLoyaltyAccountByContactId, getWixLoyaltyAccountByContactId } from './loyalty';
import { ensureWixLoyaltyAccountRevision, extractResolvedHoldIds, recordSettledLoyaltyHold } from './loyalty-hold-reconcile';
import { fetchMember24mRankHistory, isBookingPaidWithPlan } from './loyalty-rank-history';
import type { WixOrderWebhookEvent, WixOrderWebhookLineItem } from './loyalty-webhooks';
import { listWixPlans, matchLiveWixPlan } from './plans';
import { recordOrderPaidTraceability, recordOrderReversedTraceability } from './promo-traceability-orders';

const MINIMUM_CLAIM_SECRET_BYTES = 32;
const NON_BOOKING_CATALOG_IDS: ReadonlySet<string> = new Set([WIX_GIFT_CARD_PRODUCT_ID, ...Object.values(WIX_ADDON_PRODUCT_IDS)]);
const STAGING_PASS_ID_BY_WIX_PLAN_ID: Readonly<Record<string, SubscriptionPassId>> = {
  '4aef54a4-c9bb-4355-9e39-087733a83fd2': 'flight-foundations-5x60', 'd8580735-1450-4a92-a483-9c22b8453d27': 'advanced-captain-5x90',
  '57c42cf1-dbc6-4924-aa3d-a675aa3b7f05': 'atpl-concepts-10x60', 'b8046da1-4ee0-4859-a54d-a0d66ef92b70': 'airline-readiness-10x90',
  'ab72ed1e-afee-4c33-982a-e0a09aa9c98a': 'pro-interview-3x90', 'db5603ee-daa2-40be-8e7f-a80ada04d55b': 'pro-interview-5x60',
};

const numericLike = z.union([z.number(), z.string()]);
const moneyLike = z.union([numericLike, z.object({ amount: numericLike.optional() }).loose()]);
const bookingAdditionalFieldSchema = z.object({ id: z.string().optional(), _id: z.string().optional(), fieldId: z.string().optional(), key: z.string().optional(), value: z.string().optional() }).loose();
const bookingServiceSchema = z.object({
  booking: z.object({
    id: z.string().optional(),
    bookedEntity: z.object({ slot: z.object({ serviceId: z.string().optional() }).loose().optional(), planOrderId: z.string().optional() }).loose().optional(),
    bookedAddOns: z.array(z.unknown()).optional(),
    additionalFields: z.array(bookingAdditionalFieldSchema).optional(),
    price: moneyLike.optional(), finalPrice: moneyLike.optional(),
    paymentDetails: z.object({
      state: z.string().optional(), planOrderId: z.string().optional(),
      wixPayDetails: z.object({ orderId: z.string().optional(), orderAmount: moneyLike.optional() }).loose().optional(),
      balance: z.object({ finalPrice: z.object({ amount: numericLike.optional() }).loose().optional() }).loose().optional(),
    }).loose().optional(),
  }).loose().optional(),
}).loose();

type BookingAdditionalFields = Array<z.infer<typeof bookingAdditionalFieldSchema>>;

interface ResolvedBookingSettlementInfo { serviceId?: string; paidWithPlan: boolean; paidPriceIls?: number; hasBookedAddOns?: boolean; additionalFields?: BookingAdditionalFields; }
interface LoyaltySettlementOptions { claimSecret?: string; claimFieldId?: string; now?: Date; }

type LoyaltyPaidSettlementResult =
  | { action: 'ignored-no-contact' | 'ineligible-discounted' | 'ineligible-package' | 'zero-earn'; earnedIls: 0 }
  | { action: 'settled-hold'; earnedIls: 0; holdId?: string; discountIls?: number }
  | { action: 'earned'; earnedIls: number; newBalanceIls: number; accountId: string };
type LoyaltyReverseSettlementResult =
  | { action: 'ignored-no-contact' | 'ignored-no-account'; restoredIls: 0; revokedIls: 0 }
  | { action: 'reversed'; restoredIls: number; revokedIls: number; newBalanceIls: number };

const hasUsableClaimSecret = (secret: string | undefined): secret is string =>
  Boolean(secret && new TextEncoder().encode(secret).byteLength >= MINIMUM_CLAIM_SECRET_BYTES);

const settledHoldResult = (claim: VerifiedPromotionClaim): LoyaltyPaidSettlementResult => ({
  action: 'settled-hold', earnedIls: 0,
  ...(claim.holdId ? { holdId: claim.holdId } : {}),
  ...(claim.discountIls !== undefined ? { discountIls: claim.discountIls } : {}),
});

const resolveClaimFieldId = (options: LoyaltySettlementOptions): string | undefined =>
  options.claimFieldId?.trim() || process.env.WIX_BIRTHDAY_CLAIM_FIELD_ID?.trim() || undefined;

const resolveEligiblePlanPass = (serviceId: string | undefined): SubscriptionPass | undefined => {
  const id = serviceId?.trim();
  if (!id) return undefined;
  const passId = subscriptionPassIdForWixPlan(id) ?? STAGING_PASS_ID_BY_WIX_PLAN_ID[id] ?? id;
  return SUBSCRIPTION_PASSES.find((candidate) => candidate.id === passId);
};

function isUnappliedLoyaltyClaim(
  claim: VerifiedPromotionClaim, paidPriceIls: number | undefined, pkg: SimulatorPackage | undefined, quantity = 1, hasBookedAddOns = false
): boolean {
  if (claim.promoKind !== 'loyalty' || claim.upgradeId || hasBookedAddOns || paidPriceIls === undefined) return false;
  const targetPkg = pkg ?? SIMULATOR_PACKAGES.find((candidate) => candidate.id === claim.packageId);
  if (!targetPkg) return false;
  const qty = Math.max(1, quantity);
  return paidPriceIls === targetPkg.priceIls * qty || paidPriceIls === (targetPkg.primeTimePriceIls ?? targetPkg.priceIls) * qty;
}

function parseNonNegativeMoney(value: z.infer<typeof moneyLike> | undefined): number | undefined {
  if (value === undefined) return undefined;
  const raw = typeof value === 'object' ? value.amount : value;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : undefined;
}

async function extractVerifiedLineItemClaims(event: WixOrderWebhookEvent, claimSecret: string | undefined, skipUnappliedLoyalty = false): Promise<VerifiedPromotionClaim[]> {
  if (!hasUsableClaimSecret(claimSecret)) return [];
  const claims: VerifiedPromotionClaim[] = [];
  for (const item of event.lineItems) {
    if (!item.claimToken) continue;
    const verified = await verifyPromotionClaimForSettlement(item.claimToken, claimSecret);
    if (!verified) continue;
    if (skipUnappliedLoyalty) {
      const pkgId = item.packageId ?? (item.serviceId ? packageIdForWixService(item.serviceId) : null);
      if (isUnappliedLoyaltyClaim(verified, item.priceIls, pkgId ? SIMULATOR_PACKAGES.find((c) => c.id === pkgId) : undefined, item.quantity)) continue;
    }
    claims.push(verified);
  }
  return claims;
}

async function extractVerifiedBookingClaim(
  additionalFields: BookingAdditionalFields | undefined, claimFieldId: string | undefined, claimSecret: string | undefined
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
        ...(booking.bookedAddOns?.length ? { hasBookedAddOns: true } : {}),
        ...(booking.additionalFields?.length ? { additionalFields: booking.additionalFields } : {}),
      });
    }
  }
  return resolved;
}

/** Settles a paid Wix eCom order against Crew Club (holds, No Double Discounts, single flights, Flight Tracks). */
export async function settlePaidOrderLoyalty(event: WixOrderWebhookEvent, options: LoyaltySettlementOptions = {}): Promise<LoyaltyPaidSettlementResult> {
  const now = options.now ?? new Date();
  const finalize = async (result: LoyaltyPaidSettlementResult, claims: readonly VerifiedPromotionClaim[] = [], bookingId?: string) => {
    await recordOrderPaidTraceability({ event, claims, ...(bookingId ? { bookingId } : {}), now });
    return result;
  };
  const contactId = event.contactId?.trim();
  if (!contactId) return finalize({ action: 'ignored-no-contact', earnedIls: 0 });

  const settleLoyaltyHolds = async (claims: readonly VerifiedPromotionClaim[], bookingId?: string): Promise<LoyaltyPaidSettlementResult> => {
    const seen = new Set<string>();
    for (const c of claims) {
      const hid = c.holdId?.trim();
      if (hid && !seen.has(hid)) { seen.add(hid); await recordSettledLoyaltyHold(contactId, hid); }
    }
    return finalize(settledHoldResult(claims[0]!), claims, bookingId);
  };

  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret, true);
  const loyaltyClaims = verifiedClaims.filter((claim) => claim.promoKind === 'loyalty');
  if (loyaltyClaims.length > 0) return settleLoyaltyHolds(loyaltyClaims);
  if (verifiedClaims.length > 0 || event.hasAnyDiscount || event.appliedCouponCodes.length > 0 || event.orderTotalIls === 0) {
    return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, verifiedClaims);
  }

  const eligibleFlightItems: Array<{ item: WixOrderWebhookLineItem; pkg: SimulatorPackage; bookingPaidPriceIls?: number }> = [];
  const eligiblePlanItems: Array<{ item: WixOrderWebhookLineItem; pass: SubscriptionPass }> = [];
  const unresolvedBookingItems: Array<{ item: WixOrderWebhookLineItem; candidateBookingId: string }> = [];
  let resolvedBookingId: string | undefined;

  for (const item of event.lineItems) {
    const resolvedPackageId = item.packageId ?? (item.serviceId ? packageIdForWixService(item.serviceId) : null);
    const pkg = resolvedPackageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === resolvedPackageId) : undefined;
    if (pkg) {
      if (isEligibleLoyaltyPackage(pkg.id)) {
        if (typeof item.priceIls === 'number' && item.priceIls < pkg.priceIls * item.quantity) return finalize({ action: 'ineligible-discounted', earnedIls: 0 });
        eligibleFlightItems.push({ item, pkg });
      }
      continue;
    }

    const pass = resolveEligiblePlanPass(item.serviceId);
    if (pass) {
      if (typeof item.priceIls === 'number' && item.priceIls < pass.priceIls * item.quantity) return finalize({ action: 'ineligible-discounted', earnedIls: 0 });
      eligiblePlanItems.push({ item, pass });
      continue;
    }

    const rawId = item.serviceId?.trim();
    if (rawId && !NON_BOOKING_CATALOG_IDS.has(rawId)) unresolvedBookingItems.push({ item, candidateBookingId: rawId });
  }

  if (unresolvedBookingItems.length > 0) {
    const bookingServiceMap = await resolveBookingServiceIds(unresolvedBookingItems.map((entry) => entry.candidateBookingId));
    resolvedBookingId = bookingServiceMap.keys().next().value;
    const claimFieldId = resolveClaimFieldId(options);
    const bookingClaims: VerifiedPromotionClaim[] = [];
    for (const { candidateBookingId } of unresolvedBookingItems) {
      const bookingInfo = bookingServiceMap.get(candidateBookingId);
      const claim = await extractVerifiedBookingClaim(bookingInfo?.additionalFields, claimFieldId, options.claimSecret);
      if (!claim) continue;
      const pkgId = bookingInfo?.serviceId ? packageIdForWixService(bookingInfo.serviceId) : null;
      const pkg = pkgId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === pkgId) : undefined;
      if (isUnappliedLoyaltyClaim(claim, bookingInfo?.paidPriceIls, pkg, 1, bookingInfo?.hasBookedAddOns)) continue;
      bookingClaims.push(claim);
    }
    const bookingLoyaltyClaims = bookingClaims.filter((claim) => claim.promoKind === 'loyalty');
    if (bookingLoyaltyClaims.length > 0) return settleLoyaltyHolds(bookingLoyaltyClaims, resolvedBookingId);
    if (bookingClaims.length > 0) return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, bookingClaims, resolvedBookingId);

    const unmappedPlanCandidates: Array<{ item: WixOrderWebhookLineItem; candidateBookingId: string }> = [];
    for (const entry of unresolvedBookingItems) {
      const bookingInfo = bookingServiceMap.get(entry.candidateBookingId);
      if (!bookingInfo) { unmappedPlanCandidates.push(entry); continue; }
      if (bookingInfo.paidWithPlan) return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, [], resolvedBookingId);
      const resolvedPackageId = bookingInfo.serviceId ? packageIdForWixService(bookingInfo.serviceId) : null;
      const pkg = resolvedPackageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === resolvedPackageId) : undefined;
      if (pkg && isEligibleLoyaltyPackage(pkg.id)) {
        const lineDiscounted = typeof entry.item.priceIls === 'number' && entry.item.priceIls < pkg.priceIls * entry.item.quantity;
        const bookingDiscounted = bookingInfo.paidPriceIls !== undefined && bookingInfo.paidPriceIls < pkg.priceIls;
        if (lineDiscounted || bookingDiscounted) return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, [], resolvedBookingId);
        eligibleFlightItems.push({ item: entry.item, pkg, ...(bookingInfo.paidPriceIls !== undefined ? { bookingPaidPriceIls: bookingInfo.paidPriceIls } : {}) });
      }
    }
    if (unmappedPlanCandidates.length > 0) {
      const livePlans = await listWixPlans();
      for (const { item, candidateBookingId } of unmappedPlanCandidates) {
        const matchedPlan = livePlans.find((plan) => (plan._id ?? plan.id) === candidateBookingId);
        const pass = matchedPlan ? SUBSCRIPTION_PASSES.find((candidate) => matchLiveWixPlan(candidate, [matchedPlan])) : undefined;
        if (!pass) continue;
        if (typeof item.priceIls === 'number' && item.priceIls < pass.priceIls * item.quantity) return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, [], resolvedBookingId);
        eligiblePlanItems.push({ item, pass });
      }
    }
  }

  if (eligibleFlightItems.length === 0 && eligiblePlanItems.length === 0) return finalize({ action: 'ineligible-package', earnedIls: 0 }, [], resolvedBookingId);

  const [account, history] = eligibleFlightItems.length > 0
    ? await Promise.all([
        getOrCreateWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 }),
        fetchMember24mRankHistory(contactId, now, { strict: true, ...(event.memberId?.trim() ? { memberId: event.memberId.trim() } : {}) }),
      ])
    : [await getOrCreateWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 }), null];

  const orderTag = `[order:${event.orderId}]`;
  let earnedIls = 0;
  const earnedIds: string[] = [];
  let remainingOrderCapIls = typeof event.orderTotalIls === 'number' && Number.isFinite(event.orderTotalIls) && event.orderTotalIls >= 0 ? event.orderTotalIls : null;
  const capPaid = (rawIls: number): number => {
    const capped = remainingOrderCapIls !== null ? Math.min(rawIls, remainingOrderCapIls) : rawIls;
    if (remainingOrderCapIls !== null) remainingOrderCapIls = Math.max(0, remainingOrderCapIls - capped);
    return capped;
  };

  if (eligibleFlightItems.length > 0 && history) {
    const rankState = computeCrewClubRankState(account.transactions.filter((tx) => !tx.description.includes(orderTag)), history, now);
    for (const { item, pkg, bookingPaidPriceIls } of eligibleFlightItems) {
      const rawPaid = typeof item.priceIls === 'number' && Number.isFinite(item.priceIls) && item.priceIls > 0
        ? item.priceIls : bookingPaidPriceIls && bookingPaidPriceIls > 0 ? bookingPaidPriceIls * item.quantity : pkg.priceIls * item.quantity;
      const lineEarn = calculateFlightCreditsEarn({ packageId: pkg.id, paidAmountIls: capPaid(rawPaid), rankId: rankState.rank.id, withinCurrencyWindow: rankState.withinCurrencyWindow, hasAnyDiscountApplied: false });
      if (lineEarn > 0) { earnedIls += lineEarn; earnedIds.push(pkg.id); }
    }
  }

  for (const { item, pass } of eligiblePlanItems) {
    const rawPaid = typeof item.priceIls === 'number' && Number.isFinite(item.priceIls) && item.priceIls > 0 ? item.priceIls : pass.priceIls * item.quantity;
    const linePlanEarn = calculatePlanOrderCreditsEarn({ paidAmountIls: capPaid(rawPaid), hasAnyDiscountApplied: false });
    if (linePlanEarn > 0) { earnedIls += linePlanEarn; earnedIds.push(pass.id); }
  }

  if (earnedIls <= 0) return finalize({ action: 'zero-earn', earnedIls: 0 }, [], resolvedBookingId);

  const summary = [...new Set(earnedIds)].join(', ');
  const earnLabel =
    eligibleFlightItems.length > 0 && eligiblePlanItems.length > 0 ? 'Crew Club earn' : eligiblePlanItems.length > 0 ? 'Crew Club plan earn' : 'Crew Club flight earn';
  const adjusted = await adjustWixLoyaltyPoints({
    accountId: account.accountId, amount: earnedIls, mode: 'earn',
    description: formatTaggedLoyaltyDescription(`${earnLabel} (${summary})`, orderTag),
    idempotencyKey: `earn:${event.orderId}`,
  });
  return finalize({ action: 'earned', earnedIls, newBalanceIls: adjusted.newBalanceIls, accountId: account.accountId }, [], resolvedBookingId);
}

/** Reverses loyalty ledger effects on order cancel/refund (restores spent holds, revokes earned credits up to balance). */
export async function reverseOrderLoyalty(event: WixOrderWebhookEvent, options: LoyaltySettlementOptions = {}): Promise<LoyaltyReverseSettlementResult> {
  const contactId = event.contactId?.trim();
  if (!contactId) { await recordOrderReversedTraceability(event, options.now); return { action: 'ignored-no-contact', restoredIls: 0, revokedIls: 0 }; }

  const account = await getWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 });
  if (!account) { await recordOrderReversedTraceability(event, options.now); return { action: 'ignored-no-account', restoredIls: 0, revokedIls: 0 }; }

  let currentRevision = await ensureWixLoyaltyAccountRevision(account.accountId, account.revision);
  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret, true);
  if (verifiedClaims.length === 0 && hasUsableClaimSecret(options.claimSecret)) {
    const candidateIds = candidateBookingIdsFromLineItems(event.lineItems);
    if (candidateIds.length > 0) {
      const bookingMap = await resolveBookingServiceIds(candidateIds);
      const claimFieldId = resolveClaimFieldId(options);
      for (const info of bookingMap.values()) {
        const claim = await extractVerifiedBookingClaim(info.additionalFields, claimFieldId, options.claimSecret);
        if (!claim) continue;
        const pkgId = info.serviceId ? packageIdForWixService(info.serviceId) : null;
        const pkg = pkgId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === pkgId) : undefined;
        if (isUnappliedLoyaltyClaim(claim, info.paidPriceIls, pkg, 1, info.hasBookedAddOns)) continue;
        verifiedClaims.push(claim);
      }
    }
  }

  const resolvedHoldIds = extractResolvedHoldIds(account.transactions, { includeSettled: false });
  const loyaltyClaims = verifiedClaims.filter((c) => c.promoKind === 'loyalty' && (!c.holdId || !resolvedHoldIds.has(c.holdId.trim())));
  const pointsForClaim = (claim: VerifiedPromotionClaim): number => {
    if ((claim.discountIls ?? 0) <= 0) return 0;
    const holdTx = claim.holdId ? account.transactions.find((tx) => tx.amountIls < 0 && tx.description.includes(`[hold:${claim.holdId}]`)) : undefined;
    if (holdTx) return Math.abs(holdTx.amountIls);
    if (claim.upgradeId) return OFFPEAK_UPGRADES.find((item) => item.id === claim.upgradeId)?.creditsCostIls ?? 0;
    return pointsRequiredForDirectRedeemIls(claim.discountIls ?? 0);
  };
  const restoreByHold = new Map<string, number>();
  let unheldRestore = 0;
  for (const claim of loyaltyClaims) {
    const pts = pointsForClaim(claim);
    if (pts <= 0) continue;
    const holdId = claim.holdId?.trim();
    if (holdId) { if (!restoreByHold.has(holdId)) restoreByHold.set(holdId, pts); } else unheldRestore += pts;
  }
  let currentBalance = account.balanceIls, restoredIls = 0, revokedIls = 0;
  const restoreTag = `[restore:${event.orderId}]`;
  const postRestore = async (amount: number, holdId?: string) => {
    const holdTag = holdId ? `[hold-release:${holdId}]` : '';
    const tags = holdTag ? (`${restoreTag} ${holdTag}`.length <= 100 ? `${restoreTag} ${holdTag}` : holdTag) : restoreTag;
    const restored = await adjustWixLoyaltyPoints({
      accountId: account.accountId, amount, description: formatTaggedLoyaltyDescription('Crew Club order reversal restore', tags),
      idempotencyKey: holdId ? `restore:${event.orderId}:${holdId}` : `restore:${event.orderId}`, revision: currentRevision, requireRevision: true,
    });
    restoredIls += amount;
    currentBalance = restored.newBalanceIls;
    if (restored.revision !== undefined) currentRevision = restored.revision;
  };
  const hasBlanketRestore = account.transactions.some((tx) => tx.description.includes(restoreTag) && (restoreByHold.size === 0 || !/\[hold-release:/i.test(tx.description)));
  if (!hasBlanketRestore) {
    if (restoreByHold.size > 1) {
      for (const [holdId, amount] of restoreByHold) await postRestore(amount, holdId);
      if (unheldRestore > 0) await postRestore(unheldRestore);
    } else {
      const totalRestore = [...restoreByHold.values()].reduce((s, n) => s + n, unheldRestore);
      if (totalRestore > 0) await postRestore(totalRestore, restoreByHold.keys().next().value);
    }
  }
  const revokeTag = `[revoke:${event.orderId}]`;
  const earnedTx = account.transactions.find((tx) => tx.amountIls > 0 && tx.description.includes(`[order:${event.orderId}]`));
  if (earnedTx && !account.transactions.some((tx) => tx.description.includes(revokeTag)) && currentBalance > 0) {
    const revokeAmount = Math.min(earnedTx.amountIls, currentBalance);
    if (revokeAmount > 0) {
      const revoked = await adjustWixLoyaltyPoints({ accountId: account.accountId, amount: -revokeAmount, description: formatTaggedLoyaltyDescription('Crew Club order reversal revoke', revokeTag), idempotencyKey: `revoke:${event.orderId}`, revision: currentRevision, requireRevision: true });
      revokedIls = revokeAmount;
      currentBalance = revoked.newBalanceIls;
    }
  }
  await recordOrderReversedTraceability(event, options.now);
  return { action: 'reversed', restoredIls, revokedIls, newBalanceIls: currentBalance };
}
