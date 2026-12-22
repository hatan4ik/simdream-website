import 'server-only';

import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { encodeQrPngBase64 } from '@/lib/qr';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { configuredSenderEmail, escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';
import { resolveGiftCertEmailCopy } from './gift-certificate-email-copy';

interface GiftCertificateEmailInput {
  code: string;
  packageId: string;
  packageTitle: string;
  durationMinutes: number;
  amountIls: number;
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
}

interface GiftCertificateEmailResult {
  recipientDelivered: boolean;
  senderDelivered: boolean;
}

const SITE_BASE_URL = 'https://www.simdream.co.il';
const VALID_SECONDARY_LANGS = new Set(['en', 'ru', 'fr', 'ar', 'es', 'de']);
const BOARDING_PASS_QR_CID = 'simdream-gift-qr';

export function buildGiftCertificateQrUrl(options: {
  code: string;
  language?: string;
}): string {
  const lang = options.language?.trim().toLowerCase();
  const prefix = lang && VALID_SECONDARY_LANGS.has(lang) ? `/${lang}` : '';
  return `${SITE_BASE_URL}${prefix}/r/${encodeURIComponent(options.code.trim())}`;
}

export function buildGiftCertificateRedeemUrl(options: {
  packageId: string;
  code: string;
  language?: string;
}): string {
  const lang = options.language?.trim().toLowerCase();
  const prefix = lang && VALID_SECONDARY_LANGS.has(lang) ? `/${lang}` : '';
  const packageSlug =
    SIMULATOR_PACKAGES.find((p) => p.id === options.packageId || p.slug === options.packageId)?.slug ??
    options.packageId;
  const params = new URLSearchParams({
    package: packageSlug,
    code: options.code,
  });
  return `${SITE_BASE_URL}${prefix}/book?${params.toString()}`;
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
  const isRu = input.language?.trim().toLowerCase() === 'ru';
  const qrPngBase64 = encodeQrPngBase64(qrUrl, { scale: 6, quietZone: 3 });
  const expiryLabel = formatExpiryDate(input.expiresAtIso);
  const recipientName = input.recipientName.trim() || (isRu ? 'Командир' : 'Captain');
  const senderName = input.senderName.trim() || (isRu ? 'Гость SimDream' : 'SimDream Guest');
  const durationUnit = isRu ? 'мин' : 'min';
  const directLinkLabel = isRu ? 'Прямая ссылка:' : 'Direct link:';
  const qrAlt = isRu
    ? `QR-код подарочного сертификата ${code}`
    : `Scan to redeem Gift Certificate ${code}`;
  const displayBookUrl = isRu ? 'simdream.co.il/ru/book' : 'simdream.co.il/book';
  const safeRecipient = escapeHtml(recipientName);
  const safeSender = escapeHtml(senderName);
  const safeTitle = escapeHtml(input.packageTitle);
  const safeCode = escapeHtml(code);
  const safeQrAlt = escapeHtml(qrAlt);
  const safeExpiry = escapeHtml(expiryLabel);
  const safeQrUrl = escapeHtml(qrUrl);
  const safeRedeemUrl = escapeHtml(redeemUrl);
  const safeOrderRef = escapeHtml(input.orderNumber?.trim() || input.orderId.trim());
  const safeMessage = input.personalMessage?.trim() ? escapeHtml(input.personalMessage.trim()) : '';
  const copy = resolveGiftCertEmailCopy(input.language);
  const quoteBorderSide = copy.dir === 'rtl' ? 'border-right' : 'border-left';
  const priceLineText = input.hidePrice ? '' : `${copy.priceLockedLabel} ₪${Math.round(input.amountIls)}\n`;
  const priceLineHtml = input.hidePrice
    ? ''
    : `<div style="font-size:13px;color:#334155;margin-top:4px">${escapeHtml(copy.priceLockedLabel)} <strong dir="ltr">₪${escapeHtml(Math.round(input.amountIls))}</strong></div>`;

  const subject = isDirectToRecipient
    ? copy.subjectDirect(senderName)
    : copy.subjectPrint(input.durationMinutes);

  const text = [
    `${copy.headingPrefix} ${input.packageTitle}`,
    '',
    `${copy.passengerLabel} ${recipientName}`,
    `${copy.giftFromLabel} ${senderName}`,
    ...(input.personalMessage?.trim() ? ['', isRu ? `«${input.personalMessage.trim()}»` : `"${input.personalMessage.trim()}"`] : []),
    '',
    `${copy.receiptCodeLabel} ${code}`,
    `${input.packageTitle} (${input.durationMinutes} ${durationUnit})`,
    ...(priceLineText ? [priceLineText.trim()] : []),
    `${copy.receiptValidLabel} ${expiryLabel} (${copy.validUntilSuffix.replace(/^·\s*/, '')})`,
    '',
    `${copy.ctaLabel} ${qrUrl}`,
    `${directLinkLabel} ${redeemUrl}`,
    '',
    `${copy.orderRefLabel} ${input.orderNumber?.trim() || input.orderId.trim()}`,
    copy.venueFooter,
  ].join('\n');

  const html = [
    `<div dir="${copy.dir}" style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#0f172a;line-height:1.55">`,
    '<div style="background:#0f172a;color:#ffffff;padding:24px;border-radius:14px 14px 0 0">',
    `<div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#38bdf8;font-weight:700">${escapeHtml(copy.headerKicker)}</div>`,
    `<h1 style="font-size:22px;margin:8px 0 4px;color:#ffffff">${escapeHtml(copy.headingPrefix)} ${safeTitle}</h1>`,
    `<div style="font-size:13px;color:#cbd5e1">${escapeHtml(copy.headerSubline)}</div>`,
    '</div>',
    '<div style="border:1px solid #cbd5e1;border-top:none;border-radius:0 0 14px 14px;padding:24px;background:#ffffff">',
    `<p style="margin:0 0 8px"><strong>${escapeHtml(copy.passengerLabel)}</strong> ${safeRecipient}<br/><strong>${escapeHtml(copy.giftFromLabel)}</strong> ${safeSender}</p>`,
    ...(safeMessage
      ? [`<blockquote style="margin:14px 0;padding:12px 16px;background:#f8fafc;${quoteBorderSide}:3px solid #0284c7;color:#334155;font-style:normal">${isRu ? `«${safeMessage}»` : `“${safeMessage}”`}</blockquote>`]
      : []),
    '<div style="margin:20px 0;padding:18px 20px;background:#f0f9ff;border:1px solid #7dd3fc;border-radius:10px;text-align:center">',
    `<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#0369a1;font-weight:700;margin-bottom:6px">${escapeHtml(copy.codeBoxLabel)}</div>`,
    `<div style="margin:10px auto 12px"><a href="${safeQrUrl}" style="display:inline-block;padding:8px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px"><img src="cid:${BOARDING_PASS_QR_CID}" width="156" height="156" alt="${safeQrAlt}" style="display:block;border:0;image-rendering:pixelated" /></a></div>`,
    `<div dir="ltr" style="font-size:24px;font-weight:800;letter-spacing:0.08em;color:#0f172a;font-family:monospace">${safeCode}</div>`,
    priceLineHtml,
    `<div style="font-size:12px;color:#475569;margin-top:6px">${escapeHtml(copy.validUntilPrefix)} <strong dir="ltr">${safeExpiry}</strong> ${escapeHtml(copy.validUntilSuffix)}</div>`,
    '</div>',
    `<div style="text-align:center;margin:22px 0"><a href="${safeQrUrl}" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 26px;border-radius:999px">${escapeHtml(copy.ctaLabel)}</a></div>`,
    `<p style="font-size:13px;color:#475569">${escapeHtml(copy.preferLaterLead)} <a href="${safeRedeemUrl}" style="color:#0369a1" dir="ltr">${displayBookUrl}</a>, ${escapeHtml(copy.preferLaterMid)} <strong>${safeTitle}</strong>, ${escapeHtml(copy.preferLaterTail)} <strong dir="ltr">${safeCode}</strong>.</p>`,
    `<p style="font-size:11px;color:#64748b;margin-top:20px">${escapeHtml(copy.orderRefLabel)} <span dir="ltr">${safeOrderRef}</span> · ${escapeHtml(copy.venueFooter)}</p>`,
    '</div>',
    '</div>',
  ].join('');

  let recipientDelivered = false;
  let senderDelivered = false;

  try {
    await sendSendgridMail({
      to: boardingPassTarget,
      from: configuredSenderEmail(),
      subject,
      text,
      html,
      attachments: [
        {
          content: qrPngBase64,
          filename: 'simdream-boarding-pass-qr.png',
          type: 'image/png',
          disposition: 'inline',
          contentId: BOARDING_PASS_QR_CID,
        },
      ],
    });
    if (isDirectToRecipient) recipientDelivered = true;
    else senderDelivered = true;
  } catch (error) {
    console.error('Gift certificate boarding pass email failed', error instanceof Error ? error.name : 'unknown');
  }

  if (isDirectToRecipient && recipientDelivered && senderEmail) {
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
    ].join('\n');
    const receiptHtml = [
      `<div dir="${copy.dir}" style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;color:#0f172a;line-height:1.5">`,
      `<h1 style="font-size:19px;margin:0 0 12px">${escapeHtml(copy.receiptHeading)}</h1>`,
      `<p>${escapeHtml(copy.receiptHi(senderName))}</p>`,
      `<p>${escapeHtml(copy.receiptSentPrefix)} <strong>${safeRecipient}</strong> (${escapeHtml(copy.receiptSentMid)} <strong>${safeTitle}</strong>).</p>`,
      `<p><strong>${escapeHtml(copy.receiptCodeLabel)}</strong> <code dir="ltr" style="font-family:monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px">${safeCode}</code><br/><strong>${escapeHtml(copy.receiptValidLabel)}</strong> <span dir="ltr">${safeExpiry}</span><br/><strong>${escapeHtml(copy.orderRefLabel)}</strong> <span dir="ltr">${safeOrderRef}</span></p>`,
      `<p style="font-size:11px;color:#64748b;margin-top:16px">${escapeHtml(copy.venueFooter)}</p>`,
      '</div>',
    ].join('');
    try {
      await sendSendgridMail({
        to: senderEmail,
        from: configuredSenderEmail(),
        subject: receiptSubject,
        text: receiptText,
        html: receiptHtml,
      });
      senderDelivered = true;
    } catch (error) {
      console.error('Gift certificate buyer receipt email failed', error instanceof Error ? error.name : 'unknown');
    }
  }

  return { recipientDelivered, senderDelivered };
}
