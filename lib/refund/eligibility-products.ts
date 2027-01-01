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
  type RefundReason,
  type RefundStaffFlag,
} from './policy';
import { inPersonExclusionBlockers, windowBlockerFor } from './eligibility-courses';

export interface Verdict {
  outcome: RefundOutcome;
  clauses: string[];
  coverage: RefundCoverage;
  alsoPossible?: RefundOutcome[];
  blockers?: RefundBlocker[];
  amounts?: RefundEvaluation['amounts'];
  flags?: RefundStaffFlag[];
}

function leisureNoticeBlockerFor(facts: RefundFacts): RefundBlocker {
  return facts.purchaseChannel === 'in_person' ? 'within_14_non_rest_days' : 'within_7_non_rest_days';
}

/** Clauses 4.2, 4.6, 4.10, 4.19, 4.20, 4.23, 6.3 & 6.7: unredeemed gift voucher with no booked date. */
export function judgeVoucher(facts: RefundFacts, paidIls: number | null): Verdict {
  const { fullRefund, response } = REFUND_POLICY;
  const isInPerson = facts.purchaseChannel === 'in_person';
  const baseClause = isInPerson ? fullRefund.inPersonClause : '4.2';
  const windowCode = windowBlockerFor(facts);
  const exclusions = inPersonExclusionBlockers(facts, paidIls);

  if (exclusions.blockers.length > 0) {
    return {
      outcome: 'voucher_valid_no_refund',
      clauses: [baseClause, ...exclusions.clauses, '6.3', '6.7'],
      coverage: 'explicit',
      blockers: exclusions.blockers,
      flags: exclusions.flags,
    };
  }

  if (facts.orderWithinRefundWindow === true) {
    const breakdown = computeCancellationFee(paidIls);
    return {
      outcome: 'full_refund_possible',
      clauses: [
        baseClause,
        ...(facts.extendedConsumerRightApplied ? [fullRefund.extendedRightClause] : []),
        ...(isInPerson ? ['4.19'] : []),
        fullRefund.cancellationFeeClause,
        response.clause,
      ],
      coverage: 'explicit',
      amounts: {
        cancellationFeePercent: fullRefund.cancellationFeePercent,
        cancellationFeeCapIls: fullRefund.cancellationFeeCapIls,
        ...(breakdown ?? {}),
      },
      flags: isInPerson ? ['in_person_card_clearing_fee_reg5b'] : [],
    };
  }
  if (facts.orderWithinRefundWindow === false) {
    return {
      outcome: 'voucher_valid_no_refund',
      clauses: [baseClause, '6.3', '6.7'],
      coverage: 'explicit',
      blockers: [windowCode],
      flags: [windowCode],
    };
  }
  return { outcome: 'manual_review', clauses: [baseClause, '6.3'], coverage: 'partial', flags: ['order_date_unknown'] };
}

/**
 * Clauses 4.4.1–4.4.6 & 4.19 (Scenarios 43–47):
 * - Reservation-only cancel (`reason !== 'gift_voucher'`): free slot release & voucher restore >=24h (4.4.2),
 *   late assessment <24h without automatic forfeiture or ₪150 fee for cancellation alone (4.4.4).
 * - Money-back request on original voucher purchase (`reason === 'gift_voucher'`): assessed under Clause 4.4.1
 *   against the original purchase date, §14C1, and the 7/14 non-rest-day leisure exclusion before the booked date.
 */
export function judgeVoucherBooking(reason: RefundReason, facts: RefundFacts, paidIls: number | null): Verdict {
  const { freeReschedule, rescheduleFee, fullRefund, noRefund, endedEarly, voucherBooking, response } = REFUND_POLICY;
  const freeWindow = facts.hoursUntilSession !== null && facts.hoursUntilSession >= freeReschedule.minHoursBeforeSession;
  const originalPurchaseEligible =
    facts.orderWithinRefundWindow === true &&
    facts.sessionDate !== null &&
    facts.meetsBusinessDayNotice === true &&
    !facts.sessionStarted &&
    !facts.sessionIsToday;

  if (reason === 'gift_voucher') {
    const exclusions = inPersonExclusionBlockers(facts, paidIls);
    if (exclusions.blockers.length > 0) {
      return {
        outcome: 'voucher_valid_no_refund',
        clauses: [voucherBooking.purchaseClause, fullRefund.inPersonClause, ...exclusions.clauses, '6.3', '6.7'],
        coverage: 'explicit',
        blockers: exclusions.blockers,
        flags: ['voucher_booking_slot_cancel', ...exclusions.flags],
      };
    }
    if (facts.sessionStarted) {
      return {
        outcome: 'no_refund_window',
        clauses: [voucherBooking.deliveredClause, voucherBooking.lateClause, noRefund.deliveredClause, noRefund.clause],
        coverage: 'explicit',
        blockers: ['session_day_or_later'],
        flags: ['voucher_booking_slot_cancel', 'session_passed'],
      };
    }
    if (facts.sessionIsToday) {
      return {
        outcome: 'no_refund_window',
        clauses: [voucherBooking.purchaseClause, voucherBooking.lateClause, voucherBooking.rescheduleClause, noRefund.clause, rescheduleFee.clause],
        coverage: 'explicit',
        alsoPossible: ['reschedule_fee'],
        blockers: ['session_day_or_later'],
        amounts: { rescheduleFeeIls: rescheduleFee.amountIls },
        flags: ['voucher_booking_slot_cancel'],
      };
    }
    if (originalPurchaseEligible) {
      const isInPerson = facts.purchaseChannel === 'in_person';
      const breakdown = computeCancellationFee(paidIls);
      return {
        outcome: 'full_refund_possible',
        clauses: [
          voucherBooking.purchaseClause,
          isInPerson ? fullRefund.inPersonClause : '4.2',
          ...(facts.extendedConsumerRightApplied ? [fullRefund.extendedRightClause] : []),
          fullRefund.cancellationFeeClause,
          response.clause,
          ...(freeWindow ? [...voucherBooking.clauses, freeReschedule.clause] : []),
        ],
        coverage: 'explicit',
        alsoPossible: freeWindow ? ['voucher_booking_restore', 'reschedule_free'] : [],
        amounts: {
          cancellationFeePercent: fullRefund.cancellationFeePercent,
          cancellationFeeCapIls: fullRefund.cancellationFeeCapIls,
          ...(breakdown ?? {}),
        },
        flags: ['voucher_booking_slot_cancel'],
      };
    }
    const blockers: RefundBlocker[] = [];
    const windowCode = windowBlockerFor(facts);
    if (facts.orderWithinRefundWindow === false) blockers.push(windowCode);
    if (facts.meetsBusinessDayNotice === false) blockers.push(leisureNoticeBlockerFor(facts));
    const extraFlags: RefundStaffFlag[] = ['voucher_booking_slot_cancel'];
    if (facts.orderWithinRefundWindow === false) extraFlags.push(windowCode);
    if (facts.orderWithinRefundWindow === null) extraFlags.push('order_date_unknown');
    if (facts.sessionDate === null) extraFlags.push('session_date_missing');

    if ((facts.sessionDate === null || facts.orderWithinRefundWindow === null) && blockers.length === 0) {
      return {
        outcome: 'manual_review',
        clauses: [voucherBooking.purchaseClause, facts.purchaseChannel === 'in_person' ? fullRefund.inPersonClause : '4.2', ...voucherBooking.clauses],
        coverage: 'partial',
        alsoPossible: freeWindow ? ['voucher_booking_restore', 'reschedule_free'] : [],
        flags: extraFlags,
      };
    }
    if (facts.sessionDate === null || freeWindow) {
      return {
        outcome: 'voucher_booking_restore',
        clauses: [voucherBooking.purchaseClause, ...voucherBooking.clauses, freeReschedule.clause],
        coverage: facts.sessionDate === null ? 'partial' : 'explicit',
        alsoPossible: facts.sessionDate ? ['reschedule_free'] : [],
        ...(blockers.length > 0 ? { blockers } : {}),
        flags: extraFlags,
      };
    }
    return {
      outcome: 'no_refund_window',
      clauses: [voucherBooking.purchaseClause, voucherBooking.lateClause, voucherBooking.rescheduleClause, noRefund.clause, rescheduleFee.clause],
      coverage: 'explicit',
      alsoPossible: ['reschedule_fee'],
      ...(blockers.length > 0 ? { blockers } : {}),
      amounts: { rescheduleFeeIls: rescheduleFee.amountIls },
      flags: extraFlags,
    };
  }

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
    alsoPossible: originalPurchaseEligible ? ['reschedule_free', 'full_refund_possible'] : ['reschedule_free'],
    flags: ['voucher_booking_slot_cancel'],
  };
}

/**
 * Chapter 7 (Clauses 7.2–7.7, 7.9) + Clause 4.10 (§14E(b)(1)):
 * - Within statutory window (unused or partially used): deduct full single-session value of delivered
 *   sessions PLUS statutory 5%/₪100 cancellation fee.
 * - Past statutory window or blank purchase date (unused or partially used): team review under
 *   Clause 7.2 without automatically quoting a cash refund.
 * - Always flags `subscription_check_used_sessions` because session counts are customer-reported.
 */
export function judgeSubscription(
  input: RefundEligibilityInput,
  facts: RefundFacts,
  paidIls: number | null
): Verdict {
  const { subscription, fullRefund, response } = REFUND_POLICY;
  const isInPerson = facts.purchaseChannel === 'in_person';
  const subInput =
    input.subscription && input.subscription.paidIls === undefined && paidIls !== null
      ? { ...input.subscription, paidIls }
      : input.subscription;
  const computed = computeSubscriptionRefund(subInput);
  const exclusions = inPersonExclusionBlockers(facts, subInput?.paidIls ?? paidIls);

  if (exclusions.blockers.length > 0) {
    return {
      outcome: 'manual_review',
      clauses: ['7.2', ...exclusions.clauses, ...subscription.clauses],
      coverage: 'explicit',
      blockers: exclusions.blockers,
      amounts: paidIls !== null ? { paidIls } : {},
      flags: ['subscription_check_used_sessions', ...exclusions.flags],
    };
  }

  if (!computed || subInput?.paidIls === undefined) {
    return {
      outcome: 'subscription_prorata',
      clauses: [...subscription.clauses],
      coverage: 'explicit',
      amounts: paidIls !== null ? { paidIls } : {},
      flags: ['subscription_check_used_sessions'],
    };
  }

  const effectivePaid = Math.round(subInput.paidIls * 100) / 100;
  if (facts.orderWithinRefundWindow === false) {
    const windowCode = windowBlockerFor(facts);
    return {
      outcome: 'manual_review',
      clauses: ['7.2', ...subscription.clauses, '7.9'],
      coverage: 'partial',
      blockers: [windowCode],
      amounts: { paidIls: effectivePaid, subscription: computed },
      flags: [windowCode, 'subscription_check_used_sessions'],
    };
  }
  if (facts.orderWithinRefundWindow === null) {
    return {
      outcome: 'manual_review',
      clauses: ['7.2', ...subscription.clauses],
      coverage: 'partial',
      amounts: { paidIls: effectivePaid, subscription: computed },
      flags: ['order_date_unknown', 'subscription_check_used_sessions'],
    };
  }

  const feeBreakdown = computeCancellationFee(effectivePaid);
  const rawFee = feeBreakdown?.cancellationFeeIls ?? 0;
  const appliedFee = Math.min(rawFee, computed.refundIls);
  const netRefund = Math.max(0, Math.round((computed.refundIls - appliedFee) * 100) / 100);

  return {
    outcome: 'subscription_prorata',
    clauses: [
      ...subscription.clauses,
      ...(isInPerson ? [fullRefund.inPersonClause] : []),
      ...(facts.extendedConsumerRightApplied ? [fullRefund.extendedRightClause] : []),
      fullRefund.cancellationFeeClause,
      response.clause,
    ],
    coverage: 'explicit',
    amounts: {
      paidIls: effectivePaid,
      subscription: computed,
      cancellationFeePercent: fullRefund.cancellationFeePercent,
      cancellationFeeCapIls: fullRefund.cancellationFeeCapIls,
      cancellationFeeIls: appliedFee,
      estimatedNetRefundIls: netRefund,
    },
    flags: [
      'subscription_check_used_sessions',
      ...(isInPerson ? ['in_person_card_clearing_fee_reg5b' as const] : []),
    ],
  };
}
