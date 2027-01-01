import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_PASSES_META, type SubscriptionPassMeta } from '@/lib/data/subscription-passes-meta';
import { AVAILABILITY_TOTAL_TIMEOUT_MS } from '@/lib/http/timeouts';
import { calculateFlightCreditsEarn, calculatePlanOrderCreditsEarn, isEligibleLoyaltyPackage, OFFPEAK_UPGRADES, pointsRequiredForDirectRedeemIls } from '@/lib/loyalty/loyalty-rules';
import type { SimulatorPackage } from '@/types';
import { findClaimFieldValue } from './birthday-coupon-validation';
import { verifyPromotionClaimForSettlement, type VerifiedPromotionClaim } from './birthday-pricing-claim';
import { hasWixBookingsReaderCredentials, queryWixExtendedBookings } from './bookings-reader';
import {
  packageIdForWixService, subscriptionPassIdForWixPlan,
  WIX_ADDON_PRODUCT_IDS, WIX_GIFT_CARD_PRODUCT_ID, WIX_GIFT_CERTIFICATE_PRODUCT_IDS,
} from './catalog';
import { fulfillDigitalGiftCardOrderPaid, revokeDigitalGiftCardOrderReversed } from './gift-card-fulfillment';
import { fulfillGiftCertificateOrderPaid, revokeGiftCertificateOrderReversed } from './gift-certificate-fulfillment';
import {
  adjustWixLoyaltyPoints, computeCrewClubRankState, ensureWixLoyaltyAccountRevision,
  formatTaggedLoyaltyDescription, getOrCreateWixLoyaltyAccountByContactId, getWixLoyaltyAccountByContactId,
} from './loyalty';
import { isUnappliedLoyaltyClaim } from './loyalty-claim-pricing';
import { extractResolvedHoldIds, recordSettledLoyaltyHold } from './loyalty-hold-reconcile';
import { fetchMember24mRankHistory, isBookingPaidWithPlan, resolveExtendedBookingPaidPriceIls } from './loyalty-rank-history';
import type { WixOrderWebhookEvent, WixOrderWebhookLineItem } from './loyalty-webhooks';
import { listWixPlans, matchLiveWixPlan } from './plans';
import { recordOrderPaidTraceability, recordOrderReversedTraceability } from './promo-traceability-orders';
import { bookingAdditionalFieldSchema, extendedBookingWithOrderSchema } from './schemas';

const MINIMUM_CLAIM_SECRET_BYTES = 32;
const NON_BOOKING_CATALOG_IDS: ReadonlySet<string> = new Set([
  WIX_GIFT_CARD_PRODUCT_ID,
  ...Object.values(WIX_GIFT_CERTIFICATE_PRODUCT_IDS),
  ...Object.values(WIX_ADDON_PRODUCT_IDS),
]);

const bookingServiceSchema = extendedBookingWithOrderSchema;

type BookingAdditionalFields = Array<z.infer<typeof bookingAdditionalFieldSchema>>;

interface ResolvedBookingSettlementInfo { serviceId?: string; paidWithPlan: boolean; paidPriceIls?: number; bookedAddOns?: readonly unknown[]; additionalFields?: BookingAdditionalFields; }
interface LoyaltySettlementOptions { claimSecret?: string; claimFieldId?: string; now?: Date; strictTraceability?: boolean; siteOrigin?: string; }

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

const resolveEligiblePlanPass = (serviceId: string | undefined): SubscriptionPassMeta | undefined => {
  const id = serviceId?.trim();
  if (!id) return undefined;
  const passId = subscriptionPassIdForWixPlan(id) ?? id;
  return SUBSCRIPTION_PASSES_META.find((candidate) => candidate.id === passId);
};

async function extractVerifiedLineItemClaims(
  event: WixOrderWebhookEvent, claimSecret: string | undefined, skipUnappliedLoyalty = false,
  bookingMap?: ReadonlyMap<string, ResolvedBookingSettlementInfo>
): Promise<VerifiedPromotionClaim[]> {
  if (!hasUsableClaimSecret(claimSecret)) return [];
  const claims: VerifiedPromotionClaim[] = [];
  for (const item of event.lineItems) {
    if (!item.claimToken) continue;
    const verified = await verifyPromotionClaimForSettlement(item.claimToken, claimSecret);
    if (!verified) continue;
    if (skipUnappliedLoyalty) {
      const info = item.serviceId ? bookingMap?.get(item.serviceId.trim()) : undefined;
      const pkgId = item.packageId ?? (item.serviceId ? packageIdForWixService(item.serviceId) : null) ?? (info?.serviceId ? packageIdForWixService(info.serviceId) : null);
      const pkg = pkgId ? SIMULATOR_PACKAGES.find((c) => c.id === pkgId) : undefined;
      if (isUnappliedLoyaltyClaim({ claim: verified, paidPriceIls: item.priceIls ?? info?.paidPriceIls, pkg, quantity: item.quantity, bookedAddOns: info?.bookedAddOns })) continue;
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

async function extractVerifiedBookingClaims(
  bookingMap: ReadonlyMap<string, ResolvedBookingSettlementInfo>,
  candidateIds: readonly string[],
  claimFieldId: string | undefined,
  claimSecret: string | undefined
): Promise<VerifiedPromotionClaim[]> {
  if (bookingMap.size === 0 || !hasUsableClaimSecret(claimSecret)) return [];
  const claims: VerifiedPromotionClaim[] = [];
  for (const id of candidateIds) {
    const info = bookingMap.get(id);
    if (!info) continue;
    const claim = await extractVerifiedBookingClaim(info.additionalFields, claimFieldId, claimSecret);
    if (!claim) continue;
    const pkgId = info.serviceId ? packageIdForWixService(info.serviceId) : null;
    const pkg = pkgId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === pkgId) : undefined;
    if (isUnappliedLoyaltyClaim({ claim, paidPriceIls: info.paidPriceIls, pkg, quantity: 1, bookedAddOns: info.bookedAddOns })) continue;
    claims.push(claim);
  }
  return claims;
}

async function resolveBookingServiceIds(bookingIds: readonly string[]): Promise<Map<string, ResolvedBookingSettlementInfo>> {
  const uniqueIds = [...new Set(bookingIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0 || !hasWixBookingsReaderCredentials()) return new Map();

  const deadlineAtMs = Date.now() + AVAILABILITY_TOTAL_TIMEOUT_MS;
  const resolved = new Map<string, ResolvedBookingSettlementInfo>();
  for (let i = 0; i < uniqueIds.length; i += 100) {
    const { extendedBookings } = await queryWixExtendedBookings({ 'booking.id': { $in: uniqueIds.slice(i, i + 100) } }, 100, 1, { withEcomOrder: true, deadlineAtMs });
    for (const raw of extendedBookings) {
      const parsed = bookingServiceSchema.safeParse(raw);
      const booking = parsed.success ? parsed.data.booking : undefined;
      const id = booking?.id?.trim();
      if (!id || !booking) continue;
      const serviceId = booking.bookedEntity?.slot?.serviceId?.trim();
      const paidPriceIls = resolveExtendedBookingPaidPriceIls(parsed.data);
      resolved.set(id, {
        ...(serviceId ? { serviceId } : {}),
        paidWithPlan: isBookingPaidWithPlan(booking),
        ...(paidPriceIls !== undefined ? { paidPriceIls } : {}),
        ...(booking.bookedAddOns !== undefined ? { bookedAddOns: booking.bookedAddOns } : {}),
        ...(booking.additionalFields?.length ? { additionalFields: booking.additionalFields } : {}),
      });
    }
  }
  return resolved;
}

/** Settles a paid Wix eCom order against Crew Club (holds, No Double Discounts, single flights, Flight Tracks). */
export async function settlePaidOrderLoyalty(event: WixOrderWebhookEvent, options: LoyaltySettlementOptions = {}): Promise<LoyaltyPaidSettlementResult> {
  const now = options.now ?? new Date();
  // Fulfill any Flight Gift Certificate or Digital Gift Card line items first (including guest buyers without a contactId).
  await fulfillGiftCertificateOrderPaid(event, now, { siteOrigin: options.siteOrigin });
  await fulfillDigitalGiftCardOrderPaid(event, now, { siteOrigin: options.siteOrigin });
  const finalize = async (result: LoyaltyPaidSettlementResult, claims: readonly VerifiedPromotionClaim[] = [], bookingId?: string) => {
    await recordOrderPaidTraceability({ event, claims, ...(bookingId ? { bookingId } : {}), now });
    return result;
  };
  const contactId = event.contactId?.trim();
  const candidateBookingIds = candidateBookingIdsFromLineItems(event.lineItems);
  let bookingServiceMap = new Map<string, ResolvedBookingSettlementInfo>();
  if (candidateBookingIds.length > 0) {
    if (contactId) {
      bookingServiceMap = await resolveBookingServiceIds(candidateBookingIds);
    } else {
      try { bookingServiceMap = await resolveBookingServiceIds(candidateBookingIds); } catch { /* best-effort guest traceability */ }
    }
  }
  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret, true, bookingServiceMap);
  const resolvedBookingId = bookingServiceMap.keys().next().value;
  const bookingClaims = await extractVerifiedBookingClaims(bookingServiceMap, candidateBookingIds, resolveClaimFieldId(options), options.claimSecret);
  const allClaims = [...verifiedClaims, ...bookingClaims];

  if (!contactId) return finalize({ action: 'ignored-no-contact', earnedIls: 0 }, allClaims, resolvedBookingId);

  const settleLoyaltyHolds = async (claims: readonly VerifiedPromotionClaim[]): Promise<LoyaltyPaidSettlementResult> => {
    const seen = new Set<string>();
    for (const c of claims) {
      const hid = c.holdId?.trim();
      if (hid && !seen.has(hid)) { seen.add(hid); await recordSettledLoyaltyHold(contactId, hid); }
    }
    return finalize(settledHoldResult(claims[0]!), allClaims, resolvedBookingId);
  };

  const loyaltyClaims = allClaims.filter((claim) => claim.promoKind === 'loyalty');
  if (loyaltyClaims.length > 0) return settleLoyaltyHolds(loyaltyClaims);
  if (allClaims.length > 0 || event.hasAnyDiscount || event.appliedCouponCodes.length > 0 || event.orderTotalIls === 0) {
    return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, allClaims, resolvedBookingId);
  }

  const eligibleFlightItems: Array<{ item: WixOrderWebhookLineItem; pkg: SimulatorPackage; bookingPaidPriceIls?: number }> = [];
  const eligiblePlanItems: Array<{ item: WixOrderWebhookLineItem; pass: SubscriptionPassMeta }> = [];
  const unresolvedBookingItems: Array<{ item: WixOrderWebhookLineItem; candidateBookingId: string }> = [];

  for (const item of event.lineItems) {
    const resolvedPackageId = item.packageId ?? (item.serviceId ? packageIdForWixService(item.serviceId) : null);
    const pkg = resolvedPackageId ? SIMULATOR_PACKAGES.find((candidate) => candidate.id === resolvedPackageId) : undefined;
    if (pkg) {
      if (isEligibleLoyaltyPackage(pkg.id)) {
        if (typeof item.priceIls === 'number' && item.priceIls < pkg.priceIls * item.quantity) return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, [], resolvedBookingId);
        eligibleFlightItems.push({ item, pkg });
      }
      continue;
    }

    const pass = resolveEligiblePlanPass(item.serviceId);
    if (pass) {
      if (typeof item.priceIls === 'number' && item.priceIls < pass.priceIls * item.quantity) return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, [], resolvedBookingId);
      eligiblePlanItems.push({ item, pass });
      continue;
    }

    const rawId = item.serviceId?.trim();
    if (rawId && !NON_BOOKING_CATALOG_IDS.has(rawId)) unresolvedBookingItems.push({ item, candidateBookingId: rawId });
  }

  if (unresolvedBookingItems.length > 0) {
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
        const pass = matchedPlan ? SUBSCRIPTION_PASSES_META.find((candidate) => matchLiveWixPlan(candidate, [matchedPlan])) : undefined;
        if (!pass) continue;
        if (typeof item.priceIls === 'number' && item.priceIls < pass.priceIls * item.quantity) return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, [], resolvedBookingId);
        eligiblePlanItems.push({ item, pass });
      }
    }
  }

  if (eligibleFlightItems.length === 0 && eligiblePlanItems.length === 0) return finalize({ action: 'ineligible-package', earnedIls: 0 }, [], resolvedBookingId);

  const eventMemberId = event.memberId?.trim();
  const [account, history] = eligibleFlightItems.length > 0
    ? eventMemberId
      ? await Promise.all([
          getOrCreateWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 }),
          fetchMember24mRankHistory(contactId, now, { strict: true, memberId: eventMemberId }),
        ])
      : await (async () => {
          const acc = await getOrCreateWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 });
          const resolvedMemberId = acc.memberId?.trim();
          return [acc, await fetchMember24mRankHistory(contactId, now, { strict: true, ...(resolvedMemberId ? { memberId: resolvedMemberId } : {}) })] as const;
        })()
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
  if (account.transactions.some((tx) => tx.description.includes(`[revoke:${event.orderId}]`))) {
    return finalize({ action: 'ineligible-discounted', earnedIls: 0 }, [], resolvedBookingId);
  }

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
  // Revoke any unredeemed Flight Gift Certificate coupons or fallback Digital Gift Cards minted for this order first.
  await revokeGiftCertificateOrderReversed(event, options.now);
  await revokeDigitalGiftCardOrderReversed(event, options.now);
  const traceabilityOpts = options.strictTraceability ? { strict: true } : undefined;
  const contactId = event.contactId?.trim();
  if (!contactId) { await recordOrderReversedTraceability(event, options.now, traceabilityOpts); return { action: 'ignored-no-contact', restoredIls: 0, revokedIls: 0 }; }

  const account = await getWixLoyaltyAccountByContactId(contactId, { strict: true, maxPages: 10 });
  if (!account) { await recordOrderReversedTraceability(event, options.now, traceabilityOpts); return { action: 'ignored-no-account', restoredIls: 0, revokedIls: 0 }; }

  let currentRevision = await ensureWixLoyaltyAccountRevision(account.accountId, account.revision);
  const candidateIds = hasUsableClaimSecret(options.claimSecret) ? candidateBookingIdsFromLineItems(event.lineItems) : [];
  const bookingMap = candidateIds.length > 0 ? await resolveBookingServiceIds(candidateIds) : new Map<string, ResolvedBookingSettlementInfo>();
  const verifiedClaims = await extractVerifiedLineItemClaims(event, options.claimSecret, true, bookingMap);
  if (candidateIds.length > 0) {
    verifiedClaims.push(...await extractVerifiedBookingClaims(bookingMap, candidateIds, resolveClaimFieldId(options), options.claimSecret));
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
      revision: currentRevision, requireRevision: true,
    });
    restoredIls += amount;
    currentBalance = restored.newBalanceIls;
    if (restored.revision !== undefined) currentRevision = restored.revision;
    else if (currentRevision !== undefined) currentRevision += 1;
  };
  const hasBlanketRestore = account.transactions.some((tx) => tx.description.includes(restoreTag) && !/\[hold-release:/i.test(tx.description));
  if (!hasBlanketRestore) {
    for (const [holdId, amount] of restoreByHold) await postRestore(amount, holdId);
    if (unheldRestore > 0) await postRestore(unheldRestore);
  }
  const revokeTag = `[revoke:${event.orderId}]`;
  const hasRevoke = account.transactions.some((tx) => tx.description.includes(revokeTag));
  const earnedTx = account.transactions.find((tx) => tx.amountIls > 0 && tx.description.includes(`[order:${event.orderId}]`));
  if (earnedTx && !hasRevoke && currentBalance > 0) {
    const revokeAmount = Math.min(earnedTx.amountIls, currentBalance);
    if (revokeAmount > 0) {
      const revoked = await adjustWixLoyaltyPoints({ accountId: account.accountId, amount: -revokeAmount, description: formatTaggedLoyaltyDescription('Crew Club order reversal revoke', revokeTag), revision: currentRevision, requireRevision: true });
      revokedIls = revokeAmount;
      currentBalance = revoked.newBalanceIls;
    }
  } else if (!earnedTx && !hasRevoke && !hasBlanketRestore && restoredIls === 0 && !verifiedClaims.some((c) => c.promoKind === 'loyalty') && !event.hasAnyDiscount && event.appliedCouponCodes.length === 0 && currentRevision !== undefined) {
    // Zero-delta tombstone blocks delayed out-of-order order-paid webhooks from minting free points.
    await adjustWixLoyaltyPoints({ accountId: account.accountId, balance: currentBalance, description: formatTaggedLoyaltyDescription('Crew Club order reversed tombstone', revokeTag), revision: currentRevision, requireRevision: true });
  }
  await recordOrderReversedTraceability(event, options.now, traceabilityOpts);
  return { action: 'reversed', restoredIls, revokedIls, newBalanceIls: currentBalance };
}
