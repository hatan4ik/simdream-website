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
  if (amounts.subscription && amounts.estimatedNetRefundIls !== undefined && amounts.cancellationFeeIls !== undefined) {
    return `${formatIls(request.paidIls)} (${source}${prior}) — used sessions value ${formatIls(amounts.subscription.usedValueIls)}, fee ${formatIls(amounts.cancellationFeeIls)}, est. refund ${formatIls(amounts.estimatedNetRefundIls)}`;
  }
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
    row(
      'Protected consumer (§14C1)',
      escapeHtml(
        request.extendedConsumerRight
          ? request.hadStaffConversation
            ? 'Yes (with staff conversation) — verify certificate & conversation record (Clause 4.20 / §14C1(d))'
            : 'Claimed WITHOUT staff conversation — standard 14-day window applies (§14C1(b))'
          : 'No'
      )
    ),
    ...(request.paidWithGiftVoucher
      ? [row('Paid with voucher (Reg. 6(c))', 'Yes — on-premises voucher-paid purchase excluded from statutory cash refund (Clause 4.19)')]
      : []),
    ...(evaluation.staff.flags.includes('in_person_card_clearing_fee_reg5b')
      ? [row('Card clearing fee (Reg. 5(b))', 'Eligible in-person card refund: proven credit-card clearing fee may also be deducted under Reg. 5(b)')]
      : []),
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

const RECEIPT_COPY: Record<string, {
  dir: 'rtl' | 'ltr';
  subjectPrefix: string;
  heading: string;
  body: string;
  referenceLabel: string;
  orderLabel: string;
  orderMissing: string;
  receivedLabel: string;
  sessionLabel: string;
}> = {
  he: {
    dir: 'rtl',
    subjectPrefix: 'אישור קבלת פנייה לביטול / שינוי מועד — SimDream',
    heading: 'SimDream ישראל',
    body: 'קיבלנו את הפנייה שלכם ותיעדנו אותה לבדיקה. שמרו את מספר האסמכתא לתיעוד.',
    referenceLabel: 'אסמכתא',
    orderLabel: 'הזמנה',
    orderMissing: 'לא צוין',
    receivedLabel: 'מועד קבלה (UTC)',
    sessionLabel: 'מועד טיסה',
  },
  en: {
    dir: 'ltr',
    subjectPrefix: 'SimDream — Cancellation / Reschedule Request Received',
    heading: 'SimDream Israel',
    body: 'We received your request and logged it for review. Keep this reference for your records.',
    referenceLabel: 'Reference',
    orderLabel: 'Order',
    orderMissing: 'not provided',
    receivedLabel: 'Received (UTC)',
    sessionLabel: 'Session',
  },
  ru: {
    dir: 'ltr',
    subjectPrefix: 'SimDream — Запрос на отмену / перенос получен',
    heading: 'SimDream Израиль',
    body: 'Мы получили ваш запрос и передали его на рассмотрение. Сохраните этот номер для справки.',
    referenceLabel: 'Номер обращения',
    orderLabel: 'Заказ',
    orderMissing: 'не указан',
    receivedLabel: 'Получено (UTC)',
    sessionLabel: 'Дата полёта',
  },
  fr: {
    dir: 'ltr',
    subjectPrefix: 'SimDream — Demande d’annulation / report reçue',
    heading: 'SimDream Israël',
    body: 'Nous avons bien reçu votre demande et l’avons enregistrée pour traitement. Conservez cette référence.',
    referenceLabel: 'Référence',
    orderLabel: 'Commande',
    orderMissing: 'non renseignée',
    receivedLabel: 'Reçu (UTC)',
    sessionLabel: 'Séance',
  },
  ar: {
    dir: 'rtl',
    subjectPrefix: 'SimDream — تم استلام طلب الإلغاء / إعادة الجدولة',
    heading: 'SimDream إسرائيل',
    body: 'استلمنا طلبك وتم تسجيله للمراجعة. يرجى الاحتفاظ بهذا الرقم المرجعي للسجلات.',
    referenceLabel: 'المرجع',
    orderLabel: 'الطلب',
    orderMissing: 'غير محدد',
    receivedLabel: 'وقت الاستلام (UTC)',
    sessionLabel: 'موعد الرحلة',
  },
  es: {
    dir: 'ltr',
    subjectPrefix: 'SimDream — Solicitud de cancelación / cambio recibida',
    heading: 'SimDream Israel',
    body: 'Recibimos tu solicitud y la registramos para su revisión. Conserva esta referencia.',
    referenceLabel: 'Referencia',
    orderLabel: 'Pedido',
    orderMissing: 'no indicado',
    receivedLabel: 'Recibido (UTC)',
    sessionLabel: 'Sesión',
  },
  de: {
    dir: 'ltr',
    subjectPrefix: 'SimDream — Stornierungs- / Umbuchungsanfrage erhalten',
    heading: 'SimDream Israel',
    body: 'Wir haben Ihre Anfrage erhalten und zur Prüfung erfasst. Bitte bewahren Sie diese Referenz auf.',
    referenceLabel: 'Referenz',
    orderLabel: 'Bestellung',
    orderMissing: 'nicht angegeben',
    receivedLabel: 'Eingegangen (UTC)',
    sessionLabel: 'Termin',
  },
};

function resolveRefundReceiptCopy(language: string) {
  return RECEIPT_COPY[language] ?? RECEIPT_COPY.en;
}

/** Subject line for the durable §14ט(ב)(4) customer confirmation email. */
export function customerReceiptSubject(request: StoredRefundRequest): string {
  const copy = resolveRefundReceiptCopy(request.language);
  return `${copy.subjectPrefix} (${request.reference})`;
}

/** Durable HTML confirmation email sent to the customer upon refund/reschedule submission. */
export function customerReceiptHtml(request: StoredRefundRequest): string {
  const copy = resolveRefundReceiptCopy(request.language);
  const rows = [
    row(copy.referenceLabel, `<strong dir="ltr">${escapeHtml(request.reference)}</strong>`),
    row(copy.orderLabel, request.orderReference ? `<span dir="ltr">${escapeHtml(request.orderReference)}</span>` : escapeHtml(copy.orderMissing)),
    row(copy.receivedLabel, `<span dir="ltr">${escapeHtml(request.submittedAt)}</span>`),
    ...(request.sessionDate
      ? [row(copy.sessionLabel, `<span dir="ltr">${escapeHtml(`${request.sessionDate}${request.sessionTime ? ` ${request.sessionTime}` : ''}`)}</span>`)]
      : []),
  ].join('');
  return `<div dir="${copy.dir}" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a">
  <h2 style="margin:0 0 12px">${escapeHtml(copy.heading)} — <span dir="ltr">${escapeHtml(request.reference)}</span></h2>
  <p style="color:#334155">${escapeHtml(copy.body)}</p>
  <table style="border-collapse:collapse;width:100%;background:#f8fafc">${rows}</table>
  <p dir="ltr" style="color:#475569;font-size:13px;margin-top:16px">${escapeHtml(FACILITY_INFO.contact.phoneDisplay)} · ${escapeHtml(FACILITY_INFO.contact.email)} · ${escapeHtml(FACILITY_INFO.primaryDomain + REFUND_POLICY.rulesPath)}</p>
</div>`;
}
