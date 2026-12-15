import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/translations';
import {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  EXTENDED_REFUND_WINDOW_MONTHS,
  FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_IN_PERSON_LEISURE_MIN_NON_REST_DAYS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_MIN_BUSINESS_DAYS_BEFORE_SESSION,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
  SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS,
} from '@/lib/legal/policy-constants';
import { ISRAEL_TIME_ZONE } from '@/lib/scheduler/israel-clock';
import { isIsraelNonRestDay, subtractIsraelNonRestDays } from './israel-non-rest-days';

/** What the customer bought. Drives which Chapter 4 / 6 / 7 clauses apply. */
export const REFUND_PRODUCT_KINDS = [
  'flight',
  'pro_flight',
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
  'gift_voucher',
  'subscription',
  'other',
] as const;
export type RefundReason = (typeof REFUND_REASONS)[number];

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
  | 'within_7_non_rest_days'
  | 'within_14_non_rest_days'
  | 'less_than_2_business_days'
  | 'session_day_or_later'
  | 'session_time_unknown';

export type RefundStaffFlag =
  | 'illness'
  | 'duplicate_charge'
  | 'order_not_verified'
  | 'order_date_unknown'
  | 'session_date_missing'
  | 'session_time_assumed'
  | 'session_passed'
  | 'session_within_48h'
  | 'order_older_than_14_days'
  | 'order_older_than_4_months'
  | 'protected_consumer_14c1'
  | 'in_person_purchase'
  | 'voucher_booking_slot_cancel'
  | 'order_already_canceled'
  | 'voucher_not_covered_by_rules'
  | 'subscription_check_used_sessions';

export type RefundCoverage = 'explicit' | 'partial' | 'none';

interface SubscriptionRefund {
  /** Sum of the full single-session prices of the sessions already used (Chapter 7). */
  usedValueIls: number;
  /** Paid amount minus used value, never below zero. */
  refundIls: number;
}

export interface CancellationFeeBreakdown {
  paidIls: number;
  cancellationFeeIls: number;
  estimatedNetRefundIls: number;
}

export interface RefundEligibilityInput {
  productKind: RefundProductKind;
  reason: RefundReason;
  purchaseChannel?: RefundPurchaseChannel;
  extendedConsumerRight?: boolean;
  orderDate?: string | Date | null;
  sessionDateTime?: string | Date | null;
  paidIls?: number | null;
  alreadyCanceled?: boolean;
  requestedAt: Date;
  subscription?: {
    paidIls?: number;
    usedSessions?: Partial<Record<30 | 60 | 90, number>>;
    audience?: 'consumer' | 'pro';
    packageId?: string;
  };
}

export interface RefundFacts {
  requestedOn: string;
  purchaseChannel: RefundPurchaseChannel;
  extendedConsumerRightApplied: boolean;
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
  voucherBooking: { clauses: ['4.4', '4.19'] as const },
  duplicatePayment: { clauses: ['4.24', '17.5'] as const },
  subscription: {
    clause: '7.4',
    clauses: ['7.3', '7.4', '7.5', '7.7'] as const,
    fullSessionPriceIls: { ...SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS } as Record<number, number>,
    proFullSessionPriceIls: { 60: 950, 90: 1285 } as Record<number, number>,
  },
  centreFault: { clauses: ['4.11', '13.4'] as const, refundPercent: 100 },
  response: { clause: '4.23', days: 14 },
  businessWeek: { weekendDays: [6] as readonly number[] },
  timeZone: ISRAEL_TIME_ZONE,
  assumedSessionTime: FACILITY_INFO.hours.daily.open,
  urgentWithinHours: 48,
} as const;

/**
 * Israeli statutory non-rest days ("ימים שאינם ימי מנוחה") under Consumer Protection Law §14C
 * and Law and Administration Ordinance §18A: Sunday–Friday excluding Saturday (`[6]`) and the
 * 9 Israeli statutory rest holidays (2026–2030).
 */
export function isBusinessDay(date: string): boolean {
  return isIsraelNonRestDay(date);
}

/** The calendar date that lies `count` Israeli non-rest days before `date` (`YYYY-MM-DD`). */
export function subtractBusinessDays(date: string, count: number): string {
  return subtractIsraelNonRestDays(date, count);
}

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
  return { usedValueIls, refundIls: Math.max(0, subscription.paidIls - usedValueIls) };
}
