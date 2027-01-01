import 'server-only';

import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/utils';
import { hmacSha256Hex, sha256Hex } from '@/lib/security/web-crypto';
import {
  WELCOME_JUMPSEAT_MIN_ORDER_ILS, WINGMAN_ANNUAL_CAP, WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES, WINGMAN_REFERRER_GIFTCARD_ILS, WINGMAN_SETTLEMENT_DELAY_HOURS,
} from '@/lib/loyalty/loyalty-rules';
import { queryWixExtendedBookings } from './bookings-reader';
import { issueWingmanReferrerGiftCard, sendWixGiftCardEmail, WixGiftCardIssueError } from './gift-cards-v1';
import { resolveMemberCrewClubSnapshot, WixLoyaltyUpstreamError, type MemberCrewClubAccountSnapshot, type WixLoyaltyTransaction } from './loyalty';
import { getWixLoyaltyReferralSecret } from './loyalty-config';
import { sendWingmanGiftCardEmail } from './loyalty-referral-email';
import {
  clearWingmanPayoutCaches, countPendingWingmanCouponsForReferrer, createWingmanPayoutIndex,
  fetchReferrerWingmanPayoutsCached, fetchWingmanOrdersCached, indexWingmanLedgerRows,
  loadBatchWingmanLedgerPayouts, mergeReferrerEmailGiftCards, recordIssuedWingmanPayout, type WingmanGiftCardLike,
} from './loyalty-referral-payouts';
import { deriveWingmanCouponCode, issueWingmanReferralCode, verifyWingmanReferralCode } from './loyalty-referral-token';
import { eqOrIn, findWixReferralContactsByPhone, upsertWixWingmanFriendContact } from './loyalty-referral-contacts';
import { getOrCreateWixReferringCustomer, isWixNativeReferralCode, lookupWixReferringCustomerByCode, registerWixReferredFriend, WixReferralProgramError } from './wix-referral-program';
import { fetchManagedWixJson } from './managed-app-auth';
import {
  buildReferralPhoneQueryCandidates, canonicalizeReferralEmail, canonicalPhoneDigits,
  createWixWingmanCoupon, extractReferrerContactId, fetchWixReferralContact,
  isIneligibleReferralOrderStatus, meetsWingmanMinFlightDuration, phoneDigitVariants, resolveReferralOrderBookings,
  resolveReferralOrderCompletionMs, searchUsedWingmanPaidOrders, type ParsedWixContact, type ResolvedReferralBooking,
} from './loyalty-referral-wix';
import { buyerMatchesReferrerContact, hasBuyerPriorConfirmedBooking } from './loyalty-referral-settlement-guard';
import { recordWingmanClaimTraceability, recordWingmanPayoutTraceability } from './promo-traceability-orders';

const WIX_COUPONS_QUERY_URL = 'https://www.wixapis.com/stores/v2/coupons/query';
const WINGMAN_COUPON_NAME_MAX_LEN = 50;
const WINGMAN_COUPON_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_PENDING_WINGMAN_COUPONS_PER_REFERRER = 25;
const WINGMAN_LOOKBACK_DAYS = 365;
const MAX_SETTLEMENTS_PER_RUN = 10;
const SETTLEMENT_INSPECTION_DEADLINE_MS = 20_000;
const SETTLEMENT_MIN_REMAINING_MS = 3_000;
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
  inspectedCount: number; issuedCount: number; skippedCount: number; failedCount: number; emailFailedCount: number;
  hasMore: boolean;
  issued: SettledWingmanReferralEntry[]; failed: FailedWingmanReferralEntry[];
}

const upstreamError = (status: number, message: string) => new WingmanReferralError('upstream', status, message);

/** Test seam: clears the short-lived read-only Wingman orders & referrer payout caches. */
export function resetWingmanReferralReadCacheForTests(): void { clearWingmanPayoutCaches(); }

const utcMidnightIso = (ms: number): string => `${new Date(ms).toISOString().slice(0, 10)}T00:00:00.000Z`;
const computeWingmanOrdersLookbackIso = (now: Date): string => utcMidnightIso(now.getTime() - WINGMAN_LOOKBACK_DAYS * 86_400_000);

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
  memberId: string; contactId?: string; email?: string; snapshot?: MemberCrewClubAccountSnapshot; now?: Date;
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
    const [payouts, orders, nativeCustomer] = await Promise.all([
      fetchReferrerWingmanPayoutsCached({
        referrerContactId: trimmedContactId,
        emails: input.email ? [input.email] : [],
        currentYear,
        strict: false,
        onError: upstreamError,
      }),
      fetchWingmanOrdersCached(computeWingmanOrdersLookbackIso(now), upstreamError),
      getOrCreateWixReferringCustomer(trimmedContactId).catch(() => null),
    ]);
    nativeReferralCode = nativeCustomer?.referralCode ?? null;
    annualRewardedCount = Math.max(txAnnualCount, payouts.annualCount);

    const candidateOrders = orders.filter((order) => extractReferrerContactId(order) === trimmedContactId);
    const resolvedBookings = await resolveReferralOrderBookings(candidateOrders).catch(() => new Map<string, ResolvedReferralBooking>());
    const seenPendingOrderIds = new Set<string>();
    for (const order of candidateOrders) {
      const orderId = (order.id ?? order._id ?? '').trim();
      if (
        !orderId || isIneligibleReferralOrderStatus(order) || seenPendingOrderIds.has(orderId) ||
        order.buyerInfo?.contactId?.trim() === trimmedContactId || !meetsWingmanMinFlightDuration(order, resolvedBookings) ||
        payouts.issuedOrderIds.has(orderId) || snapshot.recentTransactions.some((tx) => tx.description.includes(`[wingman-gc:${orderId}]`))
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

  const hmacSecret = input.secret?.trim() || getWixLoyaltyReferralSecret();
  if (!hmacSecret) throw new WingmanReferralError('upstream', 503, 'Wingman referral service is temporarily unavailable.');
  const canonicalPhone = canonicalPhoneDigits(input.friendPhone);
  const [emailTagHex, phoneTagHex, legacyUnkeyedTag, code] = await Promise.all([
    hmacSha256Hex(hmacSecret, `wingman-friend:${canonicalFriendEmail}`),
    canonicalPhone ? hmacSha256Hex(hmacSecret, `wingman-phone:${canonicalPhone}`) : Promise.resolve(''),
    sha256Hex(canonicalFriendEmail, 8),
    deriveWingmanCouponCode(canonicalFriendEmail, hmacSecret),
  ]);
  const emailTag = emailTagHex.slice(0, 12);
  const phoneTag = phoneTagHex.slice(0, 12);
  const legacyHmacCode = code.slice(0, 16);
  const legacyUnkeyedCode = `WINGMAN-${legacyUnkeyedTag.toUpperCase()}`;
  const legacyCodes = [...new Set([legacyHmacCode, legacyUnkeyedCode].filter((c) => c !== code))];
  const couponName = `Wingman ref:${referrerContactId}`.slice(0, WINGMAN_COUPON_NAME_MAX_LEN);
  let referrerPayouts: { issuedOrderIds: Set<string>; annualCount: number }, hasCurrentCoupon: boolean, hasLegacyCoupon: boolean, pendingReferrerCoupons: number;
  try {
    const legacyChecks = Promise.all(legacyCodes.map((c) => hasExistingWingmanCoupon(c))).then((flags) => flags.some(Boolean));
    [referrerPayouts, hasCurrentCoupon, hasLegacyCoupon, pendingReferrerCoupons] = await Promise.all([
      fetchReferrerWingmanPayoutsCached({ referrerContactId, emails: referrerContact.emails, currentYear: now.getUTCFullYear(), strict: true, onError: upstreamError }),
      hasExistingWingmanCoupon(code),
      legacyChecks,
      countPendingWingmanCouponsForReferrer(couponName, now.getTime() - WINGMAN_COUPON_TTL_MS, now.getTime(), upstreamError),
    ]);
  } catch (error) {
    if (error instanceof WingmanReferralError) throw error;
    throw new WingmanReferralError('upstream', 503, 'Could not verify Wingman referral eligibility.');
  }
  if (referrerPayouts.annualCount >= WINGMAN_ANNUAL_CAP || pendingReferrerCoupons >= MAX_PENDING_WINGMAN_COUPONS_PER_REFERRER) {
    throw new WingmanReferralError('annual-cap', 409);
  }
  if (hasCurrentCoupon || hasLegacyCoupon || phoneContacts.hasWingmanReferredLabel) throw new WingmanReferralError('existing-customer', 409);

  const startTime = String(now.getTime());
  const expirationTime = String(now.getTime() + WINGMAN_COUPON_TTL_MS);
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
export async function settleEligibleWingmanReferrals(options?: { now?: Date; siteOrigin?: string }): Promise<SettleWingmanReferralsResult> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const delayMs = WINGMAN_SETTLEMENT_DELAY_HOURS * 3_600_000;
  const currentYear = now.getUTCFullYear();
  const orders = await searchUsedWingmanPaidOrders(upstreamError, { strict: true, sinceIso: computeWingmanOrdersLookbackIso(now) });
  const wingmanOrders = orders.filter((order) => Boolean(extractReferrerContactId(order)));
  if (wingmanOrders.length === 0) {
    return { inspectedCount: 0, issuedCount: 0, skippedCount: 0, failedCount: 0, emailFailedCount: 0, hasMore: false, issued: [], failed: [] };
  }

  const runStartedAtMs = Date.now();
  const batchDeadlineAtMs = runStartedAtMs + SETTLEMENT_INSPECTION_DEADLINE_MS;
  const resolvedBookings = await resolveReferralOrderBookings(wingmanOrders, { deadlineAtMs: batchDeadlineAtMs });

  const issued: SettledWingmanReferralEntry[] = [], failed: FailedWingmanReferralEntry[] = [];
  let inspectedCount = 0, skippedCount = 0, attemptedCount = 0, emailFailedCount = 0, hasMore = false;
  const eligible: Array<{ order: (typeof wingmanOrders)[number]; orderId: string; referrerContactId: string; completionMs: number }> = [];
  for (const order of wingmanOrders) {
    const orderId = (order.id ?? order._id ?? '').trim();
    const referrerContactId = extractReferrerContactId(order);
    const completionMs = resolveReferralOrderCompletionMs(order, resolvedBookings);
    if (
      !orderId || !referrerContactId || isIneligibleReferralOrderStatus(order) ||
      order.buyerInfo?.contactId?.trim() === referrerContactId || !meetsWingmanMinFlightDuration(order, resolvedBookings) ||
      !Number.isFinite(completionMs) || nowMs - completionMs < delayMs
    ) { inspectedCount += 1; skippedCount += 1; continue; }
    eligible.push({ order, orderId, referrerContactId, completionMs });
  }
  // Oldest matured orders first so newest failing orders never starve older healthy payouts.
  eligible.sort((a, b) => a.completionMs - b.completionMs);

  const uniqueReferrerIds = [...new Set(eligible.map((e) => e.referrerContactId))];
  const ledgerRows = await loadBatchWingmanLedgerPayouts({
    referrerContactIds: uniqueReferrerIds, strict: true, deadlineAtMs: batchDeadlineAtMs,
    settledSinceIso: computeWingmanOrdersLookbackIso(now),
  });
  const payoutIndex = createWingmanPayoutIndex();
  indexWingmanLedgerRows(payoutIndex, ledgerRows, currentYear);

  const contactCache = new Map<string, ParsedWixContact | null>();
  const emailGiftCardsCache = new Map<string, WingmanGiftCardLike[]>();
  const mergedReferrerIds = new Set<string>();
  const loadContact = (id: string) =>
    contactCache.has(id)
      ? Promise.resolve(contactCache.get(id) ?? null)
      : fetchWixReferralContact(id, upstreamError).then((c) => { contactCache.set(id, c); return c; });

  for (const { order, orderId, referrerContactId, completionMs } of eligible) {
    const refKeyLower = referrerContactId.toLowerCase();
    const referrerMerged = mergedReferrerIds.has(referrerContactId);
    if (referrerMerged && (payoutIndex.issuedOrderIds.has(orderId) || (payoutIndex.annualKeysByRefLower.get(refKeyLower)?.size ?? 0) >= WINGMAN_ANNUAL_CAP)) {
      inspectedCount += 1; skippedCount += 1; continue;
    }
    if (attemptedCount >= MAX_SETTLEMENTS_PER_RUN || batchDeadlineAtMs - Date.now() < SETTLEMENT_MIN_REMAINING_MS) {
      hasMore = true; break;
    }
    inspectedCount += 1;
    let countedAttempt = false;

    try {
      // Evict disabled Wingman gift cards once per referrer before trusting ledger issued/annual-cap state.
      const referrerContact = await loadContact(referrerContactId);
      if (!mergedReferrerIds.has(referrerContactId)) {
        if (referrerContact?.emails.length) {
          await mergeReferrerEmailGiftCards({
            index: payoutIndex, emails: referrerContact.emails, currentYear,
            emailCache: emailGiftCardsCache, onError: upstreamError, deadlineAtMs: batchDeadlineAtMs,
          });
        }
        mergedReferrerIds.add(referrerContactId);
      }
      if (payoutIndex.issuedOrderIds.has(orderId) || (payoutIndex.annualKeysByRefLower.get(refKeyLower)?.size ?? 0) >= WINGMAN_ANNUAL_CAP) {
        skippedCount += 1; continue;
      }

      const buyerContactId = order.buyerInfo?.contactId?.trim();
      const buyerContact = buyerContactId ? await loadContact(buyerContactId) : null;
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
      recordIssuedWingmanPayout(payoutIndex, refKeyLower, orderId);
      let emailNote: string | undefined;
      if (referrerContact?.primaryEmail) {
        let delivered = false;
        let usedWixFallback = false;
        if (!minted.code.includes('*')) {
          delivered = await sendWingmanGiftCardEmail({
            recipientEmail: referrerContact.primaryEmail, code: minted.code, amountIls: minted.amountIls, friendOrderId: orderId,
            ...(referrerContact.fullName ? { recipientName: referrerContact.fullName } : {}),
            ...(options?.siteOrigin ? { siteOrigin: options.siteOrigin } : {}),
          }).catch(() => false);
        }
        if (!delivered) {
          usedWixFallback = true;
          delivered = await sendWixGiftCardEmail(minted.giftCardId, referrerContact.primaryEmail).catch(() => false);
        }
        if (delivered) emailNote = usedWixFallback ? 'wixEmailSent:1' : 'emailSent:1';
        else { emailFailedCount += 1; emailNote = `emailFailedAt:${nowMs}`; console.error('Wingman referral gift card email failed', { orderId }); }
      }
      const couponCode = order.coupon?.code?.trim() || order.appliedDiscounts.find((d) => d.coupon?.code?.trim())?.coupon?.code?.trim();
      const buyerEmail = order.buyerInfo?.email?.trim() || buyerContact?.primaryEmail;
      const buyerPhone = order.billingInfo?.contactDetails?.phone?.trim();
      await recordWingmanPayoutTraceability({
        orderId, referrerContactId, payoutGiftCardId: minted.giftCardId, now,
        ...(couponCode ? { couponCode } : {}), ...(buyerContactId ? { buyerContactId } : {}),
        ...(buyerEmail ? { buyerEmail } : {}), ...(buyerPhone ? { buyerPhone } : {}),
        ...(buyerContact?.fullName ? { buyerName: buyerContact.fullName } : {}), ...(referrerContact?.primaryEmail ? { referrerEmail: referrerContact.primaryEmail } : {}),
        ...(emailNote ? { notes: emailNote } : {}),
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

  return { inspectedCount, issuedCount: issued.length, skippedCount, failedCount: failed.length, emailFailedCount, hasMore, issued, failed };
}
