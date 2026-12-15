import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { hasUsableValue, isProduction } from '@/lib/config/server-env';
import { readJsonBody } from '@/lib/http/read-json-body';
import { isSupportedLanguage } from '@/lib/i18n/language-preference';
import { rateLimitClientAddress, type RateLimitRule } from '@/lib/security/rate-limit';
import { throttleRules } from '@/lib/security/throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';
import { isCalendarDate } from '@/lib/utils';
import { evaluateRefundEligibility } from './eligibility';
import {
  REFUND_POLICY,
  REFUND_PRODUCT_KINDS,
  REFUND_REASONS,
  REFUND_SERVICE_TIERS,
  type RefundEvaluation,
  type RefundLanguage,
  type RefundPriority,
  type RefundProductKind,
  type RefundReason,
  type RefundServiceTier,
} from './policy';
import {
  REFUND_FIELD_LIMITS as L,
  checkEmail,
  checkOrderReference,
  checkPhone,
  normalizeOrderReference,
  reasonFitsProduct,
} from './validation';

export { rejectCrossOrigin };

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const REF_LENGTH = 6;
const REFUND_MAX_BODY_BYTES = 16 * 1024;
const MAX_RECENT_IDS = 500;
const DEDUPE_TTL_MS = 30 * 60 * 1_000;
const SHARED_IP_FALLBACK_LIMIT = 60;

/** Reference a customer quotes (`RF-` + 6 Crockford-like chars without 0/O/1/I). */
function generateRefundReference(): string {
  if (!globalThis.crypto?.getRandomValues) throw new Error('Secure random number generation is unavailable.');
  const values = new Uint32Array(REF_LENGTH);
  globalThis.crypto.getRandomValues(values);
  return `RF-${Array.from(values, (value) => REF_ALPHABET[value % REF_ALPHABET.length]).join('')}`;
}

const blankToUndefined = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value);

export const refundSubmissionSchema = z
  .object({
    clientRequestId: z.uuid(),
    language: z.string().refine(isSupportedLanguage, 'Unsupported language.'),
    productKind: z.enum(REFUND_PRODUCT_KINDS),
    serviceTier: z.enum(REFUND_SERVICE_TIERS).optional(),
    orderReference: z
      .string()
      .transform(normalizeOrderReference)
      .refine((value) => checkOrderReference(value) === null, 'Enter the booking reference, voucher code or order number.'),
    contactName: z.string().trim().min(1).max(L.nameMax),
    email: z.string().trim().max(L.emailMax).refine((value) => checkEmail(value) === null, 'Enter a valid email address.'),
    phone: z.string().trim().refine((value) => checkPhone(value) === null, 'Enter a valid phone number.'),
    sessionDate: z.preprocess(
      blankToUndefined,
      z.string().trim().refine(isCalendarDate, 'Use a real calendar date (YYYY-MM-DD).').optional()
    ),
    sessionTime: z.preprocess(
      blankToUndefined,
      z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm.').optional()
    ),
    reason: z.enum(REFUND_REASONS),
    message: z.preprocess(blankToUndefined, z.string().trim().max(L.messageMax).optional()),
    acceptedTruth: z.literal(true, 'Confirm that the information is true.'),
    acceptedRules: z.literal(true, 'Confirm that you accept the refund rules.'),
  })
  .superRefine((value, context) => {
    if (!reasonFitsProduct(value.productKind, value.reason)) {
      context.addIssue({ code: 'custom', path: ['reason'], message: 'This reason does not apply to that product.' });
    }
    if (value.sessionTime && !value.sessionDate) {
      context.addIssue({ code: 'custom', path: ['sessionDate'], message: 'Add the session date as well.' });
    }
  });

export type RefundSubmission = z.infer<typeof refundSubmissionSchema>;
export type RefundStatus = 'new' | 'reviewing' | 'resolved';

export interface StoredRefundRequest {
  id: string;
  reference: string;
  clientRequestId: string;
  productKind: RefundProductKind;
  serviceTier: RefundServiceTier;
  reason: RefundReason;
  orderReference: string;
  contactName: string;
  email: string;
  phone: string;
  sessionDate: string | null;
  sessionTime: string | null;
  verification: 'unverified';
  message: string | null;
  language: RefundLanguage;
  priority: RefundPriority;
  evaluation: RefundEvaluation;
  status: RefundStatus;
  submittedAt: string;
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
  duplicate: boolean;
  evaluation: Pick<RefundEvaluation, 'outcome' | 'clauses' | 'alsoPossible'> & { urgent: boolean };
  acknowledged: boolean;
}

export function refundDeskContact() {
  const { email, phoneInternational, whatsappHref } = FACILITY_INFO.contact;
  return { email, phone: phoneInternational, whatsapp: whatsappHref };
}

export async function readRefundJson(request: Request): Promise<{ body: unknown } | { error: NextResponse }> {
  const read = await readJsonBody(request, { maxBytes: REFUND_MAX_BODY_BYTES, requireJsonContentType: true });
  return read.ok ? { body: read.body } : { error: read.response };
}

export function throttleRefundRequest(rules: RateLimitRule[]): Promise<NextResponse | null> {
  return throttleRules(rules, {
    tooManyMessage: 'Too many requests. Please wait and try again.',
    unavailableMessage: 'Refund requests are temporarily unavailable. Please try again shortly.',
    errorLogLabel: 'Refund request rate limiter failed.',
    sequential: true,
    sharedIpFallbackLimit: SHARED_IP_FALLBACK_LIMIT,
  });
}

export const refundClientAddress = rateLimitClientAddress;
export const isRefundMailConfigured = (): boolean => isSendgridConfiguredNow();

export function refundInbox(): string {
  const configured = process.env.REFUND_NOTIFY_EMAIL?.trim();
  return hasUsableValue(configured) && configured.includes('@') ? configured : FACILITY_INFO.contact.email;
}

const senderEmail = (): string => process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'info@simdream.co.il';
const row = (label: string, value: string) =>
  `<tr><td style="padding:6px 12px;color:#475569;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 12px;color:#0f172a">${value}</td></tr>`;

function staffNoticeHtml(request: StoredRefundRequest): string {
  const { evaluation } = request;
  const session = request.sessionDate
    ? `${request.sessionDate}${request.sessionTime ? ` ${request.sessionTime}` : ''}${evaluation.facts.sessionTimeAssumed ? ' (time assumed)' : ''}`
    : 'not given';
  const rows = [
    row('Reference', `<strong>${escapeHtml(request.reference)}</strong>`),
    row('Priority', escapeHtml(request.priority.toUpperCase())),
    row('Likely outcome', `${escapeHtml(evaluation.outcome)} (rules ${escapeHtml(evaluation.clauses.join(', ') || 'none')}; ${escapeHtml(evaluation.coverage)} coverage)`),
    row('Order check', 'NOT verified, check the order by hand'),
    row('Product', escapeHtml(request.productKind === 'flight' ? `${request.productKind} (${request.serviceTier})` : request.productKind)),
    row('Order reference', escapeHtml(request.orderReference)),
    row('Order date', 'unknown'),
    row('Session', escapeHtml(session)),
    row('Reason', escapeHtml(request.reason)),
    row('Name', escapeHtml(request.contactName)),
    row('Email', escapeHtml(request.email)),
    row('Phone', escapeHtml(request.phone)),
    row('Language', escapeHtml(request.language)),
    row('Flags', escapeHtml(evaluation.staff.flags.join(', ') || 'none')),
    row('Message', request.message ? escapeHtml(request.message).replace(/\n/g, '<br>') : '-'),
  ].join('');
  return `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#0f172a">
  <h2 style="margin:0 0 12px">Refund request ${escapeHtml(request.reference)}</h2>
  <p style="color:#475569">Nothing has been refunded or changed. The outcome below is the rules' likely result, for triage only.</p>
  <table style="border-collapse:collapse;width:100%;background:#f8fafc">${rows}</table>
  <p style="color:#475569;font-size:13px">Rules: ${escapeHtml(FACILITY_INFO.primaryDomain + REFUND_POLICY.rulesPath)}</p>
</div>`;
}

async function sendRefundStaffNotice(request: StoredRefundRequest): Promise<boolean> {
  if (!isSendgridConfiguredNow()) return false;
  try {
    await sendSendgridMail({
      to: refundInbox(),
      from: senderEmail(),
      replyTo: request.email,
      subject: `[Refund request ${request.reference}] ${request.priority.toUpperCase()}: ${request.evaluation.outcome}`,
      html: staffNoticeHtml(request),
    });
    return true;
  } catch (error) {
    console.error('Refund staff notification failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}

interface RecentRefundEntry {
  status: 'pending' | 'done';
  receipt: RefundReceipt;
}

const recentByDedupeKey = createTtlCache<string, RecentRefundEntry>({
  maxEntries: MAX_RECENT_IDS,
  ttlMs: DEDUPE_TTL_MS,
});

const allowLocalSimulation = (): boolean => !isProduction || process.env.ALLOW_IN_MEMORY_STORE === 'true';

async function refundDedupeKey(submission: RefundSubmission): Promise<string> {
  const material = `${submission.clientRequestId}\0${submission.email.toLowerCase()}\0${submission.orderReference}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(material));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function resetRefundRequestsForTests(): void {
  recentByDedupeKey.clear();
}

export async function submitRefundRequest(submission: RefundSubmission, now = new Date()): Promise<RefundReceipt> {
  const mailAvailable = isRefundMailConfigured();
  if (!mailAvailable && !allowLocalSimulation()) throw new RefundUnavailableError();

  const dedupeKey = await refundDedupeKey(submission);
  const nowMs = now.getTime();
  const existing = recentByDedupeKey.get(dedupeKey, nowMs);
  if (existing) {
    if (existing.status === 'pending') throw new RefundInProgressError();
    return { ...existing.receipt, duplicate: true, acknowledged: false };
  }

  const sessionDate = submission.sessionDate ?? null;
  const sessionTime = submission.sessionTime ?? null;
  const serviceTier: RefundServiceTier = submission.serviceTier ?? 'leisure';
  const evaluation = evaluateRefundEligibility({
    productKind: submission.productKind,
    serviceTier,
    reason: submission.reason,
    orderDate: null,
    sessionDateTime: sessionDate ? (sessionTime ? `${sessionDate}T${sessionTime}` : sessionDate) : null,
    requestedAt: now,
  });
  if (!evaluation.staff.flags.includes('order_not_verified')) evaluation.staff.flags.push('order_not_verified');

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

  const entry: RecentRefundEntry = { status: mailAvailable ? 'pending' : 'done', receipt };
  recentByDedupeKey.set(dedupeKey, entry, { nowMs });
  if (!mailAvailable) return receipt;

  const stored: StoredRefundRequest = {
    id: reference,
    reference,
    clientRequestId: submission.clientRequestId,
    productKind: submission.productKind,
    serviceTier,
    reason: submission.reason,
    orderReference: submission.orderReference,
    contactName: submission.contactName,
    email: submission.email.toLowerCase(),
    phone: submission.phone,
    sessionDate,
    sessionTime,
    verification: 'unverified',
    message: submission.message ?? null,
    language: submission.language,
    priority: evaluation.staff.priority,
    evaluation,
    status: 'new',
    submittedAt,
  };

  try {
    const staffNotified = await sendRefundStaffNotice(stored);
    if (!staffNotified) throw new RefundUnavailableError();
  } catch (error) {
    recentByDedupeKey.delete(dedupeKey);
    throw error;
  }

  entry.status = 'done';
  return { ...receipt };
}
