import 'server-only';

import { NextResponse } from 'next/server';
import { createTtlCache } from '@/lib/cache/ttl-cache';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { hasUsableValue, isProduction } from '@/lib/config/server-env';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { sha256Hex } from '@/lib/security/web-crypto';
import { defaultSenderEmail, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';
import { getManagedWixAppCredentials } from '@/lib/wix/managed-app-auth';
import { evaluateRefundEligibility } from './eligibility';
import type {
  RefundEvaluation,
  RefundLanguage,
  RefundPriority,
  RefundProductKind,
  RefundPurchaseChannel,
  RefundReason,
  RefundStaffFlag,
  SubscriptionAudience,
  SubscriptionSessionMinutes,
} from './policy';
import type { RefundSubmission } from './schema';
import { customerReceiptHtml, customerReceiptSubject, staffNoticeHtml } from './staff-notice';
import { lookupWixOrderForRefund } from './wix-order-lookup';

export { rejectCrossOrigin };

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const REF_LENGTH = 6;
const REFUND_MAX_BODY_BYTES = 16 * 1024;
const MAX_RECENT_IDS = 500;
const DEDUPE_TTL_MS = 30 * 60 * 1_000;

/** Reference a customer quotes (`RF-` + 6 Crockford-like chars without 0/O/1/I). */
function generateRefundReference(): string {
  if (!globalThis.crypto?.getRandomValues) throw new Error('Secure random number generation is unavailable.');
  const values = new Uint32Array(REF_LENGTH);
  globalThis.crypto.getRandomValues(values);
  return `RF-${Array.from(values, (value) => REF_ALPHABET[value % REF_ALPHABET.length]).join('')}`;
}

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
  orderReference: string | null;
  orderDate: string | null;
  paidIls: number | null;
  contactName: string;
  email: string;
  phone: string;
  sessionDate: string | null;
  sessionTime: string | null;
  subscriptionUsage: {
    audience: 'consumer' | 'pro';
    sessionMinutes: 30 | 60 | 90;
    usedSessionsCount: number;
  } | null;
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

export const isRefundMailConfigured = (): boolean => isSendgridConfiguredNow();

export function refundInbox(): string {
  const configured = process.env.REFUND_NOTIFY_EMAIL?.trim();
  return hasUsableValue(configured) && configured.includes('@') ? configured : FACILITY_INFO.contact.email;
}

async function sendRefundStaffNotice(request: StoredRefundRequest): Promise<boolean> {
  if (!isSendgridConfiguredNow()) return false;
  try {
    await sendSendgridMail({
      to: refundInbox(),
      from: defaultSenderEmail(),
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

async function sendRefundCustomerReceipt(request: StoredRefundRequest): Promise<boolean> {
  if (!isSendgridConfiguredNow()) return false;
  try {
    await sendSendgridMail({
      to: request.email,
      from: defaultSenderEmail(),
      replyTo: refundInbox(),
      subject: customerReceiptSubject(request),
      html: customerReceiptHtml(request),
    });
    return true;
  } catch (error) {
    console.warn('Refund customer receipt email failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}

interface RecentRefundEntry {
  status: 'pending' | 'done';
  receipt?: RefundReceipt;
}

// shortcut: SendGrid has no idempotency key, so per-isolate dedupe is best-effort across concurrent isolates.
const recentByDedupeKey = createTtlCache<string, RecentRefundEntry>({
  maxEntries: MAX_RECENT_IDS,
  ttlMs: DEDUPE_TTL_MS,
});

const allowLocalSimulation = (): boolean => !isProduction || process.env.ALLOW_IN_MEMORY_STORE === 'true';

function refundDedupeKey(submission: RefundSubmission): Promise<string> {
  return sha256Hex(`${submission.clientRequestId}\0${submission.email.toLowerCase()}\0${submission.orderReference ?? ''}`);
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
    if (existing.status === 'pending' || !existing.receipt) throw new RefundInProgressError();
    return { ...existing.receipt, duplicate: true, acknowledged: false };
  }

  // Reserve immediately so concurrent retries during Wix lookup cannot send duplicate staff emails.
  const entry: RecentRefundEntry = { status: 'pending' };
  recentByDedupeKey.set(dedupeKey, entry, { nowMs });

  try {
    let verification: RefundVerification = 'unverified';
    let effectiveProductKind: RefundProductKind = submission.productKind;
    let productKindMismatch = false;
    let detectedSubAudience: SubscriptionAudience | null = null;
    let detectedSubMinutes: SubscriptionSessionMinutes | null = null;
    let resolvedOrderDate = submission.orderDate ?? null;
    let resolvedPaidIls = submission.paidIls ?? null;
    let resolvedAlreadyRefundedIls = 0;
    let resolvedSessionDate = submission.sessionDate ?? null;
    let resolvedSessionTime = submission.sessionTime ?? null;
    let alreadyCanceled = false;
    let sessionDateOverriddenFromOrder = false;

    if (resolvedOrderDate && submission.orderReference && getManagedWixAppCredentials()) {
      try {
        const lookup = await lookupWixOrderForRefund(submission.orderReference, resolvedOrderDate, submission.email);
        if (lookup.status === 'matched') {
          verification = 'wix_verified';
          resolvedOrderDate = lookup.orderDate;
          resolvedPaidIls = lookup.paidIls;
          resolvedAlreadyRefundedIls = lookup.alreadyRefundedIls;
          alreadyCanceled = lookup.alreadyCanceled;
          if (lookup.detectedProductKind) {
            if (submission.productKind !== lookup.detectedProductKind) productKindMismatch = true;
            const keepVoucherBooking =
              submission.productKind === 'voucher_booking' &&
              (lookup.detectedProductKind === 'flight' ||
                lookup.detectedProductKind === 'pro_flight' ||
                lookup.detectedProductKind === 'voucher');
            if (!keepVoucherBooking) effectiveProductKind = lookup.detectedProductKind;
          }
          detectedSubAudience = lookup.detectedSubscriptionAudience ?? null;
          detectedSubMinutes = lookup.detectedSubscriptionMinutes ?? null;
          if (lookup.sessionDate) {
            const submittedDateChanged = Boolean(submission.sessionDate && submission.sessionDate !== lookup.sessionDate);
            const submittedTimeChanged = Boolean(submission.sessionTime && submission.sessionTime !== lookup.sessionTime);
            if (submittedDateChanged || submittedTimeChanged) {
              sessionDateOverriddenFromOrder = true;
            }
            resolvedSessionDate = lookup.sessionDate;
            resolvedSessionTime = lookup.sessionTime;
          }
        }
      } catch {
        // Never block a statutory cancellation submission if upstream lookup fails (Clauses 4.21–4.22).
      }
    }

    const purchaseChannel: RefundPurchaseChannel = submission.purchaseChannel ?? 'distance';
    const extendedConsumerRight = Boolean(submission.extendedConsumerRight) && purchaseChannel !== 'in_person';
    const rawSub = effectiveProductKind === 'subscription' ? (submission.subscription ?? null) : null;
    const subscriptionUsage = rawSub
      ? {
          audience: detectedSubAudience ?? rawSub.audience,
          sessionMinutes: detectedSubMinutes ?? rawSub.sessionMinutes,
          usedSessionsCount: rawSub.usedSessionsCount,
        }
      : null;
    if (rawSub && (subscriptionUsage?.audience !== rawSub.audience || subscriptionUsage?.sessionMinutes !== rawSub.sessionMinutes)) {
      productKindMismatch = true;
    }

    const evaluation = evaluateRefundEligibility({
      productKind: effectiveProductKind,
      purchaseChannel,
      extendedConsumerRight,
      reason: submission.reason,
      orderDate: resolvedOrderDate,
      paidIls: resolvedPaidIls,
      alreadyRefundedIls: resolvedAlreadyRefundedIls > 0 ? resolvedAlreadyRefundedIls : null,
      alreadyCanceled,
      sessionDateTime: resolvedSessionDate ? (resolvedSessionTime ? `${resolvedSessionDate}T${resolvedSessionTime}` : resolvedSessionDate) : null,
      ...(subscriptionUsage && resolvedPaidIls !== null
        ? {
            subscription: {
              paidIls: resolvedPaidIls,
              audience: subscriptionUsage.audience,
              usedSessions: { [subscriptionUsage.sessionMinutes]: subscriptionUsage.usedSessionsCount },
            },
          }
        : {}),
      requestedAt: now,
    });
    const addFlag = (flag: RefundStaffFlag) => {
      if (!evaluation.staff.flags.includes(flag)) evaluation.staff.flags.push(flag);
    };
    if (verification === 'unverified') addFlag('order_not_verified');
    if (sessionDateOverriddenFromOrder) addFlag('session_date_overridden_from_order');
    if (productKindMismatch) addFlag('order_product_kind_mismatch');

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
        ...(evaluation.amounts.estimatedNetRefundIls !== undefined ? { estimatedNetRefundIls: evaluation.amounts.estimatedNetRefundIls } : {}),
        ...(evaluation.amounts.cancellationFeeIls !== undefined ? { cancellationFeeIls: evaluation.amounts.cancellationFeeIls } : {}),
      },
      acknowledged: false,
    };

    if (!mailAvailable) {
      entry.receipt = receipt;
      entry.status = 'done';
      return receipt;
    }

    const stored: StoredRefundRequest = {
      id: reference,
      reference,
      clientRequestId: submission.clientRequestId,
      productKind: effectiveProductKind,
      purchaseChannel,
      extendedConsumerRight,
      reason: submission.reason,
      orderReference: submission.orderReference ?? null,
      orderDate: resolvedOrderDate,
      paidIls: resolvedPaidIls,
      contactName: submission.contactName,
      email: submission.email.toLowerCase(),
      phone: submission.phone,
      sessionDate: resolvedSessionDate,
      sessionTime: resolvedSessionTime,
      subscriptionUsage,
      verification,
      message: submission.message ?? null,
      language: submission.language,
      priority: evaluation.staff.priority,
      evaluation,
      status: 'new',
      submittedAt,
    };

    const staffNotified = await sendRefundStaffNotice(stored);
    if (!staffNotified) throw new RefundUnavailableError();

    // Only email the customer on Wix-verified orders to prevent unauthenticated email-relay abuse.
    receipt.acknowledged =
      stored.verification === 'wix_verified' ? await sendRefundCustomerReceipt(stored) : false;
    entry.receipt = receipt;
    entry.status = 'done';
    return { ...receipt };
  } catch (error) {
    recentByDedupeKey.delete(dedupeKey);
    throw error;
  }
}
