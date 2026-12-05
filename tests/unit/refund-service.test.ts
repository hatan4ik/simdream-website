import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendRefundAcknowledgement } from '@/lib/refund/refund-notify';
import * as refundNotify from '@/lib/refund/refund-notify';
import {
  resetRefundRequestsForTests,
  submitRefundRequest,
  type StoredRefundRequest,
} from '@/lib/refund/refund-service';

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

  it('handles concurrent-pending double-click without sharing Promises, sends email once, and cleans up on failure', async () => {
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

    const first = submitRefundRequest(submission, new Date('2026-12-03T10:00:00Z'));
    await staffStarted;

    // Second request arrives while first is still pending: resolves immediately without awaiting first's Promise.
    const r2 = await submitRefundRequest(submission, new Date('2026-12-03T10:00:01Z'));
    expect(r2.duplicate).toBe(true);
    expect(r2.acknowledged).toBe(false);

    releaseStaffMail(true);
    const r1 = await first;
    expect(staffSpy).toHaveBeenCalledTimes(1);
    expect(ackSpy).toHaveBeenCalledTimes(1);
    expect(r1.reference).toBe(r2.reference);
    expect(r1.duplicate).toBe(false);
    expect(r1.acknowledged).toBe(true);

    // If sendRefundStaffNotice fails, the pending entry is deleted so a retry succeeds.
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
