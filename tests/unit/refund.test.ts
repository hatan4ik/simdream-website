import { readFileSync } from 'node:fs';
import path from 'node:path';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { isBusinessDay, subtractBusinessDays } from '@/lib/refund/business-days';
import { loadRefundCopy, refundCopyFor } from '@/lib/refund/copy';
import {
  calendarDaysBetween,
  isCalendarDate,
  israelDateOf,
  israelLocalToInstant,
  israelTimeOf,
  shiftCalendarDate,
  weekdayOf,
} from '@/lib/refund/israel-time';
import { evaluateRefundEligibility } from '@/lib/refund/refund-eligibility';
import * as refundNotify from '@/lib/refund/refund-notify';
import { REFUND_POLICY } from '@/lib/refund/refund-policy';
import { throttleRefundRequest } from '@/lib/refund/refund-request-guard';
import {
  RefundInProgressError,
  resetRefundRequestsForTests,
  submitRefundRequest,
} from '@/lib/refund/refund-service';
import type { RefundEligibilityInput } from '@/lib/refund/refund-types';
import { computeSubscriptionRefund } from '@/lib/refund/subscription-refund';
import * as rateLimit from '@/lib/security/rate-limit';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';
import { PUBLIC_SITE_ROUTES } from '@/lib/seo/site-routes';
import { REPO_ROOT, sourceFiles } from './_support/source';

// ---------------------------------------------------------------------------
// Refund eligibility rules (clauses 4.1-4.6, 5.1-5.2)
// ---------------------------------------------------------------------------

/**
 * Calendar used below (Israel, winter time UTC+2):
 *   Sun 6 Dec, Mon 7, Tue 8, Wed 9, Thu 10, Fri 11, Sat 12, Sun 13, Mon 14, Tue 15, Wed 16, Thu 17 Dec 2026.
 */
const at = (date: string, time = '10:00') => new Date(`${date}T${time}:00+02:00`);

function flight(overrides: Partial<RefundEligibilityInput> & Pick<RefundEligibilityInput, 'requestedAt'>) {
  return evaluateRefundEligibility({
    productKind: 'flight',
    reason: 'change_of_plans',
    orderDate: '2026-12-01',
    sessionDateTime: '2026-12-17T10:00',
    ...overrides,
  });
}

describe('flight sessions: the timing rules (4.1 to 4.4)', () => {
  it('offers a full refund (4.3) when the order is recent and 2 business days remain, with a free move as the alternative', () => {
    const result = flight({ requestedAt: at('2026-12-07') });
    expect(result.outcome).toBe('full_refund_possible');
    expect(result.alsoPossible).toEqual(['reschedule_free']);
    expect(result.clauses).toEqual(['4.3', '4.1']);
    expect(result.amounts).toEqual({ refundPercent: 100 });
    expect(result.coverage).toBe('explicit');
    expect(result.needsStaffConfirmation).toBe(true);
    expect(result.facts).toMatchObject({ daysSinceOrder: 6, orderWithinRefundWindow: true, meetsBusinessDayNotice: true });
    expect(result.facts.freeRescheduleUntil).toBe('2026-12-16T08:00:00.000Z');
  });

  describe('the 14-day limit counts calendar days since the order (day 14 is in, day 15 is out)', () => {
    it.each([
      ['2026-12-14', 13, true],
      ['2026-12-15', 14, true],
      ['2026-12-16', 15, false],
    ])('requested on %s is day %i', (requestedDate, days, within) => {
      const result = flight({ requestedAt: at(requestedDate), sessionDateTime: '2026-12-31T10:00' });
      expect(result.facts.daysSinceOrder).toBe(days);
      expect(result.facts.orderWithinRefundWindow).toBe(within);
      expect(result.outcome).toBe(within ? 'full_refund_possible' : 'reschedule_free');
      expect(result.refundBlockers).toEqual(within ? [] : ['order_older_than_14_days']);
    });

    it('reads the order date on the Israel calendar even when it was placed late at night', () => {
      // 22:30 UTC on 30 Nov is 00:30 on 1 Dec in Israel.
      const result = flight({ requestedAt: at('2026-12-15'), orderDate: '2026-11-30T22:30:00Z', sessionDateTime: '2026-12-31T10:00' });
      expect(result.facts.daysSinceOrder).toBe(14);
    });
  });

  describe('the 24-hour line (4.1 versus 4.2) uses exact hours', () => {
    const session = { sessionDateTime: '2026-12-09T10:00', orderDate: '2026-12-08' } as const;

    it('is free at exactly 24 hours', () => {
      const result = flight({ ...session, requestedAt: at('2026-12-08') });
      expect(result.facts.hoursUntilSession).toBe(24);
      expect(result.outcome).toBe('reschedule_free');
      expect(result.clauses[0]).toBe('4.1');
    });

    it('costs 150 ILS one minute later, and depends on availability (4.2)', () => {
      const result = flight({ ...session, requestedAt: at('2026-12-08', '10:01') });
      expect(result.outcome).toBe('reschedule_fee');
      expect(result.amounts).toEqual({ rescheduleFeeIls: 150 });
      expect(result.clauses[0]).toBe('4.2');
      expect(result.refundBlockers).toEqual(['less_than_2_business_days']);
      expect(result.facts.freeRescheduleUntil).toBeNull();
    });

    it('counts real elapsed hours across the autumn clock change (25 h between two noons)', () => {
      // Saturday 24 Oct 12:00 (+03:00) to Sunday 25 Oct 12:00 (+02:00) is 25 hours, not 24.
      const free = flight({
        orderDate: '2026-10-20',
        sessionDateTime: '2026-10-25T12:00',
        requestedAt: new Date('2026-10-24T12:00:00+03:00'),
      });
      expect(free.facts.hoursUntilSession).toBe(25);
      expect(free.outcome).toBe('reschedule_free');
      const fee = flight({
        orderDate: '2026-10-20',
        sessionDateTime: '2026-10-25T12:00',
        requestedAt: new Date('2026-10-24T13:30:00+03:00'),
      });
      expect(fee.facts.hoursUntilSession).toBe(23.5);
      expect(fee.outcome).toBe('reschedule_fee');
    });

    it('counts real elapsed hours across the spring clock change (23 h between two noons)', () => {
      const result = flight({
        orderDate: '2026-03-20',
        sessionDateTime: '2026-03-27T12:00',
        requestedAt: new Date('2026-03-26T12:00:00+02:00'),
      });
      expect(result.facts.hoursUntilSession).toBe(23);
      expect(result.outcome).toBe('reschedule_fee');
    });
  });

  describe('2 business days before the session (Sunday to Thursday)', () => {
    it('Sunday session: Wednesday is the last day (the weekend is skipped)', () => {
      const session = { sessionDateTime: '2026-12-13T10:00', orderDate: '2026-12-01' } as const;
      const wednesday = flight({ ...session, requestedAt: at('2026-12-09', '23:30') });
      expect(wednesday.outcome).toBe('full_refund_possible');
      expect(wednesday.facts.fullRefundDeadline).toBe('2026-12-09');
      const thursday = flight({ ...session, requestedAt: at('2026-12-10', '09:00') });
      expect(thursday.outcome).toBe('reschedule_free');
      expect(thursday.refundBlockers).toEqual(['less_than_2_business_days']);
    });

    it('Monday session: Thursday is the last day, Friday is too late', () => {
      const session = { sessionDateTime: '2026-12-14T10:00', orderDate: '2026-12-01' } as const;
      expect(flight({ ...session, requestedAt: at('2026-12-10') }).outcome).toBe('full_refund_possible');
      expect(flight({ ...session, requestedAt: at('2026-12-11') }).outcome).toBe('reschedule_free');
    });

    it('Thursday session: Tuesday is the last day, Wednesday is too late', () => {
      const session = { sessionDateTime: '2026-12-10T10:00', orderDate: '2026-12-01' } as const;
      expect(flight({ ...session, requestedAt: at('2026-12-08', '23:00') }).outcome).toBe('full_refund_possible');
      expect(flight({ ...session, requestedAt: at('2026-12-09') }).outcome).toBe('reschedule_free');
    });

    it('a request sent on the weekend counts against the same cutoff', () => {
      const session = { sessionDateTime: '2026-12-15T10:00', orderDate: '2026-12-01' } as const;
      expect(flight({ ...session, requestedAt: at('2026-12-12') }).outcome).toBe('full_refund_possible'); // Saturday, cutoff Sunday
      expect(flight({ ...session, requestedAt: at('2026-12-14') }).outcome).toBe('reschedule_free');
    });

    it('reports the earlier of the two limits as the deadline', () => {
      // Order on 1 Dec: day 14 is 15 Dec; a Thursday 31 Dec session allows until Tuesday 29 Dec.
      const result = flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-31T10:00' });
      expect(result.facts.fullRefundDeadline).toBe('2026-12-15');
    });
  });

  describe('the session day, a no-show and a session that already happened (4.4)', () => {
    it('gives no refund on the session day, with a paid reschedule while the session is still ahead', () => {
      const result = flight({ requestedAt: at('2026-12-09', '08:00'), sessionDateTime: '2026-12-09T18:00' });
      expect(result.outcome).toBe('no_refund_window');
      expect(result.clauses).toEqual(['4.4', '4.2']);
      expect(result.alsoPossible).toEqual(['reschedule_fee']);
      expect(result.amounts).toEqual({ rescheduleFeeIls: 150 });
      expect(result.facts.sessionIsToday).toBe(true);
    });

    it('gives no refund after the start time (no-show)', () => {
      const result = flight({ requestedAt: at('2026-12-09', '19:00'), sessionDateTime: '2026-12-09T18:00' });
      expect(result.outcome).toBe('no_refund_window');
      expect(result.alsoPossible).toEqual([]);
      expect(result.staff.flags).toContain('session_passed');
    });

    it('treats the exact start moment as started', () => {
      const result = flight({ requestedAt: at('2026-12-09', '18:00'), sessionDateTime: '2026-12-09T18:00' });
      expect(result.facts.sessionStarted).toBe(true);
      expect(result.outcome).toBe('no_refund_window');
    });

    it('sends a past session with the reason "other" to a person (the customer may have ended early, 4.5)', () => {
      const result = flight({ requestedAt: at('2026-12-12'), sessionDateTime: '2026-12-09T18:00', reason: 'other' });
      expect(result.outcome).toBe('manual_review');
      expect(result.clauses).toEqual(['4.4', '4.5']);
      expect(result.coverage).toBe('partial');
    });
  });

  it('reads a bare session date at the opening time and marks it as assumed', () => {
    const result = flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-17' });
    expect(result.facts).toMatchObject({ sessionDate: '2026-12-17', sessionTime: '09:00', sessionTimeAssumed: true });
    expect(result.staff.flags).toContain('session_time_assumed');
  });

  it('accepts an instant with an offset and a Date as the session start', () => {
    const fromOffset = flight({ requestedAt: at('2026-12-07'), sessionDateTime: '2026-12-17T08:00:00.000Z' });
    const fromDate = flight({ requestedAt: at('2026-12-07'), sessionDateTime: new Date('2026-12-17T08:00:00Z') });
    expect(fromOffset.facts).toMatchObject({ sessionDate: '2026-12-17', sessionTime: '10:00', sessionTimeAssumed: false });
    expect(fromDate.facts.sessionInstant).toBe(fromOffset.facts.sessionInstant);
  });

  it('still answers when the order date is unknown, and says so for staff', () => {
    const result = flight({ requestedAt: at('2026-12-07'), orderDate: null });
    expect(result.outcome).toBe('full_refund_possible');
    expect(result.facts.orderWithinRefundWindow).toBeNull();
    expect(result.staff.flags).toContain('order_date_unknown');
  });

  it('sends a flight without a usable session date to a person', () => {
    for (const sessionDateTime of [undefined, null, '', 'tomorrow', '2026-02-30']) {
      const result = flight({ requestedAt: at('2026-12-07'), sessionDateTime });
      expect(result.outcome).toBe('manual_review');
      expect(result.staff.flags).toContain('session_date_missing');
    }
  });

  it('flags illness for staff without changing the timing outcome', () => {
    const result = flight({ requestedAt: at('2026-12-07'), reason: 'illness' });
    expect(result.outcome).toBe('full_refund_possible');
    expect(result.staff.flags).toContain('illness');
  });
});

describe('the other products and reasons', () => {
  it('routes a centre fault to review under 5.1 and 5.2 whatever the timing', () => {
    for (const requestedAt of [at('2026-12-07'), at('2026-12-09', '19:00')]) {
      const result = flight({ requestedAt, reason: 'centre_fault', sessionDateTime: '2026-12-09T18:00' });
      expect(result.outcome).toBe('centre_fault_review');
      expect(result.clauses).toEqual(['5.1', '5.2']);
      expect(result.amounts.refundPercent).toBe(100);
    }
    expect(flight({ requestedAt: at('2026-12-07'), reason: 'centre_fault' }).staff.priority).toBe('high');
  });

  it('computes a subscription refund from the full price of the sessions used (4.6)', () => {
    const result = evaluateRefundEligibility({
      productKind: 'subscription',
      reason: 'subscription',
      requestedAt: at('2026-12-07'),
      subscription: { paidIls: 4_000, usedSessions: { 60: 1, 90: 1 } },
    });
    expect(result.outcome).toBe('subscription_prorata');
    expect(result.clauses).toEqual(['4.6']);
    expect(result.amounts.subscription).toEqual({ usedValueIls: 1_500, refundIls: 2_500 });
    expect(result.staff.flags).not.toContain('subscription_check_used_sessions');
  });

  it('asks staff to read the used sessions when they are not known', () => {
    const result = evaluateRefundEligibility({ productKind: 'subscription', reason: 'subscription', requestedAt: at('2026-12-07') });
    expect(result.outcome).toBe('subscription_prorata');
    expect(result.amounts).toEqual({});
    expect(result.staff.flags).toContain('subscription_check_used_sessions');
  });

  it('sends a gift voucher to a person, because the rules text does not describe voucher refunds', () => {
    const result = evaluateRefundEligibility({
      productKind: 'voucher',
      reason: 'gift_voucher',
      orderDate: '2026-12-01',
      requestedAt: at('2026-12-20'),
    });
    expect(result.outcome).toBe('manual_review');
    expect(result.coverage).toBe('none');
    expect(result.clauses).toEqual([]);
    expect(result.facts.orderWithinRefundWindow).toBe(false);
    expect(result.staff.flags).toContain('voucher_not_covered_by_rules');
  });

  it('sends a duplicate payment to a person with high priority', () => {
    const result = flight({ requestedAt: at('2026-12-07'), reason: 'duplicate_payment' });
    expect(result.outcome).toBe('manual_review');
    expect(result.coverage).toBe('none');
    expect(result.staff.priority).toBe('high');
    expect(result.staff.flags).toContain('duplicate_charge');
  });
});

describe('staff priority', () => {
  it('is urgent for any upcoming session inside 48 hours', () => {
    const result = flight({ requestedAt: at('2026-12-08', '09:00'), sessionDateTime: '2026-12-09T18:00' });
    expect(result.staff.priority).toBe('urgent');
    expect(result.staff.flags).toContain('session_within_48h');
  });

  it('is normal for an ordinary upcoming request and low for a session that is over', () => {
    expect(flight({ requestedAt: at('2026-12-07') }).staff.priority).toBe('normal');
    expect(flight({ requestedAt: at('2026-12-10'), sessionDateTime: '2026-12-09T18:00' }).staff.priority).toBe('low');
  });

  it('keeps a centre fault high after the session and urgent before it', () => {
    expect(flight({ requestedAt: at('2026-12-10'), sessionDateTime: '2026-12-09T18:00', reason: 'centre_fault' }).staff.priority).toBe('high');
    expect(flight({ requestedAt: at('2026-12-09', '08:00'), sessionDateTime: '2026-12-09T18:00', reason: 'centre_fault' }).staff.priority).toBe('urgent');
  });
});

describe('input handling', () => {
  it('rejects an invalid request moment', () => {
    expect(() => flight({ requestedAt: new Date('nope') })).toThrow(RangeError);
  });

  it('is deterministic', () => {
    const input = { requestedAt: at('2026-12-07') };
    expect(flight(input)).toEqual(flight(input));
  });
});

describe('invariants over random requests', () => {
  const minutes = fc.integer({ min: 0, max: 60 * 24 * 40 });
  const base = Date.parse('2026-12-01T00:00:00+02:00');

  it('never promises a full refund inside 24 hours, on the session day, or after the start', () => {
    fc.assert(
      fc.property(minutes, minutes, (requestMinutes, sessionMinutes) => {
        const requestedAt = new Date(base + requestMinutes * 60_000);
        const session = new Date(base + sessionMinutes * 60_000);
        const result = evaluateRefundEligibility({
          productKind: 'flight',
          reason: 'change_of_plans',
          orderDate: '2026-12-01',
          sessionDateTime: session,
          requestedAt,
        });
        expect(result.needsStaffConfirmation).toBe(true);
        if (result.outcome === 'full_refund_possible') {
          expect(result.facts.hoursUntilSession as number).toBeGreaterThanOrEqual(24);
          expect(result.facts.sessionIsToday).toBe(false);
          expect(result.facts.sessionStarted).toBe(false);
          expect(result.facts.daysSinceOrder as number).toBeLessThanOrEqual(14);
        }
        if (result.facts.hoursUntilSession !== null && result.facts.hoursUntilSession > 0 && result.facts.hoursUntilSession < 24) {
          expect(['reschedule_fee', 'no_refund_window']).toContain(result.outcome);
        }
        if (result.facts.hoursUntilSession !== null && result.facts.hoursUntilSession >= 24 && result.outcome === 'reschedule_fee') {
          throw new Error('a request 24 hours or more ahead must never cost the fee');
        }
      }),
      { numRuns: 400 }
    );
  });
});

// ---------------------------------------------------------------------------
// Refund service & notification hygiene
// ---------------------------------------------------------------------------

describe('refund service and notification hygiene', () => {
  beforeEach(() => {
    resetRefundRequestsForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('rejects concurrent pending retries with RefundInProgressError / HTTP 409, never relays unverified ack emails, and cleans up on failure', async () => {
    vi.spyOn(refundNotify, 'isRefundMailConfigured').mockReturnValue(true);
    let releaseStaffMail!: (ok: boolean) => void;
    let staffEntered!: () => void;
    const staffStarted = new Promise<void>((resolve) => {
      staffEntered = resolve;
    });
    const staffSpy = vi.spyOn(refundNotify, 'sendRefundStaffNotice').mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          releaseStaffMail = resolve;
          staffEntered();
        })
    );

    const submission = {
      clientRequestId: '11111111-1111-4111-8111-111111111111',
      productKind: 'flight' as const,
      reason: 'change_of_plans' as const,
      orderReference: 'SD-737-ORDER123',
      contactName: 'Aviad Pilot',
      email: 'aviad@example.com',
      phone: '+972541234567',
      language: 'en' as const,
      acceptedTruth: true as const,
      acceptedRules: true as const,
    };

    const now = new Date();
    const first = submitRefundRequest(submission, now);
    await staffStarted;

    // Second request arrives while first is still pending: rejects with RefundInProgressError instead of faking a 201 receipt.
    await expect(submitRefundRequest(submission, new Date(now.getTime() + 1_000))).rejects.toBeInstanceOf(
      RefundInProgressError
    );

    // Same concurrent pending request through the HTTP route returns 409 with Retry-After and no-store.
    rateLimit.resetInMemoryRateLimitsForTests();
    const { POST } = await import('@/app/api/refund-requests/route');
    const conflictResponse = await POST(
      new Request('https://simdream.co.il/api/refund-requests', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://simdream.co.il',
          'x-forwarded-for': '203.0.113.44',
        },
        body: JSON.stringify(submission),
      })
    );
    expect(conflictResponse.status).toBe(409);
    expect(conflictResponse.headers.get('cache-control')).toBe('no-store');
    expect(conflictResponse.headers.get('retry-after')).toBe('5');
    expect(await conflictResponse.json()).toEqual({
      error: 'This refund request is already being processed. Please wait a moment and try again.',
    });

    // If the first in-flight staff send fails, no caller got a bogus 201 and the pending entry is cleared.
    releaseStaffMail(false);
    await expect(first).rejects.toThrow('Email delivery is unavailable');

    // A clean retry now succeeds, notifies staff once, and does NOT send a third-party acknowledgement for an unverified submission.
    staffSpy.mockResolvedValueOnce(true);
    const r1 = await submitRefundRequest(submission, new Date(now.getTime() + 5_000));
    expect(staffSpy).toHaveBeenCalledTimes(2);
    expect(r1.duplicate).toBe(false);
    expect(r1.acknowledged).toBe(false);

    // Once completed ('done'), a subsequent retry returns the deduplicated receipt.
    const r2 = await submitRefundRequest(submission, new Date(now.getTime() + 6_000));
    expect(r2.reference).toBe(r1.reference);
    expect(r2.duplicate).toBe(true);
    expect(r2.acknowledged).toBe(false);

    // If sendRefundStaffNotice rejects, the pending entry is deleted so a retry succeeds.
    const retrySubmission = {
      ...submission,
      clientRequestId: '22222222-2222-4222-8222-222222222222',
    };
    staffSpy.mockRejectedValueOnce(new Error('transient smtp error')).mockResolvedValueOnce(true);
    await expect(submitRefundRequest(retrySubmission, new Date('2026-12-03T10:05:00Z'))).rejects.toThrow(
      'transient smtp error'
    );
    const retried = await submitRefundRequest(retrySubmission, new Date('2026-12-03T10:05:05Z'));
    expect(retried.duplicate).toBe(false);
    expect(retried.acknowledged).toBe(false);
  });

  it('fails closed with HTTP 503 and no-store when throttleRefundRequest encounters a rate-limiter error', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(rateLimit, 'consumeRateLimit').mockRejectedValueOnce(new Error('limiter backend down'));

    const response = await throttleRefundRequest([
      { scope: 'refund-submit-ip', subject: '203.0.113.77', limit: 8, windowSeconds: 3600 },
    ]);

    expect(response?.status).toBe(503);
    expect(response?.headers.get('cache-control')).toBe('no-store');
    expect(await response?.json()).toEqual({
      error: 'Refund requests are temporarily unavailable. Please try again shortly.',
    });
    expect(errorSpy).toHaveBeenCalledWith('Refund request rate limiter failed.');
  });

  it('does not collide or leak receipt when the same clientRequestId has a different email or orderReference', async () => {
    vi.spyOn(refundNotify, 'isRefundMailConfigured').mockReturnValue(true);
    const staffSpy = vi.spyOn(refundNotify, 'sendRefundStaffNotice').mockResolvedValue(true);

    const base = {
      clientRequestId: '33333333-3333-4333-8333-333333333333',
      productKind: 'flight' as const,
      reason: 'change_of_plans' as const,
      orderReference: 'SD-737-ORDER123',
      contactName: 'Aviad Pilot',
      email: 'aviad@example.com',
      phone: '+972541234567',
      language: 'en' as const,
      acceptedTruth: true as const,
      acceptedRules: true as const,
    };

    const first = await submitRefundRequest(base, new Date('2026-12-03T10:00:00Z'));
    const differentEmail = await submitRefundRequest(
      { ...base, email: 'other@example.com' },
      new Date('2026-12-03T10:00:05Z')
    );
    const differentOrder = await submitRefundRequest(
      { ...base, orderReference: 'SD-737-ORDER999' },
      new Date('2026-12-03T10:00:10Z')
    );

    expect(first.duplicate).toBe(false);
    expect(differentEmail.duplicate).toBe(false);
    expect(differentOrder.duplicate).toBe(false);
    expect(new Set([first.reference, differentEmail.reference, differentOrder.reference]).size).toBe(3);
    expect(staffSpy).toHaveBeenCalledTimes(3);
  });
});

// ---------------------------------------------------------------------------
// Israel wall-clock helpers, business days, subscription refund, policy constants
// ---------------------------------------------------------------------------

describe('Israel wall-clock helpers', () => {
  it('reads the calendar date and time in Asia/Jerusalem, winter (UTC+2) and summer (UTC+3)', () => {
    expect(israelDateOf(new Date('2026-12-07T22:30:00Z'))).toBe('2026-12-08');
    expect(israelTimeOf(new Date('2026-12-07T22:30:00Z'))).toBe('00:30');
    expect(israelDateOf(new Date('2026-07-07T20:59:00Z'))).toBe('2026-07-07');
    expect(israelDateOf(new Date('2026-07-07T21:00:00Z'))).toBe('2026-07-08');
    expect(israelTimeOf(new Date('2026-07-07T21:00:00Z'))).toBe('00:00');
  });

  it('turns an Israel wall-clock time back into the right instant on both sides of a DST change', () => {
    expect(israelLocalToInstant('2026-12-10', '10:00').toISOString()).toBe('2026-12-10T08:00:00.000Z');
    expect(israelLocalToInstant('2026-07-10', '10:00').toISOString()).toBe('2026-07-10T07:00:00.000Z');
    // DST ends Sunday 25 Oct 2026 at 02:00: Saturday is still +03:00, Sunday noon is +02:00.
    expect(israelLocalToInstant('2026-10-24', '12:00').toISOString()).toBe('2026-10-24T09:00:00.000Z');
    expect(israelLocalToInstant('2026-10-25', '12:00').toISOString()).toBe('2026-10-25T10:00:00.000Z');
    // DST starts Friday 27 Mar 2026 at 02:00.
    expect(israelLocalToInstant('2026-03-26', '12:00').toISOString()).toBe('2026-03-26T10:00:00.000Z');
    expect(israelLocalToInstant('2026-03-27', '12:00').toISOString()).toBe('2026-03-27T09:00:00.000Z');
  });

  it('round-trips every quarter hour of a day', () => {
    for (let minutes = 0; minutes < 24 * 60; minutes += 15) {
      const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      expect(israelTimeOf(israelLocalToInstant('2026-12-10', time))).toBe(time);
      expect(israelTimeOf(israelLocalToInstant('2026-07-10', time))).toBe(time);
    }
  });

  it('does calendar arithmetic without time zones', () => {
    expect(calendarDaysBetween('2026-12-01', '2026-12-15')).toBe(14);
    expect(calendarDaysBetween('2026-12-15', '2026-12-01')).toBe(-14);
    expect(calendarDaysBetween('2026-10-20', '2026-10-30')).toBe(10);
    expect(shiftCalendarDate('2026-12-30', 3)).toBe('2027-01-02');
    expect(shiftCalendarDate('2026-03-01', -1)).toBe('2026-02-28');
    expect(weekdayOf('2026-12-06')).toBe(0);
    expect(weekdayOf('2026-12-11')).toBe(5);
  });

  it('accepts only real calendar dates', () => {
    expect(isCalendarDate('2026-12-31')).toBe(true);
    expect(isCalendarDate('2026-02-29')).toBe(false);
    expect(isCalendarDate('2026-13-01')).toBe(false);
    expect(isCalendarDate('12/31/2026')).toBe(false);
  });
});

describe('business days (Sunday to Thursday, no holiday calendar)', () => {
  it('treats Friday and Saturday as the weekend', () => {
    const week = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
    expect(week.map(isBusinessDay)).toEqual([true, true, true, true, true, false, false]);
  });

  it('counts back over the weekend without counting the session day itself', () => {
    expect(subtractBusinessDays('2026-12-10', 2)).toBe('2026-12-08'); // Thursday -> Tuesday
    expect(subtractBusinessDays('2026-12-14', 2)).toBe('2026-12-10'); // Monday -> Thursday
    expect(subtractBusinessDays('2026-12-13', 2)).toBe('2026-12-09'); // Sunday -> Wednesday
    expect(subtractBusinessDays('2026-12-12', 2)).toBe('2026-12-09'); // Saturday -> Wednesday
    expect(subtractBusinessDays('2026-12-11', 2)).toBe('2026-12-09'); // Friday -> Wednesday
    expect(subtractBusinessDays('2026-12-08', 2)).toBe('2026-12-06'); // Tuesday -> Sunday
    expect(subtractBusinessDays('2026-12-10', 0)).toBe('2026-12-10');
  });
});

describe('subscription refund (rule 4.6)', () => {
  it('subtracts the FULL price of the sessions already used from what was paid', () => {
    expect(computeSubscriptionRefund({ paidIls: 4_000, usedSessions: { 60: 2, 90: 1 } })).toEqual({
      usedValueIls: 650 * 2 + 850,
      refundIls: 4_000 - (650 * 2 + 850),
    });
    expect(computeSubscriptionRefund({ paidIls: 2_000, usedSessions: { 30: 1 } })).toEqual({ usedValueIls: 450, refundIls: 1_550 });
    expect(computeSubscriptionRefund({ paidIls: 1_000, usedSessions: {} })).toEqual({ usedValueIls: 0, refundIls: 1_000 });
  });

  it('never refunds below zero', () => {
    expect(computeSubscriptionRefund({ paidIls: 500, usedSessions: { 90: 1 } })).toEqual({ usedValueIls: 850, refundIls: 0 });
  });

  it('deducts PRO full-session prices (950 ILS for 60m, 1,285 ILS for 90m) when audience is pro or packageId starts with pkg-pro-', () => {
    expect(
      computeSubscriptionRefund({ paidIls: 5_000, usedSessions: { 60: 1, 90: 1 }, audience: 'pro' })
    ).toEqual({
      usedValueIls: 950 + 1_285,
      refundIls: 5_000 - (950 + 1_285),
    });
    expect(
      computeSubscriptionRefund({ paidIls: 3_500, usedSessions: { 90: 2 }, packageId: 'pkg-pro-interview-3x90' })
    ).toEqual({
      usedValueIls: 2_570,
      refundIls: 930,
    });
    expect(computeSubscriptionRefund({ paidIls: 2_000, usedSessions: { 30: 1 }, audience: 'pro' })).toBeNull();
  });

  it('answers null while an amount is unknown or malformed', () => {
    expect(computeSubscriptionRefund(undefined)).toBeNull();
    expect(computeSubscriptionRefund({ usedSessions: { 60: 1 } })).toBeNull();
    expect(computeSubscriptionRefund({ paidIls: 1_000 })).toBeNull();
    expect(computeSubscriptionRefund({ paidIls: -1, usedSessions: {} })).toBeNull();
    expect(computeSubscriptionRefund({ paidIls: 1_000, usedSessions: { 60: -1 } })).toBeNull();
    expect(computeSubscriptionRefund({ paidIls: 1_000, usedSessions: { 60: 1.5 } })).toBeNull();
  });
});

describe('policy constants', () => {
  it('matches the owner rules text', () => {
    expect(REFUND_POLICY.freeReschedule).toMatchObject({ clause: '4.1', minHoursBeforeSession: 24 });
    expect(REFUND_POLICY.rescheduleFee).toMatchObject({ clause: '4.2', amountIls: 150 });
    expect(REFUND_POLICY.fullRefund).toMatchObject({
      clause: '4.3',
      percent: 100,
      maxDaysSinceOrder: 14,
      minBusinessDaysBeforeSession: 2,
    });
    expect(REFUND_POLICY.noRefund.clause).toBe('4.4');
    expect(REFUND_POLICY.subscription.fullSessionPriceIls).toEqual({ 30: 450, 60: 650, 90: 850 });
    expect(REFUND_POLICY.response).toMatchObject({ clause: '12.1', days: 14 });
  });

  it('agrees with the booking registry for the 30 and 90 minute sessions', () => {
    // The 60-minute entry is deliberately not compared: rule 4.6 says 650, the registry sells 690.
    // That difference is an open question for the owner (docs/modules/refund-form.md).
    const price = (minutes: number) =>
      SIMULATOR_PACKAGES.find((pkg) => pkg.durationMinutes === minutes && !pkg.id.includes('pro') && !pkg.id.includes('fear'))?.priceIls;
    expect(REFUND_POLICY.subscription.fullSessionPriceIls[30]).toBe(price(30));
    expect(REFUND_POLICY.subscription.fullSessionPriceIls[90]).toBe(price(90));
  });
});

// ---------------------------------------------------------------------------
// Unlisted /refund route guard
// ---------------------------------------------------------------------------

/**
 * /refund is deliberately unlisted (product decision): reachable by URL, from the rules refund
 * clause and from confirmation emails, and from nowhere else. These checks keep it that way.
 * (tests/unit/route-coverage.test.ts also proves any app/(public) page is noindex or in the sitemap.)
 */
const readRepoFile = (file: string) => readFileSync(path.join(REPO_ROOT, file), 'utf8');

describe('the /refund page is unlisted', () => {
  it('asks search engines not to index it or follow its links', () => {
    expect(readRepoFile('app/(public)/refund/layout.tsx')).toMatch(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
  });

  it('is not in the shared route registry, so it cannot reach the sitemap, llms.txt or the structured data', () => {
    expect(PUBLIC_SITE_ROUTES.map((route) => route.path)).not.toContain('/refund');
    expect(sitemap().map((entry) => entry.url).filter((url) => /\/refund/.test(url))).toEqual([]);
    expect(buildLlmsTxt()).not.toMatch(/\/refund/);
    expect(readRepoFile('public/llms.txt')).not.toMatch(/\/refund/);
  });

  it('is not advertised by robots.txt either (a Disallow line would publish the URL and hide the noindex)', () => {
    const rules = robots().rules;
    const text = JSON.stringify(rules);
    expect(text).not.toMatch(/refund/);
  });

  it('is linked from no navigation, footer, SEO or other page component', () => {
    const linkers = sourceFiles('app', 'components', 'lib')
      .map((file) => path.relative(REPO_ROOT, file))
      .filter((file) => !/^(components\/refund|lib\/refund|app\/\(public\)\/refund|app\/api\/refund-requests)\//.test(file))
      .filter((file) => /['"`]\/refund(?:['"`/?#])/.test(readRepoFile(file)));
    // The rules page refund clause is the one intended entry point (added with the rules rewrite).
    // The rules refund clause is the only deliberate link; its path constant lives in lib/legal/anchors.ts.
    expect(linkers.filter((file) => !/^(components\/legal\/RulesContentView\.tsx|lib\/legal\/anchors\.ts)$/.test(file))).toEqual([]);
  });

  it('keeps the private-data API out of the browser cache and the crawl', () => {
    expect(readRepoFile('app/api/refund-requests/route.ts')).toContain("'Cache-Control': 'no-store'");
    expect(JSON.stringify(robots().rules)).toContain('/api');
  });

  it('resolves refund copy synchronously and keeps loadRefundCopy cached for Hebrew default', async () => {
    const he = refundCopyFor('he');
    const en = refundCopyFor('en');
    expect(he.header.title).not.toBe(en.header.title);
    expect(loadRefundCopy.getCached('he')).toBe(he);
    expect(await loadRefundCopy('he')).toBe(he);
  });
});
