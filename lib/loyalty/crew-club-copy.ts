import type { LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';
import { CREW_CLUB_COPY_AR } from './copy/ar';
import { CREW_CLUB_COPY_DE } from './copy/de';
import { CREW_CLUB_COPY_EN } from './copy/en';
import { CREW_CLUB_COPY_ES } from './copy/es';
import { CREW_CLUB_COPY_FR } from './copy/fr';
import { CREW_CLUB_COPY_HE } from './copy/he';
import { CREW_CLUB_COPY_RU } from './copy/ru';
import type { CrewClubCopy } from './copy/types';

export type {
  CrewClubCopy,
  CrewRankCopy,
  EarnExampleItem,
  OffPeakUpgradeCopy,
  RedeemPathCopy,
} from './copy/types';
export { loadCrewClubCopy } from './load-crew-club-copy';

export const CREW_CLUB_COPY: LocalizedRecord<CrewClubCopy> = {
  he: CREW_CLUB_COPY_HE,
  en: CREW_CLUB_COPY_EN,
  ru: CREW_CLUB_COPY_RU,
  fr: CREW_CLUB_COPY_FR,
  ar: CREW_CLUB_COPY_AR,
  es: CREW_CLUB_COPY_ES,
  de: CREW_CLUB_COPY_DE,
};

export function getCrewClubCopy(language: SupportedLanguage): CrewClubCopy {
  return CREW_CLUB_COPY[language] || CREW_CLUB_COPY.en;
}
