import {
  computeCancellationFee,
  REFUND_POLICY,
  type RefundBlocker,
  type RefundFacts,
  type RefundStaffFlag,
} from './policy';
import type { Verdict } from './eligibility-products';

export function windowBlockerFor(facts: RefundFacts): 'order_older_than_4_months' | 'order_older_than_14_days' {
  return facts.extendedConsumerRightApplied ? 'order_older_than_4_months' : 'order_older_than_14_days';
}

/**
 * 2010 Consumer Protection Regulations (in-person purchases):
 * - Reg. 2: statutory cancellation applies only to transactions exceeding ₪50.
 * - Reg. 6(c): transactions paid with gift cards / vouchers are excluded from statutory cash refund.
 */
export function inPersonExclusionBlockers(facts: RefundFacts, paidIls: number | null): {
  blockers: RefundBlocker[];
  flags: RefundStaffFlag[];
  clauses: string[];
} {
  if (facts.purchaseChannel !== 'in_person') return { blockers: [], flags: [], clauses: [] };
  const blockers: RefundBlocker[] = [];
  const flags: RefundStaffFlag[] = [];
  const clauses: string[] = [];
  if (paidIls !== null && paidIls > 0 && paidIls <= REFUND_POLICY.inPersonMinIls) {
    blockers.push('in_person_under_50_ils');
    flags.push('in_person_under_50_ils');
    clauses.push('4.6');
  }
  if (facts.paidWithGiftVoucher) {
    blockers.push('in_person_paid_with_voucher');
    flags.push('in_person_paid_with_voucher');
    clauses.push('4.19');
  }
  return { blockers, flags, clauses };
}

/** Chapter 10: B2B corporate workshops are exempt from consumer statutory caps (not personal/domestic use). */
export function judgeCorporateB2b(paidIls: number | null): Verdict {
  return {
    outcome: 'manual_review',
    clauses: [...REFUND_POLICY.corporateB2b.clauses],
    coverage: 'explicit',
    blockers: ['corporate_b2b_contract'],
    amounts: paidIls !== null ? { paidIls } : {},
    flags: ['corporate_b2b'],
  };
}

/**
 * Ground School courses (PPL / IFR / CPL / Oral Prep):
 * - In-person (Reg. 2(3)): within 14d AND at least 14 non-rest days before start; Reg. 2 >₪50 & Reg. 6(c) apply.
 * - Distance (§14C(c)(2) + §14E(b)(1)): within 14d (or 4m §14C1 with conversation) and >=2 non-rest days before start;
 *   if classes already started within 14d, staff deducts delivered classes/materials + statutory 5%/₪100 fee.
 */
export function judgeGroundSchool(facts: RefundFacts, paidIls: number | null): Verdict {
  const { fullRefund, noRefund, endedEarly, response } = REFUND_POLICY;
  const isInPerson = facts.purchaseChannel === 'in_person';
  const baseClause = isInPerson ? fullRefund.inPersonClause : fullRefund.proClause;
  const windowCode = windowBlockerFor(facts);
  const exclusions = inPersonExclusionBlockers(facts, paidIls);

  if (exclusions.blockers.length > 0) {
    return {
      outcome: 'no_refund_window',
      clauses: [baseClause, ...exclusions.clauses, noRefund.clause],
      coverage: 'explicit',
      blockers: exclusions.blockers,
      flags: ['ground_school_course', ...exclusions.flags],
    };
  }
  if (facts.sessionStarted) {
    if (!isInPerson && facts.orderWithinRefundWindow === true) {
      return {
        outcome: 'manual_review',
        clauses: [baseClause, fullRefund.cancellationFeeClause, endedEarly.clause],
        coverage: 'partial',
        amounts: paidIls !== null ? { paidIls } : {},
        flags: ['ground_school_course', 'session_passed'],
      };
    }
    const blockers: RefundBlocker[] = ['session_day_or_later'];
    if (facts.orderWithinRefundWindow === false) blockers.unshift(windowCode);
    return {
      outcome: 'no_refund_window',
      clauses: [baseClause, noRefund.clause, noRefund.deliveredClause, endedEarly.clause],
      coverage: 'explicit',
      blockers,
      flags: ['ground_school_course', 'session_passed', ...(facts.orderWithinRefundWindow === false ? [windowCode] : [])],
    };
  }
  if (facts.sessionDate === null) {
    if (facts.orderWithinRefundWindow === false) {
      return {
        outcome: 'no_refund_window',
        clauses: [baseClause, noRefund.clause],
        coverage: 'explicit',
        blockers: [windowCode],
        flags: ['ground_school_course', windowCode],
      };
    }
    return {
      outcome: 'manual_review',
      clauses: [baseClause, fullRefund.cancellationFeeClause],
      coverage: 'partial',
      amounts: paidIls !== null ? { paidIls } : {},
      flags: ['ground_school_course', 'session_date_missing', ...(facts.orderWithinRefundWindow === null ? ['order_date_unknown' as const] : [])],
    };
  }

  const blockers: RefundBlocker[] = [];
  if (facts.orderWithinRefundWindow === false) blockers.push(windowCode);
  if (facts.meetsBusinessDayNotice === false) {
    blockers.push(isInPerson ? 'within_14_non_rest_days' : 'less_than_2_business_days');
  }
  if (blockers.length === 0) {
    const breakdown = computeCancellationFee(paidIls);
    return {
      outcome: 'full_refund_possible',
      clauses: [
        baseClause,
        ...(facts.extendedConsumerRightApplied ? [fullRefund.extendedRightClause] : []),
        fullRefund.cancellationFeeClause,
        response.clause,
      ],
      coverage: 'explicit',
      amounts: {
        cancellationFeePercent: fullRefund.cancellationFeePercent,
        cancellationFeeCapIls: fullRefund.cancellationFeeCapIls,
        ...(breakdown ?? {}),
      },
      flags: [
        'ground_school_course',
        ...(facts.orderWithinRefundWindow === null ? ['order_date_unknown' as const] : []),
        ...(isInPerson ? ['in_person_card_clearing_fee_reg5b' as const] : []),
      ],
    };
  }
  return {
    outcome: 'no_refund_window',
    clauses: [baseClause, noRefund.clause],
    coverage: 'explicit',
    blockers,
    flags: ['ground_school_course', ...(facts.orderWithinRefundWindow === false ? [windowCode] : [])],
  };
}
