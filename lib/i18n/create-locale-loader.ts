import type { Language } from './languages';

export type LocaleImporters<T> = Record<Language, () => Promise<T>>;

export interface LocaleLoader<T> {
  (language: Language): Promise<T>;
  getCached: (language: Language) => T | undefined;
}

/**
 * Creates a cached lazy per-locale loader so client bundles only download the active language.
 * Optional `initialEntries` pre-seed synchronous fallback locales (such as `'he'` or `'en'`).
 */
export function createLocaleLoader<T>(
  importers: LocaleImporters<T>,
  initialEntries?: Partial<Record<Language, T>>
): LocaleLoader<T> {
  const cache = new Map<Language, T>();
  if (initialEntries) {
    for (const [lang, value] of Object.entries(initialEntries) as Array<[Language, T | undefined]>) {
      if (value !== undefined) cache.set(lang, value);
    }
  }

  const load = (async (language: Language): Promise<T> => {
    const cached = cache.get(language);
    if (cached !== undefined) return cached;

    const importer = importers[language] ?? importers.en;
    const loaded = await importer();
    cache.set(language, loaded);
    return loaded;
  }) as LocaleLoader<T>;

  load.getCached = (language: Language) => cache.get(language);
  return load;
}
