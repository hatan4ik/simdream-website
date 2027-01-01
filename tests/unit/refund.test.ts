import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { ReviewStep } from '@/components/refund/ReviewStep';
import { SubscriptionUsageFields } from '@/components/refund/SubscriptionUsageFields';
import { EMPTY_VALUES } from '@/components/refund/refund-form-types';
import type { RefundForm } from '@/components/refund/use-refund-form';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS } from '@/lib/legal/policy-constants';
import { buildStatutoryDisclosureEmailBlock } from '@/lib/legal/statutory-disclosure-email';
import { REFUND_COPY } from '@/lib/refund/copy';
import { evaluateRefundEligibility } from '@/lib/refund/eligibility';
import { addMonthsToYmd, isIsraelNonRestDay, isIsraelStatutoryHoliday, subtractIsraelNonRestDays } from '@/lib/refund/israel-non-rest-days';
import { computeCancellationFee, computeSubscriptionRefund, REFUND_POLICY, type RefundEligibilityInput } from '@/lib/refund/policy';
import { describeEvaluation, formatInstantInIsrael, formatSessionDate } from '@/lib/refund/presenter';
import { formatIls } from '@/lib/utils';
import { RefundInProgressError, resetRefundRequestsForTests, submitRefundRequest, type StoredRefundRequest } from '@/lib/refund/service';
import { customerReceiptHtml, customerReceiptSubject, staffNoticeHtml } from '@/lib/refund/staff-notice';
import {
  checkEmail, checkName, checkOrderDate, checkOrderReference, checkPaidIls, checkPhone,
  checkSessionDate, checkSessionTime, checkUsedSessionsCount, hasSessionFields,
  parsePaidIls, parseUsedSessionsCount, reasonFitsProduct, REFUND_FIELD_LIMITS,
} from '@/lib/refund/validation';
import * as wixOrderLookup from '@/lib/refund/wix-order-lookup';
import { calendarDaysBetween, israelLocalToInstant, israelTimeOf, israelToday as israelDateOf, weekdayOf } from '@/lib/scheduler/israel-clock';
import * as rateLimit from '@/lib/security/rate-limit';
import { scopeRule, throttleRequest } from '@/lib/security/throttle';
import * as sendgridTransport from '@/lib/sendgrid-transport';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';
import { PUBLIC_SITE_ROUTES } from '@/lib/seo/site-routes';
import { addDaysToYmd as shiftCalendarDate, isCalendarDate } from '@/lib/utils';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import {
  isWixGroundSchoolProductId, WIX_ADDON_PRODUCT_IDS, WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARDS_APP_ID, WIX_GIFT_CERTIFICATE_PRODUCT_IDS, WIX_SERVICE_IDS, wixGroundSchoolProductId,
} from '@/lib/wix/catalog';
import * as managedAppAuth from '@/lib/wix/managed-app-auth';
import {
  ALL_LANGUAGES, EASTERN_ARABIC_DIGITS_RE,
  findCopyHygieneViolations, stringLeaves,
} from './_support/i18n-helpers';
import { atIsrael as at, lookupWithOrder, makeRefundSubmission as makeSubmission, MANAGED_WIX_TEST_CREDS, matchedWixOrder } from './_support/refund-fixtures';
import { REPO_ROOT, sourceFiles } from './_support/source';

const flight = (overrides: Partial<RefundEligibilityInput> & Pick<RefundEligibilityInput, 'requestedAt'>) =>
  evaluateRefundEligibility({ productKind: 'flight', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-17T10:00', ...overrides });

describe('flight sessions: timing rules, cutoffs, presenter & invariants', () => {
  it('evaluates statutory cancellation, 14-day limit, 24h/DST lines, 7-day leisure & 2-day PRO cutoffs', () => {
    const res = flight({ requestedAt: at('2026-12-07'), paidIls: 690 });
    expect(res).toMatchObject({
      outcome: 'full_refund_possible', alsoPossible: ['reschedule_free'], clauses: ['4.3', '4.10', '4.23', '4.12'],
      amounts: { cancellationFeePercent: 5, cancellationFeeCapIls: 100, paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 },
      coverage: 'explicit', needsStaffConfirmation: true,
      facts: { daysSinceOrder: 6, orderWithinRefundWindow: true, meetsBusinessDayNotice: true, freeRescheduleUntil: '2026-12-16T08:00:00.000Z' },
    });
    expect(res.amounts.refundPercent).toBeUndefined();

    for (const [requestedDate, days, within] of [['2026-12-14', 13, true], ['2026-12-15', 14, true], ['2026-12-16', 15, false]] as const) {
      const r = flight({ requestedAt: at(requestedDate), sessionDateTime: '2026-12-31T10:00' });
      expect(r.facts).toMatchObject({ daysSinceOrder: days, orderWithinRefundWindow: within });
      expect(r.outcome).toBe(within ? 'full_refund_possible' : 'reschedule_free');
      expect(r.refundBlockers).toEqual(within ? [] : ['order_older_than_14_days']);
    }
    expect(flight({ requestedAt: at('2026-12-15'), orderDate: '2026-11-30T22:30:00Z', sessionDateTime: '2026-12-31T10:00' }).facts.daysSinceOrder).toBe(14);
    expect(flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-31T10:00' }).facts.fullRefundDeadline).toBe('2026-12-15');

    for (const [orderDate, sessionDateTime, requestedAt, expectedHours, outcome, clause] of [
      ['2026-12-08', '2026-12-09T10:00', at('2026-12-08'), 24, 'reschedule_free', '4.12'],
      ['2026-12-08', '2026-12-09T10:00', at('2026-12-08', '10:01'), null, 'reschedule_fee', '4.13'],
      ['2026-10-20', '2026-10-25T12:00', new Date('2026-10-24T12:00:00+03:00'), 25, 'reschedule_free', '4.12'],
      ['2026-10-20', '2026-10-25T12:00', new Date('2026-10-24T13:30:00+03:00'), 23.5, 'reschedule_fee', '4.13'],
      ['2026-03-20', '2026-03-27T12:00', new Date('2026-03-26T12:00:00+02:00'), 23, 'reschedule_fee', '4.13'],
    ] as const) {
      const r = flight({ orderDate, sessionDateTime, requestedAt });
      expect(r.outcome).toBe(outcome);
      expect(r.clauses[0]).toBe(clause);
      if (expectedHours !== null) expect(r.facts.hoursUntilSession).toBe(expectedHours);
      if (outcome === 'reschedule_fee') expect(r).toMatchObject({ amounts: { rescheduleFeeIls: 150 }, refundBlockers: ['within_7_non_rest_days'], facts: { freeRescheduleUntil: null } });
    }

    for (const [sessionDateTime, inTime, tooLate, deadline] of [
      ['2026-12-13T10:00', at('2026-12-03', '23:30'), at('2026-12-04', '09:00'), '2026-12-03'],
      ['2026-12-14T10:00', at('2026-12-05'), at('2026-12-06'), '2026-12-05'],
      ['2026-12-17T10:00', at('2026-12-08', '23:00'), at('2026-12-09', '09:00'), '2026-12-08'],
      ['2026-12-15T10:00', at('2026-12-06'), at('2026-12-07'), '2026-12-06'],
    ] as const) {
      expect(flight({ sessionDateTime, requestedAt: inTime })).toMatchObject({ outcome: 'full_refund_possible', clauses: ['4.3', '4.10', '4.23', '4.12'], facts: { fullRefundDeadline: deadline } });
      expect(flight({ sessionDateTime, requestedAt: tooLate })).toMatchObject({ outcome: 'reschedule_free', clauses: ['4.12', '4.3'], refundBlockers: ['within_7_non_rest_days'] });
    }

    for (const [sessionDateTime, inTime, tooLate, deadline] of [
      ['2026-12-17T10:00', at('2026-12-15', '18:00'), at('2026-12-16', '09:00'), '2026-12-15'],
      ['2026-12-14T10:00', at('2026-12-11', '12:00'), at('2026-12-12', '09:00'), '2026-12-11'],
      ['2026-12-13T10:00', at('2026-12-10', '20:00'), at('2026-12-11', '09:00'), '2026-12-10'],
    ] as const) {
      expect(flight({ productKind: 'pro_flight', orderDate: '2026-12-05', sessionDateTime, requestedAt: inTime })).toMatchObject({ outcome: 'full_refund_possible', clauses: ['4.5', '4.10', '4.23', '4.12'], amounts: { cancellationFeePercent: 5, cancellationFeeCapIls: 100 }, facts: { fullRefundDeadline: deadline } });
      expect(flight({ productKind: 'pro_flight', orderDate: '2026-12-05', sessionDateTime, requestedAt: tooLate })).toMatchObject({ outcome: 'reschedule_free', clauses: ['4.12', '4.5'], refundBlockers: ['less_than_2_business_days'] });
    }
  });

  it('presents Clause 4.10 fee wording across all 7 locales with zero unreplaced tokens or stale clauses', () => {
    const eligible = flight({ requestedAt: at('2026-12-07') });
    const blocked = flight({ requestedAt: at('2026-12-09') });
    const scenarios = [
      eligible, blocked,
      flight({ requestedAt: at('2026-12-16'), sessionDateTime: '2026-12-31T10:00' }),
      flight({ orderDate: '2026-12-08', sessionDateTime: '2026-12-09T10:00', requestedAt: at('2026-12-08', '10:01') }),
      flight({ requestedAt: at('2026-12-09', '08:00'), sessionDateTime: '2026-12-09T18:00' }),
      flight({ requestedAt: at('2026-12-07'), reason: 'centre_fault', sessionDateTime: '2026-12-09T18:00' }),
      evaluateRefundEligibility({ productKind: 'subscription', reason: 'subscription', requestedAt: at('2026-12-07') }),
      evaluateRefundEligibility({ productKind: 'voucher', reason: 'gift_voucher', orderDate: '2026-12-01', requestedAt: at('2026-12-20') }),
      flight({ requestedAt: at('2026-12-07'), reason: 'duplicate_payment' }),
      flight({ requestedAt: at('2026-12-07'), sessionDateTime: undefined }),
      flight({ requestedAt: at('2026-12-12'), sessionDateTime: '2026-12-09T18:00', reason: 'other' }),
    ];
    for (const language of ALL_LANGUAGES) {
      const copy = REFUND_COPY[language];
      const formatted = `${formatSessionDate(language, '2026-12-17')} ${formatInstantInIsrael(language, '2026-12-16T08:00:00.000Z')}`;
      expect(formatted).toContain('2026');
      expect(formatted).toContain('10:00');
      expect(EASTERN_ARABIC_DIGITS_RE.test(formatted), language).toBe(false);

      const deadlineLine = describeEvaluation(eligible, copy, language).details.at(-1) ?? '';
      expect(deadlineLine, language).toMatch(/5\s*%/);
      expect(deadlineLine, language).toContain('100');
      expect(deadlineLine, language).not.toMatch(/full refund|החזר מלא|полного возврата|remboursement intégral|الاسترداد الكامل|reembolso total|volle Erstattung/i);
      const blockedView = describeEvaluation(blocked, copy, language);
      expect(blockedView.blockers).toHaveLength(1);
      if (language === 'en') expect(blockedView.blockers[0]).toContain('7 or fewer');

      for (const evaluation of scenarios) {
        const v = describeEvaluation(evaluation, copy, language);
        const text = [v.headline, v.body, ...v.blockers, ...v.details, v.clauses ?? '', v.nudge?.title ?? '', v.nudge?.body ?? ''].join(' ');
        expect(text.trim(), `${language}:${evaluation.outcome}`).not.toBe('');
        expect(text, `${language}:${evaluation.outcome}`).not.toMatch(/\{[a-zA-Z0-9_]+\}|\b(?:4\.6|6\.4|7\.8|14\.2)\b/);
        expect(EASTERN_ARABIC_DIGITS_RE.test(text), `${language}:${evaluation.outcome}`).toBe(false);
      }
    }
  });

  it('handles session-day/no-show/missing dates/other products/staff priority and satisfies 400-run property invariants', () => {
    expect(flight({ requestedAt: at('2026-12-09', '08:00'), sessionDateTime: '2026-12-09T18:00' })).toMatchObject({ outcome: 'no_refund_window', clauses: ['4.16', '4.7', '4.8', '4.13'], alsoPossible: ['reschedule_fee'], amounts: { rescheduleFeeIls: 150 }, facts: { sessionIsToday: true } });
    const noShow = flight({ requestedAt: at('2026-12-09', '19:00'), sessionDateTime: '2026-12-09T18:00' });
    expect(noShow).toMatchObject({ outcome: 'no_refund_window', alsoPossible: [] });
    expect(noShow.staff.flags).toContain('session_passed');
    expect(flight({ requestedAt: at('2026-12-09', '18:00'), sessionDateTime: '2026-12-09T18:00' })).toMatchObject({ outcome: 'no_refund_window', facts: { sessionStarted: true } });
    expect(flight({ requestedAt: at('2026-12-12'), sessionDateTime: '2026-12-09T18:00', reason: 'other' })).toMatchObject({ outcome: 'manual_review', clauses: ['4.16', '4.7', '4.8'], coverage: 'partial' });

    const bare = flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-17' });
    expect(bare.facts).toMatchObject({ sessionDate: '2026-12-17', sessionTime: '10:00', sessionTimeAssumed: true });
    expect(bare.staff.flags).toContain('session_time_assumed');
    const fromOffset = flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-17T08:00:00.000Z' });
    expect(fromOffset.facts).toMatchObject({ sessionDate: '2026-12-17', sessionTime: '10:00', sessionTimeAssumed: false });
    expect(flight({ requestedAt: at('2026-12-07'), sessionDateTime: new Date('2026-12-17T08:00:00Z') }).facts.sessionInstant).toBe(fromOffset.facts.sessionInstant);
    expect(flight({ requestedAt: at('2026-12-07'), orderDate: null })).toMatchObject({ outcome: 'full_refund_possible', facts: { orderWithinRefundWindow: null } });
    for (const s of [undefined, null, '', 'tomorrow', '2026-02-30']) expect(flight({ requestedAt: at('2026-12-07'), sessionDateTime: s })).toMatchObject({ outcome: 'manual_review' });
    expect(flight({ requestedAt: at('2026-12-07'), reason: 'illness' }).staff.flags).toContain('illness');

    for (const requestedAt of [at('2026-12-07'), at('2026-12-09', '19:00')]) expect(flight({ requestedAt, reason: 'centre_fault', sessionDateTime: '2026-12-09T18:00' })).toMatchObject({ outcome: 'centre_fault_review', clauses: ['4.11', '13.4'], amounts: { refundPercent: 100 } });
    expect(evaluateRefundEligibility({ productKind: 'subscription', reason: 'subscription', orderDate: '2026-12-01', requestedAt: at('2026-12-07'), subscription: { paidIls: 4_000, usedSessions: { 60: 1, 90: 1 } } })).toMatchObject({ outcome: 'subscription_prorata', clauses: ['7.3', '7.4', '7.5', '7.7', '4.10', '4.23'], amounts: { subscription: { usedValueIls: 1_580, refundIls: 2_420 }, cancellationFeeIls: 100, estimatedNetRefundIls: 2_320 } });
    expect(evaluateRefundEligibility({ productKind: 'subscription', reason: 'subscription', requestedAt: at('2026-12-07') })).toMatchObject({ outcome: 'subscription_prorata', amounts: {} });
    expect(evaluateRefundEligibility({ productKind: 'voucher', reason: 'gift_voucher', orderDate: '2026-12-01', requestedAt: at('2026-12-20') })).toMatchObject({ outcome: 'voucher_valid_no_refund', clauses: ['4.2', '6.3', '6.7'], refundBlockers: ['order_older_than_14_days'] });
    for (const [vbInput, expectedOutcome] of [
      [{ productKind: 'voucher_booking' as const, reason: 'gift_voucher' as const, orderDate: '2026-12-01', sessionDateTime: '2026-12-05T10:00', requestedAt: at('2026-12-05', '11:00') }, 'no_refund_window'],
      [{ productKind: 'voucher_booking' as const, reason: 'gift_voucher' as const, orderDate: '2026-12-01', sessionDateTime: '2026-12-05T18:00', requestedAt: at('2026-12-05', '09:00') }, 'no_refund_window'],
      [{ productKind: 'voucher_booking' as const, reason: 'gift_voucher' as const, orderDate: '2026-11-01', sessionDateTime: '2026-12-06T10:00', requestedAt: at('2026-12-05', '18:00') }, 'no_refund_window'],
      [{ productKind: 'voucher_booking' as const, reason: 'change_of_plans' as const, orderDate: '2026-12-01', sessionDateTime: undefined, requestedAt: at('2026-12-05') }, 'voucher_booking_restore'],
      [{ productKind: 'voucher_booking' as const, reason: 'other' as const, orderDate: '2026-12-01', sessionDateTime: '2026-12-05T10:00', requestedAt: at('2026-12-05', '12:00') }, 'manual_review'],
      [{ productKind: 'voucher_booking' as const, reason: 'change_of_plans' as const, orderDate: '2026-12-01', sessionDateTime: '2026-12-05T10:00', requestedAt: at('2026-12-05', '12:00') }, 'no_refund_window'],
    ] as const) {
      expect(evaluateRefundEligibility(vbInput).outcome).toBe(expectedOutcome);
    }
    expect(flight({ requestedAt: at('2026-12-07'), reason: 'duplicate_payment' })).toMatchObject({ outcome: 'manual_review', clauses: ['4.24', '17.5'], staff: { priority: 'high' } });

    for (const [input, priority, flag] of [
      [{ requestedAt: at('2026-12-08', '09:00'), sessionDateTime: '2026-12-09T18:00' }, 'urgent', 'session_within_48h'],
      [{ requestedAt: at('2026-12-07') }, 'normal', undefined],
      [{ requestedAt: at('2026-12-10'), sessionDateTime: '2026-12-09T18:00' }, 'low', undefined],
      [{ requestedAt: at('2026-12-07'), reason: 'centre_fault' as const }, 'high', undefined],
      [{ requestedAt: at('2026-12-10'), sessionDateTime: '2026-12-09T18:00', reason: 'centre_fault' as const }, 'high', undefined],
      [{ requestedAt: at('2026-12-09', '08:00'), sessionDateTime: '2026-12-09T18:00', reason: 'centre_fault' as const }, 'urgent', undefined],
    ] as const) {
      const r = flight(input);
      expect(r.staff.priority).toBe(priority);
      if (flag) expect(r.staff.flags).toContain(flag);
    }

    expect(() => flight({ requestedAt: new Date('nope') })).toThrow(RangeError);
    expect(flight({ requestedAt: at('2026-12-07') })).toEqual(flight({ requestedAt: at('2026-12-07') }));
    const minutes = fc.integer({ min: 0, max: 60 * 24 * 40 });
    const base = Date.parse('2026-12-01T00:00:00+02:00');
    fc.assert(
      fc.property(minutes, minutes, (reqMin, sesMin) => {
        const r = evaluateRefundEligibility({ productKind: 'flight', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: new Date(base + sesMin * 60_000), requestedAt: new Date(base + reqMin * 60_000) });
        expect(r.needsStaffConfirmation).toBe(true);
        if (r.outcome === 'full_refund_possible') {
          expect(r.facts.hoursUntilSession as number).toBeGreaterThanOrEqual(24);
          expect(r.facts.sessionIsToday || r.facts.sessionStarted).toBe(false);
          expect(r.facts.daysSinceOrder as number).toBeLessThanOrEqual(14);
        }
        const h = r.facts.hoursUntilSession;
        if (h !== null && h > 0 && h < 24) expect(['reschedule_fee', 'no_refund_window']).toContain(r.outcome);
        if (h !== null && h >= 24 && r.outcome === 'reschedule_fee') throw new Error('>= 24h must never cost fee');
      }),
      { numRuns: 400 }
    );
  });
});

describe('refund service, concurrency, rate-limit ceilings & authoritative Wix order override', () => {
  beforeEach(resetRefundRequestsForTests);
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it('guards concurrent retries (409/RefundInProgressError), enforces lookup/limiter ceilings, and isolates receipts', async () => {
    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(true);
    let releaseStaffMail!: (ok: boolean) => void;
    let staffEntered!: () => void;
    const staffStarted = new Promise<void>((r) => { staffEntered = r; });
    const staffSpy = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockImplementation(
      () => new Promise<void>((resolve, reject) => { releaseStaffMail = (ok) => (ok ? resolve() : reject(new Error('send failed'))); staffEntered(); })
    );

    const submission = makeSubmission();
    const now = new Date();
    const first = submitRefundRequest(submission, now);
    await staffStarted;
    await expect(submitRefundRequest(submission, new Date(now.getTime() + 1_000))).rejects.toBeInstanceOf(RefundInProgressError);

    rateLimit.resetInMemoryRateLimitsForTests();
    const { POST } = await import('@/app/api/refund-requests/route');
    const conflict = await POST(new Request('https://simdream.co.il/api/refund-requests', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il', 'x-forwarded-for': '203.0.113.44' }, body: JSON.stringify(submission) }));
    expect(conflict.status).toBe(409);
    expect([conflict.headers.get('cache-control'), conflict.headers.get('retry-after')]).toEqual(['private, no-store', '5']);

    releaseStaffMail(false);
    await expect(first).rejects.toThrow('Email delivery is unavailable');
    staffSpy.mockResolvedValueOnce(undefined);
    const r1 = await submitRefundRequest(submission, new Date(now.getTime() + 5_000));
    expect(r1).toMatchObject({ duplicate: false, acknowledged: false });
    expect(await submitRefundRequest(submission, new Date(now.getTime() + 6_000))).toMatchObject({ reference: r1.reference, duplicate: true, acknowledged: false });

    const retrySub = makeSubmission({ clientRequestId: '22222222-2222-4222-8222-222222222222' });
    staffSpy.mockRejectedValueOnce(new Error('transient smtp')).mockResolvedValueOnce(undefined);
    await expect(submitRefundRequest(retrySub, new Date('2026-12-03T10:05:00Z'))).rejects.toThrow('Email delivery is unavailable');
    expect(await submitRefundRequest(retrySub, new Date('2026-12-03T10:05:05Z'))).toMatchObject({ duplicate: false, acknowledged: false });

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(rateLimit, 'consumeRateLimit').mockRejectedValueOnce(new Error('limiter down'));
    const res503 = await throttleRequest(new Request('https://simdream.co.il/api/refund-requests', { headers: { 'x-forwarded-for': '203.0.113.77' } }), 'refund-submit-ip', { tooManyMessage: 'Too many', unavailableMessage: 'Unavailable', errorLogLabel: 'Refund rl failed.', sequential: true });
    expect(res503?.status).toBe(503);
    expect(errorSpy).toHaveBeenCalledWith('Refund rl failed.');

    rateLimit.resetInMemoryRateLimitsForTests();
    for (let i = 0; i < 20; i++) expect(await throttleRequest(new Request('https://simdream.co.il/api/refund-requests/lookup', { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.88' } }), 'refund-lookup-ip', { extraRules: [scopeRule('refund-lookup-order', `100${i}`)], sequential: true })).toBeNull();
    expect((await throttleRequest(new Request('https://simdream.co.il/api/refund-requests/lookup', { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.88' } }), 'refund-lookup-ip', { extraRules: [scopeRule('refund-lookup-order', '99999')], sequential: true }))?.status).toBe(429);
    // Shared unknown-client bucket stays resilient up to 100/hr before throttling at 101
    for (let i = 0; i < 100; i++) expect(await throttleRequest(new Request('https://simdream.co.il/api/refund-requests/lookup', { method: 'POST' }), 'refund-lookup-ip', { extraRules: [scopeRule('refund-lookup-order', `200${i}`)], sequential: true })).toBeNull();
    expect((await throttleRequest(new Request('https://simdream.co.il/api/refund-requests/lookup', { method: 'POST' }), 'refund-lookup-ip', { extraRules: [scopeRule('refund-lookup-order', '88888')], sequential: true }))?.status).toBe(429);

    staffSpy.mockClear();
    staffSpy.mockResolvedValue(undefined);
    const base = makeSubmission({ clientRequestId: '33333333-3333-4333-8333-333333333333' });
    const [a, b, c] = await Promise.all([submitRefundRequest(base, new Date('2026-12-03T10:00:00Z')), submitRefundRequest({ ...base, email: 'other@example.com' }, new Date('2026-12-03T10:00:05Z')), submitRefundRequest({ ...base, orderReference: 'SD-737-ORDER999' }, new Date('2026-12-03T10:00:10Z'))]);
    expect([a.duplicate, b.duplicate, c.duplicate]).toEqual([false, false, false]);
    expect(new Set([a.reference, b.reference, c.reference]).size).toBe(3);
  });

  it('overwrites client fields from verified Wix order, enforces productKind/subscription/voucher_booking/§14C1, and blocks concurrent submits during in-flight lookup', async () => {
    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(true);
    const staffSpy = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockResolvedValue(undefined);
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    const lookupSpy = vi.spyOn(wixOrderLookup, 'lookupWixOrderForRefund')
      .mockResolvedValueOnce(matchedWixOrder({ orderNumber: '10042', sessionDate: '2026-12-05' }))
      .mockRejectedValueOnce(new Error('Wix upstream timeout'))
      .mockResolvedValueOnce(matchedWixOrder({ orderNumber: '10044', paidIls: 390, alreadyRefundedIls: 300, sessionDate: '2026-12-20' }))
      .mockResolvedValueOnce(matchedWixOrder({ orderNumber: '10080' }))
      .mockResolvedValueOnce(matchedWixOrder({ orderNumber: '10081', paidIls: 4165, detectedProductKind: 'subscription', detectedSubscriptionAudience: 'pro', detectedSubscriptionMinutes: 60, sessionDate: null, sessionTime: null }))
      .mockResolvedValueOnce(matchedWixOrder({ orderNumber: '10082' }))
      .mockResolvedValueOnce(matchedWixOrder({ orderNumber: '10083', detectedProductKind: 'voucher', sessionDate: null, sessionTime: null }));
    const staffCalls = () => staffSpy.mock.calls.filter(([m]) => m.to === 'desk@simdream.co.il');
    const htmlAt = (idx: number) => String(staffCalls()[idx]?.[0]?.html ?? '');

    const rVerified = await submitRefundRequest(makeSubmission({ clientRequestId: '44444444-4444-4444-8444-444444444444', orderReference: '#10042', orderDate: '2026-12-01', paidIls: 9_999, sessionDate: '2026-12-30', sessionTime: '18:00' }), at('2026-12-03', '10:00'));
    expect(lookupSpy).toHaveBeenCalledWith('#10042', '2026-12-01', 'aviad@example.com');
    expect(rVerified.evaluation.outcome).toBe('reschedule_free');
    expect(rVerified.acknowledged).toBe(true);
    expect(staffSpy.mock.calls.some(([m]) => m.to === 'aviad@example.com' && m.subject.includes(rVerified.reference))).toBe(true);
    expect(htmlAt(0)).toContain('2026-12-05 14:00');
    expect(htmlAt(0)).toContain('session_date_overridden_from_order');
    expect(htmlAt(0)).not.toContain('9,999');

    const rFallback = await submitRefundRequest(makeSubmission({ clientRequestId: '55555555-5555-4555-8555-555555555555', orderReference: '#10043', orderDate: '2026-12-01', paidIls: 690, sessionDate: '2026-12-20', sessionTime: '14:00' }), at('2026-12-03', '10:00'));
    expect(rFallback.evaluation).toMatchObject({ outcome: 'full_refund_possible', estimatedNetRefundIls: 655.5 });
    expect(rFallback.acknowledged).toBe(false);
    expect(htmlAt(1)).toContain('order_not_verified');

    const rPartial = await submitRefundRequest(makeSubmission({ clientRequestId: '56565656-5656-4565-8565-565656565656', orderReference: '#10044', orderDate: '2026-12-01', paidIls: 690, sessionDate: '2026-12-20', sessionTime: '14:00' }), at('2026-12-03', '10:00'));
    expect(rPartial.evaluation).toMatchObject({ outcome: 'full_refund_possible', cancellationFeeIls: 19.5, estimatedNetRefundIls: 370.5 });
    expect(htmlAt(2)).toContain('already refunded ₪300');

    const now4 = at('2026-12-04', '10:00');
    expect((await submitRefundRequest(makeSubmission({ clientRequestId: '66666666-6666-4666-8666-666666666666', productKind: 'pro_flight', orderReference: '#10080', orderDate: '2026-12-01', paidIls: 950, sessionDate: '2026-12-10', sessionTime: '14:00' }), now4)).evaluation.outcome).toBe('reschedule_free');
    expect(htmlAt(3)).toMatch(/Product<\/td><td[^>]*>flight<\/td>/);

    expect((await submitRefundRequest(makeSubmission({ clientRequestId: '77777777-7777-4777-8777-777777777777', productKind: 'subscription', reason: 'subscription', orderReference: '#10081', orderDate: '2026-12-01', paidIls: 4165, subscription: { audience: 'consumer', sessionMinutes: 30, usedSessionsCount: 2 } }), now4)).evaluation).toMatchObject({ outcome: 'subscription_prorata', cancellationFeeIls: 100, estimatedNetRefundIls: 2165 });
    expect(htmlAt(4)).toContain('PRO · 60m · 2 used');

    expect((await submitRefundRequest(makeSubmission({ clientRequestId: '88888888-8888-4888-8888-888888888888', productKind: 'voucher_booking', orderReference: '#10082', orderDate: '2026-12-01', sessionDate: '2026-12-10', sessionTime: '14:00' }), now4)).evaluation.outcome).toBe('voucher_booking_restore');
    expect((await submitRefundRequest(makeSubmission({ clientRequestId: '88888888-8888-4888-8888-888888888889', productKind: 'voucher_booking', reason: 'gift_voucher', orderReference: '#10083', orderDate: '2026-12-01', sessionDate: '2026-12-05', sessionTime: '14:00' }), now4)).evaluation.outcome).toBe('voucher_booking_restore');
    expect(htmlAt(5)).toMatch(/Product<\/td><td[^>]*>voucher_booking<\/td>/);
    expect(htmlAt(6)).toContain('order_product_kind_mismatch');

    await submitRefundRequest(makeSubmission({ clientRequestId: '99999999-9999-4999-8999-999999999999', purchaseChannel: 'in_person', extendedConsumerRight: true, orderReference: 'INPERSON-42', orderDate: '2026-12-01', sessionDate: '2026-12-24', sessionTime: '14:00' }), now4);
    expect(htmlAt(7)).not.toContain('protected_consumer_14c1');
    expect(htmlAt(7)).toMatch(/Protected consumer \(§14C1\)<\/td><td[^>]*>No<\/td>/);

    // In-flight lookup concurrency lock
    let resolveLookup!: (value: Awaited<ReturnType<typeof wixOrderLookup.lookupWixOrderForRefund>>) => void;
    lookupSpy.mockImplementationOnce(() => new Promise((resolve) => { resolveLookup = resolve; }));
    const payload = makeSubmission({ clientRequestId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', orderReference: '#10099', orderDate: '2026-12-01', sessionDate: '2026-12-20', sessionTime: '14:00' });
    const countBefore = staffCalls().length;
    const inflight = submitRefundRequest(payload, now4);
    await vi.waitFor(() => expect(lookupSpy).toHaveBeenCalledTimes(8));
    await expect(submitRefundRequest(payload, now4)).rejects.toBeInstanceOf(RefundInProgressError);
    resolveLookup(matchedWixOrder({ orderNumber: '10099', sessionDate: '2026-12-20' }));
    const receipt = await inflight;
    expect(receipt.duplicate).toBe(false);
    expect(receipt.acknowledged).toBe(true);
    expect(staffCalls().length).toBe(countBefore + 1);
    expect(await submitRefundRequest(payload, at('2026-12-04', '10:01'))).toMatchObject({ duplicate: true, reference: receipt.reference });
    expect(staffCalls().length).toBe(countBefore + 1);

    // Verified order whose customer receipt email fails still succeeds (staff notified) with acknowledged: false.
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    lookupSpy.mockResolvedValueOnce(matchedWixOrder({ orderNumber: '10100', sessionDate: '2026-12-20' }));
    staffSpy.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('customer bounce'));
    const rReceiptFail = await submitRefundRequest(
      makeSubmission({ clientRequestId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', orderReference: '#10100', orderDate: '2026-12-01', sessionDate: '2026-12-20', sessionTime: '14:00' }),
      now4
    );
    expect(rReceiptFail.acknowledged).toBe(false);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});

describe('Israel clock, statutory holidays, subscription refund, /refund SEO & validation rules', () => {
  it('handles Israel wall-clock/DST, 2026-2032 statutory holidays, subscription math & policy constants', () => {
    for (const [iso, d, t] of [['2026-12-07T22:30:00Z', '2026-12-08', '00:30'], ['2026-07-07T20:59:00Z', '2026-07-07', '23:59'], ['2026-07-07T21:00:00Z', '2026-07-08', '00:00']] as const) {
      expect([israelDateOf(new Date(iso)), israelTimeOf(new Date(iso))]).toEqual([d, t]);
    }
    for (const [d, t, iso] of [['2026-12-10', '10:00', '2026-12-10T08:00:00.000Z'], ['2026-07-10', '10:00', '2026-07-10T07:00:00.000Z'], ['2026-10-24', '12:00', '2026-10-24T09:00:00.000Z'], ['2026-10-25', '12:00', '2026-10-25T10:00:00.000Z'], ['2026-03-26', '12:00', '2026-03-26T10:00:00.000Z'], ['2026-03-27', '12:00', '2026-03-27T09:00:00.000Z']] as const) {
      expect(israelLocalToInstant(d, t).toISOString()).toBe(iso);
    }
    for (let m = 0; m < 24 * 60; m += 15) {
      const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      expect([israelTimeOf(israelLocalToInstant('2026-12-10', time)), israelTimeOf(israelLocalToInstant('2026-07-10', time))]).toEqual([time, time]);
    }
    expect([calendarDaysBetween('2026-12-01', '2026-12-15'), calendarDaysBetween('2026-12-15', '2026-12-01'), calendarDaysBetween('2026-10-20', '2026-10-30')]).toEqual([14, -14, 10]);
    expect([shiftCalendarDate('2026-12-30', 3), shiftCalendarDate('2026-03-01', -1), weekdayOf('2026-12-06'), weekdayOf('2026-12-11')]).toEqual(['2027-01-02', '2026-02-28', 0, 5]);
    expect(['2026-12-31', '2026-02-29', '2026-13-01', '12/31/2026'].map(isCalendarDate)).toEqual([true, false, false, false]);

    expect(['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map(isIsraelNonRestDay)).toEqual([true, true, true, true, true, true, false]);
    for (const [d, n, e] of [['2026-12-10', 2, '2026-12-08'], ['2026-12-14', 2, '2026-12-11'], ['2026-12-13', 2, '2026-12-10'], ['2026-12-12', 2, '2026-12-10'], ['2026-12-11', 2, '2026-12-09'], ['2026-12-08', 2, '2026-12-06'], ['2026-12-10', 0, '2026-12-10']] as const) expect(subtractIsraelNonRestDays(d, n)).toBe(e);

    const expected2026To2030 = [
      '2026-04-02', '2026-04-08', '2026-04-22', '2026-05-22', '2026-09-12', '2026-09-13', '2026-09-21', '2026-09-26', '2026-10-03',
      '2027-04-22', '2027-04-28', '2027-05-12', '2027-06-11', '2027-10-02', '2027-10-03', '2027-10-11', '2027-10-16', '2027-10-23',
      '2028-04-11', '2028-04-17', '2028-05-02', '2028-05-31', '2028-09-21', '2028-09-22', '2028-09-30', '2028-10-05', '2028-10-12',
      '2029-03-31', '2029-04-06', '2029-04-19', '2029-05-20', '2029-09-10', '2029-09-11', '2029-09-19', '2029-09-24', '2029-10-01',
      '2030-04-18', '2030-04-24', '2030-05-08', '2030-06-07', '2030-09-28', '2030-09-29', '2030-10-07', '2030-10-12', '2030-10-19',
    ];
    const actual: string[] = [];
    for (let cursor = '2026-01-01'; cursor <= '2030-12-31'; cursor = shiftCalendarDate(cursor, 1)) if (isIsraelStatutoryHoliday(cursor)) actual.push(cursor);
    expect(actual).toEqual(expected2026To2030);
    expect(['2031-04-08', '2031-04-29', '2031-09-27', '2032-04-15', '2032-04-17'].map(isIsraelStatutoryHoliday)).toEqual([true, true, true, true, false]);

    for (const [input, expected] of [
      [{ paidIls: 4_000, usedSessions: { 60: 2, 90: 1 } }, { usedValueIls: 2_270, refundIls: 1_730 }],
      [{ paidIls: 2_000, usedSessions: { 30: 1 } }, { usedValueIls: 450, refundIls: 1_550 }],
      [{ paidIls: 1_000, usedSessions: {} }, { usedValueIls: 0, refundIls: 1_000 }],
      [{ paidIls: 500, usedSessions: { 90: 1 } }, { usedValueIls: 890, refundIls: 0 }],
      [{ paidIls: 5_000, usedSessions: { 60: 1, 90: 1 }, audience: 'pro' as const }, { usedValueIls: 2_235, refundIls: 2_765 }],
      [{ paidIls: 3_500, usedSessions: { 90: 2 }, packageId: 'pkg-pro-interview-3x90' }, { usedValueIls: 2_570, refundIls: 930 }],
      [{ paidIls: 2_000, usedSessions: { 30: 1 }, audience: 'pro' as const }, null],
      [undefined, null], [{ usedSessions: { 60: 1 } }, null], [{ paidIls: 1_000 }, null],
      [{ paidIls: -1, usedSessions: {} }, null], [{ paidIls: 1_000, usedSessions: { 60: -1 } }, null], [{ paidIls: 1_000, usedSessions: { 60: 1.5 } }, null],
    ] as const) expect(computeSubscriptionRefund(input)).toEqual(expected);

    expect(REFUND_POLICY).toMatchObject({
      rulesPath: '/rules#changes', freeReschedule: { clause: '4.12', minHoursBeforeSession: 24 }, rescheduleFee: { clause: '4.13', amountIls: 150 },
      fullRefund: { clause: '4.3', proClause: '4.5', maxDaysSinceOrder: 14, leisureMinNonRestDays: 7, minBusinessDaysBeforeSession: 2, cancellationFeePercent: 5, cancellationFeeCapIls: 100, extendedWindowMonths: 4 },
      businessWeek: { weekendDays: [6] }, noRefund: { clause: '4.16' }, subscription: { clause: '7.4', fullSessionPriceIls: { 30: 450, 60: 690, 90: 890 } },
      centreFault: { clauses: ['4.11', '13.4'], refundPercent: 100 }, response: { clause: '4.23', days: 14, inPersonBusinessDays: 7 },
    });
    const price = (m: number) => SIMULATOR_PACKAGES.find((p) => p.durationMinutes === m && !p.id.includes('pro') && !p.id.includes('fear'))?.priceIls;
    expect([price(30), price(60), price(90)]).toEqual([450, 690, 890]);
  });

  it('enforces /refund noindex/unlisted SEO contract, copy cache, and all field validators', async () => {
    const readRepoFile = (file: string) => readFileSync(path.join(REPO_ROOT, file), 'utf8');
    expect(readRepoFile('app/(public)/refund/layout.tsx')).toMatch(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
    expect(PUBLIC_SITE_ROUTES.map((r) => r.path)).not.toContain('/refund');
    expect(sitemap().map((e) => e.url).filter((u) => /\/refund/.test(u))).toEqual([]);
    expect(buildLlmsTxt()).not.toMatch(/\/refund/);
    expect(readRepoFile('public/llms.txt')).not.toMatch(/\/refund/);
    const robotsText = JSON.stringify(robots().rules);
    expect(robotsText).not.toMatch(/refund/);
    expect(robotsText).toContain('/api');
    expect(readRepoFile('app/api/refund-requests/route.ts')).toContain('PRIVATE_NO_STORE');

    const linkers = sourceFiles('app', 'components', 'lib')
      .map((f) => path.relative(REPO_ROOT, f))
      .filter((f) => !/^(components\/refund|lib\/refund|app\/\(public\)\/refund|app\/api\/refund-requests)\//.test(f))
      .filter((f) => /['"`]\/refund(?:['"`/?#])/.test(readRepoFile(f)));
    expect(linkers.filter((f) => !/^(components\/layout\/Footer\.tsx|components\/legal\/RulesContentView\.tsx|components\/dashboard\/DashboardView\.tsx|lib\/legal\/anchors\.ts)$/.test(f))).toEqual([]);
    expect(linkers).toContain('components/layout/Footer.tsx');

    expect(REFUND_COPY.he.header.title).not.toBe(REFUND_COPY.en.header.title);

    for (const [fn, cases] of [
      [parsePaidIls, [['690', 690], ['655.50', 655.5], [' ₪1,250.5 ', 1250.5], ['0', 0], [String(REFUND_FIELD_LIMITS.maxPaidIls), REFUND_FIELD_LIMITS.maxPaidIls], ['', null], ['   ', null], ['-10', null], ['100000.01', null], ['12.345', null], ['abc', null], ['₪', null]]],
      [checkPaidIls, [['', null], ['   ', null], ['₪690.50', null], ['abc', 'invalid'], ['100001', 'invalid']]],
      [checkName, [['', 'required'], ['   ', 'required'], ['Dana Levi', null], ['a'.repeat(REFUND_FIELD_LIMITS.nameMax), null], ['a'.repeat(REFUND_FIELD_LIMITS.nameMax + 1), 'invalid']]],
      [checkSessionDate, [['', null], ['   ', null], ['2026-12-17', null], ['2026-02-30', 'invalid'], ['not-a-date', 'invalid']]],
      [checkOrderDate, [['2026-12-01', null]]],
      [checkSessionTime, [['', null], ['   ', null], ['00:00', null], ['09:30', null], ['14:45', null], ['23:59', null], ['24:00', 'invalid'], ['9:00', 'invalid'], ['12:60', 'invalid'], ['noon', 'invalid']]],
      [checkOrderReference, [['   ', null], ['ab', 'invalid'], ['#10042', null]]],
      [checkEmail, [['', 'required'], ['bad-email', 'invalid'], ['pilot@example.com', null]]],
      [checkPhone, [['', 'required'], ['123', 'invalid'], ['+972-50-123-4567', null]]],
    ] as Array<[(v: string) => unknown, ReadonlyArray<readonly [string, unknown]>]>) {
      for (const [input, expected] of cases) expect(fn(input)).toBe(expected);
    }
    expect((['flight', 'pro_flight', 'ground_school', 'corporate_b2b', 'voucher_booking', 'voucher', 'subscription'] as const).map(hasSessionFields)).toEqual([true, true, true, true, true, false, false]);
    expect([reasonFitsProduct('voucher', 'gift_voucher'), reasonFitsProduct('flight', 'subscription')]).toEqual([true, false]);
    for (const [raw, parsed, error] of [['0', 0, null], ['20', 20, null], [' 3 ', 3, null], ['', null, null], ['   ', null, null], ['-1', null, 'invalid'], ['21', null, 'invalid'], ['1.5', null, 'invalid'], ['abc', null, 'invalid'], ['100', null, 'invalid']] as const) {
      expect([parseUsedSessionsCount(raw), checkUsedSessionsCount(raw)]).toEqual([parsed, error]);
    }
  });
});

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
    expect([formatIls(655.5), formatIls(1900)]).toEqual(['₪655.50', '₪1,900']);
    expect(computeSubscriptionRefund({ paidIls: 2999.9, usedSessions: { 60: 1 } })).toEqual({ usedValueIls: 690, refundIls: 2309.9 });
  });

  it.each<{ name: string; input: RefundEligibilityInput; expected: Record<string, unknown>; flag?: string; absentFlag?: string; primaryFigure?: string | null }>([
    { name: 'centre fault ₪0 fee (4.11)', input: { productKind: 'flight', reason: 'centre_fault', paidIls: 690, requestedAt: at('2026-12-07') }, expected: { outcome: 'centre_fault_review', clauses: ['4.11', '13.4'], amounts: { refundPercent: 100, paidIls: 690, cancellationFeeIls: 0, estimatedNetRefundIls: 690 } } },
    { name: 'PRO flight net refund fee (4.5)', input: { productKind: 'pro_flight', reason: 'change_of_plans', orderDate: '2026-12-10', sessionDateTime: '2026-12-17T10:00', paidIls: 950, requestedAt: at('2026-12-15') }, expected: { outcome: 'full_refund_possible', clauses: ['4.5', '4.10', '4.23', '4.12'], amounts: { paidIls: 950, cancellationFeeIls: 47.5, estimatedNetRefundIls: 902.5 } } },
    { name: 'in-person >14 non-rest days eligible (4.6 + Reg. 5(b))', input: { productKind: 'flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-07') }, expected: { outcome: 'full_refund_possible', clauses: ['4.6', '4.10', '4.23', '4.12'], facts: { fullRefundDeadline: '2026-12-07' } }, flag: 'in_person_card_clearing_fee_reg5b' },
    { name: 'in-person <=14 non-rest days blocked (4.6)', input: { productKind: 'flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-24T10:00', requestedAt: at('2026-12-08') }, expected: { outcome: 'reschedule_free', clauses: ['4.12', '4.6'], refundBlockers: ['within_14_non_rest_days'] }, flag: 'in_person_purchase' },
    { name: '§14C1 4-month distance eligible WITH conversation (4.20)', input: { productKind: 'flight', purchaseChannel: 'distance', extendedConsumerRight: true, hadStaffConversation: true, reason: 'change_of_plans', orderDate: '2026-10-01', sessionDateTime: '2026-12-20T10:00', paidIls: 850, requestedAt: at('2026-12-01') }, expected: { outcome: 'full_refund_possible', clauses: ['4.3', '4.20', '4.10', '4.23', '4.12'], amounts: { paidIls: 850, cancellationFeeIls: 42.5, estimatedNetRefundIls: 807.5 }, facts: { extendedConsumerRightApplied: true, orderWithinRefundWindow: true } }, flag: 'protected_consumer_14c1' },
    { name: '§14C1 self-service WITHOUT conversation stays on 14d (§14C1(b))', input: { productKind: 'flight', purchaseChannel: 'distance', extendedConsumerRight: true, hadStaffConversation: false, reason: 'change_of_plans', orderDate: '2026-10-01', sessionDateTime: '2026-12-20T10:00', paidIls: 850, requestedAt: at('2026-12-01') }, expected: { outcome: 'reschedule_free', refundBlockers: ['order_older_than_14_days', 'protected_14c1_no_conversation'], facts: { extendedConsumerRightApplied: false, orderWithinRefundWindow: false } }, flag: 'protected_14c1_no_conversation', absentFlag: 'protected_consumer_14c1' },
    { name: '§14C1 distance voucher expired (>4m, with conversation)', input: { productKind: 'voucher', purchaseChannel: 'distance', extendedConsumerRight: true, hadStaffConversation: true, reason: 'gift_voucher', orderDate: '2026-07-01', requestedAt: at('2026-12-01') }, expected: { outcome: 'voucher_valid_no_refund', refundBlockers: ['order_older_than_4_months'] } },
    { name: '§14C1 does not extend in-person voucher', input: { productKind: 'voucher', purchaseChannel: 'in_person', extendedConsumerRight: true, hadStaffConversation: true, reason: 'gift_voucher', orderDate: '2026-10-01', requestedAt: at('2026-11-15') }, expected: { outcome: 'voucher_valid_no_refund', refundBlockers: ['order_older_than_14_days'], facts: { extendedConsumerRightApplied: false } }, flag: 'in_person_purchase', absentFlag: 'protected_consumer_14c1' },
    { name: 'corporate B2B workshop routes to Chapter 10 (no consumer ₪100 cap)', input: { productKind: 'corporate_b2b', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-20T10:00', paidIls: 7900, requestedAt: at('2026-12-05') }, expected: { outcome: 'manual_review', clauses: ['10.1', '10.4', '10.5', '10.7'], refundBlockers: ['corporate_b2b_contract'], amounts: { paidIls: 7900 } }, flag: 'corporate_b2b', primaryFigure: null },
    { name: 'ground_school in-person <=14 non-rest days blocked (Reg. 2(3))', input: { productKind: 'ground_school', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-24T10:00', paidIls: 5400, requestedAt: at('2026-12-08') }, expected: { outcome: 'no_refund_window', clauses: ['4.6', '4.16'], refundBlockers: ['within_14_non_rest_days'] }, flag: 'ground_school_course', primaryFigure: '₪0' },
    { name: 'ground_school distance >=2 non-rest days <=14d eligible minus ₪100 cap', input: { productKind: 'ground_school', purchaseChannel: 'distance', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-17T10:00', paidIls: 5400, requestedAt: at('2026-12-10') }, expected: { outcome: 'full_refund_possible', clauses: ['4.5', '4.10', '4.23'], amounts: { paidIls: 5400, cancellationFeeIls: 100, estimatedNetRefundIls: 5300 } }, flag: 'ground_school_course', primaryFigure: '₪5,300' },
    { name: 'ground_school distance started within 14d -> manual pro-rata review', input: { productKind: 'ground_school', purchaseChannel: 'distance', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-05T18:00', paidIls: 5400, requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', clauses: ['4.5', '4.10', '4.8'], amounts: { paidIls: 5400 } }, flag: 'ground_school_course', primaryFigure: null },
    { name: 'ground_school distance started past 14d -> no refund', input: { productKind: 'ground_school', purchaseChannel: 'distance', reason: 'change_of_plans', orderDate: '2026-11-01', sessionDateTime: '2026-11-10T18:00', paidIls: 5400, requestedAt: at('2026-12-10') }, expected: { outcome: 'no_refund_window', refundBlockers: ['order_older_than_14_days', 'session_day_or_later'] }, flag: 'ground_school_course', primaryFigure: '₪0' },
    { name: 'in-person voucher <=₪50 excluded (Reg. 2)', input: { productKind: 'voucher', purchaseChannel: 'in_person', reason: 'gift_voucher', orderDate: '2026-12-05', paidIls: 50, requestedAt: at('2026-12-10') }, expected: { outcome: 'voucher_valid_no_refund', refundBlockers: ['in_person_under_50_ils'] }, flag: 'in_person_under_50_ils', primaryFigure: '₪0' },
    { name: 'in-person flight paid with gift voucher excluded (Reg. 6(c))', input: { productKind: 'flight', purchaseChannel: 'in_person', paidWithGiftVoucher: true, reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-28T10:00', paidIls: 690, requestedAt: at('2026-12-05') }, expected: { outcome: 'reschedule_free', refundBlockers: ['in_person_paid_with_voucher'] }, flag: 'in_person_paid_with_voucher', primaryFigure: '₪0' },
    { name: 'unredeemed voucher within 14d (4.2)', input: { productKind: 'voucher', reason: 'gift_voucher', orderDate: '2026-12-01', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'full_refund_possible', clauses: ['4.2', '4.10', '4.23'], amounts: { paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 } } },
    { name: 'unredeemed voucher without orderDate', input: { productKind: 'voucher', reason: 'gift_voucher', requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', clauses: ['4.2', '6.3'] }, flag: 'order_date_unknown', primaryFigure: null },
    { name: 'voucher_booking >=24h restores (4.4.2)', input: { productKind: 'voucher_booking', reason: 'change_of_plans', sessionDateTime: '2026-12-15T10:00', requestedAt: at('2026-12-10') }, expected: { outcome: 'voucher_booking_restore', clauses: ['4.4.2', '4.19', '4.12'], alsoPossible: ['reschedule_free'] } },
    { name: 'voucher_booking <24h no restore (4.4.4)', input: { productKind: 'voucher_booking', reason: 'change_of_plans', sessionDateTime: '2026-12-11T09:00', requestedAt: at('2026-12-10', '18:00') }, expected: { outcome: 'no_refund_window', clauses: ['4.4.4', '4.4.3', '4.16', '4.13'], alsoPossible: ['reschedule_fee'], amounts: { rescheduleFeeIls: 150 } } },
    { name: 'already canceled order (4.24)', input: { productKind: 'flight', reason: 'change_of_plans', paidIls: 0, alreadyCanceled: true, requestedAt: at('2026-12-10') }, expected: { outcome: 'already_refunded', clauses: ['4.24'], amounts: { estimatedNetRefundIls: 0, refundPercent: 0 } }, primaryFigure: '₪0' },
    { name: 'voucher_booking cash refund <=14d & >7d (4.4.1)', input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-12-06', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'full_refund_possible', clauses: ['4.4.1', '4.2', '4.10', '4.23', '4.4.2', '4.19', '4.12'], alsoPossible: ['voucher_booking_restore', 'reschedule_free'], amounts: { paidIls: 690, cancellationFeeIls: 34.5, estimatedNetRefundIls: 655.5 } }, primaryFigure: '₪655.50' },
    { name: 'voucher_booking cash refund blank orderDate', input: { productKind: 'voucher_booking', reason: 'gift_voucher', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', coverage: 'partial', clauses: ['4.4.1', '4.2', '4.4.2', '4.19'], alsoPossible: ['voucher_booking_restore', 'reschedule_free'] }, flag: 'order_date_unknown', primaryFigure: null },
    { name: 'voucher_booking cash refund >14d restore', input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-11-10', sessionDateTime: '2026-12-24T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'voucher_booking_restore', clauses: ['4.4.1', '4.4.2', '4.19', '4.12'], refundBlockers: ['order_older_than_14_days'] }, primaryFigure: '₪0' },
    { name: 'voucher_booking cash refund <=7d restore', input: { productKind: 'voucher_booking', reason: 'gift_voucher', orderDate: '2026-12-09', sessionDateTime: '2026-12-15T10:00', paidIls: 690, requestedAt: at('2026-12-10') }, expected: { outcome: 'voucher_booking_restore', clauses: ['4.4.1', '4.4.2', '4.19', '4.12'], refundBlockers: ['within_7_non_rest_days'] }, primaryFigure: '₪0' },
    { name: 'subscription consumer 5x60 2 used within 14d (used + ₪100 fee)', input: { productKind: 'subscription', reason: 'subscription', orderDate: '2026-12-01', paidIls: 2750, subscription: { audience: 'consumer', usedSessions: { 60: 2 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'subscription_prorata', clauses: ['7.3', '7.4', '7.5', '7.7', '4.10', '4.23'], amounts: { paidIls: 2750, subscription: { usedValueIls: 1380, refundIls: 1370 }, cancellationFeeIls: 100, estimatedNetRefundIls: 1270 } }, primaryFigure: '₪1,270' },
    { name: 'subscription PRO 3x90 1 used within 14d (7.11 + ₪100 fee)', input: { productKind: 'subscription', reason: 'subscription', orderDate: '2026-12-01', paidIls: 2565, subscription: { audience: 'pro', usedSessions: { 90: 1 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'subscription_prorata', amounts: { paidIls: 2565, subscription: { usedValueIls: 1285, refundIls: 1280 }, cancellationFeeIls: 100, estimatedNetRefundIls: 1180 } }, primaryFigure: '₪1,180' },
    { name: 'subscription partially used past 14d -> manual review (no auto cash)', input: { productKind: 'subscription', reason: 'subscription', orderDate: '2026-10-01', paidIls: 5950, subscription: { audience: 'consumer', usedSessions: { 90: 1 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'manual_review', clauses: ['7.2', '7.3', '7.4', '7.5', '7.7', '7.9'], refundBlockers: ['order_older_than_14_days'], amounts: { paidIls: 5950 } }, flag: 'order_older_than_14_days', primaryFigure: null },
    { name: 'unused subscription <=14d fee (4.10)', input: { productKind: 'subscription', reason: 'subscription', orderDate: '2026-12-05', paidIls: 2750, subscription: { audience: 'consumer', usedSessions: { 60: 0 } }, requestedAt: at('2026-12-10') }, expected: { outcome: 'subscription_prorata', clauses: ['7.3', '7.4', '7.5', '7.7', '4.10', '4.23'], amounts: { paidIls: 2750, cancellationFeeIls: 100, estimatedNetRefundIls: 2650 } }, flag: 'subscription_check_used_sessions', primaryFigure: '₪2,650' },
    { name: 'in-person one-off PRO excluded from 2010 Regulations schedule', input: { productKind: 'pro_flight', purchaseChannel: 'in_person', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-28T10:00', paidIls: 950, requestedAt: at('2026-12-06') }, expected: { outcome: 'reschedule_free', clauses: ['4.12', '4.6'], refundBlockers: ['in_person_non_listed_service'] }, flag: 'in_person_non_listed_service' },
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

  it('parses order numbers, enforces anti-enumeration & ZERO PII, and detects all product kinds (incl. PPL/IFR/CPL Ground School) + live/staging bookings & plans', async () => {
    expect(['#10042', ' 10042 ', 'SD-VOUCH-ABC', '12'].map(wixOrderLookup.parseWixOrderNumber)).toEqual(['10042', '10042', null, null]);
    expect([
      isWixGroundSchoolProductId(wixGroundSchoolProductId('ppl')),
      isWixGroundSchoolProductId(wixGroundSchoolProductId('ifr')),
      isWixGroundSchoolProductId(wixGroundSchoolProductId('cpl')),
      isWixGroundSchoolProductId(wixGroundSchoolProductId('ppl-oral')),
      isWixGroundSchoolProductId(''),
      isWixGroundSchoolProductId(undefined),
      isWixGroundSchoolProductId('unrelated-product-id'),
    ]).toEqual([true, true, true, true, false, false, false]);

    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue(null);
    expect(await wixOrderLookup.lookupWixOrderForRefund('#10042', '2026-12-01', 'buyer@example.com')).toEqual({ status: 'unavailable' });
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    expect(await wixOrderLookup.lookupWixOrderForRefund('SD-VOUCH-XYZ', '2026-12-01', 'buyer@example.com')).toEqual({ status: 'not_found' });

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
    expect((await lookupWithOrder({ number: '10056', paymentStatus: 'NOT_PAID', balanceSummary: { paid: { amount: '0' }, refunded: { amount: '0' } }, priceSummary: { total: { amount: '0' } } })).result).toEqual({ status: 'not_found' });
    expect((await lookupWithOrder({ number: '10057', paymentStatus: 'PAID', balanceSummary: { paid: { amount: '0' }, refunded: { amount: '0' } }, priceSummary: { total: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'] } }] })).result).toMatchObject({ status: 'matched', orderNumber: '10057', paidIls: 0, alreadyCanceled: false, detectedProductKind: 'flight' });
    expect((await lookupWithOrder({ number: '10105' }, { fetchError: new Error('Wix eCom 502') })).result).toEqual({ status: 'unavailable' });

    // Product detection matrix (gift card, gift cert UUID & name, subscription, PPL/IFR/CPL Ground School, mixed cart, add-on skip + partial refund, live bookingId + PRO slot fallbacks, Staging PRO 3x90)
    const addonId = Object.values(WIX_ADDON_PRODUCT_IDS)[0]!;
    expect((await lookupWithOrder({ number: '10077', lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-captain-60'] }, bookingId: 'bkg-expected' }] }, { extendedBookings: [{ booking: { id: 'bkg-other', startDate: '2026-12-17T08:00:00Z' } }] })).result).toMatchObject({ status: 'matched', sessionDate: null, sessionTime: null });
    expect((await lookupWithOrder({ number: '10099', status: 'CANCELED', paymentStatus: 'FULLY_REFUNDED', purchasedDate: undefined, createdDate: '2026-12-01T12:00:00Z', balanceSummary: { paid: { amount: '500' }, refunded: { amount: '500' } }, lineItems: [{ catalogReference: { appId: WIX_GIFT_CARDS_APP_ID, catalogItemId: WIX_GIFT_CARD_PRODUCT_ID } }] })).result).toEqual({ status: 'matched', orderNumber: '10099', orderDate: '2026-12-01', paidIls: 0, alreadyRefundedIls: 500, alreadyCanceled: true, detectedProductKind: 'voucher', sessionDate: null, sessionTime: null });
    expect((await lookupWithOrder({ number: '10100', balanceSummary: { paid: { amount: '1200' }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-grand-120'] } }] })).result).toMatchObject({ status: 'matched', paidIls: 1200, detectedProductKind: 'voucher' });
    expect((await lookupWithOrder({ number: '10108', balanceSummary: { paid: { amount: '850' }, refunded: { amount: '0' } }, lineItems: [{ productName: { original: 'SimDream Flight Gift Certificate (90m)' } }] })).result).toMatchObject({ status: 'matched', paidIls: 850, detectedProductKind: 'voucher' });
    expect((await lookupWithOrder({ number: '10101', balanceSummary: undefined, priceSummary: { total: { amount: 2565 } }, lineItems: [{ subscriptionInfo: { cycle: '12m' } }] })).result).toMatchObject({ status: 'matched', paidIls: 2565, detectedProductKind: 'subscription' });
    for (const [orderNum, courseId, amount] of [['10102', 'ppl', 5400], ['10109', 'ifr', 4500], ['10110', 'cpl', 3600], ['10111', 'ppl-oral', 3000]] as const) {
      expect((await lookupWithOrder({ number: orderNum, balanceSummary: { paid: { amount: String(amount) }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: wixGroundSchoolProductId(courseId) } }] })).result).toMatchObject({ status: 'matched', paidIls: amount, detectedProductKind: 'ground_school' });
    }
    expect((await lookupWithOrder({ number: '10112', balanceSummary: { paid: { amount: '7900' }, refunded: { amount: '0' } }, lineItems: [{ catalogReference: { catalogItemId: WIX_SERVICE_IDS['pkg-corporate-crm'] } }] })).result).toMatchObject({ status: 'matched', paidIls: 7900, detectedProductKind: 'corporate_b2b' });

    for (const lang of ALL_LANGUAGES) {
      const voucherBlock = buildStatutoryDisclosureEmailBlock(lang, 'voucher');
      const cardBlock = buildStatutoryDisclosureEmailBlock(lang, 'gift_card');
      for (const block of [voucherBlock, cardBlock]) {
        expect(block.html, `disclosure.${lang} reg`).toContain('516651031');
        expect(block.html, `disclosure.${lang} email`).toContain('desk@simdream.co.il');
        expect(block.html, `disclosure.${lang} rules`).toContain('/rules#changes');
        expect(block.html, `disclosure.${lang} cancel`).toContain('/refund');
        expect(EASTERN_ARABIC_DIGITS_RE.test(block.html), `disclosure.${lang} digits`).toBe(false);
      }
      expect(voucherBlock.text, `voucher.${lang} 2y`).toContain('2');
      expect(cardBlock.text, `card.${lang} 5y`).toContain('5');
    }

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
    for (const lang of ALL_LANGUAGES) {
      const current = stringLeaves(REFUND_COPY[lang]);
      expect(current.map(([k]) => k).sort()).toEqual(heKeys);
      for (const [key, text] of current) {
        expect(text.trim(), `${lang}.${key}`).not.toBe('');
        expect(findCopyHygieneViolations(lang, text, { softHyphen: true, hebrewPrefix: true }), `${lang}.${key}`).toEqual([]);
        expect((text.match(PLACEHOLDER) ?? []).sort(), `${lang}.${key}`).toEqual((heMap.get(key)?.match(PLACEHOLDER) ?? []).sort());
      }
    }
  });

  it('locks subscription refund used-session rates to SIMULATOR_PACKAGES', () => {
    const priceOf = (id: string) => SIMULATOR_PACKAGES.find((p) => p.id === id)?.priceIls;
    expect(SUBSCRIPTION_REFUND_USED_SESSION_RATE_ILS).toEqual({
      30: priceOf('pkg-discovery-30'),
      60: priceOf('pkg-captain-60'),
      90: priceOf('pkg-ultimate-90'),
    });
    expect(REFUND_POLICY.subscription.proFullSessionPriceIls).toEqual({
      60: priceOf('pkg-pro-60'),
      90: priceOf('pkg-pro-90'),
    });
  });

  it('covers staff-notice formatting: unknown-language fallback, omitted session date/time, empty clauses, and HTML escaping', () => {
    const baseEval = evaluateRefundEligibility({
      productKind: 'flight',
      reason: 'change_of_plans',
      orderDate: '2026-12-01',
      sessionDateTime: '2026-12-17T10:00',
      requestedAt: at('2026-12-07'),
    });
    const req: StoredRefundRequest = {
      id: 'req-1',
      reference: 'RF-ESC123',
      clientRequestId: '11111111-1111-4111-8111-111111111111',
      productKind: 'flight',
      purchaseChannel: 'distance',
      extendedConsumerRight: false,
      hadStaffConversation: false,
      paidWithGiftVoucher: false,
      reason: 'change_of_plans',
      orderReference: '#<script>alert(1)</script>',
      orderDate: '2026-12-01',
      paidIls: 690,
      contactName: '<b>Pilot</b>',
      email: 'pilot@example.com',
      phone: '+972-50-000-0000',
      sessionDate: null,
      sessionTime: null,
      subscriptionUsage: null,
      verification: 'unverified',
      message: 'Line 1 <img src=x onerror=alert(1)>\nLine 2',
      language: 'xx' as StoredRefundRequest['language'],
      priority: 'normal',
      evaluation: { ...baseEval, clauses: [] },
      status: 'new',
      submittedAt: '2026-12-07T10:00:00.000Z',
    };

    expect(customerReceiptSubject(req)).toBe('SimDream — Cancellation / Reschedule Request Received (RF-ESC123)');

    const receiptHtml = customerReceiptHtml(req);
    expect(receiptHtml).toContain('dir="ltr"');
    expect(receiptHtml).not.toContain('Session / מועד טיסה');
    expect(receiptHtml).not.toContain('<script>');
    expect(receiptHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

    const heReceiptHtml = customerReceiptHtml({ ...req, language: 'he' });
    expect(heReceiptHtml).toContain('dir="rtl"');
    expect(heReceiptHtml).toContain('קיבלנו את הפנייה שלכם');
    expect(heReceiptHtml).not.toContain('We received your request');
    const arReceiptHtml = customerReceiptHtml({ ...req, language: 'ar' });
    expect(arReceiptHtml).toContain('dir="rtl"');
    expect(arReceiptHtml).toContain('استلمنا طلبك');
    expect(arReceiptHtml).not.toContain('We received your request');

    const staffHtml = staffNoticeHtml(req);
    expect(staffHtml).toContain('rules none;');
    expect(staffHtml).toContain('not given');
    expect(staffHtml).not.toContain('<script>');
    expect(staffHtml).not.toContain('<b>Pilot</b>');
    expect(staffHtml).not.toContain('<img ');
    expect(staffHtml).toContain('&lt;b&gt;Pilot&lt;/b&gt;');
    expect(staffHtml).toContain('&lt;img src=x onerror=alert(1)&gt;<br>Line 2');
  });

  it('enforces in-person Reg. 2/6(c) exclusions and requires a session date on voucher_booking cash refunds', async () => {
    const { evaluateRefundEligibility } = await import('@/lib/refund/eligibility');
    const under50 = evaluateRefundEligibility(
      { productKind: 'voucher_booking', reason: 'gift_voucher', purchaseChannel: 'in_person', orderDate: '2026-12-06', sessionDateTime: '2026-12-30T10:00', paidIls: 50, requestedAt: new Date('2026-12-10T10:00:00Z') },
    );
    expect(under50.outcome).toBe('voucher_valid_no_refund');
    expect(under50.refundBlockers).toContain('in_person_under_50_ils');

    const withVoucher = evaluateRefundEligibility(
      { productKind: 'voucher_booking', reason: 'gift_voucher', purchaseChannel: 'in_person', orderDate: '2026-12-06', sessionDateTime: '2026-12-30T10:00', paidIls: 690, paidWithGiftVoucher: true, requestedAt: new Date('2026-12-10T10:00:00Z') },
    );
    expect(withVoucher.outcome).toBe('voucher_valid_no_refund');
    expect(withVoucher.refundBlockers).toContain('in_person_paid_with_voucher');

    const missingDate = evaluateRefundEligibility(
      { productKind: 'voucher_booking', reason: 'gift_voucher', purchaseChannel: 'distance', orderDate: '2026-12-06', paidIls: 690, requestedAt: new Date('2026-12-10T10:00:00Z') },
    );
    expect(missingDate.outcome).not.toBe('full_refund_possible');

    // Ground School in-person exclusions & missing sessionDate
    const gsUnder50 = evaluateRefundEligibility({ productKind: 'ground_school', reason: 'change_of_plans', purchaseChannel: 'in_person', orderDate: '2026-12-06', sessionDateTime: '2026-12-30T10:00', paidIls: 50, requestedAt: at('2026-12-10') });
    expect(gsUnder50).toMatchObject({ outcome: 'no_refund_window', refundBlockers: expect.arrayContaining(['in_person_under_50_ils']) });
    const gsVoucher = evaluateRefundEligibility({ productKind: 'ground_school', reason: 'change_of_plans', purchaseChannel: 'in_person', orderDate: '2026-12-06', sessionDateTime: '2026-12-30T10:00', paidIls: 1500, paidWithGiftVoucher: true, requestedAt: at('2026-12-10') });
    expect(gsVoucher).toMatchObject({ outcome: 'no_refund_window', refundBlockers: expect.arrayContaining(['in_person_paid_with_voucher']) });
    expect(evaluateRefundEligibility({ productKind: 'ground_school', reason: 'change_of_plans', purchaseChannel: 'distance', orderDate: '2026-12-06', paidIls: 1500, requestedAt: at('2026-12-10') }).outcome).toBe('manual_review');
    expect(evaluateRefundEligibility({ productKind: 'ground_school', reason: 'change_of_plans', purchaseChannel: 'distance', orderDate: '2026-11-01', paidIls: 1500, requestedAt: at('2026-12-10') })).toMatchObject({ outcome: 'no_refund_window', refundBlockers: ['order_older_than_14_days'] });

    // Subscription in-person exclusions & cancellation fee clamped to prorata refundIls
    const subVoucher = evaluateRefundEligibility({ productKind: 'subscription', reason: 'change_of_plans', purchaseChannel: 'in_person', orderDate: '2026-12-06', paidIls: 1000, paidWithGiftVoucher: true, requestedAt: at('2026-12-10') });
    expect(subVoucher).toMatchObject({ outcome: 'manual_review', refundBlockers: expect.arrayContaining(['in_person_paid_with_voucher']) });
    const subClamped = evaluateRefundEligibility({
      productKind: 'subscription', reason: 'change_of_plans', purchaseChannel: 'distance', orderDate: '2026-12-06', paidIls: 980,
      subscription: { audience: 'pro', usedSessions: { 60: 1 }, paidIls: 980 }, requestedAt: at('2026-12-10'),
    });
    expect(subClamped.amounts.cancellationFeeIls).toBe(30);
    expect(subClamped.amounts.estimatedNetRefundIls).toBe(0);

    // Upcoming flight in-person paidIls <= 50
    const flightUnder50 = evaluateRefundEligibility({ productKind: 'flight', reason: 'change_of_plans', purchaseChannel: 'in_person', orderDate: '2026-12-06', sessionDateTime: '2026-12-30T10:00', paidIls: 50, requestedAt: at('2026-12-10') });
    expect(flightUnder50.refundBlockers).toContain('in_person_under_50_ils');
  });
});
