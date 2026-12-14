import type { Language, LocalizedRecord } from '@/lib/i18n/languages';
import { CREW_CLUB_MEMBER_COPY_HE } from './he';
import memberLocalesIntl from './locales-intl.json' with { type: 'json' };
import type { CrewClubMemberCopy } from './types';

export type { CrewClubMemberCopy } from './types';

const intl = memberLocalesIntl as Record<Exclude<Language, 'he'>, CrewClubMemberCopy>;

export const CREW_CLUB_MEMBER_COPY: LocalizedRecord<CrewClubMemberCopy> = {
  he: CREW_CLUB_MEMBER_COPY_HE,
  en: intl.en,
  ru: intl.ru,
  fr: intl.fr,
  ar: intl.ar,
  es: intl.es,
  de: intl.de,
};
