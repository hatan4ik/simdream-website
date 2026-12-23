import type { Language } from '@/lib/i18n/languages';

export interface VoucherDeliveryCopy {
  recipientEmailDirectLabel: string;
  recipientEmailDirectHint: string;
  recipientEmailRequiredError: string;
  recipientEmailInvalidError: string;
  senderOnlyHint: string;
  senderOnlyHintWithEmailPrefix: string;
}

export const VOUCHER_DELIVERY_COPY: Readonly<Record<Language, VoucherDeliveryCopy>> = {
  he: {
    recipientEmailDirectLabel: 'דוא״ל מקבל המתנה *',
    recipientEmailDirectHint: 'נשלח אוטומטית ישירות למקבל המתנה עם עותק אליכם לאחר התשלום.',
    recipientEmailRequiredError: 'יש להזין כתובת דוא״ל תקינה של מקבל המתנה למשלוח ישיר.',
    recipientEmailInvalidError: 'כתובת הדוא״ל של מקבל המתנה אינה תקינה.',
    senderOnlyHint: 'השובר יישלח רק לכתובת הדוא״ל שלכם להדפסה או לשיתוף אישי. לא יישלח מייל למקבל המתנה.',
    senderOnlyHintWithEmailPrefix: 'יישלח רק אל ',
  },
  en: {
    recipientEmailDirectLabel: 'Recipient Email *',
    recipientEmailDirectHint: 'Sent directly to the recipient with a copy to you once payment completes.',
    recipientEmailRequiredError: 'Enter the recipient’s email address for direct delivery.',
    recipientEmailInvalidError: 'Enter a valid recipient email address.',
    senderOnlyHint: 'Your gift will be emailed only to you so you can print or share it personally. Nothing is sent to the recipient.',
    senderOnlyHintWithEmailPrefix: 'Sent only to ',
  },
  ru: {
    recipientEmailDirectLabel: 'Email получателя *',
    recipientEmailDirectHint: 'Подарок автоматически отправится получателю, а копия придёт вам после оплаты.',
    recipientEmailRequiredError: 'Укажите email получателя для прямой отправки.',
    recipientEmailInvalidError: 'Проверьте адрес email получателя — он выглядит некорректным.',
    senderOnlyHint: 'Подарок придёт только на ваш email, чтобы вы могли распечатать или передать его лично. Получателю ничего не отправится.',
    senderOnlyHintWithEmailPrefix: 'Отправится только на ',
  },
  fr: {
    recipientEmailDirectLabel: 'Email du bénéficiaire *',
    recipientEmailDirectHint: 'Envoyé directement au bénéficiaire avec une copie pour vous dès confirmation du paiement.',
    recipientEmailRequiredError: 'Saisissez l’adresse email du bénéficiaire pour l’envoi direct.',
    recipientEmailInvalidError: 'Saisissez une adresse email de bénéficiaire valide.',
    senderOnlyHint: 'Le cadeau sera envoyé uniquement à votre adresse email pour impression ou partage personnel. Rien n’est envoyé au bénéficiaire.',
    senderOnlyHintWithEmailPrefix: 'Envoyé uniquement à ',
  },
  ar: {
    recipientEmailDirectLabel: 'البريد الإلكتروني للمستلم *',
    recipientEmailDirectHint: 'يُرسل تلقائياً إلى المستلم مباشرة مع نسخة إليك بعد إتمام الدفع.',
    recipientEmailRequiredError: 'يرجى إدخال البريد الإلكتروني للمستلم للإرسال المباشر.',
    recipientEmailInvalidError: 'يرجى إدخال بريد إلكتروني صحيح للمستلم.',
    senderOnlyHint: 'ستُرسل الهدية إلى بريدك الإلكتروني فقط لتتمكن من طباعتها أو مشاركتها بنفسك. لن يُرسل شيء للمستلم.',
    senderOnlyHintWithEmailPrefix: 'تُرسل فقط إلى ',
  },
  es: {
    recipientEmailDirectLabel: 'Correo del destinatario *',
    recipientEmailDirectHint: 'Se envía directamente al destinatario con copia para ti al completarse el pago.',
    recipientEmailRequiredError: 'Introduce el correo del destinatario para la entrega directa.',
    recipientEmailInvalidError: 'Introduce un correo válido del destinatario.',
    senderOnlyHint: 'El regalo se enviará solo a tu correo para que puedas imprimirlo o compartirlo en persona. No se enviará nada al destinatario.',
    senderOnlyHintWithEmailPrefix: 'Se enviará solo a ',
  },
  de: {
    recipientEmailDirectLabel: 'E-Mail des Empfängers *',
    recipientEmailDirectHint: 'Wird nach Zahlungsabschluss direkt an die beschenkte Person sowie in Kopie an Sie gesendet.',
    recipientEmailRequiredError: 'Bitte geben Sie die E-Mail-Adresse des Empfängers für den direkten Versand ein.',
    recipientEmailInvalidError: 'Bitte geben Sie eine gültige E-Mail-Adresse des Empfängers ein.',
    senderOnlyHint: 'Das Geschenk wird ausschließlich an Ihre E-Mail-Adresse gesendet, damit Sie es selbst drucken oder teilen können.',
    senderOnlyHintWithEmailPrefix: 'Wird nur gesendet an ',
  },
};

export type VoucherRecipientEmailError = 'required' | 'invalid' | null;

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates the recipient email strictly for direct delivery. In sender-only (`print`) mode,
 * the recipient address is intentionally cleared and never blocks checkout.
 */
export function validateVoucherRecipientEmail(
  deliveryMethod: 'direct' | 'print',
  email: string
): VoucherRecipientEmailError {
  if (deliveryMethod === 'print') return null;
  const trimmed = email.trim();
  if (!trimmed) return 'required';
  if (trimmed.length > 254 || !SIMPLE_EMAIL_RE.test(trimmed)) return 'invalid';
  return null;
}
