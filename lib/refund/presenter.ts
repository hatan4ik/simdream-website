import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/translations';
import { fillTemplate } from '@/lib/utils';
import type { RefundCopy } from './copy/refund-copy-types';
import { REFUND_POLICY, type RefundEvaluation, type RefundOutcome } from './policy';

const localeFor = (language: Language) =>
  language === 'ar'
    ? `${CALENDAR_LOCALES.ar}-u-ca-gregory-nu-latn`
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

interface PanelView {
  outcome: RefundOutcome;
  tone: PanelTone;
  headline: string;
  body: string;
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
  centre_fault_review: 'info',
  subscription_prorata: 'info',
  manual_review: 'neutral',
};

/** Turns a policy evaluation into the words of the "what to expect" panel. Pure. */
export function describeEvaluation(evaluation: RefundEvaluation, copy: RefundCopy, language: Language): PanelView {
  const { fullRefund, freeReschedule, rescheduleFee, subscription } = REFUND_POLICY;
  const { facts } = evaluation;
  const until = facts.freeRescheduleUntil ? formatInstantInIsrael(language, facts.freeRescheduleUntil) : '';
  const values = {
    days: fullRefund.maxDaysSinceOrder,
    businessDays: fullRefund.leisureMinNonRestDays,
    leisureDays: fullRefund.leisureMinNonRestDays,
    proDays: fullRefund.minBusinessDaysBeforeSession,
    feePct: fullRefund.cancellationFeePercent,
    feeCap: fullRefund.cancellationFeeCapIls,
    extMonths: fullRefund.extendedWindowMonths,
    hours: freeReschedule.minHoursBeforeSession,
    fee: rescheduleFee.amountIls,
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
    if (flags.includes('voucher_not_covered_by_rules')) body = manual.voucher;
    else if (flags.includes('duplicate_charge')) body = manual.duplicate;
    else if (flags.includes('session_date_missing')) body = manual.noDate;
    else if (flags.includes('session_passed')) body = manual.sessionOver;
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
    headline: fillTemplate(text.headline, values),
    body,
    blockers: evaluation.refundBlockers
      .filter((blocker) => blocker === 'order_older_than_14_days' || blocker === 'less_than_2_business_days')
      .map((blocker) => fillTemplate(copy.panel.blockers[blocker], values)),
    details,
    clauses: evaluation.clauses.length ? fillTemplate(factCopy.clauses, { clauses: evaluation.clauses.join(', ') }) : null,
    nudge: nudged ? { title: copy.panel.nudge.title, body: fillTemplate(copy.panel.nudge.body, values) } : null,
    timeAssumed: facts.sessionTimeAssumed,
  };
}
