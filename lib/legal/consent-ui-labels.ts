import type { LegalLanguage } from './types';

interface ConsentUiLabels {
  /** Compact toggle label for the collapsible mandatory summary paragraph. */
  summaryToggle: string;
  /** Single-line micro-anchor shown on session checkouts when the full summary is collapsed. */
  bookingMetaHint: string;
  /** Single-line micro-anchor shown on undated gift checkouts when the full summary is collapsed. */
  giftMetaHint: string;
  /** Single-line micro-note shown beside the optional filming toggle. */
  optionalNote: string;
}

/**
 * Presentation-only labels for the slim expandable checkout consent disclosures.
 * Kept separate from `CONSENT_COPY` so legally pinned wording & `CONSENT_VERSION` stay unchanged.
 */
export const CONSENT_UI_LABELS: Record<LegalLanguage, ConsentUiLabels> = {
  en: {
    summaryToggle: 'Cancellation & safety summary',
    bookingMetaHint: '18+ · 3DoF motion · Statutory cancellation (Ch. 4)',
    giftMetaHint: '18+ · Statutory cancellation (Ch. 4 & 6)',
    optionalNote: 'Not required to book',
  },
  he: {
    summaryToggle: 'תמצית ביטולים ובטיחות',
    bookingMetaHint: '18+ · תנועת 3DoF · ביטול לפי חוק (פרק 4)',
    giftMetaHint: '18+ · ביטול לפי חוק (פרקים 4 ו-6)',
    optionalNote: 'אינו חובה להזמנה',
  },
  ru: {
    summaryToggle: 'Кратко об отмене и безопасности',
    bookingMetaHint: '18+ · платформа 3DoF · отмена по закону (гл. 4)',
    giftMetaHint: '18+ · отмена по закону (гл. 4 и 6)',
    optionalNote: 'Необязательно для оплаты',
  },
  fr: {
    summaryToggle: 'Résumé annulation et sécurité',
    bookingMetaHint: '18+ · plateforme 3DoF · annulation légale (ch. 4)',
    giftMetaHint: '18+ · annulation légale (ch. 4 et 6)',
    optionalNote: 'Non requis pour réserver',
  },
  ar: {
    summaryToggle: 'ملخص الإلغاء والسلامة',
    bookingMetaHint: '18+ · حركة 3DoF · إلغاء وفق القانون (الفصل 4)',
    giftMetaHint: '18+ · إلغاء وفق القانون (الفصلان 4 و6)',
    optionalNote: 'غير مطلوب للحجز',
  },
  es: {
    summaryToggle: 'Resumen de cancelación y seguridad',
    bookingMetaHint: '18+ · movimiento 3DoF · cancelación legal (cap. 4)',
    giftMetaHint: '18+ · cancelación legal (cap. 4 y 6)',
    optionalNote: 'No es obligatorio para reservar',
  },
  de: {
    summaryToggle: 'Storno- & Sicherheitshinweise',
    bookingMetaHint: '18+ · 3DoF-Bewegung · gesetzliches Storno (Kap. 4)',
    giftMetaHint: '18+ · gesetzliches Storno (Kap. 4 & 6)',
    optionalNote: 'Für die Buchung nicht erforderlich',
  },
};
