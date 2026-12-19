import 'server-only';

import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { encodeQrPngBase64 } from '@/lib/qr';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { configuredSenderEmail, escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';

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
  const qrPngBase64 = encodeQrPngBase64(qrUrl, { scale: 6, quietZone: 3 });
  const expiryLabel = formatExpiryDate(input.expiresAtIso);
  const recipientName = input.recipientName.trim() || 'Captain';
  const senderName = input.senderName.trim() || 'SimDream Guest';
  const safeRecipient = escapeHtml(recipientName);
  const safeSender = escapeHtml(senderName);
  const safeTitle = escapeHtml(input.packageTitle);
  const safeCode = escapeHtml(code);
  const safeExpiry = escapeHtml(expiryLabel);
  const safeQrUrl = escapeHtml(qrUrl);
  const safeRedeemUrl = escapeHtml(redeemUrl);
  const safeOrderRef = escapeHtml(input.orderNumber?.trim() || input.orderId.trim());
  const safeMessage = input.personalMessage?.trim() ? escapeHtml(input.personalMessage.trim()) : '';
  const priceLineText = input.hidePrice ? '' : `Certificate Value: ₪${Math.round(input.amountIls)} (Price-Locked for 2 Years)\n`;
  const priceLineHtml = input.hidePrice
    ? ''
    : `<div style="font-size:13px;color:#334155;margin-top:4px">Price-locked value: <strong>₪${escapeHtml(Math.round(input.amountIls))}</strong></div>`;

  const subject = isDirectToRecipient
    ? `Your Boeing 737 MAX Flight Gift Certificate from ${senderName}`
    : `Your Printable SimDream Flight Gift Certificate (${input.durationMinutes}m)`;

  const text = [
    `Boarding Pass Ready — ${input.packageTitle}`,
    '',
    `Passenger: ${recipientName}`,
    `Gift From: ${senderName}`,
    ...(input.personalMessage?.trim() ? ['', `"${input.personalMessage.trim()}"`] : []),
    '',
    `Gift Certificate Code: ${code}`,
    `Flight Session: ${input.packageTitle} (${input.durationMinutes} min · Up to 2 free cockpit jumpseats)`,
    ...(priceLineText ? [priceLineText.trim()] : []),
    `Valid Until: ${expiryLabel} (2 years from issue, price-locked regardless of future price changes)`,
    '',
    'How to Redeem Your Flight:',
    `1. Scan the QR code on this boarding pass or open ${qrUrl}`,
    `2. Choose your preferred date and time (your ${input.durationMinutes}-minute session and code ${code} are pre-selected).`,
    '3. Complete your ₪0 flight reservation (optional cockpit add-ons can be added at checkout).',
    `Direct booking link: ${redeemUrl}`,
    '',
    `Order Reference: ${input.orderNumber?.trim() || input.orderId.trim()}`,
    'SimDream Flight Center • Tel Aviv • simdream.co.il',
  ].join('\n');

  const html = [
    '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#0f172a;line-height:1.55">',
    '<div style="background:#0f172a;color:#ffffff;padding:24px;border-radius:14px 14px 0 0">',
    '<div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#38bdf8;font-weight:700">SIMDREAM • BOEING 737 MAX • TEL AVIV</div>',
    `<h1 style="font-size:22px;margin:8px 0 4px;color:#ffffff">Flight Gift Certificate — ${safeTitle}</h1>`,
    '<div style="font-size:13px;color:#cbd5e1">1:1 Boeing 737 MAX Cockpit · Active Airline Captain · Up to 2 Free Jumpseats</div>',
    '</div>',
    '<div style="border:1px solid #cbd5e1;border-top:none;border-radius:0 0 14px 14px;padding:24px;background:#ffffff">',
    `<p style="margin:0 0 8px"><strong>Passenger:</strong> ${safeRecipient}<br/><strong>Gift From:</strong> ${safeSender}</p>`,
    ...(safeMessage
      ? [`<blockquote style="margin:14px 0;padding:12px 16px;background:#f8fafc;border-left:3px solid #0284c7;color:#334155;font-style:normal">“${safeMessage}”</blockquote>`]
      : []),
    '<div style="margin:20px 0;padding:18px 20px;background:#f0f9ff;border:1px solid #7dd3fc;border-radius:10px;text-align:center">',
    '<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#0369a1;font-weight:700;margin-bottom:6px">Gift Certificate Code (Scan QR or Enter at Checkout)</div>',
    `<div style="margin:10px auto 12px"><a href="${safeQrUrl}" style="display:inline-block;padding:8px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px"><img src="cid:${BOARDING_PASS_QR_CID}" width="156" height="156" alt="Scan to redeem Gift Certificate ${safeCode}" style="display:block;border:0;image-rendering:pixelated" /></a></div>`,
    `<div style="font-size:24px;font-weight:800;letter-spacing:0.08em;color:#0f172a;font-family:monospace">${safeCode}</div>`,
    priceLineHtml,
    `<div style="font-size:12px;color:#475569;margin-top:6px">Valid until <strong>${safeExpiry}</strong> · Price-locked for 2 years</div>`,
    '</div>',
    `<div style="text-align:center;margin:22px 0"><a href="${safeQrUrl}" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 26px;border-radius:999px">Book &amp; Redeem Your Flight →</a></div>`,
    `<p style="font-size:13px;color:#475569">Prefer to book later? Visit <a href="${safeRedeemUrl}" style="color:#0369a1">simdream.co.il/book</a>, select the <strong>${safeTitle}</strong>, and enter <strong>${safeCode}</strong> in the <em>Gift Code or Promo Code</em> box.</p>`,
    `<p style="font-size:11px;color:#64748b;margin-top:20px">Order Reference: ${safeOrderRef} · SimDream Flight Center, Tel Aviv</p>`,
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
    const receiptSubject = `Confirmed: Your ${input.durationMinutes}-Min SimDream Gift Certificate was sent to ${recipientName}`;
    const receiptText = [
      `Hi ${senderName},`,
      '',
      `Your SimDream Flight Gift Certificate (${input.packageTitle}) has been issued and emailed to ${recipientName}.`,
      `Certificate Code: ${code}`,
      `Valid Until: ${expiryLabel} (2 years, price-locked)`,
      `Order Reference: ${input.orderNumber?.trim() || input.orderId.trim()}`,
      '',
      'SimDream Flight Center • Tel Aviv • simdream.co.il',
    ].join('\n');
    const receiptHtml = [
      '<div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;color:#0f172a;line-height:1.5">',
      '<h1 style="font-size:19px;margin:0 0 12px">Gift Certificate Delivered</h1>',
      `<p>Hi ${safeSender},</p>`,
      `<p>Your <strong>${safeTitle}</strong> Gift Certificate has been issued and sent to <strong>${safeRecipient}</strong>.</p>`,
      `<p><strong>Certificate Code:</strong> <code style="font-family:monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px">${safeCode}</code><br/><strong>Valid Until:</strong> ${safeExpiry} (2 years, price-locked)<br/><strong>Order Reference:</strong> ${safeOrderRef}</p>`,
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
