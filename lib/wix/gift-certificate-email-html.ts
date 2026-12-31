import 'server-only';

import { getCertificateDesign } from '@/lib/catalog/gift-card-designs';
import { escapeHtml } from '@/lib/sendgrid-transport';
import { EMAIL_BRAND_LOGO_URL, EMAIL_CONCEPT_MEDIA } from './gift-certificate-email-assets';
import { buildEmailConceptCard, emailConceptCopyFor } from './gift-certificate-email-concepts';
import type { GiftCertEmailCopy } from './gift-certificate-email-copy';

export interface SplitBoardingPassEmailInput {
  copy: GiftCertEmailCopy;
  designId?: string;
  code: string;
  packageTitle: string;
  durationMinutes: number;
  amountIls: number;
  hidePrice: boolean;
  expiryLabel: string;
  recipientName: string;
  senderName: string;
  personalMessage?: string;
  orderRef: string;
  qrUrl: string;
  printablePassUrl: string;
  redeemUrl: string;
  displayBookUrl: string;
  useInlineCidQr: boolean;
  inlineQrCid: string;
  /** Optional HTTPS PNG QR image URL (e.g. `/api/qr?code=...&locale=...`) rendered inline in Wix/Gmail emails. */
  qrImgUrl?: string;
  /** Optional `data:image/png;base64,...` QR image embedded directly (used for PDF rendering). */
  inlineQrDataUrl?: string;
  /** When true, omits the email action buttons and booking prose below the Boarding Pass card. */
  hideEmailActions?: boolean;
}

function extractSolidFallbackColor(gradient: string, fallback: string): string {
  const matches = gradient.match(/#[0-9a-fA-F]{6}/g);
  return matches?.[matches.length - 1] ?? fallback;
}

/**
 * Builds an email-safe, 2-column split-card HTML Boarding Pass matching `/gifts`
 * (`BoardingPassCertificate.tsx`): cotton-white manifest + dark header bar + orange accent stripe
 * + dashed perforation seam + metallic colorway stub reusing `GIFT_CARD_DESIGNS`.
 */
export function buildBoardingPassEmailHtml(input: SplitBoardingPassEmailInput): string {
  const { copy } = input;
  const design = getCertificateDesign(input.designId);
  const palette = design.boardingPass;
  const stubFallbackBg = extractSolidFallbackColor(palette.stubGradient, palette.headerBg);
  const isRtl = copy.dir === 'rtl';
  const seamBorderSide = isRtl ? 'border-right' : 'border-left';
  const quoteBorderSide = isRtl ? 'border-right' : 'border-left';
  const safeRecipient = escapeHtml(input.recipientName);
  const safeSender = escapeHtml(input.senderName);
  const safeTitle = escapeHtml(input.packageTitle);
  const safeCode = escapeHtml(input.code);
  const safeExpiry = escapeHtml(input.expiryLabel);
  const safeQrUrl = escapeHtml(input.qrUrl);
  const safePrintableUrl = escapeHtml(input.printablePassUrl);
  const safeRedeemUrl = escapeHtml(input.redeemUrl);
  const safeOrderRef = escapeHtml(input.orderRef);
  const safeQrAlt = escapeHtml(copy.qrAlt(input.code));
  const safeMessage = input.personalMessage?.trim() ? escapeHtml(input.personalMessage.trim()) : '';

  const priceBlock = input.hidePrice
    ? ''
    : `<div style="font-size:12px;color:${palette.accentTextOnWhite};font-weight:700;margin-top:4px">${escapeHtml(copy.priceLockedLabel)} <span dir="ltr">₪${escapeHtml(Math.round(input.amountIls))}</span></div>`;

  const qrCell = input.inlineQrDataUrl
    ? `<div style="background:#ffffff;border-radius:10px;padding:6px;display:inline-block;margin:8px auto 6px"><img src="${escapeHtml(input.inlineQrDataUrl)}" width="112" height="112" alt="${safeQrAlt}" style="display:block;border:0" /></div>`
    : input.useInlineCidQr
      ? `<div style="background:#ffffff;border-radius:10px;padding:6px;display:inline-block;margin:8px auto 6px"><a href="${safeQrUrl}" style="display:block"><img src="cid:${escapeHtml(input.inlineQrCid)}" width="112" height="112" alt="${safeQrAlt}" style="display:block;border:0" /></a></div>`
      : input.qrImgUrl
        ? `<div style="background:#ffffff;border-radius:10px;padding:6px;display:inline-block;margin:8px auto 6px"><a href="${safeQrUrl}" style="display:block"><img src="${escapeHtml(input.qrImgUrl)}" width="112" height="112" alt="${safeQrAlt}" style="display:block;border:0" /></a></div>`
        : `<div style="background:#ffffff;border-radius:10px;padding:10px 8px;margin:8px auto 6px;color:#0f172a;font-size:11px;font-weight:700;text-align:center"><a href="${safePrintableUrl}" style="color:${palette.accentTextOnWhite};text-decoration:none">${escapeHtml(copy.qrAttachedHint)}</a></div>`;

  const conceptCard = buildEmailConceptCard(design.id, {
    input,
    palette,
    conceptCopy: emailConceptCopyFor(copy.locale),
    stubFallbackBg,
    isRtl,
    seamBorderSide,
    quoteBorderSide,
    safeRecipient,
    safeSender,
    safeTitle,
    safeCode,
    safeExpiry,
    safeOrderRef,
    priceBlock,
    qrCell,
    safeMessage,
  });

  const actionFooter = input.hideEmailActions
    ? []
    : [
        '<div style="text-align:center;margin:20px 0 14px">',
        `<a href="${safeQrUrl}" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:999px;margin:4px">${escapeHtml(copy.ctaLabel)}</a>`,
        `<a href="${safePrintableUrl}" style="display:inline-block;background:#ffffff;color:#0369a1;text-decoration:none;font-weight:700;font-size:13px;padding:11px 20px;border-radius:999px;border:1px solid #0284c7;margin:4px">${escapeHtml(copy.printablePassLabel)}</a>`,
        '</div>',
        `<p style="font-size:12px;color:#475569;text-align:center;margin:0 0 8px">${escapeHtml(copy.preferLaterLead)} <a href="${safeRedeemUrl}" style="color:#0369a1" dir="ltr">${escapeHtml(input.displayBookUrl)}</a>, ${escapeHtml(copy.preferLaterMid)} <strong>${safeTitle}</strong>, ${escapeHtml(copy.preferLaterTail)} <strong dir="ltr">${safeCode}</strong>.</p>`,
        `<p style="font-size:11px;color:#64748b;text-align:center;margin:0">${escapeHtml(copy.venueFooter)}</p>`,
      ];

  if (conceptCard) {
    return [
      `<div dir="${copy.dir}" style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;line-height:1.5">`,
      conceptCard,
      ...actionFooter,
      '</div>',
    ].join('');
  }

  return [
    `<div dir="${copy.dir}" style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;line-height:1.5">`,
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:0;border:1px solid #cbd5e1;border-radius:16px;overflow:hidden;background:#ffffff">`,
    '<tr>',
    // Main cotton-white manifest cell
    '<td valign="top" style="width:65%;background:#ffffff;padding:0">',
    `<div style="background:${palette.headerBg};color:${palette.headerInk};padding:14px 18px;border-bottom:3px solid ${palette.accent}">`,
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>',
    `<td align="${isRtl ? 'right' : 'left'}" dir="ltr" style="vertical-align:middle"><img src="${EMAIL_BRAND_LOGO_URL}" height="22" alt="SIM DREAM" style="display:block;height:22px;width:auto;border:0" /></td>`,
    `<td style="text-align:${isRtl ? 'left' : 'right'};vertical-align:middle"><span style="display:inline-block;background:${palette.badgeBg};color:${palette.badgeInk};font-size:10px;font-weight:800;letter-spacing:0.06em;padding:3px 9px;border-radius:999px">BOARDING PASS</span></td>`,
    '</tr></table>',
    '</div>',
    '<div style="padding:18px 20px">',
    `<div style="font-size:10px;font-family:monospace;letter-spacing:0.1em;color:${palette.accentTextOnWhite};font-weight:700;text-transform:uppercase">${escapeHtml(copy.headerKicker)}</div>`,
    `<h1 style="font-size:20px;line-height:1.25;margin:6px 0 4px;color:#0f172a">${escapeHtml(copy.headingPrefix)} ${safeTitle}</h1>`,
    `<div style="font-size:12px;color:#475569;margin-bottom:14px">${escapeHtml(copy.headerSubline)}</div>`,
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:12px"><tr>`,
    `<td style="padding:10px 12px;vertical-align:top;width:55%"><div style="font-size:10px;color:#64748b;text-transform:uppercase">${escapeHtml(copy.passengerLabel)}</div><div style="font-size:15px;font-weight:800;color:#0f172a">${safeRecipient}</div></td>`,
    `<td style="padding:10px 12px;vertical-align:top;width:45%"><div style="font-size:10px;color:#64748b;text-transform:uppercase">${escapeHtml(copy.giftFromLabel)}</div><div style="font-size:13px;font-weight:700;color:#1e293b">${safeSender}</div></td>`,
    '</tr></table>',
    ...(safeMessage
      ? [`<div style="margin:0 0 12px;padding:10px 14px;background:#f8fafc;${quoteBorderSide}:3px solid ${palette.accent};font-size:12px;color:#334155">${copy.quoteOpen}${safeMessage}${copy.quoteClose}</div>`]
      : []),
    priceBlock,
    `<div style="font-size:11px;color:#475569;margin-top:8px">${escapeHtml(copy.validUntilPrefix)} <strong dir="ltr" style="color:#047857">${safeExpiry}</strong> ${escapeHtml(copy.validUntilSuffix)}</div>`,
    '</div>',
    `<div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:8px 18px;font-size:10px;color:#64748b">${escapeHtml(copy.orderRefLabel)} <span dir="ltr">${safeOrderRef}</span></div>`,
    '</td>',
    // Metallic tear-off stub cell with dashed perforation seam
    `<td valign="top" style="width:35%;background-color:${stubFallbackBg};background-image:${palette.stubGradient};color:${palette.stubInk};${seamBorderSide}:2px dashed #cbd5e1;border-top:3px solid ${palette.accent};padding:14px 12px;text-align:center">`,
    `<div style="font-size:10px;font-family:monospace;letter-spacing:0.1em;color:${palette.stubMuted};font-weight:700;margin-bottom:6px">SD737 · TLV</div>`,
    `<div style="font-size:10px;font-family:monospace;color:${palette.stubMuted};margin-bottom:8px">B737-8 MAX</div>`,
    `<div style="margin:0 auto 8px;border-radius:8px;overflow:hidden;border:1px solid ${palette.accent}"><img src="${EMAIL_CONCEPT_MEDIA.cockpitHero}" width="180" alt="Boeing 737 MAX" style="display:block;width:100%;height:auto;border:0" /></div>`,
    `<div style="font-size:9px;font-family:monospace;color:${palette.stubMuted};text-transform:uppercase">${escapeHtml(copy.receiptCodeLabel)}</div>`,
    `<div dir="ltr" style="font-size:14px;font-family:monospace;font-weight:800;letter-spacing:0.06em;color:${palette.stubInk};margin:2px 0 6px;word-break:break-all">${safeCode}</div>`,
    qrCell,
    '</td>',
    '</tr>',
    '</table>',
    ...actionFooter,
    '</div>',
  ].join('');
}
