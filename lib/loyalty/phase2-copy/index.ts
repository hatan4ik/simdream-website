import type { Language } from '@/lib/i18n/translations';
import { CREW_CLUB_PHASE2_COPY_AR } from './ar';
import { CREW_CLUB_PHASE2_COPY_DE } from './de';
import { CREW_CLUB_PHASE2_COPY_EN } from './en';
import { CREW_CLUB_PHASE2_COPY_ES } from './es';
import { CREW_CLUB_PHASE2_COPY_FR } from './fr';
import { CREW_CLUB_PHASE2_COPY_HE } from './he';
import { CREW_CLUB_PHASE2_COPY_RU } from './ru';
import type { CrewClubPhase2Copy } from './types';

export const CREW_CLUB_PHASE2_COPY: Record<Language, CrewClubPhase2Copy> = {
  he: CREW_CLUB_PHASE2_COPY_HE,
  en: CREW_CLUB_PHASE2_COPY_EN,
  ru: CREW_CLUB_PHASE2_COPY_RU,
  fr: CREW_CLUB_PHASE2_COPY_FR,
  ar: CREW_CLUB_PHASE2_COPY_AR,
  es: CREW_CLUB_PHASE2_COPY_ES,
  de: CREW_CLUB_PHASE2_COPY_DE,
};

export function getCrewClubPhase2Copy(language: Language): CrewClubPhase2Copy {
  return CREW_CLUB_PHASE2_COPY[language] ?? CREW_CLUB_PHASE2_COPY.en;
}

export type {
  CrewClubBookingUpgradesCopy,
  CrewClubLedgerCopy,
  CrewClubPerksCopy,
  CrewClubPhase2Copy,
  CrewClubReferralClaimCopy,
  CrewClubReferralDashboardCopy,
} from './types';
