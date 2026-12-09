'use client';

import { useEffect, useState } from 'react';
import type { Language } from './languages';

export type LocalizedCopyLoader<T> = ((language: Language) => Promise<T>) & {
  getCached?: (language: Language) => T | undefined;
};

/**
 * Lazily resolves per-locale copy in client components while preserving
 * synchronous initial/SSR copy and safely ignoring offline/deploy chunk errors.
 */
export function useLocalizedCopy<T>(
  language: Language,
  initialLanguage: Language,
  initialCopy: T,
  loadCopy: LocalizedCopyLoader<T>
): T {
  const [copyByLang, setCopyByLang] = useState<Partial<Record<Language, T>>>(() => ({
    [initialLanguage]: initialCopy,
  }));

  const resolved = copyByLang[language] ?? loadCopy.getCached?.(language);

  useEffect(() => {
    if (resolved !== undefined) return;
    let cancelled = false;
    void loadCopy(language)
      .then((loaded) => {
        if (!cancelled) {
          setCopyByLang((prev) => (prev[language] === loaded ? prev : { ...prev, [language]: loaded }));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [language, loadCopy, resolved]);

  return resolved ?? initialCopy;
}
