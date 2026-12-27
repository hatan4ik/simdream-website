import 'server-only';

import { randomBytes } from 'node:crypto';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  defaultSenderEmail,
  escapeHtml,
  isSendgridConfiguredNow,
  sendSendgridMail,
  type SendgridMailAttachment,
} from '@/lib/sendgrid-transport';
import type { MediaReleaseSubmission, SignatureInput } from './schema';

const PNG_PREFIX = 'data:image/png;base64,';

function getMediaReleaseRecipient(): string {
  return process.env.CONTACT_INQUIRY_RECIPIENT?.trim() || FACILITY_INFO.contact.email;
}

function buildReferenceId(now: Date): string {
  const dateToken = now.toISOString().slice(0, 10).replace(/-/g, '');
  const suffix = randomBytes(3).toString('hex').toUpperCase();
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

export interface MediaReleaseDeliveryResult {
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
      to: getMediaReleaseRecipient(),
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
  try {
    await sendSendgridMail({
      to: submission.email,
      from: defaultSenderEmail(),
      replyTo: FACILITY_INFO.contact.email,
      subject: `SimDream Media Release Confirmation · ${referenceId}`,
      text: [
        `Hello ${fullName},`,
        '',
        'Thank you for signing the voluntary SimDream Media Release & Waiver (Terms Chapter 15, Clause 15.9).',
        `Reference: ${referenceId}`,
        `Date signed: ${submission.signedDate}`,
        `Recorded (UTC): ${signedAtIso}`,
        `Legal version: ${submission.legalDocumentVersion}`,
        '',
        `To request withdrawal of consent for future use under Clause 15.7, contact ${FACILITY_INFO.contact.email}.`,
        `${FACILITY_INFO.primaryDomain}/rules#media-release`,
      ].join('\n'),
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;color:#0f172a;line-height:1.55"><h1>SimDream Media Release Confirmation</h1><p>Hello ${escapeHtml(fullName)},</p><p>Your voluntary Media Release &amp; Waiver (Terms Chapter 15, Clause 15.9) has been recorded.</p><p><strong>Reference:</strong> ${escapeHtml(referenceId)}<br><strong>Date signed:</strong> ${escapeHtml(submission.signedDate)}<br><strong>Recorded (UTC):</strong> ${escapeHtml(signedAtIso)}<br><strong>Legal version:</strong> ${escapeHtml(submission.legalDocumentVersion)}</p><p style="font-size:12px;color:#475569">To request withdrawal of consent for future use under Clause 15.7, contact <a href="mailto:${FACILITY_INFO.contact.email}">${FACILITY_INFO.contact.email}</a>.</p></div>`,
    });
  } catch {
    console.warn('Media release signer receipt email failed (archival copy succeeded).');
  }

  return { success: true, referenceId, signedAtIso };
}
