import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';

export interface ConverterShortLabels {
  ptsUnit: string;
  checkoutValueHint: string;
  flightVoucherCta: string;
  planVoucherCta: string;
  friendGiftCardCta: string;
}

/**
 * Lightweight 7-locale unit and voucher converter labels kept separate from the
 * 25 KB `points-guide-copy.ts` module so `/book`, `/dashboard`, and `/crew-club`
 * client chunks stay lean.
 */
export const CONVERTER_SHORT_LABELS: LocalizedRecord<ConverterShortLabels> = {
  en: {
    ptsUnit: 'pts',
    checkoutValueHint: '≈ ₪{ils} at checkout',
    flightVoucherCta: 'Flight Voucher: {pts} → ₪{ils}',
    planVoucherCta: 'Flight Track Voucher: {pts} → ₪{ils}',
    friendGiftCardCta: 'Send ₪200 Friend Gift Card ({pts})',
  },
  he: {
    ptsUnit: 'נק׳',
    checkoutValueHint: '≈ ₪{ils} בהזמנה ישירה',
    flightVoucherCta: 'שובר טיסה: {pts} → ₪{ils}',
    planVoucherCta: 'שובר מסלול טיסה: {pts} → ₪{ils}',
    friendGiftCardCta: 'כרטיס מתנה לחבר ב-₪200 ({pts})',
  },
  ru: {
    ptsUnit: 'б.',
    checkoutValueHint: '≈ ₪{ils} при бронировании',
    flightVoucherCta: 'Ваучер на полёт: {pts} → ₪{ils}',
    planVoucherCta: 'Ваучер на абонемент: {pts} → ₪{ils}',
    friendGiftCardCta: 'Карта другу на ₪200 ({pts})',
  },
  fr: {
    ptsUnit: 'pts',
    checkoutValueHint: '≈ ₪{ils} à la réservation',
    flightVoucherCta: 'Bon de vol : {pts} → ₪{ils}',
    planVoucherCta: 'Bon parcours : {pts} → ₪{ils}',
    friendGiftCardCta: 'Carte cadeau proche ₪200 ({pts})',
  },
  ar: {
    ptsUnit: 'نقطة',
    checkoutValueHint: '≈ ₪{ils} عند الحجز',
    flightVoucherCta: 'قسيمة رحلة: {pts} → ₪{ils}',
    planVoucherCta: 'قسيمة مسار: {pts} → ₪{ils}',
    friendGiftCardCta: 'بطاقة هدية لصديق ₪200 ({pts})',
  },
  es: {
    ptsUnit: 'pts',
    checkoutValueHint: '≈ ₪{ils} al reservar',
    flightVoucherCta: 'Bono de vuelo: {pts} → ₪{ils}',
    planVoucherCta: 'Bono de recorrido: {pts} → ₪{ils}',
    friendGiftCardCta: 'Tarjeta regalo amigo ₪200 ({pts})',
  },
  de: {
    ptsUnit: 'Pkt.',
    checkoutValueHint: '≈ ₪{ils} beim Buchen',
    flightVoucherCta: 'Flugvoucher: {pts} → ₪{ils}',
    planVoucherCta: 'Flugpaket-Voucher: {pts} → ₪{ils}',
    friendGiftCardCta: '₪200 Freunde-Geschenkkarte ({pts})',
  },
};

export function getConverterShortLabels(language: SupportedLanguage): ConverterShortLabels {
  return CONVERTER_SHORT_LABELS[language] ?? CONVERTER_SHORT_LABELS.en;
}

export function getPtsUnit(language: SupportedLanguage): string {
  return getConverterShortLabels(language).ptsUnit;
}
