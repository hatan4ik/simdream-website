import { createLocaleLoader } from '@/lib/i18n/create-locale-loader';
import { OFFERS_COPY_HE } from './copy/he';
import type { OffersCopy } from './copy/types';

/** Lazy per-locale loader for client components so the browser only downloads the active language. */
export const loadOffersCopy = createLocaleLoader<OffersCopy>(
  {
    he: async () => OFFERS_COPY_HE,
    en: () => import('./copy/en').then((m) => m.OFFERS_COPY_EN),
    ru: () => import('./copy/ru').then((m) => m.OFFERS_COPY_RU),
    fr: () => import('./copy/fr').then((m) => m.OFFERS_COPY_FR),
    ar: () => import('./copy/ar').then((m) => m.OFFERS_COPY_AR),
    es: () => import('./copy/es').then((m) => m.OFFERS_COPY_ES),
    de: () => import('./copy/de').then((m) => m.OFFERS_COPY_DE),
  },
  { he: OFFERS_COPY_HE }
);
