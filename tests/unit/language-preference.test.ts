import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { languagePreferenceBootstrap } from '@/lib/i18n/language-bootstrap';
import { DEFAULT_LANGUAGE, selectPreferredLanguage } from '@/lib/i18n/language-preference';
import type { LocaleBundle } from '@/lib/i18n/locale-bundle';
import {
  languageFromLocalePathname,
  localizeInternalHref,
  stripLocalePrefix,
} from '@/lib/i18n/locale-routing';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations, type Language } from '@/lib/i18n/translations';

interface Case {
  name: string;
  pathname: string | null;
  routed?: Language;
  saved: string | null;
  initial: Language;
  expected: Language;
}

/**
 * The order of authority the LanguageProvider applies after mount (#188 root cause 2):
 * visible URL locale, then the proxy-provided locale, then the saved choice, then the server's
 * language; an unsupported winner falls to the default.
 */
const CASES: Case[] = [
  { name: 'path locale beats a saved language (en over he)', pathname: '/en/blog', saved: 'he', initial: 'he', expected: 'en' },
  { name: 'path locale beats a saved language (ru over en)', pathname: '/ru/blog', saved: 'en', initial: 'he', expected: 'ru' },
  { name: 'path locale beats the server-provided language', pathname: '/fr/pro', saved: null, initial: 'de', expected: 'fr' },
  { name: 'path locale beats the proxy-routed language', pathname: '/es', saved: 'en', routed: 'ru', initial: 'he', expected: 'es' },
  { name: 'the Hebrew path locale beats a saved Arabic choice', pathname: '/he/blog', saved: 'ar', initial: 'ar', expected: 'he' },
  { name: 'no path locale: the routed language beats the saved one', pathname: '/blog', saved: 'en', routed: 'ru', initial: 'he', expected: 'ru' },
  { name: 'no path locale and nothing routed: the saved language beats the server one', pathname: '/blog', saved: 'fr', initial: 'he', expected: 'fr' },
  { name: 'nothing saved: the server-provided language is used', pathname: '/pro', saved: null, initial: 'de', expected: 'de' },
  { name: 'a nested /post/<lang>/ segment is not a path locale', pathname: '/post/en/slug', saved: 'ru', initial: 'he', expected: 'ru' },
  { name: 'an unsupported path prefix is ignored', pathname: '/pt/blog', saved: 'es', initial: 'he', expected: 'es' },
  { name: 'a missing pathname falls through to the saved language', pathname: null, saved: 'ar', initial: 'he', expected: 'ar' },
  // Pinned as it behaves today: an unsupported saved value still outranks the server language, then
  // resolves to the default.
  { name: 'an unsupported saved language resolves to the default', pathname: '/blog', saved: 'xx', initial: 'en', expected: DEFAULT_LANGUAGE },
  { name: 'an empty saved language resolves to the default', pathname: '/blog', saved: '', initial: 'en', expected: DEFAULT_LANGUAGE },
];

describe('selectPreferredLanguage (path locale priority)', () => {
  it.each(CASES)('$name', ({ pathname, routed, saved, initial, expected }) => {
    expect(selectPreferredLanguage({ pathname, routedLanguage: routed, saved, initialLanguage: initial })).toBe(expected);
  });

  it('never lets a saved language override a supported path locale, for every pair', () => {
    const codes: Language[] = ['en', 'he', 'ru', 'fr', 'ar', 'es', 'de'];
    for (const path of codes) {
      for (const saved of codes) {
        expect(
          selectPreferredLanguage({ pathname: `/${path}/blog`, saved, initialLanguage: saved })
        ).toBe(path);
      }
    }
  });
});

function bundleFor(lang: Language): LocaleBundle {
  return {
    t: translations[lang],
    promo45: PROMO_45_TRANSLATIONS[lang],
    missionAddons: MISSION_ADDONS_TRANSLATIONS[lang],
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('LanguageProvider switch persistence and out-of-order fetch race', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('persists language synchronously before awaiting fetch and ignores stale mount/switch fetches', async () => {
    vi.resetModules();

    const store = new Map<string, string>();
    const storageStub = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    };
    const attrs = new Map<string, string>();
    const docStub = {
      documentElement: {
        dir: 'rtl',
        lang: 'he',
        removeAttribute: (name: string) => {
          attrs.delete(name);
        },
      },
    };
    vi.stubGlobal('localStorage', storageStub);
    vi.stubGlobal('window', { location: { pathname: '/en' } });
    vi.stubGlobal('document', docStub);

    const enFetch = deferred<Response>();
    const frFetch = deferred<Response>();
    const deFetch = deferred<Response>();
    const fetchMock = vi.fn((input: string) => {
      if (input.endsWith('/en.json')) return enFetch.promise;
      if (input.endsWith('/fr.json')) return frFetch.promise;
      if (input.endsWith('/de.json')) return deFetch.promise;
      throw new Error(`Unexpected fetch: ${input}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const states: unknown[] = [];
    const refs: Array<{ current: unknown }> = [];
    let stateIndex = 0;
    let refIndex = 0;
    const effects: Array<() => void | (() => void)> = [];
    let latestContext: { language: Language; setLanguage: (lang: Language) => void; languageResolved: boolean } | null = null;

    vi.doMock('react', async () => {
      const actual = await vi.importActual<typeof import('react')>('react');
      return {
        ...actual,
        default: actual,
        useState: (initial: unknown) => {
          const idx = stateIndex++;
          if (!(idx in states)) states[idx] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
          const setter = (next: unknown) => {
            states[idx] = typeof next === 'function' ? (next as (prev: unknown) => unknown)(states[idx]) : next;
          };
          return [states[idx], setter];
        },
        useRef: (initial: unknown) => {
          const idx = refIndex++;
          if (!(idx in refs)) refs[idx] = { current: initial };
          return refs[idx];
        },
        useMemo: (factory: () => unknown) => factory(),
        useEffect: (fn: () => void | (() => void)) => {
          effects.push(fn);
        },
      };
    });

    try {
      const mod = await import('@/lib/i18n/language-context');
      mod.resetClientLocaleCacheForTests();
      mod.setLocaleBundleFallbackForTests(null);

      const render = () => {
        stateIndex = 0;
        refIndex = 0;
        effects.length = 0;
        const element = mod.LanguageProvider({
          initialLanguage: 'he',
          routedLanguage: 'en',
          initialBundle: bundleFor('he'),
          children: null,
        }) as React.ReactElement<{ value: typeof latestContext }>;
        latestContext = element.props.value;
      };

      render();
      const mountEffect = effects[0]!;
      mountEffect();
      expect(fetchMock).toHaveBeenCalledWith('/data/i18n/en.json');
      expect(store.get('simdream_lang')).toBe('en');

      latestContext!.setLanguage('he');
      expect(store.get('simdream_lang')).toBe('he');
      render();
      expect(latestContext!.language).toBe('he');
      expect(latestContext!.languageResolved).toBe(true);

      enFetch.resolve(new Response(JSON.stringify(bundleFor('en')), { status: 200 }));
      await Promise.resolve();
      await Promise.resolve();
      render();
      expect(latestContext!.language).toBe('he');
      expect(store.get('simdream_lang')).toBe('he');

      latestContext!.setLanguage('fr');
      expect(store.get('simdream_lang')).toBe('fr');

      latestContext!.setLanguage('de');
      expect(store.get('simdream_lang')).toBe('de');

      deFetch.resolve(new Response(JSON.stringify(bundleFor('de')), { status: 200 }));
      await new Promise((r) => setTimeout(r, 0));
      render();
      expect(latestContext!.language).toBe('de');

      frFetch.resolve(new Response(JSON.stringify(bundleFor('fr')), { status: 200 }));
      await new Promise((r) => setTimeout(r, 0));
      render();
      expect(latestContext!.language).toBe('de');
      expect(store.get('simdream_lang')).toBe('de');
    } finally {
      vi.doUnmock('react');
      vi.resetModules();
    }
  });
});

// ---------------------------------------------------------------------------
// Language preference bootstrap (first-paint non-blocking hand-over)
// ---------------------------------------------------------------------------

// The server always renders Hebrew, so the body is hidden for the hand-over to a saved language only when
// there is a hand-over to hide. A first-time or Hebrew visitor must see the server HTML immediately: it must
// never wait for the client bundle to download, parse and hydrate.

interface FakeDocument {
  documentElement: { setAttribute: ReturnType<typeof vi.fn>; removeAttribute: ReturnType<typeof vi.fn> };
}

function runBootstrap(script: string, storage: { getItem: (key: string) => string | null }) {
  const document: FakeDocument = {
    documentElement: { setAttribute: vi.fn(), removeAttribute: vi.fn() },
  };
  const timers: Array<{ callback: () => void; delay: number }> = [];
  const window = { setTimeout: (callback: () => void, delay: number) => timers.push({ callback, delay }) };
  new Function('localStorage', 'document', 'window', script)(storage, document, window);
  return { root: document.documentElement, timers };
}

const storageWith = (value: string | null) => ({ getItem: (key: string) => (key === 'simdream_lang' ? value : null) });

describe('languagePreferenceBootstrap', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('does not hide the page for a first-time visitor with no saved language', () => {
    const script = languagePreferenceBootstrap(undefined);
    expect(script).not.toBeNull();
    const { root, timers } = runBootstrap(script!, storageWith(null));
    expect(root.setAttribute).not.toHaveBeenCalled();
    expect(timers).toHaveLength(0);
  });

  it('does not hide the page when the saved language is Hebrew, the language the server renders', () => {
    const { root } = runBootstrap(languagePreferenceBootstrap(undefined)!, storageWith('he'));
    expect(root.setAttribute).not.toHaveBeenCalled();
  });

  it.each(['en', 'ru', 'fr', 'ar', 'es', 'de'])(
    'hides only the hand-over to a saved %s and reveals it after the fail-safe',
    (saved) => {
      const { root, timers } = runBootstrap(languagePreferenceBootstrap(undefined)!, storageWith(saved));
      expect(root.setAttribute).toHaveBeenCalledWith('data-language-pending', 'true');
      expect(timers).toHaveLength(1);
      expect(timers[0].delay).toBe(3000);
      timers[0].callback();
      expect(root.removeAttribute).toHaveBeenCalledWith('data-language-pending');
    }
  );

  it('ignores an unsupported saved value instead of hiding the page', () => {
    const { root } = runBootstrap(languagePreferenceBootstrap(undefined)!, storageWith('klingon'));
    expect(root.setAttribute).not.toHaveBeenCalled();
  });

  it('never throws when storage is blocked, and leaves the page visible', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
    };
    const { root } = runBootstrap(languagePreferenceBootstrap(undefined)!, blocked);
    expect(root.setAttribute).not.toHaveBeenCalled();
  });

  it('emits no script when the server already rendered a routed locale, because nothing is handed over', () => {
    expect(languagePreferenceBootstrap('en')).toBeNull();
    expect(languagePreferenceBootstrap('ru')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Wix Multilingual URL locale routing
// ---------------------------------------------------------------------------

describe('Wix Multilingual URL routing', () => {
  it('recognizes the six supported secondary language URL prefixes', () => {
    expect(languageFromLocalePathname('/en/book')).toBe('en');
    expect(languageFromLocalePathname('/ar')).toBe('ar');
    expect(languageFromLocalePathname('/de/book')).toBe('de');
    expect(languageFromLocalePathname('/he/book')).toBeNull();
    expect(languageFromLocalePathname('/pt/book')).toBeNull();
  });

  it('removes only a supported secondary locale prefix before the Next route resolves', () => {
    expect(stripLocalePrefix('/en/book')).toBe('/book');
    expect(stripLocalePrefix('/fr')).toBe('/');
    expect(stripLocalePrefix('/de/book')).toBe('/book');
    expect(stripLocalePrefix('/book')).toBe('/book');
    expect(stripLocalePrefix('/pt/book')).toBe('/pt/book');
  });

  it('creates canonical language URLs while retaining query strings and fragments', () => {
    expect(localizeInternalHref('/book?package=captains-command-60#checkout', 'en')).toBe(
      '/en/book?package=captains-command-60#checkout'
    );
    expect(localizeInternalHref('/en/book?package=captains-command-60', 'fr')).toBe(
      '/fr/book?package=captains-command-60'
    );
    expect(localizeInternalHref('/fr/book#checkout', 'he')).toBe('/book#checkout');
    expect(localizeInternalHref('https://example.com/book', 'es')).toBe('https://example.com/book');
    expect(localizeInternalHref('#plans', 'ru')).toBe('#plans');
  });
});
