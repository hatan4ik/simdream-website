import type { Language } from '@/lib/i18n/languages';
import type { CrewClubPromoCopy } from '@/lib/loyalty/crew-club-promo-copy';
import { OFFERS_COPY_HE } from './copy/he';
import offersLocalesIntl from './copy/locales-intl.json' with { type: 'json' };
import type { OffersCopy } from './copy/types';
import type { SaluteHeroesCopy } from './salute-heroes-copy';

export type { OffersCopy } from './copy/types';

export interface OffersNamespaceCopy {
  page: OffersCopy;
  saluteHeroes: SaluteHeroesCopy;
  crewClubPromo: CrewClubPromoCopy;
}

const intl = offersLocalesIntl as Record<Exclude<Language, 'he'>, OffersCopy>;

/** The /offers page copy in all seven languages; resolve with `OFFERS_COPY[language] || OFFERS_COPY.en`. */
export const OFFERS_COPY: Record<Language, OffersCopy> = {
  he: OFFERS_COPY_HE,
  en: intl.en,
  ru: intl.ru,
  fr: intl.fr,
  ar: intl.ar,
  es: intl.es,
  de: intl.de,
};
