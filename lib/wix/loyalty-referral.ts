import 'server-only';

import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import {
  WELCOME_JUMPSEAT_MIN_ORDER_ILS, WINGMAN_ANNUAL_CAP, WINGMAN_FRIEND_PROMO_ILS,
  WINGMAN_REFERRAL_MIN_DURATION_MINUTES, WINGMAN_REFERRER_GIFTCARD_ILS, WINGMAN_SETTLEMENT_DELAY_HOURS,
} from '@/lib/loyalty/loyalty-rules';
import { queryWixExtendedBookings } from './bookings-reader';
import { issueWingmanReferrerGiftCard, queryWixGiftCardsSince, WixGiftCardIssueError, type WixGiftCardRecord } from './gift-card-issuer';
import { getWixLoyaltyAccountByContactId, resolveMemberCrewClubSnapshot, type MemberCrewClubAccountSnapshot, type WixLoyaltyTransaction } from './loyalty';
import { getWixLoyaltyReferralSecret } from './loyalty-config';
import { sendWingmanGiftCardEmail } from './loyalty-referral-email';
import { issueWingmanReferralCode, verifyWingmanReferralCode } from './loyalty-referral-token';
import { getOrCreateWixReferringCustomer, isWixNativeReferralCode, lookupWixReferringCustomerByCode, registerWixReferredFriend } from './wix-referral-program';
import {
  createWixWingmanCoupon, extractReferrerContactId, fetchWixReferralContact, hasExistingWingmanCouponForEmailTag,
  isIneligibleReferralOrderStatus, meetsWingmanMinFlightDuration, phoneDigitVariants, resolveReferralOrderBookings,
  resolveReferralOrderCompletionMs, searchPaidWixOrders, sha256Hex12, type ParsedWixContact, type ResolvedReferralBooking,
} from './loyalty-referral-wix';

const COUPON_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const COUPON_RANDOM_LENGTH = 8;
const WINGMAN_COUPON_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const WINGMAN_GC_ORDER_TAG_RE = /\[wingman-gc:([^\]\s]+)\]/i;
const WINGMAN_GC_REF_TAG_RE = /\[ref:([^\]\s]+)\]/i;

export type WingmanReferralErrorCode = 'self-referral' | 'existing-customer' | 'invalid-code' | 'annual-cap' | 'upstream';

const DEFAULT_ERROR_MESSAGES: Record<WingmanReferralErrorCode, string> = {
  'invalid-code': 'Invalid or unrecognized Wingman referral code.',
  'self-referral': 'You cannot claim your own Wingman referral code.',
  'existing-customer': 'Wingman referral discounts are for first-time SimDream pilots only.',
  'annual-cap': 'This Wingman referral code has reached its annual reward limit.',
  upstream: 'Wingman referral service is temporarily unavailable.',
};

export class WingmanReferralError extends Error {
  constructor(
    readonly code: WingmanReferralErrorCode,
    readonly status: number,
    message?: string
  ) {
    super(message ?? DEFAULT_ERROR_MESSAGES[code]);
    this.name = 'WingmanReferralError';
  }
}

export interface MemberWingmanReferralStatus {
  unlocked: boolean;
  referralCode: string | null;
  annualRewardedCount: number;
  pendingCount: number;
  annualCap: number;
  friendDiscountIls: number;
  referrerGiftCardIls: number;
  minFlightMinutes: number;
}

export interface ClaimWingmanFriendCouponResult {
  code: string;
  discountIls: number;
  minOrderIls: number;
}

export interface SettledWingmanReferralEntry {
  orderId: string;
  referrerContactId: string;
  giftCardId: string;
  code: string;
  amountIls: number;
}

export interface SettleWingmanReferralsResult {
  inspectedCount: number;
  issuedCount: number;
  skippedCount: number;
  issued: SettledWingmanReferralEntry[];
}

const upstreamError = (status: number, message: string) => new WingmanReferralError('upstream', status, message);

function generateWingmanCouponCode(): string {
  const bytes = new Uint8Array(COUPON_RANDOM_LENGTH);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (const byte of bytes) suffix += COUPON_ALPHABET[byte & 31];
  return `WINGMAN-${suffix}`;
}

function indexWingmanGiftCards(cards: readonly WixGiftCardRecord[]): {
  issuedOrderIds: Set<string>;
  annualCountByRefLower: Map<string, number>;
} {
  const issuedOrderIds = new Set<string>();
  const annualCountByRefLower = new Map<string, number>();
  for (const card of cards) {
    const msg = card.personalizedMessage ?? '';
    const orderMatch = WINGMAN_GC_ORDER_TAG_RE.exec(msg);
    if (orderMatch?.[1]) issuedOrderIds.add(orderMatch[1]);
    const refMatch = WINGMAN_GC_REF_TAG_RE.exec(msg);
    if (refMatch?.[1]) {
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
  memberId: string;
  contactId?: string;
  snapshot?: MemberCrewClubAccountSnapshot;
  now?: Date;
}): Promise<MemberWingmanReferralStatus> {
  const now = input.now ?? new Date();
  const currentYear = now.getUTCFullYear();
  const snapshot =
    input.snapshot ?? (await resolveMemberCrewClubSnapshot({ id: input.memberId, contactId: input.contactId }, now));
  const unlocked = snapshot.qualifyingFlights24m >= 1 || snapshot.totalEarnedIls > 0;
  const txAnnualCount = countAnnualWingmanTransactions(snapshot.recentTransactions, currentYear);
  const secret = getWixLoyaltyReferralSecret();
  const trimmedContactId = input.contactId?.trim();

  let annualRewardedCount = txAnnualCount;
  let pendingCount = 0;
  let nativeReferralCode: string | null = null;

  if (unlocked && trimmedContactId) {
    const yearStartIso = new Date(Date.UTC(currentYear, 0, 1)).toISOString();
    const [existingCards, orders, nativeCustomer] = await Promise.all([
      queryWixGiftCardsSince(yearStartIso).catch(() => []),
      searchPaidWixOrders(upstreamError).catch(() => []),
      getOrCreateWixReferringCustomer(trimmedContactId).catch(() => null),
    ]);
    nativeReferralCode = nativeCustomer?.referralCode ?? null;

    const { issuedOrderIds, annualCountByRefLower } = indexWingmanGiftCards(existingCards);
    annualRewardedCount = Math.max(txAnnualCount, annualCountByRefLower.get(trimmedContactId.toLowerCase()) ?? 0);

    const candidateOrders = orders.filter((order) => extractReferrerContactId(order) === trimmedContactId);
    const resolvedBookings = await resolveReferralOrderBookings(candidateOrders).catch(
      () => new Map<string, ResolvedReferralBooking>()
    );

    const seenPendingOrderIds = new Set<string>();
    for (const order of candidateOrders) {
      const orderId = (order.id ?? order._id ?? '').trim();
      if (
        !orderId ||
        isIneligibleReferralOrderStatus(order) ||
        seenPendingOrderIds.has(orderId) ||
        order.buyerInfo?.contactId?.trim() === trimmedContactId ||
        !meetsWingmanMinFlightDuration(order, resolvedBookings) ||
        issuedOrderIds.has(orderId) ||
        snapshot.recentTransactions.some((tx) => tx.description.includes(`[wingman-gc:${orderId}]`))
      ) {
        continue;
      }
      seenPendingOrderIds.add(orderId);
      pendingCount += 1;
    }
  }

  const referralCode =
    unlocked && trimmedContactId
      ? (nativeReferralCode ??
        (secret ? await issueWingmanReferralCode({ contactId: trimmedContactId, memberId: input.memberId, secret }) : null))
      : null;
  return {
    unlocked,
    referralCode,
    annualRewardedCount,
    pendingCount,
    annualCap: WINGMAN_ANNUAL_CAP,
    friendDiscountIls: WINGMAN_FRIEND_PROMO_ILS,
    referrerGiftCardIls: WINGMAN_REFERRER_GIFTCARD_ILS,
    minFlightMinutes: WINGMAN_REFERRAL_MIN_DURATION_MINUTES,
  };
}

/** Verifies a Wingman referral code, enforces annual cap & first-time pilot rules, and mints a 90-day ₪50 Bookings coupon. */
export async function claimWingmanFriendCoupon(input: {
  referralCode: string;
  friendEmail: string;
  friendPhone: string;
  secret?: string | null;
  memberAccessToken?: string | null;
  now?: Date;
}): Promise<ClaimWingmanFriendCouponResult> {
  const now = input.now ?? new Date();
  const trimmedCode = input.referralCode.trim();
  const isNativeWixReferral = isWixNativeReferralCode(trimmedCode);
  let referrerContactId: string | null = null;
  if (isNativeWixReferral) {
    referrerContactId = (await lookupWixReferringCustomerByCode(trimmedCode))?.contactId ?? null;
  } else if (input.secret) {
    referrerContactId = (await verifyWingmanReferralCode(trimmedCode, input.secret))?.contactId ?? null;
  }
  if (!referrerContactId) throw new WingmanReferralError('invalid-code', 400);

  const referrerContact = await fetchWixReferralContact(referrerContactId, upstreamError);
  if (!referrerContact) throw new WingmanReferralError('invalid-code', 400);

  const normalizedFriendEmail = normalizeMemberEmail(input.friendEmail);
  const friendPhones = phoneDigitVariants(input.friendPhone);
  if (
    referrerContact.emails.includes(normalizedFriendEmail) ||
    friendPhones.some((variant) => referrerContact.phones.includes(variant))
  ) {
    throw new WingmanReferralError('self-referral', 409);
  }

  let priorBookings: unknown[];
  try {
    const result = await queryWixExtendedBookings(
      { $and: [{ 'booking.contactDetails.email': { $eq: normalizedFriendEmail } }, { 'booking.status': { $eq: 'CONFIRMED' } }] },
      10,
      1
    );
    priorBookings = result.extendedBookings;
  } catch {
    throw new WingmanReferralError('upstream', 503, 'Could not verify pilot flight history.');
  }
  if (priorBookings.length > 0) throw new WingmanReferralError('existing-customer', 409);

  const yearStartIso = new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString();
  const emailTag = await sha256Hex12(normalizedFriendEmail);
  let annualGiftCards: Awaited<ReturnType<typeof queryWixGiftCardsSince>>;
  let alreadyClaimedCoupon: boolean;
  try {
    [annualGiftCards, alreadyClaimedCoupon] = await Promise.all([
      queryWixGiftCardsSince(yearStartIso),
      hasExistingWingmanCouponForEmailTag(emailTag, upstreamError),
    ]);
  } catch (error) {
    if (error instanceof WingmanReferralError) throw error;
    throw new WingmanReferralError('upstream', 503, 'Could not verify Wingman referral eligibility.');
  }

  const { annualCountByRefLower } = indexWingmanGiftCards(annualGiftCards);
  if ((annualCountByRefLower.get(referrerContactId.toLowerCase()) ?? 0) >= WINGMAN_ANNUAL_CAP) {
    throw new WingmanReferralError('annual-cap', 409);
  }
  if (alreadyClaimedCoupon) throw new WingmanReferralError('existing-customer', 409);

  const code = generateWingmanCouponCode();
  const startTime = String(now.getTime());
  const expirationTime = String(now.getTime() + WINGMAN_COUPON_TTL_MS);
  await createWixWingmanCoupon(
    {
      name: `Wingman ref:${referrerContactId} [friend:${emailTag}]`,
      code,
      // Wix Coupons V2 requires `startTime` and `expirationTime` as epoch-ms strings and allows
      // EITHER `minimumSubtotal` OR `scope` (never both); `minimumSubtotal: 690` enforces the
      // >= 60m flight floor directly at Wix Hosted Checkout.
      startTime,
      expirationTime,
      moneyOffAmount: WINGMAN_FRIEND_PROMO_ILS,
      minimumSubtotal: WELCOME_JUMPSEAT_MIN_ORDER_ILS,
      usageLimit: 1,
      limitPerCustomer: 1,
      limitedToOneItem: true,
      active: true,
    },
    upstreamError
  );
  if (isNativeWixReferral && input.memberAccessToken?.trim()) {
    await registerWixReferredFriend(input.memberAccessToken, trimmedCode).catch(() => false);
  }
  return { code, discountIls: WINGMAN_FRIEND_PROMO_ILS, minOrderIls: WELCOME_JUMPSEAT_MIN_ORDER_ILS };
}

/** Settles eligible paid Wingman referral orders >= 24h after completion by minting a ₪100 Wix Gift Card. */
export async function settleEligibleWingmanReferrals(options?: { now?: Date }): Promise<SettleWingmanReferralsResult> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const delayMs = WINGMAN_SETTLEMENT_DELAY_HOURS * 60 * 60 * 1000;
  const currentYear = now.getUTCFullYear();
  const yearStartIso = new Date(Date.UTC(currentYear, 0, 1)).toISOString();

  const [existingCards, orders] = await Promise.all([
    queryWixGiftCardsSince(yearStartIso, { strict: true }),
    searchPaidWixOrders(upstreamError, { strict: true }),
  ]);

  const wingmanOrders = orders.filter((order) => Boolean(extractReferrerContactId(order)));
  const resolvedBookings = await resolveReferralOrderBookings(wingmanOrders);

  const { issuedOrderIds, annualCountByRefLower } = indexWingmanGiftCards(existingCards);
  const loyaltyCache = new Map<string, Awaited<ReturnType<typeof getWixLoyaltyAccountByContactId>>>();
  const contactCache = new Map<string, ParsedWixContact | null>();
  const issued: SettledWingmanReferralEntry[] = [];
  let inspectedCount = 0;
  let skippedCount = 0;

  for (const order of orders) {
    inspectedCount += 1;
    const orderId = (order.id ?? order._id ?? '').trim();
    const referrerContactId = extractReferrerContactId(order);
    const completionMs = resolveReferralOrderCompletionMs(order, resolvedBookings);

    if (
      !orderId ||
      !referrerContactId ||
      isIneligibleReferralOrderStatus(order) ||
      order.buyerInfo?.contactId?.trim() === referrerContactId ||
      !meetsWingmanMinFlightDuration(order, resolvedBookings) ||
      !Number.isFinite(completionMs) ||
      nowMs - completionMs < delayMs ||
      issuedOrderIds.has(orderId)
    ) {
      skippedCount += 1;
      continue;
    }

    if (!loyaltyCache.has(referrerContactId)) {
      loyaltyCache.set(
        referrerContactId,
        await getWixLoyaltyAccountByContactId(referrerContactId, { strict: true, maxPages: 10 })
      );
    }
    const loyaltyAccount = loyaltyCache.get(referrerContactId) ?? null;
    const txAlreadyIssued = loyaltyAccount?.transactions.some((tx) => tx.description.includes(`[wingman-gc:${orderId}]`)) ?? false;
    const txAnnual = loyaltyAccount ? countAnnualWingmanTransactions(loyaltyAccount.transactions, currentYear) : 0;
    const refKeyLower = referrerContactId.toLowerCase();
    const effectiveAnnual = Math.max(annualCountByRefLower.get(refKeyLower) ?? 0, txAnnual);
    if (txAlreadyIssued || effectiveAnnual >= WINGMAN_ANNUAL_CAP) {
      skippedCount += 1;
      continue;
    }

    if (!contactCache.has(referrerContactId)) {
      contactCache.set(referrerContactId, await fetchWixReferralContact(referrerContactId, upstreamError).catch(() => null));
    }
    const referrerContact = contactCache.get(referrerContactId);
    try {
      const minted = await issueWingmanReferrerGiftCard({
        referrerContactId,
        friendOrderId: orderId,
        amountIls: WINGMAN_REFERRER_GIFTCARD_ILS,
        ...(referrerContact?.primaryEmail ? { recipientEmail: referrerContact.primaryEmail } : {}),
        ...(referrerContact?.fullName ? { recipientName: referrerContact.fullName } : {}),
      });
      issuedOrderIds.add(orderId);
      annualCountByRefLower.set(refKeyLower, effectiveAnnual + 1);
      if (referrerContact?.primaryEmail) {
        await sendWingmanGiftCardEmail({
          recipientEmail: referrerContact.primaryEmail,
          ...(referrerContact.fullName ? { recipientName: referrerContact.fullName } : {}),
          code: minted.code,
          amountIls: minted.amountIls,
          friendOrderId: orderId,
        }).catch(() => false);
      }
      issued.push({ orderId, referrerContactId, ...minted });
    } catch (error) {
      if (error instanceof WixGiftCardIssueError) {
        throw new WingmanReferralError('upstream', error.status ?? 503, error.message);
      }
      throw error;
    }
  }

  return { inspectedCount, issuedCount: issued.length, skippedCount, issued };
}
