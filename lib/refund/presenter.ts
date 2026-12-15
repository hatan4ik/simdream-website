import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';
import { fillTemplate } from '@/lib/utils';
import type { RefundCopy } from './copy/refund-copy-types';
import { REFUND_POLICY, type RefundBlocker, type RefundEvaluation, type RefundOutcome } from './policy';

const localeFor = (language: Language) =>
  language === 'ar'
    ? `${CALENDAR_LOCALES.ar}-u-ca-gregory-nu-latn`
    : CALENDAR_LOCALES[language] || CALENDAR_LOCALES.en;

const sessionDateFormatters = new Map<Language, Intl.DateTimeFormat>();
const israelInstantFormatters = new Map<Language, Intl.DateTimeFormat>();
const wholeIlsFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const fracIlsFormatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Formats an ILS amount with Western Latin digits (`₪690`, `₪655.50`, `₪2,400`). */
export function formatRefundIls(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `₪${Number.isInteger(rounded) ? wholeIlsFormatter.format(rounded) : fracIlsFormatter.format(rounded)}`;
}

/** A calendar date (`YYYY-MM-DD`) as, for example, "Sat, 14 Nov 2026". Time zones cannot shift it. */
export function formatSessionDate(language: Language, ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number);
  let formatter = sessionDateFormatters.get(language);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(localeFor(language), {
      timeZone: 'UTC',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    sessionDateFormatters.set(language, formatter);
  }
  return formatter.format(new Date(Date.UTC(year, month - 1, day, 12)));
}

/** An instant on the Israel clock as, for example, "Sat, 14 Nov, 10:00". */
export function formatInstantInIsrael(language: Language, iso: string): string {
  let formatter = israelInstantFormatters.get(language);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(localeFor(language), {
      timeZone: REFUND_POLICY.timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    israelInstantFormatters.set(language, formatter);
  }
  return formatter.format(new Date(iso));
}

export type PanelTone = 'positive' | 'info' | 'caution' | 'neutral';

export interface PanelAmountSummary {
  /** Highlighted headline figure (e.g. `"₪655.50"`, `"₪0"`), or null when rule text is shown instead. */
  primaryFigure: string | null;
  /** Rule fallback or supporting note under the figure. */
  subline: string;
  /** Present when exact paid/fee/net numbers were calculated. */
  breakdown: {
    paid: string;
    feeLabel: string;
    feeAmount: string;
    net: string;
  } | null;
}

export interface PanelView {
  outcome: RefundOutcome;
  tone: PanelTone;
  statusBadge: string;
  headline: string;
  body: string;
  amountSummary: PanelAmountSummary;
  blockers: string[];
  details: string[];
  clauses: string | null;
  nudge: { title: string; body: string } | null;
  timeAssumed: boolean;
}

const TONES: Record<RefundOutcome, PanelTone> = {
  full_refund_possible: 'positive',
  reschedule_free: 'info',
  reschedule_fee: 'caution',
  no_refund_window: 'caution',
  voucher_valid_no_refund: 'caution',
  voucher_booking_restore: 'info',
  already_refunded: 'neutral',
  centre_fault_review: 'info',
  subscription_prorata: 'info',
  manual_review: 'neutral',
};

const DISPLAYED_BLOCKERS = new Set<RefundBlocker>([
  'order_older_than_14_days',
  'order_older_than_4_months',
  'within_7_non_rest_days',
  'within_14_non_rest_days',
  'less_than_2_business_days',
]);

function statusBadgeFor(outcome: RefundOutcome, copy: RefundCopy): string {
  const { statusBadges } = copy.panel;
  switch (outcome) {
    case 'full_refund_possible':
    case 'centre_fault_review':
      return statusBadges.eligible;
    case 'reschedule_free':
    case 'reschedule_fee':
    case 'voucher_booking_restore':
      return statusBadges.rescheduleOnly;
    case 'no_refund_window':
    case 'voucher_valid_no_refund':
      return statusBadges.notEligible;
    case 'already_refunded':
      return statusBadges.alreadyRefunded;
    case 'subscription_prorata':
    case 'manual_review':
      return statusBadges.teamReview;
  }
}

function buildAmountSummary(
  evaluation: RefundEvaluation,
  copy: RefundCopy,
  values: Record<string, string | number>,
  until: string
): PanelAmountSummary {
  const { amountBox } = copy.panel;
  const { amounts, outcome } = evaluation;

  if (outcome === 'already_refunded') {
    return {
      primaryFigure: formatRefundIls(0),
      subline: amountBox.alreadyCanceledNote,
      breakdown: null,
    };
  }

  if (outcome === 'full_refund_possible' || outcome === 'centre_fault_review') {
    const isFault = outcome === 'centre_fault_review';
    if (
      amounts.paidIls !== undefined &&
      amounts.cancellationFeeIls !== undefined &&
      amounts.estimatedNetRefundIls !== undefined
    ) {
      const feeLabel = isFault
        ? amountBox.zeroFeeLabel
        : fillTemplate(amountBox.feeLabel, values);
      const feeAmount =
        amounts.cancellationFeeIls > 0
          ? `−${formatRefundIls(amounts.cancellationFeeIls)}`
          : formatRefundIls(0);
      return {
        primaryFigure: formatRefundIls(amounts.estimatedNetRefundIls),
        subline: isFault ? amountBox.faultFallback : fillTemplate(amountBox.feeLabel, values),
        breakdown: {
          paid: formatRefundIls(amounts.paidIls),
          feeLabel,
          feeAmount,
          net: formatRefundIls(amounts.estimatedNetRefundIls),
        },
      };
    }
    return {
      primaryFigure: null,
      subline: isFault ? amountBox.faultFallback : fillTemplate(amountBox.ruleFallback, values),
      breakdown: null,
    };
  }

  if (outcome === 'subscription_prorata') {
    if (amounts.subscription) {
      return {
        primaryFigure: formatRefundIls(amounts.subscription.refundIls),
        subline: amountBox.subscriptionFallback,
        breakdown: null,
      };
    }
    return { primaryFigure: null, subline: amountBox.subscriptionFallback, breakdown: null };
  }

  if (
    outcome === 'reschedule_free' ||
    outcome === 'reschedule_fee' ||
    outcome === 'no_refund_window' ||
    outcome === 'voucher_valid_no_refund' ||
    outcome === 'voucher_booking_restore'
  ) {
    const note = until
      ? fillTemplate(amountBox.rescheduleFreeNote, values)
      : amounts.rescheduleFeeIls !== undefined
        ? fillTemplate(amountBox.rescheduleFeeNote, values)
        : copy.panel.statusBadges.notEligible;
    return { primaryFigure: formatRefundIls(0), subline: note, breakdown: null };
  }

  return { primaryFigure: null, subline: amountBox.manualFallback, breakdown: null };
}

/** Turns a policy evaluation into the words of the "what to expect" panel. Pure. */
export function describeEvaluation(evaluation: RefundEvaluation, copy: RefundCopy, language: Language): PanelView {
  const { fullRefund, freeReschedule, rescheduleFee, subscription, voucher } = REFUND_POLICY;
  const { facts } = evaluation;
  const until = facts.freeRescheduleUntil ? formatInstantInIsrael(language, facts.freeRescheduleUntil) : '';
  const values: Record<string, string | number> = {
    days: fullRefund.maxDaysSinceOrder,
    businessDays: facts.requiredNonRestDays ?? fullRefund.leisureMinNonRestDays,
    leisureDays: fullRefund.leisureMinNonRestDays,
    inPersonDays: fullRefund.inPersonLeisureMinNonRestDays,
    proDays: fullRefund.minBusinessDaysBeforeSession,
    feePct: fullRefund.cancellationFeePercent,
    feeCap: fullRefund.cancellationFeeCapIls,
    extMonths: fullRefund.extendedWindowMonths,
    hours: freeReschedule.minHoursBeforeSession,
    fee: rescheduleFee.amountIls,
    certYears: voucher.specificValidityYears,
    cardYears: voucher.monetaryValidityYears,
    p30: subscription.fullSessionPriceIls[30],
    p60: subscription.fullSessionPriceIls[60],
    p90: subscription.fullSessionPriceIls[90],
    until,
  };

  const text = copy.panel.outcomes[evaluation.outcome];
  let body = fillTemplate(text.body, values);
  if (evaluation.outcome === 'manual_review') {
    const { flags } = evaluation.staff;
    const manual = copy.panel.manual;
    if (flags.includes('duplicate_charge')) body = fillTemplate(manual.duplicate, values);
    else if (flags.includes('voucher_not_covered_by_rules') || evaluation.clauses.includes('4.2')) {
      body = fillTemplate(manual.voucher, values);
    } else if (flags.includes('session_date_missing')) body = fillTemplate(manual.noDate, values);
    else if (flags.includes('session_passed')) body = fillTemplate(manual.sessionOver, values);
  }

  const details: string[] = [];
  const { facts: factCopy } = copy.panel;
  if (facts.sessionDate) {
    details.push(fillTemplate(factCopy.session, { date: formatSessionDate(language, facts.sessionDate), time: facts.sessionTime ?? '' }));
  }
  if (facts.daysSinceOrder !== null && facts.daysSinceOrder >= 0) {
    details.push(fillTemplate(factCopy.orderAge, { days: facts.daysSinceOrder }));
  }
  if (until) details.push(fillTemplate(factCopy.freeUntil, { until }));
  if (evaluation.outcome === 'full_refund_possible' && facts.fullRefundDeadline) {
    details.push(
      fillTemplate(factCopy.fullRefundUntil, {
        deadline: formatSessionDate(language, facts.fullRefundDeadline),
        feePct: fullRefund.cancellationFeePercent,
        feeCap: fullRefund.cancellationFeeCapIls,
      })
    );
  }

  const nudged =
    facts.freeRescheduleUntil !== null &&
    (evaluation.outcome === 'reschedule_free' || evaluation.alsoPossible.includes('reschedule_free'));

  return {
    outcome: evaluation.outcome,
    tone: TONES[evaluation.outcome],
    statusBadge: statusBadgeFor(evaluation.outcome, copy),
    headline: fillTemplate(text.headline, values),
    body,
    amountSummary: buildAmountSummary(evaluation, copy, values, until),
    blockers: evaluation.refundBlockers
      .filter((blocker) => DISPLAYED_BLOCKERS.has(blocker))
      .map((blocker) => fillTemplate(copy.panel.blockers[blocker], values)),
    details,
    clauses: evaluation.clauses.length ? fillTemplate(factCopy.clauses, { clauses: evaluation.clauses.join(', ') }) : null,
    nudge: nudged ? { title: copy.panel.nudge.title, body: fillTemplate(copy.panel.nudge.body, values) } : null,
    timeAssumed: facts.sessionTimeAssumed,
  };
}
