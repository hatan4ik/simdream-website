import 'server-only';

import { resolveCertificateConceptCopy, type CertificateConceptCopy } from '@/lib/catalog/certificate-concepts-copy';
import type { BoardingPassThemeTokens, GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import { escapeHtml } from '@/lib/sendgrid-transport';
import type { SplitBoardingPassEmailInput } from './gift-certificate-email-html';

const COCKPIT_EMAIL_BANNER_URL =
  'https://static.wixstatic.com/media/49097a_89df782bcec442a4921ae970d077c0f1~mv2.webp';

function resolveEmailMediaUrl(path: string): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
  const base = raw && /^https:\/\/[a-z0-9.-]+$/i.test(raw) ? raw : 'https://www.simdream.co.il';
  return `${base}${path}`;
}

interface EmailConceptContext {
  input: SplitBoardingPassEmailInput;
  palette: BoardingPassThemeTokens;
  conceptCopy: CertificateConceptCopy;
  stubFallbackBg: string;
  isRtl: boolean;
  seamBorderSide: string;
  quoteBorderSide: string;
  safeRecipient: string;
  safeSender: string;
  safeTitle: string;
  safeCode: string;
  safeExpiry: string;
  safeOrderRef: string;
  priceBlock: string;
  qrCell: string;
  safeMessage: string;
}

const SIM_DREAM_MARK =
  '<span dir="ltr" style="font-size:14px;font-weight:800;letter-spacing:0.12em;color:#38bdf8"><span style="color:#ff5500">✈</span> SIM DREAM</span>';

function quoteHtml(ctx: EmailConceptContext, borderColor: string, bg: string, color: string): string {
  if (!ctx.safeMessage) return '';
  return `<div style="margin:10px 0 0;padding:9px 12px;background:${bg};${ctx.quoteBorderSide}:3px solid ${borderColor};font-size:12px;color:${color}">${ctx.input.copy.quoteOpen}${ctx.safeMessage}${ctx.input.copy.quoteClose}</div>`;
}

function buildHeroCockpitEmail(ctx: EmailConceptContext): string {
  const { input, conceptCopy } = ctx;
  const { copy } = input;
  const headline = escapeHtml(conceptCopy.heroHeadline(input.recipientName));
  const subline = escapeHtml(conceptCopy.heroSubline(input.durationMinutes));
  return [
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:0;border:1px solid #1e293b;border-radius:16px;overflow:hidden;background:#071320">',
    `<tr><td style="padding:0;background:#071320;color:#ffffff">`,
    `<img src="${COCKPIT_EMAIL_BANNER_URL}" width="640" alt="Boeing 737 MAX" style="display:block;width:100%;height:auto;max-height:200px;object-fit:cover;border:0" />`,
    '<div style="padding:18px 22px;background:#071320">',
    `<div style="margin-bottom:10px">${SIM_DREAM_MARK}</div>`,
    `<h1 style="font-size:24px;line-height:1.15;margin:0 0 8px;color:#ffffff">${headline}</h1>`,
    `<div style="font-size:13px;line-height:1.45;color:#dbe7f2">${subline}</div>`,
    quoteHtml(ctx, '#ff5500', 'rgba(255,255,255,0.08)', '#f8fafc'),
    `<div style="font-size:11px;color:#cbd5e1;margin-top:8px">${escapeHtml(copy.giftFromLabel)} <strong style="color:#ffffff">${ctx.safeSender}</strong></div>`,
    '</div></td></tr>',
    '<tr><td style="padding:14px 20px;background:#ffffff;color:#0f172a;border-top:5px solid #ff5500">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>',
    `<td valign="middle" style="padding-${ctx.isRtl ? 'left' : 'right'}:14px">`,
    `<div style="font-size:13px;font-weight:800;color:#0f172a">${ctx.safeTitle}</div>`,
    `<div style="font-size:11px;color:#475569;margin-top:2px">${escapeHtml(conceptCopy.minutesAtControls(input.durationMinutes))} · <span dir="ltr">TLV</span> → B737-8 MAX</div>`,
    ctx.priceBlock,
    `<div style="font-size:11px;color:#475569;margin-top:4px">${escapeHtml(copy.validUntilPrefix)} <strong dir="ltr" style="color:#047857">${ctx.safeExpiry}</strong></div>`,
    `<div dir="ltr" style="font-size:13px;font-family:monospace;font-weight:800;color:#0f172a;margin-top:6px">${ctx.safeCode}</div>`,
    `<div style="font-size:10px;color:#64748b;margin-top:4px">${escapeHtml(copy.orderRefLabel)} <span dir="ltr">${ctx.safeOrderRef}</span></div>`,
    `</td><td valign="middle" align="center" style="width:136px">${ctx.qrCell}</td>`,
    '</tr></table></td></tr></table>',
  ].join('');
}

function buildGoldenRunwayEmail(ctx: EmailConceptContext): string {
  const { input, palette, conceptCopy } = ctx;
  const { copy } = input;
  const runwayUrl = escapeHtml(resolveEmailMediaUrl('/media/cockpit/runway-golden-hour.webp'));
  return [
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:0;border:1px solid #9a3412;border-radius:16px;overflow:hidden;background:#0b1b2e">',
    '<tr>',
    `<td valign="bottom" style="width:24%;background:#1e120a;color:#ffffff;padding:0;text-align:center">`,
    `<img src="${runwayUrl}" width="154" alt="" style="display:block;width:100%;height:auto;border:0" />`,
    `<div style="padding:14px 8px"><div dir="ltr" style="font-size:40px;font-weight:900;line-height:0.9;color:#ffffff">${escapeHtml(input.durationMinutes)}</div><div style="font-size:10px;color:#ffedd5;margin-top:4px">${escapeHtml(conceptCopy.runwayCaption)}</div></div>`,
    '</td>',
    '<td valign="top" style="width:50%;padding:16px 18px;background:#0b1b2e;color:#ffffff">',
    `<div style="margin-bottom:8px">${SIM_DREAM_MARK}</div>`,
    `<h1 style="font-size:20px;line-height:1.15;margin:0 0 8px;color:#ffffff">${escapeHtml(conceptCopy.boardingHeadline(input.recipientName))}</h1>`,
    `<div style="font-size:12px;font-family:monospace;color:#ff7b29;font-weight:700;margin-bottom:8px"><span dir="ltr">TLV</span> ✈ ${escapeHtml(conceptCopy.airportsHint)}</div>`,
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #2b4259;padding-top:8px;font-size:11px;color:#dbe7f2"><tr>`,
    `<td style="padding:4px 0"><strong>${escapeHtml(copy.passengerLabel)}</strong> ${ctx.safeRecipient}</td>`,
    `<td style="padding:4px 0"><strong>${escapeHtml(conceptCopy.flightLabel)}:</strong> <span dir="ltr">SD737</span></td>`,
    `</tr><tr><td colspan="2" style="padding:4px 0"><strong>${ctx.safeTitle}</strong></td></tr>`,
    `<tr><td>${escapeHtml(copy.giftFromLabel)} ${ctx.safeSender}</td><td>${escapeHtml(copy.validUntilPrefix)} <strong dir="ltr" style="color:#6ee7b7">${ctx.safeExpiry}</strong></td></tr></table>`,
    quoteHtml(ctx, '#ff5500', 'rgba(255,255,255,0.06)', '#e2e8f0'),
    '</td>',
    `<td valign="top" style="width:26%;background-color:${ctx.stubFallbackBg};background-image:${palette.stubGradient};color:${palette.stubInk};${ctx.seamBorderSide}:2px dashed rgba(255,255,255,0.28);padding:14px 10px;text-align:center">`,
    `<div style="font-size:9px;font-family:monospace;color:${palette.stubMuted};text-transform:uppercase">${escapeHtml(copy.receiptCodeLabel)}</div>`,
    `<div dir="ltr" style="font-size:12px;font-family:monospace;font-weight:800;color:#ffffff;margin:4px 0;word-break:break-all">${ctx.safeCode}</div>`,
    ctx.priceBlock.replace(/color:[^;"]+/g, 'color:#ffedd5'),
    ctx.qrCell,
    `<div style="font-size:9px;color:${palette.stubMuted};margin-top:4px"><span dir="ltr">${ctx.safeOrderRef}</span></div>`,
    '</td></tr></table>',
  ].join('');
}

function buildAirmailEmail(ctx: EmailConceptContext): string {
  const { input, conceptCopy } = ctx;
  const { copy } = input;
  return [
    '<div style="padding:12px;border-radius:16px;background:repeating-linear-gradient(135deg,#2f9bd8 0px,#2f9bd8 18px,#ffffff 18px,#ffffff 36px,#ff5500 36px,#ff5500 54px,#ffffff 54px,#ffffff 72px)">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:0;border-radius:10px;overflow:hidden;background:#fffdf9;color:#0b1b2e">',
    '<tr>',
    '<td valign="top" style="width:66%;padding:20px 22px;background:#fffdf9">',
    `<div style="margin-bottom:12px">${SIM_DREAM_MARK}</div>`,
    `<div style="font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:0.06em">${escapeHtml(conceptCopy.airmailKicker)}</div>`,
    `<h1 style="font-family:Georgia,serif;font-size:26px;line-height:1.1;margin:4px 0 8px;color:#0b1b2e">${ctx.safeRecipient}</h1>`,
    `<div style="font-family:Georgia,serif;font-size:14px;line-height:1.45;color:#1e293b">${escapeHtml(conceptCopy.airmailInvite(input.senderName))}</div>`,
    `<div style="margin-top:12px;padding:10px 0;border-top:2px solid #0b1b2e;border-bottom:1px solid #cbd5e1;font-size:12px"><strong>${ctx.safeTitle}</strong> · <span dir="ltr">${escapeHtml(input.durationMinutes)} ${escapeHtml(copy.durationUnit)}</span> · ${escapeHtml(copy.validUntilPrefix)} <strong dir="ltr" style="color:#047857">${ctx.safeExpiry}</strong></div>`,
    quoteHtml(ctx, '#2f9bd8', '#f8fafc', '#334155'),
    `<div style="font-size:10px;color:#64748b;margin-top:10px">${escapeHtml(copy.orderRefLabel)} <span dir="ltr">${ctx.safeOrderRef}</span></div>`,
    '</td>',
    `<td valign="top" style="width:34%;${ctx.seamBorderSide}:1px dashed #94a3b8;padding:18px 12px;text-align:center;background:#fffdf9">`,
    '<div style="display:inline-block;border:2px solid #0f4c75;color:#0f4c75;font-family:monospace;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;margin-bottom:8px" dir="ltr">TLV • PAR AVION</div>',
    ctx.priceBlock,
    `<div dir="ltr" style="font-size:12px;font-family:monospace;font-weight:800;color:#0b1b2e;margin:6px 0;word-break:break-all">${ctx.safeCode}</div>`,
    ctx.qrCell,
    '</td></tr></table></div>',
  ].join('');
}

function buildFlightPlanEmail(ctx: EmailConceptContext): string {
  const { input, palette, conceptCopy } = ctx;
  const { copy } = input;
  return [
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:0;border:1px solid #082f49;border-radius:16px;overflow:hidden;background:#f8fafc">',
    `<tr><td style="background:${palette.headerBg};color:${palette.headerInk};padding:14px 18px;border-bottom:4px solid #ff5500">`,
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>',
    `<td align="left" dir="ltr">${SIM_DREAM_MARK}</td>`,
    `<td style="text-align:${ctx.isRtl ? 'left' : 'right'}"><span style="display:inline-block;background:${palette.badgeBg};color:${palette.badgeInk};font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px">BOARDING PASS</span></td>`,
    '</tr></table></td></tr>',
    '<tr><td style="padding:18px 20px;color:#0b1b2e">',
    `<div style="font-size:10px;font-family:monospace;color:#0369a1;font-weight:700;text-transform:uppercase">${escapeHtml(conceptCopy.planKicker)}</div>`,
    `<h1 style="font-size:22px;margin:4px 0 8px;color:#0b1b2e">${ctx.safeRecipient} — ${ctx.safeTitle}</h1>`,
    quoteHtml(ctx, '#ff5500', '#ffffff', '#334155'),
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="8" border="0" style="margin-top:12px;background:#ffffff;border:2px solid #0b1b2e;border-collapse:collapse;font-size:12px">',
    `<tr><td style="border:1px solid #cbd5e1"><strong>${escapeHtml(conceptCopy.planAircraftLabel)}:</strong> <span dir="ltr">Boeing 737 MAX</span></td><td style="border:1px solid #cbd5e1"><strong>${escapeHtml(conceptCopy.planTimeLabel)}:</strong> <span dir="ltr">${escapeHtml(input.durationMinutes)} ${escapeHtml(copy.durationUnit)}</span></td></tr>`,
    `<tr><td style="border:1px solid #cbd5e1"><strong>${escapeHtml(conceptCopy.planDepartureLabel)}:</strong> <span dir="ltr">TLV</span></td><td style="border:1px solid #cbd5e1"><strong>${escapeHtml(conceptCopy.planDestinationLabel)}:</strong> ${escapeHtml(conceptCopy.planDestinationValue)}</td></tr>`,
    `<tr><td style="border:1px solid #cbd5e1"><strong>${escapeHtml(conceptCopy.planSoulsLabel)}:</strong> ${escapeHtml(conceptCopy.planSoulsValue)}</td><td style="border:1px solid #cbd5e1"><strong>${escapeHtml(conceptCopy.planFiledByLabel)}:</strong> ${ctx.safeSender}</td></tr>`,
    '</table>',
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:12px;background:#ffffff;border:2px solid #0b1b2e;border-radius:10px"><tr>`,
    `<td valign="middle" style="padding:12px 14px"><div dir="ltr" style="font-size:14px;font-family:monospace;font-weight:800;color:#0b1b2e">${ctx.safeCode}</div>${ctx.priceBlock}<div style="font-size:11px;color:#334155;margin-top:4px">${escapeHtml(copy.validUntilPrefix)} <strong dir="ltr" style="color:#047857">${ctx.safeExpiry}</strong></div><div style="font-size:10px;color:#64748b;margin-top:4px">${escapeHtml(conceptCopy.planFootnote)} · <span dir="ltr">${ctx.safeOrderRef}</span></div></td>`,
    `<td valign="middle" align="center" style="width:132px;padding:10px">${ctx.qrCell}</td>`,
    '</tr></table></td></tr></table>',
  ].join('');
}

function buildCoastalApproachEmail(ctx: EmailConceptContext): string {
  const { input, palette, conceptCopy } = ctx;
  const { copy } = input;
  const coastalUrl = escapeHtml(resolveEmailMediaUrl('/media/cockpit/coastal-approach.webp'));
  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:0;border:1px solid #c8925a;border-radius:16px;overflow:hidden;background-color:${ctx.stubFallbackBg};background-image:${palette.stubGradient};color:#f8fafc">`,
    '<tr>',
    `<td valign="middle" style="width:24%;padding:16px 12px;text-align:center"><div style="border-radius:999px;padding:6px;background:rgba(223,232,240,0.9);display:inline-block"><img src="${coastalUrl}" width="112" alt="" style="display:block;border-radius:999px;border:0" /></div></td>`,
    '<td valign="middle" style="width:50%;padding:16px 10px">',
    `<div style="margin-bottom:8px">${SIM_DREAM_MARK}</div>`,
    `<h1 style="font-size:20px;line-height:1.15;margin:0 0 6px;color:#ffffff">${escapeHtml(conceptCopy.coastalHeadline(input.recipientName))}</h1>`,
    `<div style="font-size:12px;color:#e2e8f0;line-height:1.4">${escapeHtml(conceptCopy.coastalSubline)}</div>`,
    quoteHtml(ctx, palette.accent, 'rgba(255,255,255,0.08)', '#f1f5f9'),
    `<div style="font-size:11px;color:${palette.stubMuted};margin-top:8px"><strong>${ctx.safeTitle}</strong> · ${escapeHtml(copy.validUntilPrefix)} <strong dir="ltr" style="color:#6ee7b7">${ctx.safeExpiry}</strong></div>`,
    ctx.priceBlock.replace(/color:[^;"]+/g, 'color:#fde68a'),
    '</td>',
    `<td valign="middle" style="width:26%;${ctx.seamBorderSide}:1px dashed rgba(255,255,255,0.28);padding:14px 10px;text-align:center">`,
    `<div dir="ltr" style="font-size:12px;font-family:monospace;font-weight:800;color:#ffffff;margin-bottom:4px;word-break:break-all">${ctx.safeCode}</div>`,
    ctx.qrCell,
    `<div style="font-size:9px;color:${palette.stubMuted};margin-top:4px"><span dir="ltr">${ctx.safeOrderRef}</span></div>`,
    '</td></tr></table>',
  ].join('');
}

function buildExecutiveDlEmail(ctx: EmailConceptContext): string {
  const { input, conceptCopy } = ctx;
  const { copy } = input;
  return [
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:0;border:1px solid #cbd5e1;border-radius:16px;overflow:hidden;background:#ffffff;color:#0b1b2e">',
    '<tr>',
    `<td valign="top" style="width:28%;padding:0;background:#0b1b2e"><img src="${COCKPIT_EMAIL_BANNER_URL}" width="180" alt="Boeing 737 MAX" style="display:block;width:100%;height:auto;border:0" /></td>`,
    '<td style="width:6px;background:#ff5500;padding:0;font-size:0">&nbsp;</td>',
    '<td valign="top" style="padding:18px 20px;background:#ffffff">',
    `<div style="margin-bottom:8px">${SIM_DREAM_MARK}</div>`,
    `<h1 style="font-size:22px;line-height:1.15;margin:0 0 6px;color:#0b1b2e">${escapeHtml(conceptCopy.executiveHeadline)}</h1>`,
    `<div style="font-size:13px;line-height:1.45;color:#1e293b">${escapeHtml(conceptCopy.executiveSubline(input.recipientName))}</div>`,
    quoteHtml(ctx, '#cbd5e1', '#f8fafc', '#334155'),
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:12px;border-top:1px solid #e2e8f0;padding-top:10px"><tr>',
    `<td valign="middle"><div style="font-size:12px;font-weight:800;color:#0b1b2e">${ctx.safeTitle}</div><div style="font-size:11px;color:#475569;margin-top:2px">${escapeHtml(copy.validUntilPrefix)} <strong dir="ltr" style="color:#047857">${ctx.safeExpiry}</strong></div>${ctx.priceBlock}<div dir="ltr" style="font-size:13px;font-family:monospace;font-weight:800;color:#0b1b2e;margin-top:4px">${ctx.safeCode}</div><div style="font-size:10px;color:#64748b;margin-top:2px">${escapeHtml(copy.orderRefLabel)} <span dir="ltr">${ctx.safeOrderRef}</span></div></td>`,
    `<td valign="middle" align="center" style="width:132px">${ctx.qrCell}</td>`,
    '</tr></table></td></tr></table>',
  ].join('');
}

export function buildEmailConceptCard(designId: GiftCardDesignId, ctx: EmailConceptContext): string | null {
  switch (designId) {
    case 'moonlight':
      return buildHeroCockpitEmail(ctx);
    case 'sunset':
      return buildGoldenRunwayEmail(ctx);
    case 'ivory':
      return buildAirmailEmail(ctx);
    case 'aurora':
      return buildFlightPlanEmail(ctx);
    case 'dusk':
      return buildCoastalApproachEmail(ctx);
    case 'pearl':
      return buildExecutiveDlEmail(ctx);
    case 'skyline':
    default:
      return null;
  }
}

export function emailConceptCopyFor(locale: string): CertificateConceptCopy {
  return resolveCertificateConceptCopy(locale);
}
