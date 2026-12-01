import 'server-only';

import type { Language } from './languages';
import type { LocaleBundle } from './locale-bundle';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } from './translations';

/**
 * Resolves a single language's UI + catalog dictionary on the server for SSR first paint.
 * Keeping this module server-only ensures the browser receives only the active locale (~60 KB)
 * instead of all 7 languages (~457 KB raw JS), while keeping 1 copy in the Worker.
 */
export function getServerLocaleBundle(language: Language): LocaleBundle {
  return {
    t: translations[language] || translations.en,
    promo45: PROMO_45_TRANSLATIONS[language] || PROMO_45_TRANSLATIONS.en,
    missionAddons: MISSION_ADDONS_TRANSLATIONS[language] || MISSION_ADDONS_TRANSLATIONS.en,
  };
}
