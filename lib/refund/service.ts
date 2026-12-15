import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { hasUsableValue, isProduction } from '@/lib/config/server-env';
import { readJsonBody } from '@/lib/http/read-json-body';
import { isSupportedLanguage } from '@/lib/i18n/language-preference';
import { rateLimitClientAddress, type RateLimitRule } from '@/lib/security/rate-limit';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleRules } from '@/lib/security/throttle';
import { escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';
import { isCalendarDate } from '@/lib/utils';
import { getManagedWixAppCredentials } from '@/lib/wix/managed-app-auth';
import { evaluateRefundEligibility } from './eligibility';
import {
  REFUND_POLICY,
  REFUND_PRODUCT_KINDS,
  REFUND_PURCHASE_CHANNELS,
  REFUND_REASONS,
  type RefundEvaluation,
  type RefundLanguage,
  type RefundPriority,
  type RefundProductKind,
  type RefundPurchaseChannel,
  type RefundReason,
} from './policy';
import { formatRefundIls } from './presenter';
import {
  REFUND_FIELD_LIMITS as L,
  checkEmail,
  checkOrderReference,
  checkPhone,
  normalizeOrderReference,
  reasonFitsProduct,
} from './validation';
import { lookupWixOrderForRefund } from './wix-order-lookup';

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
    purchaseChannel: z.enum(REFUND_PURCHASE_CHANNELS).optional(),
    extendedConsumerRight: z.boolean().optional(),
    orderReference: z
      .string()
      .transform(normalizeOrderReference)
      .refine((value) => checkOrderReference(value) === null, 'Enter the invoice, booking reference, or voucher code.'),
    orderDate: z.preprocess(
      blankToUndefined,
      z.string().trim().refine(isCalendarDate, 'Use a real calendar date (YYYY-MM-DD).').optional()
    ),
    paidIls: z.preprocess(
      blankToUndefined,
      z.number().finite().min(0).max(L.maxPaidIls).optional()
    ),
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
export type RefundVerification = 'wix_verified' | 'unverified';

export interface StoredRefundRequest {
  id: string;
  reference: string;
  clientRequestId: string;
  productKind: RefundProductKind;
  purchaseChannel: RefundPurchaseChannel;
  extendedConsumerRight: boolean;
  reason: RefundReason;
  orderReference: string;
  orderDate: string | null;
  paidIls: number | null;
  contactName: string;
  email: string;
  phone: string;
  sessionDate: string | null;
  sessionTime: string | null;
  verification: RefundVerification;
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
  evaluation: Pick<RefundEvaluation, 'outcome' | 'clauses' | 'alsoPossible'> & {
    urgent: boolean;
    estimatedNetRefundIls?: number;
    cancellationFeeIls?: number;
  };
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

function formatAmountRow(request: StoredRefundRequest): string {
  const { amounts } = request.evaluation;
  if (request.paidIls === null) return 'unknown';
  const source = request.verification === 'wix_verified' ? 'verified from order' : 'customer-entered, verify against invoice';
  if (amounts.estimatedNetRefundIls !== undefined && amounts.cancellationFeeIls !== undefined) {
    return `${formatRefundIls(request.paidIls)} (${source}) — fee ${formatRefundIls(amounts.cancellationFeeIls)}, est. refund ${formatRefundIls(amounts.estimatedNetRefundIls)}`;
  }
  return `${formatRefundIls(request.paidIls)} (${source})`;
}

function staffNoticeHtml(request: StoredRefundRequest): string {
  const { evaluation } = request;
  const session = request.sessionDate
    ? `${request.sessionDate}${request.sessionTime ? ` ${request.sessionTime}` : ''}${evaluation.facts.sessionTimeAssumed ? ' (time assumed)' : ''}`
    : 'not given';
  const checkText =
    request.verification === 'wix_verified'
      ? 'VERIFIED against order system (date & amount matched)'
      : 'NOT verified, check the order by hand';
  const orderDateText = request.orderDate
    ? `${request.orderDate}${request.verification === 'wix_verified' ? ' (verified)' : ' (unverified)'}`
    : 'unknown';
  const rows = [
    row('Reference', `<strong>${escapeHtml(request.reference)}</strong>`),
    row('Priority', escapeHtml(request.priority.toUpperCase())),
    row('Likely outcome', `${escapeHtml(evaluation.outcome)} (rules ${escapeHtml(evaluation.clauses.join(', ') || 'none')}; ${escapeHtml(evaluation.coverage)} coverage)`),
    row('Order check', escapeHtml(checkText)),
    row('Product', escapeHtml(request.productKind)),
    row('Purchase channel', escapeHtml(request.purchaseChannel)),
    row('Protected consumer (§14C1)', escapeHtml(request.extendedConsumerRight ? 'Yes — verify certificate if needed (Clause 4.20)' : 'No')),
    row('Order / Invoice ref', escapeHtml(request.orderReference)),
    row('Purchase date', escapeHtml(orderDateText)),
    row('Paid & est. refund', escapeHtml(formatAmountRow(request))),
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

  let verification: RefundVerification = 'unverified';
  let resolvedOrderDate = submission.orderDate ?? null;
  let resolvedPaidIls = submission.paidIls ?? null;
  let resolvedSessionDate = submission.sessionDate ?? null;
  let resolvedSessionTime = submission.sessionTime ?? null;
  let alreadyCanceled = false;

  if (resolvedOrderDate && getManagedWixAppCredentials()) {
    try {
      const lookup = await lookupWixOrderForRefund(submission.orderReference, resolvedOrderDate);
      if (lookup.status === 'matched') {
        verification = 'wix_verified';
        resolvedOrderDate = lookup.orderDate;
        resolvedPaidIls = lookup.paidIls;
        alreadyCanceled = lookup.alreadyCanceled;
        resolvedSessionDate ??= lookup.sessionDate;
        resolvedSessionTime ??= lookup.sessionTime;
      }
    } catch {
      // Never block a statutory cancellation submission if upstream lookup fails (Clauses 4.21–4.22).
    }
  }

  const purchaseChannel: RefundPurchaseChannel = submission.purchaseChannel ?? 'distance';
  const extendedConsumerRight = submission.extendedConsumerRight ?? false;

  const evaluation = evaluateRefundEligibility({
    productKind: submission.productKind,
    purchaseChannel,
    extendedConsumerRight,
    reason: submission.reason,
    orderDate: resolvedOrderDate,
    paidIls: resolvedPaidIls,
    alreadyCanceled,
    sessionDateTime: resolvedSessionDate
      ? resolvedSessionTime
        ? `${resolvedSessionDate}T${resolvedSessionTime}`
        : resolvedSessionDate
      : null,
    requestedAt: now,
  });
  if (verification === 'unverified' && !evaluation.staff.flags.includes('order_not_verified')) {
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
      ...(evaluation.amounts.estimatedNetRefundIls !== undefined
        ? { estimatedNetRefundIls: evaluation.amounts.estimatedNetRefundIls }
        : {}),
      ...(evaluation.amounts.cancellationFeeIls !== undefined
        ? { cancellationFeeIls: evaluation.amounts.cancellationFeeIls }
        : {}),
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
    purchaseChannel,
    extendedConsumerRight,
    reason: submission.reason,
    orderReference: submission.orderReference,
    orderDate: resolvedOrderDate,
    paidIls: resolvedPaidIls,
    contactName: submission.contactName,
    email: submission.email.toLowerCase(),
    phone: submission.phone,
    sessionDate: resolvedSessionDate,
    sessionTime: resolvedSessionTime,
    verification,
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
