import type { Language, LocalizedRecord } from '@/lib/i18n/languages';
import { CREW_CLUB_PHASE2_COPY_HE } from './he';
import phase2LocalesIntl from './locales-intl.json' with { type: 'json' };
import type { CrewClubPhase2Copy } from './types';

export type { CrewClubPhase2Copy } from './types';

const intl = phase2LocalesIntl as Record<Exclude<Language, 'he'>, CrewClubPhase2Copy>;

export const CREW_CLUB_PHASE2_COPY: LocalizedRecord<CrewClubPhase2Copy> = {
  he: CREW_CLUB_PHASE2_COPY_HE,
  en: intl.en,
  ru: intl.ru,
  fr: intl.fr,
  ar: intl.ar,
  es: intl.es,
  de: intl.de,
};
