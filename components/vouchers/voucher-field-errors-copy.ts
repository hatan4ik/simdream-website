import type { Language } from '@/lib/i18n/languages';

export interface VoucherFieldErrorsCopy {
  senderNameRequired: string;
  senderEmailInvalid: string;
  senderPhoneInvalid: string;
}

/** Inline localized validation messages for `/gifts` buyer contact inputs (`aria-invalid` + `aria-describedby`). */
export const VOUCHER_FIELD_ERRORS_COPY: Readonly<Record<Language, VoucherFieldErrorsCopy>> = {
  he: {
    senderNameRequired: 'יש להזין את שמכם המלא.',
    senderEmailInvalid: 'יש להזין כתובת דוא״ל תקינה.',
    senderPhoneInvalid: 'יש להזין מספר טלפון תקין ליצירת קשר.',
  },
  en: {
    senderNameRequired: 'Enter your full name.',
    senderEmailInvalid: 'Enter a valid email address.',
    senderPhoneInvalid: 'Enter a valid phone number.',
  },
  ru: {
    senderNameRequired: 'Укажите ваше имя и фамилию.',
    senderEmailInvalid: 'Проверьте адрес email — он выглядит некорректным.',
    senderPhoneInvalid: 'Укажите корректный номер телефона.',
  },
  fr: {
    senderNameRequired: 'Saisissez votre nom complet.',
    senderEmailInvalid: 'Saisissez une adresse email valide.',
    senderPhoneInvalid: 'Saisissez un numéro de téléphone valide.',
  },
  ar: {
    senderNameRequired: 'يرجى إدخال الاسم الكامل.',
    senderEmailInvalid: 'يرجى إدخال بريد إلكتروني صحيح.',
    senderPhoneInvalid: 'يرجى إدخال رقم هاتف صحيح.',
  },
  es: {
    senderNameRequired: 'Introduce tu nombre completo.',
    senderEmailInvalid: 'Introduce una dirección de correo válida.',
    senderPhoneInvalid: 'Introduce un número de teléfono válido.',
  },
  de: {
    senderNameRequired: 'Bitte geben Sie Ihren vollständigen Namen ein.',
    senderEmailInvalid: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
    senderPhoneInvalid: 'Bitte geben Sie eine gültige Telefonnummer ein.',
  },
};

export type SenderFieldErrorKey = 'senderName' | 'senderEmail' | 'senderPhone';

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateVoucherSenderName(value: string): boolean {
  return value.trim().length > 0;
}

export function validateVoucherSenderEmail(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 254 && SIMPLE_EMAIL_RE.test(trimmed);
}

export function validateVoucherSenderPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}
