import 'server-only';

import { formatDisplayHost, resolvePublicSiteOrigin } from '@/lib/config/public-site-origin';
import { isSecondaryWixLanguage, localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { Language } from '@/lib/i18n/languages';
import { configuredSenderEmail, escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';
import { EMAIL_BRAND_LOGO_URL, EMAIL_REFERRAL_MEDIA } from './gift-certificate-email-assets';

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
  align: 'left' | 'right';
  kicker: string;
  ctaLabel: string;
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
  venueLine: string;
  heroAlt: string;
}

const WINGMAN_EMAIL_COPY: Record<Language, WingmanEmailCopy> = {
  he: {
    dir: 'rtl',
    align: 'right',
    kicker: 'BOEING 737 MAX · תל אביב · מועדון הטיסה',
    ctaLabel: 'להזמנת הטיסה הבאה',
    subject: (amountIls) => `שובר מתנה של ₪${amountIls} ממועדון הטיסה SimDream (Wingman)`,
    greeting: (name) => (name ? `שלום ${name},` : 'שלום קברניט,'),
    heading: 'תגמול Wingman הגיע',
    introText: 'החבר שהזמנתם השלים את הטיסה ב-SimDream! כהוקרה ממועדון הטיסה, הנה שובר המתנה שלכם:',
    introHtml: (safeAmount) =>
      `החבר שהזמנתם השלים את הטיסה אצלנו. הנה שובר המתנה שלכם על סך <bdi dir="ltr"><strong>₪${safeAmount}</strong></bdi> במסגרת תוכנית&nbsp;<bdi dir="ltr">Wingman</bdi>:`,
    valueLabel: 'שווי שובר המתנה',
    codeLabel: 'קוד שובר המתנה',
    valueSummary: (safeAmount) => `שווי: <bdi dir="ltr">₪${safeAmount}</bdi> · ללא הגבלת תוקף`,
    redeemText: (url) => `השובר אינו פג תוקף וניתן למימוש באתר ${url} בטיסה הבאה שלכם בסימולטור Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `ממשו את הקוד בקופה באתר <a href="${url}" dir="ltr" style="color:#0369a1;text-decoration:underline">${displayUrl}</a> בטיסה הבאה שלכם בסימולטור <bdi dir="ltr">Boeing 737 MAX</bdi>.`,
    refLabel: 'אסמכתא',
    footerText: (url) => `סימדרים (SimDream) — ${url}`,
    venueLine: 'סימדרים (SimDream) · גרשון ש"ץ 36, תל אביב-יפו · 055-507-1307 · desk@simdream.co.il',
    heroAlt: 'יומן טיסה מעור, אספרסו וסיכת כנפיים במועדון הטיסה SimDream',
  },
  en: {
    dir: 'ltr',
    align: 'left',
    kicker: 'BOEING 737 MAX · TEL AVIV · CREW CLUB',
    ctaLabel: 'Book your next flight',
    subject: (amountIls) => `Your ₪${amountIls} SimDream Crew Club Wingman Gift Card`,
    greeting: (name) => (name ? `Hi ${name},` : 'Hi Captain,'),
    heading: 'Your Wingman Reward is here',
    introText: 'Your friend completed their SimDream flight! As a thank-you from the SimDream Crew Club, here is your Wingman Gift Card:',
    introHtml: (safeAmount) =>
      `Your friend completed their flight with us. Here is your <strong>₪${safeAmount}</strong> SimDream Crew Club Wingman Gift Card:`,
    valueLabel: 'Gift Card Value',
    codeLabel: 'Gift Card Code',
    valueSummary: (safeAmount) => `Value: ₪${safeAmount} · Never expires`,
    redeemText: (url) => `This gift card never expires and can be redeemed on ${url} toward your next Boeing 737 MAX simulator session.`,
    redeemHtml: (url, displayUrl) =>
      `Redeem this code at checkout on <a href="${url}" style="color:#0369a1;text-decoration:underline">${displayUrl}</a> toward your next Boeing 737 MAX simulator flight.`,
    refLabel: 'Reference',
    footerText: (url) => `SimDream — ${url}`,
    venueLine: 'SimDream · Gershon Shatz St 36, Tel Aviv-Yafo · 055-507-1307 · desk@simdream.co.il',
    heroAlt: 'Leather pilot logbook, espresso, and aviation wings pin for SimDream Crew Club',
  },
  ru: {
    dir: 'ltr',
    align: 'left',
    kicker: 'BOEING 737 MAX · ТЕЛЬ-АВИВ · КЛУБ ПИЛОТОВ',
    ctaLabel: 'Забронировать следующий полёт',
    subject: (amountIls) => `Ваша подарочная карта на ₪${amountIls} по программе «Ведомый» Клуба пилотов SimDream`,
    greeting: (name) => `Здравствуйте${name ? `, ${name}` : ''}!`,
    heading: 'Ваша награда по программе «Ведомый»',
    introText: 'Ваш друг завершил полёт в SimDream! В благодарность от Клуба пилотов SimDream дарим вам подарочную карту по программе «Ведомый» (Wingman):',
    introHtml: (safeAmount) =>
      `Ваш друг завершил свой полёт в SimDream. Вот ваша подарочная карта Клуба пилотов SimDream номиналом <strong>₪${safeAmount}</strong> по программе «Ведомый» (Wingman):`,
    valueLabel: 'Номинал подарочной карты',
    codeLabel: 'Код подарочной карты',
    valueSummary: (safeAmount) => `Номинал: ₪${safeAmount} · Бессрочно`,
    redeemText: (url) => `Карта не имеет срока действия — её можно применить на ${url} при бронировании вашего следующего полёта на тренажёре Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `Примените этот код при оплате на <a href="${url}" style="color:#0369a1;text-decoration:underline">${displayUrl}</a> для вашего следующего полёта на тренажёре Boeing 737 MAX.`,
    refLabel: 'Заказ',
    footerText: (url) => `SimDream — ${url}`,
    venueLine: 'SimDream · Гершон Шац 36, Тель-Авив-Яфо · 055-507-1307 · desk@simdream.co.il',
    heroAlt: 'Кожаный лётный журнал, эспрессо и значок крыльев клуба пилотов SimDream',
  },
  fr: {
    dir: 'ltr',
    align: 'left',
    kicker: 'BOEING 737 MAX · TEL-AVIV · CREW CLUB',
    ctaLabel: 'Réserver mon prochain vol',
    subject: (amountIls) => `Votre carte cadeau Wingman SimDream de ₪${amountIls}`,
    greeting: (name) => (name ? `Bonjour ${name},` : 'Bonjour Commandant,'),
    heading: 'Votre récompense Wingman',
    introText: 'Votre proche a effectué son vol chez SimDream ! Pour vous remercier, voici votre carte cadeau Wingman :',
    introHtml: (safeAmount) =>
      `Votre proche a effectué son vol avec nous. Voici votre carte cadeau Wingman Crew Club SimDream de <strong>₪${safeAmount}</strong> :`,
    valueLabel: 'Valeur de la carte cadeau',
    codeLabel: 'Code de la carte cadeau',
    valueSummary: (safeAmount) => `Valeur : ₪${safeAmount} · Sans date d’expiration`,
    redeemText: (url) => `Cette carte cadeau n’expire jamais et s’utilise sur ${url} pour votre prochain vol sur simulateur Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `Utilisez ce code au paiement sur <a href="${url}" style="color:#0369a1;text-decoration:underline">${displayUrl}</a> pour votre prochain vol sur simulateur Boeing 737 MAX.`,
    refLabel: 'Référence',
    footerText: (url) => `SimDream — ${url}`,
    venueLine: 'SimDream · 36 rue Gershon Shatz, Tel-Aviv-Jaffa · 055-507-1307 · desk@simdream.co.il',
    heroAlt: 'Carnet de vol en cuir, expresso et insigne d’ailes du Crew Club SimDream',
  },
  ar: {
    dir: 'rtl',
    align: 'right',
    kicker: 'BOEING 737 MAX · تل أبيب · نادي الطيارين',
    ctaLabel: 'احجز رحلتك القادمة',
    subject: (amountIls) => `بطاقة هدية Wingman بقيمة ₪${amountIls} من نادي طياري SimDream`,
    greeting: (name) => (name ? `مرحباً ${name}،` : 'مرحباً أيها القبطان،'),
    heading: 'وصلت مكافأة Wingman الخاصة بك',
    introText: 'أكمل صديقك رحلته في SimDream! شكراً لك من نادي الطيارين، إليك بطاقة هدية Wingman الخاصة بك:',
    introHtml: (safeAmount) =>
      `أكمل صديقك رحلته معنا. إليك بطاقة هدية Wingman من نادي طياري SimDream بقيمة <strong dir="ltr">₪${safeAmount}</strong>:`,
    valueLabel: 'قيمة بطاقة الهدية',
    codeLabel: 'رمز بطاقة الهدية',
    valueSummary: (safeAmount) => `القيمة: <bdi dir="ltr">₪${safeAmount}</bdi> · بلا تاريخ انتهاء`,
    redeemText: (url) => `لا تنتهي صلاحية هذه البطاقة ويمكن استخدامها عبر ${url} في رحلتك القادمة على محاكي Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `استخدم هذا الرمز عند الدفع في <a href="${url}" dir="ltr" style="color:#0369a1;text-decoration:underline">${displayUrl}</a> لرحلتك القادمة على محاكي <bdi dir="ltr">Boeing 737 MAX</bdi>.`,
    refLabel: 'المرجع',
    footerText: (url) => `SimDream — ${url}`,
    venueLine: 'SimDream · شارع غيرشون شاتس 36، تل أبيب-يافا · 055-507-1307 · desk@simdream.co.il',
    heroAlt: 'سجل طيران جلدي وإسبريسو وشارة أجنحة نادي طياري SimDream',
  },
  es: {
    dir: 'ltr',
    align: 'left',
    kicker: 'BOEING 737 MAX · TEL AVIV · CREW CLUB',
    ctaLabel: 'Reservar tu próximo vuelo',
    subject: (amountIls) => `Tu tarjeta regalo Wingman de ₪${amountIls} del Crew Club SimDream`,
    greeting: (name) => (name ? `Hola ${name},` : 'Hola Comandante,'),
    heading: 'Tu recompensa Wingman',
    introText: '¡Tu amigo completó su vuelo en SimDream! Como agradecimiento del Crew Club, aquí tienes tu tarjeta regalo Wingman:',
    introHtml: (safeAmount) =>
      `Tu amigo completó su vuelo con nosotros. Aquí tienes tu tarjeta regalo Wingman del Crew Club SimDream por <strong>₪${safeAmount}</strong>:`,
    valueLabel: 'Valor de la tarjeta regalo',
    codeLabel: 'Código de la tarjeta regalo',
    valueSummary: (safeAmount) => `Valor: ₪${safeAmount} · Sin caducidad`,
    redeemText: (url) => `Esta tarjeta regalo nunca caduca y se puede canjear en ${url} para tu próxima sesión en el simulador Boeing 737 MAX.`,
    redeemHtml: (url, displayUrl) =>
      `Canjea este código al pagar en <a href="${url}" style="color:#0369a1;text-decoration:underline">${displayUrl}</a> para tu próximo vuelo en simulador Boeing 737 MAX.`,
    refLabel: 'Referencia',
    footerText: (url) => `SimDream — ${url}`,
    venueLine: 'SimDream · Calle Gershon Shatz 36, Tel Aviv-Yafo · 055-507-1307 · desk@simdream.co.il',
    heroAlt: 'Libro de vuelo de cuero, espresso e insignia de alas del Crew Club SimDream',
  },
  de: {
    dir: 'ltr',
    align: 'left',
    kicker: 'BOEING 737 MAX · TEL AVIV · CREW CLUB',
    ctaLabel: 'Nächsten Flug buchen',
    subject: (amountIls) => `Ihre Wingman-Geschenkkarte über ₪${amountIls} vom SimDream Crew Club`,
    greeting: (name) => (name ? `Hallo ${name},` : 'Hallo Kapitän,'),
    heading: 'Ihre Wingman-Prämie ist da',
    introText: 'Ihr Freund hat seinen Flug bei SimDream abgeschlossen! Als Dankeschön vom Crew Club erhalten Sie Ihre Wingman-Geschenkkarte:',
    introHtml: (safeAmount) =>
      `Ihr Freund hat seinen Flug bei uns abgeschlossen. Hier ist Ihre Wingman-Geschenkkarte vom SimDream Crew Club über <strong>₪${safeAmount}</strong>:`,
    valueLabel: 'Wert der Geschenkkarte',
    codeLabel: 'Geschenkkartencode',
    valueSummary: (safeAmount) => `Wert: ₪${safeAmount} · Unbegrenzt gültig`,
    redeemText: (url) => `Diese Geschenkkarte läuft nie ab und kann auf ${url} für Ihren nächsten Flug im Boeing 737 MAX Simulator eingelöst werden.`,
    redeemHtml: (url, displayUrl) =>
      `Lösen Sie diesen Code beim Bezahlen auf <a href="${url}" style="color:#0369a1;text-decoration:underline">${displayUrl}</a> für Ihren nächsten Boeing 737 MAX Simulatorflug ein.`,
    refLabel: 'Referenz',
    footerText: (url) => `SimDream — ${url}`,
    venueLine: 'SimDream · Gershon-Shatz-Str. 36, Tel Aviv-Jaffa · 055-507-1307 · desk@simdream.co.il',
    heroAlt: 'Leder-Flugbuch, Espresso und Flügelabzeichen des SimDream Crew Club',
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
  const bookPath = localizeInternalHref('/book', locale);
  const siteOrigin = resolvePublicSiteOrigin(input.siteOrigin);
  const siteUrl = `${siteOrigin}${localizedPath === '/' ? '' : localizedPath}`;
  const bookUrl = `${siteOrigin}${bookPath}`;
  const displayUrl = `${formatDisplayHost(siteOrigin)}${bookPath}`;
  const isRtl = copy.dir === 'rtl';
  const safeCode = escapeHtml(code);
  const safeAmount = escapeHtml(amountIls);
  const safeOrderRef = escapeHtml(orderRef);
  const safeBookUrl = escapeHtml(bookUrl);

  const text = [
    copy.greeting(trimmedName),
    '',
    copy.introText,
    '',
    `${copy.valueLabel}: ₪${amountIls}`,
    `${copy.codeLabel}: ${code}`,
    '',
    copy.redeemText(bookUrl),
    '',
    `${copy.refLabel}: ${orderRef}`,
    copy.venueLine,
    copy.footerText(siteUrl),
  ].join('\n');

  const html = [
    `<div dir="${copy.dir}" style="background:#f1f5f9;padding:18px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;line-height:1.55">`,
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" align="center" style="width:100%;max-width:600px;margin:0 auto;border-collapse:separate;border-spacing:0;border:1px solid #cbd5e1;border-radius:16px;overflow:hidden;background:#ffffff">',
    '<tr><td style="background:#071320;padding:14px 20px;border-bottom:3px solid #ff5500">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>',
    `<td align="${isRtl ? 'right' : 'left'}" valign="middle" dir="ltr"><img src="${EMAIL_BRAND_LOGO_URL}" height="24" alt="SIM DREAM" style="display:block;height:24px;width:auto;border:0" /></td>`,
    `<td align="${isRtl ? 'left' : 'right'}" valign="middle"><span style="display:inline-block;background:#ff5500;color:#071320;font-size:10px;font-weight:800;letter-spacing:0.08em;padding:4px 11px;border-radius:999px">WINGMAN</span></td>`,
    '</tr></table></td></tr>',
    `<tr><td style="padding:0;background:#071320"><img src="${EMAIL_REFERRAL_MEDIA.crewClub}" width="600" alt="${escapeHtml(copy.heroAlt)}" style="display:block;width:100%;height:auto;border:0" /></td></tr>`,
    `<tr><td style="background:#0b1b2e;padding:22px 24px;text-align:${copy.align}">`,
    `<div style="font-size:11px;font-weight:700;color:#ff7b29;letter-spacing:0.05em;margin-bottom:8px">${escapeHtml(copy.kicker)}</div>`,
    `<h1 style="font-size:24px;line-height:1.22;margin:0 0 10px;color:#ffffff">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin:0 0 8px;font-size:14px;color:#f8fafc">${copy.greeting(trimmedName ? escapeHtml(trimmedName) : undefined)}</p>`,
    `<p style="margin:0;font-size:14px;color:#dbe7f2">${copy.introHtml(safeAmount)}</p>`,
    '</td></tr>',
    `<tr><td style="padding:22px 24px 20px;background:#ffffff;text-align:${copy.align}">`,
    '<div style="margin:0 0 18px;padding:18px 20px;background:#f0f9ff;border:1px solid #7dd3fc;border-top:4px solid #0284c7;border-radius:12px;text-align:center">',
    `<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#0369a1;font-weight:700;margin-bottom:6px">${escapeHtml(copy.codeLabel)}</div>`,
    `<div dir="ltr" style="font-size:24px;font-weight:800;letter-spacing:0.08em;color:#0b1b2e;font-family:monospace">${safeCode}</div>`,
    `<div style="font-size:14px;color:#334155;margin-top:8px">${copy.valueSummary(safeAmount)}</div>`,
    '</div>',
    `<div style="text-align:center;margin:0 0 16px"><a href="${safeBookUrl}" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:12px 28px;border-radius:999px">${escapeHtml(copy.ctaLabel)}</a></div>`,
    `<p style="margin:0;font-size:13px;color:#475569;text-align:center">${copy.redeemHtml(safeBookUrl, displayUrl)}</p>`,
    '</td></tr>',
    '<tr><td style="background:#071320;padding:14px 20px;text-align:center;font-size:11px;color:#cbd5e1">',
    `<div>${escapeHtml(copy.refLabel)}: <bdi dir="ltr">${safeOrderRef}</bdi></div>`,
    `<div style="color:#94a3b8;margin-top:4px">${escapeHtml(copy.venueLine).replace(/055-507-1307/g, '<bdi dir="ltr">055-507-1307</bdi>').replace(/desk@simdream\.co\.il/g, '<bdi dir="ltr">desk@simdream.co.il</bdi>')}</div>`,
    '</td></tr></table></div>',
  ].join('');

  try {
    await sendSendgridMail({
      to: recipientEmail,
      from: configuredSenderEmail(),
      subject: copy.subject(amountIls),
      text,
      html,
      idempotencyKey: `wingman-gc:${orderRef}`,
    });
    return true;
  } catch (error) {
    console.error('Wingman gift card email delivery failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}
