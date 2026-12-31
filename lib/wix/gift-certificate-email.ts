import 'server-only';

import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { isSecondaryWixLanguage, localizeInternalHref } from '@/lib/i18n/locale-routing';
import { buildStatutoryDisclosureEmailBlock } from '@/lib/legal/statutory-disclosure-email';
import { encodeQrPngBase64 } from '@/lib/qr';
import { israelToday } from '@/lib/scheduler/israel-clock';
import {
  configuredSenderEmail,
  escapeHtml,
  isSendgridConfiguredNow,
  isWixNativeEmailConfigured,
  sendSendgridMail,
} from '@/lib/sendgrid-transport';
import { resolveGiftCertEmailCopy } from './gift-certificate-email-copy';
import { buildBoardingPassEmailHtml } from './gift-certificate-email-html';
import { renderGiftCertificatePdfAttachment } from './gift-certificate-pdf';

interface GiftCertificateEmailInput {
  code: string;
  packageId: string;
  packageTitle: string;
  durationMinutes: number;
  amountIls: number;
  designId?: string;
  hidePrice: boolean;
  expiresAtIso: string;
  recipientName: string;
  recipientEmail?: string;
  senderName: string;
  senderEmail?: string;
  personalMessage?: string;
  orderNumber?: string;
  orderId: string;
  language?: string;
  /** Skips the recipient pass send when retrying only a failed direct-mode buyer receipt. */
  skipRecipient?: boolean;
  /** Skips the direct-mode buyer receipt when it was already delivered. */
  skipBuyerReceipt?: boolean;
}

interface GiftCertificateEmailResult {
  recipientDelivered: boolean;
  senderDelivered: boolean;
}

const SITE_BASE_URL = 'https://www.simdream.co.il';
const BOARDING_PASS_QR_CID = 'simdream-gift-qr';

function normalizeGiftLang(language?: string) {
  const lang = language?.trim().toLowerCase();
  return isSecondaryWixLanguage(lang) ? lang : 'he';
}

export function buildGiftCertificateQrUrl(options: {
  code: string;
  language?: string;
}): string {
  return `${SITE_BASE_URL}${localizeInternalHref(`/r/${encodeURIComponent(options.code.trim())}`, normalizeGiftLang(options.language))}`;
}

export function buildGiftCertificateRedeemUrl(options: {
  packageId: string;
  code: string;
  language?: string;
}): string {
  const packageSlug =
    SIMULATOR_PACKAGES.find((p) => p.id === options.packageId || p.slug === options.packageId)?.slug ??
    options.packageId;
  const params = new URLSearchParams({
    package: packageSlug,
    code: options.code,
  });
  return `${SITE_BASE_URL}${localizeInternalHref(`/book?${params.toString()}`, normalizeGiftLang(options.language))}`;
}

function formatExpiryDate(expiresAtIso: string): string {
  const parsed = Date.parse(expiresAtIso);
  if (!Number.isFinite(parsed)) return expiresAtIso.slice(0, 10);
  return israelToday(new Date(parsed));
}

/**
 * Delivers the personalized Boeing 737 MAX Digital Boarding Pass email with the live
 * single-use `SDGC-<DUR>-<8-CHAR>` Gift Certificate coupon code and 1-click `/book` link.
 * - Direct mode (`recipientEmail` set and distinct from `senderEmail`): sends the Boarding
 *   Pass to the recipient and a delivery confirmation receipt to the buyer.
 * - Print mode (no `recipientEmail` or same as buyer): sends the printable Boarding Pass
 *   directly to the buyer.
 * Best-effort: returns `{ recipientDelivered, senderDelivered }`, never logs codes or emails.
 */
export async function sendGiftCertificateBoardingPassEmails(
  input: GiftCertificateEmailInput
): Promise<GiftCertificateEmailResult> {
  if (!isSendgridConfiguredNow()) {
    return { recipientDelivered: false, senderDelivered: false };
  }

  const code = input.code.trim();
  const recipientEmail = input.recipientEmail?.trim() || '';
  const senderEmail = input.senderEmail?.trim() || '';
  const isDirectToRecipient =
    Boolean(recipientEmail) &&
    recipientEmail.toLowerCase() !== senderEmail.toLowerCase();
  const boardingPassTarget = isDirectToRecipient ? recipientEmail : senderEmail || recipientEmail;

  if (!code || !boardingPassTarget) {
    return { recipientDelivered: false, senderDelivered: false };
  }

  const qrUrl = buildGiftCertificateQrUrl({
    code,
    language: input.language,
  });
  const redeemUrl = buildGiftCertificateRedeemUrl({
    packageId: input.packageId,
    code,
    language: input.language,
  });
  const copy = resolveGiftCertEmailCopy(input.language);
  const disclosure = buildStatutoryDisclosureEmailBlock(copy.locale, 'voucher');
  const qrPngBase64 = encodeQrPngBase64(qrUrl, { scale: 6, quietZone: 3 });
  const expiryLabel = formatExpiryDate(input.expiresAtIso);
  const recipientName = input.recipientName.trim() || copy.defaultRecipient;
  const senderName = input.senderName.trim() || copy.defaultSender;
  const displayBookUrl = `simdream.co.il${localizeInternalHref('/book', copy.locale)}`;
  const safeRecipient = escapeHtml(recipientName);
  const safeSender = escapeHtml(senderName);
  const safeTitle = escapeHtml(input.packageTitle);
  const safeCode = escapeHtml(code);
  const safeExpiry = escapeHtml(expiryLabel);
  const safeOrderRef = escapeHtml(input.orderNumber?.trim() || input.orderId.trim());
  const priceLineText = input.hidePrice ? '' : `${copy.priceLockedLabel} ₪${Math.round(input.amountIls)}\n`;

  const subject = isDirectToRecipient
    ? copy.subjectDirect(senderName)
    : copy.subjectPrint(input.durationMinutes);

  const text = [
    `${copy.headingPrefix} ${input.packageTitle}`,
    '',
    `${copy.passengerLabel} ${recipientName}`,
    `${copy.giftFromLabel} ${senderName}`,
    ...(input.personalMessage?.trim()
      ? ['', `${copy.textQuoteOpen}${input.personalMessage.trim()}${copy.textQuoteClose}`]
      : []),
    '',
    `${copy.receiptCodeLabel} ${code}`,
    `${input.packageTitle} (${input.durationMinutes} ${copy.durationUnit})`,
    ...(priceLineText ? [priceLineText.trim()] : []),
    `${copy.receiptValidLabel} ${expiryLabel} (${copy.validUntilSuffix.replace(/^·\s*/, '')})`,
    '',
    `${copy.ctaLabel} ${qrUrl}`,
    `${copy.directLinkLabel} ${redeemUrl}`,
    '',
    `${copy.orderRefLabel} ${input.orderNumber?.trim() || input.orderId.trim()}`,
    copy.venueFooter,
    ...(!isDirectToRecipient ? ['', disclosure.text] : []),
  ].join('\n');

  const passInput = {
    copy,
    designId: input.designId,
    code,
    packageTitle: input.packageTitle,
    durationMinutes: input.durationMinutes,
    amountIls: input.amountIls,
    hidePrice: input.hidePrice,
    expiryLabel,
    recipientName,
    senderName,
    personalMessage: input.personalMessage,
    orderRef: input.orderNumber?.trim() || input.orderId.trim(),
    qrUrl,
    printablePassUrl: `${qrUrl}?view=pass`,
    redeemUrl,
    displayBookUrl,
    useInlineCidQr: !isWixNativeEmailConfigured(),
    inlineQrCid: BOARDING_PASS_QR_CID,
  };
  const rawHtml = buildBoardingPassEmailHtml(passInput);
  const html = !isDirectToRecipient
    ? `${rawHtml}<div style="max-width:640px;margin:0 auto">${disclosure.html}</div>`
    : rawHtml;

  let recipientDelivered = false;
  let senderDelivered = false;

  if (!input.skipRecipient) {
    const pdfAttachment = await renderGiftCertificatePdfAttachment({
      ...passInput,
      qrPngBase64,
      disclosureHtml: !isDirectToRecipient ? disclosure.html : undefined,
    });
    const includeQrPng = !pdfAttachment || !isWixNativeEmailConfigured();
    const attachments = [
      ...(pdfAttachment ? [pdfAttachment] : []),
      ...(includeQrPng
        ? [
            {
              content: qrPngBase64,
              filename: 'simdream-boarding-pass-qr.png',
              type: 'image/png',
              disposition: 'inline' as const,
              contentId: BOARDING_PASS_QR_CID,
            },
          ]
        : []),
    ];

    try {
      await sendSendgridMail({
        to: boardingPassTarget,
        from: configuredSenderEmail(),
        subject,
        text,
        html,
        attachments,
        idempotencyKey: `giftcert-pass:${input.orderId}:${code}`,
      });
      if (isDirectToRecipient) recipientDelivered = true;
      else senderDelivered = true;
    } catch (error) {
      console.error('Gift certificate boarding pass email failed', error instanceof Error ? error.name : 'unknown');
    }
  }

  if (isDirectToRecipient && !input.skipBuyerReceipt && (recipientDelivered || input.skipRecipient) && senderEmail) {
    const receiptSubject = copy.receiptSubject(input.durationMinutes, recipientName);
    const receiptText = [
      copy.receiptHi(senderName),
      '',
      `${copy.receiptSentPrefix} ${recipientName} (${copy.receiptSentMid} ${input.packageTitle}).`,
      `${copy.receiptCodeLabel} ${code}`,
      `${copy.receiptValidLabel} ${expiryLabel}`,
      `${copy.orderRefLabel} ${input.orderNumber?.trim() || input.orderId.trim()}`,
      '',
      copy.venueFooter,
      '',
      disclosure.text,
    ].join('\n');
    const receiptHtml = [
      `<div dir="${copy.dir}" style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;color:#0f172a;line-height:1.5">`,
      `<h1 style="font-size:19px;margin:0 0 12px">${escapeHtml(copy.receiptHeading)}</h1>`,
      `<p>${escapeHtml(copy.receiptHi(senderName))}</p>`,
      `<p>${escapeHtml(copy.receiptSentPrefix)} <strong>${safeRecipient}</strong> (${escapeHtml(copy.receiptSentMid)} <strong>${safeTitle}</strong>).</p>`,
      `<p><strong>${escapeHtml(copy.receiptCodeLabel)}</strong> <code dir="ltr" style="font-family:monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px">${safeCode}</code><br/><strong>${escapeHtml(copy.receiptValidLabel)}</strong> <span dir="ltr">${safeExpiry}</span><br/><strong>${escapeHtml(copy.orderRefLabel)}</strong> <span dir="ltr">${safeOrderRef}</span></p>`,
      `<p style="font-size:11px;color:#64748b;margin-top:16px">${escapeHtml(copy.venueFooter)}</p>`,
      disclosure.html,
      '</div>',
    ].join('');
    try {
      await sendSendgridMail({
        to: senderEmail,
        from: configuredSenderEmail(),
        subject: receiptSubject,
        text: receiptText,
        html: receiptHtml,
        idempotencyKey: `giftcert-receipt:${input.orderId}:${code}`,
      });
      senderDelivered = true;
    } catch (error) {
      console.error('Gift certificate buyer receipt email failed', error instanceof Error ? error.name : 'unknown');
    }
  }

  return { recipientDelivered, senderDelivered };
}
