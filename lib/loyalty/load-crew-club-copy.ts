import { createLocaleLoader } from '@/lib/i18n/create-locale-loader';
import { CREW_CLUB_COPY_HE } from './copy/he';
import type { CrewClubCopy } from './copy/types';

/** Lazy per-locale loader for client components so the browser only downloads the active language. */
export const loadCrewClubCopy = createLocaleLoader<CrewClubCopy>(
  {
    he: async () => CREW_CLUB_COPY_HE,
    en: () => import('./copy/en').then((m) => m.CREW_CLUB_COPY_EN),
    ru: () => import('./copy/ru').then((m) => m.CREW_CLUB_COPY_RU),
    fr: () => import('./copy/fr').then((m) => m.CREW_CLUB_COPY_FR),
    ar: () => import('./copy/ar').then((m) => m.CREW_CLUB_COPY_AR),
    es: () => import('./copy/es').then((m) => m.CREW_CLUB_COPY_ES),
    de: () => import('./copy/de').then((m) => m.CREW_CLUB_COPY_DE),
  },
  { he: CREW_CLUB_COPY_HE }
);
