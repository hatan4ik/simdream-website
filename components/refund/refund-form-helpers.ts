import {
  checkOrderDate,
  checkSessionDate,
  checkSessionTime,
  evaluateRefundEligibility,
  hasSessionFields,
  normalizeOrderReference,
  parsePaidIls,
  parseUsedSessionsCount,
  reasonFitsProduct,
  type RefundEvaluation,
  type RefundProductKind,
  type RefundReason,
  type SubscriptionAudience,
  type SubscriptionSessionMinutes,
} from '@/lib/refund';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import {
  DEFAULT_REASON,
  type BannerKind,
  type OrderLookupState,
  type RefundFormValues,
  type SubmitPhase,
} from './refund-form-types';

export interface OrderLookupResponseBody {
  status?: string;
  orderNumber?: string;
  orderDate?: string;
  paidIls?: number;
  alreadyRefundedIls?: number;
  alreadyCanceled?: boolean;
  detectedProductKind?: RefundProductKind | null;
  detectedSubscriptionAudience?: SubscriptionAudience | null;
  detectedSubscriptionMinutes?: SubscriptionSessionMinutes | null;
  sessionDate?: string | null;
  sessionTime?: string | null;
}

/** Updates one form field while enforcing cross-field invariants (reason compatibility, channel, PRO minimum). */
export function applyFieldChange<K extends keyof RefundFormValues>(
  current: RefundFormValues,
  field: K,
  value: RefundFormValues[K]
): RefundFormValues {
  const next = { ...current, [field]: value };
  if (field === 'productKind' && next.reason && !reasonFitsProduct(next.productKind, next.reason)) next.reason = '';
  if (field === 'purchaseChannel' && value === 'in_person') {
    next.extendedConsumerRight = false;
    next.hadStaffConversation = false;
  }
  if (field === 'purchaseChannel' && value === 'distance') {
    next.paidWithGiftVoucher = false;
  }
  if (field === 'extendedConsumerRight' && value === false) {
    next.hadStaffConversation = false;
  }
  if (field === 'productKind' && value === 'corporate_b2b') {
    next.extendedConsumerRight = false;
    next.hadStaffConversation = false;
    next.paidWithGiftVoucher = false;
  }
  if (field === 'subscriptionAudience' && value === 'pro' && next.subscriptionMinutes === 30) {
    next.subscriptionMinutes = 60;
  }
  return next;
}

/** Merges a verified Wix order lookup response into current form values without clobbering `voucher_booking`. */
export function applyOrderLookupMatch(
  current: RefundFormValues,
  body: OrderLookupResponseBody,
  matchedPaid: number
): RefundFormValues {
  const keepVoucherBooking =
    current.productKind === 'voucher_booking' &&
    (body.detectedProductKind === 'flight' ||
      body.detectedProductKind === 'pro_flight' ||
      body.detectedProductKind === 'voucher');
  const nextKind = keepVoucherBooking ? current.productKind : (body.detectedProductKind ?? current.productKind);
  const nextAudience = body.detectedSubscriptionAudience ?? current.subscriptionAudience;
  const nextMinutes =
    body.detectedSubscriptionMinutes ??
    (nextAudience === 'pro' && current.subscriptionMinutes === 30 ? 60 : current.subscriptionMinutes);
  return {
    ...current,
    productKind: nextKind,
    subscriptionAudience: nextAudience,
    subscriptionMinutes: nextMinutes,
    reason: current.reason && !reasonFitsProduct(nextKind, current.reason) ? '' : current.reason,
    paidIls: String(matchedPaid),
    sessionDate: body.sessionDate ?? current.sessionDate,
    sessionTime: body.sessionTime ?? current.sessionTime,
  };
}

/** Builds the `matched` lookup state from a verified lookup response body. */
export function buildMatchedLookupState(
  body: OrderLookupResponseBody & { orderNumber: string },
  fallbackOrderDate: string,
  matchedPaid: number
): Extract<OrderLookupState, { status: 'matched' }> {
  return {
    status: 'matched',
    orderNumber: body.orderNumber,
    orderDate: body.orderDate ?? fallbackOrderDate,
    paidIls: matchedPaid,
    alreadyRefundedIls: typeof body.alreadyRefundedIls === 'number' ? body.alreadyRefundedIls : 0,
    alreadyCanceled: body.alreadyCanceled === true,
  };
}

/** Computes live Chapter 4 refund eligibility from current form values, lookup state, and clock. */
export function evaluateRefundForm(
  values: RefundFormValues,
  lookupState: OrderLookupState,
  now: Date | null
): RefundEvaluation | null {
  if (!now) return null;
  const kind = values.productKind;
  const reason = (values.reason || DEFAULT_REASON[kind]) as RefundReason;
  const sessionActive = hasSessionFields(kind);
  const hasDate = sessionActive && checkSessionDate(values.sessionDate) === null && values.sessionDate !== '';
  const alreadyCanceled = lookupState.status === 'matched' && lookupState.alreadyCanceled;
  const needsDate =
    !alreadyCanceled &&
    (kind === 'flight' || kind === 'pro_flight') &&
    reason !== 'centre_fault' &&
    reason !== 'duplicate_payment' &&
    reason !== 'force_majeure';
  if (needsDate && !hasDate) return null;
  const time = sessionActive && checkSessionTime(values.sessionTime) === null ? values.sessionTime : '';
  const validOrderDate = values.orderDate && checkOrderDate(values.orderDate) === null ? values.orderDate : null;
  const paidIls = parsePaidIls(values.paidIls);
  const usedSessionsCount = kind === 'subscription' ? parseUsedSessionsCount(values.subscriptionUsedSessions) : null;
  const alreadyRefundedIls =
    lookupState.status === 'matched' && lookupState.alreadyRefundedIls > 0 ? lookupState.alreadyRefundedIls : null;

  return evaluateRefundEligibility({
    productKind: kind,
    purchaseChannel: values.purchaseChannel,
    extendedConsumerRight: values.extendedConsumerRight,
    hadStaffConversation: values.hadStaffConversation,
    paidWithGiftVoucher: values.paidWithGiftVoucher,
    reason,
    orderDate: validOrderDate,
    paidIls,
    alreadyRefundedIls,
    alreadyCanceled,
    sessionDateTime: hasDate ? (time ? `${values.sessionDate}T${time}` : values.sessionDate) : null,
    ...(kind === 'subscription' && paidIls !== null && usedSessionsCount !== null
      ? {
          subscription: {
            paidIls,
            audience: values.subscriptionAudience,
            usedSessions: { [values.subscriptionMinutes]: usedSessionsCount },
          },
        }
      : {}),
    requestedAt: now,
  });
}

/** Builds the JSON body sent to `POST /api/refund-requests`. */
export function buildRefundSubmitPayload(
  values: RefundFormValues,
  clientRequestId: string,
  language: string
): Record<string, unknown> {
  const sessionActive = hasSessionFields(values.productKind);
  const paidAmount = parsePaidIls(values.paidIls);
  const usedSessionsCount =
    values.productKind === 'subscription' ? parseUsedSessionsCount(values.subscriptionUsedSessions) : null;

  return {
    clientRequestId,
    language,
    productKind: values.productKind,
    purchaseChannel: values.purchaseChannel,
    extendedConsumerRight: values.purchaseChannel === 'distance' && values.productKind !== 'corporate_b2b' ? values.extendedConsumerRight : false,
    hadStaffConversation:
      values.purchaseChannel === 'distance' && values.productKind !== 'corporate_b2b' && values.extendedConsumerRight
        ? values.hadStaffConversation
        : false,
    paidWithGiftVoucher: values.purchaseChannel === 'in_person' && values.productKind !== 'corporate_b2b' ? values.paidWithGiftVoucher : false,
    orderReference: normalizeOrderReference(values.orderReference) || undefined,
    orderDate: values.orderDate || undefined,
    paidIls: paidAmount ?? undefined,
    ...(values.productKind === 'subscription' && usedSessionsCount !== null
      ? {
          subscription: {
            audience: values.subscriptionAudience,
            sessionMinutes: values.subscriptionMinutes,
            usedSessionsCount,
          },
        }
      : {}),
    contactName: values.name.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    sessionDate: sessionActive && values.sessionDate ? values.sessionDate : undefined,
    sessionTime: sessionActive && values.sessionDate && values.sessionTime ? values.sessionTime : undefined,
    reason: values.reason,
    message: values.message.trim() || undefined,
    acceptedTruth: true,
    acceptedRules: true,
    [HONEYPOT_FIELD]: values[HONEYPOT_FIELD],
  };
}

/** Maps a `POST /api/refund-requests` HTTP status and JSON body into UI submit phase + error banner. */
export function parseRefundSubmitResponse(
  status: number,
  body: Record<string, unknown> | null
): { submit: SubmitPhase; banner: BannerKind } {
  if (status === 201 && body && typeof body.reference === 'string') {
    const evaluationBody = (body.evaluation ?? {}) as { urgent?: boolean };
    return {
      submit: {
        phase: 'done',
        receipt: {
          reference: body.reference,
          receivedAt: String(body.receivedAt ?? new Date().toISOString()),
          duplicate: body.duplicate === true,
          acknowledged: body.acknowledged === true,
          urgent: evaluationBody.urgent === true,
        },
      },
      banner: null,
    };
  }
  if (status === 503) return { submit: { phase: 'unavailable' }, banner: null };
  return {
    submit: { phase: 'editing' },
    banner: status === 429 ? 'rateLimited' : status === 400 ? 'invalid' : 'server',
  };
}
