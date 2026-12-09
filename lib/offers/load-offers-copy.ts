import type { SupportedLanguage } from '@/lib/i18n/languages';
import { OFFERS_COPY_HE } from './copy/he';
import type { OffersCopy } from './copy/types';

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
