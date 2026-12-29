import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';
import { fillTemplate, formatIls } from '@/lib/utils';
import type { RefundCopy } from './copy/refund-copy-types';
import { REFUND_POLICY, type RefundBlocker, type RefundEvaluation, type RefundOutcome } from './policy';

const localeFor = (language: Language) =>
  language === 'ar'
    ? `${CALENDAR_LOCALES.ar.split('-u-')[0]}-u-ca-gregory-nu-latn`
    : CALENDAR_LOCALES[language] || CALENDAR_LOCALES.en;

const sessionDateFormatters = new Map<Language, Intl.DateTimeFormat>();
const israelInstantFormatters = new Map<Language, Intl.DateTimeFormat>();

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

interface PanelAmountSummary {
  /** Highlighted headline figure (e.g. `"₪655.50"`, `"₪0"`), or null when rule text is shown instead. */
  primaryFigure: string | null;
  /** Rule fallback or supporting note under the figure. */
  subline: string;
  /** Present when exact paid/fee/net numbers were calculated. */
  breakdown: {
    paid: string;
    alreadyRefunded?: string;
    feeLabel: string;
    feeAmount: string;
    net: string;
  } | null;
}

interface PanelView {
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
  orderDateAssumed: boolean;
  voucherRefundAlsoPossible: boolean;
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
  'protected_14c1_no_conversation',
  'within_7_non_rest_days',
  'within_14_non_rest_days',
  'less_than_2_business_days',
  'corporate_b2b_contract',
  'in_person_under_50_ils',
  'in_person_paid_with_voucher',
  'in_person_non_listed_service',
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

  const alreadyRefunded =
    amounts.alreadyRefundedIls !== undefined && amounts.alreadyRefundedIls > 0
      ? formatIls(amounts.alreadyRefundedIls)
      : undefined;

  if (outcome === 'already_refunded') {
    return {
      primaryFigure: formatIls(0),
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
          ? `−${formatIls(amounts.cancellationFeeIls)}`
          : formatIls(0);
      const subline = isFault
        ? amountBox.faultFallback
        : amounts.paidIls === 0
          ? amountBox.freeCouponNote
          : fillTemplate(amountBox.feeLabel, values);
      return {
        primaryFigure: formatIls(amounts.estimatedNetRefundIls),
        subline,
        breakdown: {
          paid: formatIls(amounts.paidIls),
          ...(alreadyRefunded ? { alreadyRefunded } : {}),
          feeLabel,
          feeAmount,
          net: formatIls(amounts.estimatedNetRefundIls),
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
      const used = amounts.subscription.usedValueIls;
      if (
        amounts.paidIls !== undefined &&
        amounts.cancellationFeeIls !== undefined &&
        amounts.estimatedNetRefundIls !== undefined
      ) {
        const statutoryFeeLabel = fillTemplate(amountBox.feeLabel, values);
        const totalDeducted = Math.round((used + amounts.cancellationFeeIls) * 100) / 100;
        const feeLabel = used > 0 ? `${amountBox.subscriptionUsedLabel} + ${statutoryFeeLabel}` : statutoryFeeLabel;
        const feeAmount = totalDeducted > 0 ? `−${formatIls(totalDeducted)}` : formatIls(0);
        return {
          primaryFigure: formatIls(amounts.estimatedNetRefundIls),
          subline: amounts.paidIls === 0 ? amountBox.freeCouponNote : used > 0 ? amountBox.subscriptionFallback : statutoryFeeLabel,
          breakdown: {
            paid: formatIls(amounts.paidIls),
            ...(alreadyRefunded ? { alreadyRefunded } : {}),
            feeLabel,
            feeAmount,
            net: formatIls(amounts.estimatedNetRefundIls),
          },
        };
      }
      if (amounts.paidIls !== undefined) {
        return {
          primaryFigure: formatIls(amounts.subscription.refundIls),
          subline: amountBox.subscriptionFallback,
          breakdown: {
            paid: formatIls(amounts.paidIls),
            ...(alreadyRefunded ? { alreadyRefunded } : {}),
            feeLabel: amountBox.subscriptionUsedLabel,
            feeAmount: used > 0 ? `−${formatIls(used)}` : formatIls(0),
            net: formatIls(amounts.subscription.refundIls),
          },
        };
      }
      return {
        primaryFigure: formatIls(amounts.subscription.refundIls),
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
    return { primaryFigure: formatIls(0), subline: note, breakdown: null };
  }

  return { primaryFigure: null, subline: amountBox.manualFallback, breakdown: null };
}

/** Turns a policy evaluation into the words of the "what to expect" panel. Pure. */
export function describeEvaluation(evaluation: RefundEvaluation, copy: RefundCopy, language: Language): PanelView {
  const { fullRefund, freeReschedule, rescheduleFee, subscription, voucher, response } = REFUND_POLICY;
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
    inPersonMinIls: REFUND_POLICY.inPersonMinIls,
    extMonths: fullRefund.extendedWindowMonths,
    hours: freeReschedule.minHoursBeforeSession,
    fee: rescheduleFee.amountIls,
    certYears: voucher.specificValidityYears,
    cardYears: voucher.monetaryValidityYears,
    p30: subscription.fullSessionPriceIls[30],
    p60: subscription.fullSessionPriceIls[60],
    p90: subscription.fullSessionPriceIls[90],
    pPro60: subscription.proFullSessionPriceIls[60],
    pPro90: subscription.proFullSessionPriceIls[90],
    payoutDays: response.days,
    payoutInPersonDays: response.inPersonBusinessDays,
    until,
  };

  const text = copy.panel.outcomes[evaluation.outcome];
  let body = fillTemplate(text.body, values);
  if (evaluation.outcome === 'manual_review') {
    const { flags } = evaluation.staff;
    const manual = copy.panel.manual;
    if (flags.includes('duplicate_charge')) body = fillTemplate(manual.duplicate, values);
    else if (flags.includes('force_majeure')) body = fillTemplate(manual.forceMajeure, values);
    else if (flags.includes('corporate_b2b')) body = fillTemplate(manual.corporate, values);
    else if (flags.includes('ground_school_course') && flags.includes('session_passed')) {
      body = fillTemplate(manual.groundSchoolStarted, values);
    } else if (
      flags.includes('subscription_check_used_sessions') &&
      (flags.includes('order_older_than_14_days') || flags.includes('order_older_than_4_months'))
    ) {
      body = fillTemplate(manual.subscriptionPastWindow, values);
    } else if (evaluation.clauses.includes('4.2') || (evaluation.clauses.includes('4.6') && evaluation.clauses.includes('6.3'))) {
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
  if (
    evaluation.outcome === 'full_refund_possible' ||
    evaluation.outcome === 'centre_fault_review' ||
    evaluation.outcome === 'subscription_prorata'
  ) {
    details.push(
      fillTemplate(
        facts.purchaseChannel === 'in_person' ? factCopy.payoutInPerson : factCopy.payoutDistance,
        values
      )
    );
  }
  if (evaluation.outcome === 'full_refund_possible' && facts.fullRefundDeadline) {
    details.push(
      fillTemplate(factCopy.fullRefundUntil, {
        deadline: formatSessionDate(language, facts.fullRefundDeadline),
        feePct: fullRefund.cancellationFeePercent,
        feeCap: fullRefund.cancellationFeeCapIls,
      })
    );
  } else if (
    facts.fullRefundDeadline &&
    evaluation.refundBlockers.some((blocker) => DISPLAYED_BLOCKERS.has(blocker))
  ) {
    details.push(
      fillTemplate(factCopy.deadlinePassed, {
        deadline: formatSessionDate(language, facts.fullRefundDeadline),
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
    orderDateAssumed:
      evaluation.outcome === 'full_refund_possible' && evaluation.staff.flags.includes('order_date_unknown'),
    voucherRefundAlsoPossible:
      evaluation.outcome === 'voucher_booking_restore' && evaluation.alsoPossible.includes('full_refund_possible'),
  };
}
