import type { Language } from '@/lib/i18n/translations';
import { CREW_CLUB_MEMBER_COPY_AR } from './ar';
import { CREW_CLUB_MEMBER_COPY_DE } from './de';
import { CREW_CLUB_MEMBER_COPY_EN } from './en';
import { CREW_CLUB_MEMBER_COPY_ES } from './es';
import { CREW_CLUB_MEMBER_COPY_FR } from './fr';
import { CREW_CLUB_MEMBER_COPY_HE } from './he';
import { CREW_CLUB_MEMBER_COPY_RU } from './ru';
import type { CrewClubMemberCopy } from './types';

export const CREW_CLUB_MEMBER_COPY: Record<Language, CrewClubMemberCopy> = {
  he: CREW_CLUB_MEMBER_COPY_HE,
  en: CREW_CLUB_MEMBER_COPY_EN,
  ru: CREW_CLUB_MEMBER_COPY_RU,
  fr: CREW_CLUB_MEMBER_COPY_FR,
  ar: CREW_CLUB_MEMBER_COPY_AR,
  es: CREW_CLUB_MEMBER_COPY_ES,
  de: CREW_CLUB_MEMBER_COPY_DE,
};

export function getCrewClubMemberCopy(language: Language): CrewClubMemberCopy {
  return CREW_CLUB_MEMBER_COPY[language] ?? CREW_CLUB_MEMBER_COPY.en;
}

export type {
  CrewClubBookingCopy,
  CrewClubDashboardCopy,
  CrewClubMemberCopy,
  CrewClubSuccessCopy,
} from './types';
