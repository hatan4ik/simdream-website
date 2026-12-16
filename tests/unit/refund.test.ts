import { readFileSync } from 'node:fs';
import path from 'node:path';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { loadRefundCopy, refundCopyFor } from '@/lib/refund/copy';
import { evaluateRefundEligibility } from '@/lib/refund/eligibility';
import { isIsraelNonRestDay, isIsraelStatutoryHoliday, subtractIsraelNonRestDays } from '@/lib/refund/israel-non-rest-days';
import { describeEvaluation, formatInstantInIsrael, formatSessionDate } from '@/lib/refund/presenter';
import {
  computeSubscriptionRefund,
  REFUND_POLICY,
  type RefundEligibilityInput,
} from '@/lib/refund/policy';
import {
  RefundInProgressError,
  resetRefundRequestsForTests,
  submitRefundRequest,
} from '@/lib/refund/service';
import {
  checkEmail,
  checkName,
  checkOrderDate,
  checkOrderReference,
  checkPaidIls,
  checkPhone,
  checkSessionDate,
  checkSessionTime,
  hasSessionFields,
  parsePaidIls,
  reasonFitsProduct,
  REFUND_FIELD_LIMITS,
} from '@/lib/refund/validation';
import * as wixOrderLookup from '@/lib/refund/wix-order-lookup';
import {
  calendarDaysBetween,
  israelLocalToInstant,
  israelTimeOf,
  israelToday as israelDateOf,
  weekdayOf,
} from '@/lib/scheduler/israel-clock';
import * as rateLimit from '@/lib/security/rate-limit';
import { scopeRule, throttleRequest } from '@/lib/security/throttle';
import * as sendgridTransport from '@/lib/sendgrid-transport';
import * as managedAppAuth from '@/lib/wix/managed-app-auth';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';
import { PUBLIC_SITE_ROUTES } from '@/lib/seo/site-routes';
import { addDaysToYmd as shiftCalendarDate, isCalendarDate } from '@/lib/utils';
import { ALL_LANGUAGES, EASTERN_ARABIC_DIGITS_RE } from './_support/i18n-helpers';
import { atIsrael as at, makeRefundSubmission as makeSubmission, MANAGED_WIX_TEST_CREDS } from './_support/refund-fixtures';
import { REPO_ROOT, sourceFiles } from './_support/source';

const flight = (overrides: Partial<RefundEligibilityInput> & Pick<RefundEligibilityInput, 'requestedAt'>) =>
  evaluateRefundEligibility({
    productKind: 'flight', reason: 'change_of_plans', orderDate: '2026-12-01', sessionDateTime: '2026-12-17T10:00',
    ...overrides,
  });

describe('flight sessions: the timing rules (Chapter 4)', () => {
  it('offers statutory cancellation (4.3, 4.10, 4.23, subject to 5% / ₪100 fee) with free reschedule alternative (4.12) when recent and > 7 non-rest days remain', () => {
    const res = flight({ requestedAt: at('2026-12-07'), paidIls: 690 });
    expect(res).toMatchObject({
      outcome: 'full_refund_possible',
      alsoPossible: ['reschedule_free'],
      clauses: ['4.3', '4.10', '4.23', '4.12'],
      amounts: {
        cancellationFeePercent: 5,
        cancellationFeeCapIls: 100,
        paidIls: 690,
        cancellationFeeIls: 34.5,
        estimatedNetRefundIls: 655.5,
      },
      coverage: 'explicit',
      needsStaffConfirmation: true,
      facts: { daysSinceOrder: 6, orderWithinRefundWindow: true, meetsBusinessDayNotice: true, freeRescheduleUntil: '2026-12-16T08:00:00.000Z' },
    });
    expect(res.amounts.refundPercent).toBeUndefined();
  });

  it.each([
    ['2026-12-14', 13, true],
    ['2026-12-15', 14, true],
    ['2026-12-16', 15, false],
  ])('14-day limit: requested on %s is day %i (within=%s)', (requestedDate, days, within) => {
    const res = flight({ requestedAt: at(requestedDate), sessionDateTime: '2026-12-31T10:00' });
    expect(res.facts).toMatchObject({ daysSinceOrder: days, orderWithinRefundWindow: within });
    expect(res.outcome).toBe(within ? 'full_refund_possible' : 'reschedule_free');
    expect(res.refundBlockers).toEqual(within ? [] : ['order_older_than_14_days']);
  });

  it('reads late-night UTC orderDate on Israel calendar and uses earlier of 14-day vs 7-non-rest-day deadline', () => {
    expect(flight({ requestedAt: at('2026-12-15'), orderDate: '2026-11-30T22:30:00Z', sessionDateTime: '2026-12-31T10:00' }).facts.daysSinceOrder).toBe(14);
    expect(flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-31T10:00' }).facts.fullRefundDeadline).toBe('2026-12-15');
  });

  it.each([
    ['exact 24h free', '2026-12-08', '2026-12-09T10:00', at('2026-12-08'), 24, 'reschedule_free', '4.12'],
    ['23h59m fee', '2026-12-08', '2026-12-09T10:00', at('2026-12-08', '10:01'), 23.98, 'reschedule_fee', '4.13'],
    ['autumn DST 25h free', '2026-10-20', '2026-10-25T12:00', new Date('2026-10-24T12:00:00+03:00'), 25, 'reschedule_free', '4.12'],
    ['autumn DST 23.5h fee', '2026-10-20', '2026-10-25T12:00', new Date('2026-10-24T13:30:00+03:00'), 23.5, 'reschedule_fee', '4.13'],
    ['spring DST 23h fee', '2026-03-20', '2026-03-27T12:00', new Date('2026-03-26T12:00:00+02:00'), 23, 'reschedule_fee', '4.13'],
  ] as const)('24-hour line (%s)', (_label, orderDate, sessionDateTime, requestedAt, expectedHours, outcome, clause) => {
    const res = flight({ orderDate, sessionDateTime, requestedAt });
    expect(res.outcome).toBe(outcome);
    expect(res.clauses[0]).toBe(clause);
    if (expectedHours === 24 || expectedHours === 25 || expectedHours === 23.5 || expectedHours === 23) {
      expect(res.facts.hoursUntilSession).toBe(expectedHours);
    }
    if (outcome === 'reschedule_fee') {
      expect(res.amounts).toEqual({ rescheduleFeeIls: 150 });
      expect(res.refundBlockers).toEqual(['within_7_non_rest_days']);
      expect(res.facts.freeRescheduleUntil).toBeNull();
    }
  });

  it.each([
    // Sun Dec 13: 7 non-rest days (Sat skipped, Fri counted) = Fri 11..Sun 06, Fri 04 (day 7) -> last eligible = Thu Dec 03
    ['Sunday session (day 8 ok, exact day 7 rejected)', '2026-12-13T10:00', at('2026-12-03', '23:30'), at('2026-12-04', '09:00'), '2026-12-03'],
    // Mon Dec 14: 7 non-rest days = Sun 13, Fri 11..Sun 06 (day 7) -> last eligible = Sat Dec 05 (strictly before day 7)
    ['Monday session (Sat before day 7 ok, exact day 7 Sun rejected)', '2026-12-14T10:00', at('2026-12-05'), at('2026-12-06'), '2026-12-05'],
    // Thu Dec 17: 7 non-rest days = Wed 16, Tue 15, Mon 14, Sun 13, (Sat 12 skip), Fri 11, Thu 10, Wed 09 (day 7) -> last eligible = Tue Dec 08 (day 8)
    ['Thursday session (day 8 Tue ok, exact day 7 Wed rejected)', '2026-12-17T10:00', at('2026-12-08', '23:00'), at('2026-12-09', '09:00'), '2026-12-08'],
    // Tue Dec 15: 7 non-rest days = Mon 14, Sun 13, (Sat 12 skip), Fri 11, Thu 10, Wed 09, Tue 08, Mon 07 (day 7) -> last eligible = Sun Dec 06
    ['Tuesday session (Sun day 8 ok, Mon day 7 rejected)', '2026-12-15T10:00', at('2026-12-06'), at('2026-12-07'), '2026-12-06'],
  ] as const)('strict > 7 non-rest days leisure cutoff (Clause 4.3, %s)', (_label, sessionDateTime, inTime, tooLate, deadline) => {
    const ok = flight({ sessionDateTime, requestedAt: inTime });
    expect(ok.outcome).toBe('full_refund_possible');
    expect(ok.clauses).toEqual(['4.3', '4.10', '4.23', '4.12']);
    expect(ok.facts.fullRefundDeadline).toBe(deadline);
    const late = flight({ sessionDateTime, requestedAt: tooLate });
    expect(late.outcome).toBe('reschedule_free');
    expect(late.clauses).toEqual(['4.12', '4.3']);
    expect(late.refundBlockers).toEqual(['within_7_non_rest_days']);
  });

  it.each([
    // Thu Dec 17: 2 non-rest days before = Wed 16 (1), Tue 15 (2) -> Tue Dec 15 eligible, Wed Dec 16 blocked
    ['Thursday PRO session', '2026-12-17T10:00', at('2026-12-15', '18:00'), at('2026-12-16', '09:00'), '2026-12-15'],
    // Mon Dec 14: Sun 13 (1), Sat 12 skipped, Fri 11 (2) -> Fri Dec 11 eligible, Sat Dec 12 blocked
    ['Monday PRO session (counts Friday, skips Saturday)', '2026-12-14T10:00', at('2026-12-11', '12:00'), at('2026-12-12', '09:00'), '2026-12-11'],
    // Sun Dec 13: Sat 12 skipped, Fri 11 (1), Thu 10 (2) -> Thu Dec 10 eligible, Fri Dec 11 blocked
    ['Sunday PRO session', '2026-12-13T10:00', at('2026-12-10', '20:00'), at('2026-12-11', '09:00'), '2026-12-10'],
  ] as const)('PRO 2 non-rest days cutoff (Clause 4.5, %s)', (_label, sessionDateTime, inTime, tooLate, deadline) => {
    const ok = flight({ productKind: 'pro_flight', orderDate: '2026-12-05', sessionDateTime, requestedAt: inTime });
    expect(ok.outcome).toBe('full_refund_possible');
    expect(ok.clauses).toEqual(['4.5', '4.10', '4.23', '4.12']);
    expect(ok.amounts).toEqual({ cancellationFeePercent: 5, cancellationFeeCapIls: 100 });
    expect(ok.facts.fullRefundDeadline).toBe(deadline);
    const late = flight({ productKind: 'pro_flight', orderDate: '2026-12-05', sessionDateTime, requestedAt: tooLate });
    expect(late.outcome).toBe('reschedule_free');
    expect(late.clauses).toEqual(['4.12', '4.5']);
    expect(late.refundBlockers).toEqual(['less_than_2_business_days']);
  });

  it('presents Clause 4.10 fee wording (never misleading "full refund") and aligned English "7 or fewer" blocker across all 7 locales', () => {
    const eligible = flight({ requestedAt: at('2026-12-07') });
    const blocked = flight({ requestedAt: at('2026-12-09') });
    const scenarios = [
      eligible,
      blocked,
      flight({ requestedAt: at('2026-12-16'), sessionDateTime: '2026-12-31T10:00' }), // order_older_than_14_days
      flight({ orderDate: '2026-12-08', sessionDateTime: '2026-12-09T10:00', requestedAt: at('2026-12-08', '10:01') }), // reschedule_fee
      flight({ requestedAt: at('2026-12-09', '08:00'), sessionDateTime: '2026-12-09T18:00' }), // no_refund_window
      flight({ requestedAt: at('2026-12-07'), reason: 'centre_fault', sessionDateTime: '2026-12-09T18:00' }), // centre_fault_review
      evaluateRefundEligibility({ productKind: 'subscription', reason: 'subscription', requestedAt: at('2026-12-07') }), // subscription_prorata
      evaluateRefundEligibility({ productKind: 'voucher', reason: 'gift_voucher', orderDate: '2026-12-01', requestedAt: at('2026-12-20') }), // manual: voucher
      flight({ requestedAt: at('2026-12-07'), reason: 'duplicate_payment' }), // manual: duplicate
      flight({ requestedAt: at('2026-12-07'), sessionDateTime: undefined }), // manual: noDate
      flight({ requestedAt: at('2026-12-12'), sessionDateTime: '2026-12-09T18:00', reason: 'other' }), // manual: sessionOver
    ];
    const STALE_PRE_2026_12_CLAUSES = /\b(?:4\.6|6\.4|7\.8|14\.2)\b/;
    const UNREPLACED_TOKEN = /\{[a-zA-Z0-9_]+\}/;

    for (const language of ALL_LANGUAGES) {
      const copy = refundCopyFor(language);
      const formattedDate = formatSessionDate(language, '2026-12-17');
      const formattedInstant = formatInstantInIsrael(language, '2026-12-16T08:00:00.000Z');
      expect(formattedDate, `${language}.formatSessionDate`).toContain('2026');
      expect(formattedInstant, `${language}.formatInstantInIsrael`).toContain('10:00');
      expect(EASTERN_ARABIC_DIGITS_RE.test(`${formattedDate} ${formattedInstant}`), language).toBe(false);

      const okView = describeEvaluation(eligible, copy, language);
      const deadlineLine = okView.details.at(-1) ?? '';
      expect(deadlineLine, language).toMatch(/5\s*%/);
      expect(deadlineLine, language).toContain('100');
      expect(deadlineLine, language).not.toMatch(/full refund|החזר מלא|полного возврата|remboursement intégral|الاسترداد الكامل|reembolso total|volle Erstattung/i);
      const blockedView = describeEvaluation(blocked, copy, language);
      expect(blockedView.blockers).toHaveLength(1);
      if (language === 'en') expect(blockedView.blockers[0]).toContain('7 or fewer');

      for (const evaluation of scenarios) {
        const view = describeEvaluation(evaluation, copy, language);
        const text = [
          view.headline,
          view.body,
          ...view.blockers,
          ...view.details,
          view.clauses ?? '',
          view.nudge?.title ?? '',
          view.nudge?.body ?? '',
        ].join(' ');
        expect(text.trim(), `${language}:${evaluation.outcome}`).not.toBe('');
        expect(text, `${language}:${evaluation.outcome} token leak`).not.toMatch(UNREPLACED_TOKEN);
        expect(EASTERN_ARABIC_DIGITS_RE.test(text), `${language}:${evaluation.outcome} digits`).toBe(false);
        expect(text, `${language}:${evaluation.outcome} stale clause`).not.toMatch(STALE_PRE_2026_12_CLAUSES);
      }
    }
  });

  it('handles session day, exact start, no-show, past "other", bare/offset/Date inputs, missing dates, and illness', () => {
    expect(flight({ requestedAt: at('2026-12-09', '08:00'), sessionDateTime: '2026-12-09T18:00' })).toMatchObject({
      outcome: 'no_refund_window', clauses: ['4.16', '4.7', '4.8', '4.13'], alsoPossible: ['reschedule_fee'],
      amounts: { rescheduleFeeIls: 150 }, facts: { sessionIsToday: true },
    });

    const noShow = flight({ requestedAt: at('2026-12-09', '19:00'), sessionDateTime: '2026-12-09T18:00' });
    expect(noShow).toMatchObject({ outcome: 'no_refund_window', alsoPossible: [] });
    expect(noShow.staff.flags).toContain('session_passed');

    expect(flight({ requestedAt: at('2026-12-09', '18:00'), sessionDateTime: '2026-12-09T18:00' })).toMatchObject({
      outcome: 'no_refund_window', facts: { sessionStarted: true },
    });

    expect(flight({ requestedAt: at('2026-12-12'), sessionDateTime: '2026-12-09T18:00', reason: 'other' })).toMatchObject({
      outcome: 'manual_review', clauses: ['4.16', '4.7', '4.8'], coverage: 'partial',
    });

    const bare = flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-17' });
    expect(bare.facts).toMatchObject({ sessionDate: '2026-12-17', sessionTime: '09:00', sessionTimeAssumed: true });
    expect(bare.staff.flags).toContain('session_time_assumed');

    const fromOffset = flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-17T08:00:00.000Z' });
    const fromDate = flight({ requestedAt: at('2026-12-07'), sessionDateTime: new Date('2026-12-17T08:00:00Z') });
    expect(fromOffset.facts).toMatchObject({ sessionDate: '2026-12-17', sessionTime: '10:00', sessionTimeAssumed: false });
    expect(fromDate.facts.sessionInstant).toBe(fromOffset.facts.sessionInstant);

    const unknownOrder = flight({ requestedAt: at('2026-12-07'), orderDate: null });
    expect(unknownOrder.outcome).toBe('full_refund_possible');
    expect(unknownOrder.facts.orderWithinRefundWindow).toBeNull();
    expect(unknownOrder.staff.flags).toContain('order_date_unknown');

    for (const sessionDateTime of [undefined, null, '', 'tomorrow', '2026-02-30']) {
      const missing = flight({ requestedAt: at('2026-12-07'), sessionDateTime });
      expect(missing.outcome).toBe('manual_review');
      expect(missing.staff.flags).toContain('session_date_missing');
    }

    const illness = flight({ requestedAt: at('2026-12-07'), reason: 'illness' });
    expect(illness.outcome).toBe('full_refund_possible');
    expect(illness.staff.flags).toContain('illness');
  });
});

describe('other products, staff priority, input handling & invariants', () => {
  it('routes centre faults, subscriptions, gift vouchers, and duplicate payments accurately', () => {
    for (const requestedAt of [at('2026-12-07'), at('2026-12-09', '19:00')]) {
      expect(flight({ requestedAt, reason: 'centre_fault', sessionDateTime: '2026-12-09T18:00' })).toMatchObject({
        outcome: 'centre_fault_review', clauses: ['4.11', '13.4'], amounts: { refundPercent: 100 },
      });
    }

    const subKnown = evaluateRefundEligibility({
      productKind: 'subscription', reason: 'subscription', requestedAt: at('2026-12-07'),
      subscription: { paidIls: 4_000, usedSessions: { 60: 1, 90: 1 } },
    });
    expect(subKnown).toMatchObject({
      outcome: 'subscription_prorata',
      clauses: ['7.3', '7.4', '7.5', '7.7'],
      amounts: { subscription: { usedValueIls: 1_540, refundIls: 2_460 } },
    });
    expect(subKnown.staff.flags).toContain('subscription_check_used_sessions');

    const subUnknown = evaluateRefundEligibility({ productKind: 'subscription', reason: 'subscription', requestedAt: at('2026-12-07') });
    expect(subUnknown).toMatchObject({ outcome: 'subscription_prorata', clauses: ['7.3', '7.4', '7.5', '7.7'], amounts: {} });
    expect(subUnknown.staff.flags).toContain('subscription_check_used_sessions');

    const voucher = evaluateRefundEligibility({ productKind: 'voucher', reason: 'gift_voucher', orderDate: '2026-12-01', requestedAt: at('2026-12-20') });
    expect(voucher).toMatchObject({
      outcome: 'voucher_valid_no_refund',
      coverage: 'explicit',
      clauses: ['4.2', '6.3', '6.7'],
      refundBlockers: ['order_older_than_14_days'],
      facts: { orderWithinRefundWindow: false },
    });

    const dup = flight({ requestedAt: at('2026-12-07'), reason: 'duplicate_payment' });
    expect(dup).toMatchObject({ outcome: 'manual_review', clauses: ['4.24', '17.5'], coverage: 'explicit', staff: { priority: 'high' } });
    expect(dup.staff.flags).toContain('duplicate_charge');
  });

  it.each<[string, Parameters<typeof flight>[0], string, string?]>([
    ['within 48h', { requestedAt: at('2026-12-08', '09:00'), sessionDateTime: '2026-12-09T18:00' }, 'urgent', 'session_within_48h'],
    ['ordinary upcoming', { requestedAt: at('2026-12-07') }, 'normal', undefined],
    ['past session', { requestedAt: at('2026-12-10'), sessionDateTime: '2026-12-09T18:00' }, 'low', undefined],
    ['centre fault general', { requestedAt: at('2026-12-07'), reason: 'centre_fault' }, 'high', undefined],
    ['centre fault after', { requestedAt: at('2026-12-10'), sessionDateTime: '2026-12-09T18:00', reason: 'centre_fault' }, 'high', undefined],
    ['centre fault before', { requestedAt: at('2026-12-09', '08:00'), sessionDateTime: '2026-12-09T18:00', reason: 'centre_fault' }, 'urgent', undefined],
  ])('staff priority (%s) -> %s', (_label, input, priority, flag) => {
    const res = flight(input);
    expect(res.staff.priority).toBe(priority);
    if (flag) expect(res.staff.flags).toContain(flag);
  });

  it('rejects invalid request moments, is deterministic, and satisfies invariants over 400 random requests', () => {
    expect(() => flight({ requestedAt: new Date('nope') })).toThrow(RangeError);
    expect(flight({ requestedAt: at('2026-12-07') })).toEqual(flight({ requestedAt: at('2026-12-07') }));

    const minutes = fc.integer({ min: 0, max: 60 * 24 * 40 });
    const base = Date.parse('2026-12-01T00:00:00+02:00');
    fc.assert(
      fc.property(minutes, minutes, (reqMin, sesMin) => {
        const res = evaluateRefundEligibility({
          productKind: 'flight', reason: 'change_of_plans', orderDate: '2026-12-01',
          sessionDateTime: new Date(base + sesMin * 60_000), requestedAt: new Date(base + reqMin * 60_000),
        });
        expect(res.needsStaffConfirmation).toBe(true);
        if (res.outcome === 'full_refund_possible') {
          expect(res.facts.hoursUntilSession as number).toBeGreaterThanOrEqual(24);
          expect(res.facts.sessionIsToday).toBe(false);
          expect(res.facts.sessionStarted).toBe(false);
          expect(res.facts.daysSinceOrder as number).toBeLessThanOrEqual(14);
        }
        const h = res.facts.hoursUntilSession;
        if (h !== null && h > 0 && h < 24) expect(['reschedule_fee', 'no_refund_window']).toContain(res.outcome);
        if (h !== null && h >= 24 && res.outcome === 'reschedule_fee') throw new Error('>= 24h must never cost fee');
      }),
      { numRuns: 400 }
    );
  });
});

describe('refund service and notification hygiene', () => {
  beforeEach(resetRefundRequestsForTests);
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it('rejects concurrent pending retries with 409/RefundInProgressError, avoids unverified acks, and cleans up on failure', async () => {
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
    const conflict = await POST(
      new Request('https://simdream.co.il/api/refund-requests', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://simdream.co.il', 'x-forwarded-for': '203.0.113.44' },
        body: JSON.stringify(submission),
      })
    );
    expect(conflict.status).toBe(409);
    expect(conflict.headers.get('cache-control')).toBe('no-store');
    expect(conflict.headers.get('retry-after')).toBe('5');
    expect(await conflict.json()).toEqual({ error: 'This refund request is already being processed. Please wait a moment and try again.' });

    releaseStaffMail(false);
    await expect(first).rejects.toThrow('Email delivery is unavailable');

    staffSpy.mockResolvedValueOnce(undefined);
    const r1 = await submitRefundRequest(submission, new Date(now.getTime() + 5_000));
    expect(staffSpy).toHaveBeenCalledTimes(2);
    expect(r1).toMatchObject({ duplicate: false, acknowledged: false });

    const r2 = await submitRefundRequest(submission, new Date(now.getTime() + 6_000));
    expect(r2).toMatchObject({ reference: r1.reference, duplicate: true, acknowledged: false });

    const retrySub = makeSubmission({ clientRequestId: '22222222-2222-4222-8222-222222222222' });
    staffSpy.mockRejectedValueOnce(new Error('transient smtp error')).mockResolvedValueOnce(undefined);
    await expect(submitRefundRequest(retrySub, new Date('2026-12-03T10:05:00Z'))).rejects.toThrow('Email delivery is unavailable');
    expect(await submitRefundRequest(retrySub, new Date('2026-12-03T10:05:05Z'))).toMatchObject({ duplicate: false, acknowledged: false });
  });

  it('fails closed with 503 on rate-limiter error, enforces lookup ceilings without 3x fallback, and isolates receipts by email/orderReference', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(rateLimit, 'consumeRateLimit').mockRejectedValueOnce(new Error('limiter backend down'));
    const res = await throttleRequest(
      new Request('https://simdream.co.il/api/refund-requests', { headers: { 'x-forwarded-for': '203.0.113.77' } }),
      'refund-submit-ip',
      {
        tooManyMessage: 'Too many requests. Please wait and try again.',
        unavailableMessage: 'Refund requests are temporarily unavailable. Please try again shortly.',
        errorLogLabel: 'Refund request rate limiter failed.',
        sequential: true,
      }
    );
    expect(res?.status).toBe(503);
    expect(res?.headers.get('cache-control')).toBe('no-store');
    expect(await res?.json()).toEqual({ error: 'Refund requests are temporarily unavailable. Please try again shortly.' });
    expect(errorSpy).toHaveBeenCalledWith('Refund request rate limiter failed.');

    // Unknown-client lookup must stay capped at 20/hr (never widened to 60/hr) and per-order at 10/hr.
    rateLimit.resetInMemoryRateLimitsForTests();
    for (let i = 0; i < 20; i += 1) {
      const blocked = await throttleRequest(
        new Request('https://simdream.co.il/api/refund-requests/lookup', { method: 'POST' }),
        'refund-lookup-ip',
        { extraRules: [scopeRule('refund-lookup-order', `100${i}`)], sequential: true }
      );
      expect(blocked).toBeNull();
    }
    const lookup21 = await throttleRequest(
      new Request('https://simdream.co.il/api/refund-requests/lookup', { method: 'POST' }),
      'refund-lookup-ip',
      { extraRules: [scopeRule('refund-lookup-order', '99999')], sequential: true }
    );
    expect(lookup21?.status).toBe(429);

    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(true);
    const staffSpy = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockResolvedValue(undefined);
    const base = makeSubmission({ clientRequestId: '33333333-3333-4333-8333-333333333333' });
    const a = await submitRefundRequest(base, new Date('2026-12-03T10:00:00Z'));
    const b = await submitRefundRequest({ ...base, email: 'other@example.com' }, new Date('2026-12-03T10:00:05Z'));
    const c = await submitRefundRequest({ ...base, orderReference: 'SD-737-ORDER999' }, new Date('2026-12-03T10:00:10Z'));
    expect([a.duplicate, b.duplicate, c.duplicate]).toEqual([false, false, false]);
    expect(new Set([a.reference, b.reference, c.reference]).size).toBe(3);
    expect(staffSpy).toHaveBeenCalledTimes(3);
  });

  it('overwrites client-supplied sessionDate/paidIls from verified Wix order, records discrepancy flag, and falls back non-blockingly when lookup throws', async () => {
    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(true);
    const staffSpy = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockResolvedValue(undefined);
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    const lookupSpy = vi
      .spyOn(wixOrderLookup, 'lookupWixOrderForRefund')
      .mockResolvedValueOnce({
        status: 'matched',
        orderNumber: '10042',
        orderDate: '2026-12-01',
        paidIls: 690,
        alreadyRefundedIls: 0,
        alreadyCanceled: false,
        detectedProductKind: 'flight',
        sessionDate: '2026-12-05',
        sessionTime: '14:00',
      })
      .mockRejectedValueOnce(new Error('Wix upstream timeout'));

    const receipt = await submitRefundRequest(
      makeSubmission({
        clientRequestId: '44444444-4444-4444-8444-444444444444',
        orderReference: '#10042',
        orderDate: '2026-12-01',
        // Client tries to spoof a far-future session date and inflated paidIls:
        paidIls: 9_999,
        sessionDate: '2026-12-30',
        sessionTime: '18:00',
      }),
      at('2026-12-03', '10:00')
    );

    expect(lookupSpy).toHaveBeenCalledWith('#10042', '2026-12-01', 'aviad@example.com');
    // Server-authoritative sessionDate (2026-12-05, within 7 non-rest days) & paidIls (690) override spoofed values:
    expect(receipt.evaluation.outcome).toBe('reschedule_free');
    const verifiedHtml = String(staffSpy.mock.calls[0]?.[0]?.html ?? '');
    expect(verifiedHtml).toContain('2026-12-05 14:00');
    expect(verifiedHtml).toContain('₪690');
    expect(verifiedHtml).not.toContain('9,999');
    expect(verifiedHtml).toContain('session_date_overridden_from_order');
    expect(verifiedHtml).not.toContain('order_not_verified');

    // Non-blocking fallback when lookup throws (Clauses 4.21–4.22): submission still succeeds as unverified
    const fallbackReceipt = await submitRefundRequest(
      makeSubmission({
        clientRequestId: '55555555-5555-4555-8555-555555555555',
        orderReference: '#10043',
        orderDate: '2026-12-01',
        paidIls: 690,
        sessionDate: '2026-12-20',
        sessionTime: '14:00',
      }),
      at('2026-12-03', '10:00')
    );
    expect(fallbackReceipt.evaluation.outcome).toBe('full_refund_possible');
    expect(fallbackReceipt.evaluation.estimatedNetRefundIls).toBe(655.5);
    const fallbackHtml = String(staffSpy.mock.calls[1]?.[0]?.html ?? '');
    expect(fallbackHtml).toContain('order_not_verified');
  });

  it('enforces server-authoritative detectedProductKind & subscription spec, preserves voucher_booking, and strips §14C1 on in_person orders', async () => {
    vi.spyOn(sendgridTransport, 'isSendgridConfiguredNow').mockReturnValue(true);
    const staffSpy = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockResolvedValue(undefined);
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    vi.spyOn(wixOrderLookup, 'lookupWixOrderForRefund')
      .mockResolvedValueOnce({
        status: 'matched',
        orderNumber: '10080',
        orderDate: '2026-12-01',
        paidIls: 690,
        alreadyRefundedIls: 0,
        alreadyCanceled: false,
        detectedProductKind: 'flight',
        sessionDate: '2026-12-10',
        sessionTime: '14:00',
      })
      .mockResolvedValueOnce({
        status: 'matched',
        orderNumber: '10081',
        orderDate: '2026-12-01',
        paidIls: 4165,
        alreadyRefundedIls: 0,
        alreadyCanceled: false,
        detectedProductKind: 'subscription',
        detectedSubscriptionAudience: 'pro',
        detectedSubscriptionMinutes: 60,
        sessionDate: null,
        sessionTime: null,
      })
      .mockResolvedValueOnce({
        status: 'matched',
        orderNumber: '10082',
        orderDate: '2026-12-01',
        paidIls: 690,
        alreadyRefundedIls: 0,
        alreadyCanceled: false,
        detectedProductKind: 'flight',
        sessionDate: '2026-12-10',
        sessionTime: '14:00',
      })
      .mockResolvedValueOnce({
        status: 'matched',
        orderNumber: '10083',
        orderDate: '2026-12-01',
        paidIls: 690,
        alreadyRefundedIls: 0,
        alreadyCanceled: false,
        detectedProductKind: 'voucher',
        sessionDate: null,
        sessionTime: null,
      });

    // 1) Matched leisure flight overrides spoofed pro_flight (5 non-rest days before session -> leisure 7d blocks cash refund)
    const spoofedPro = await submitRefundRequest(
      makeSubmission({
        clientRequestId: '66666666-6666-4666-8666-666666666666',
        productKind: 'pro_flight',
        orderReference: '#10080',
        orderDate: '2026-12-01',
        paidIls: 950,
        sessionDate: '2026-12-10',
        sessionTime: '14:00',
      }),
      at('2026-12-04', '10:00')
    );
    expect(spoofedPro.evaluation.outcome).toBe('reschedule_free');
    const spoofedProHtml = String(staffSpy.mock.calls[0]?.[0]?.html ?? '');
    expect(spoofedProHtml).toContain('order_product_kind_mismatch');
    expect(spoofedProHtml).toMatch(/Product<\/td><td[^>]*>flight<\/td>/);

    // 2) Matched PRO 60m subscription overrides spoofed consumer 30m in pro-rata math (4165 - 2*950 = 2265)
    const spoofedSub = await submitRefundRequest(
      makeSubmission({
        clientRequestId: '77777777-7777-4777-8777-777777777777',
        productKind: 'subscription',
        reason: 'subscription',
        orderReference: '#10081',
        orderDate: '2026-12-01',
        paidIls: 4165,
        sessionDate: undefined,
        sessionTime: undefined,
        subscription: { audience: 'consumer', sessionMinutes: 30, usedSessionsCount: 2 },
      }),
      at('2026-12-04', '10:00')
    );
    expect(spoofedSub.evaluation.outcome).toBe('subscription_prorata');
    expect(spoofedSub.evaluation.estimatedNetRefundIls).toBe(2265);
    const spoofedSubHtml = String(staffSpy.mock.calls[1]?.[0]?.html ?? '');
    expect(spoofedSubHtml).toContain('PRO · 60m · 2 used');
    expect(spoofedSubHtml).toContain('order_product_kind_mismatch');
    expect(spoofedSubHtml).toContain('subscription_check_used_sessions');

    // 3) voucher_booking stays voucher_booking when matched order is a flight, while flagging mismatch for staff
    const voucherBooking = await submitRefundRequest(
      makeSubmission({
        clientRequestId: '88888888-8888-4888-8888-888888888888',
        productKind: 'voucher_booking',
        reason: 'change_of_plans',
        orderReference: '#10082',
        orderDate: '2026-12-01',
        sessionDate: '2026-12-10',
        sessionTime: '14:00',
      }),
      at('2026-12-04', '10:00')
    );
    expect(voucherBooking.evaluation.outcome).toBe('voucher_booking_restore');
    const voucherBookingHtml = String(staffSpy.mock.calls[2]?.[0]?.html ?? '');
    expect(voucherBookingHtml).toMatch(/Product<\/td><td[^>]*>voucher_booking<\/td>/);
    expect(voucherBookingHtml).toContain('order_product_kind_mismatch');

    // 3b) voucher_booking + reason 'gift_voucher' matched against a Wix 'voucher' order stays voucher_booking
    // and respects the booked session date (tomorrow -> within 7 non-rest days -> NOT full_refund_possible)
    const bookedVoucherCashReq = await submitRefundRequest(
      makeSubmission({
        clientRequestId: '88888888-8888-4888-8888-888888888889',
        productKind: 'voucher_booking',
        reason: 'gift_voucher',
        orderReference: '#10083',
        orderDate: '2026-12-01',
        sessionDate: '2026-12-05',
        sessionTime: '14:00',
      }),
      at('2026-12-04', '10:00')
    );
    expect(bookedVoucherCashReq.evaluation.outcome).toBe('voucher_booking_restore');
    expect(bookedVoucherCashReq.evaluation.outcome).not.toBe('full_refund_possible');
    const bookedVoucherHtml = String(staffSpy.mock.calls[3]?.[0]?.html ?? '');
    expect(bookedVoucherHtml).toMatch(/Product<\/td><td[^>]*>voucher_booking<\/td>/);
    expect(bookedVoucherHtml).toContain('order_product_kind_mismatch');

    // 4) in_person + extendedConsumerRight: true must NEVER emit protected_consumer_14c1 or "Yes" in staff email
    await submitRefundRequest(
      makeSubmission({
        clientRequestId: '99999999-9999-4999-8999-999999999999',
        purchaseChannel: 'in_person',
        extendedConsumerRight: true,
        orderReference: 'INPERSON-42',
        orderDate: '2026-12-01',
        sessionDate: '2026-12-24',
        sessionTime: '14:00',
      }),
      at('2026-12-04', '10:00')
    );
    const inPersonHtml = String(staffSpy.mock.calls[4]?.[0]?.html ?? '');
    expect(inPersonHtml).not.toContain('protected_consumer_14c1');
    expect(inPersonHtml).not.toContain('Yes — verify certificate');
    expect(inPersonHtml).toMatch(/Protected consumer \(§14C1\)<\/td><td[^>]*>No<\/td>/);
  });

  it('rejects a concurrent submit with RefundInProgressError while Wix lookup is in flight and sends only one staff email', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key');
    vi.spyOn(managedAppAuth, 'getManagedWixAppCredentials').mockReturnValue({ ...MANAGED_WIX_TEST_CREDS });
    const staffSpy = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockResolvedValue(undefined);

    let resolveLookup!: (value: Awaited<ReturnType<typeof wixOrderLookup.lookupWixOrderForRefund>>) => void;
    const lookupSpy = vi.spyOn(wixOrderLookup, 'lookupWixOrderForRefund').mockImplementation(
      () => new Promise((resolve) => { resolveLookup = resolve; })
    );

    const payload = makeSubmission({
      clientRequestId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      orderReference: '#10099',
      orderDate: '2026-12-01',
      sessionDate: '2026-12-20',
      sessionTime: '14:00',
    });

    const first = submitRefundRequest(payload, at('2026-12-04', '10:00'));
    // Wait until the first request has registered its pending entry and entered lookupWixOrderForRefund.
    await vi.waitFor(() => expect(lookupSpy).toHaveBeenCalledTimes(1));

    await expect(submitRefundRequest(payload, at('2026-12-04', '10:00'))).rejects.toBeInstanceOf(RefundInProgressError);

    resolveLookup({
      status: 'matched',
      orderNumber: '10099',
      orderDate: '2026-12-01',
      paidIls: 690,
      alreadyRefundedIls: 0,
      alreadyCanceled: false,
      detectedProductKind: 'flight',
      sessionDate: '2026-12-20',
      sessionTime: '14:00',
    });
    const receipt = await first;
    expect(receipt.duplicate).toBe(false);
    expect(staffSpy).toHaveBeenCalledTimes(1);

    // A subsequent retry with the same clientRequestId returns the completed duplicate receipt without resending mail.
    const dup = await submitRefundRequest(payload, at('2026-12-04', '10:01'));
    expect(dup.duplicate).toBe(true);
    expect(dup.reference).toBe(receipt.reference);
    expect(staffSpy).toHaveBeenCalledTimes(1);
  });
});

describe('Israel wall-clock, business days, subscription refund & policy constants', () => {
  it('handles Israel winter/summer clock, DST boundaries, quarter-hour round-trips, and calendar arithmetic', () => {
    for (const [iso, expectedDate, expectedTime] of [
      ['2026-12-07T22:30:00Z', '2026-12-08', '00:30'],
      ['2026-07-07T20:59:00Z', '2026-07-07', '23:59'],
      ['2026-07-07T21:00:00Z', '2026-07-08', '00:00'],
    ] as const) {
      expect(israelDateOf(new Date(iso))).toBe(expectedDate);
      expect(israelTimeOf(new Date(iso))).toBe(expectedTime);
    }

    for (const [date, time, expectedIso] of [
      ['2026-12-10', '10:00', '2026-12-10T08:00:00.000Z'],
      ['2026-07-10', '10:00', '2026-07-10T07:00:00.000Z'],
      ['2026-10-24', '12:00', '2026-10-24T09:00:00.000Z'],
      ['2026-10-25', '12:00', '2026-10-25T10:00:00.000Z'],
      ['2026-03-26', '12:00', '2026-03-26T10:00:00.000Z'],
      ['2026-03-27', '12:00', '2026-03-27T09:00:00.000Z'],
    ] as const) {
      expect(israelLocalToInstant(date, time).toISOString()).toBe(expectedIso);
    }

    for (let m = 0; m < 24 * 60; m += 15) {
      const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      expect(israelTimeOf(israelLocalToInstant('2026-12-10', time))).toBe(time);
      expect(israelTimeOf(israelLocalToInstant('2026-07-10', time))).toBe(time);
    }

    expect(calendarDaysBetween('2026-12-01', '2026-12-15')).toBe(14);
    expect(calendarDaysBetween('2026-12-15', '2026-12-01')).toBe(-14);
    expect(calendarDaysBetween('2026-10-20', '2026-10-30')).toBe(10);
    expect(shiftCalendarDate('2026-12-30', 3)).toBe('2027-01-02');
    expect(shiftCalendarDate('2026-03-01', -1)).toBe('2026-02-28');
    expect([weekdayOf('2026-12-06'), weekdayOf('2026-12-11')]).toEqual([0, 5]);
    expect(['2026-12-31', '2026-02-29', '2026-13-01', '12/31/2026'].map(isCalendarDate)).toEqual([true, false, false, false]);
  });

  it('treats Sun–Fri as statutory non-rest days (Saturday skipped) and counts back accurately', () => {
    // 2026-12-06..12 = Sun, Mon, Tue, Wed, Thu, Fri (non-rest), Sat (rest)
    expect(['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map(isIsraelNonRestDay))
      .toEqual([true, true, true, true, true, true, false]);
    for (const [date, days, expected] of [
      ['2026-12-10', 2, '2026-12-08'], ['2026-12-14', 2, '2026-12-11'], ['2026-12-13', 2, '2026-12-10'],
      ['2026-12-12', 2, '2026-12-10'], ['2026-12-11', 2, '2026-12-09'], ['2026-12-08', 2, '2026-12-06'],
      ['2026-12-10', 0, '2026-12-10'],
    ] as const) {
      expect(subtractIsraelNonRestDays(date, days)).toBe(expected);
    }

    // Native Intl Hebrew calendar matches 100% of the 45 statutory dates across all 1,826 days of 2026–2030 + 2031/2032.
    const expected2026To2030 = [
      '2026-04-02', '2026-04-08', '2026-04-22', '2026-05-22', '2026-09-12', '2026-09-13', '2026-09-21', '2026-09-26', '2026-10-03',
      '2027-04-22', '2027-04-28', '2027-05-12', '2027-06-11', '2027-10-02', '2027-10-03', '2027-10-11', '2027-10-16', '2027-10-23',
      '2028-04-11', '2028-04-17', '2028-05-02', '2028-05-31', '2028-09-21', '2028-09-22', '2028-09-30', '2028-10-05', '2028-10-12',
      '2029-03-31', '2029-04-06', '2029-04-19', '2029-05-20', '2029-09-10', '2029-09-11', '2029-09-19', '2029-09-24', '2029-10-01',
      '2030-04-18', '2030-04-24', '2030-05-08', '2030-06-07', '2030-09-28', '2030-09-29', '2030-10-07', '2030-10-12', '2030-10-19',
    ];
    const actual2026To2030: string[] = [];
    for (let cursor = '2026-01-01'; cursor <= '2030-12-31'; cursor = shiftCalendarDate(cursor, 1)) {
      if (isIsraelStatutoryHoliday(cursor)) actual2026To2030.push(cursor);
    }
    expect(actual2026To2030).toEqual(expected2026To2030);

    // 2031 & 2032 (beyond the former 2026–2030 table, including Sat 5 Iyar → Thu 3 Iyar in 2032)
    expect(isIsraelStatutoryHoliday('2031-04-08')).toBe(true); // Pesach I
    expect(isIsraelStatutoryHoliday('2031-04-29')).toBe(true); // Yom HaAtzmaut (Tue 6 Iyar, deferred from Mon)
    expect(isIsraelStatutoryHoliday('2031-09-27')).toBe(true); // Yom Kippur
    expect(isIsraelStatutoryHoliday('2032-04-15')).toBe(true); // Yom HaAtzmaut (Thu 3 Iyar, advanced from Sat)
    expect(isIsraelStatutoryHoliday('2032-04-17')).toBe(false); // Sat 5 Iyar is not Yom HaAtzmaut
  });

  it.each<[Parameters<typeof computeSubscriptionRefund>[0], ReturnType<typeof computeSubscriptionRefund>]>([
    [{ paidIls: 4_000, usedSessions: { 60: 2, 90: 1 } }, { usedValueIls: 2_230, refundIls: 1_770 }],
    [{ paidIls: 2_000, usedSessions: { 30: 1 } }, { usedValueIls: 450, refundIls: 1_550 }],
    [{ paidIls: 1_000, usedSessions: {} }, { usedValueIls: 0, refundIls: 1_000 }],
    [{ paidIls: 500, usedSessions: { 90: 1 } }, { usedValueIls: 850, refundIls: 0 }],
    [{ paidIls: 5_000, usedSessions: { 60: 1, 90: 1 }, audience: 'pro' }, { usedValueIls: 2_235, refundIls: 2_765 }],
    [{ paidIls: 3_500, usedSessions: { 90: 2 }, packageId: 'pkg-pro-interview-3x90' }, { usedValueIls: 2_570, refundIls: 930 }],
    [{ paidIls: 2_000, usedSessions: { 30: 1 }, audience: 'pro' }, null],
    [undefined, null],
    [{ usedSessions: { 60: 1 } }, null],
    [{ paidIls: 1_000 }, null],
    [{ paidIls: -1, usedSessions: {} }, null],
    [{ paidIls: 1_000, usedSessions: { 60: -1 } }, null],
    [{ paidIls: 1_000, usedSessions: { 60: 1.5 } }, null],
  ])('computeSubscriptionRefund(%j) -> %j', (input, expected) => {
    expect(computeSubscriptionRefund(input)).toEqual(expected);
  });

  it('matches 2026.12 rules constants and 30m/60m/90m catalog prices', () => {
    expect(REFUND_POLICY.rulesPath).toBe('/rules#changes');
    expect(REFUND_POLICY.freeReschedule).toMatchObject({ clause: '4.12', minHoursBeforeSession: 24 });
    expect(REFUND_POLICY.rescheduleFee).toMatchObject({ clause: '4.13', amountIls: 150 });
    expect(REFUND_POLICY.fullRefund).toMatchObject({
      clause: '4.3',
      proClause: '4.5',
      maxDaysSinceOrder: 14,
      leisureMinNonRestDays: 7,
      minBusinessDaysBeforeSession: 2,
      cancellationFeePercent: 5,
      cancellationFeeCapIls: 100,
      extendedWindowMonths: 4,
    });
    expect(REFUND_POLICY.businessWeek.weekendDays).toEqual([6]);
    expect(REFUND_POLICY.noRefund.clause).toBe('4.16');
    expect(REFUND_POLICY.subscription.clause).toBe('7.4');
    expect(REFUND_POLICY.subscription.fullSessionPriceIls).toEqual({ 30: 450, 60: 690, 90: 850 });
    expect(REFUND_POLICY.centreFault).toEqual({ clauses: ['4.11', '13.4'], refundPercent: 100 });
    expect(REFUND_POLICY.response).toMatchObject({ clause: '4.23', days: 14, inPersonBusinessDays: 7 });

    const price = (m: number) =>
      SIMULATOR_PACKAGES.find((p) => p.durationMinutes === m && !p.id.includes('pro') && !p.id.includes('fear'))?.priceIls;
    expect(REFUND_POLICY.subscription.fullSessionPriceIls[30]).toBe(price(30));
    expect(REFUND_POLICY.subscription.fullSessionPriceIls[60]).toBe(price(60));
    expect(REFUND_POLICY.subscription.fullSessionPriceIls[90]).toBe(price(90));
  });
});

describe('the /refund page is noindex/nofollow, surfaced in Footer (§14ט(ב)(4)) & refund copy is cached', () => {
  const readRepoFile = (file: string) => readFileSync(path.join(REPO_ROOT, file), 'utf8');

  it('enforces noindex/nofollow, excludes /refund from sitemap/llms/robots/header, allows statutory Footer link, and keeps API no-store', async () => {
    expect(readRepoFile('app/(public)/refund/layout.tsx')).toMatch(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
    expect(PUBLIC_SITE_ROUTES.map((r) => r.path)).not.toContain('/refund');
    expect(sitemap().map((e) => e.url).filter((u) => /\/refund/.test(u))).toEqual([]);
    expect(buildLlmsTxt()).not.toMatch(/\/refund/);
    expect(readRepoFile('public/llms.txt')).not.toMatch(/\/refund/);

    const robotsText = JSON.stringify(robots().rules);
    expect(robotsText).not.toMatch(/refund/);
    expect(robotsText).toContain('/api');
    expect(readRepoFile('app/api/refund-requests/route.ts')).toContain("'Cache-Control': 'no-store'");

    const linkers = sourceFiles('app', 'components', 'lib')
      .map((f) => path.relative(REPO_ROOT, f))
      .filter((f) => !/^(components\/refund|lib\/refund|app\/\(public\)\/refund|app\/api\/refund-requests)\//.test(f))
      .filter((f) => /['"`]\/refund(?:['"`/?#])/.test(readRepoFile(f)));
    expect(
      linkers.filter((f) => !/^(components\/layout\/Footer\.tsx|components\/legal\/RulesContentView\.tsx|lib\/legal\/anchors\.ts)$/.test(f))
    ).toEqual([]);
    expect(linkers).toContain('components/layout/Footer.tsx');

    const he = refundCopyFor('he');
    expect(he.header.title).not.toBe(refundCopyFor('en').header.title);
    expect(loadRefundCopy.getCached('he')).toBe(he);
    expect(await loadRefundCopy('he')).toBe(he);
  });
});

describe('lib/refund/validation direct field rules', () => {
  it('validates parsePaidIls, checkPaidIls, checkName, checkSessionDate, checkSessionTime, hasSessionFields, and core validators', () => {
    // parsePaidIls & checkPaidIls
    expect(parsePaidIls('690')).toBe(690);
    expect(parsePaidIls('655.50')).toBe(655.5);
    expect(parsePaidIls(' ₪1,250.5 ')).toBe(1250.5);
    expect(parsePaidIls('0')).toBe(0);
    expect(parsePaidIls(String(REFUND_FIELD_LIMITS.maxPaidIls))).toBe(REFUND_FIELD_LIMITS.maxPaidIls);
    for (const invalid of ['', '   ', '-10', '100000.01', '12.345', 'abc', '₪']) {
      expect(parsePaidIls(invalid), `parsePaidIls(${JSON.stringify(invalid)})`).toBeNull();
    }
    expect(checkPaidIls('')).toBeNull();
    expect(checkPaidIls('   ')).toBeNull();
    expect(checkPaidIls('₪690.50')).toBeNull();
    expect(checkPaidIls('abc')).toBe('invalid');
    expect(checkPaidIls('100001')).toBe('invalid');

    // checkName
    expect(checkName('')).toBe('required');
    expect(checkName('   ')).toBe('required');
    expect(checkName('Dana Levi')).toBeNull();
    expect(checkName('a'.repeat(REFUND_FIELD_LIMITS.nameMax))).toBeNull();
    expect(checkName('a'.repeat(REFUND_FIELD_LIMITS.nameMax + 1))).toBe('invalid');

    // checkSessionDate / checkOrderDate
    expect(checkSessionDate('')).toBeNull();
    expect(checkSessionDate('   ')).toBeNull();
    expect(checkSessionDate('2026-12-17')).toBeNull();
    expect(checkOrderDate('2026-12-01')).toBeNull();
    expect(checkSessionDate('2026-02-30')).toBe('invalid');
    expect(checkSessionDate('not-a-date')).toBe('invalid');

    // checkSessionTime
    expect(checkSessionTime('')).toBeNull();
    expect(checkSessionTime('   ')).toBeNull();
    for (const validTime of ['00:00', '09:30', '14:45', '23:59']) {
      expect(checkSessionTime(validTime), validTime).toBeNull();
    }
    for (const badTime of ['24:00', '9:00', '12:60', 'noon']) {
      expect(checkSessionTime(badTime), badTime).toBe('invalid');
    }

    // hasSessionFields & reasonFitsProduct
    expect(hasSessionFields('flight')).toBe(true);
    expect(hasSessionFields('pro_flight')).toBe(true);
    expect(hasSessionFields('voucher_booking')).toBe(true);
    expect(hasSessionFields('voucher')).toBe(false);
    expect(hasSessionFields('subscription')).toBe(false);
    expect(reasonFitsProduct('voucher', 'gift_voucher')).toBe(true);
    expect(reasonFitsProduct('flight', 'subscription')).toBe(false);

    // checkOrderReference, checkEmail, checkPhone
    expect(checkOrderReference('   ')).toBe('required');
    expect(checkOrderReference('ab')).toBe('invalid');
    expect(checkOrderReference('#10042')).toBeNull();
    expect(checkEmail('')).toBe('required');
    expect(checkEmail('bad-email')).toBe('invalid');
    expect(checkEmail('pilot@example.com')).toBeNull();
    expect(checkPhone('')).toBe('required');
    expect(checkPhone('123')).toBe('invalid');
    expect(checkPhone('+972-50-123-4567')).toBeNull();
  });
});
