import 'server-only';

import { FACILITY_INFO } from '@/lib/config/facility-info';
import { resolvePublicSiteOrigin } from '@/lib/config/public-site-origin';
import type { Language } from '@/lib/i18n/languages';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { LEGAL_PATHS } from '@/lib/legal/anchors';
import {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_WINDOW_DAYS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
} from '@/lib/legal/policy-constants';
import { escapeHtml } from '@/lib/sendgrid-transport';

type StatutoryDisclosureKind = 'voucher' | 'gift_card';

interface DisclosureStrings {
  heading: string;
  sellerLine: string;
  termsLine: (validityYears: number) => string;
  channelsLead: string;
  rulesLabel: string;
  cancelLinkLabel: string;
}

const { companyRegistrationNumber: REG, legalNameEn, legalNameHe, address, contact } = FACILITY_INFO;

const DISCLOSURE_COPY: Readonly<Record<Language, DisclosureStrings>> = {
  he: {
    heading: 'מסמך גילוי נאות לעסקת מכר מרחוק (סעיף 14ג(ב) לחוק הגנת הצרכן)',
    sellerLine: `העוסק: ${legalNameHe} (ח.פ. ${REG}), ${address.streetHe}, ${address.cityHe}.`,
    termsLine: (years) =>
      `תוקף השובר: ${years} שנים. ביטול מחמת חרטה של שובר שלא מומש אפשרי בתוך ${REFUND_WINDOW_DAYS} ימים מהרכישה או מקבלת מסמך זה (המאוחר) בניכוי ${CANCELLATION_FEE_PERCENT}% או ₪${CANCELLATION_FEE_CAP_ILS} לפי הנמוך; בטיסת פנאי שנקבע לה מועד נדרשת הודעה מעל ${REFUND_LEISURE_MIN_NON_REST_DAYS} ימים שאינם ימי מנוחה לפני המועד. לאחר ${REFUND_WINDOW_DAYS} ימים השובר נשאר בתוקף ללא החזר כספי.`,
    channelsLead: 'דרכי ביטול (סעיף 4.21):',
    rulesLabel: 'תקנון וכללי ביטול',
    cancelLinkLabel: 'קישור ייעודי לביטול עסקה',
  },
  en: {
    heading: 'Statutory Distance-Selling Disclosure (§14C(b) Israeli Consumer Protection Law)',
    sellerLine: `Merchant: ${legalNameEn} (Reg. No. ${REG}), ${address.streetEn}, ${address.cityEn}.`,
    termsLine: (years) =>
      `Validity: ${years} years. An unredeemed voucher may be canceled within ${REFUND_WINDOW_DAYS} days of purchase or receipt of this notice (the later) minus the lower of ${CANCELLATION_FEE_PERCENT}% or ₪${CANCELLATION_FEE_CAP_ILS}; scheduled leisure flights require notice more than ${REFUND_LEISURE_MIN_NON_REST_DAYS} non-rest days before the session. Past ${REFUND_WINDOW_DAYS} days the voucher remains valid without cash refund.`,
    channelsLead: 'Cancellation channels (Clause 4.21):',
    rulesLabel: 'Terms & Cancellation Policy',
    cancelLinkLabel: 'Online Cancellation Link',
  },
  ru: {
    heading: 'Обязательное раскрытие информации при дистанционной покупке (§14C(b))',
    sellerLine: `Продавец: ${legalNameEn} (рег. № ${REG}), ${address.streetEn}, ${address.cityEn}.`,
    termsLine: (years) =>
      `Срок действия: ${years} лет. Неиспользованный сертификат можно отменить в течение ${REFUND_WINDOW_DAYS} дней с момента покупки или получения этого письма (позднейшее) с удержанием ${CANCELLATION_FEE_PERCENT}% или ₪${CANCELLATION_FEE_CAP_ILS} (меньшее); для назначенного полёта требуется уведомление более чем за ${REFUND_LEISURE_MIN_NON_REST_DAYS} рабочих дней.`,
    channelsLead: 'Способы отмены (п. 4.21):',
    rulesLabel: 'Правила и условия отмены',
    cancelLinkLabel: 'Ссылка для отмены сделки',
  },
  fr: {
    heading: 'Informations légales de vente à distance (§14C(b), loi israélienne)',
    sellerLine: `Vendeur : ${legalNameEn} (n° ${REG}), ${address.streetEn}, ${address.cityEn}.`,
    termsLine: (years) =>
      `Validité : ${years} ans. Un bon non utilisé peut être annulé sous ${REFUND_WINDOW_DAYS} jours à compter de l'achat ou de la réception de cet avis, moyennant ${CANCELLATION_FEE_PERCENT}% ou ₪${CANCELLATION_FEE_CAP_ILS} (le moindre) ; un vol loisir réservé exige plus de ${REFUND_LEISURE_MIN_NON_REST_DAYS} jours ouvrés de préavis.`,
    channelsLead: 'Canaux d’annulation (art. 4.21) :',
    rulesLabel: 'Conditions d’annulation',
    cancelLinkLabel: 'Lien d’annulation en ligne',
  },
  ar: {
    heading: 'وثيقة الإفصاح القانوني للبيع عن بُعد (البند 14C(b))',
    sellerLine: `التاجر: ${legalNameEn} (رقم التسجيل ${REG})، ${address.streetEn}، ${address.cityEn}.`,
    termsLine: (years) =>
      `الصلاحية: ${years} سنوات. يمكن إلغاء القسيمة غير المستخدمة خلال ${REFUND_WINDOW_DAYS} يوماً من الشراء أو استلام هذا الإشعار (الأحدث) بخصم ${CANCELLATION_FEE_PERCENT}% أو ₪${CANCELLATION_FEE_CAP_ILS} أيهما أقل؛ وتتطلب الرحلة الترفيهية المحجوزة إشعاراً قبل أكثر من ${REFUND_LEISURE_MIN_NON_REST_DAYS} أيام عمل.`,
    channelsLead: 'قنوات الإلغاء (البند 4.21):',
    rulesLabel: 'سياسة الإلغاء والشروط',
    cancelLinkLabel: 'رابط إلغاء المعاملة',
  },
  es: {
    heading: 'Divulgación legal de venta a distancia (§14C(b), Ley de Protección al Consumidor)',
    sellerLine: `Comerciante: ${legalNameEn} (Reg. N.º ${REG}), ${address.streetEn}, ${address.cityEn}.`,
    termsLine: (years) =>
      `Validez: ${years} años. Un bono sin canjear puede cancelarse en ${REFUND_WINDOW_DAYS} días desde la compra o recepción de este aviso (lo posterior) menos el menor entre ${CANCELLATION_FEE_PERCENT}% o ₪${CANCELLATION_FEE_CAP_ILS}; los vuelos recreativos agendados exigen más de ${REFUND_LEISURE_MIN_NON_REST_DAYS} días hábiles de aviso.`,
    channelsLead: 'Canales de cancelación (cláusula 4.21):',
    rulesLabel: 'Normas y cancelación',
    cancelLinkLabel: 'Enlace de cancelación',
  },
  de: {
    heading: 'Gesetzliche Fernabsatz-Pflichtangaben (§14C(b) Verbraucherschutzgesetz)',
    sellerLine: `Anbieter: ${legalNameEn} (Reg.-Nr. ${REG}), ${address.streetEn}, ${address.cityEn}.`,
    termsLine: (years) =>
      `Gültigkeit: ${years} Jahre. Ein ungenutzter Gutschein kann binnen ${REFUND_WINDOW_DAYS} Tagen ab Kauf oder Erhalt dieser Mitteilung abzüglich ${CANCELLATION_FEE_PERCENT}% bzw. maximal ₪${CANCELLATION_FEE_CAP_ILS} storniert werden; terminierte Freizeitflüge erfordern mehr als ${REFUND_LEISURE_MIN_NON_REST_DAYS} Werktage Vorlauf.`,
    channelsLead: 'Stornierungswege (Abschnitt 4.21):',
    rulesLabel: 'Stornierungsbedingungen',
    cancelLinkLabel: 'Online-Stornierungslink',
  },
};

/**
 * Renders the §14C(b) statutory disclosure footer (HTML + plain text) for buyer receipts
 * so the 14-day cancellation clock begins cleanly on Day 0 across all 7 locales.
 */
export function buildStatutoryDisclosureEmailBlock(
  locale: Language,
  kind: StatutoryDisclosureKind,
  siteOrigin?: string
): { text: string; html: string } {
  const copy = DISCLOSURE_COPY[locale] ?? DISCLOSURE_COPY.en;
  const dir = locale === 'he' || locale === 'ar' ? 'rtl' : 'ltr';
  const validityYears =
    kind === 'gift_card' ? MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS : SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS;
  const origin = resolvePublicSiteOrigin(siteOrigin);
  const rulesUrl = `${origin}${localizeInternalHref(LEGAL_PATHS.refunds, locale)}`;
  const cancelUrl = `${origin}${localizeInternalHref(LEGAL_PATHS.refundForm, locale)}`;
  const termsLine = copy.termsLine(validityYears);

  const text = [
    copy.heading,
    copy.sellerLine,
    termsLine,
    `${copy.channelsLead} ${contact.phoneDisplay} · ${contact.email} · ${copy.rulesLabel}: ${rulesUrl} · ${copy.cancelLinkLabel}: ${cancelUrl}`,
  ].join('\n');

  const html = [
    `<div dir="${dir}" style="margin-top:16px;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:11px;line-height:1.5;color:#475569">`,
    `<div style="font-weight:700;color:#334155;margin-bottom:4px">${escapeHtml(copy.heading)}</div>`,
    `<div>${escapeHtml(copy.sellerLine)}</div>`,
    `<div style="margin-top:4px">${escapeHtml(termsLine)}</div>`,
    `<div style="margin-top:6px">${escapeHtml(copy.channelsLead)} <span dir="ltr">${escapeHtml(contact.phoneDisplay)}</span> · <a href="mailto:${escapeHtml(contact.email)}" style="color:#0369a1" dir="ltr">${escapeHtml(contact.email)}</a> · <a href="${escapeHtml(rulesUrl)}" style="color:#0369a1">${escapeHtml(copy.rulesLabel)}</a> · <a href="${escapeHtml(cancelUrl)}" style="color:#0369a1">${escapeHtml(copy.cancelLinkLabel)}</a></div>`,
    '</div>',
  ].join('');

  return { text, html };
}
