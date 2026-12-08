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

const crewClubCopyCache = new Map<SupportedLanguage, CrewClubCopy>([['he', CREW_CLUB_COPY_HE]]);

/** Lazy per-locale loader for client components so the browser only downloads the active language. */
export async function loadCrewClubCopy(language: SupportedLanguage): Promise<CrewClubCopy> {
  const cached = crewClubCopyCache.get(language);
  if (cached) return cached;

  let loaded: CrewClubCopy;
  switch (language) {
    case 'he':
      loaded = CREW_CLUB_COPY_HE;
      break;
    case 'en':
      loaded = (await import('./copy/en')).CREW_CLUB_COPY_EN;
      break;
    case 'ru':
      loaded = (await import('./copy/ru')).CREW_CLUB_COPY_RU;
      break;
    case 'fr':
      loaded = (await import('./copy/fr')).CREW_CLUB_COPY_FR;
      break;
    case 'ar':
      loaded = (await import('./copy/ar')).CREW_CLUB_COPY_AR;
      break;
    case 'es':
      loaded = (await import('./copy/es')).CREW_CLUB_COPY_ES;
      break;
    case 'de':
      loaded = (await import('./copy/de')).CREW_CLUB_COPY_DE;
      break;
    default:
      loaded = (await import('./copy/en')).CREW_CLUB_COPY_EN;
      break;
  }

  crewClubCopyCache.set(language, loaded);
  return loaded;
}
