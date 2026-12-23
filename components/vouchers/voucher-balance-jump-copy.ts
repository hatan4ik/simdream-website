import type { Language } from '@/lib/i18n/languages';

/** Concise 7-locale top-of-page jump link label for `/gifts` balance check & redemption drawer. */
export const VOUCHER_BALANCE_JUMP_COPY: Readonly<Record<Language, string>> = {
  he: 'כבר יש לכם קוד מתנה? בדיקת יתרה או מימוש ↓',
  en: 'Already have a gift code? Check balance or redeem ↓',
  ru: 'Уже есть подарочный код? Проверить баланс или активировать ↓',
  fr: 'Vous avez déjà un code cadeau ? Vérifier le solde ou utiliser ↓',
  ar: 'هل لديك رمز هدية بالفعل؟ تحقّق من الرصيد أو استبدله ↓',
  es: '¿Ya tienes un código de regalo? Consultar saldo o canjear ↓',
  de: 'Schon einen Gutscheincode? Guthaben prüfen oder einlösen ↓',
};
