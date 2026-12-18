import 'server-only';

import { z } from 'zod';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import {
  WELCOME_JUMPSEAT_MIN_ORDER_ILS, WINGMAN_ANNUAL_CAP, WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES, WINGMAN_REFERRER_GIFTCARD_ILS, WINGMAN_SETTLEMENT_DELAY_HOURS,
} from '@/lib/loyalty/loyalty-rules';
import { queryWixExtendedBookings } from './bookings-reader';
import { issueWingmanReferrerGiftCard, queryWixGiftCardsSince, sendWixGiftCardEmail, WixGiftCardIssueError, type WixGiftCardRecord } from './gift-cards-v1';
import { getWixLoyaltyAccountByContactId, resolveMemberCrewClubSnapshot, WixLoyaltyUpstreamError, type MemberCrewClubAccountSnapshot, type WixLoyaltyTransaction } from './loyalty';
import { getWixLoyaltyReferralSecret } from './loyalty-config';
import { sendWingmanGiftCardEmail } from './loyalty-referral-email';
import { deriveWingmanCouponCode, issueWingmanReferralCode, verifyWingmanReferralCode } from './loyalty-referral-token';
import { eqOrIn, findWixReferralContactsByPhone, upsertWixWingmanFriendContact } from './loyalty-referral-contacts';
import { getOrCreateWixReferringCustomer, isWixNativeReferralCode, lookupWixReferringCustomerByCode, registerWixReferredFriend, WixReferralProgramError } from './wix-referral-program';
import { fetchManagedWixJson, getManagedWixAppAuthEpoch, getManagedWixAppCredentials } from './managed-app-auth';
import {
  buildReferralPhoneQueryCandidates, canonicalizeReferralEmail, canonicalPhoneDigits,
  createWixWingmanCoupon, extractReferrerContactId, fetchWixReferralContact,
  isIneligibleReferralOrderStatus, meetsWingmanMinFlightDuration, phoneDigitVariants, resolveReferralOrderBookings,
  resolveReferralOrderCompletionMs, searchUsedWingmanPaidOrders, sha256Hex12, type ParsedWixContact, type ResolvedReferralBooking,
  type WixReferralOrder,
} from './loyalty-referral-wix';
import { buyerMatchesReferrerContact, hasBuyerPriorConfirmedBooking } from './loyalty-referral-settlement-guard';
import { recordWingmanClaimTraceability, recordWingmanPayoutTraceability } from './promo-traceability-orders';

const WIX_COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const WINGMAN_COUPON_NAME_MAX_LEN = 50;
const WINGMAN_COUPON_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const WINGMAN_LOOKBACK_DAYS = 180;
const MAX_SETTLEMENTS_PER_RUN = 10;
const SETTLEMENT_INSPECTION_DEADLINE_MS = 20_000;
const WINGMAN_READ_CACHE_TTL_MS = 60_000;
const MAX_WINGMAN_READ_CACHE_ENTRIES = 4;
const WINGMAN_GC_ORDER_TAG_RE = /\[wingman-gc:([^\]\s]+)\]/i;
const WINGMAN_GC_REF_TAG_RE = /\[ref:([^\]\s]+)\]/i;
const couponsQuerySchema = z.object({ coupons: z.array(z.unknown()).default([]) }).loose();

export type WingmanReferralErrorCode = 'self-referral' | 'existing-customer' | 'invalid-code' | 'annual-cap' | 'upstream';
const DEFAULT_ERROR_MESSAGES: Record<WingmanReferralErrorCode, string> = {
  'invalid-code': 'Invalid or unrecognized Wingman referral code.',
  'self-referral': 'You cannot claim your own Wingman referral code.',
  'existing-customer': 'Wingman referral discounts are for first-time SimDream pilots only.',
  'annual-cap': 'This Wingman referral code has reached its annual reward limit.',
  upstream: 'Wingman referral service is temporarily unavailable.',
};
export class WingmanReferralError extends Error {
  constructor(readonly code: WingmanReferralErrorCode, readonly status: number, message?: string) {
    super(message ?? DEFAULT_ERROR_MESSAGES[code]);
    this.name = 'WingmanReferralError';
  }
}

export interface MemberWingmanReferralStatus {
  unlocked: boolean; referralCode: string | null; annualRewardedCount: number; pendingCount: number;
  annualCap: number; friendDiscountIls: number; referrerGiftCardIls: number; minFlightMinutes: number;
}
export interface ClaimWingmanFriendCouponResult { code: string; discountIls: number; minOrderIls: number; }
export interface SettledWingmanReferralEntry { orderId: string; referrerContactId: string; giftCardId: string; code: string; amountIls: number; }
export interface FailedWingmanReferralEntry { orderId: string; referrerContactId: string; status: number; }
export interface SettleWingmanReferralsResult {
  inspectedCount: number; issuedCount: number; skippedCount: number; failedCount: number;
  hasMore: boolean;
  issued: SettledWingmanReferralEntry[]; failed: FailedWingmanReferralEntry[];
}

const upstreamError = (status: number, message: string) => new WingmanReferralError('upstream', status, message);
const wingmanReadCache = createTtlCache<string, { cards: WixGiftCardRecord[]; orders: WixReferralOrder[] }>({
  maxEntries: MAX_WINGMAN_READ_CACHE_ENTRIES,
  ttlMs: WINGMAN_READ_CACHE_TTL_MS,
  epoch: getManagedWixAppAuthEpoch,
});
const wingmanAnnualGiftCardsCache = createTtlCache<string, WixGiftCardRecord[]>({
  maxEntries: MAX_WINGMAN_READ_CACHE_ENTRIES,
  ttlMs: WINGMAN_READ_CACHE_TTL_MS,
  epoch: getManagedWixAppAuthEpoch,
});

/** Test seam: clears the short-lived read-only Wingman orders & gift-cards caches. */
export function resetWingmanReferralReadCacheForTests(): void { wingmanReadCache.clear(); wingmanAnnualGiftCardsCache.clear(); }

const utcMidnightIso = (ms: number): string => `${new Date(ms).toISOString().slice(0, 10)}T00:00:00.000Z`;
const computeWingmanOrdersLookbackIso = (now: Date): string => utcMidnightIso(now.getTime() - WINGMAN_LOOKBACK_DAYS * 86_400_000);
const computeWingmanLookbackIso = (now: Date): string =>
  utcMidnightIso(Math.min(Date.UTC(now.getUTCFullYear(), 0, 1), now.getTime() - WINGMAN_LOOKBACK_DAYS * 86_400_000));

async function fetchWingmanStatusListsCached(giftCardsSinceIso: string, ordersSinceIso: string): Promise<{ cards: WixGiftCardRecord[]; orders: WixReferralOrder[] }> {
  const cacheKey = `${giftCardsSinceIso}|${ordersSinceIso}`;
  const cached = wingmanReadCache.get(cacheKey);
  if (cached) return cached;
  const epoch = getManagedWixAppAuthEpoch();
  let cardsOk = true;
  let ordersOk = true;
  const [cards, orders] = await Promise.all([
    queryWixGiftCardsSince(giftCardsSinceIso).catch(() => { cardsOk = false; return [] as WixGiftCardRecord[]; }),
    searchUsedWingmanPaidOrders(upstreamError, { sinceIso: ordersSinceIso }).catch(() => { ordersOk = false; return [] as WixReferralOrder[]; }),
  ]);
  const value = { cards, orders };
  if (cardsOk && ordersOk) wingmanReadCache.set(cacheKey, value, { epoch });
  return value;
}

function fetchAnnualWingmanGiftCardsStrictCached(yearStartIso: string): Promise<WixGiftCardRecord[]> {
  return wingmanAnnualGiftCardsCache.getOrLoad(yearStartIso, () => queryWixGiftCardsSince(yearStartIso, { strict: true }));
}

async function hasExistingWingmanCoupon(code: string): Promise<boolean> {
  const parsed = await fetchManagedWixJson(WIX_COUPONS_QUERY_URL, {
    method: 'POST',
    body: { query: { filter: JSON.stringify({ 'specification.code': { $eq: code } }), paging: { limit: 1 } } },
    readOnly: true,
    onError: upstreamError,
    operation: 'Wix Coupons query',
    parse: couponsQuerySchema,
  });
  return parsed.coupons.length > 0;
}

function indexWingmanGiftCards(cards: readonly WixGiftCardRecord[], currentYear: number): { issuedOrderIds: Set<string>; annualCountByRefLower: Map<string, number> } {
  const issuedOrderIds = new Set<string>();
  const annualCountByRefLower = new Map<string, number>();
  for (const card of cards) {
    if (card.disabledDate) continue;
    const msg = card.personalizedMessage ?? '';
    const orderMatch = WINGMAN_GC_ORDER_TAG_RE.exec(msg);
    if (orderMatch?.[1]) issuedOrderIds.add(orderMatch[1]);
    const refMatch = WINGMAN_GC_REF_TAG_RE.exec(msg);
    const createdMs = refMatch?.[1] && card.createdDate ? Date.parse(card.createdDate) : NaN;
    if (refMatch?.[1] && Number.isFinite(createdMs) && new Date(createdMs).getUTCFullYear() === currentYear) {
      const key = refMatch[1].toLowerCase();
      annualCountByRefLower.set(key, (annualCountByRefLower.get(key) ?? 0) + 1);
    }
  }
  return { issuedOrderIds, annualCountByRefLower };
}

function countAnnualWingmanTransactions(transactions: readonly WixLoyaltyTransaction[], year: number): number {
  let count = 0;
  for (const tx of transactions) {
    if (!tx.description.includes('[wingman-gc:')) continue;
    const ms = Date.parse(tx.createdAt);
    if (Number.isFinite(ms) && new Date(ms).getUTCFullYear() === year) count += 1;
  }
  return count;
}

/** Returns a verified member's Wingman referral unlock status, signed code, and annual cap state. */
export async function getMemberWingmanReferralStatus(input: {
  memberId: string; contactId?: string; snapshot?: MemberCrewClubAccountSnapshot; now?: Date;
}): Promise<MemberWingmanReferralStatus> {
  const now = input.now ?? new Date();
  const currentYear = now.getUTCFullYear();
  const snapshot = input.snapshot ?? (await resolveMemberCrewClubSnapshot({ id: input.memberId, contactId: input.contactId }, now));
  const unlocked = snapshot.qualifyingFlights24m >= 1 || snapshot.qualifyingSpendIls24m > 0;
  const txAnnualCount = countAnnualWingmanTransactions(snapshot.recentTransactions, currentYear);
  const secret = getWixLoyaltyReferralSecret();
  const trimmedContactId = input.contactId?.trim();

  let annualRewardedCount = txAnnualCount, pendingCount = 0, nativeReferralCode: string | null = null;

  if (unlocked && trimmedContactId) {
    const [{ cards: existingCards, orders }, nativeCustomer] = await Promise.all([
      fetchWingmanStatusListsCached(computeWingmanLookbackIso(now), computeWingmanOrdersLookbackIso(now)),
      getOrCreateWixReferringCustomer(trimmedContactId).catch(() => null),
    ]);
    nativeReferralCode = nativeCustomer?.referralCode ?? null;
    const { issuedOrderIds, annualCountByRefLower } = indexWingmanGiftCards(existingCards, currentYear);
    annualRewardedCount = Math.max(txAnnualCount, annualCountByRefLower.get(trimmedContactId.toLowerCase()) ?? 0);

    const candidateOrders = orders.filter((order) => extractReferrerContactId(order) === trimmedContactId);
    const resolvedBookings = await resolveReferralOrderBookings(candidateOrders).catch(() => new Map<string, ResolvedReferralBooking>());
    const seenPendingOrderIds = new Set<string>();
    for (const order of candidateOrders) {
      const orderId = (order.id ?? order._id ?? '').trim();
      if (
        !orderId || isIneligibleReferralOrderStatus(order) || seenPendingOrderIds.has(orderId) ||
        order.buyerInfo?.contactId?.trim() === trimmedContactId || !meetsWingmanMinFlightDuration(order, resolvedBookings) ||
        issuedOrderIds.has(orderId) || snapshot.recentTransactions.some((tx) => tx.description.includes(`[wingman-gc:${orderId}]`))
      ) continue;
      seenPendingOrderIds.add(orderId);
      pendingCount += 1;
    }
    pendingCount = Math.min(pendingCount, Math.max(0, WINGMAN_ANNUAL_CAP - annualRewardedCount));
  }

  const referralCode = unlocked && trimmedContactId
    ? (nativeReferralCode ?? (secret ? await issueWingmanReferralCode({ contactId: trimmedContactId, memberId: input.memberId, secret }) : null))
    : null;
  return {
    unlocked, referralCode, annualRewardedCount, pendingCount, annualCap: WINGMAN_ANNUAL_CAP,
    friendDiscountIls: WINGMAN_FRIEND_PROMO_ILS, referrerGiftCardIls: WINGMAN_REFERRER_GIFTCARD_ILS,
    minFlightMinutes: WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  };
}

/** Verifies a Wingman referral code, enforces annual cap & first-time pilot rules, and mints a 90-day ₪50 Bookings coupon. */
export async function claimWingmanFriendCoupon(input: {
  referralCode: string; friendEmail: string; friendPhone: string; friendName?: string;
  secret?: string | null; memberAccessToken?: string | null; now?: Date;
}): Promise<ClaimWingmanFriendCouponResult> {
  const now = input.now ?? new Date();
  const trimmedCode = input.referralCode.trim();
  const isNativeWixReferral = isWixNativeReferralCode(trimmedCode);
  let referrerContactId: string | null = null;
  if (isNativeWixReferral) {
    try {
      referrerContactId = (await lookupWixReferringCustomerByCode(trimmedCode))?.contactId ?? null;
    } catch (error) {
      throw new WingmanReferralError('upstream', error instanceof WixReferralProgramError && error.status ? error.status : 503, 'Could not verify Wingman referral code.');
    }
  } else if (input.secret) {
    referrerContactId = (await verifyWingmanReferralCode(trimmedCode, input.secret))?.contactId ?? null;
  }
  if (!referrerContactId) throw new WingmanReferralError('invalid-code', 400);

  const referrerContact = await fetchWixReferralContact(referrerContactId, upstreamError);
  if (!referrerContact) throw new WingmanReferralError('invalid-code', 400);

  const normalizedFriendEmail = normalizeMemberEmail(input.friendEmail);
  const canonicalFriendEmail = canonicalizeReferralEmail(input.friendEmail);
  const friendPhones = phoneDigitVariants(input.friendPhone);
  if (
    referrerContact.emails.includes(normalizedFriendEmail) ||
    referrerContact.emails.map(canonicalizeReferralEmail).includes(canonicalFriendEmail) ||
    friendPhones.some((variant) => referrerContact.phones.includes(variant))
  ) {
    throw new WingmanReferralError('self-referral', 409);
  }

  const emailCandidates = canonicalFriendEmail === normalizedFriendEmail ? [normalizedFriendEmail] : [canonicalFriendEmail, normalizedFriendEmail];
  const phoneCandidates = buildReferralPhoneQueryCandidates(input.friendPhone);
  let hasPriorBooking = false, phoneContacts: { contactIds: string[]; hasWingmanReferredLabel: boolean } = { contactIds: [], hasWingmanReferredLabel: false };
  try {
    const [emailPriorRes, resolvedPhoneContacts] = await Promise.all([
      queryWixExtendedBookings({ $and: [eqOrIn('booking.contactDetails.email', emailCandidates), { 'booking.status': { $eq: 'CONFIRMED' } }] }, 1, 1, { allowTruncated: true }),
      findWixReferralContactsByPhone(phoneCandidates),
    ]);
    phoneContacts = resolvedPhoneContacts;
    hasPriorBooking = emailPriorRes.extendedBookings.length > 0;
    if (!hasPriorBooking && phoneContacts.contactIds.length > 0) {
      const phoneBookings = await queryWixExtendedBookings({ $and: [eqOrIn('booking.contactDetails.contactId', phoneContacts.contactIds), { 'booking.status': { $eq: 'CONFIRMED' } }] }, 1, 1, { allowTruncated: true });
      hasPriorBooking = phoneBookings.extendedBookings.length > 0;
    }
  } catch { throw new WingmanReferralError('upstream', 503, 'Could not verify pilot flight history.'); }
  if (hasPriorBooking) throw new WingmanReferralError('existing-customer', 409);

  const yearStartIso = new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString();
  const emailTag = await sha256Hex12(canonicalFriendEmail);
  const canonicalPhone = canonicalPhoneDigits(input.friendPhone);
  const phoneTag = canonicalPhone ? await sha256Hex12(canonicalPhone) : '';
  const legacyCode = `WINGMAN-${emailTag.slice(0, 8).toUpperCase()}`;
  const hmacSecret = input.secret?.trim() || getWixLoyaltyReferralSecret() || getManagedWixAppCredentials()?.clientSecret;
  const code = hmacSecret ? await deriveWingmanCouponCode(canonicalFriendEmail, hmacSecret) : legacyCode;
  let annualGiftCards: WixGiftCardRecord[], hasCurrentCoupon: boolean, hasLegacyCoupon: boolean;
  try {
    [annualGiftCards, hasCurrentCoupon, hasLegacyCoupon] = await Promise.all([
      fetchAnnualWingmanGiftCardsStrictCached(yearStartIso), hasExistingWingmanCoupon(code),
      legacyCode !== code ? hasExistingWingmanCoupon(legacyCode) : Promise.resolve(false),
    ]);
  } catch (error) {
    if (error instanceof WingmanReferralError) throw error;
    throw new WingmanReferralError('upstream', 503, 'Could not verify Wingman referral eligibility.');
  }
  const { annualCountByRefLower } = indexWingmanGiftCards(annualGiftCards, now.getUTCFullYear());
  if ((annualCountByRefLower.get(referrerContactId.toLowerCase()) ?? 0) >= WINGMAN_ANNUAL_CAP) throw new WingmanReferralError('annual-cap', 409);
  if (hasCurrentCoupon || hasLegacyCoupon || phoneContacts.hasWingmanReferredLabel) throw new WingmanReferralError('existing-customer', 409);

  const startTime = String(now.getTime());
  const expirationTime = String(now.getTime() + WINGMAN_COUPON_TTL_MS);
  const couponName = `Wingman ref:${referrerContactId}`.slice(0, WINGMAN_COUPON_NAME_MAX_LEN);
  await createWixWingmanCoupon(
    {
      name: couponName, code,
      tags: ['wingman', `friend:${emailTag}`, ...(phoneTag ? [`phone:${phoneTag}`] : [])],
      // Wix Coupons V2 allows EITHER `minimumSubtotal` OR `scope` (never both); ₪690 enforces the >= 60m flight floor.
      startTime, expirationTime, moneyOffAmount: WINGMAN_FRIEND_PROMO_ILS, minimumSubtotal: WELCOME_JUMPSEAT_MIN_ORDER_ILS,
      usageLimit: 1, limitPerCustomer: 1, limitedToOneItem: true, active: true,
    },
    upstreamError,
    () => new WingmanReferralError('existing-customer', 409)
  );
  const [friendContact] = await Promise.all([
    upsertWixWingmanFriendContact({ friendEmail: normalizedFriendEmail, friendPhone: input.friendPhone, ...(input.friendName?.trim() ? { friendName: input.friendName.trim() } : {}) }).catch(() => null),
    isNativeWixReferral && input.memberAccessToken?.trim() ? registerWixReferredFriend(input.memberAccessToken, trimmedCode).catch(() => false) : Promise.resolve(false),
  ]);
  await recordWingmanClaimTraceability({
    code, friendEmail: normalizedFriendEmail, friendPhone: input.friendPhone.trim(), referrerContactId, discountIls: WINGMAN_FRIEND_PROMO_ILS, now,
    ...(friendContact?.contactId ? { friendContactId: friendContact.contactId } : {}), ...(input.friendName?.trim() ? { friendName: input.friendName.trim() } : {}),
    ...(referrerContact.primaryEmail ? { referrerEmail: referrerContact.primaryEmail } : {}), ...(referrerContact.fullName ? { referrerName: referrerContact.fullName } : {}),
  });
  return { code, discountIls: WINGMAN_FRIEND_PROMO_ILS, minOrderIls: WELCOME_JUMPSEAT_MIN_ORDER_ILS };
}

/** Settles eligible paid Wingman referral orders >= 24h after completion by minting a ₪100 Wix Gift Card. */
export async function settleEligibleWingmanReferrals(options?: { now?: Date }): Promise<SettleWingmanReferralsResult> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const delayMs = WINGMAN_SETTLEMENT_DELAY_HOURS * 3_600_000;
  const currentYear = now.getUTCFullYear();
  const [existingCards, orders] = await Promise.all([
    queryWixGiftCardsSince(computeWingmanLookbackIso(now), { strict: true }),
    searchUsedWingmanPaidOrders(upstreamError, { strict: true, sinceIso: computeWingmanOrdersLookbackIso(now) }),
  ]);

  const wingmanOrders = orders.filter((order) => Boolean(extractReferrerContactId(order)));
  const resolvedBookings = await resolveReferralOrderBookings(wingmanOrders);
  const { issuedOrderIds, annualCountByRefLower } = indexWingmanGiftCards(existingCards, currentYear);
  const loyaltyCache = new Map<string, Awaited<ReturnType<typeof getWixLoyaltyAccountByContactId>>>();
  const contactCache = new Map<string, ParsedWixContact | null>();
  const issued: SettledWingmanReferralEntry[] = [], failed: FailedWingmanReferralEntry[] = [];
  let inspectedCount = 0, skippedCount = 0, attemptedCount = 0, hasMore = false;
  const runStartedAtMs = Date.now();

  for (const order of wingmanOrders) {
    const orderId = (order.id ?? order._id ?? '').trim();
    const referrerContactId = extractReferrerContactId(order);
    const refKeyLower = referrerContactId ? referrerContactId.toLowerCase() : '';
    const completionMs = resolveReferralOrderCompletionMs(order, resolvedBookings);
    if (
      !orderId || !referrerContactId || isIneligibleReferralOrderStatus(order) ||
      order.buyerInfo?.contactId?.trim() === referrerContactId || !meetsWingmanMinFlightDuration(order, resolvedBookings) ||
      !Number.isFinite(completionMs) || nowMs - completionMs < delayMs || issuedOrderIds.has(orderId) ||
      (annualCountByRefLower.get(refKeyLower) ?? 0) >= WINGMAN_ANNUAL_CAP
    ) { inspectedCount += 1; skippedCount += 1; continue; }
    if (attemptedCount >= MAX_SETTLEMENTS_PER_RUN || Date.now() - runStartedAtMs >= SETTLEMENT_INSPECTION_DEADLINE_MS) {
      hasMore = true; break;
    }
    inspectedCount += 1;
    let countedAttempt = false;

    try {
      if (!loyaltyCache.has(referrerContactId)) {
        loyaltyCache.set(referrerContactId, await getWixLoyaltyAccountByContactId(referrerContactId, { strict: true, maxPages: 10 }));
      }
      const loyaltyAccount = loyaltyCache.get(referrerContactId) ?? null;
      const txAlreadyIssued = loyaltyAccount?.transactions.some((tx) => tx.description.includes(`[wingman-gc:${orderId}]`)) ?? false;
      const txAnnual = loyaltyAccount ? countAnnualWingmanTransactions(loyaltyAccount.transactions, currentYear) : 0;
      const effectiveAnnual = Math.max(annualCountByRefLower.get(refKeyLower) ?? 0, txAnnual);
      if (txAlreadyIssued || effectiveAnnual >= WINGMAN_ANNUAL_CAP) { skippedCount += 1; continue; }

      const buyerContactId = order.buyerInfo?.contactId?.trim();
      const [referrerContact, buyerContact] = await Promise.all([
        contactCache.has(referrerContactId)
          ? Promise.resolve(contactCache.get(referrerContactId) ?? null)
          : fetchWixReferralContact(referrerContactId, upstreamError).then((c) => { contactCache.set(referrerContactId, c); return c; }),
        !buyerContactId
          ? Promise.resolve(null)
          : contactCache.has(buyerContactId)
            ? Promise.resolve(contactCache.get(buyerContactId) ?? null)
            : fetchWixReferralContact(buyerContactId, upstreamError).then((c) => { contactCache.set(buyerContactId, c); return c; }),
      ]);
      if (
        buyerMatchesReferrerContact(order, referrerContact, buyerContact, resolvedBookings) ||
        (await hasBuyerPriorConfirmedBooking({ order, buyerContact, resolvedBookings, completionMs }))
      ) { skippedCount += 1; continue; }
      attemptedCount += 1;
      countedAttempt = true;
      const minted = await issueWingmanReferrerGiftCard({
        referrerContactId, friendOrderId: orderId, amountIls: WINGMAN_REFERRER_GIFTCARD_ILS,
        ...(referrerContact?.primaryEmail ? { recipientEmail: referrerContact.primaryEmail } : {}),
        ...(referrerContact?.fullName ? { recipientName: referrerContact.fullName } : {}),
      });
      issuedOrderIds.add(orderId);
      annualCountByRefLower.set(refKeyLower, effectiveAnnual + 1);
      if (referrerContact?.primaryEmail) {
        await (minted.code.includes('*')
          ? sendWixGiftCardEmail(minted.giftCardId, referrerContact.primaryEmail)
          : sendWingmanGiftCardEmail({
              recipientEmail: referrerContact.primaryEmail, code: minted.code, amountIls: minted.amountIls, friendOrderId: orderId,
              ...(referrerContact.fullName ? { recipientName: referrerContact.fullName } : {}),
            })
        ).catch(() => false);
      }
      const couponCode = order.coupon?.code?.trim() || order.appliedDiscounts.find((d) => d.coupon?.code?.trim())?.coupon?.code?.trim();
      const buyerEmail = order.buyerInfo?.email?.trim() || buyerContact?.primaryEmail;
      const buyerPhone = order.billingInfo?.contactDetails?.phone?.trim();
      await recordWingmanPayoutTraceability({
        orderId, referrerContactId, payoutGiftCardId: minted.giftCardId, now,
        ...(couponCode ? { couponCode } : {}), ...(buyerContactId ? { buyerContactId } : {}),
        ...(buyerEmail ? { buyerEmail } : {}), ...(buyerPhone ? { buyerPhone } : {}),
        ...(buyerContact?.fullName ? { buyerName: buyerContact.fullName } : {}), ...(referrerContact?.primaryEmail ? { referrerEmail: referrerContact.primaryEmail } : {}),
      });
      issued.push({ orderId, referrerContactId, ...minted });
    } catch (error) {
      if (!countedAttempt) attemptedCount += 1;
      const status =
        error instanceof WixGiftCardIssueError || error instanceof WixLoyaltyUpstreamError ? (error.status ?? 503)
          : error instanceof WingmanReferralError ? error.status : 503;
      console.error('Wingman referral settlement order failed', status);
      failed.push({ orderId, referrerContactId, status });
    }
  }

  return { inspectedCount, issuedCount: issued.length, skippedCount, failedCount: failed.length, hasMore, issued, failed };
}
