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
  const isRu = input.language === 'ru';
  const safeCode = escapeHtml(code);
  const safeAmount = escapeHtml(amountIls);
  const safeOrderRef = escapeHtml(input.friendOrderId.trim());

  const subject = isRu
    ? `Ваша подарочная карта на ₪${amountIls} по программе «Ведомый» Клуба пилотов SimDream`
    : `Your ₪${amountIls} SimDream Crew Club Wingman Gift Card`;

  const greetingText = isRu
    ? `Здравствуйте${trimmedName ? `, ${trimmedName}` : ''}!`
    : trimmedName ? `Hi ${trimmedName},` : 'Hi Captain,';
  const greetingHtml = isRu
    ? `Здравствуйте${trimmedName ? `, ${escapeHtml(trimmedName)}` : ''}!`
    : trimmedName ? `Hi ${escapeHtml(trimmedName)},` : 'Hi Captain,';

  const text = (isRu
    ? [
        greetingText,
        '',
        'Ваш друг завершил полёт в SimDream! В благодарность от Клуба пилотов SimDream дарим вам подарочную карту по программе «Ведомый» (Wingman):',
        '',
        `Номинал подарочной карты: ₪${amountIls}`,
        `Код подарочной карты: ${code}`,
        '',
        'Карта не имеет срока действия — её можно применить на https://www.simdream.co.il/ru при бронировании вашего следующего полёта на тренажёре Boeing 737 MAX.',
        '',
        `Заказ: ${input.friendOrderId.trim()}`,
        'Лётный центр SimDream — https://www.simdream.co.il/ru',
      ]
    : [
        greetingText,
        '',
        'Your friend completed their SimDream flight! As a thank-you from the SimDream Crew Club, here is your Wingman Gift Card:',
        '',
        `Gift Card Value: ₪${amountIls}`,
        `Gift Card Code: ${code}`,
        '',
        'This gift card never expires and can be redeemed on simdream.co.il toward your next Boeing 737 MAX simulator session.',
        '',
        `Reference: ${input.friendOrderId.trim()}`,
        'SimDream Flight Ops — simdream.co.il',
      ]
  ).join('\n');

  const html = (isRu
    ? [
        '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5">',
        '<h1 style="font-size:20px;margin:0 0 12px;color:#0f172a">Клуб пилотов SimDream — награда по программе «Ведомый»</h1>',
        `<p>${greetingHtml}</p>`,
        `<p>Ваш друг завершил свой полёт в SimDream. Вот ваша подарочная карта Клуба пилотов SimDream номиналом <strong>₪${safeAmount}</strong> по программе «Ведомый» (Wingman):</p>`,
        '<div style="margin:20px 0;padding:16px 20px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;text-align:center">',
        '<div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#475569;margin-bottom:6px">Код подарочной карты</div>',
        `<div dir="ltr" style="font-size:22px;font-weight:700;letter-spacing:0.06em;color:#0f172a;font-family:monospace">${safeCode}</div>`,
        `<div style="font-size:14px;color:#334155;margin-top:6px">Номинал: ₪${safeAmount} · Бессрочно</div>`,
        '</div>',
        '<p>Примените этот код при оплате на <a href="https://www.simdream.co.il/ru" style="color:#136c91">simdream.co.il/ru</a> для вашего следующего полёта на тренажёре Boeing 737 MAX.</p>',
        `<p style="font-size:12px;color:#64748b;margin-top:24px">Заказ: ${safeOrderRef}</p>`,
        '</div>',
      ]
    : [
        '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5">',
        `<h1 style="font-size:20px;margin:0 0 12px;color:#0f172a">SimDream Crew Club — Wingman Reward</h1>`,
        `<p>${greetingHtml}</p>`,
        `<p>Your friend completed their flight with us. Here is your <strong>₪${safeAmount}</strong> SimDream Crew Club Wingman Gift Card:</p>`,
        '<div style="margin:20px 0;padding:16px 20px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;text-align:center">',
        '<div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#475569;margin-bottom:6px">Gift Card Code</div>',
        `<div style="font-size:22px;font-weight:700;letter-spacing:0.06em;color:#0f172a;font-family:monospace">${safeCode}</div>`,
        `<div style="font-size:14px;color:#334155;margin-top:6px">Value: ₪${safeAmount} · Never expires</div>`,
        '</div>',
        '<p>Redeem this code at checkout on <a href="https://simdream.co.il" style="color:#136c91">simdream.co.il</a> toward your next Boeing 737 MAX simulator flight.</p>',
        `<p style="font-size:12px;color:#64748b;margin-top:24px">Reference: ${safeOrderRef}</p>`,
        '</div>',
      ]
  ).join('');

  try {
    await sendSendgridMail({
      to: recipientEmail,
      from: configuredSenderEmail(),
      subject,
      text,
      html,
    });
    return true;
  } catch (error) {
    console.error('Wingman gift card email delivery failed', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}
