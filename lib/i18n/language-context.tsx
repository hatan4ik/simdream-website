'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import type { FlightAddon, SimulatorPackage } from '@/types';
import { LANGUAGES, type Language, type LanguageInfo, type SupportedLanguage } from './languages';
import {
  localizeAddonsWithBundle,
  localizePackagesWithBundle,
  type LocaleBundle,
  type TranslationDictionary,
} from './locale-bundle';
import {
  DEFAULT_LANGUAGE,
  extractPathLocale,
  languageDirection,
  selectPreferredLanguage,
  shouldRedirectToSavedLocale,
} from './language-preference';
import { localizeInternalHref } from './locale-routing';

export type { Language, SupportedLanguage };
export { DEFAULT_LANGUAGE } from './language-preference';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  dir: 'ltr' | 'rtl';
  isRTL: boolean;
  t: TranslationDictionary;
  localizedPackages: SimulatorPackage[];
  localizedAddons: FlightAddon[];
  currentLanguageInfo: LanguageInfo;
  /** False until the saved preference has been read after mount; language-keyed fetches wait for it. */
  languageResolved: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

/** Client-side cache of already-fetched per-language JSON bundles (`public/data/i18n/<lang>.json`). */
const clientBundleCache = new Map<Language, LocaleBundle>();
const inflightBundles = new Map<Language, Promise<LocaleBundle | null>>();

/** Test-only synchronous fallback registered by `tests/support/vitest.setup.ts` for unit tests that mount LanguageProvider without `initialBundle`. */
let testFallbackBundleResolver: ((lang: Language) => LocaleBundle) | null = null;

export function setLocaleBundleFallbackForTests(resolver: ((lang: Language) => LocaleBundle) | null): void {
  testFallbackBundleResolver = resolver;
}

export function resetClientLocaleCacheForTests(): void {
  clientBundleCache.clear();
  inflightBundles.clear();
}

async function fetchLocaleBundle(lang: Language): Promise<LocaleBundle | null> {
  const cached = clientBundleCache.get(lang);
  if (cached) return cached;
  const pending = inflightBundles.get(lang);
  if (pending) return pending;

  const task = fetch(`/data/i18n/${lang}.json`)
    .then(async (res) => {
      if (!res.ok) return null;
      const parsed = (await res.json()) as LocaleBundle;
      clientBundleCache.set(lang, parsed);
      return parsed;
    })
    .catch(() => null)
    .finally(() => {
      inflightBundles.delete(lang);
    });
  inflightBundles.set(lang, task);
  return task;
}

function applyDocumentLanguage(lang: Language) {
  if (typeof document === 'undefined') return;
  document.documentElement.dir = languageDirection(lang);
  document.documentElement.lang = lang;
}

function persistLanguagePreference(language: Language) {
  try {
    localStorage.setItem('simdream_lang', language);
  } catch {
    // Storage can be unavailable in privacy-restricted browser contexts.
  }
}

function resolveInitialBundle(initialLanguage: Language, initialBundle?: LocaleBundle): LocaleBundle {
  if (initialBundle) {
    clientBundleCache.set(initialLanguage, initialBundle);
    return initialBundle;
  }
  const cached = clientBundleCache.get(initialLanguage);
  if (cached) return cached;
  if (testFallbackBundleResolver) return testFallbackBundleResolver(initialLanguage);
  throw new Error(`LanguageProvider requires initialBundle for ${initialLanguage}.`);
}

export function LanguageProvider({
  children,
  initialLanguage = DEFAULT_LANGUAGE,
  routedLanguage,
  initialBundle,
}: {
  children: React.ReactNode;
  initialLanguage?: Language;
  /** A language extracted from a Wix `/en/...`-style URL takes precedence over local storage. */
  routedLanguage?: Language;
  /** Single-language dictionary serialized by `app/layout.tsx` so the browser never downloads all 7 languages. */
  initialBundle?: LocaleBundle;
}) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);
  const [activeBundle, setActiveBundle] = useState<LocaleBundle>(() =>
    resolveInitialBundle(initialLanguage, initialBundle)
  );
  const [preferenceResolved, setPreferenceResolved] = useState(false);
  const switchRequestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const effectRequestId = switchRequestRef.current;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem('simdream_lang');
    } catch {
      // Keep the server-provided language when storage is unavailable.
    }
    // The visible URL wins after hydration; the proxy-provided locale lets SSR
    // render the same language before the client reads window.location.
    const currentPathname = typeof window !== 'undefined' ? window.location.pathname : null;
    const selectedLanguage = selectPreferredLanguage({
      pathname: currentPathname,
      routedLanguage,
      saved,
      initialLanguage,
    });
    persistLanguagePreference(selectedLanguage);

    // When a returning visitor hits a bare Hebrew route with a saved non-Hebrew locale,
    // replace the URL with the localized prefix so `<title>`, canonical, hrefs, and body
    // stay 100% consistent instead of mixing Hebrew SSR metadata with translated client copy.
    if (
      typeof window !== 'undefined' &&
      currentPathname &&
      !routedLanguage &&
      !extractPathLocale(currentPathname) &&
      selectedLanguage !== initialLanguage &&
      selectedLanguage !== DEFAULT_LANGUAGE &&
      shouldRedirectToSavedLocale(currentPathname) &&
      typeof window.location?.replace === 'function'
    ) {
      const currentHref = `${currentPathname}${window.location.search ?? ''}${window.location.hash ?? ''}`;
      const nextHref = localizeInternalHref(currentHref, selectedLanguage);
      if (nextHref !== currentHref) {
        window.location.replace(nextHref);
        return;
      }
    }

    if (selectedLanguage === initialLanguage) {
      if (initialBundle) {
        clientBundleCache.set(initialLanguage, initialBundle);
        setActiveBundle(initialBundle);
      }
      setLanguageState(selectedLanguage);
      setPreferenceResolved(true);
      return;
    }

    const cached = clientBundleCache.get(selectedLanguage);
    if (cached) {
      setActiveBundle(cached);
      setLanguageState(selectedLanguage);
      setPreferenceResolved(true);
      return;
    }

    void fetchLocaleBundle(selectedLanguage).then((loaded) => {
      if (cancelled || switchRequestRef.current !== effectRequestId) return;
      if (loaded) {
        setActiveBundle(loaded);
        setLanguageState(selectedLanguage);
      } else if (testFallbackBundleResolver) {
        setActiveBundle(testFallbackBundleResolver(selectedLanguage));
        setLanguageState(selectedLanguage);
      }
      setPreferenceResolved(true);
    });

    return () => {
      cancelled = true;
    };
  }, [initialBundle, initialLanguage, routedLanguage]);

  useEffect(() => {
    if (!preferenceResolved) return;
    applyDocumentLanguage(language);
    // app/layout.tsx hides only the interval between an inline bootstrap and
    // this committed client preference. A broken client bundle still reveals
    // the server-rendered Hebrew fallback after its short bootstrap timeout.
    document.documentElement.removeAttribute('data-language-pending');
  }, [language, preferenceResolved]);

  const setLanguage = (lang: Language) => {
    const requestId = ++switchRequestRef.current;
    persistLanguagePreference(lang);
    const cached = clientBundleCache.get(lang);
    if (cached) {
      applyDocumentLanguage(lang);
      setActiveBundle(cached);
      setLanguageState(lang);
      setPreferenceResolved(true);
      return;
    }
    if (testFallbackBundleResolver) {
      const resolved = testFallbackBundleResolver(lang);
      clientBundleCache.set(lang, resolved);
      applyDocumentLanguage(lang);
      setActiveBundle(resolved);
      setLanguageState(lang);
      setPreferenceResolved(true);
      return;
    }
    void fetchLocaleBundle(lang).then((loaded) => {
      if (loaded && switchRequestRef.current === requestId) {
        applyDocumentLanguage(lang);
        setActiveBundle(loaded);
        setLanguageState(lang);
        setPreferenceResolved(true);
      }
    });
  };

  const dir = languageDirection(language);
  const isRTL = dir === 'rtl';
  const t = activeBundle.t;
  const localizedPackages = useMemo(() => localizePackagesWithBundle(activeBundle), [activeBundle]);
  const localizedAddons = useMemo(() => localizeAddonsWithBundle(activeBundle), [activeBundle]);
  const currentLanguageInfo =
    LANGUAGES.find((l) => l.code === language) ||
    LANGUAGES.find((l) => l.code === DEFAULT_LANGUAGE) ||
    LANGUAGES[0];

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        dir,
        isRTL,
        t,
        localizedPackages,
        localizedAddons,
        currentLanguageInfo,
        languageResolved: preferenceResolved,
      }}
    >
      <div dir={dir}>
        {children}
      </div>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
