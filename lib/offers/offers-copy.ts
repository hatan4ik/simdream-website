import type { SupportedLanguage } from '@/lib/i18n/translations';
import { fillTemplate } from '@/lib/utils';
import { OFFERS_COPY_AR } from './copy/ar';
import { OFFERS_COPY_DE } from './copy/de';
import { OFFERS_COPY_EN } from './copy/en';
import { OFFERS_COPY_ES } from './copy/es';
import { OFFERS_COPY_FR } from './copy/fr';
import { OFFERS_COPY_HE } from './copy/he';
import { OFFERS_COPY_RU } from './copy/ru';
import type { OffersCopy } from './copy/types';

export type { OffersCopy, OffersStep } from './copy/types';

/** The /offers page copy in all seven languages; resolve with `OFFERS_COPY[language] || OFFERS_COPY.en`. */
export const OFFERS_COPY: Record<SupportedLanguage, OffersCopy> = {
  he: OFFERS_COPY_HE,
  en: OFFERS_COPY_EN,
  ru: OFFERS_COPY_RU,
  fr: OFFERS_COPY_FR,
  ar: OFFERS_COPY_AR,
  es: OFFERS_COPY_ES,
  de: OFFERS_COPY_DE,
};

const offersCopyCache = new Map<SupportedLanguage, OffersCopy>([['he', OFFERS_COPY_HE]]);

/** Lazy per-locale loader for client components so the browser only downloads the active language. */
export async function loadOffersCopy(language: SupportedLanguage): Promise<OffersCopy> {
  const cached = offersCopyCache.get(language);
  if (cached) return cached;

  let loaded: OffersCopy;
  switch (language) {
    case 'he':
      loaded = OFFERS_COPY_HE;
      break;
    case 'en':
      loaded = (await import('./copy/en')).OFFERS_COPY_EN;
      break;
    case 'ru':
      loaded = (await import('./copy/ru')).OFFERS_COPY_RU;
      break;
    case 'fr':
      loaded = (await import('./copy/fr')).OFFERS_COPY_FR;
      break;
    case 'ar':
      loaded = (await import('./copy/ar')).OFFERS_COPY_AR;
      break;
    case 'es':
      loaded = (await import('./copy/es')).OFFERS_COPY_ES;
      break;
    case 'de':
      loaded = (await import('./copy/de')).OFFERS_COPY_DE;
      break;
    default:
      loaded = (await import('./copy/en')).OFFERS_COPY_EN;
      break;
  }

  offersCopyCache.set(language, loaded);
  return loaded;
}

/** Fills `{name}` placeholders; an unknown placeholder stays visible so a missing value is noticed. */
export function fillOffersTemplate(template: string, values: Record<string, string | number>): string {
  return fillTemplate(template, values);
}
