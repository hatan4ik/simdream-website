import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import type { translations } from './translations';

export type TranslationDictionary = (typeof translations)['en'];

export interface Promo45Translation {
  title: string;
  badge: string;
  shortDesc: string;
  description: string;
  features: string[];
}

export interface MissionAddonTranslation {
  name: string;
  description: string;
}

/** Single-language UI + catalog dictionary bundle shipped per active locale (never all 7 languages at once). */
export interface LocaleBundle {
  t: TranslationDictionary;
  promo45: Promo45Translation;
  missionAddons: Record<string, MissionAddonTranslation>;
}

export function localizePackagesWithBundle(bundle: LocaleBundle) {
  return SIMULATOR_PACKAGES.map((pkg) => {
    if (pkg.id === 'pkg-promo-45') {
      return { ...pkg, ...bundle.promo45 };
    }
    const loc = bundle.t.packages[pkg.id as keyof typeof bundle.t.packages];
    if (!loc) return pkg;
    return {
      ...pkg,
      title: loc.title,
      badge: loc.badge,
      shortDesc: loc.shortDesc,
      description: loc.description,
      features: loc.features,
    };
  });
}

export function localizeAddonsWithBundle(bundle: LocaleBundle) {
  return FLIGHT_ADDONS.map((addon) => {
    const missionLoc = bundle.missionAddons[addon.id];
    if (missionLoc) {
      return {
        ...addon,
        name: missionLoc.name,
        description: missionLoc.description,
      };
    }
    const loc = bundle.t.addons[addon.id as keyof typeof bundle.t.addons];
    if (!loc) return addon;
    return {
      ...addon,
      name: loc.name,
      description: loc.description,
    };
  });
}
