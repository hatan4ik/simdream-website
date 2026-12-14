import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/translations';
import { ISRAEL_TIME_ZONE, weekdayOf } from '@/lib/scheduler/israel-clock';
import { addDaysToYmd } from '@/lib/utils';

/** What the customer bought. Drives which part of the rules applies. */
export const REFUND_PRODUCT_KINDS = ['flight', 'voucher', 'subscription'] as const;
export type RefundProductKind = (typeof REFUND_PRODUCT_KINDS)[number];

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
  | 'centre_fault_review'
  | 'subscription_prorata'
  | 'manual_review';

export type RefundPriority = 'urgent' | 'high' | 'normal' | 'low';

export type RefundBlocker =
  | 'order_older_than_14_days'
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
  | 'voucher_not_covered_by_rules'
  | 'subscription_check_used_sessions';

export type RefundCoverage = 'explicit' | 'partial' | 'none';

interface SubscriptionRefund {
  /** Sum of the FULL prices of the sessions already used (4.6). */
  usedValueIls: number;
  /** Paid amount minus used value, never below zero. */
  refundIls: number;
}

export interface RefundEligibilityInput {
  productKind: RefundProductKind;
  reason: RefundReason;
  orderDate?: string | Date | null;
  sessionDateTime?: string | Date | null;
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
    subscription?: SubscriptionRefund;
  };
  facts: RefundFacts;
  staff: { priority: RefundPriority; flags: RefundStaffFlag[] };
  needsStaffConfirmation: true;
}

export type RefundLanguage = Language;

/**
 * Every number the refund rules (תקנון, section 4 "שינוי וביטול הזמנה", 5.1 and 4.6) define, in one
 * place and with its clause. Source of truth: the owner's original Hebrew rules text.
 */
export const REFUND_POLICY = {
  rulesPath: '/rules#refunds',
  privacyPath: '/privacy-policy',
  freeReschedule: { clause: '4.1', minHoursBeforeSession: 24 },
  rescheduleFee: { clause: '4.2', amountIls: 150 },
  fullRefund: { clause: '4.3', percent: 100, maxDaysSinceOrder: 14, minBusinessDaysBeforeSession: 2 },
  noRefund: { clause: '4.4' },
  endedEarly: { clause: '4.5' },
  subscription: {
    clause: '4.6',
    fullSessionPriceIls: { 30: 450, 60: 650, 90: 850 } as Record<number, number>,
    proFullSessionPriceIls: { 60: 950, 90: 1285 } as Record<number, number>,
  },
  centreFault: { clauses: ['5.1', '5.2'] as const },
  response: { clause: '12.1', days: 14 },
  businessWeek: { weekendDays: [5, 6] as readonly number[] },
  timeZone: ISRAEL_TIME_ZONE,
  assumedSessionTime: FACILITY_INFO.hours.daily.open,
  urgentWithinHours: 48,
} as const;

/** Business days under the refund rules: Sunday to Thursday, no holiday calendar. */
export function isBusinessDay(date: string): boolean {
  return !REFUND_POLICY.businessWeek.weekendDays.includes(weekdayOf(date));
}

/** The calendar date that lies `count` business days before `date` (Israel calendar date `YYYY-MM-DD`). */
export function subtractBusinessDays(date: string, count: number): string {
  let cursor = date;
  let remaining = count;
  while (remaining > 0) {
    cursor = addDaysToYmd(cursor, -1);
    if (isBusinessDay(cursor)) remaining -= 1;
  }
  return cursor;
}

/**
 * Rule 4.6: refund for a partially used subscription is the amount paid minus the FULL price
 * of sessions already used. Returns null while paid amount or used sessions are unknown.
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
