import type { Language } from '@/lib/i18n/languages';

export interface SuggestedSlotCopy {
  suggestedBadge: string;
  changeTime: string;
}

/** Concise 7-locale labels for the auto-selected departure time badge and 1-tap jump control on `/book`. */
export const SUGGESTED_SLOT_COPY: Readonly<Record<Language, SuggestedSlotCopy>> = {
  he: {
    suggestedBadge: 'מומלץ',
    changeTime: 'שינוי שעה',
  },
  en: {
    suggestedBadge: 'Suggested',
    changeTime: 'Change time',
  },
  ru: {
    suggestedBadge: 'Предложено',
    changeTime: 'Изменить время',
  },
  fr: {
    suggestedBadge: 'Suggéré',
    changeTime: 'Changer d’heure',
  },
  ar: {
    suggestedBadge: 'مقترح',
    changeTime: 'تغيير الوقت',
  },
  es: {
    suggestedBadge: 'Sugerido',
    changeTime: 'Cambiar hora',
  },
  de: {
    suggestedBadge: 'Vorgeschlagen',
    changeTime: 'Uhrzeit ändern',
  },
};
