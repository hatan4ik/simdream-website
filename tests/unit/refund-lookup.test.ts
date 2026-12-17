import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReviewStep } from '@/components/refund/ReviewStep';
import { SubscriptionUsageFields } from '@/components/refund/SubscriptionUsageFields';
import { EMPTY_VALUES } from '@/components/refund/refund-form-types';
import type { RefundForm } from '@/components/refund/use-refund-form';
import { REFUND_COPY } from '@/lib/refund/copy';
import { evaluateRefundEligibility } from '@/lib/refund/eligibility';
import { addMonthsToYmd, isIsraelNonRestDay, isIsraelStatutoryHoliday, subtractIsraelNonRestDays } from '@/lib/refund/israel-non-rest-days';
import { computeCancellationFee, computeSubscriptionRefund, type RefundEligibilityInput } from '@/lib/refund/policy';
import { describeEvaluation, formatRefundIls } from '@/lib/refund/presenter';
import { lookupWixOrderForRefund, parseWixOrderNumber } from '@/lib/refund/wix-order-lookup';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import {
  WIX_ADDON_PRODUCT_IDS, WIX_GIFT_CARD_PRODUCT_ID, WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CERTIFICATE_PRODUCT_IDS, WIX_SERVICE_IDS, wixGroundSchoolProductId,
} from '@/lib/wix/catalog';
import * as managedAppAuth from '@/lib/wix/managed-app-auth';
import {
  ALL_LANGUAGES as CODES, ARABIC_RE as ARABIC, EASTERN_ARABIC_DIGITS_RE as EASTERN_DIGITS,
  HEBREW_RE as HEBREW, UNHYPHENATED_HEBREW_PREFIX_RE as UNHYPHENATED_HE_PREFIX,
  WIX_WORD_RE as WIX_WORD, stringLeaves,
} from './_support/i18n-helpers';
import { atIsrael as at, lookupWithOrder, MANAGED_WIX_TEST_CREDS } from './_support/refund-fixtures';

describe('Israeli non-rest days clusters, Chapter 4 rules engine & fee math', () => {
  it('skips holiday+Shabbat clusters, computes 7-day holiday-crossing cutoffs, addMonthsToYmd, and fee math', () => {
    expect([isIsraelStatutoryHoliday('2028-05-01'), isIsraelStatutoryHoliday('2029-04-20')]).toEqual([false, false]);
    expect([isIsraelNonRestDay('2026-09-21'), isIsraelNonRestDay('2026-09-22'), isIsraelNonRestDay('2026-09-13')]).toEqual([false, true, false]);
    for (const [d, n, exp] of [['2026-09-22', 2, '2026-09-18'], ['2026-04-09', 2, '2026-04-06'], ['2026-09-14', 1, '2026-09-11'], ['2026-09-14', 2, '2026-09-10'], ['2028-09-24', 1, '2028-09-20'], ['2028-09-24', 2, '2028-09-19'], ['2026-05-24', 1, '2026-05-21'], ['2028-10-06', 1, '2028-10-04'], ['2027-01-03', 3, '2026-12-30']] as const) expect(subtractIsraelNonRestDays(d, n)).toBe(exp);

    for (const [orderDate, sessionDateTime, okDate, lateDate] of [['2026-09-10', '2026-09-23T10:00', '2026-09-13', '2026-09-14'], ['2026-03-25', '2026-04-09T10:00', '2026-03-29', '2026-03-30']] as const) {
      expect(evaluateRefundEligibility({ productKind: 'flight', reason: 'change_of_plans', orderDate, sessionDateTime, requestedAt: at(okDate) })).toMatchObject({ outcome: 'full_refund_possible', facts: { fullRefundDeadline: okDate } });
      expect(evaluateRefundEligibility({ productKind: 'flight', reason: 'change_of_plans', orderDate, sessionDateTime, requestedAt: at(lateDate) })).toMatchObject({ outcome: 'reschedule_free', refundBlockers: ['within_7_non_rest_days'] });
    }
    expect([addMonthsToYmd('2026-10-31', 4), addMonthsToYmd('2027-10-31', 4), addMonthsToYmd('2026-05-15', 4)]).toEqual(['2027-02-28', '2028-02-29', '2026-09-15']);

    expect([computeCancellationFee(690), computeCancellationFee(2000), computeCancellationFee(3500), computeCancellationFee(0), computeCancellationFee(-5)]).toEqual([
      { paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 }, { paidIls: 2000, cancellationFeeIls: 100, estimatedNetRefundIls: 1900 },
      { paidIls: 3500, cancellationFeeIls: 100, estimatedNetRefundIls: 3400 }, { paidIls: 0, cancellationFeeIls: 0, estimatedNetRefundIls: 0 }, null,
    ]);
    expect([formatRefundIls(655.5), formatRefundIls(1900)]).toEqual(['₪655.50', '₪1,900']);
    expect(computeSubscriptionRefund({ paidIls: 2999.9, usedSessions: { 60: 1 } })).toEqual({ usedValueIls: 690, refundIls: 2309.9 });
  });

  it.each<{ name: string; input: RefundEligibilityInput; expected: Record<string, unknown>; flag?: string; absentFlag?: string; primaryFigure?: string | null }>([
    { name: 'centre fault ₪0 fee (4.11)', input: { productKind: 'flight', reason: 'centre_fault', paidIls: 690, requestedAt: at('2026-12-07') }, expected: { outcome: 'centre_fault_review', clauses: ['4.11', '13.4'], amounts: { refundPercent: 100, paidIls: 690, cancellationFeeIls: 0, estimatedNetRefundIls: 690 } } },
    { name: 'PRO flight net refund fee (4.5)', input: { productKind: 'pro_flight', reason: 'change_of_plans', orderDate: '2026-12-10', sessionDateTime: '2026-12-17T10:00', paidIls: 950, requestedAt: at('2026-12-15') }, expected: { outcome: 'full_refund_possible', clauses: ['4.5', '4.10', '4.23', '4.12'], amounts: { paidIls: 950, cancellationFeeIls: 47.5, estimatedNetRefundIls: 902.5 } } },
    { name: 'in-person >14 non-rest days eligible (4.6)', input: { productKind: 'flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-24T10:00', requestedAt: at('2026-12-07') }, expected: { outcome: 'full_refund_possible', clauses: ['4.6', '4.10', '4.23', '4.12'], facts: { fullRefundDeadline: '2026-12-07' } } },
    { name: 'in-person <=14 non-rest days blocked (4.6)', input: { productKind: 'flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-24T10:00', requestedAt: at('2026-12-08') }, expected: { outcome: 'reschedule_free', clauses: ['4.12', '4.6'], refundBlockers: ['within_14_non_rest_days'] }, flag: 'in_person_purchase' },
    { name: '§14C1 4-month distance eligible (4.20)', input: { productKind: 'flight', purchaseChannel: 'distance', extendedConsumerRight: true, reason: 'change_of_plans', orderDate: '2026-10-01', sessionDateTime: '2026-12-20T10:00', paidIls: 850, requestedAt: at('2026-12-01') }, expected: { outcome: 'full_refund_possible', clauses: ['4.3', '4.20', '4.10', '4.23', '4.12'], amounts: { paidIls: 850, cancellationFeeIls: 42.5, estimatedNetRefundIls: 807.5 }, facts: { extendedConsumerRightApplied: true, orderWithinRefundWindow: true } }, flag: 'protected_consumer_14c1' },
    { name: '§14C1 distance voucher expired (>4m)', input: { productKind: 'voucher', purchaseChannel: 'distance', extendedConsumerRight: true, reason: 'gift_voucher', orderDate: '2026-07-01', requestedAt: at('2026-12-01') }, expected: { outcome: 'voucher_valid_no_refund', refundBlockers: ['order_older_than_4_months'] } },
    { name: '§14C1 does not extend in-person voucher', input: { productKind: 'voucher', purchaseChannel: 'in_person', extendedConsumerRight: true, reason: 'gift_voucher', orderDate: '2026-10-01', requestedAt: at('2026-11-15') }, expected: { outcome: 'voucher_valid_no_refund', refundBlockers: ['order_older_than_14_days'], facts: { extendedConsumerRightApplied: false } }, flag: 'in_person_purchase', absentFlag: 'protected_consumer_14c1' },
    { name: 'unredeemed voucher within 14d (4.2)', input: { productKind: 'voucher', reason: 'gift_voucher', orderDate: '2026-12-01', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'full_refund_possible', clauses: ['4.2', '4.10', '4.23'], amounts: { paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 } } },
    { name: 'unredeemed voucher without orderDate', input: { productKind: 'voucher', reason: 'gift_voucher', requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', clauses: ['4.2', '6.3'] }, flag: 'order_date_unknown', primaryFigure: null },
    { name: 'voucher_booking >=24h restores (4.4.2)', input: { productKind: 'voucher_booking', reason: 'change_of_plans', sessionDateTime: '2026-12-15T10:00', requestedAt: at('2026-12-10') }, expected: { outcome: 'voucher_booking_restore', clauses: ['4.4.2', '4.19', '4.12'], alsoPossible: ['reschedule_free'] } },
    { name: 'voucher_booking <24h no restore (4.4.4)', input: { productKind: 'voucher_booking', reason: 'change_of_plans', sessionDateTime: '2026-12-11T09:00', requestedAt: at('2026-12-10', '18:00') }, expected: { outcome: 'no_refund_window', clauses: ['4.4.4', '4.4.3', '4.16', '4.13'], alsoPossible: ['reschedule_fee'], amounts: { rescheduleFeeIls: 150 } } },
    { name: 'already canceled order (4.24)', input: { productKind: 'flight', reason: 'change_of_plans', paidIls: 0, alreadyCanceled: true, requestedAt: at('2026-12-10') }, expected: { outcome: 'already_refunded', clauses: ['4.24'], amounts: { estimatedNetRefundIls: 0, refundPercent: 0 } }, primaryFigure: '₪0' },
    { name: 'voucher_booking cash refund <=14d & >7d (4.4.1)', input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-12-06', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'full_refund_possible', clauses: ['4.4.1', '4.2', '4.10', '4.23', '4.4.2', '4.19', '4.12'], alsoPossible: ['voucher_booking_restore', 'reschedule_free'], amounts: { paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 } }, primaryFigure: '₪655.50' },
    { name: 'voucher_booking cash refund blank orderDate', input: { productKind: 'voucher_booking', reason: 'gift_voucher', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', coverage: 'partial', clauses: ['4.4.1', '4.2', '4.4.2', '4.19'], alsoPossible: ['voucher_booking_restore', 'reschedule_free'] }, flag: 'order_date_unknown', primaryFigure: null },
    { name: 'voucher_booking cash refund >14d restore', input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-11-10', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'voucher_booking_restore', clauses: ['4.4.1', '4.4.2', '4.19', '4.12'], refundBlockers: ['order_older_than_14_days'] }, primaryFigure: '₪0' },
    { name: 'voucher_booking cash refund <=7d restore', input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-12-09', sessionDateTime: '2026-12-15T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'voucher_booking_restore', clauses: ['4.4.1', '4.4.2', '4.19', '4.12'], refundBlockers: ['within_7_non_rest_days'] }, primaryFigure: '₪0' },
    { name: 'subscription consumer 5x60 2 used', input: { productKind: 'subscription', reason: 'subscription', paidIls: 2750, subscription: { audience: 'consumer', usedSessions: { 60: 2 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'subscription_prorata', clauses: ['7.3', '7.4', '7.5', '7.7'], amounts: { paidIls: 2750, subscription: { usedValueIls: 1380, refundIls: 1370 }, estimatedNetRefundIls: 1370 } }, primaryFigure: '₪1,370' },
    { name: 'subscription PRO 3x90 1 used (7.11)', input: { productKind: 'subscription', reason: 'subscription', paidIls: 2565, subscription: { audience: 'pro', usedSessions: { 90: 1 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'subscription_prorata', amounts: { paidIls: 2565, subscription: { usedValueIls: 1285, refundIls: 1280 }, estimatedNetRefundIls: 1280 } }, primaryFigure: '₪1,280' },
    { name: 'unused subscription <=14d fee (4.10)', input: { productKind: 'subscription', reason: 'subscription', orderDate: '2026-12-05', paidIls: 2750, subscription: { audience: 'consumer', usedSessions: { 60: 0 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'subscription_prorata', clauses: ['7.3', '7.4', '7.5', '7.7', '4.10', '4.23'], amounts: { paidIls: 2750, cancellationFeeIls: 100, estimatedNetRefundIls: 2650 } }, flag: 'subscription_check_used_sessions', primaryFigure: '₪2,650' },
    { name: 'in-person PRO uses 4.6 (14d)', input: { productKind: 'pro_flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-17T10:00', requestedAt: at('2026-12-06') }, expected: { outcome: 'reschedule_free', clauses: ['4.12', '4.6'], refundBlockers: ['within_14_non_rest_days'] }, flag: 'in_person_purchase' },
    { name: 'in-person voucher <=14d (4.6 & 4.19)', input: { productKind: 'voucher', purchaseChannel: 'in_person', reason: 'gift_voucher', orderDate: '2026-12-01', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'full_refund_possible', clauses: ['4.6', '4.19', '4.10', '4.23'], amounts: { estimatedNetRefundIls: 655.5 } }, primaryFigure: '₪655.50' },
    { name: 'force_majeure manual review (Ch. 20)', input: { productKind: 'flight', reason: 'force_majeure', orderDate: '2026-12-01', sessionDateTime: '2026-12-20T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', clauses: ['20.1', '20.2', '20.5', '20.7'], staff: { priority: 'high' } }, flag: 'force_majeure' },
    { name: 'free promotional coupon (4.18)', input: { productKind: 'flight', reason: 'change_of_plans', orderDate: '2026-12-05', sessionDateTime: '2026-12-24T10:00', paidIls: 0, requestedAt: at('2026-12-10') }, expected: { outcome: 'full_refund_possible', clauses: ['4.3', '4.10', '4.23', '4.12', '4.18'], amounts: { paidIls: 0, cancellationFeeIls: 0, estimatedNetRefundIls: 0 } }, primaryFigure: '₪0' },
    { name: 'partial prior refund (4.24)', input: { productKind: 'flight', reason: 'change_of_plans', orderDate: '2026-12-05', sessionDateTime: '2026-12-24T10:00', paidIls: 490, alreadyRefundedIls: 200, requestedAt: at('2026-12-10') }, expected: { outcome: 'full_refund_possible', clauses: ['4.3', '4.10', '4.23', '4.12', '4.24'], amounts: { paidIls: 490, alreadyRefundedIls: 200, cancellationFeeIls: 24.5, estimatedNetRefundIls: 465.5 } }, primaryFigure: '₪465.50' },
    { name: 'unused subscription >14d manual review', input: { productKind: 'subscription', reason: 'subscription', orderDate: '2026-10-26', paidIls: 2750, subscription: { audience: 'consumer', usedSessions: { 60: 0 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', clauses: ['7.2', '7.3', '7.4', '7.5', '7.7', '7.9'], refundBlockers: ['order_older_than_14_days'], amounts: { paidIls: 2750 } }, flag: 'subscription_check_used_sessions', primaryFigure: null },
    { name: 'unused subscription blank orderDate manual review', input: { productKind: 'subscription', reason: 'subscription', paidIls: 2750, subscription: { audience: 'consumer', usedSessions: { 60: 0 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', clauses: ['7.2', '7.3', '7.4', '7.5', '7.7'], amounts: { paidIls: 2750 } }, flag: 'order_date_unknown', primaryFigure: null },
  ])('evaluates $name', ({ input, expected, flag, absentFlag, primaryFigure }) => {
    const res = evaluateRefundEligibility(input);
    expect(res).toMatchObject(expected);
    if (flag) expect(res.staff.flags).toContain(flag);
    if (absentFlag) expect(res.staff.flags).not.toContain(absentFlag);
    if (primaryFigure !== undefined) expect(describeEvaluation(res, REFUND_COPY.en, 'en').amountSummary.primaryFigure).toBe(primaryFigure);
  });
});

describe('Wix order lookup adapter, SSR ReviewStep & 7-locale copy hygiene', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it('parses order numbers, enforces anti-enumeration & ZERO PII, and detects all product kinds + live/staging bookings & plans', async () => {
    expect(['#10042', ' 10042 ', 'SD-VOUCH-ABC', '12'].map(parseWixOrderNumber)).toEqual(['10042', '10042', null, null]);
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue(null);
    expect(await lookupWixOrderForRefund('#10042', '2026-12-01', 'buyer@example.com')).toEqual({ status: 'unavailable' });
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    expect(await lookupWixOrderForRefund('SD-VOUCH-XYZ', '2026-12-01', 'buyer@example.com')).toEqual({ status: 'not_found' });

    const { result: matched, fetchSpy } = await lookupWithOrder(
      { purchasedDate: '2026-11-30T22:30:00Z', buyerInfo: { email: 'secret@example.com', contactId: 'contact-secret' }, balanceSummary: { paid: { amount: '690.00' }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-pro-60'] }, bookingId: 'bkg-123' }] },
      { ref: '#10042', email: ' SECRET@example.com ', extendedBookings: [{ booking: { id: 'bkg-123', startDate: '2026-12-17T08:00:00Z' } }] }
    );
    expect(matched).toEqual({ status: 'matched', orderNumber: '10042', orderDate: '2026-12-01', paidIls: 690, alreadyRefundedIls: 0, alreadyCanceled: false, detectedProductKind: 'pro_flight', sessionDate: '2026-12-17', sessionTime: '10:00' });
    expect(JSON.stringify(matched)).not.toMatch(/secret@example\.com|contact-secret/);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Anti-enumeration (wrong date / email / unpaid) -> indistinguishable not_found; upstream throw -> unavailable
    expect((await lookupWithOrder({}, { date: '2026-12-02' })).result).toEqual({ status: 'not_found' });
    expect((await lookupWithOrder({}, { email: 'attacker@example.com' })).result).toEqual({ status: 'not_found' });
    expect((await lookupWithOrder({ number: '10055', paymentStatus: 'NOT_PAID', balanceSummary: { paid: { amount: '0' }, refunded: { amount: '0' } }, priceSummary: { total: { amount: '690' } } })).result).toEqual({ status: 'not_found' });
    expect((await lookupWithOrder({ number: '10105' }, { fetchError: new Error('Wix eCom 502') })).result).toEqual({ status: 'unavailable' });

    // Product detection matrix (gift card, gift cert UUID & name, subscription, Ground School, mixed cart, add-on skip + partial refund, live bookingId + PRO slot fallbacks, Staging PRO 3x90)
    const addonId = Object.values(WIX_ADDON_PRODUCT_IDS)[0]!;
    expect((await lookupWithOrder({ number: '10077', lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'] }, bookingId: 'bkg-expected' }] }, { extendedBookings: [{ booking: { id: 'bkg-other', startDate: '2026-12-17T08:00:00Z' } }] })).result).toMatchObject({ status: 'matched', sessionDate: null, sessionTime: null });
    expect((await lookupWithOrder({ number: '10099', status: 'CANCELED', paymentStatus: 'FULLY_REFUNDED', purchasedDate: undefined, createdDate: '2026-12-01T12:00:00Z', balanceSummary: { paid: { amount: '500' }, refunded: { amount: '500' } }, lineItems: [{ catalogReference: { appId: WIX_GIFT_CARDS_APP_ID, catalogItemId: WIX_GIFT_CARD_PRODUCT_ID } }] })).result).toEqual({ status: 'matched', orderNumber: '10099', orderDate: '2026-12-01', paidIls: 0, alreadyRefundedIls: 500, alreadyCanceled: true, detectedProductKind: 'voucher', sessionDate: null, sessionTime: null });
    expect((await lookupWithOrder({ number: '10100', balanceSummary: { paid: { amount: '1200' }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-grand-120'] } }] })).result).toMatchObject({ status: 'matched', paidIls: 1200, detectedProductKind: 'voucher' });
    expect((await lookupWithOrder({ number: '10108', balanceSummary: { paid: { amount: '850' }, refunded: { amount: '0' } }, lineItems: [{ productName: { original: 'SimDream Flight Gift Certificate (90m)' } }] })).result).toMatchObject({ status: 'matched', paidIls: 850, detectedProductKind: 'voucher' });
    expect((await lookupWithOrder({ number: '10101', balanceSummary: undefined, priceSummary: { total: { amount: 2565 } }, lineItems: [{ subscriptionInfo: { cycle: '12m' } }] })).result).toMatchObject({ status: 'matched', paidIls: 2565, detectedProductKind: 'subscription' });
    expect((await lookupWithOrder({ number: '10102', balanceSummary: { paid: { amount: '5400' }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: wixGroundSchoolProductId() } }] })).result).toMatchObject({ status: 'matched', paidIls: 5400, detectedProductKind: 'pro_flight' });

    const inlineRes = await lookupWithOrder({ number: '10103', paymentStatus: 'PARTIALLY_REFUNDED', balanceSummary: { paid: { amount: '690' }, refunded: { amount: '200' } }, lineItems: [{ catalogReference: { catalogItemId: addonId } }, { catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'], options: { slot: { startDate: '2026-12-20T12:30:00Z' } } } }] });
    expect(inlineRes.result).toEqual({ status: 'matched', orderNumber: '10103', orderDate: '2026-12-01', paidIls: 490, alreadyRefundedIls: 200, alreadyCanceled: false, detectedProductKind: 'flight', sessionDate: '2026-12-20', sessionTime: '14:30' });
    expect(inlineRes.bookingsSpy).not.toHaveBeenCalled();

    expect((await lookupWithOrder({ number: '10104', status: 'CANCELLED', lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'] } }, { catalogReference: { appId: WIX_GIFT_CARDS_APP_ID, catalogItemId: WIX_GIFT_CARD_PRODUCT_ID } }] })).result).toMatchObject({ status: 'matched', alreadyCanceled: true, detectedProductKind: null });
    expect((await lookupWithOrder({ number: '10106', lineItems: [{ catalogReference: { catalogItemId: 'opaque-item-id', options: { slot: { startDate: 'not-a-date' }, bookingId: 'bkg-fallback-1' } } }] }, { extendedBookings: [{ booking: { id: 'bkg-fallback-1', bookedEntity: { slot: { serviceId: WIX_SERVICE_IDS['pkg-captain-60'] } } } }] })).result).toMatchObject({ status: 'matched', detectedProductKind: 'flight', sessionDate: null, sessionTime: null });
    expect((await lookupWithOrder({ number: '10107', lineItems: [{ catalogReference: { options: { serviceId: WIX_SERVICE_IDS['pkg-pro-60'], bookingId: 'bkg-err-1' } } }] }, { bookingsError: new Error('Bookings Reader 503') })).result).toMatchObject({ status: 'matched', detectedProductKind: 'pro_flight', sessionDate: null, sessionTime: null });

    const live = await lookupWithOrder({ number: '12654', lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bkg-real-1', options: {} } }] }, { ref: '#12654', extendedBookings: [{ booking: { id: 'bkg-real-1', startDate: '2026-12-20T08:30:00Z', bookedEntity: { slot: { serviceId: WIX_SERVICE_IDS['pkg-captain-60'] } } } }] });
    expect(live.bookingsSpy).toHaveBeenCalledWith({ 'booking.id': { $eq: 'bkg-real-1' } }, 5, 1, { allowTruncated: true });
    expect(live.result).toEqual({ status: 'matched', orderNumber: '12654', orderDate: '2026-12-01', paidIls: 690, alreadyRefundedIls: 0, alreadyCanceled: false, detectedProductKind: 'flight', sessionDate: '2026-12-20', sessionTime: '10:30' });
    expect((await lookupWithOrder({ number: '12655', lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bkg-real-2', options: {} } }] }, { extendedBookings: [{ booking: { id: 'bkg-wrong-id', startDate: '2026-12-20T08:30:00Z', bookedEntity: { slot: { serviceId: WIX_SERVICE_IDS['pkg-pro-60'] } } } }] })).result).toMatchObject({ status: 'matched', detectedProductKind: null, sessionDate: null, sessionTime: null });

    vi.stubEnv('WIX_PLAN_ID_PRO_3X90', '');
    vi.stubEnv('NEXT_PUBLIC_WIX_PLAN_ID_PRO_3X90', '');
    expect((await lookupWithOrder({ number: '12700', balanceSummary: { paid: { amount: '2565' }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: 'ab72ed1e-afee-4c33-982a-e0a09aa9c98a' } }] })).result).toEqual({ status: 'matched', orderNumber: '12700', orderDate: '2026-12-01', paidIls: 2565, alreadyRefundedIls: 0, alreadyCanceled: false, detectedProductKind: 'subscription', detectedSubscriptionAudience: 'pro', detectedSubscriptionMinutes: 90, sessionDate: null, sessionTime: null });

    const inlinePro = await lookupWithOrder({ number: '12701', balanceSummary: { paid: { amount: '950' }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bkg-pro-slot-1', options: { slot: { startDate: '2026-12-20T08:30:00Z', serviceId: WIX_SERVICE_IDS['pkg-pro-60'] } } } }] });
    expect(inlinePro.result).toMatchObject({ status: 'matched', detectedProductKind: 'pro_flight', sessionDate: '2026-12-20', sessionTime: '10:30' });
    expect(inlinePro.bookingsSpy).not.toHaveBeenCalled();

    const fallbackPro = await lookupWithOrder({ number: '12702', balanceSummary: { paid: { amount: '950' }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bkg-pro-slot-2', options: { slot: { startDate: '2026-12-21T10:00:00Z' } } } }] }, { extendedBookings: [{ booking: { id: 'bkg-pro-slot-2', startDate: '2026-12-21T10:00:00Z', bookedEntity: { slot: { serviceId: WIX_SERVICE_IDS['pkg-pro-90'] } } } }] });
    expect(fallbackPro.result).toMatchObject({ status: 'matched', detectedProductKind: 'pro_flight', sessionDate: '2026-12-21', sessionTime: '12:00' });
    expect(fallbackPro.bookingsSpy).toHaveBeenCalledTimes(1);

    expect((await lookupWithOrder({ number: '12703', lineItems: [{ catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bkg-pro-slot-3', options: { slot: { startDate: '2026-12-22T09:00:00Z' } } } }] }, { bookingsError: new Error('Bookings Reader 503') })).result).toMatchObject({ status: 'matched', detectedProductKind: null, sessionDate: '2026-12-22', sessionTime: '11:00' });
  });

  it('renders ReviewStep & SubscriptionUsageFields with sessionUnknown & RTL <bdi>, and keeps 7-locale copy pure', () => {
    const formStub = {
      values: { ...EMPTY_VALUES, productKind: 'subscription' as const, orderReference: '#12700', name: 'Dana Levi', email: 'dana@example.com', phone: '+972-50-123-4567', subscriptionAudience: 'pro' as const, subscriptionMinutes: 90 as const, subscriptionUsedSessions: '', reason: 'subscription' as const },
      setField: vi.fn(), errors: {}, lookupState: { status: 'idle' as const }, evaluation: null,
    } as unknown as RefundForm;
    const reviewHe = renderToStaticMarkup(React.createElement(ReviewStep, { form: formStub, copy: REFUND_COPY.he, language: 'he', idBase: 'rev' }));
    expect(reviewHe).toContain(REFUND_COPY.he.review.summary.sessionUnknown);
    expect(reviewHe).not.toMatch(/90m|· 0/);
    expect(reviewHe).toContain('<bdi dir="ltr">90</bdi>');
    expect(reviewHe).toContain('<bdi dir="ltr">₪1,285</bdi>');
    const fieldsHe = renderToStaticMarkup(React.createElement(SubscriptionUsageFields, { form: formStub, copy: REFUND_COPY.he, idBase: 'sub' }));
    expect(fieldsHe).not.toContain('90m');
    expect(fieldsHe).toContain('<bdi dir="ltr">90</bdi>');
    expect(fieldsHe).toContain('<bdi dir="ltr">₪1,285</bdi>');

    const PLACEHOLDER = /\{[\w.]+\}/g;
    const heMap = new Map(stringLeaves(REFUND_COPY.he));
    const heKeys = [...heMap.keys()].sort();
    for (const lang of CODES) {
      const current = stringLeaves(REFUND_COPY[lang]);
      expect(current.map(([k]) => k).sort()).toEqual(heKeys);
      for (const [key, text] of current) {
        expect(text.trim(), `${lang}.${key}`).not.toBe('');
        expect(WIX_WORD.test(text), `${lang}.${key}`).toBe(false);
        expect(EASTERN_DIGITS.test(text), `${lang}.${key}`).toBe(false);
        expect(text.includes('\u00AD'), `${lang}.${key}`).toBe(false);
        if (lang !== 'he') expect(HEBREW.test(text), `${lang}.${key}`).toBe(false);
        if (lang !== 'ar') expect(ARABIC.test(text), `${lang}.${key}`).toBe(false);
        if (lang === 'he') expect([...text.matchAll(UNHYPHENATED_HE_PREFIX)].map((m) => m[0]), `he.${key}`).toEqual([]);
        expect((text.match(PLACEHOLDER) ?? []).sort(), `${lang}.${key}`).toEqual((heMap.get(key)?.match(PLACEHOLDER) ?? []).sort());
      }
    }
  });
});
