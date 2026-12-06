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

export class RefundInProgressError extends Error {
  constructor() {
    super('This refund request is already being processed.');
    this.name = 'RefundInProgressError';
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
const DEDUPE_TTL_MS = 30 * 60 * 1_000;

interface RecentRefundEntry {
  status: 'pending' | 'done';
  receipt: RefundReceipt;
  expiresAtMs: number;
}

const recentByDedupeKey = new Map<string, RecentRefundEntry>();

function allowLocalSimulation(): boolean {
  return !isProduction || process.env.ALLOW_IN_MEMORY_STORE === 'true';
}

async function refundDedupeKey(submission: RefundSubmission): Promise<string> {
  const material = `${submission.clientRequestId}\0${submission.email.toLowerCase()}\0${submission.orderReference}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(material));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function rememberRecentEntry(key: string, entry: RecentRefundEntry, nowMs: number): void {
  for (const [candidateKey, candidate] of recentByDedupeKey) {
    if (candidate.expiresAtMs <= nowMs) recentByDedupeKey.delete(candidateKey);
  }
  if (recentByDedupeKey.size >= MAX_RECENT_IDS) {
    const oldest = recentByDedupeKey.keys().next().value;
    if (oldest !== undefined) recentByDedupeKey.delete(oldest);
  }
  recentByDedupeKey.set(key, entry);
}

export function resetRefundRequestsForTests(): void {
  recentByDedupeKey.clear();
}

export async function submitRefundRequest(submission: RefundSubmission, now = new Date()): Promise<RefundReceipt> {
  const mailAvailable = isRefundMailConfigured();
  if (!mailAvailable && !allowLocalSimulation()) throw new RefundUnavailableError();

  const dedupeKey = await refundDedupeKey(submission);
  const nowMs = now.getTime();
  const existing = recentByDedupeKey.get(dedupeKey);
  if (existing) {
    if (existing.expiresAtMs > nowMs) {
      if (existing.status === 'pending') throw new RefundInProgressError();
      return { ...existing.receipt, duplicate: true, acknowledged: false };
    }
    recentByDedupeKey.delete(dedupeKey);
  }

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
  const submittedAt = now.toISOString();
  const receipt: RefundReceipt = {
    reference,
    receivedAt: submittedAt,
    duplicate: false,
    evaluation: {
      outcome: evaluation.outcome,
      clauses: evaluation.clauses,
      alsoPossible: evaluation.alsoPossible,
      urgent: evaluation.staff.priority === 'urgent',
    },
    acknowledged: false,
  };

  const entry: RecentRefundEntry = {
    status: mailAvailable ? 'pending' : 'done',
    receipt,
    expiresAtMs: nowMs + DEDUPE_TTL_MS,
  };
  rememberRecentEntry(dedupeKey, entry, nowMs);

  if (!mailAvailable) return receipt;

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
    submittedAt,
    staffNotifiedAt: null,
    customerAcknowledgedAt: null,
  };

  try {
    const staffNotified = await sendRefundStaffNotice(stored);
    if (!staffNotified) throw new RefundUnavailableError();
  } catch (error) {
    recentByDedupeKey.delete(dedupeKey);
    throw error;
  }

  entry.status = 'done';
  const acknowledged = stored.verification === 'verified' ? await sendRefundAcknowledgement(stored) : false;
  return { ...receipt, duplicate: false, acknowledged };
}
