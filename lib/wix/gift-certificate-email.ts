import 'server-only';

import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { formatDisplayHost, resolvePublicSiteOrigin } from '@/lib/config/public-site-origin';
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
  /** Optional request origin so Staging links follow Staging and Production links follow simdream.co.il automatically. */
  siteOrigin?: string;
  /** Skips the recipient pass send when retrying only a failed direct-mode buyer receipt. */
  skipRecipient?: boolean;
  /** Skips the direct-mode buyer receipt when it was already delivered. */
  skipBuyerReceipt?: boolean;
  /** Shared deadline across multi-unit webhook runs so PDF renders stay under Wix's 8 s timeout. */
  pdfDeadlineAtMs?: number;
}

interface GiftCertificateEmailResult {
  recipientDelivered: boolean;
  senderDelivered: boolean;
}

const BOARDING_PASS_QR_CID = 'simdream-gift-qr';

function normalizeGiftLang(language?: string) {
  const lang = language?.trim().toLowerCase();
  return isSecondaryWixLanguage(lang) ? lang : 'he';
}

export function buildGiftCertificateQrUrl(options: {
  code: string;
  language?: string;
  siteOrigin?: string;
}): string {
  const origin = resolvePublicSiteOrigin(options.siteOrigin);
  return `${origin}${localizeInternalHref(`/r/${encodeURIComponent(options.code.trim())}`, normalizeGiftLang(options.language))}`;
}

export function buildGiftCertificateRedeemUrl(options: {
  packageId: string;
  code: string;
  language?: string;
  siteOrigin?: string;
}): string {
  const origin = resolvePublicSiteOrigin(options.siteOrigin);
  const packageSlug =
    SIMULATOR_PACKAGES.find((p) => p.id === options.packageId || p.slug === options.packageId)?.slug ??
    options.packageId;
  const params = new URLSearchParams({
    package: packageSlug,
    code: options.code,
  });
  return `${origin}${localizeInternalHref(`/book?${params.toString()}`, normalizeGiftLang(options.language))}`;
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

  const siteOrigin = resolvePublicSiteOrigin(input.siteOrigin);
  const qrUrl = buildGiftCertificateQrUrl({
    code,
    language: input.language,
    siteOrigin,
  });
  const redeemUrl = buildGiftCertificateRedeemUrl({
    packageId: input.packageId,
    code,
    language: input.language,
    siteOrigin,
  });
  const copy = resolveGiftCertEmailCopy(input.language);
  const disclosure = buildStatutoryDisclosureEmailBlock(copy.locale, 'voucher', siteOrigin);
  const qrPngBase64 = encodeQrPngBase64(qrUrl, { scale: 6, quietZone: 3 });
  const expiryLabel = formatExpiryDate(input.expiresAtIso);
  const recipientName = input.recipientName.trim() || copy.defaultRecipient;
  const senderName = input.senderName.trim() || copy.defaultSender;
  const displayBookUrl = `${formatDisplayHost(siteOrigin)}${localizeInternalHref('/book', copy.locale)}`;
  const qrImgUrl = `${siteOrigin}/api/qr?code=${encodeURIComponent(code)}&locale=${encodeURIComponent(copy.locale)}`;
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
    qrImgUrl,
  };
  const rawHtml = buildBoardingPassEmailHtml(passInput);
  const html = !isDirectToRecipient
    ? `${rawHtml}<div style="max-width:640px;margin:0 auto">${disclosure.html}</div>`
    : rawHtml;

  let recipientDelivered = false;
  let senderDelivered = false;
  const needsReceipt = isDirectToRecipient && !input.skipBuyerReceipt && Boolean(senderEmail);
  const pdfAttachment =
    !input.skipRecipient || needsReceipt
      ? await renderGiftCertificatePdfAttachment({
          ...passInput,
          qrPngBase64,
          disclosureHtml: !isDirectToRecipient ? disclosure.html : undefined,
        }, input.pdfDeadlineAtMs)
      : null;

  if (!input.skipRecipient) {
    const includeQrPng = !isWixNativeEmailConfigured();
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

  if (needsReceipt && (recipientDelivered || input.skipRecipient)) {
    const receiptSubject = copy.receiptSubject(input.durationMinutes, recipientName);
    const receiptText = [
      copy.receiptHi(senderName),
      '',
      `${copy.receiptSentPrefix} ${recipientName} (${copy.receiptSentMid} ${input.packageTitle}).`,
      `${copy.receiptCodeLabel} ${code}`,
      `${copy.receiptValidLabel} ${expiryLabel}`,
      `${copy.orderRefLabel} ${input.orderNumber?.trim() || input.orderId.trim()}`,
      '',
      `${copy.ctaLabel} ${qrUrl}`,
      `${copy.directLinkLabel} ${redeemUrl}`,
      '',
      copy.venueFooter,
      '',
      disclosure.text,
    ].join('\n');
    const receiptHtml = [
      `<div dir="${copy.dir}" style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;line-height:1.5">`,
      '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:16px 18px;margin-bottom:18px">',
      `<h1 style="font-size:18px;margin:0 0 8px">${escapeHtml(copy.receiptHeading)}</h1>`,
      `<p style="margin:0 0 6px">${escapeHtml(copy.receiptHi(senderName))}</p>`,
      `<p style="margin:0 0 8px">${escapeHtml(copy.receiptSentPrefix)} <strong>${safeRecipient}</strong> (${escapeHtml(copy.receiptSentMid)} <strong>${safeTitle}</strong>).</p>`,
      `<p style="margin:0;font-size:13px"><strong>${escapeHtml(copy.receiptCodeLabel)}</strong> <code dir="ltr" style="font-family:monospace;background:#e2e8f0;padding:2px 6px;border-radius:4px">${safeCode}</code> · <strong>${escapeHtml(copy.receiptValidLabel)}</strong> <bdi dir="ltr">${safeExpiry}</bdi> · <strong>${escapeHtml(copy.orderRefLabel)}</strong> <bdi dir="ltr">${safeOrderRef}</bdi></p>`,
      '</div>',
      rawHtml,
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
        ...(pdfAttachment ? { attachments: [pdfAttachment] } : {}),
        idempotencyKey: `giftcert-receipt:${input.orderId}:${code}`,
      });
      senderDelivered = true;
    } catch (error) {
      console.error('Gift certificate buyer receipt email failed', error instanceof Error ? error.name : 'unknown');
    }
  }

  return { recipientDelivered, senderDelivered };
}
