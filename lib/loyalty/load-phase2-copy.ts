import { createLocaleLoader } from '@/lib/i18n/create-locale-loader';
import { CREW_CLUB_PHASE2_COPY_EN } from './phase2-copy/en';
import { CREW_CLUB_PHASE2_COPY_HE } from './phase2-copy/he';
import type { CrewClubPhase2Copy } from './phase2-copy/types';

/** Lazy per-locale loader for Crew Club phase-2 copy so non-primary locales split into on-demand chunks. */
export const loadCrewClubPhase2Copy = createLocaleLoader<CrewClubPhase2Copy>(
  {
    he: async () => CREW_CLUB_PHASE2_COPY_HE,
    en: async () => CREW_CLUB_PHASE2_COPY_EN,
    ru: () => import('./phase2-copy/ru').then((m) => m.CREW_CLUB_PHASE2_COPY_RU),
    fr: () => import('./phase2-copy/fr').then((m) => m.CREW_CLUB_PHASE2_COPY_FR),
    ar: () => import('./phase2-copy/ar').then((m) => m.CREW_CLUB_PHASE2_COPY_AR),
    es: () => import('./phase2-copy/es').then((m) => m.CREW_CLUB_PHASE2_COPY_ES),
    de: () => import('./phase2-copy/de').then((m) => m.CREW_CLUB_PHASE2_COPY_DE),
  },
  { he: CREW_CLUB_PHASE2_COPY_HE, en: CREW_CLUB_PHASE2_COPY_EN }
);
