import 'server-only';

import type { Language } from '@/lib/i18n/languages';
import { configuredSenderEmail, escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';

interface WingmanGiftCardEmailInput {
  recipientEmail: string;
  recipientName?: string;
  code: string;
  amountIls: number;
  friendOrderId: string;
  language?: Language;
}

interface WingmanEmailCopy {
  subject: (amountIls: number) => string;
  greeting: (name: string | undefined) => string;
  heading: string;
  introText: string;
  introHtml: (safeAmount: string) => string;
  valueLabel: string;
  codeLabel: string;
  valueSummary: (safeAmount: string) => string;
  redeemText: string;
  redeemHtml: string;
  refLabel: string;
  footerText: string;
  codeDirAttr: string;
}

const WINGMAN_EMAIL_COPY: Record<'en' | 'ru', WingmanEmailCopy> = {
  en: {
    subject: (amountIls) => `Your ₪${amountIls} SimDream Crew Club Wingman Gift Card`,
    greeting: (name) => (name ? `Hi ${name},` : 'Hi Captain,'),
    heading: 'SimDream Crew Club — Wingman Reward',
    introText: 'Your friend completed their SimDream flight! As a thank-you from the SimDream Crew Club, here is your Wingman Gift Card:',
    introHtml: (safeAmount) => `Your friend completed their flight with us. Here is your <strong>₪${safeAmount}</strong> SimDream Crew Club Wingman Gift Card:`,
    valueLabel: 'Gift Card Value',
    codeLabel: 'Gift Card Code',
    valueSummary: (safeAmount) => `Value: ₪${safeAmount} · Never expires`,
    redeemText: 'This gift card never expires and can be redeemed on simdream.co.il toward your next Boeing 737 MAX simulator session.',
    redeemHtml: 'Redeem this code at checkout on <a href="https://simdream.co.il" style="color:#136c91">simdream.co.il</a> toward your next Boeing 737 MAX simulator flight.',
    refLabel: 'Reference',
    footerText: 'SimDream Flight Ops — simdream.co.il',
    codeDirAttr: '',
  },
  ru: {
    subject: (amountIls) => `Ваша подарочная карта на ₪${amountIls} по программе «Ведомый» Клуба пилотов SimDream`,
    greeting: (name) => `Здравствуйте${name ? `, ${name}` : ''}!`,
    heading: 'Клуб пилотов SimDream — награда по программе «Ведомый»',
    introText: 'Ваш друг завершил полёт в SimDream! В благодарность от Клуба пилотов SimDream дарим вам подарочную карту по программе «Ведомый» (Wingman):',
    introHtml: (safeAmount) => `Ваш друг завершил свой полёт в SimDream. Вот ваша подарочная карта Клуба пилотов SimDream номиналом <strong>₪${safeAmount}</strong> по программе «Ведомый» (Wingman):`,
    valueLabel: 'Номинал подарочной карты',
    codeLabel: 'Код подарочной карты',
    valueSummary: (safeAmount) => `Номинал: ₪${safeAmount} · Бессрочно`,
    redeemText: 'Карта не имеет срока действия — её можно применить на https://www.simdream.co.il/ru при бронировании вашего следующего полёта на тренажёре Boeing 737 MAX.',
    redeemHtml: 'Примените этот код при оплате на <a href="https://www.simdream.co.il/ru" style="color:#136c91">simdream.co.il/ru</a> для вашего следующего полёта на тренажёре Boeing 737 MAX.',
    refLabel: 'Заказ',
    footerText: 'Лётный центр SimDream — https://www.simdream.co.il/ru',
    codeDirAttr: ' dir="ltr"',
  },
};

/**
 * Delivers a transactional email containing a newly minted SimDream Crew Club
 * Wingman Gift Card code. Best-effort: returns `false` when SendGrid is
 * unconfigured or delivery fails, and never logs the code or recipient email.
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
  const copy = WINGMAN_EMAIL_COPY[input.language === 'ru' ? 'ru' : 'en'];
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
    copy.redeemText,
    '',
    `${copy.refLabel}: ${orderRef}`,
    copy.footerText,
  ].join('\n');

  const html = [
    '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5">',
    `<h1 style="font-size:20px;margin:0 0 12px;color:#0f172a">${copy.heading}</h1>`,
    `<p>${copy.greeting(trimmedName ? escapeHtml(trimmedName) : undefined)}</p>`,
    `<p>${copy.introHtml(safeAmount)}</p>`,
    '<div style="margin:20px 0;padding:16px 20px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;text-align:center">',
    `<div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#475569;margin-bottom:6px">${copy.codeLabel}</div>`,
    `<div${copy.codeDirAttr} style="font-size:22px;font-weight:700;letter-spacing:0.06em;color:#0f172a;font-family:monospace">${safeCode}</div>`,
    `<div style="font-size:14px;color:#334155;margin-top:6px">${copy.valueSummary(safeAmount)}</div>`,
    '</div>',
    `<p>${copy.redeemHtml}</p>`,
    `<p style="font-size:12px;color:#64748b;margin-top:24px">${copy.refLabel}: ${safeOrderRef}</p>`,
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
