import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { Language } from '@/lib/i18n/languages';

const SAVE_PERCENT_TEMPLATES: Readonly<Record<Language, string>> = {
  he: 'חיסכון {percent}%',
  en: 'Save {percent}%',
  ru: 'Скидка {percent}%',
  fr: 'Économisez {percent} %',
  ar: 'وفّروا {percent}%',
  es: 'Ahorra {percent}%',
  de: '{percent} % sparen',
};

/**
 * Formats a localized "% discount" sale pitch badge (e.g. `Save 15%`, `חיסכון 15%`)
 * using Western Latin digits across all 7 locales.
 */
export function formatSavePercentPitch(language: Language, percent: number): string {
  const rounded = Math.max(0, Math.round(percent));
  const template = SAVE_PERCENT_TEMPLATES[language] ?? SAVE_PERCENT_TEMPLATES.en;
  return template.replace('{percent}', String(rounded));
}

interface ProBaseDiscount {
  baseValueIls: number;
  savingsIls: number;
  savingsPercent: number;
}

/**
 * Computes the exact savings of any PRO session or PRO track against the
 * authoritative `pkg-pro-60` base cockpit-minute rate (`₪950 / 60m`).
 */
export function getProBaseDiscount(totalMinutes: number, actualPriceIls: number): ProBaseDiscount {
  const pro60 = SIMULATOR_PACKAGES.find((entry) => entry.id === 'pkg-pro-60');
  if (!pro60 || totalMinutes <= 0) {
    return { baseValueIls: actualPriceIls, savingsIls: 0, savingsPercent: 0 };
  }
  const baseValueIls = Math.round((pro60.priceIls * totalMinutes) / pro60.durationMinutes);
  const savingsIls = Math.max(0, baseValueIls - actualPriceIls);
  const savingsPercent = baseValueIls > 0 ? Math.round((savingsIls / baseValueIls) * 100) : 0;
  return { baseValueIls, savingsIls, savingsPercent };
}
