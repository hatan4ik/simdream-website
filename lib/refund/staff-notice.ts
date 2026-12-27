import 'server-only';

import { FACILITY_INFO } from '@/lib/config/facility-info';
import { escapeHtml } from '@/lib/sendgrid-transport';
import { formatIls } from '@/lib/utils';
import { REFUND_POLICY } from './policy';
import type { StoredRefundRequest } from './service';

const row = (label: string, value: string) =>
  `<tr><td style="padding:6px 12px;color:#475569;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 12px;color:#0f172a">${value}</td></tr>`;

function formatAmountRow(request: StoredRefundRequest): string {
  const { amounts } = request.evaluation;
  if (request.paidIls === null) return 'unknown';
  const source = request.verification === 'wix_verified' ? 'verified from order' : 'customer-entered, verify against invoice';
  const prior =
    amounts.alreadyRefundedIls !== undefined && amounts.alreadyRefundedIls > 0
      ? `, already refunded ${formatIls(amounts.alreadyRefundedIls)}`
      : '';
  if (amounts.estimatedNetRefundIls !== undefined && amounts.cancellationFeeIls !== undefined) {
    return `${formatIls(request.paidIls)} (${source}${prior}) — fee ${formatIls(amounts.cancellationFeeIls)}, est. refund ${formatIls(amounts.estimatedNetRefundIls)}`;
  }
  if (amounts.subscription) {
    return `${formatIls(request.paidIls)} (${source}${prior}) — used sessions value ${formatIls(amounts.subscription.usedValueIls)}, est. pro-rata refund ${formatIls(amounts.subscription.refundIls)}`;
  }
  return `${formatIls(request.paidIls)} (${source}${prior})`;
}

/** Renders the operations-inbox triage HTML email for one refund submission (all fields escaped). */
export function staffNoticeHtml(request: StoredRefundRequest): string {
  const { evaluation } = request;
  const session = request.sessionDate
    ? `${request.sessionDate}${request.sessionTime ? ` ${request.sessionTime}` : ''}${evaluation.facts.sessionTimeAssumed ? ' (time assumed)' : ''}`
    : 'not given';
  const checkText =
    request.verification === 'wix_verified'
      ? 'VERIFIED against order system (date, email & amount matched)'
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
    row('Order / Invoice ref', escapeHtml(request.orderReference ?? 'not provided — locate by name/email/phone')),
    row('Purchase date', escapeHtml(orderDateText)),
    row('Paid & est. refund', escapeHtml(formatAmountRow(request))),
    ...(request.subscriptionUsage
      ? [
          row(
            'Subscription usage',
            escapeHtml(
              `${request.subscriptionUsage.audience === 'pro' ? 'PRO' : 'Consumer'} · ${request.subscriptionUsage.sessionMinutes}m · ${request.subscriptionUsage.usedSessionsCount} used`
            )
          ),
        ]
      : []),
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

const RECEIPT_SUBJECT_PREFIX: Record<string, string> = {
  he: 'אישור קבלת פנייה לביטול / שינוי מועד — SimDream',
  en: 'SimDream — Cancellation / Reschedule Request Received',
  ru: 'SimDream — Запрос на отмену / перенос получен',
  fr: 'SimDream — Demande d’annulation / report reçue',
  ar: 'SimDream — تم استلام طلب الإلغاء / إعادة الجدولة',
  es: 'SimDream — Solicitud de cancelación / cambio recibida',
  de: 'SimDream — Stornierungs- / Umbuchungsanfrage erhalten',
};

/** Subject line for the durable §14ט(ב)(4) customer confirmation email. */
export function customerReceiptSubject(request: StoredRefundRequest): string {
  const prefix = RECEIPT_SUBJECT_PREFIX[request.language] ?? RECEIPT_SUBJECT_PREFIX.en;
  return `${prefix} (${request.reference})`;
}

/** Durable HTML confirmation email sent to the customer upon refund/reschedule submission. */
export function customerReceiptHtml(request: StoredRefundRequest): string {
  const isRtl = request.language === 'he' || request.language === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const rows = [
    row('Reference / אסמכתא', `<strong>${escapeHtml(request.reference)}</strong>`),
    row('Order / הזמנה', escapeHtml(request.orderReference ?? 'לא צוין / not provided')),
    row('Received (UTC) / מועד קבלה', escapeHtml(request.submittedAt)),
    ...(request.sessionDate
      ? [row('Session / מועד טיסה', escapeHtml(`${request.sessionDate}${request.sessionTime ? ` ${request.sessionTime}` : ''}`))]
      : []),
  ].join('');
  return `<div dir="${dir}" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a">
  <h2 style="margin:0 0 12px">SimDream Israel — ${escapeHtml(request.reference)}</h2>
  <p style="color:#334155">We received your request and logged it for review. Keep this reference for your records.</p>
  <table style="border-collapse:collapse;width:100%;background:#f8fafc">${rows}</table>
  <p style="color:#475569;font-size:13px;margin-top:16px">${escapeHtml(FACILITY_INFO.contact.phoneDisplay)} · ${escapeHtml(FACILITY_INFO.contact.email)} · ${escapeHtml(FACILITY_INFO.primaryDomain + REFUND_POLICY.rulesPath)}</p>
</div>`;
}
