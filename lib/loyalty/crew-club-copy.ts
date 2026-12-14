import type { Language, LocalizedRecord, SupportedLanguage } from '@/lib/i18n/languages';
import { CREW_CLUB_COPY_HE } from './copy/he';
import crewClubLocalesIntl from './copy/locales-intl.json' with { type: 'json' };
import type { CrewClubCopy } from './copy/types';

export type { CrewClubCopy, RedeemPathCopy } from './copy/types';

const intl = crewClubLocalesIntl as Record<Exclude<Language, 'he'>, CrewClubCopy>;

export const CREW_CLUB_COPY: LocalizedRecord<CrewClubCopy> = {
  he: CREW_CLUB_COPY_HE,
  en: intl.en,
  ru: intl.ru,
  fr: intl.fr,
  ar: intl.ar,
  es: intl.es,
  de: intl.de,
};

export function getCrewClubCopy(language: SupportedLanguage): CrewClubCopy {
  return CREW_CLUB_COPY[language] || CREW_CLUB_COPY.en;
}
