import 'server-only';

import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { Language } from '@/lib/i18n/languages';
import { isSecondaryWixLanguage } from '@/lib/i18n/locale-routing';
import { bytesToHex } from '@/lib/security/web-crypto';
import { getContactInquiryRecipient } from '@/lib/sendgrid';
import {
  defaultSenderEmail,
  escapeHtml,
  isSendgridConfiguredNow,
  sendSendgridMail,
  type SendgridMailAttachment,
} from '@/lib/sendgrid-transport';
import type { MediaReleaseSubmission, SignatureInput } from './schema';

interface ReceiptCopy {
  dir: 'rtl' | 'ltr';
  subject: (ref: string) => string;
  heading: string;
  greeting: (name: string) => string;
  body: string;
  referenceLabel: string;
  signedDateLabel: string;
  recordedLabel: string;
  legalVersionLabel: string;
  withdrawText: (email: string) => string;
  withdrawHtml: (email: string) => string;
}

const SIGNER_RECEIPT_COPY: Record<Language, ReceiptCopy> = {
  he: {
    dir: 'rtl',
    subject: (ref) => `אישור חתימה על טופס אישור צילום ומדיה — SimDream (${ref})`,
    heading: 'אישור חתימה על אישור צילום ומדיה',
    greeting: (name) => `שלום ${name},`,
    body: 'אישור הצילום והמדיה הוולונטרי שלכם (תקנון פרק 15, סעיף 15.9) נקלט ונשמר.',
    referenceLabel: 'אסמכתא',
    signedDateLabel: 'תאריך חתימה',
    recordedLabel: 'נרשם (UTC)',
    legalVersionLabel: 'גרסת מסמך',
    withdrawText: (email) => `למשיכת ההסכמה לשימוש עתידי לפי סעיף 15.7, פנו אל ${email}.`,
    withdrawHtml: (email) => `למשיכת ההסכמה לשימוש עתידי לפי סעיף 15.7, פנו אל <a href="mailto:${email}" dir="ltr">${email}</a>.`,
  },
  en: {
    dir: 'ltr',
    subject: (ref) => `SimDream Media Release Confirmation · ${ref}`,
    heading: 'SimDream Media Release Confirmation',
    greeting: (name) => `Hello ${name},`,
    body: 'Your voluntary Media Release & Waiver (Terms Chapter 15, Clause 15.9) has been recorded.',
    referenceLabel: 'Reference',
    signedDateLabel: 'Date signed',
    recordedLabel: 'Recorded (UTC)',
    legalVersionLabel: 'Legal version',
    withdrawText: (email) => `To request withdrawal of consent for future use under Clause 15.7, contact ${email}.`,
    withdrawHtml: (email) => `To request withdrawal of consent for future use under Clause 15.7, contact <a href="mailto:${email}">${email}</a>.`,
  },
  ru: {
    dir: 'ltr',
    subject: (ref) => `Подтверждение согласия на фото- и видеосъёмку — SimDream (${ref})`,
    heading: 'Подтверждение согласия на съёмку и медиа',
    greeting: (name) => `Здравствуйте, ${name}!`,
    body: 'Ваше добровольное согласие на фото- и видеосъёмку (Условия, глава 15, пункт 15.9) зафиксировано.',
    referenceLabel: 'Номер документа',
    signedDateLabel: 'Дата подписания',
    recordedLabel: 'Записано (UTC)',
    legalVersionLabel: 'Версия документа',
    withdrawText: (email) => `Чтобы отозвать согласие на дальнейшее использование (п. 15.7), напишите на ${email}.`,
    withdrawHtml: (email) => `Чтобы отозвать согласие на дальнейшее использование (п. 15.7), напишите на <a href="mailto:${email}">${email}</a>.`,
  },
  fr: {
    dir: 'ltr',
    subject: (ref) => `Confirmation d’autorisation média — SimDream (${ref})`,
    heading: 'Confirmation d’autorisation média SimDream',
    greeting: (name) => `Bonjour ${name},`,
    body: 'Votre autorisation média volontaire (Conditions, chapitre 15, clause 15.9) a bien été enregistrée.',
    referenceLabel: 'Référence',
    signedDateLabel: 'Date de signature',
    recordedLabel: 'Enregistré (UTC)',
    legalVersionLabel: 'Version juridique',
    withdrawText: (email) => `Pour retirer votre consentement pour les utilisations futures (clause 15.7), écrivez à ${email}.`,
    withdrawHtml: (email) => `Pour retirer votre consentement pour les utilisations futures (clause 15.7), écrivez à <a href="mailto:${email}">${email}</a>.`,
  },
  ar: {
    dir: 'rtl',
    subject: (ref) => `تأكيد توقيع إقرار التصوير والنشر — SimDream (${ref})`,
    heading: 'تأكيد إقرار التصوير والنشر — SimDream',
    greeting: (name) => `مرحباً ${name}،`,
    body: 'تم تسجيل موافقتك الطوعية على التصوير والنشر (الشروط، الفصل 15، البند 15.9).',
    referenceLabel: 'المرجع',
    signedDateLabel: 'تاريخ التوقيع',
    recordedLabel: 'وقت التسجيل (UTC)',
    legalVersionLabel: 'نسخة الوثيقة',
    withdrawText: (email) => `لسحب الموافقة للاستخدام المستقبلي بموجب البند 15.7، يرجى التواصل عبر ${email}.`,
    withdrawHtml: (email) => `لسحب الموافقة للاستخدام المستقبلي بموجب البند 15.7، يرجى التواصل عبر <a href="mailto:${email}" dir="ltr">${email}</a>.`,
  },
  es: {
    dir: 'ltr',
    subject: (ref) => `Confirmación de autorización de imagen — SimDream (${ref})`,
    heading: 'Confirmación de autorización de imagen SimDream',
    greeting: (name) => `Hola ${name},`,
    body: 'Tu autorización voluntaria de imagen y medios (Términos, capítulo 15, cláusula 15.9) ha quedado registrada.',
    referenceLabel: 'Referencia',
    signedDateLabel: 'Fecha de firma',
    recordedLabel: 'Registrado (UTC)',
    legalVersionLabel: 'Versión legal',
    withdrawText: (email) => `Para retirar el consentimiento para usos futuros (cláusula 15.7), escribe a ${email}.`,
    withdrawHtml: (email) => `Para retirar el consentimiento para usos futuros (cláusula 15.7), escribe a <a href="mailto:${email}">${email}</a>.`,
  },
  de: {
    dir: 'ltr',
    subject: (ref) => `Bestätigung der Medienfreigabe — SimDream (${ref})`,
    heading: 'Bestätigung der SimDream-Medienfreigabe',
    greeting: (name) => `Hallo ${name},`,
    body: 'Ihre freiwillige Medienfreigabe (AGB Kapitel 15, Klausel 15.9) wurde gespeichert.',
    referenceLabel: 'Referenz',
    signedDateLabel: 'Unterschriftsdatum',
    recordedLabel: 'Erfasst (UTC)',
    legalVersionLabel: 'Dokumentversion',
    withdrawText: (email) => `Für den Widerruf der Einwilligung für zukünftige Nutzung (Klausel 15.7) kontaktieren Sie ${email}.`,
    withdrawHtml: (email) => `Für den Widerruf der Einwilligung für zukünftige Nutzung (Klausel 15.7) kontaktieren Sie <a href="mailto:${email}">${email}</a>.`,
  },
};

function resolveReceiptLocale(language?: string): Language {
  const key = language?.trim().toLowerCase();
  if (key === 'en') return 'en';
  return isSecondaryWixLanguage(key) ? key : 'he';
}

const PNG_PREFIX = 'data:image/png;base64,';

function buildReferenceId(now: Date): string {
  const dateToken = now.toISOString().slice(0, 10).replace(/-/g, '');
  const suffix = bytesToHex(crypto.getRandomValues(new Uint8Array(3))).toUpperCase();
  return `SD-MR-${dateToken}-${suffix}`;
}

function renderSignatureHtml(
  label: string,
  sig: SignatureInput,
  cid: string,
  filename: string,
  attachments: SendgridMailAttachment[]
): string {
  if (sig.mode === 'draw' && sig.dataUrl.startsWith(PNG_PREFIX)) {
    attachments.push({
      content: sig.dataUrl.slice(PNG_PREFIX.length),
      filename,
      type: 'image/png',
      disposition: 'inline',
      contentId: cid,
    });
    return `<p><strong>${escapeHtml(label)} (drawn):</strong><br><img src="cid:${cid}" alt="${escapeHtml(label)}" style="max-width:340px;height:auto;border:1px solid #cbd5e1;background:#ffffff;padding:8px;border-radius:6px" /></p>`;
  }
  const typed = sig.mode === 'type' ? sig.typedName : '';
  return `<p><strong>${escapeHtml(label)} (typed):</strong> <span style="font-family:Georgia,serif;font-style:italic;font-size:18px">${escapeHtml(typed)}</span></p>`;
}

interface MediaReleaseDeliveryResult {
  success: boolean;
  referenceId: string;
  signedAtIso: string;
}

/**
 * Archives a signed Media Release & Waiver via SendGrid (fail-closed on archival delivery)
 * with embedded signature PNG attachment(s), and sends a best-effort receipt to the signer.
 */
export async function deliverSignedMediaRelease(
  submission: MediaReleaseSubmission
): Promise<MediaReleaseDeliveryResult> {
  const now = new Date();
  const signedAtIso = now.toISOString();
  const referenceId = buildReferenceId(now);

  if (!isSendgridConfiguredNow()) {
    console.error('Media release delivery unavailable: SendGrid is not configured.');
    return { success: false, referenceId, signedAtIso };
  }

  const attachments: SendgridMailAttachment[] = [];
  const participantSigHtml = renderSignatureHtml(
    'Participant signature',
    submission.participantSignature,
    'simdream-participant-sig',
    `${referenceId}-participant-signature.png`,
    attachments
  );
  const guardianBlockHtml =
    submission.isMinor && submission.guardian
      ? `<hr style="border:0;border-top:1px solid #cbd5e1;margin:16px 0">` +
        `<h2>Parent / Legal Guardian Approval (Minor &lt; 18)</h2>` +
        `<p><strong>Guardian Name:</strong> ${escapeHtml(submission.guardian.fullName)}<br>` +
        `<strong>Guardian ID:</strong> ${escapeHtml(submission.guardian.idNumber)}<br>` +
        `<strong>Approval Date:</strong> ${escapeHtml(submission.guardian.signedDate)}</p>` +
        renderSignatureHtml(
          'Guardian signature',
          submission.guardian.signature,
          'simdream-guardian-sig',
          `${referenceId}-guardian-signature.png`,
          attachments
        )
      : '';

  const fullName = `${submission.firstName} ${submission.lastName}`.trim();
  const archiveHtml =
    `<div style="font-family:Arial,sans-serif;max-width:680px;color:#0f172a;line-height:1.55">` +
    `<h1>SimDream Signed Media Release &amp; Waiver</h1>` +
    `<p><strong>Reference:</strong> ${escapeHtml(referenceId)}<br>` +
    `<strong>Recorded (UTC):</strong> ${escapeHtml(signedAtIso)}<br>` +
    `<strong>Legal Document Version:</strong> ${escapeHtml(submission.legalDocumentVersion)} (Terms Ch. 15, Clause 15.9)<br>` +
    `<strong>Page Language:</strong> ${escapeHtml(submission.language)}</p>` +
    `<h2>Participant Details</h2>` +
    `<p><strong>Signed Date:</strong> ${escapeHtml(submission.signedDate)}<br>` +
    `<strong>Full Name:</strong> ${escapeHtml(fullName)}<br>` +
    `<strong>ID / Passport:</strong> ${escapeHtml(submission.idNumber)}<br>` +
    `<strong>Phone:</strong> ${escapeHtml(submission.phone)}<br>` +
    `<strong>Email:</strong> ${escapeHtml(submission.email)}<br>` +
    `<strong>Minor (&lt; 18):</strong> ${submission.isMinor ? 'Yes (guardian signed below)' : 'No (18+ declared)'}</p>` +
    participantSigHtml +
    guardianBlockHtml +
    `<hr style="border:0;border-top:1px solid #cbd5e1;margin:16px 0">` +
    `<p style="font-size:12px;color:#475569">Signed clauses accepted: (1) Full unlimited grant of rights to Simulation Systems (Israel) Sim Dream LTD (Reg. ${FACILITY_INFO.companyRegistrationNumber}), its representatives, directors &amp; staff; (2) Commercial, marketing, sponsored campaigns, social networks &amp; any digital/print platform; (3) Exclusive IP in raw &amp; edited footage + editing &amp; waiver of Moral Right; (4) No payment/royalties + waiver of claims incl. Protection of Privacy Law 5741-1981 &amp; Prohibition of Defamation Law 5725-1965; (5) 18+ legal capacity / guardian approval, with Clause 15.7 withdrawal via ${FACILITY_INFO.contact.email}.</p>` +
    `</div>`;

  const archiveText = [
    'SimDream Signed Media Release & Waiver',
    `Reference: ${referenceId}`,
    `Recorded (UTC): ${signedAtIso}`,
    `Legal Version: ${submission.legalDocumentVersion} (Ch. 15, Clause 15.9)`,
    `Language: ${submission.language}`,
    `Signed Date: ${submission.signedDate}`,
    `Participant: ${fullName} | ID: ${submission.idNumber}`,
    `Phone: ${submission.phone} | Email: ${submission.email}`,
    `Minor (<18): ${submission.isMinor ? 'Yes' : 'No'}`,
    ...(submission.isMinor && submission.guardian
      ? [
          `Guardian: ${submission.guardian.fullName} | ID: ${submission.guardian.idNumber} | Date: ${submission.guardian.signedDate}`,
        ]
      : []),
  ].join('\n');

  try {
    await sendSendgridMail({
      to: getContactInquiryRecipient(),
      from: defaultSenderEmail(),
      replyTo: submission.email,
      subject: `[SimDream Media Release] ${referenceId} — ${fullName}`,
      text: archiveText,
      html: archiveHtml,
      ...(attachments.length > 0 ? { attachments } : {}),
    });
  } catch {
    console.error('Media release archival email delivery failed.');
    return { success: false, referenceId, signedAtIso };
  }

  // Best-effort signer confirmation receipt (never fails archival if recipient inbox bounces).
  const receiptCopy = SIGNER_RECEIPT_COPY[resolveReceiptLocale(submission.language)];
  const safeFullName = escapeHtml(fullName);
  const safeReferenceId = escapeHtml(referenceId);
  const safeSignedDate = escapeHtml(submission.signedDate);
  const safeSignedAtIso = escapeHtml(signedAtIso);
  const safeLegalVersion = escapeHtml(submission.legalDocumentVersion);
  try {
    await sendSendgridMail({
      to: submission.email,
      from: defaultSenderEmail(),
      replyTo: FACILITY_INFO.contact.email,
      subject: receiptCopy.subject(referenceId),
      text: [
        receiptCopy.greeting(fullName),
        '',
        receiptCopy.body,
        `${receiptCopy.referenceLabel}: ${referenceId}`,
        `${receiptCopy.signedDateLabel}: ${submission.signedDate}`,
        `${receiptCopy.recordedLabel}: ${signedAtIso}`,
        `${receiptCopy.legalVersionLabel}: ${submission.legalDocumentVersion}`,
        '',
        receiptCopy.withdrawText(FACILITY_INFO.contact.email),
        `${FACILITY_INFO.primaryDomain}/rules#media-release`,
      ].join('\n'),
      html: `<div dir="${receiptCopy.dir}" style="font-family:Arial,sans-serif;max-width:600px;color:#0f172a;line-height:1.55"><h1>${escapeHtml(receiptCopy.heading)}</h1><p>${escapeHtml(receiptCopy.greeting(fullName))}</p><p>${escapeHtml(receiptCopy.body)}</p><p><strong>${escapeHtml(receiptCopy.referenceLabel)}:</strong> <span dir="ltr">${safeReferenceId}</span><br><strong>${escapeHtml(receiptCopy.signedDateLabel)}:</strong> <span dir="ltr">${safeSignedDate}</span><br><strong>${escapeHtml(receiptCopy.recordedLabel)}:</strong> <span dir="ltr">${safeSignedAtIso}</span><br><strong>${escapeHtml(receiptCopy.legalVersionLabel)}:</strong> <span dir="ltr">${safeLegalVersion}</span></p><p style="font-size:12px;color:#475569">${receiptCopy.withdrawHtml(FACILITY_INFO.contact.email)}</p></div>`,
    });
  } catch {
    console.warn('Media release signer receipt email failed (archival copy succeeded).');
  }

  return { success: true, referenceId, signedAtIso };
}
