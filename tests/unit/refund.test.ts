import { readFileSync } from 'node:fs';
import path from 'node:path';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import * as nsCopy from '@/lib/i18n/use-namespace-copy';
import { loadRefundCopy, refundCopyFor } from '@/lib/refund/copy';
import { evaluateRefundEligibility } from '@/lib/refund/eligibility';
import { isIsraelNonRestDay, isIsraelStatutoryHoliday, subtractIsraelNonRestDays } from '@/lib/refund/israel-non-rest-days';
import { computeSubscriptionRefund, REFUND_POLICY, type RefundEligibilityInput } from '@/lib/refund/policy';
import { describeEvaluation, formatInstantInIsrael, formatSessionDate } from '@/lib/refund/presenter';
import { RefundInProgressError, resetRefundRequestsForTests, submitRefundRequest } from '@/lib/refund/service';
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
import * as managedAppAuth from '@/lib/wix/managed-app-auth';
import { ALL_LANGUAGES, EASTERN_ARABIC_DIGITS_RE } from './_support/i18n-helpers';
import { atIsrael as at, makeRefundSubmission as makeSubmission, MANAGED_WIX_TEST_CREDS, matchedWixOrder } from './_support/refund-fixtures';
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
      const copy = refundCopyFor(language);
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
    expect(bare.facts).toMatchObject({ sessionDate: '2026-12-17', sessionTime: '09:00', sessionTimeAssumed: true });
    expect(bare.staff.flags).toContain('session_time_assumed');
    const fromOffset = flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-17T08:00:00.000Z' });
    expect(fromOffset.facts).toMatchObject({ sessionDate: '2026-12-17', sessionTime: '10:00', sessionTimeAssumed: false });
    expect(flight({ requestedAt: at('2026-12-07'), sessionDateTime: new Date('2026-12-17T08:00:00Z') }).facts.sessionInstant).toBe(fromOffset.facts.sessionInstant);
    expect(flight({ requestedAt: at('2026-12-07'), orderDate: null })).toMatchObject({ outcome: 'full_refund_possible', facts: { orderWithinRefundWindow: null } });
    for (const s of [undefined, null, '', 'tomorrow', '2026-02-30']) expect(flight({ requestedAt: at('2026-12-07'), sessionDateTime: s })).toMatchObject({ outcome: 'manual_review' });
    expect(flight({ requestedAt: at('2026-12-07'), reason: 'illness' }).staff.flags).toContain('illness');

    for (const requestedAt of [at('2026-12-07'), at('2026-12-09', '19:00')]) expect(flight({ requestedAt, reason: 'centre_fault', sessionDateTime: '2026-12-09T18:00' })).toMatchObject({ outcome: 'centre_fault_review', clauses: ['4.11', '13.4'], amounts: { refundPercent: 100 } });
    expect(evaluateRefundEligibility({ productKind: 'subscription', reason: 'subscription', requestedAt: at('2026-12-07'), subscription: { paidIls: 4_000, usedSessions: { 60: 1, 90: 1 } } })).toMatchObject({ outcome: 'subscription_prorata', clauses: ['7.3', '7.4', '7.5', '7.7'], amounts: { subscription: { usedValueIls: 1_540, refundIls: 2_460 } } });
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
    expect([conflict.headers.get('cache-control'), conflict.headers.get('retry-after')]).toEqual(['no-store', '5']);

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
    for (let i = 0; i < 20; i++) expect(await throttleRequest(new Request('https://simdream.co.il/api/refund-requests/lookup', { method: 'POST' }), 'refund-lookup-ip', { extraRules: [scopeRule('refund-lookup-order', `100${i}`)], sequential: true })).toBeNull();
    expect((await throttleRequest(new Request('https://simdream.co.il/api/refund-requests/lookup', { method: 'POST' }), 'refund-lookup-ip', { extraRules: [scopeRule('refund-lookup-order', '99999')], sequential: true }))?.status).toBe(429);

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
    const htmlAt = (idx: number) => String(staffSpy.mock.calls[idx]?.[0]?.html ?? '');

    const rVerified = await submitRefundRequest(makeSubmission({ clientRequestId: '44444444-4444-4444-8444-444444444444', orderReference: '#10042', orderDate: '2026-12-01', paidIls: 9_999, sessionDate: '2026-12-30', sessionTime: '18:00' }), at('2026-12-03', '10:00'));
    expect(lookupSpy).toHaveBeenCalledWith('#10042', '2026-12-01', 'aviad@example.com');
    expect(rVerified.evaluation.outcome).toBe('reschedule_free');
    expect(htmlAt(0)).toContain('2026-12-05 14:00');
    expect(htmlAt(0)).toContain('session_date_overridden_from_order');
    expect(htmlAt(0)).not.toContain('9,999');

    const rFallback = await submitRefundRequest(makeSubmission({ clientRequestId: '55555555-5555-4555-8555-555555555555', orderReference: '#10043', orderDate: '2026-12-01', paidIls: 690, sessionDate: '2026-12-20', sessionTime: '14:00' }), at('2026-12-03', '10:00'));
    expect(rFallback.evaluation).toMatchObject({ outcome: 'full_refund_possible', estimatedNetRefundIls: 655.5 });
    expect(htmlAt(1)).toContain('order_not_verified');

    const rPartial = await submitRefundRequest(makeSubmission({ clientRequestId: '56565656-5656-4565-8565-565656565656', orderReference: '#10044', orderDate: '2026-12-01', paidIls: 690, sessionDate: '2026-12-20', sessionTime: '14:00' }), at('2026-12-03', '10:00'));
    expect(rPartial.evaluation).toMatchObject({ outcome: 'full_refund_possible', cancellationFeeIls: 19.5, estimatedNetRefundIls: 370.5 });
    expect(htmlAt(2)).toContain('already refunded ₪300');

    const now4 = at('2026-12-04', '10:00');
    expect((await submitRefundRequest(makeSubmission({ clientRequestId: '66666666-6666-4666-8666-666666666666', productKind: 'pro_flight', orderReference: '#10080', orderDate: '2026-12-01', paidIls: 950, sessionDate: '2026-12-10', sessionTime: '14:00' }), now4)).evaluation.outcome).toBe('reschedule_free');
    expect(htmlAt(3)).toMatch(/Product<\/td><td[^>]*>flight<\/td>/);

    expect((await submitRefundRequest(makeSubmission({ clientRequestId: '77777777-7777-4777-8777-777777777777', productKind: 'subscription', reason: 'subscription', orderReference: '#10081', orderDate: '2026-12-01', paidIls: 4165, subscription: { audience: 'consumer', sessionMinutes: 30, usedSessionsCount: 2 } }), now4)).evaluation).toMatchObject({ outcome: 'subscription_prorata', estimatedNetRefundIls: 2265 });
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
    const countBefore = staffSpy.mock.calls.length;
    const inflight = submitRefundRequest(payload, now4);
    await vi.waitFor(() => expect(lookupSpy).toHaveBeenCalledTimes(8));
    await expect(submitRefundRequest(payload, now4)).rejects.toBeInstanceOf(RefundInProgressError);
    resolveLookup(matchedWixOrder({ orderNumber: '10099', sessionDate: '2026-12-20' }));
    const receipt = await inflight;
    expect(receipt.duplicate).toBe(false);
    expect(staffSpy.mock.calls.length).toBe(countBefore + 1);
    expect(await submitRefundRequest(payload, at('2026-12-04', '10:01'))).toMatchObject({ duplicate: true, reference: receipt.reference });
    expect(staffSpy.mock.calls.length).toBe(countBefore + 1);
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
      [{ paidIls: 4_000, usedSessions: { 60: 2, 90: 1 } }, { usedValueIls: 2_230, refundIls: 1_770 }],
      [{ paidIls: 2_000, usedSessions: { 30: 1 } }, { usedValueIls: 450, refundIls: 1_550 }],
      [{ paidIls: 1_000, usedSessions: {} }, { usedValueIls: 0, refundIls: 1_000 }],
      [{ paidIls: 500, usedSessions: { 90: 1 } }, { usedValueIls: 850, refundIls: 0 }],
      [{ paidIls: 5_000, usedSessions: { 60: 1, 90: 1 }, audience: 'pro' as const }, { usedValueIls: 2_235, refundIls: 2_765 }],
      [{ paidIls: 3_500, usedSessions: { 90: 2 }, packageId: 'pkg-pro-interview-3x90' }, { usedValueIls: 2_570, refundIls: 930 }],
      [{ paidIls: 2_000, usedSessions: { 30: 1 }, audience: 'pro' as const }, null],
      [undefined, null], [{ usedSessions: { 60: 1 } }, null], [{ paidIls: 1_000 }, null],
      [{ paidIls: -1, usedSessions: {} }, null], [{ paidIls: 1_000, usedSessions: { 60: -1 } }, null], [{ paidIls: 1_000, usedSessions: { 60: 1.5 } }, null],
    ] as const) expect(computeSubscriptionRefund(input)).toEqual(expected);

    expect(REFUND_POLICY).toMatchObject({
      rulesPath: '/rules#changes', freeReschedule: { clause: '4.12', minHoursBeforeSession: 24 }, rescheduleFee: { clause: '4.13', amountIls: 150 },
      fullRefund: { clause: '4.3', proClause: '4.5', maxDaysSinceOrder: 14, leisureMinNonRestDays: 7, minBusinessDaysBeforeSession: 2, cancellationFeePercent: 5, cancellationFeeCapIls: 100, extendedWindowMonths: 4 },
      businessWeek: { weekendDays: [6] }, noRefund: { clause: '4.16' }, subscription: { clause: '7.4', fullSessionPriceIls: { 30: 450, 60: 690, 90: 850 } },
      centreFault: { clauses: ['4.11', '13.4'], refundPercent: 100 }, response: { clause: '4.23', days: 14, inPersonBusinessDays: 7 },
    });
    const price = (m: number) => SIMULATOR_PACKAGES.find((p) => p.durationMinutes === m && !p.id.includes('pro') && !p.id.includes('fear'))?.priceIls;
    expect([price(30), price(60), price(90)]).toEqual([450, 690, 850]);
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
    expect(readRepoFile('app/api/refund-requests/route.ts')).toContain("'Cache-Control': 'no-store'");

    const linkers = sourceFiles('app', 'components', 'lib')
      .map((f) => path.relative(REPO_ROOT, f))
      .filter((f) => !/^(components\/refund|lib\/refund|app\/\(public\)\/refund|app\/api\/refund-requests)\//.test(f))
      .filter((f) => /['"`]\/refund(?:['"`/?#])/.test(readRepoFile(f)));
    expect(linkers.filter((f) => !/^(components\/layout\/Footer\.tsx|components\/legal\/RulesContentView\.tsx|lib\/legal\/anchors\.ts)$/.test(f))).toEqual([]);
    expect(linkers).toContain('components/layout/Footer.tsx');

    const he = refundCopyFor('he');
    expect(he.header.title).not.toBe(refundCopyFor('en').header.title);
    expect(loadRefundCopy.getCached('he')).toBe(he);
    expect(await loadRefundCopy('he')).toBe(he);
    expect(await loadRefundCopy('en')).toEqual(refundCopyFor('en'));
    expect(loadRefundCopy.getCached('en')).toEqual(refundCopyFor('en'));
    const fetchNsSpy = vi.spyOn(nsCopy, 'fetchNamespaceCopy').mockResolvedValueOnce(null);
    expect(await loadRefundCopy('de')).toBe(he);
    fetchNsSpy.mockRestore();

    for (const [fn, cases] of [
      [parsePaidIls, [['690', 690], ['655.50', 655.5], [' ₪1,250.5 ', 1250.5], ['0', 0], [String(REFUND_FIELD_LIMITS.maxPaidIls), REFUND_FIELD_LIMITS.maxPaidIls], ['', null], ['   ', null], ['-10', null], ['100000.01', null], ['12.345', null], ['abc', null], ['₪', null]]],
      [checkPaidIls, [['', null], ['   ', null], ['₪690.50', null], ['abc', 'invalid'], ['100001', 'invalid']]],
      [checkName, [['', 'required'], ['   ', 'required'], ['Dana Levi', null], ['a'.repeat(REFUND_FIELD_LIMITS.nameMax), null], ['a'.repeat(REFUND_FIELD_LIMITS.nameMax + 1), 'invalid']]],
      [checkSessionDate, [['', null], ['   ', null], ['2026-12-17', null], ['2026-02-30', 'invalid'], ['not-a-date', 'invalid']]],
      [checkOrderDate, [['2026-12-01', null]]],
      [checkSessionTime, [['', null], ['   ', null], ['00:00', null], ['09:30', null], ['14:45', null], ['23:59', null], ['24:00', 'invalid'], ['9:00', 'invalid'], ['12:60', 'invalid'], ['noon', 'invalid']]],
      [checkOrderReference, [['   ', 'required'], ['ab', 'invalid'], ['#10042', null]]],
      [checkEmail, [['', 'required'], ['bad-email', 'invalid'], ['pilot@example.com', null]]],
      [checkPhone, [['', 'required'], ['123', 'invalid'], ['+972-50-123-4567', null]]],
    ] as Array<[(v: string) => unknown, ReadonlyArray<readonly [string, unknown]>]>) {
      for (const [input, expected] of cases) expect(fn(input)).toBe(expected);
    }
    expect((['flight', 'pro_flight', 'voucher_booking', 'voucher', 'subscription'] as const).map(hasSessionFields)).toEqual([true, true, true, false, false]);
    expect([reasonFitsProduct('voucher', 'gift_voucher'), reasonFitsProduct('flight', 'subscription')]).toEqual([true, false]);
    for (const [raw, parsed, error] of [['0', 0, null], ['20', 20, null], [' 3 ', 3, null], ['', null, null], ['   ', null, null], ['-1', null, 'invalid'], ['21', null, 'invalid'], ['1.5', null, 'invalid'], ['abc', null, 'invalid'], ['100', null, 'invalid']] as const) {
      expect([parseUsedSessionsCount(raw), checkUsedSessionsCount(raw)]).toEqual([parsed, error]);
    }
  });
});
