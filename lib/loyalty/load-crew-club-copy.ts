import type { SupportedLanguage } from '@/lib/i18n/languages';
import { CREW_CLUB_COPY_HE } from './copy/he';
import type { CrewClubCopy } from './copy/types';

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
