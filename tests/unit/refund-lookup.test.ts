import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReviewStep } from '@/components/refund/ReviewStep';
import { SubscriptionUsageFields } from '@/components/refund/SubscriptionUsageFields';
import { EMPTY_VALUES } from '@/components/refund/refund-form-types';
import type { RefundForm } from '@/components/refund/use-refund-form';
import { REFUND_COPY } from '@/lib/refund/copy';
import { evaluateRefundEligibility } from '@/lib/refund/eligibility';
import {
  addMonthsToYmd,
  isIsraelNonRestDay,
  isIsraelStatutoryHoliday,
  subtractIsraelNonRestDays,
} from '@/lib/refund/israel-non-rest-days';
import { computeCancellationFee, computeSubscriptionRefund, type RefundEligibilityInput } from '@/lib/refund/policy';
import { describeEvaluation, formatRefundIls } from '@/lib/refund/presenter';
import { lookupWixOrderForRefund, parseWixOrderNumber } from '@/lib/refund/wix-order-lookup';
import * as bookingsReader from '@/lib/wix/bookings-reader';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import {
  WIX_ADDON_PRODUCT_IDS,
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARDS_APP_ID,
  WIX_SERVICE_IDS,
  wixGroundSchoolProductId,
} from '@/lib/wix/catalog';
import * as managedAppAuth from '@/lib/wix/managed-app-auth';
import {
  ALL_LANGUAGES as CODES,
  ARABIC_RE as ARABIC,
  EASTERN_ARABIC_DIGITS_RE as EASTERN_DIGITS,
  HEBREW_RE as HEBREW,
  UNHYPHENATED_HEBREW_PREFIX_RE as UNHYPHENATED_HE_PREFIX,
  WIX_WORD_RE as WIX_WORD,
  stringLeaves,
} from './_support/i18n-helpers';
import { atIsrael as at, makeWixRefundOrder, MANAGED_WIX_TEST_CREDS } from './_support/refund-fixtures';

describe('Israeli non-rest days clusters, holiday-crossing cutoffs & month arithmetic', () => {
  it('skips Yom HaAtzmaut non-holiday shifted dates, holiday+Shabbat clusters, year boundary, and 7-day cutoffs crossing Yom Kippur & Pesach', () => {
    expect([isIsraelStatutoryHoliday('2028-05-01'), isIsraelStatutoryHoliday('2029-04-20')]).toEqual([false, false]);
    expect([isIsraelNonRestDay('2026-09-21'), isIsraelNonRestDay('2026-09-22'), isIsraelNonRestDay('2026-09-13')]).toEqual([false, true, false]);

    for (const [date, days, expected] of [
      ['2026-09-22', 2, '2026-09-18'], // skips Mon Yom Kippur & Sat
      ['2026-04-09', 2, '2026-04-06'], // skips Wed Pesach VII
      ['2026-09-14', 1, '2026-09-11'], // skips Sat+Sun Rosh Hashanah
      ['2026-09-14', 2, '2026-09-10'],
      ['2028-09-24', 1, '2028-09-20'], // skips Thu-Fri-Sat 3-day cluster
      ['2028-09-24', 2, '2028-09-19'],
      ['2026-05-24', 1, '2026-05-21'], // skips Sat & Fri Shavuot
      ['2028-10-06', 1, '2028-10-04'], // skips Thu Sukkot I
      ['2027-01-03', 3, '2026-12-30'], // year boundary crossing Sat
    ] as const) {
      expect(subtractIsraelNonRestDays(date, days), `${date}-${days}`).toBe(expected);
    }

    for (const [orderDate, sessionDateTime, okDate, lateDate] of [
      ['2026-09-10', '2026-09-23T10:00', '2026-09-13', '2026-09-14'], // crosses Yom Kippur
      ['2026-03-25', '2026-04-09T10:00', '2026-03-29', '2026-03-30'], // crosses Pesach I & VII
    ] as const) {
      expect(evaluateRefundEligibility({ productKind: 'flight', reason: 'change_of_plans', orderDate, sessionDateTime, requestedAt: at(okDate) }))
        .toMatchObject({ outcome: 'full_refund_possible', facts: { fullRefundDeadline: okDate } });
      expect(evaluateRefundEligibility({ productKind: 'flight', reason: 'change_of_plans', orderDate, sessionDateTime, requestedAt: at(lateDate) }))
        .toMatchObject({ outcome: 'reschedule_free', refundBlockers: ['within_7_non_rest_days'] });
    }
  });

  it('clamps end-of-month dates cleanly in addMonthsToYmd (§14C1 4-month window)', () => {
    expect(addMonthsToYmd('2026-10-31', 4)).toBe('2027-02-28');
    expect(addMonthsToYmd('2027-10-31', 4)).toBe('2028-02-29'); // leap year
    expect(addMonthsToYmd('2026-05-15', 4)).toBe('2026-09-15');
  });
});

describe('Chapter 4 rules engine: fee math, in-person, §14C1, vouchers & already refunded', () => {
  it('computes statutory Clause 4.10 fee (5% or ₪100 cap) and formats ILS amounts', () => {
    expect(computeCancellationFee(690)).toEqual({ paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 });
    expect(computeCancellationFee(2000)).toEqual({ paidIls: 2000, cancellationFeeIls: 100, estimatedNetRefundIls: 1900 });
    expect(computeCancellationFee(3500)).toEqual({ paidIls: 3500, cancellationFeeIls: 100, estimatedNetRefundIls: 3400 });
    expect(computeCancellationFee(0)).toEqual({ paidIls: 0, cancellationFeeIls: 0, estimatedNetRefundIls: 0 });
    expect(computeCancellationFee(-5)).toBeNull();
    expect([formatRefundIls(655.5), formatRefundIls(1900)]).toEqual(['₪655.50', '₪1,900']);
    // IEEE-754 rounding guard in computeSubscriptionRefund (2999.9 - 690 must be exact 2309.9)
    expect(computeSubscriptionRefund({ paidIls: 2999.9, usedSessions: { 60: 1 } })).toEqual({
      usedValueIls: 690,
      refundIls: 2309.9,
    });
  });

  it.each<{
    name: string;
    input: RefundEligibilityInput;
    expected: Record<string, unknown>;
    flag?: string;
    primaryFigure?: string;
  }>([
    {
      name: 'centre fault ₪0 fee (4.11)',
      input: { productKind: 'flight', reason: 'centre_fault', paidIls: 690, requestedAt: at('2026-12-07') },
      expected: { outcome: 'centre_fault_review', clauses: ['4.11', '13.4'], amounts: { refundPercent: 100, paidIls: 690, cancellationFeeIls: 0, estimatedNetRefundIls: 690 } },
    },
    {
      name: 'PRO flight net refund fee (4.5)',
      input: { productKind: 'pro_flight', reason: 'change_of_plans', orderDate: '2026-12-10', sessionDateTime: '2026-12-17T10:00', paidIls: 950, requestedAt: at('2026-12-15') },
      expected: { outcome: 'full_refund_possible', clauses: ['4.5', '4.10', '4.23', '4.12'], amounts: { paidIls: 950, cancellationFeeIls: 47.5, estimatedNetRefundIls: 902.5 } },
    },
    {
      name: 'in-person >14 non-rest days eligible (4.6)',
      input: { productKind: 'flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-24T10:00', requestedAt: at('2026-12-07') },
      expected: { outcome: 'full_refund_possible', clauses: ['4.6', '4.10', '4.23', '4.12'], facts: { fullRefundDeadline: '2026-12-07' } },
    },
    {
      name: 'in-person <=14 non-rest days blocked (4.6)',
      input: { productKind: 'flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-24T10:00', requestedAt: at('2026-12-08') },
      expected: { outcome: 'reschedule_free', clauses: ['4.12', '4.6'], refundBlockers: ['within_14_non_rest_days'] },
      flag: 'in_person_purchase',
    },
    {
      name: '§14C1 4-month distance eligible (4.20)',
      input: { productKind: 'flight', purchaseChannel: 'distance', extendedConsumerRight: true, reason: 'change_of_plans', orderDate: '2026-10-01', sessionDateTime: '2026-12-20T10:00', paidIls: 850, requestedAt: at('2026-12-01') },
      expected: { outcome: 'full_refund_possible', clauses: ['4.3', '4.20', '4.10', '4.23', '4.12'], amounts: { paidIls: 850, cancellationFeeIls: 42.5, estimatedNetRefundIls: 807.5 }, facts: { extendedConsumerRightApplied: true, orderWithinRefundWindow: true } },
      flag: 'protected_consumer_14c1',
    },
    {
      name: '§14C1 distance voucher expired (>4 months)',
      input: { productKind: 'voucher', purchaseChannel: 'distance', extendedConsumerRight: true, reason: 'gift_voucher', orderDate: '2026-07-01', requestedAt: at('2026-12-01') },
      expected: { outcome: 'voucher_valid_no_refund', refundBlockers: ['order_older_than_4_months'] },
    },
    {
      name: '§14C1 does not extend in-person voucher',
      input: { productKind: 'voucher', purchaseChannel: 'in_person', extendedConsumerRight: true, reason: 'gift_voucher', orderDate: '2026-10-01', requestedAt: at('2026-11-15') },
      expected: { outcome: 'voucher_valid_no_refund', refundBlockers: ['order_older_than_14_days'], facts: { extendedConsumerRightApplied: false } },
    },
    {
      name: 'unredeemed voucher within 14 days (4.2)',
      input: { productKind: 'voucher', reason: 'gift_voucher', orderDate: '2026-12-01', paidIls: 690, requestedAt: at('2026-12-10') },
      expected: { outcome: 'full_refund_possible', clauses: ['4.2', '4.10', '4.23'], amounts: { paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 } },
    },
    {
      name: 'unredeemed voucher without orderDate -> manual review',
      input: { productKind: 'voucher', reason: 'gift_voucher', requestedAt: at('2026-12-10') },
      expected: { outcome: 'manual_review', clauses: ['4.2', '6.3'] },
      flag: 'order_date_unknown',
    },
    {
      name: 'voucher_booking >=24h restores voucher (4.4.2)',
      input: { productKind: 'voucher_booking', reason: 'change_of_plans', sessionDateTime: '2026-12-15T10:00', requestedAt: at('2026-12-10') },
      expected: { outcome: 'voucher_booking_restore', clauses: ['4.4.2', '4.19', '4.12'], alsoPossible: ['reschedule_free'] },
    },
    {
      name: 'voucher_booking <24h no guaranteed restore (4.4.4)',
      input: { productKind: 'voucher_booking', reason: 'change_of_plans', sessionDateTime: '2026-12-11T09:00', requestedAt: at('2026-12-10', '18:00') },
      expected: { outcome: 'no_refund_window', clauses: ['4.4.4', '4.4.3', '4.16', '4.13'], alsoPossible: ['reschedule_fee'], amounts: { rescheduleFeeIls: 150 } },
    },
    {
      name: 'already canceled order (4.24)',
      input: { productKind: 'flight', reason: 'change_of_plans', paidIls: 0, alreadyCanceled: true, requestedAt: at('2026-12-10') },
      expected: { outcome: 'already_refunded', clauses: ['4.24'], amounts: { estimatedNetRefundIls: 0, refundPercent: 0 } },
      primaryFigure: '₪0',
    },
    {
      name: 'voucher_booking cash refund within 14d & >7 non-rest days (Clause 4.4.1 / Scenario 46)',
      input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-12-06', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') },
      expected: {
        outcome: 'full_refund_possible',
        clauses: ['4.4.1', '4.2', '4.10', '4.23', '4.4.2', '4.19', '4.12'],
        alsoPossible: ['voucher_booking_restore', 'reschedule_free'],
        amounts: { paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 },
      },
      primaryFigure: '₪655.50',
    },
    {
      name: 'voucher_booking cash refund with blank orderDate & >7 non-rest days -> manual_review (never ₪0 restore-only)',
      input: { productKind: 'voucher_booking', reason: 'gift_voucher', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') },
      expected: {
        outcome: 'manual_review',
        coverage: 'partial',
        clauses: ['4.4.1', '4.2', '4.4.2', '4.19'],
        alsoPossible: ['voucher_booking_restore', 'reschedule_free'],
      },
      flag: 'order_date_unknown',
    },
    {
      name: 'voucher_booking cash refund >14d falls back to free restore with blocker (Scenario 45)',
      input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-11-10', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') },
      expected: {
        outcome: 'voucher_booking_restore',
        clauses: ['4.4.1', '4.4.2', '4.19', '4.12'],
        refundBlockers: ['order_older_than_14_days'],
      },
      primaryFigure: '₪0',
    },
    {
      name: 'voucher_booking cash refund within 7 non-rest days falls back to free restore with blocker (4.4.1)',
      input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-12-09', sessionDateTime: '2026-12-15T10:00', paidIls: 690, requestedAt: at('2026-12-10') },
      expected: {
        outcome: 'voucher_booking_restore',
        clauses: ['4.4.1', '4.4.2', '4.19', '4.12'],
        refundBlockers: ['within_7_non_rest_days'],
      },
      primaryFigure: '₪0',
    },
    {
      name: 'subscription consumer 5x60 with 2 used sessions (Chapter 7 pro-rata)',
      input: { productKind: 'subscription', reason: 'subscription', paidIls: 2750, subscription: { audience: 'consumer', usedSessions: { 60: 2 } }, requestedAt: at('2026-12-10') },
      expected: {
        outcome: 'subscription_prorata',
        clauses: ['7.3', '7.4', '7.5', '7.7'],
        amounts: { paidIls: 2750, subscription: { usedValueIls: 1380, refundIls: 1370 }, estimatedNetRefundIls: 1370 },
      },
      primaryFigure: '₪1,370',
    },
    {
      name: 'subscription PRO 3x90 with 1 used session (Chapter 7.11)',
      input: { productKind: 'subscription', reason: 'subscription', paidIls: 2565, subscription: { audience: 'pro', usedSessions: { 90: 1 } }, requestedAt: at('2026-12-10') },
      expected: {
        outcome: 'subscription_prorata',
        amounts: { paidIls: 2565, subscription: { usedValueIls: 1285, refundIls: 1280 }, estimatedNetRefundIls: 1280 },
      },
      primaryFigure: '₪1,280',
    },
    {
      name: 'unused subscription within 14d deducts Clause 4.10 fee (5% / ₪100 cap)',
      input: { productKind: 'subscription', reason: 'subscription', orderDate: '2026-12-05', paidIls: 2750, subscription: { audience: 'consumer', usedSessions: { 60: 0 } }, requestedAt: at('2026-12-10') },
      expected: {
        outcome: 'subscription_prorata',
        clauses: ['7.3', '7.4', '7.5', '7.7', '4.10', '4.23'],
        amounts: { paidIls: 2750, cancellationFeeIls: 100, estimatedNetRefundIls: 2650 },
      },
      flag: 'subscription_check_used_sessions',
      primaryFigure: '₪2,650',
    },
    {
      name: 'in-person PRO flight uses Clause 4.6 (14 non-rest days, not distance-only 4.5)',
      input: { productKind: 'pro_flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-17T10:00', requestedAt: at('2026-12-06') },
      expected: { outcome: 'reschedule_free', clauses: ['4.12', '4.6'], refundBlockers: ['within_14_non_rest_days'] },
      flag: 'in_person_purchase',
    },
    {
      name: 'in-person voucher within 14d cites Clause 4.6 & 4.19',
      input: { productKind: 'voucher', purchaseChannel: 'in_person', reason: 'gift_voucher', orderDate: '2026-12-01', paidIls: 690, requestedAt: at('2026-12-10') },
      expected: { outcome: 'full_refund_possible', clauses: ['4.6', '4.19', '4.10', '4.23'], amounts: { estimatedNetRefundIls: 655.5 } },
      primaryFigure: '₪655.50',
    },
    {
      name: 'force_majeure routes to high-priority manual review under Chapter 20',
      input: { productKind: 'flight', reason: 'force_majeure', orderDate: '2026-12-01', sessionDateTime: '2026-12-20T10:00', paidIls: 690, requestedAt: at('2026-12-10') },
      expected: { outcome: 'manual_review', clauses: ['20.1', '20.2', '20.5', '20.7'], staff: { priority: 'high' } },
      flag: 'force_majeure',
    },
    {
      name: 'free promotional coupon (₪0 paid) cites Clause 4.18',
      input: { productKind: 'flight', reason: 'change_of_plans', orderDate: '2026-12-05', sessionDateTime: '2026-12-24T10:00', paidIls: 0, requestedAt: at('2026-12-10') },
      expected: { outcome: 'full_refund_possible', clauses: ['4.3', '4.10', '4.23', '4.12', '4.18'], amounts: { paidIls: 0, cancellationFeeIls: 0, estimatedNetRefundIls: 0 } },
      primaryFigure: '₪0',
    },
    {
      name: 'partial prior refund surfaces Clause 4.24 in amounts and clauses',
      input: { productKind: 'flight', reason: 'change_of_plans', orderDate: '2026-12-05', sessionDateTime: '2026-12-24T10:00', paidIls: 490, alreadyRefundedIls: 200, requestedAt: at('2026-12-10') },
      expected: { outcome: 'full_refund_possible', clauses: ['4.3', '4.10', '4.23', '4.12', '4.24'], amounts: { paidIls: 490, alreadyRefundedIls: 200, cancellationFeeIls: 24.5, estimatedNetRefundIls: 465.5 } },
      primaryFigure: '₪465.50',
    },
  ])('evaluates $name', ({ input, expected, flag, primaryFigure }) => {
    const res = evaluateRefundEligibility(input);
    expect(res).toMatchObject(expected);
    if (flag) expect(res.staff.flags).toContain(flag);
    if (primaryFigure) expect(describeEvaluation(res, REFUND_COPY.en, 'en').amountSummary.primaryFigure).toBe(primaryFigure);
  });

  it('routes unused subscriptions past 14d or with blank orderDate to manual_review, always flags subscription_check_used_sessions, and omits §14C1 flag on in-person orders', () => {
    const day5 = evaluateRefundEligibility({
      productKind: 'subscription', reason: 'subscription', orderDate: '2026-12-05', paidIls: 2750,
      subscription: { audience: 'consumer', usedSessions: { 60: 0 } }, requestedAt: at('2026-12-10'),
    });
    expect(day5.outcome).toBe('subscription_prorata');
    expect(day5.amounts.estimatedNetRefundIls).toBe(2650);
    expect(day5.staff.flags).toContain('subscription_check_used_sessions');

    const day45 = evaluateRefundEligibility({
      productKind: 'subscription', reason: 'subscription', orderDate: '2026-10-26', paidIls: 2750,
      subscription: { audience: 'consumer', usedSessions: { 60: 0 } }, requestedAt: at('2026-12-10'),
    });
    expect(day45).toMatchObject({
      outcome: 'manual_review',
      clauses: ['7.2', '7.3', '7.4', '7.5', '7.7', '7.9'],
      refundBlockers: ['order_older_than_14_days'],
      amounts: { paidIls: 2750 },
    });
    expect(day45.amounts.estimatedNetRefundIls).toBeUndefined();
    expect(day45.staff.flags).toEqual(expect.arrayContaining(['order_older_than_14_days', 'subscription_check_used_sessions']));
    expect(describeEvaluation(day45, REFUND_COPY.en, 'en').amountSummary.primaryFigure).toBeNull();

    const blankDate = evaluateRefundEligibility({
      productKind: 'subscription', reason: 'subscription', paidIls: 2750,
      subscription: { audience: 'consumer', usedSessions: { 60: 0 } }, requestedAt: at('2026-12-10'),
    });
    expect(blankDate).toMatchObject({
      outcome: 'manual_review',
      clauses: ['7.2', '7.3', '7.4', '7.5', '7.7'],
      amounts: { paidIls: 2750 },
    });
    expect(blankDate.amounts.estimatedNetRefundIls).toBeUndefined();
    expect(blankDate.staff.flags).toEqual(expect.arrayContaining(['order_date_unknown', 'subscription_check_used_sessions']));
    expect(describeEvaluation(blankDate, REFUND_COPY.en, 'en').amountSummary.primaryFigure).toBeNull();

    const usedSub = evaluateRefundEligibility({
      productKind: 'subscription', reason: 'subscription', orderDate: '2026-10-26', paidIls: 2750,
      subscription: { audience: 'consumer', usedSessions: { 60: 1 } }, requestedAt: at('2026-12-10'),
    });
    expect(usedSub.staff.flags).toContain('subscription_check_used_sessions');

    const inPersonProtected = evaluateRefundEligibility({
      productKind: 'voucher', purchaseChannel: 'in_person', extendedConsumerRight: true,
      reason: 'gift_voucher', orderDate: '2026-10-01', requestedAt: at('2026-11-15'),
    });
    expect(inPersonProtected.facts.extendedConsumerRightApplied).toBe(false);
    expect(inPersonProtected.staff.flags).not.toContain('protected_consumer_14c1');
    expect(inPersonProtected.staff.flags).toContain('in_person_purchase');

    // Blank orderDate on booked-voucher cash refund must never quote ₪0 restore-only
    const blankBookedVoucher = evaluateRefundEligibility({
      productKind: 'voucher_booking',
      reason: 'gift_voucher',
      sessionDateTime: '2026-12-24T10:00',
      paidIls: 690,
      requestedAt: at('2026-12-10'),
    });
    expect(blankBookedVoucher.outcome).toBe('manual_review');
    expect(blankBookedVoucher.alsoPossible).toEqual(['voucher_booking_restore', 'reschedule_free']);
    expect(blankBookedVoucher.staff.flags).toContain('order_date_unknown');
    expect(describeEvaluation(blankBookedVoucher, REFUND_COPY.en, 'en').amountSummary.primaryFigure).toBeNull();
  });
});

describe('Wix order lookup adapter (non-PII & anti-enumeration)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  async function lookupWithOrder(
    orderOverrides: Parameters<typeof makeWixRefundOrder>[0],
    args: { ref?: string; date?: string; email?: string; extendedBookings?: Array<{ booking: { id: string; startDate: string } }> } = {}
  ) {
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    const fetchSpy = vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [makeWixRefundOrder(orderOverrides)],
    });
    const bookingsSpy = args.extendedBookings
      ? vi.spyOn(bookingsReader, 'queryWixExtendedBookings').mockResolvedValueOnce({ extendedBookings: args.extendedBookings })
      : vi.spyOn(bookingsReader, 'queryWixExtendedBookings');
    const result = await lookupWixOrderForRefund(
      args.ref ?? (typeof orderOverrides?.number === 'string' ? orderOverrides.number : '10042'),
      args.date ?? '2026-12-01',
      args.email ?? 'secret@example.com'
    );
    return { result, fetchSpy, bookingsSpy };
  }

  it('parses numeric order numbers and handles missing credentials or non-numeric refs cleanly', async () => {
    expect(['#10042', ' 10042 ', 'SD-VOUCH-ABC', '12'].map(parseWixOrderNumber)).toEqual(['10042', '10042', null, null]);

    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue(null);
    expect(await lookupWixOrderForRefund('#10042', '2026-12-01', 'buyer@example.com')).toEqual({ status: 'unavailable' });

    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    expect(await lookupWixOrderForRefund('SD-VOUCH-XYZ', '2026-12-01', 'buyer@example.com')).toEqual({ status: 'not_found' });
  });

  it('matches exact order number + Israel date + buyer email, returns ZERO PII, rejects wrong email/unpaid orders, and fails closed on booking.id', async () => {
    const { result: matched, fetchSpy } = await lookupWithOrder(
      {
        purchasedDate: '2026-11-30T22:30:00Z', // 2026-12-01 00:30 Israel time
        buyerInfo: { email: 'secret@example.com', contactId: 'contact-secret' },
        balanceSummary: { paid: { amount: '690.00' }, refunded: { amount: '0' } },
        lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-pro-60'] }, bookingId: 'bkg-123' }],
      },
      {
        ref: '#10042',
        email: ' SECRET@example.com ',
        extendedBookings: [{ booking: { id: 'bkg-123', startDate: '2026-12-17T08:00:00Z' } }],
      }
    );
    expect(matched).toEqual({
      status: 'matched', orderNumber: '10042', orderDate: '2026-12-01', paidIls: 690, alreadyRefundedIls: 0,
      alreadyCanceled: false, detectedProductKind: 'pro_flight', sessionDate: '2026-12-17', sessionTime: '10:00',
    });
    expect(JSON.stringify(matched)).not.toContain('secret@example.com');
    expect(JSON.stringify(matched)).not.toContain('contact-secret');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Wrong date / wrong email / unpaid order -> indistinguishable not_found
    expect((await lookupWithOrder({}, { date: '2026-12-02' })).result).toEqual({ status: 'not_found' });
    expect((await lookupWithOrder({}, { email: 'attacker@example.com' })).result).toEqual({ status: 'not_found' });
    expect((await lookupWithOrder({
      number: '10055', paymentStatus: 'NOT_PAID',
      balanceSummary: { paid: { amount: '0' }, refunded: { amount: '0' } }, priceSummary: { total: { amount: '690' } },
    })).result).toEqual({ status: 'not_found' });

    // Fail-closed booking.id matching: mismatched booking id from extendedBookings is ignored
    expect((await lookupWithOrder(
      { number: '10077', lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'] }, bookingId: 'bkg-expected' }] },
      { extendedBookings: [{ booking: { id: 'bkg-other', startDate: '2026-12-17T08:00:00Z' } }] }
    )).result).toMatchObject({ status: 'matched', sessionDate: null, sessionTime: null });

    // Voucher order with full refund & canceled status
    expect((await lookupWithOrder({
      number: '10099', status: 'CANCELED', paymentStatus: 'FULLY_REFUNDED', purchasedDate: undefined, createdDate: '2026-12-01T12:00:00Z',
      balanceSummary: { paid: { amount: '500' }, refunded: { amount: '500' } },
      lineItems: [{ catalogReference: { appId: WIX_GIFT_CARDS_APP_ID, catalogItemId: WIX_GIFT_CARD_PRODUCT_ID } }],
    })).result).toEqual({
      status: 'matched', orderNumber: '10099', orderDate: '2026-12-01', paidIls: 0, alreadyRefundedIls: 500,
      alreadyCanceled: true, detectedProductKind: 'voucher', sessionDate: null, sessionTime: null,
    });
  });

  it('detects subscription, Ground School (pro_flight), add-on skipping, mixed cart -> null, inline slot.startDate, partial refund, British CANCELLED & upstream throw', async () => {
    expect((await lookupWithOrder({
      number: '10101', balanceSummary: undefined, priceSummary: { total: { amount: 2565 } }, lineItems: [{ subscriptionInfo: { cycle: '12m' } }],
    })).result).toMatchObject({ status: 'matched', paidIls: 2565, detectedProductKind: 'subscription' });

    expect((await lookupWithOrder({
      number: '10102', balanceSummary: { paid: { amount: '5400' }, refunded: { amount: '0' } },
      lineItems: [{ catalogReference: { catalogItemId: wixGroundSchoolProductId() } }],
    })).result).toMatchObject({ status: 'matched', paidIls: 5400, detectedProductKind: 'pro_flight' });

    const addonId = Object.values(WIX_ADDON_PRODUCT_IDS)[0]!;
    const inlineRes = await lookupWithOrder({
      number: '10103', paymentStatus: 'PARTIALLY_REFUNDED', balanceSummary: { paid: { amount: '690' }, refunded: { amount: '200' } },
      lineItems: [
        { catalogReference: { catalogItemId: addonId } },
        { catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'], options: { slot: { startDate: '2026-12-20T12:30:00Z' } } } },
      ],
    });
    expect(inlineRes.result).toEqual({
      status: 'matched', orderNumber: '10103', orderDate: '2026-12-01', paidIls: 490, alreadyRefundedIls: 200,
      alreadyCanceled: false, detectedProductKind: 'flight', sessionDate: '2026-12-20', sessionTime: '14:30',
    });
    expect(inlineRes.bookingsSpy).not.toHaveBeenCalled();

    expect((await lookupWithOrder({
      number: '10104', status: 'CANCELLED',
      lineItems: [
        { catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'] } },
        { catalogReference: { appId: WIX_GIFT_CARDS_APP_ID, catalogItemId: WIX_GIFT_CARD_PRODUCT_ID } },
      ],
    })).result).toMatchObject({ status: 'matched', alreadyCanceled: true, detectedProductKind: null });

    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockRejectedValueOnce(new Error('Wix eCom 502'));
    expect(await lookupWixOrderForRefund('10105', '2026-12-01', 'secret@example.com')).toEqual({ status: 'unavailable' });

    // Invalid inline slot.startDate falls through to options.bookingId -> extendedBookings resolves serviceId fallback & kindFromServiceId
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        makeWixRefundOrder({
          number: '10106',
          lineItems: [
            {
              catalogReference: {
                catalogItemId: 'opaque-item-id',
                options: { slot: { startDate: 'not-a-date' }, bookingId: 'bkg-fallback-1' },
              },
            },
          ],
        }),
      ],
    });
    vi.spyOn(bookingsReader, 'queryWixExtendedBookings').mockResolvedValueOnce({
      extendedBookings: [
        { booking: { id: 'bkg-fallback-1', bookedEntity: { slot: { serviceId: WIX_SERVICE_IDS['pkg-captain-60'] } } } },
      ],
    });
    expect(await lookupWixOrderForRefund('10106', '2026-12-01', 'secret@example.com')).toMatchObject({
      status: 'matched',
      detectedProductKind: 'flight',
      sessionDate: null,
      sessionTime: null,
    });

    // Extended bookings throw is caught softly (order stays matched with null session) & options.serviceId detects pro_flight
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        makeWixRefundOrder({
          number: '10107',
          lineItems: [
            {
              catalogReference: { options: { serviceId: WIX_SERVICE_IDS['pkg-pro-60'], bookingId: 'bkg-err-1' } },
            },
          ],
        }),
      ],
    });
    vi.spyOn(bookingsReader, 'queryWixExtendedBookings').mockRejectedValueOnce(new Error('Bookings Reader 503'));
    expect(await lookupWixOrderForRefund('10107', '2026-12-01', 'secret@example.com')).toMatchObject({
      status: 'matched',
      detectedProductKind: 'pro_flight',
      sessionDate: null,
      sessionTime: null,
    });
  });

  it('resolves live Wix eCom Orders V1 Bookings line items (catalogItemId=bookingId, empty options) using booking.id filter and fails closed on mismatch', async () => {
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        makeWixRefundOrder({
          number: '12654',
          balanceSummary: { paid: { amount: '690' }, refunded: { amount: '0' } },
          lineItems: [
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bkg-real-1', options: {} } },
          ],
        }),
      ],
    });
    const bookingsSpy = vi.spyOn(bookingsReader, 'queryWixExtendedBookings').mockResolvedValueOnce({
      extendedBookings: [
        {
          booking: {
            id: 'bkg-real-1',
            startDate: '2026-12-20T08:30:00Z', // 10:30 Israel winter time
            bookedEntity: { slot: { serviceId: WIX_SERVICE_IDS['pkg-captain-60'] } },
          },
        },
      ],
    });

    const matched = await lookupWixOrderForRefund('#12654', '2026-12-01', 'secret@example.com');
    expect(bookingsSpy).toHaveBeenCalledWith({ 'booking.id': { $eq: 'bkg-real-1' } }, 5, 1, { allowTruncated: true });
    expect(matched).toEqual({
      status: 'matched',
      orderNumber: '12654',
      orderDate: '2026-12-01',
      paidIls: 690,
      alreadyRefundedIls: 0,
      alreadyCanceled: false,
      detectedProductKind: 'flight',
      sessionDate: '2026-12-20',
      sessionTime: '10:30',
    });

    // Fail-closed when extendedBookings returns a different booking.id
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        makeWixRefundOrder({
          number: '12655',
          lineItems: [
            { catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bkg-real-2', options: {} } },
          ],
        }),
      ],
    });
    vi.spyOn(bookingsReader, 'queryWixExtendedBookings').mockResolvedValueOnce({
      extendedBookings: [
        {
          booking: {
            id: 'bkg-wrong-id',
            startDate: '2026-12-20T08:30:00Z',
            bookedEntity: { slot: { serviceId: WIX_SERVICE_IDS['pkg-pro-60'] } },
          },
        },
      ],
    });
    expect(await lookupWixOrderForRefund('12655', '2026-12-01', 'secret@example.com')).toMatchObject({
      status: 'matched',
      detectedProductKind: null,
      sessionDate: null,
      sessionTime: null,
    });
  });

  it('auto-detects Staging PRO 3x90 plan UUID as subscription (pro, 90m) even when WIX_PLAN_ID_* env vars are unset', async () => {
    vi.stubEnv('WIX_PLAN_ID_PRO_3X90', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_PLAN_ID_PRO_3X90', '');
    const { result } = await lookupWithOrder({
      number: '12700',
      balanceSummary: { paid: { amount: '2565' }, refunded: { amount: '0' } },
      lineItems: [{ catalogReference: { catalogItemId: 'ab72ed1e-afee-4c33-982a-e0a09aa9c98a' } }],
    });
    expect(result).toEqual({
      status: 'matched',
      orderNumber: '12700',
      orderDate: '2026-12-01',
      paidIls: 2565,
      alreadyRefundedIls: 0,
      alreadyCanceled: false,
      detectedProductKind: 'subscription',
      detectedSubscriptionAudience: 'pro',
      detectedSubscriptionMinutes: 90,
      sessionDate: null,
      sessionTime: null,
    });
  });

  it('preserves PRO serviceId when options.slot.startDate is present (from slot.serviceId or Bookings Reader fallback)', async () => {
    // 1) options.slot carries both startDate and serviceId -> resolves pro_flight without an extra Bookings Reader call
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        makeWixRefundOrder({
          number: '12701',
          balanceSummary: { paid: { amount: '950' }, refunded: { amount: '0' } },
          lineItems: [
            {
              catalogReference: {
                appId: WIX_BOOKINGS_APP_ID,
                catalogItemId: 'bkg-pro-slot-1',
                options: {
                  slot: { startDate: '2026-12-20T08:30:00Z', serviceId: WIX_SERVICE_IDS['pkg-pro-60'] },
                },
              },
            },
          ],
        }),
      ],
    });
    const readerSpy = vi.spyOn(bookingsReader, 'queryWixExtendedBookings');
    expect(await lookupWixOrderForRefund('12701', '2026-12-01', 'secret@example.com')).toMatchObject({
      status: 'matched',
      detectedProductKind: 'pro_flight',
      sessionDate: '2026-12-20',
      sessionTime: '10:30',
    });
    expect(readerSpy).not.toHaveBeenCalled();

    // 2) options.slot has startDate only (no slot.serviceId) -> queries Bookings Reader to detect pro_flight
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        makeWixRefundOrder({
          number: '12702',
          balanceSummary: { paid: { amount: '950' }, refunded: { amount: '0' } },
          lineItems: [
            {
              catalogReference: {
                appId: WIX_BOOKINGS_APP_ID,
                catalogItemId: 'bkg-pro-slot-2',
                options: { slot: { startDate: '2026-12-21T10:00:00Z' } },
              },
            },
          ],
        }),
      ],
    });
    readerSpy.mockResolvedValueOnce({
      extendedBookings: [
        {
          booking: {
            id: 'bkg-pro-slot-2',
            startDate: '2026-12-21T10:00:00Z',
            bookedEntity: { slot: { serviceId: WIX_SERVICE_IDS['pkg-pro-90'] } },
          },
        },
      ],
    });
    expect(await lookupWixOrderForRefund('12702', '2026-12-01', 'secret@example.com')).toMatchObject({
      status: 'matched',
      detectedProductKind: 'pro_flight',
      sessionDate: '2026-12-21',
      sessionTime: '12:00',
    });
    expect(readerSpy).toHaveBeenCalledTimes(1);

    // 3) Bookings Reader error preserves inline slot.startDate rather than losing the session date
    vi.spyOn(managedAppAuth, 'fetchManagedWixJson').mockResolvedValueOnce({
      orders: [
        makeWixRefundOrder({
          number: '12703',
          lineItems: [
            {
              catalogReference: {
                appId: WIX_BOOKINGS_APP_ID,
                catalogItemId: 'bkg-pro-slot-3',
                options: { slot: { startDate: '2026-12-22T09:00:00Z' } },
              },
            },
          ],
        }),
      ],
    });
    readerSpy.mockRejectedValueOnce(new Error('Bookings Reader 503'));
    expect(await lookupWixOrderForRefund('12703', '2026-12-01', 'secret@example.com')).toMatchObject({
      status: 'matched',
      detectedProductKind: null,
      sessionDate: '2026-12-22',
      sessionTime: '11:00',
    });
  });
});

describe('ReviewStep & SubscriptionUsageFields SSR rendering (used-sessions truth & RTL <bdi>)', () => {
  it('renders sessionUnknown instead of 0 when subscriptionUsedSessions is empty and isolates numeric/currency tokens in <bdi dir="ltr">', () => {
    const formStub = {
      values: {
        ...EMPTY_VALUES,
        productKind: 'subscription' as const,
        orderReference: '#12700',
        name: 'Dana Levi',
        email: 'dana@example.com',
        phone: '+972-50-123-4567',
        subscriptionAudience: 'pro' as const,
        subscriptionMinutes: 90 as const,
        subscriptionUsedSessions: '',
        reason: 'subscription' as const,
      },
      setField: vi.fn(),
      errors: {},
      lookupState: { status: 'idle' as const },
      evaluation: null,
    } as unknown as RefundForm;

    const reviewHe = renderToStaticMarkup(
      React.createElement(ReviewStep, { form: formStub, copy: REFUND_COPY.he, language: 'he', idBase: 'rev' })
    );
    expect(reviewHe).toContain(REFUND_COPY.he.review.summary.sessionUnknown);
    expect(reviewHe).not.toContain('90m');
    expect(reviewHe).not.toContain('· 0');
    expect(reviewHe).toContain('<bdi dir="ltr">90</bdi>');
    expect(reviewHe).toContain('<bdi dir="ltr">₪1,285</bdi>');

    const fieldsHe = renderToStaticMarkup(
      React.createElement(SubscriptionUsageFields, { form: formStub, copy: REFUND_COPY.he, idBase: 'sub' })
    );
    expect(fieldsHe).not.toContain('90m');
    expect(fieldsHe).toContain('<bdi dir="ltr">90</bdi>');
    expect(fieldsHe).toContain('<bdi dir="ltr">₪1,285</bdi>');
  });
});

describe('7-locale refund copy hygiene, script purity, and placeholder parity', () => {
  const PLACEHOLDER = /\{[\w.]+\}/g;

  it.each(CODES)('keeps %s refund copy script-pure, Wix-free, and placeholder-matched with Hebrew', (lang) => {
    const heMap = new Map(stringLeaves(REFUND_COPY.he));
    const current = stringLeaves(REFUND_COPY[lang]);
    expect(current.map(([k]) => k).sort()).toEqual([...heMap.keys()].sort());

    for (const [key, text] of current) {
      expect(text.trim(), `${lang}.${key}`).not.toBe('');
      expect(WIX_WORD.test(text), `${lang}.${key} Wix leak`).toBe(false);
      expect(EASTERN_DIGITS.test(text), `${lang}.${key} Eastern Arabic digit`).toBe(false);
      expect(text.includes('\u00AD'), `${lang}.${key} soft hyphen`).toBe(false);
      if (lang !== 'he') expect(HEBREW.test(text), `${lang}.${key} Hebrew leak`).toBe(false);
      if (lang !== 'ar') expect(ARABIC.test(text), `${lang}.${key} Arabic leak`).toBe(false);
      if (lang === 'he') {
        expect([...text.matchAll(UNHYPHENATED_HE_PREFIX)].map((m) => m[0]), `he.${key}`).toEqual([]);
      }
      const expectedPlaceholders = (heMap.get(key)?.match(PLACEHOLDER) ?? []).sort();
      const actualPlaceholders = (text.match(PLACEHOLDER) ?? []).sort();
      expect(actualPlaceholders, `${lang}.${key} placeholders`).toEqual(expectedPlaceholders);
    }
  });
});
