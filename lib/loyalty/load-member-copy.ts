import { createLocaleLoader } from '@/lib/i18n/create-locale-loader';
import { CREW_CLUB_MEMBER_COPY_EN } from './member-copy/en';
import { CREW_CLUB_MEMBER_COPY_HE } from './member-copy/he';
import type { CrewClubMemberCopy } from './member-copy/types';

/** Lazy per-locale loader for Crew Club member copy so non-primary locales split into on-demand chunks. */
export const loadCrewClubMemberCopy = createLocaleLoader<CrewClubMemberCopy>(
  {
    he: async () => CREW_CLUB_MEMBER_COPY_HE,
    en: async () => CREW_CLUB_MEMBER_COPY_EN,
    ru: () => import('./member-copy/ru').then((m) => m.CREW_CLUB_MEMBER_COPY_RU),
    fr: () => import('./member-copy/fr').then((m) => m.CREW_CLUB_MEMBER_COPY_FR),
    ar: () => import('./member-copy/ar').then((m) => m.CREW_CLUB_MEMBER_COPY_AR),
    es: () => import('./member-copy/es').then((m) => m.CREW_CLUB_MEMBER_COPY_ES),
    de: () => import('./member-copy/de').then((m) => m.CREW_CLUB_MEMBER_COPY_DE),
  },
  { he: CREW_CLUB_MEMBER_COPY_HE, en: CREW_CLUB_MEMBER_COPY_EN }
);
