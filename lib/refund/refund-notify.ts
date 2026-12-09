import 'server-only';

import { FACILITY_INFO } from '@/lib/config/facility-info';
import { hasUsableValue } from '@/lib/config/server-env';
import { escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';
import { REFUND_POLICY } from './refund-policy';
import type { StoredRefundRequest } from './refund-service';

/**
 * Staff notification email for a refund request, over the transport the booking confirmations
 * already use (`lib/sendgrid.ts`, SendGrid, configured by SENDGRID_API_KEY), addressed to the
 * business inbox (`REFUND_NOTIFY_EMAIL`, else the desk address from facility config) with
 * Reply-To set to the customer. Never throws: a failed send is reported as `false`, and only
 * the error name is logged.
 */
function senderEmail(): string {
  return process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'info@simdream.co.il';
}

export const isRefundMailConfigured = (): boolean => isSendgridConfiguredNow();

/** The inbox that receives new refund requests. */
export function refundInbox(): string {
  const configured = process.env.REFUND_NOTIFY_EMAIL?.trim();
  return hasUsableValue(configured) && configured.includes('@') ? configured : FACILITY_INFO.contact.email;
}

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
    row('Order check', request.verification === 'verified' ? `Verified: ${escapeHtml(request.packageTitle ?? request.productKind)}` : 'NOT verified, check the order by hand'),
    row('Product', escapeHtml(request.productKind)),
    row('Order reference', escapeHtml(request.orderReference)),
    row('Order date', escapeHtml(request.orderDate ?? 'unknown')),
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

export async function sendRefundStaffNotice(request: StoredRefundRequest): Promise<boolean> {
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
