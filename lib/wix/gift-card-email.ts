import 'server-only';

import { GIFT_CARD_DESIGNS, getGiftCardDesign, type GiftCardDesignId } from '@/lib/catalog/gift-card-designs';
import { isSecondaryWixLanguage, localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { Language } from '@/lib/i18n/languages';
import { buildStatutoryDisclosureEmailBlock } from '@/lib/legal/statutory-disclosure-email';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { configuredSenderEmail, escapeHtml, isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';
import { resolveGiftCertEmailCopy } from './gift-certificate-email-copy';

interface DigitalGiftCardEmailInput {
  code: string;
  amountIls: number;
  designId?: GiftCardDesignId;
  imageUrl?: string;
  expiresAtIso: string;
  recipientName: string;
  recipientEmail?: string;
  senderName: string;
  senderEmail?: string;
  personalMessage?: string;
  orderNumber?: string;
  orderId: string;
  language?: string;
  /** Skips recipient send when retrying only a failed direct-mode buyer receipt. */
  skipRecipient?: boolean;
  /** Skips direct-mode buyer receipt when it was already delivered. */
  skipBuyerReceipt?: boolean;
}

interface DigitalGiftCardEmailResult {
  recipientDelivered: boolean;
  senderDelivered: boolean;
}

interface DigitalGiftCardCopy {
  heading: string;
  headerSubline: string;
  balanceLabel: string;
  codeBoxLabel: string;
  validSuffix: string;
  ctaLabel: string;
  howToRedeemLead: string;
  howToRedeemTail: string;
  subjectDirect: (senderName: string, amountIls: number) => string;
  subjectSelf: (amountIls: number) => string;
  receiptSubject: (amountIls: number, recipientName: string) => string;
  receiptHeading: string;
  receiptSentPrefix: string;
  receiptCodeLabel: string;
}

const DIGITAL_GIFT_CARD_COPY: Readonly<Record<Language, DigitalGiftCardCopy>> = {
  en: {
    heading: 'Digital Gift Card',
    headerSubline: 'Flexible credit for 1:1 Boeing 737 MAX flights, PRO sessions & add-ons in Tel Aviv',
    balanceLabel: 'Gift card balance:',
    codeBoxLabel: 'Your Gift Card Code (Enter at Checkout)',
    validSuffix: '· Valid for 5 years',
    ctaLabel: 'Book & Redeem Your Flight →',
    howToRedeemLead: 'Choose any flight at',
    howToRedeemTail: 'and paste this code in the Gift Card box at checkout. Remaining balance stays on your card.',
    subjectDirect: (s, a) => `Your ₪${a} SimDream Gift Card from ${s}`,
    subjectSelf: (a) => `Your ₪${a} SimDream Digital Gift Card`,
    receiptSubject: (a, r) => `Confirmed: Your ₪${a} SimDream Gift Card was sent to ${r}`,
    receiptHeading: 'Gift Card Delivered',
    receiptSentPrefix: 'Your Digital Gift Card has been issued and sent to',
    receiptCodeLabel: 'Gift Card Code:',
  },
  he: {
    heading: 'גיפט קארד דיגיטלי',
    headerSubline: 'יתרה גמישה לטיסות בואינג 737 MAX, אימוני PRO ושדרוגים בתל אביב',
    balanceLabel: 'יתרת הכרטיס:',
    codeBoxLabel: 'קוד הגיפט קארד (הזינו בעמוד ההזמנה)',
    validSuffix: '· בתוקף ל-5 שנים',
    ctaLabel: 'תיאום ומימוש הטיסה ←',
    howToRedeemLead: 'בחרו כל חבילת טיסה בכתובת',
    howToRedeemTail: 'והזינו את הקוד בשדה כרטיס המתנה. יתרה שלא נוצלה נשארת שמורה בכרטיס.',
    subjectDirect: (s, a) => `גיפט קארד SimDream על סך ₪${a} מאת ${s}`,
    subjectSelf: (a) => `הגיפט קארד הדיגיטלי שלכם ב-SimDream (₪${a})`,
    receiptSubject: (a, r) => `אישור משלוח: גיפט קארד ע״ס ₪${a} נשלח אל ${r}`,
    receiptHeading: 'הגיפט קארד נשלח בהצלחה',
    receiptSentPrefix: 'הגיפט קארד הדיגיטלי הונפק ונשלח אל',
    receiptCodeLabel: 'קוד הכרטיס:',
  },
  ru: {
    heading: 'Подарочная карта SimDream',
    headerSubline: 'Свободный номинал на полёты Boeing 737 MAX, сессии PRO и опции в Тель-Авиве',
    balanceLabel: 'Номинал карты:',
    codeBoxLabel: 'Код подарочной карты (введите при записи)',
    validSuffix: '· Действительна 5 лет',
    ctaLabel: 'Выбрать дату полёта →',
    howToRedeemLead: 'Выберите любую программу на',
    howToRedeemTail: 'и введите этот код в поле подарочной карты при оформлении. Остаток сохраняется на счёте.',
    subjectDirect: (s, a) => `Подарочная карта SimDream на ₪${a} · ${s}`,
    subjectSelf: (a) => `Ваша подарочная карта SimDream на ₪${a}`,
    receiptSubject: (a, r) => `Подарок доставлен: карта SimDream на ₪${a} · ${r}`,
    receiptHeading: 'Подарочная карта доставлена',
    receiptSentPrefix: 'Ваша подарочная карта выпущена и отправлена. Получатель:',
    receiptCodeLabel: 'Код карты:',
  },
  fr: {
    heading: 'Carte cadeau numérique',
    headerSubline: 'Crédit flexible pour les vols Boeing 737 MAX, sessions PRO et options à Tel-Aviv',
    balanceLabel: 'Solde de la carte :',
    codeBoxLabel: 'Code de votre carte cadeau (à saisir lors de la réservation)',
    validSuffix: '· Valable 5 ans',
    ctaLabel: 'Réserver votre vol →',
    howToRedeemLead: 'Choisissez votre vol sur',
    howToRedeemTail: 'et saisissez ce code dans le champ carte cadeau. Tout solde restant reste disponible.',
    subjectDirect: (s, a) => `Votre carte cadeau SimDream de ₪${a} de la part de ${s}`,
    subjectSelf: (a) => `Votre carte cadeau numérique SimDream (₪${a})`,
    receiptSubject: (a, r) => `Confirmé : votre carte cadeau SimDream de ₪${a} a été envoyée à ${r}`,
    receiptHeading: 'Carte cadeau envoyée',
    receiptSentPrefix: 'Votre carte cadeau numérique a été émise et envoyée à',
    receiptCodeLabel: 'Code de la carte :',
  },
  ar: {
    heading: 'بطاقة هدية رقمية',
    headerSubline: 'رصيد مرن لرحلات بوينغ 737 MAX وجلسات PRO والإضافات في تل أبيب',
    balanceLabel: 'رصيد البطاقة:',
    codeBoxLabel: 'رمز بطاقة الهدية (أدخله عند الحجز)',
    validSuffix: '· صالحة لمدة 5 سنوات',
    ctaLabel: 'احجز واستخدم بطاقتك ←',
    howToRedeemLead: 'اختر أي رحلة عبر',
    howToRedeemTail: 'وأدخل الرمز في خانة بطاقة الهدية عند الدفع. يبقى الرصيد المتبقي محفوظاً في بطاقتك.',
    subjectDirect: (s, a) => `بطاقة هدية SimDream بقيمة ₪${a} من ${s}`,
    subjectSelf: (a) => `بطاقة هدية SimDream الرقمية الخاصة بك (₪${a})`,
    receiptSubject: (a, r) => `تم التأكيد: إرسال بطاقة SimDream بقيمة ₪${a} إلى ${r}`,
    receiptHeading: 'تم تسليم بطاقة الهدية',
    receiptSentPrefix: 'تم إصدار بطاقة الهدية الرقمية وإرسالها إلى',
    receiptCodeLabel: 'رمز البطاقة:',
  },
  es: {
    heading: 'Tarjeta regalo digital',
    headerSubline: 'Saldo flexible para vuelos Boeing 737 MAX, sesiones PRO y extras en Tel Aviv',
    balanceLabel: 'Saldo de la tarjeta:',
    codeBoxLabel: 'Código de tu tarjeta regalo (ingrésalo al reservar)',
    validSuffix: '· Válida por 5 años',
    ctaLabel: 'Reservar y canjear vuelo →',
    howToRedeemLead: 'Elige cualquier vuelo en',
    howToRedeemTail: 'e introduce este código en el campo de tarjeta regalo. El saldo restante sigue disponible.',
    subjectDirect: (s, a) => `Tu tarjeta regalo SimDream de ₪${a} de ${s}`,
    subjectSelf: (a) => `Tu tarjeta regalo digital de SimDream (₪${a})`,
    receiptSubject: (a, r) => `Confirmado: tu tarjeta SimDream de ₪${a} se envió a ${r}`,
    receiptHeading: 'Tarjeta regalo entregada',
    receiptSentPrefix: 'Tu tarjeta regalo digital se ha emitido y enviado a',
    receiptCodeLabel: 'Código de la tarjeta:',
  },
  de: {
    heading: 'Digitale Geschenkkarte',
    headerSubline: 'Flexibles Guthaben für Boeing-737-MAX-Flüge, PRO-Sessions & Extras in Tel Aviv',
    balanceLabel: 'Guthaben:',
    codeBoxLabel: 'Ihr Geschenkkartencode (beim Buchen eingeben)',
    validSuffix: '· 5 Jahre gültig',
    ctaLabel: 'Flug buchen & einlösen →',
    howToRedeemLead: 'Wählen Sie einen Flug auf',
    howToRedeemTail: 'und geben Sie diesen Code im Geschenkkartenfeld ein. Restguthaben bleibt erhalten.',
    subjectDirect: (s, a) => `Ihre SimDream-Geschenkkarte über ₪${a} von ${s}`,
    subjectSelf: (a) => `Ihre digitale SimDream-Geschenkkarte (₪${a})`,
    receiptSubject: (a, r) => `Bestätigt: Ihre SimDream-Geschenkkarte über ₪${a} wurde an ${r} gesendet`,
    receiptHeading: 'Geschenkkarte zugestellt',
    receiptSentPrefix: 'Ihre digitale Geschenkkarte wurde ausgestellt und gesendet an',
    receiptCodeLabel: 'Kartencode:',
  },
};

const SITE_BASE_URL = 'https://www.simdream.co.il';

function resolveCardImageUrl(designId?: GiftCardDesignId, orderImageUrl?: string): string {
  const trimmedOrderUrl = orderImageUrl?.trim();
  if (trimmedOrderUrl) {
    try {
      const parsed = new URL(trimmedOrderUrl);
      if (parsed.protocol === 'https:' && parsed.hostname === 'static.wixstatic.com') {
        return trimmedOrderUrl;
      }
    } catch {
      // Fallback to canonical design image below.
    }
  }
  const design = getGiftCardDesign(designId) ?? GIFT_CARD_DESIGNS[0];
  return `https://static.wixstatic.com/media/${design.wixMediaId}`;
}

function formatExpiryDate(expiresAtIso: string): string {
  const parsed = Date.parse(expiresAtIso);
  if (!Number.isFinite(parsed)) return expiresAtIso.slice(0, 10);
  return israelToday(new Date(parsed));
}

/**
 * Sends the localized designed Digital Gift Card email via SendGrid containing the chosen
 * card artwork, unmasked redemption code, personal message, and 1-click `/book` link.
 * In direct mode (recipient != sender), also delivers a confirmation receipt to the buyer.
 * Never logs gift card codes or email addresses.
 */
export async function sendDigitalGiftCardEmails(
  input: DigitalGiftCardEmailInput
): Promise<DigitalGiftCardEmailResult> {
  if (!isSendgridConfiguredNow()) {
    return { recipientDelivered: false, senderDelivered: false };
  }
  const code = input.code.trim();
  const recipientEmail = input.recipientEmail?.trim() || '';
  const senderEmail = input.senderEmail?.trim() || '';
  const isDirectToRecipient =
    Boolean(recipientEmail) && recipientEmail.toLowerCase() !== senderEmail.toLowerCase();
  const targetEmail = isDirectToRecipient ? recipientEmail : senderEmail || recipientEmail;
  if (!code || !targetEmail) {
    return { recipientDelivered: false, senderDelivered: false };
  }

  const normalizedLang = input.language?.trim().toLowerCase();
  const locale: Language = isSecondaryWixLanguage(normalizedLang) ? normalizedLang : 'he';
  const shared = resolveGiftCertEmailCopy(locale);
  const disclosure = buildStatutoryDisclosureEmailBlock(locale, 'gift_card');
  const copy = DIGITAL_GIFT_CARD_COPY[locale] ?? DIGITAL_GIFT_CARD_COPY.en;
  const amount = Math.round(input.amountIls);
  const expiryLabel = formatExpiryDate(input.expiresAtIso);
  const recipientName = input.recipientName.trim() || shared.defaultRecipient;
  const senderName = input.senderName.trim() || shared.defaultSender;
  const orderRef = input.orderNumber?.trim() || input.orderId.trim();
  const bookUrl = `${SITE_BASE_URL}${localizeInternalHref('/book', locale)}`;
  const displayBookUrl = `simdream.co.il${localizeInternalHref('/book', locale)}`;
  const cardImageUrl = resolveCardImageUrl(input.designId, input.imageUrl);
  const quoteBorderSide = shared.dir === 'rtl' ? 'border-right' : 'border-left';

  const safeRecipient = escapeHtml(recipientName);
  const safeSender = escapeHtml(senderName);
  const safeCode = escapeHtml(code);
  const safeExpiry = escapeHtml(expiryLabel);
  const safeOrderRef = escapeHtml(orderRef);
  const safeBookUrl = escapeHtml(bookUrl);
  const safeImageUrl = escapeHtml(cardImageUrl);
  const safeMessage = input.personalMessage?.trim() ? escapeHtml(input.personalMessage.trim()) : '';

  const subject = isDirectToRecipient ? copy.subjectDirect(senderName, amount) : copy.subjectSelf(amount);
  const text = [
    `${copy.heading} — ₪${amount}`,
    '',
    `${shared.passengerLabel} ${recipientName}`,
    `${shared.giftFromLabel} ${senderName}`,
    ...(input.personalMessage?.trim()
      ? ['', `${shared.textQuoteOpen}${input.personalMessage.trim()}${shared.textQuoteClose}`]
      : []),
    '',
    `${copy.receiptCodeLabel} ${code}`,
    `${copy.balanceLabel} ₪${amount}`,
    `${shared.receiptValidLabel} ${expiryLabel} (${copy.validSuffix.replace(/^·\s*/, '')})`,
    '',
    `${copy.ctaLabel} ${bookUrl}`,
    '',
    `${shared.orderRefLabel} ${orderRef}`,
    shared.venueFooter,
    ...(!isDirectToRecipient ? ['', disclosure.text] : []),
  ].join('\n');

  const html = [
    `<div dir="${shared.dir}" style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#0f172a;line-height:1.55">`,
    '<div style="background:#0f172a;color:#ffffff;padding:24px;border-radius:14px 14px 0 0">',
    `<div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#38bdf8;font-weight:700">${escapeHtml(shared.headerKicker)}</div>`,
    `<h1 style="font-size:22px;margin:8px 0 4px;color:#ffffff">${escapeHtml(copy.heading)} — <span dir="ltr">₪${amount}</span></h1>`,
    `<div style="font-size:13px;color:#cbd5e1">${escapeHtml(copy.headerSubline)}</div>`,
    '</div>',
    '<div style="border:1px solid #cbd5e1;border-top:none;border-radius:0 0 14px 14px;padding:24px;background:#ffffff">',
    `<div style="margin:0 0 18px;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0"><img src="${safeImageUrl}" alt="${escapeHtml(copy.heading)}" width="570" style="display:block;width:100%;height:auto;border:0" /></div>`,
    `<p style="margin:0 0 8px"><strong>${escapeHtml(shared.passengerLabel)}</strong> ${safeRecipient}<br/><strong>${escapeHtml(shared.giftFromLabel)}</strong> ${safeSender}</p>`,
    ...(safeMessage
      ? [`<blockquote style="margin:14px 0;padding:12px 16px;background:#f8fafc;${quoteBorderSide}:3px solid #0284c7;color:#334155;font-style:normal">${shared.quoteOpen}${safeMessage}${shared.quoteClose}</blockquote>`]
      : []),
    '<div style="margin:20px 0;padding:18px 20px;background:#f0f9ff;border:1px solid #7dd3fc;border-radius:10px;text-align:center">',
    `<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#0369a1;font-weight:700;margin-bottom:6px">${escapeHtml(copy.codeBoxLabel)}</div>`,
    `<div dir="ltr" style="font-size:24px;font-weight:800;letter-spacing:0.08em;color:#0f172a;font-family:monospace">${safeCode}</div>`,
    `<div style="font-size:14px;color:#0f172a;margin-top:8px">${escapeHtml(copy.balanceLabel)} <strong dir="ltr">₪${amount}</strong></div>`,
    `<div style="font-size:12px;color:#475569;margin-top:4px">${escapeHtml(shared.validUntilPrefix)} <strong dir="ltr">${safeExpiry}</strong> ${escapeHtml(copy.validSuffix)}</div>`,
    '</div>',
    `<div style="text-align:center;margin:22px 0"><a href="${safeBookUrl}" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 26px;border-radius:999px">${escapeHtml(copy.ctaLabel)}</a></div>`,
    `<p style="font-size:13px;color:#475569">${escapeHtml(copy.howToRedeemLead)} <a href="${safeBookUrl}" style="color:#0369a1" dir="ltr">${displayBookUrl}</a> ${escapeHtml(copy.howToRedeemTail)}</p>`,
    `<p style="font-size:11px;color:#64748b;margin-top:20px">${escapeHtml(shared.orderRefLabel)} <span dir="ltr">${safeOrderRef}</span> · ${escapeHtml(shared.venueFooter)}</p>`,
    ...(!isDirectToRecipient ? [disclosure.html] : []),
    '</div>',
    '</div>',
  ].join('');

  let recipientDelivered = false;
  let senderDelivered = false;
  if (!input.skipRecipient) {
    try {
      await sendSendgridMail({
        to: targetEmail,
        from: configuredSenderEmail(),
        subject,
        text,
        html,
        idempotencyKey: `giftcard-pass:${input.orderId}:${code}`,
      });
      if (isDirectToRecipient) recipientDelivered = true;
      else senderDelivered = true;
    } catch (error) {
      console.error('Digital gift card email failed', error instanceof Error ? error.name : 'unknown');
    }
  }

  if (isDirectToRecipient && !input.skipBuyerReceipt && (recipientDelivered || input.skipRecipient) && senderEmail) {
    const receiptSubject = copy.receiptSubject(amount, recipientName);
    const receiptText = [
      shared.receiptHi(senderName),
      '',
      `${copy.receiptSentPrefix} ${recipientName} (₪${amount}).`,
      `${copy.receiptCodeLabel} ${code}`,
      `${shared.receiptValidLabel} ${expiryLabel}`,
      `${shared.orderRefLabel} ${orderRef}`,
      '',
      shared.venueFooter,
      '',
      disclosure.text,
    ].join('\n');
    const receiptHtml = [
      `<div dir="${shared.dir}" style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;color:#0f172a;line-height:1.5">`,
      `<h1 style="font-size:19px;margin:0 0 12px">${escapeHtml(copy.receiptHeading)}</h1>`,
      `<p>${escapeHtml(shared.receiptHi(senderName))}</p>`,
      `<p>${escapeHtml(copy.receiptSentPrefix)} <strong>${safeRecipient}</strong> (<strong dir="ltr">₪${amount}</strong>).</p>`,
      `<p><strong>${escapeHtml(copy.receiptCodeLabel)}</strong> <code dir="ltr" style="font-family:monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px">${safeCode}</code><br/><strong>${escapeHtml(shared.receiptValidLabel)}</strong> <span dir="ltr">${safeExpiry}</span><br/><strong>${escapeHtml(shared.orderRefLabel)}</strong> <span dir="ltr">${safeOrderRef}</span></p>`,
      `<p style="font-size:11px;color:#64748b;margin-top:16px">${escapeHtml(shared.venueFooter)}</p>`,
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
        idempotencyKey: `giftcard-receipt:${input.orderId}:${code}`,
      });
      senderDelivered = true;
    } catch (error) {
      console.error('Digital gift card buyer receipt email failed', error instanceof Error ? error.name : 'unknown');
    }
  }

  return { recipientDelivered, senderDelivered };
}
