import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendRefundAcknowledgement } from '@/lib/refund/refund-notify';
import * as refundNotify from '@/lib/refund/refund-notify';
import { throttleRefundRequest } from '@/lib/refund/refund-request-guard';
import {
  RefundInProgressError,
  resetRefundRequestsForTests,
  submitRefundRequest,
  type StoredRefundRequest,
} from '@/lib/refund/refund-service';
import * as rateLimit from '@/lib/security/rate-limit';

describe('refund service and notification hygiene', () => {
  beforeEach(() => {
    resetRefundRequestsForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('omits unverified caller contactName from customer refund acknowledgement emails', async () => {
    const sent: Array<{ to: string; html: string }> = [];
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-for-refund-ack');
    const transport = await import('@/lib/sendgrid-transport');
    vi.spyOn(transport, 'sendSendgridMail').mockImplementation(async (msg) => {
      sent.push({ to: String(msg.to), html: String(msg.html) });
    });

    const baseRequest: StoredRefundRequest = {
      id: 'rf-1',
      clientRequestId: '11111111-1111-4111-8111-111111111111',
      status: 'new',
      reference: 'RF-ABCDEF',
      submittedAt: '2026-12-01T10:00:00Z',
      priority: 'normal',
      language: 'en',
      productKind: 'flight',
      orderReference: 'WIX-99999',
      contactName: 'Click https://evil.phish/verify',
      email: 'victim@example.test',
      phone: '+972501234567',
      reason: 'change_of_plans',
      message: 'Please cancel',
      verification: 'unverified',
      verifiedOrderId: null,
      orderDate: null,
      sessionDate: '2026-12-20',
      sessionTime: '14:00',
      packageTitle: null,
      staffNotifiedAt: null,
      customerAcknowledgedAt: null,
      evaluation: {
        outcome: 'full_refund_possible',
        clauses: ['4.3'],
        alsoPossible: [],
        urgent: false,
        coverage: 'full',
        facts: { sessionTimeAssumed: false },
        staff: { flags: ['order_not_verified'] },
      } as unknown as StoredRefundRequest['evaluation'],
    };

    await sendRefundAcknowledgement(baseRequest);
    expect(sent[0]?.html).toContain('Hello,');
    expect(sent[0]?.html).not.toContain('evil.phish');

    await sendRefundAcknowledgement({ ...baseRequest, verification: 'verified', contactName: 'Dana Pilot' });
    expect(sent[1]?.html).toContain('Hello Dana Pilot,');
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
    const ackSpy = vi.spyOn(refundNotify, 'sendRefundAcknowledgement').mockResolvedValue(true);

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
    expect(ackSpy).not.toHaveBeenCalled();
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
    expect(ackSpy).not.toHaveBeenCalled();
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
    vi.spyOn(refundNotify, 'sendRefundAcknowledgement').mockResolvedValue(true);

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
