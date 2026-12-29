import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/translations';
import {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  EXTENDED_REFUND_WINDOW_MONTHS,
  FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_COURSE_IN_PERSON_MIN_NON_REST_DAYS,
  REFUND_IN_PERSON_LEISURE_MIN_NON_REST_DAYS,
  REFUND_IN_PERSON_MIN_AMOUNT_ILS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
  SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS,
} from '@/lib/legal/policy-constants';
import { ISRAEL_TIME_ZONE } from '@/lib/scheduler/israel-clock';

/** What the customer bought. Drives which Chapter 4 / 6 / 7 / 10 clauses apply. */
export const REFUND_PRODUCT_KINDS = [
  'flight',
  'pro_flight',
  'ground_school',
  'corporate_b2b',
  'voucher',
  'voucher_booking',
  'subscription',
] as const;
export type RefundProductKind = (typeof REFUND_PRODUCT_KINDS)[number];

/** How the transaction was concluded: distance (online/phone) vs. on premises (Clause 4.6). */
export const REFUND_PURCHASE_CHANNELS = ['distance', 'in_person'] as const;
export type RefundPurchaseChannel = (typeof REFUND_PURCHASE_CHANNELS)[number];

/** Why the customer asks. `gift_voucher` and `subscription` exist only for those product kinds. */
export const REFUND_REASONS = [
  'change_of_plans',
  'illness',
  'centre_fault',
  'duplicate_payment',
  'force_majeure',
  'gift_voucher',
  'subscription',
  'other',
] as const;
export type RefundReason = (typeof REFUND_REASONS)[number];

export type SubscriptionAudience = 'consumer' | 'pro';
export type SubscriptionSessionMinutes = 30 | 60 | 90;

export type RefundOutcome =
  | 'full_refund_possible'
  | 'reschedule_free'
  | 'reschedule_fee'
  | 'no_refund_window'
  | 'voucher_valid_no_refund'
  | 'voucher_booking_restore'
  | 'already_refunded'
  | 'centre_fault_review'
  | 'subscription_prorata'
  | 'manual_review';

export type RefundPriority = 'urgent' | 'high' | 'normal' | 'low';

export type RefundBlocker =
  | 'order_older_than_14_days'
  | 'order_older_than_4_months'
  | 'protected_14c1_no_conversation'
  | 'within_7_non_rest_days'
  | 'within_14_non_rest_days'
  | 'less_than_2_business_days'
  | 'session_day_or_later'
  | 'corporate_b2b_contract'
  | 'in_person_under_50_ils'
  | 'in_person_paid_with_voucher'
  | 'in_person_non_listed_service';

export type RefundStaffFlag =
  | 'illness'
  | 'duplicate_charge'
  | 'force_majeure'
  | 'order_not_verified'
  | 'order_date_unknown'
  | 'session_date_missing'
  | 'session_date_overridden_from_order'
  | 'session_time_assumed'
  | 'session_passed'
  | 'session_within_48h'
  | 'order_older_than_14_days'
  | 'order_older_than_4_months'
  | 'protected_consumer_14c1'
  | 'protected_14c1_no_conversation'
  | 'in_person_purchase'
  | 'in_person_under_50_ils'
  | 'in_person_paid_with_voucher'
  | 'in_person_non_listed_service'
  | 'in_person_card_clearing_fee_reg5b'
  | 'corporate_b2b'
  | 'ground_school_course'
  | 'voucher_booking_slot_cancel'
  | 'order_already_canceled'
  | 'order_product_kind_mismatch'
  | 'subscription_check_used_sessions';

export type RefundCoverage = 'explicit' | 'partial' | 'none';

interface SubscriptionRefund {
  /** Sum of the full single-session prices of the sessions already used (Chapter 7). */
  usedValueIls: number;
  /** Paid amount minus used value, never below zero. */
  refundIls: number;
}

interface CancellationFeeBreakdown {
  paidIls: number;
  cancellationFeeIls: number;
  estimatedNetRefundIls: number;
}

export interface RefundEligibilityInput {
  productKind: RefundProductKind;
  reason: RefundReason;
  purchaseChannel?: RefundPurchaseChannel;
  extendedConsumerRight?: boolean;
  /** §14C1(b) requires that the distance transaction included a conversation (phone/WhatsApp/chat) with staff. */
  hadStaffConversation?: boolean;
  /** Reg. 6(c) (2010 Regulations): on-premises purchases paid by gift voucher / card are excluded from statutory cancellation. */
  paidWithGiftVoucher?: boolean;
  orderDate?: string | Date | null;
  sessionDateTime?: string | Date | null;
  paidIls?: number | null;
  alreadyRefundedIls?: number | null;
  alreadyCanceled?: boolean;
  requestedAt: Date;
  subscription?: {
    paidIls?: number;
    usedSessions?: Partial<Record<SubscriptionSessionMinutes, number>>;
    audience?: SubscriptionAudience;
    packageId?: string;
  };
}

export interface RefundFacts {
  requestedOn: string;
  purchaseChannel: RefundPurchaseChannel;
  extendedConsumerRightApplied: boolean;
  hadStaffConversation: boolean;
  paidWithGiftVoucher: boolean;
  requiredNonRestDays: number | null;
  orderDate: string | null;
  orderWindowDeadline: string | null;
  sessionDate: string | null;
  sessionTime: string | null;
  sessionTimeAssumed: boolean;
  sessionInstant: string | null;
  hoursUntilSession: number | null;
  sessionStarted: boolean;
  sessionIsToday: boolean;
  freeRescheduleUntil: string | null;
  daysSinceOrder: number | null;
  orderWithinRefundWindow: boolean | null;
  meetsBusinessDayNotice: boolean | null;
  fullRefundDeadline: string | null;
}

export interface RefundEvaluation {
  outcome: RefundOutcome;
  alsoPossible: RefundOutcome[];
  clauses: string[];
  refundBlockers: RefundBlocker[];
  coverage: RefundCoverage;
  amounts: {
    rescheduleFeeIls?: number;
    refundPercent?: number;
    cancellationFeePercent?: number;
    cancellationFeeCapIls?: number;
    paidIls?: number;
    alreadyRefundedIls?: number;
    cancellationFeeIls?: number;
    estimatedNetRefundIls?: number;
    subscription?: SubscriptionRefund;
  };
  facts: RefundFacts;
  staff: { priority: RefundPriority; flags: RefundStaffFlag[] };
  needsStaffConfirmation: true;
}

export type RefundLanguage = Language;

/**
 * Every number the 2026.12 Terms (Chapters 4, 6, 7 and 13) define, in one place and with its clause.
 * Source of truth: `lib/legal/policy-constants.ts` and the 2026.12 Hebrew Terms.
 */
export const REFUND_POLICY = {
  rulesPath: '/rules#changes',
  privacyPath: '/privacy-policy',
  freeReschedule: { clause: '4.12', minHoursBeforeSession: FREE_RESCHEDULE_NOTICE_HOURS },
  rescheduleFee: { clause: '4.13', amountIls: RESCHEDULE_FEE_ILS },
  fullRefund: {
    clause: '4.3',
    proClause: '4.5',
    inPersonClause: '4.6',
    cancellationFeeClause: '4.10',
    extendedRightClause: '4.20',
    maxDaysSinceOrder: REFUND_WINDOW_DAYS,
    leisureMinNonRestDays: REFUND_LEISURE_MIN_NON_REST_DAYS,
    inPersonLeisureMinNonRestDays: REFUND_IN_PERSON_LEISURE_MIN_NON_REST_DAYS,
    minBusinessDaysBeforeSession: REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
    cancellationFeePercent: CANCELLATION_FEE_PERCENT,
    cancellationFeeCapIls: CANCELLATION_FEE_CAP_ILS,
    extendedWindowMonths: EXTENDED_REFUND_WINDOW_MONTHS,
  },
  noRefund: { clause: '4.16', deliveredClause: '4.7' },
  endedEarly: { clause: '4.8' },
  voucher: {
    clauses: ['4.2', '6.3', '6.7'] as const,
    specificValidityYears: SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
    monetaryValidityYears: MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  },
  voucherBooking: {
    clauses: ['4.4.2', '4.19'] as const,
    purchaseClause: '4.4.1',
    lateClause: '4.4.4',
    rescheduleClause: '4.4.3',
    deliveredClause: '4.4.5',
  },
  freeCoupon: { clause: '4.18' },
  corporateB2b: { clauses: ['10.1', '10.4', '10.5', '10.7'] as const },
  groundSchool: {
    clauses: ['4.5', '4.6', '4.10', '4.23'] as const,
    inPersonMinNonRestDays: REFUND_COURSE_IN_PERSON_MIN_NON_REST_DAYS,
    distanceMinNonRestDays: REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  },
  inPersonMinIls: REFUND_IN_PERSON_MIN_AMOUNT_ILS,
  duplicatePayment: { clauses: ['4.24', '17.5'] as const },
  forceMajeure: { clauses: ['20.1', '20.2', '20.5', '20.7'] as const },
  subscription: {
    clause: '7.4',
    clauses: ['7.3', '7.4', '7.5', '7.7'] as const,
    fullSessionPriceIls: { ...SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS } as Record<number, number>,
    proFullSessionPriceIls: { 60: 950, 90: 1285 } as Record<number, number>,
  },
  centreFault: { clauses: ['4.11', '13.4'] as const, refundPercent: 100 },
  response: { clause: '4.23', days: 14, inPersonBusinessDays: 7 },
  businessWeek: { weekendDays: [6] as readonly number[] },
  timeZone: ISRAEL_TIME_ZONE,
  assumedSessionTime: FACILITY_INFO.hours.daily.open,
  urgentWithinHours: 48,
} as const;

/**
 * Clause 4.10 (§14E(b)): statutory change-of-mind cancellation fee is the lower of 5% or ₪100.
 * Returns null if `paidIls` is missing, negative, or non-finite.
 */
export function computeCancellationFee(paidIls: number | null | undefined): CancellationFeeBreakdown | null {
  if (typeof paidIls !== 'number' || !Number.isFinite(paidIls) || paidIls < 0) return null;
  const normalizedPaid = Math.round(paidIls * 100) / 100;
  const percentFee = Math.round(normalizedPaid * CANCELLATION_FEE_PERCENT) / 100;
  const cancellationFeeIls = Math.min(percentFee, CANCELLATION_FEE_CAP_ILS);
  const estimatedNetRefundIls = Math.max(0, Math.round((normalizedPaid - cancellationFeeIls) * 100) / 100);
  return { paidIls: normalizedPaid, cancellationFeeIls, estimatedNetRefundIls };
}

/**
 * Chapter 7 (7.4): estimates a partially used subscription refund as the amount paid minus the full
 * reference price of sessions already used. Returns null while paid amount or used sessions are unknown.
 */
export function computeSubscriptionRefund(
  subscription: RefundEligibilityInput['subscription']
): SubscriptionRefund | null {
  if (!subscription || subscription.paidIls === undefined || !subscription.usedSessions) return null;
  if (!Number.isFinite(subscription.paidIls) || subscription.paidIls < 0) return null;

  const isPro = subscription.audience === 'pro' || Boolean(subscription.packageId?.startsWith('pkg-pro-'));
  const prices = isPro
    ? REFUND_POLICY.subscription.proFullSessionPriceIls
    : REFUND_POLICY.subscription.fullSessionPriceIls;

  let usedValueIls = 0;
  for (const [minutes, count] of Object.entries(subscription.usedSessions)) {
    const price = prices[Number(minutes)];
    if (price === undefined || !Number.isInteger(count) || (count as number) < 0) return null;
    usedValueIls += price * (count as number);
  }
  const refundIls = Math.max(0, Math.round((subscription.paidIls - usedValueIls) * 100) / 100);
  return { usedValueIls, refundIls };
}
