import 'server-only';

import { formatDisplayHost, resolvePublicSiteOrigin } from '@/lib/config/public-site-origin';
import { isSecondaryWixLanguage, localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { Language } from '@/lib/i18n/languages';
import { configuredSenderEmail, escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';

interface WingmanGiftCardEmailInput {
  recipientEmail: string;
  recipientName?: string;
  code: string;
  amountIls: number;
  friendOrderId: string;
  language?: Language;
  siteOrigin?: string;
}

interface WingmanEmailCopy {
  dir: 'rtl' | 'ltr';
  subject: (amountIls: number) => string;
  greeting: (name: string | undefined) => string;
  heading: string;
  introText: string;
  introHtml: (safeAmount: string) => string;
  valueLabel: string;
  codeLabel: string;
  valueSummary: (safeAmount: string) => string;
  redeemText: (url: string) => string;
  redeemHtml: (url: string, displayUrl: string) => string;
  refLabel: string;
  footerText: (url: string) => string;
}

const WINGMAN_EMAIL_COPY: Record<Language, WingmanEmailCopy> = {
  he: {
    dir: 'rtl',
    subject: (amountIls) => `שובר מתנה של ₪${amountIls} ממועדון הטיסה SimDream (Wingman)`,
    greeting: (name) => (name ? `שלום ${name},` : 'שלום קברניט/ית,'),
    heading: 'מועדון הטיסה SimDream — תגמול Wingman',
    introText: 'החבר/ה שהזמנתם השלים/ה את הטיסה ב-SimDream! כהוקרה ממועדון הטיסה, הנה שובר המתנה שלכם:',
    introHtml: (safeAmount) =>
      `החבר/ה שהזמנתם השלים/ה את הטיסה אצלנו. הנה שובר המתנה שלכם על סך <strong dir="ltr">₪${safeAmount}</strong> במסגרת תוכנית Wingman:`,
    valueLabel: 'שווי שובר המתנה',
    codeLabel: 'קוד שובר המתנה',
    valueSummary: (safeAmount) => `שווי: <span dir="ltr">₪${safeAmount}</span> · ללא הגבלת תוקף`,
    redeemText: (url) => `השובר אינו פג תוקף וניתן למימוש באתר ${url} בטיסה הבאה שלכם בסימולטור Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `ממשו את הקוד בקופה באתר <a href="${url}" dir="ltr" style="color:#136c91">${displayUrl}</a> בטיסה הבאה שלכם בסימולטור <span dir="ltr">Boeing 737 MAX</span>.`,
    refLabel: 'אסמכתא',
    footerText: (url) => `מרכז הסימולטור SimDream — ${url}`,
  },
  en: {
    dir: 'ltr',
    subject: (amountIls) => `Your ₪${amountIls} SimDream Crew Club Wingman Gift Card`,
    greeting: (name) => (name ? `Hi ${name},` : 'Hi Captain,'),
    heading: 'SimDream Crew Club — Wingman Reward',
    introText: 'Your friend completed their SimDream flight! As a thank-you from the SimDream Crew Club, here is your Wingman Gift Card:',
    introHtml: (safeAmount) =>
      `Your friend completed their flight with us. Here is your <strong>₪${safeAmount}</strong> SimDream Crew Club Wingman Gift Card:`,
    valueLabel: 'Gift Card Value',
    codeLabel: 'Gift Card Code',
    valueSummary: (safeAmount) => `Value: ₪${safeAmount} · Never expires`,
    redeemText: (url) => `This gift card never expires and can be redeemed on ${url} toward your next Boeing 737 MAX simulator session.`,
    redeemHtml: (url, displayUrl) =>
      `Redeem this code at checkout on <a href="${url}" style="color:#136c91">${displayUrl}</a> toward your next Boeing 737 MAX simulator flight.`,
    refLabel: 'Reference',
    footerText: (url) => `SimDream Flight Ops — ${url}`,
  },
  ru: {
    dir: 'ltr',
    subject: (amountIls) => `Ваша подарочная карта на ₪${amountIls} по программе «Ведомый» Клуба пилотов SimDream`,
    greeting: (name) => `Здравствуйте${name ? `, ${name}` : ''}!`,
    heading: 'Клуб пилотов SimDream — награда по программе «Ведомый»',
    introText: 'Ваш друг завершил полёт в SimDream! В благодарность от Клуба пилотов SimDream дарим вам подарочную карту по программе «Ведомый» (Wingman):',
    introHtml: (safeAmount) =>
      `Ваш друг завершил свой полёт в SimDream. Вот ваша подарочная карта Клуба пилотов SimDream номиналом <strong>₪${safeAmount}</strong> по программе «Ведомый» (Wingman):`,
    valueLabel: 'Номинал подарочной карты',
    codeLabel: 'Код подарочной карты',
    valueSummary: (safeAmount) => `Номинал: ₪${safeAmount} · Бессрочно`,
    redeemText: (url) => `Карта не имеет срока действия — её можно применить на ${url} при бронировании вашего следующего полёта на тренажёре Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `Примените этот код при оплате на <a href="${url}" style="color:#136c91">${displayUrl}</a> для вашего следующего полёта на тренажёре Boeing 737 MAX.`,
    refLabel: 'Заказ',
    footerText: (url) => `Лётный центр SimDream — ${url}`,
  },
  fr: {
    dir: 'ltr',
    subject: (amountIls) => `Votre carte cadeau Wingman SimDream de ₪${amountIls}`,
    greeting: (name) => (name ? `Bonjour ${name},` : 'Bonjour Commandant,'),
    heading: 'Crew Club SimDream — Récompense Wingman',
    introText: 'Votre proche a effectué son vol chez SimDream ! Pour vous remercier, voici votre carte cadeau Wingman :',
    introHtml: (safeAmount) =>
      `Votre proche a effectué son vol avec nous. Voici votre carte cadeau Wingman Crew Club SimDream de <strong>₪${safeAmount}</strong> :`,
    valueLabel: 'Valeur de la carte cadeau',
    codeLabel: 'Code de la carte cadeau',
    valueSummary: (safeAmount) => `Valeur : ₪${safeAmount} · Sans date d’expiration`,
    redeemText: (url) => `Cette carte cadeau n’expire jamais et s’utilise sur ${url} pour votre prochain vol sur simulateur Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `Utilisez ce code au paiement sur <a href="${url}" style="color:#136c91">${displayUrl}</a> pour votre prochain vol sur simulateur Boeing 737 MAX.`,
    refLabel: 'Référence',
    footerText: (url) => `SimDream Flight Ops — ${url}`,
  },
  ar: {
    dir: 'rtl',
    subject: (amountIls) => `بطاقة هدية Wingman بقيمة ₪${amountIls} من نادي طياري SimDream`,
    greeting: (name) => (name ? `مرحباً ${name}،` : 'مرحباً أيها القبطان،'),
    heading: 'نادي طياري SimDream — مكافأة Wingman',
    introText: 'أكمل صديقك رحلته في SimDream! شكراً لك من نادي الطيارين، إليك بطاقة هدية Wingman الخاصة بك:',
    introHtml: (safeAmount) =>
      `أكمل صديقك رحلته معنا. إليك بطاقة هدية Wingman من نادي طياري SimDream بقيمة <strong dir="ltr">₪${safeAmount}</strong>:`,
    valueLabel: 'قيمة بطاقة الهدية',
    codeLabel: 'رمز بطاقة الهدية',
    valueSummary: (safeAmount) => `القيمة: <span dir="ltr">₪${safeAmount}</span> · بلا تاريخ انتهاء`,
    redeemText: (url) => `لا تنتهي صلاحية هذه البطاقة ويمكن استخدامها عبر ${url} في رحلتك القادمة على محاكي Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `استخدم هذا الرمز عند الدفع في <a href="${url}" dir="ltr" style="color:#136c91">${displayUrl}</a> لرحلتك القادمة على محاكي <span dir="ltr">Boeing 737 MAX</span>.`,
    refLabel: 'المرجع',
    footerText: (url) => `مركز SimDream للطيران — ${url}`,
  },
  es: {
    dir: 'ltr',
    subject: (amountIls) => `Tu tarjeta regalo Wingman de ₪${amountIls} del Crew Club SimDream`,
    greeting: (name) => (name ? `Hola ${name},` : 'Hola Comandante,'),
    heading: 'Crew Club SimDream — Recompensa Wingman',
    introText: '¡Tu amigo completó su vuelo en SimDream! Como agradecimiento del Crew Club, aquí tienes tu tarjeta regalo Wingman:',
    introHtml: (safeAmount) =>
      `Tu amigo completó su vuelo con nosotros. Aquí tienes tu tarjeta regalo Wingman del Crew Club SimDream por <strong>₪${safeAmount}</strong>:`,
    valueLabel: 'Valor de la tarjeta regalo',
    codeLabel: 'Código de la tarjeta regalo',
    valueSummary: (safeAmount) => `Valor: ₪${safeAmount} · Sin caducidad`,
    redeemText: (url) => `Esta tarjeta regalo nunca caduca y se puede canjear en ${url} para tu próxima sesión en el simulador Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `Canjea este código al pagar en <a href="${url}" style="color:#136c91">${displayUrl}</a> para tu próximo vuelo en simulador Boeing 737 MAX.`,
    refLabel: 'Referencia',
    footerText: (url) => `SimDream Flight Ops — ${url}`,
  },
  de: {
    dir: 'ltr',
    subject: (amountIls) => `Ihre Wingman-Geschenkkarte über ₪${amountIls} vom SimDream Crew Club`,
    greeting: (name) => (name ? `Hallo ${name},` : 'Hallo Kapitän,'),
    heading: 'SimDream Crew Club — Wingman-Prämie',
    introText: 'Ihr Freund hat seinen Flug bei SimDream abgeschlossen! Als Dankeschön vom Crew Club erhalten Sie Ihre Wingman-Geschenkkarte:',
    introHtml: (safeAmount) =>
      `Ihr Freund hat seinen Flug bei uns abgeschlossen. Hier ist Ihre Wingman-Geschenkkarte vom SimDream Crew Club über <strong>₪${safeAmount}</strong>:`,
    valueLabel: 'Wert der Geschenkkarte',
    codeLabel: 'Geschenkkartencode',
    valueSummary: (safeAmount) => `Wert: ₪${safeAmount} · Unbegrenzt gültig`,
    redeemText: (url) => `Diese Geschenkkarte läuft nie ab und kann auf ${url} für Ihren nächsten Flug im Boeing 737 MAX Simulator eingelöst werden.`,
    redeemHtml: (url, displayUrl) =>
      `Lösen Sie diesen Code beim Bezahlen auf <a href="${url}" style="color:#136c91">${displayUrl}</a> für Ihren nächsten Boeing 737 MAX Simulatorflug ein.`,
    refLabel: 'Referenz',
    footerText: (url) => `SimDream Flight Ops — ${url}`,
  },
};

function resolveWingmanLocale(language?: string): Language {
  const key = language?.trim().toLowerCase();
  if (key === 'en') return 'en';
  return isSecondaryWixLanguage(key) ? key : 'he';
}

/**
 * Delivers a transactional email containing a newly minted SimDream Crew Club
 * Wingman Gift Card code. Defaults to Hebrew (`he`) when no language is supplied.
 * Best-effort: returns `false` when SendGrid is unconfigured or delivery fails,
 * and never logs the code or recipient email.
 */
export async function sendWingmanGiftCardEmail(input: WingmanGiftCardEmailInput): Promise<boolean> {
  const recipientEmail = input.recipientEmail.trim();
  const code = input.code.trim();
  if (!isSendgridConfiguredNow() || !recipientEmail || !code) {
    return false;
  }

  const amountIls = Math.round(input.amountIls);
  const trimmedName = input.recipientName?.trim();
  const orderRef = input.friendOrderId.trim();
  const locale = resolveWingmanLocale(input.language);
  const copy = WINGMAN_EMAIL_COPY[locale];
  const localizedPath = localizeInternalHref('/', locale);
  const siteOrigin = resolvePublicSiteOrigin(input.siteOrigin);
  const siteUrl = `${siteOrigin}${localizedPath === '/' ? '' : localizedPath}`;
  const displayUrl = `${formatDisplayHost(siteOrigin)}${localizedPath === '/' ? '' : localizedPath}`;
  const safeCode = escapeHtml(code);
  const safeAmount = escapeHtml(amountIls);
  const safeOrderRef = escapeHtml(orderRef);

  const text = [
    copy.greeting(trimmedName),
    '',
    copy.introText,
    '',
    `${copy.valueLabel}: ₪${amountIls}`,
    `${copy.codeLabel}: ${code}`,
    '',
    copy.redeemText(siteUrl),
    '',
    `${copy.refLabel}: ${orderRef}`,
    copy.footerText(siteUrl),
  ].join('\n');

  const html = [
    `<div dir="${copy.dir}" style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5">`,
    `<h1 style="font-size:20px;margin:0 0 12px;color:#0f172a">${copy.heading}</h1>`,
    `<p>${copy.greeting(trimmedName ? escapeHtml(trimmedName) : undefined)}</p>`,
    `<p>${copy.introHtml(safeAmount)}</p>`,
    '<div style="margin:20px 0;padding:16px 20px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;text-align:center">',
    `<div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#475569;margin-bottom:6px">${copy.codeLabel}</div>`,
    `<div dir="ltr" style="font-size:22px;font-weight:700;letter-spacing:0.06em;color:#0f172a;font-family:monospace">${safeCode}</div>`,
    `<div style="font-size:14px;color:#334155;margin-top:6px">${copy.valueSummary(safeAmount)}</div>`,
    '</div>',
    `<p>${copy.redeemHtml(siteUrl, displayUrl)}</p>`,
    `<p style="font-size:12px;color:#64748b;margin-top:24px">${copy.refLabel}: <span dir="ltr">${safeOrderRef}</span></p>`,
    '</div>',
  ].join('');

  try {
    await sendSendgridMail({
      to: recipientEmail,
      from: configuredSenderEmail(),
      subject: copy.subject(amountIls),
      text,
      html,
    });
    return true;
  } catch (error) {
    console.error('Wingman gift card email delivery failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}
