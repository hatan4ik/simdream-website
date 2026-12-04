import 'server-only';

import { isProduction } from '@/lib/config/server-env';
import { evaluateRefundEligibility } from './refund-eligibility';
import {
  isRefundMailConfigured,
  sendRefundAcknowledgement,
  sendRefundStaffNotice,
} from './refund-notify';
import { generateRefundReference } from './refund-reference';
import type { RefundSubmission } from './refund-schema';
import type {
  RefundEvaluation,
  RefundLanguage,
  RefundPriority,
  RefundProductKind,
  RefundReason,
} from './refund-types';

export type RefundStatus = 'new' | 'reviewing' | 'resolved';

export interface StoredRefundRequest {
  id: string;
  reference: string;
  clientRequestId: string;
  productKind: RefundProductKind;
  reason: RefundReason;
  orderReference: string;
  contactName: string;
  email: string;
  phone: string;
  sessionDate: string | null;
  sessionTime: string | null;
  verification: 'verified' | 'unverified';
  verifiedOrderId: string | null;
  orderDate: string | null;
  packageTitle: string | null;
  message: string | null;
  language: RefundLanguage;
  priority: RefundPriority;
  evaluation: RefundEvaluation;
  status: RefundStatus;
  submittedAt: string;
  staffNotifiedAt: string | null;
  customerAcknowledgedAt: string | null;
}

export class RefundUnavailableError extends Error {
  constructor() {
    super('Email delivery is unavailable for refund requests.');
    this.name = 'RefundUnavailableError';
  }
}

export interface RefundReceipt {
  reference: string;
  receivedAt: string;
  /** True when this request was already submitted in this isolate (a double click); nothing was sent again. */
  duplicate: boolean;
  evaluation: Pick<RefundEvaluation, 'outcome' | 'clauses' | 'alsoPossible'> & { urgent: boolean };
  /** Whether the customer got an email copy. */
  acknowledged: boolean;
}

const MAX_RECENT_IDS = 500;
const recentByClientRequestId = new Map<string, StoredRefundRequest>();
const inFlightByClientRequestId = new Map<string, Promise<StoredRefundRequest>>();

function allowLocalSimulation(): boolean {
  return !isProduction || process.env.ALLOW_IN_MEMORY_STORE === 'true';
}

function rememberRequest(record: StoredRefundRequest): void {
  if (recentByClientRequestId.size >= MAX_RECENT_IDS) {
    const oldest = recentByClientRequestId.keys().next().value;
    if (oldest) recentByClientRequestId.delete(oldest);
  }
  recentByClientRequestId.set(record.clientRequestId, record);
}

export function resetRefundRequestsForTests(): void {
  recentByClientRequestId.clear();
  inFlightByClientRequestId.clear();
}

function toReceipt(stored: StoredRefundRequest, extras: { duplicate: boolean; acknowledged: boolean }): RefundReceipt {
  const { evaluation } = stored;
  return {
    reference: stored.reference,
    receivedAt: stored.submittedAt,
    duplicate: extras.duplicate,
    evaluation: {
      outcome: evaluation.outcome,
      clauses: evaluation.clauses,
      alsoPossible: evaluation.alsoPossible,
      urgent: evaluation.staff.priority === 'urgent',
    },
    acknowledged: extras.acknowledged,
  };
}

export async function submitRefundRequest(submission: RefundSubmission, now = new Date()): Promise<RefundReceipt> {
  const mailAvailable = isRefundMailConfigured();
  if (!mailAvailable && !allowLocalSimulation()) throw new RefundUnavailableError();

  const existing = recentByClientRequestId.get(submission.clientRequestId);
  if (existing) {
    return toReceipt(existing, { duplicate: true, acknowledged: false });
  }

  const pending = inFlightByClientRequestId.get(submission.clientRequestId);
  if (pending) {
    const stored = await pending;
    return toReceipt(stored, { duplicate: true, acknowledged: false });
  }

  const run = (async (): Promise<StoredRefundRequest> => {
    const sessionDate = submission.sessionDate ?? null;
    const sessionTime = submission.sessionTime ?? null;
    const evaluation = evaluateRefundEligibility({
      productKind: submission.productKind,
      reason: submission.reason,
      orderDate: null,
      sessionDateTime: sessionDate ? (sessionTime ? `${sessionDate}T${sessionTime}` : sessionDate) : null,
      requestedAt: now,
    });
    if (!evaluation.staff.flags.includes('order_not_verified')) {
      evaluation.staff.flags.push('order_not_verified');
    }

    const reference = generateRefundReference();
    const stored: StoredRefundRequest = {
      id: reference,
      reference,
      clientRequestId: submission.clientRequestId,
      productKind: submission.productKind,
      reason: submission.reason,
      orderReference: submission.orderReference,
      contactName: submission.contactName,
      email: submission.email.toLowerCase(),
      phone: submission.phone,
      sessionDate,
      sessionTime,
      verification: 'unverified',
      verifiedOrderId: null,
      orderDate: null,
      packageTitle: null,
      message: submission.message ?? null,
      language: submission.language,
      priority: evaluation.staff.priority,
      evaluation,
      status: 'new',
      submittedAt: now.toISOString(),
      staffNotifiedAt: null,
      customerAcknowledgedAt: null,
    };

    const staffNotified = mailAvailable ? await sendRefundStaffNotice(stored) : false;
    if (mailAvailable && !staffNotified) throw new RefundUnavailableError();

    const acknowledged = mailAvailable ? await sendRefundAcknowledgement(stored) : false;
    if (staffNotified) stored.staffNotifiedAt = now.toISOString();
    if (acknowledged) stored.customerAcknowledgedAt = now.toISOString();
    rememberRequest(stored);
    return stored;
  })();

  inFlightByClientRequestId.set(submission.clientRequestId, run);
  try {
    const stored = await run;
    return toReceipt(stored, { duplicate: false, acknowledged: Boolean(stored.customerAcknowledgedAt) });
  } finally {
    if (inFlightByClientRequestId.get(submission.clientRequestId) === run) {
      inFlightByClientRequestId.delete(submission.clientRequestId);
    }
  }
}
