import { calendarDaysBetween, israelLocalToInstant, israelTimeOf, israelToday } from '@/lib/scheduler/israel-clock';
import { addDaysToYmd, isCalendarDate } from '@/lib/utils';
import { addMonthsToYmd, subtractIsraelNonRestDays } from './israel-non-rest-days';
import {
  computeCancellationFee,
  computeSubscriptionRefund,
  REFUND_POLICY,
  type RefundBlocker,
  type RefundCoverage,
  type RefundEligibilityInput,
  type RefundEvaluation,
  type RefundFacts,
  type RefundOutcome,
  type RefundPriority,
  type RefundProductKind,
  type RefundPurchaseChannel,
  type RefundReason,
  type RefundStaffFlag,
} from './policy';

const HOUR_MS = 3_600_000;
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const WALL_CLOCK = /^(\d{4}-\d{2}-\d{2})[T ]([01]\d|2[0-3]):([0-5]\d)(?::\d{2})?$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

interface Session {
  instant: Date;
  date: string;
  time: string;
  assumed: boolean;
}

interface Verdict {
  outcome: RefundOutcome;
  clauses: string[];
  coverage: RefundCoverage;
  alsoPossible?: RefundOutcome[];
  blockers?: RefundBlocker[];
  amounts?: RefundEvaluation['amounts'];
  flags?: RefundStaffFlag[];
}

const fromInstant = (instant: Date, assumed: boolean): Session => ({
  instant,
  date: israelToday(instant),
  time: israelTimeOf(instant),
  assumed,
});

function resolveSession(value: RefundEligibilityInput['sessionDateTime']): Session | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : fromInstant(value, false);
  const text = value.trim();
  if (DATE_ONLY.test(text)) {
    if (!isCalendarDate(text)) return null;
    const time = REFUND_POLICY.assumedSessionTime;
    return { instant: israelLocalToInstant(text, time), date: text, time, assumed: true };
  }
  const wall = WALL_CLOCK.exec(text);
  if (wall) {
    if (!isCalendarDate(wall[1])) return null;
    const time = `${wall[2]}:${wall[3]}`;
    return { instant: israelLocalToInstant(wall[1], time), date: wall[1], time, assumed: false };
  }
  if (!ISO_WITH_OFFSET.test(text)) return null;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : fromInstant(parsed, false);
}

function resolveOrderDate(value: RefundEligibilityInput['orderDate']): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : israelToday(value);
  const text = value.trim();
  if (DATE_ONLY.test(text)) return isCalendarDate(text) ? text : null;
  if (!ISO_WITH_OFFSET.test(text)) return null;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : israelToday(parsed);
}

function resolvePaidIls(value: RefundEligibilityInput['paidIls']): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : null;
}

function requiredNonRestDaysFor(kind: RefundProductKind, channel: RefundPurchaseChannel): number | null {
  const { fullRefund } = REFUND_POLICY;
  if (kind === 'pro_flight') return fullRefund.minBusinessDaysBeforeSession;
  if (kind === 'flight') {
    return channel === 'in_person' ? fullRefund.inPersonLeisureMinNonRestDays : fullRefund.leisureMinNonRestDays;
  }
  return null;
}

function baseClauseFor(kind: 'flight' | 'pro_flight', channel: RefundPurchaseChannel): string {
  const { fullRefund } = REFUND_POLICY;
  return kind === 'pro_flight'
    ? fullRefund.proClause
    : channel === 'in_person'
      ? fullRefund.inPersonClause
      : fullRefund.clause;
}

const earlier = (a: string | null, b: string | null): string | null => (a && b ? (a < b ? a : b) : (a ?? b));
const unique = <T>(items: T[]): T[] => [...new Set(items)];

function priorityFor(outcome: RefundOutcome, reason: RefundReason, facts: RefundFacts): RefundPriority {
  const upcoming = facts.hoursUntilSession !== null && facts.hoursUntilSession > 0;
  if (upcoming && (facts.hoursUntilSession as number) < REFUND_POLICY.urgentWithinHours) return 'urgent';
  if (outcome === 'centre_fault_review' || reason === 'duplicate_payment') return 'high';
  if (outcome === 'no_refund_window' && !upcoming) return 'low';
  return 'normal';
}

function judgeVoucher(facts: RefundFacts, paidIls: number | null): Verdict {
  const { fullRefund, response } = REFUND_POLICY;
  const windowCode = facts.extendedConsumerRightApplied ? 'order_older_than_4_months' : 'order_older_than_14_days';

  if (facts.orderWithinRefundWindow === true) {
    const breakdown = computeCancellationFee(paidIls);
    return {
      outcome: 'full_refund_possible',
      clauses: facts.extendedConsumerRightApplied
        ? ['4.2', fullRefund.extendedRightClause, fullRefund.cancellationFeeClause, response.clause]
        : ['4.2', fullRefund.cancellationFeeClause, response.clause],
      coverage: 'explicit',
      amounts: {
        cancellationFeePercent: fullRefund.cancellationFeePercent,
        cancellationFeeCapIls: fullRefund.cancellationFeeCapIls,
        ...(breakdown ?? {}),
      },
    };
  }
  if (facts.orderWithinRefundWindow === false) {
    return {
      outcome: 'voucher_valid_no_refund',
      clauses: ['4.2', '6.3', '6.7'],
      coverage: 'explicit',
      blockers: [windowCode],
      flags: [windowCode],
    };
  }
  return { outcome: 'manual_review', clauses: ['4.2', '6.3'], coverage: 'partial', flags: ['order_date_unknown'] };
}

function judgeVoucherBooking(reason: RefundReason, facts: RefundFacts): Verdict {
  const { freeReschedule, rescheduleFee, noRefund, endedEarly, voucherBooking } = REFUND_POLICY;
  if (facts.sessionDate === null) {
    return {
      outcome: 'voucher_booking_restore',
      clauses: [...voucherBooking.clauses, voucherBooking.lateClause],
      coverage: 'partial',
      flags: ['voucher_booking_slot_cancel', 'session_date_missing'],
    };
  }
  if (facts.sessionStarted) {
    return reason === 'other'
      ? { outcome: 'manual_review', clauses: [voucherBooking.lateClause, noRefund.clause, endedEarly.clause], coverage: 'partial', flags: ['voucher_booking_slot_cancel', 'session_passed'] }
      : { outcome: 'no_refund_window', clauses: [voucherBooking.lateClause, noRefund.clause], coverage: 'explicit', blockers: ['session_day_or_later'], flags: ['voucher_booking_slot_cancel', 'session_passed'] };
  }
  const freeWindow = (facts.hoursUntilSession as number) >= freeReschedule.minHoursBeforeSession;
  if (!freeWindow || facts.sessionIsToday) {
    return {
      outcome: 'no_refund_window',
      clauses: [voucherBooking.lateClause, voucherBooking.rescheduleClause, noRefund.clause, rescheduleFee.clause],
      coverage: 'explicit',
      alsoPossible: ['reschedule_fee'],
      ...(facts.sessionIsToday ? { blockers: ['session_day_or_later'] as RefundBlocker[] } : {}),
      amounts: { rescheduleFeeIls: rescheduleFee.amountIls },
      flags: ['voucher_booking_slot_cancel'],
    };
  }
  return {
    outcome: 'voucher_booking_restore',
    clauses: [...voucherBooking.clauses, freeReschedule.clause],
    coverage: 'explicit',
    alsoPossible: ['reschedule_free'],
    flags: ['voucher_booking_slot_cancel'],
  };
}

function judgeUpcomingFlight(kind: 'flight' | 'pro_flight', facts: RefundFacts, paidIls: number | null): Verdict {
  const { freeReschedule, rescheduleFee, fullRefund, noRefund, endedEarly, response } = REFUND_POLICY;
  const hours = facts.hoursUntilSession as number;

  if (facts.sessionIsToday) {
    return {
      outcome: 'no_refund_window',
      clauses: [noRefund.clause, noRefund.deliveredClause, endedEarly.clause, rescheduleFee.clause],
      coverage: 'explicit',
      alsoPossible: ['reschedule_fee'],
      blockers: ['session_day_or_later'],
      amounts: { rescheduleFeeIls: rescheduleFee.amountIls },
    };
  }

  const baseClause = baseClauseFor(kind, facts.purchaseChannel);
  const noticeBlocker: RefundBlocker =
    kind === 'pro_flight'
      ? 'less_than_2_business_days'
      : facts.purchaseChannel === 'in_person'
        ? 'within_14_non_rest_days'
        : 'within_7_non_rest_days';
  const windowCode = facts.extendedConsumerRightApplied ? 'order_older_than_4_months' : 'order_older_than_14_days';

  const blockers: RefundBlocker[] = [];
  if (facts.orderWithinRefundWindow === false) blockers.push(windowCode);
  if (facts.meetsBusinessDayNotice === false) blockers.push(noticeBlocker);

  const freeMove = hours >= freeReschedule.minHoursBeforeSession;
  const moveOutcome: RefundOutcome = freeMove ? 'reschedule_free' : 'reschedule_fee';
  const moveClause = freeMove ? freeReschedule.clause : rescheduleFee.clause;
  const feeAmounts = freeMove ? {} : { rescheduleFeeIls: rescheduleFee.amountIls };

  if (blockers.length === 0) {
    const breakdown = computeCancellationFee(paidIls);
    return {
      outcome: 'full_refund_possible',
      clauses: [
        baseClause,
        ...(facts.extendedConsumerRightApplied ? [fullRefund.extendedRightClause] : []),
        fullRefund.cancellationFeeClause,
        response.clause,
        moveClause,
      ],
      coverage: 'explicit',
      alsoPossible: [moveOutcome],
      amounts: {
        cancellationFeePercent: fullRefund.cancellationFeePercent,
        cancellationFeeCapIls: fullRefund.cancellationFeeCapIls,
        ...(breakdown ?? {}),
        ...feeAmounts,
      },
      flags: facts.orderWithinRefundWindow === null ? ['order_date_unknown'] : [],
    };
  }

  return {
    outcome: moveOutcome,
    clauses: [moveClause, baseClause],
    coverage: 'explicit',
    blockers,
    amounts: feeAmounts,
    flags: facts.orderWithinRefundWindow === false ? [windowCode] : [],
  };
}

function judge(input: RefundEligibilityInput, facts: RefundFacts, paidIls: number | null): Verdict {
  const { reason, productKind } = input;
  const { noRefund, endedEarly, subscription, centreFault, freeReschedule, duplicatePayment } = REFUND_POLICY;

  if (input.alreadyCanceled) {
    return {
      outcome: 'already_refunded',
      clauses: ['4.24'],
      coverage: 'explicit',
      amounts: { refundPercent: 0, cancellationFeeIls: 0, estimatedNetRefundIls: 0, ...(paidIls !== null ? { paidIls } : {}) },
      flags: ['order_already_canceled'],
    };
  }
  if (reason === 'centre_fault') {
    return {
      outcome: 'centre_fault_review',
      clauses: [...centreFault.clauses],
      coverage: 'explicit',
      amounts: {
        refundPercent: centreFault.refundPercent,
        cancellationFeeIls: 0,
        ...(paidIls !== null ? { paidIls, estimatedNetRefundIls: paidIls } : {}),
      },
    };
  }
  if (reason === 'duplicate_payment') {
    return { outcome: 'manual_review', clauses: [...duplicatePayment.clauses], coverage: 'explicit', flags: ['duplicate_charge'] };
  }
  if (productKind === 'subscription') {
    const computed = computeSubscriptionRefund(input.subscription);
    return {
      outcome: 'subscription_prorata',
      clauses: [...subscription.clauses],
      coverage: 'explicit',
      amounts: computed ? { subscription: computed } : {},
      flags: computed ? [] : ['subscription_check_used_sessions'],
    };
  }
  if (productKind === 'voucher') return judgeVoucher(facts, paidIls);
  if (productKind === 'voucher_booking') return judgeVoucherBooking(reason, facts);

  const baseClause = baseClauseFor(productKind, facts.purchaseChannel);
  if (facts.sessionDate === null) {
    return { outcome: 'manual_review', clauses: [freeReschedule.clause, baseClause], coverage: 'partial', flags: ['session_date_missing'] };
  }
  if (facts.sessionStarted) {
    const clauses = [noRefund.clause, noRefund.deliveredClause, endedEarly.clause];
    return reason === 'other'
      ? { outcome: 'manual_review', clauses, coverage: 'partial', flags: ['session_passed'] }
      : { outcome: 'no_refund_window', clauses, coverage: 'explicit', blockers: ['session_day_or_later'], flags: ['session_passed'] };
  }
  return judgeUpcomingFlight(productKind, facts, paidIls);
}

/** Evaluates one refund request against Chapters 4, 6 & 7. Pure: same input always gives same answer. */
export function evaluateRefundEligibility(input: RefundEligibilityInput): RefundEvaluation {
  const { requestedAt } = input;
  if (!(requestedAt instanceof Date) || Number.isNaN(requestedAt.getTime())) {
    throw new RangeError('requestedAt must be a valid Date.');
  }
  const { fullRefund, freeReschedule } = REFUND_POLICY;
  const purchaseChannel: RefundPurchaseChannel = input.purchaseChannel ?? 'distance';
  const extendedConsumerRight = Boolean(input.extendedConsumerRight);
  const extendedConsumerRightApplied = extendedConsumerRight && purchaseChannel === 'distance';
  const requestedOn = israelToday(requestedAt);
  const session = resolveSession(input.sessionDateTime);
  const orderDate = resolveOrderDate(input.orderDate);
  const paidIls = resolvePaidIls(input.paidIls);
  const requiredNonRestDays = requiredNonRestDaysFor(input.productKind, purchaseChannel);

  const daysSinceOrder = orderDate ? calendarDaysBetween(orderDate, requestedOn) : null;
  const orderWindowDeadline = orderDate
    ? extendedConsumerRightApplied
      ? addMonthsToYmd(orderDate, fullRefund.extendedWindowMonths)
      : addDaysToYmd(orderDate, fullRefund.maxDaysSinceOrder)
    : null;
  const orderWithinRefundWindow = orderWindowDeadline === null ? null : requestedOn <= orderWindowDeadline;
  const hoursUntil = session ? (session.instant.getTime() - requestedAt.getTime()) / HOUR_MS : null;
  // Clauses 4.3 & 4.6 (leisure): cancellation excluded *within* the 7 (remote) or 14 (in-person)
  // non-rest days before the session, so notice must be strictly before that day (`<= dayN - 1`).
  // Clause 4.5 (PRO / non-leisure): at least 2 non-rest days before (`<= day2`).
  const lastNonRestDayToCancel =
    session && requiredNonRestDays !== null
      ? input.productKind === 'pro_flight'
        ? subtractIsraelNonRestDays(session.date, requiredNonRestDays)
        : addDaysToYmd(subtractIsraelNonRestDays(session.date, requiredNonRestDays), -1)
      : null;
  const sessionStarted = hoursUntil !== null && hoursUntil <= 0;

  const fullRefundDeadline =
    input.productKind === 'voucher'
      ? orderWindowDeadline
      : requiredNonRestDays !== null
        ? earlier(lastNonRestDayToCancel, orderWindowDeadline)
        : null;

  const facts: RefundFacts = {
    requestedOn,
    purchaseChannel,
    extendedConsumerRightApplied,
    requiredNonRestDays,
    orderDate,
    orderWindowDeadline,
    sessionDate: session?.date ?? null,
    sessionTime: session?.time ?? null,
    sessionTimeAssumed: session?.assumed ?? false,
    sessionInstant: session ? session.instant.toISOString() : null,
    hoursUntilSession: hoursUntil,
    sessionStarted,
    sessionIsToday: session ? session.date === requestedOn : false,
    freeRescheduleUntil:
      session && hoursUntil !== null && hoursUntil >= freeReschedule.minHoursBeforeSession
        ? new Date(session.instant.getTime() - freeReschedule.minHoursBeforeSession * HOUR_MS).toISOString()
        : null,
    daysSinceOrder,
    orderWithinRefundWindow,
    meetsBusinessDayNotice: lastNonRestDayToCancel === null ? null : requestedOn <= lastNonRestDayToCancel,
    fullRefundDeadline,
  };

  const verdict = judge(input, facts, paidIls);
  const flags = new Set<RefundStaffFlag>(verdict.flags ?? []);
  if (input.reason === 'illness') flags.add('illness');
  if (session?.assumed) flags.add('session_time_assumed');
  if (hoursUntil !== null && hoursUntil > 0 && hoursUntil < REFUND_POLICY.urgentWithinHours) flags.add('session_within_48h');
  if (extendedConsumerRight) flags.add('protected_consumer_14c1');
  if (purchaseChannel === 'in_person') flags.add('in_person_purchase');

  return {
    outcome: verdict.outcome,
    alsoPossible: verdict.alsoPossible ?? [],
    clauses: unique(verdict.clauses),
    refundBlockers: verdict.blockers ?? [],
    coverage: verdict.coverage,
    amounts: verdict.amounts ?? {},
    facts,
    staff: { priority: priorityFor(verdict.outcome, input.reason, facts), flags: [...flags] },
    needsStaffConfirmation: true,
  };
}
