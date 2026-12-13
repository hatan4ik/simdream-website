import 'server-only';

import { z } from 'zod';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_PASSES, type SubscriptionPass } from '@/lib/data/subscription-passes';
import { cancelResponseBody } from '@/lib/http/timeouts';
import {
  CREW_RANKS,
  CURRENCY_BONUS_DAYS,
  RANK_ROLLING_MONTHS,
  isEligibleLoyaltyPackage,
  isWithinCurrencyWindow,
  resolveCrewRank,
  type CrewRankSpec,
} from '@/lib/loyalty/loyalty-rules';
import { queryWixExtendedBookings } from './bookings-reader';
import { packageIdForWixService, subscriptionPassIdForWixPlan } from './catalog';
import { fetchManagedWixApi, getManagedWixAppCredentials } from './managed-app-auth';

const PRICING_PLANS_ORDERS_LIST_URL = 'https://www.wixapis.com/pricing-plans/v2/orders';
const PRICING_PLANS_PAGE_SIZE = 50;
const PRICING_PLANS_MAX_PAGES = 10;
const UNFILTERED_PRICING_PLANS_MAX_PAGES = 2;
const PRICING_PLANS_TOTAL_TIMEOUT_MS = 6_000;
const QUALIFYING_PLAN_STATUSES = new Set(['ACTIVE', 'ENDED']);

const FLIGHT_EARN_TAG_RE = /\[order:[^\]]+\]|crew club (?:flight )?earn/i;
const PLAN_PURCHASE_EARN_RE = /flight track|plan earn/i;
const ORDER_TAG_RE = /\[order:([^\]]+)\]/i;
const REVOKE_TAG_RE = /\[revoke:([^\]]+)\]/gi;

interface FetchMemberRankHistoryOptions { strict?: boolean; memberId?: string; }
interface Member24mRankHistory {
  qualifyingFlights24m: number; qualifyingSpendIls24m: number; hasFivePackTrack: boolean; hasTenPackTrack: boolean;
}
const EMPTY_HISTORY: Member24mRankHistory = { qualifyingFlights24m: 0, qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false };

const numericLike = z.union([z.number(), z.string()]);
const moneyField = z.union([numericLike, z.object({ amount: numericLike.optional() }).loose()]);

const bookingEntrySchema = z.object({
  order: z.object({ bookingPrice: moneyField.optional(), totalPrice: moneyField.optional() }).loose().optional(),
  booking: z.object({
    status: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    selectedPaymentOption: z.string().optional(),
    price: moneyField.optional(),
    finalPrice: moneyField.optional(),
    bookedEntity: z.object({ slot: z.object({ serviceId: z.string().optional() }).loose().optional(), planOrderId: z.string().optional() }).loose().optional(),
    paymentDetails: z.object({
      state: z.string().optional(), planOrderId: z.string().optional(),
      wixPayDetails: z.object({ orderId: z.string().optional(), orderAmount: moneyField.optional() }).loose().optional(),
      balance: z.object({ finalPrice: z.object({ amount: numericLike.optional() }).loose().optional() }).loose().optional(),
    }).loose().optional(),
  }).loose().optional(),
}).loose();

const planOrderSchema = z.object({
  planId: z.string().optional(), planName: z.string().optional(), status: z.string().optional(),
  lastPaymentStatus: z.string().optional(), createdDate: z.string().optional(), _createdDate: z.string().optional(),
  planPrice: numericLike.optional(),
  buyer: z.object({ contactId: z.string().optional(), memberId: z.string().optional() }).loose().optional(),
  pricing: z.object({
    prices: z.array(z.object({ price: z.object({ total: moneyField.optional(), subtotal: moneyField.optional() }).loose().optional() }).loose()).optional(),
  }).loose().optional(),
  priceDetails: z.object({ subtotal: moneyField.optional(), total: moneyField.optional() }).loose().optional(),
}).loose();

const planOrdersResponseSchema = z.object({
  orders: z.array(planOrderSchema).default([]),
  pagingMetadata: z.object({ count: z.number().optional(), offset: z.number().optional(), total: z.number().optional(), tooManyToCount: z.boolean().optional() }).loose().optional(),
}).loose();

type MoneyLikeValue = number | string | { amount?: number | string };

function parseNonNegativeMoney(value: MoneyLikeValue | undefined): number | undefined {
  if (value === undefined) return undefined;
  const raw = typeof value === 'object' ? value.amount : value;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : undefined;
}

function parsePositiveIls(value: MoneyLikeValue | undefined): number | null {
  const parsed = parseNonNegativeMoney(value);
  return parsed !== undefined && parsed > 0 ? parsed : null;
}

interface ExtendedBookingPriceShape {
  order?: { bookingPrice?: MoneyLikeValue; totalPrice?: MoneyLikeValue };
  booking?: {
    price?: MoneyLikeValue; finalPrice?: MoneyLikeValue;
    paymentDetails?: {
      wixPayDetails?: { orderAmount?: MoneyLikeValue };
      balance?: { finalPrice?: { amount?: number | string } };
    };
  };
}

/** Resolves paid price in ILS from Wix Bookings Reader V2 `order` first, then V1 `paymentDetails`/price fallbacks. */
export function resolveExtendedBookingPaidPriceIls(extendedBooking: ExtendedBookingPriceShape | undefined): number | undefined {
  if (!extendedBooking) return undefined;
  return (
    parseNonNegativeMoney(extendedBooking.order?.bookingPrice) ??
    parseNonNegativeMoney(extendedBooking.order?.totalPrice) ??
    parseNonNegativeMoney(extendedBooking.booking?.paymentDetails?.balance?.finalPrice) ??
    parseNonNegativeMoney(extendedBooking.booking?.paymentDetails?.wixPayDetails?.orderAmount) ??
    parseNonNegativeMoney(extendedBooking.booking?.finalPrice) ??
    parseNonNegativeMoney(extendedBooking.booking?.price)
  );
}

function matchSubscriptionPass(order: z.infer<typeof planOrderSchema>, amountIls: number | null): SubscriptionPass | undefined {
  if (order.planId?.trim()) {
    const mapped = subscriptionPassIdForWixPlan(order.planId.trim());
    if (mapped) return SUBSCRIPTION_PASSES.find((p) => p.id === mapped);
  }
  if (order.planName?.trim()) {
    const clean = order.planName.toLowerCase().replace(/×/g, 'x').replace(/\s+/g, '');
    const isPro = clean.includes('pro') || clean.includes('interview');
    return (
      SUBSCRIPTION_PASSES.find((p) => clean.includes(`${p.sessions}x${p.sessionMinutes}`) && (p.audience === 'pro') === isPro) ??
      SUBSCRIPTION_PASSES.find((p) => clean.includes(`${p.sessions}x${p.sessionMinutes}`))
    );
  }
  return amountIls !== null ? SUBSCRIPTION_PASSES.find((p) => p.priceIls === amountIls) : undefined;
}

function inferSessionsFromName(planName: string | undefined): 5 | 10 | null {
  if (!planName) return null;
  if (/\b10\s*[x×-]?\s*(?:60|90|pack|session|flight)/i.test(planName)) return 10;
  if (/\b5\s*[x×-]?\s*(?:60|90|pack|session|flight)/i.test(planName)) return 5;
  return null;
}

interface PlanPaymentBookingShape {
  selectedPaymentOption?: string;
  bookedEntity?: { planOrderId?: string };
  paymentDetails?: {
    state?: string;
    planOrderId?: string;
    wixPayDetails?: { orderId?: string; orderAmount?: MoneyLikeValue };
    balance?: { finalPrice?: { amount?: number | string } };
  };
}

/** Identifies bookings covered by a Wix Pricing Plan / Flight Track session unless wixPayDetails shows nonzero cash paid. */
export function isBookingPaidWithPlan(booking: PlanPaymentBookingShape): boolean {
  const finalAmount = parseNonNegativeMoney(booking.paymentDetails?.balance?.finalPrice);
  const hasPositiveWixPay =
    Boolean(booking.paymentDetails?.wixPayDetails?.orderId?.trim()) &&
    ((parsePositiveIls(booking.paymentDetails?.wixPayDetails?.orderAmount) ?? 0) > 0 || (finalAmount ?? 0) > 0);
  const paymentOption = booking.selectedPaymentOption?.trim().toUpperCase();
  const hasPlanMarker = Boolean(
    paymentOption === 'MEMBERSHIP' ||
      paymentOption === 'MEMBERSHIP_OFFLINE' ||
      booking.bookedEntity?.planOrderId?.trim() ||
      booking.paymentDetails?.planOrderId?.trim() ||
      booking.paymentDetails?.state?.trim().toUpperCase() === 'PAID_WITH_PLAN'
  );
  if (hasPlanMarker) return !hasPositiveWixPay;
  return finalAmount === 0;
}

async function fetchCompletedBookings24m(
  contactId: string, cutoffIso: string, cutoffMs: number, nowMs: number, strict: boolean
): Promise<{ qualifyingFlights24m: number; qualifyingSpendIls24m: number }> {
  try {
    const { extendedBookings } = await queryWixExtendedBookings(
      { $and: [{ 'booking.contactDetails.contactId': { $eq: contactId } }, { 'booking.startDate': { $gte: cutoffIso } }, { 'booking.status': { $eq: 'CONFIRMED' } }] },
      100, 3, { withEcomOrder: true }
    );

    let qualifyingFlights24m = 0;
    let qualifyingSpendIls24m = 0;
    for (const raw of extendedBookings) {
      const parsed = bookingEntrySchema.safeParse(raw);
      const b = parsed.success ? parsed.data.booking : undefined;
      if (!b || b.status?.toUpperCase() !== 'CONFIRMED') continue;

      const completionMs = Date.parse(b.endDate ?? b.startDate ?? '');
      if (!Number.isFinite(completionMs) || completionMs > nowMs) continue;
      if (b.startDate && Number.isFinite(Date.parse(b.startDate)) && Date.parse(b.startDate) < cutoffMs) continue;

      const pkgId = b.bookedEntity?.slot?.serviceId ? packageIdForWixService(b.bookedEntity.slot.serviceId.trim()) : null;
      const pkg = pkgId ? SIMULATOR_PACKAGES.find((c) => c.id === pkgId) : undefined;
      if (!pkg || !isEligibleLoyaltyPackage(pkg.id)) continue;

      qualifyingFlights24m += 1;
      const paidPriceIls = resolveExtendedBookingPaidPriceIls(parsed.data);
      if (!isBookingPaidWithPlan(b) && paidPriceIls !== 0) {
        qualifyingSpendIls24m += paidPriceIls ?? pkg.priceIls;
      }
    }
    return { qualifyingFlights24m, qualifyingSpendIls24m };
  } catch (error) {
    if (strict) throw error;
    return { qualifyingFlights24m: 0, qualifyingSpendIls24m: 0 };
  }
}

async function getPricingPlansOrdersPage(offset: number, memberId?: string): Promise<Response | null> {
  if (!getManagedWixAppCredentials()) return null;
  const buyerQuery = memberId?.trim() ? `buyerIds=${encodeURIComponent(memberId.trim())}&` : '';
  const url = `${PRICING_PLANS_ORDERS_LIST_URL}?${buyerQuery}orderStatuses=ACTIVE&orderStatuses=ENDED&paymentStatuses=PAID&limit=${PRICING_PLANS_PAGE_SIZE}&offset=${offset}&sorting.fieldName=createdDate&sorting.order=DESC`;
  return fetchManagedWixApi(url, { method: 'GET', readOnly: true });
}

async function fetchPricingPlanTracks24m(
  contactId: string, _cutoffIso: string, cutoffMs: number, nowMs: number, memberId: string | undefined, strict: boolean
): Promise<{ qualifyingSpendIls24m: number; hasFivePackTrack: boolean; hasTenPackTrack: boolean }> {
  const trimmedMemberId = memberId?.trim();
  const maxPages = trimmedMemberId ? PRICING_PLANS_MAX_PAGES : UNFILTERED_PRICING_PLANS_MAX_PAGES;
  const startedAt = Date.now();
  try {
    let qualifyingSpendIls24m = 0, hasFivePackTrack = false, hasTenPackTrack = false, truncated = false;

    for (let page = 0; page < maxPages; page += 1) {
      if (page > 0 && Date.now() - startedAt >= PRICING_PLANS_TOTAL_TIMEOUT_MS) { truncated = true; break; }
      const offset = page * PRICING_PLANS_PAGE_SIZE;
      const response = await getPricingPlansOrdersPage(offset, trimmedMemberId);
      if (!response || !response.ok) {
        if (response) await cancelResponseBody(response);
        if (strict) throw new Error(!response ? 'Wix managed app credentials are required for Pricing Plans reads.' : `Wix Pricing Plans orders returned HTTP ${response.status}.`);
        return { qualifyingSpendIls24m, hasFivePackTrack, hasTenPackTrack };
      }

      const parsed = planOrdersResponseSchema.parse(await response.json());
      let reachedOlderThanCutoff = false;

      for (const order of parsed.orders) {
        const createdIso = order.createdDate ?? order._createdDate;
        if (createdIso) {
          const createdMs = Date.parse(createdIso);
          if (!Number.isFinite(createdMs) || createdMs > nowMs) continue;
          if (createdMs < cutoffMs) {
            reachedOlderThanCutoff = true;
            continue;
          }
        }
        const buyerContactId = order.buyer?.contactId?.trim();
        const buyerMemberId = order.buyer?.memberId?.trim();
        const matchesBuyer =
          buyerContactId === contactId ||
          buyerMemberId === contactId ||
          Boolean(trimmedMemberId && buyerMemberId === trimmedMemberId);
        if (!matchesBuyer) continue;

        const status = order.status?.trim().toUpperCase();
        if (!status || !QUALIFYING_PLAN_STATUSES.has(status)) continue;
        const paymentStatus = order.lastPaymentStatus?.trim().toUpperCase();
        if (paymentStatus && paymentStatus !== 'PAID') continue;

        const explicitAmount =
          parsePositiveIls(order.pricing?.prices?.[0]?.price?.total) ??
          parsePositiveIls(order.priceDetails?.subtotal) ??
          parsePositiveIls(order.priceDetails?.total) ??
          parsePositiveIls(order.planPrice);
        const matched = matchSubscriptionPass(order, explicitAmount);
        const sessions = matched?.sessions ?? inferSessionsFromName(order.planName);
        if (sessions === 5) hasFivePackTrack = true;
        if (sessions === 10) hasTenPackTrack = true;
        qualifyingSpendIls24m += explicitAmount ?? matched?.priceIls ?? 0;
      }

      const fetchedEnd = offset + parsed.orders.length;
      const meta = parsed.pagingMetadata;
      const hasMore =
        meta?.tooManyToCount === true ||
        (typeof meta?.total === 'number' ? fetchedEnd < meta.total : parsed.orders.length >= PRICING_PLANS_PAGE_SIZE);
      if (parsed.orders.length < PRICING_PLANS_PAGE_SIZE || reachedOlderThanCutoff || !hasMore) break;
      if (page === maxPages - 1) truncated = true;
    }

    if (!trimmedMemberId && strict && truncated) {
      throw new Error('Wix Pricing Plans unfiltered scan truncated at page cap without memberId.');
    }

    return { qualifyingSpendIls24m, hasFivePackTrack, hasTenPackTrack };
  } catch (error) {
    if (strict) throw error;
    return { qualifyingSpendIls24m: 0, hasFivePackTrack: false, hasTenPackTrack: false };
  }
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

interface CrewClubRankState {
  rank: CrewRankSpec;
  nextRank: CrewRankSpec | null;
  qualifyingFlights24m: number;
  qualifyingSpendIls24m: number;
  withinCurrencyWindow: boolean;
  currencyWindowEndsAt: string | null;
}

/** Pure rank & 90-day currency window computation shared by dashboard snapshots and order settlement. */
export function computeCrewClubRankState(
  transactions: readonly { type: string; amountIls: number; description?: string; createdAt: string }[],
  history: Member24mRankHistory,
  now: Date = new Date()
): CrewClubRankState {
  const cutoff = new Date(now.getTime());
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RANK_ROLLING_MONTHS);
  const cutoffMs = cutoff.getTime();
  const nowMs = now.getTime();

  const revokedOrderIds = new Set<string>();
  for (const tx of transactions) {
    const desc = tx.description ?? '';
    if (!desc) continue;
    for (const match of desc.matchAll(REVOKE_TAG_RE)) {
      const orderId = match[1]?.trim();
      if (orderId) revokedOrderIds.add(orderId);
    }
  }

  let txEarnCount24m = 0;
  let lastEarnMs: number | null = null;
  for (const tx of transactions) {
    if (tx.type !== 'EARN' || tx.amountIls <= 0) continue;
    const desc = tx.description ?? '';
    if (!FLIGHT_EARN_TAG_RE.test(desc) || PLAN_PURCHASE_EARN_RE.test(desc)) continue;
    const orderMatch = ORDER_TAG_RE.exec(desc);
    if (orderMatch?.[1] && revokedOrderIds.has(orderMatch[1].trim())) continue;
    const createdMs = Date.parse(tx.createdAt);
    if (!Number.isFinite(createdMs) || createdMs > nowMs) continue;
    if (createdMs >= cutoffMs) txEarnCount24m += 1;
    if (lastEarnMs === null || createdMs > lastEarnMs) lastEarnMs = createdMs;
  }

  const qualifyingFlights24m = Math.max(txEarnCount24m, history.qualifyingFlights24m);
  const qualifyingSpendIls24m = history.qualifyingSpendIls24m;
  const rank = resolveCrewRank({
    qualifyingFlights24m,
    qualifyingSpendIls24m,
    hasFivePackTrack: history.hasFivePackTrack,
    hasTenPackTrack: history.hasTenPackTrack,
  });
  const rankIndex = CREW_RANKS.findIndex((candidate) => candidate.id === rank.id);
  const nextRank = rankIndex >= 0 && rankIndex + 1 < CREW_RANKS.length ? CREW_RANKS[rankIndex + 1] : null;
  const lastEarnDate = lastEarnMs !== null ? new Date(lastEarnMs) : null;
  const withinCurrencyWindow = isWithinCurrencyWindow(lastEarnDate, now);
  const currencyWindowEndsAt =
    withinCurrencyWindow && lastEarnDate
      ? new Date(lastEarnDate.getTime() + CURRENCY_BONUS_DAYS * MS_PER_DAY).toISOString().slice(0, 10)
      : null;

  return { rank, nextRank, qualifyingFlights24m, qualifyingSpendIls24m, withinCurrencyWindow, currencyWindowEndsAt };
}

/**
 * Aggregates rolling 24-month completed single flights and active/ended Flight Track orders
 * for dual-metric Crew Rank qualification (flights OR spend OR 5/10-pack shortcut).
 */
export async function fetchMember24mRankHistory(
  contactId: string,
  now: Date = new Date(),
  options: FetchMemberRankHistoryOptions = {}
): Promise<Member24mRankHistory> {
  const trimmedContactId = contactId.trim();
  if (!trimmedContactId) return { ...EMPTY_HISTORY };

  const strict = options.strict === true;
  const cutoff = new Date(now.getTime());
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RANK_ROLLING_MONTHS);
  const cutoffIso = cutoff.toISOString();
  const cutoffMs = cutoff.getTime();
  const nowMs = now.getTime();

  const [bookings, plans] = await Promise.all([
    fetchCompletedBookings24m(trimmedContactId, cutoffIso, cutoffMs, nowMs, strict),
    fetchPricingPlanTracks24m(trimmedContactId, cutoffIso, cutoffMs, nowMs, options.memberId, strict),
  ]);

  return {
    qualifyingFlights24m: bookings.qualifyingFlights24m,
    qualifyingSpendIls24m: bookings.qualifyingSpendIls24m + plans.qualifyingSpendIls24m,
    hasFivePackTrack: plans.hasFivePackTrack,
    hasTenPackTrack: plans.hasTenPackTrack,
  };
}
