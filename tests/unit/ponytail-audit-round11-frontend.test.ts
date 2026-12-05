import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

import { LiveMetarBar } from '@/components/layout/LiveMetarBar';
import { ABOUT_COPY } from '@/components/about/about-copy';
import { PRO_COPY } from '@/components/pro/pro-copy';
import { STOREFRONT_ADDON_COPY, STOREFRONT_CALENDAR_COPY } from '@/components/scheduler/storefront-copy';
import { ROUTE_ORIGIN_PRESETS } from '@/lib/config/facility-info';
import { PRESET_LOCALIZATIONS, getPresetLabel, getPresetSteps } from '@/lib/contact/preset-localizations';
import { loadBlogPosts, resetBlogPostsCacheForTests } from '@/lib/data/blog-posts';
import { loadBlogSeoData, resetBlogSeoCacheForTests } from '@/lib/data/blog-seo';
import { ADVENTURES, EXPERIENCE_ROUTES_COPY, WORLD_ROUTES } from '@/lib/data/experience-routes';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { SUBSCRIPTION_PASSES, SUBSCRIPTION_SECTION_COPY } from '@/lib/data/subscription-passes';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { LANGUAGES, type Language, type LocalizedRecord } from '@/lib/i18n/languages';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } from '@/lib/i18n/translations';
import { WIX_SUBSCRIPTION_BOOKING_COPY } from '@/lib/i18n/wix-subscription-booking-copy';
import {
  getBirthdayExample,
  getConsumerTrackSavingPercent,
  getDaytimePromotion,
  getGiftCardRange,
  getProTrackSavingRange,
} from '@/lib/offers/offers-data';
import type { LocaleBundle } from '@/lib/i18n/locale-bundle';
import { REPO_ROOT } from './_support/source';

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

afterEach(() => {
  resetBlogPostsCacheForTests();
  resetBlogSeoCacheForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('#1 blog workerd safety: no shared inflightLoad Promises', () => {
  it('removes module-level inflightLoad from blog-posts.ts and blog-seo.ts while keeping value caches', async () => {
    const blogPostsSrc = readFileSync(path.join(REPO_ROOT, 'lib/data/blog-posts.ts'), 'utf8');
    const blogSeoSrc = readFileSync(path.join(REPO_ROOT, 'lib/data/blog-seo.ts'), 'utf8');
    expect(blogPostsSrc).not.toContain('inflightLoad');
    expect(blogSeoSrc).not.toContain('inflightLoad');

    const [firstPosts, secondPosts] = await Promise.all([loadBlogPosts(), loadBlogPosts()]);
    expect(firstPosts.length).toBeGreaterThan(0);
    expect(secondPosts.length).toBe(firstPosts.length);
    // Independent cold-start loads (no shared inflightLoad Promise), then warm value cache hit:
    const warmPostsA = await loadBlogPosts();
    const warmPostsB = await loadBlogPosts();
    expect(warmPostsB).toBe(warmPostsA);

    const [firstSeo, secondSeo] = await Promise.all([loadBlogSeoData(), loadBlogSeoData()]);
    expect(firstSeo).not.toBeNull();
    expect(secondSeo).not.toBeNull();
    const warmSeoA = await loadBlogSeoData();
    const warmSeoB = await loadBlogSeoData();
    expect(warmSeoB).toBe(warmSeoA);
  });
});

describe('#7 language switch persistence and out-of-order fetch race', () => {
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

    // Lightweight synchronous hook runner to execute LanguageProvider's real effects & setLanguage.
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

      // Initial mount on /en while SSR sent Hebrew bundle: mount effect kicks off /data/i18n/en.json.
      render();
      const mountEffect = effects[0]!;
      mountEffect();
      expect(fetchMock).toHaveBeenCalledWith('/data/i18n/en.json', { cache: 'force-cache' });
      expect(store.get('simdream_lang')).toBe('en');

      // User immediately switches to Hebrew ('he' is already cached from initialBundle) before /en.json resolves.
      latestContext!.setLanguage('he');
      expect(store.get('simdream_lang')).toBe('he');
      render();
      expect(latestContext!.language).toBe('he');
      expect(latestContext!.languageResolved).toBe(true);

      // Delayed /en.json from mount effect finally resolves: must be ignored!
      enFetch.resolve(new Response(JSON.stringify(bundleFor('en')), { status: 200 }));
      await Promise.resolve();
      await Promise.resolve();
      render();
      expect(latestContext!.language).toBe('he');
      expect(store.get('simdream_lang')).toBe('he');

      // Now user switches to 'fr' (async fetch) — preference MUST persist synchronously before fetch resolves.
      latestContext!.setLanguage('fr');
      expect(store.get('simdream_lang')).toBe('fr');

      // Before 'fr' resolves, user switches to 'de'. 'de' resolves first, then stale 'fr' resolves later.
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

describe('#8 LiveMetarBar Arabic Western Latin numerals and IntlText', () => {
  it('renders Western Latin digits (never Arabic-Indic ٠-٩) for Arabic review counts and uses IntlText', () => {
    const html = renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: 'ar',
        initialBundle: bundleFor('ar'),
        children: React.createElement(LiveMetarBar),
      })
    );
    const countMatch = /data-google-review-count[^>]*>([\s\S]*?)<\/span>\s*<\/span>|<span data-google-review-count[^>]*>([\s\S]*?)<\/span>/.exec(html);
    expect(countMatch).not.toBeNull();
    expect(html).not.toMatch(/[٠-٩]/);

    const src = readFileSync(path.join(REPO_ROOT, 'components/layout/LiveMetarBar.tsx'), 'utf8');
    expect(src).toContain("ar: 'ar-u-nu-latn'");
    expect(src).toContain('<IntlText>{formattedCount}</IntlText>');
  });
});

describe('#16 Brand Daylight gradients, contact presets (es/de), and full 7-locale LocalizedRecord', () => {
  it('maps orange-950/40 and emerald-950/40 gradient stops in Brand Daylight', () => {
    const css = readFileSync(path.join(REPO_ROOT, 'app/globals.css'), 'utf8');
    expect(css).toMatch(/html\[data-ui="brand"\]\s+\.from-orange-950\\\/40\s*\{\s*--tw-gradient-from:\s*#fff5f1\s*!important;/);
    expect(css).toMatch(/html\[data-ui="brand"\]\s+\.from-emerald-950\\\/40\s*\{\s*--tw-gradient-from:\s*#ecfdf5\s*!important;/);
  });

  it('ships Spanish (es) and German (de) contact route preset translations without English fallback', () => {
    for (const preset of ROUTE_ORIGIN_PRESETS) {
      expect(PRESET_LOCALIZATIONS[preset.id]?.es).toBeDefined();
      expect(PRESET_LOCALIZATIONS[preset.id]?.de).toBeDefined();
      for (const lang of ['es', 'de'] as const) {
        expect(getPresetLabel(preset, lang)).not.toBe(preset.labelEn);
        expect(getPresetSteps(preset, lang, 'transit')).not.toBe(preset.transitStepsEn);
        expect(getPresetSteps(preset, lang, 'driving')).not.toBe(preset.drivingStepsEn);
      }
    }
  });

  it('tightens LocalizedRecord<T> to Record<Language, T> and ships idiomatic es across all 8 copy tables', () => {
    const strictCheck: LocalizedRecord<number> = { en: 1, he: 2, ru: 3, fr: 4, ar: 5, es: 6, de: 7 };
    expect(Object.keys(strictCheck).sort()).toEqual(LANGUAGES.map((l) => l.code).sort());

    const languagesSrc = readFileSync(path.join(REPO_ROOT, 'lib/i18n/languages.ts'), 'utf8');
    expect(languagesSrc).toContain('export type LocalizedRecord<T> = Record<Language, T>;');

    expect(PRO_COPY.es.heroTitle).not.toBe(PRO_COPY.en.heroTitle);
    expect(ABOUT_COPY.es.heroTitle).not.toBe(ABOUT_COPY.en.heroTitle);
    expect(STOREFRONT_CALENDAR_COPY.es.departureTitle).not.toBe(STOREFRONT_CALENDAR_COPY.en.departureTitle);
    expect(STOREFRONT_ADDON_COPY.es.selectedPlanTitle).not.toBe(STOREFRONT_ADDON_COPY.en.selectedPlanTitle);
    expect(SUBSCRIPTION_SECTION_COPY.es.title).not.toBe(SUBSCRIPTION_SECTION_COPY.en.title);
    for (const pass of SUBSCRIPTION_PASSES) {
      expect(pass.copy.es.title).not.toBe(pass.copy.en.title);
      expect(pass.copy.es.curriculum).toHaveLength(pass.copy.en.curriculum.length);
    }
    expect(SUBSCRIPTION_PAGE_COPY.es.heroTitle).not.toBe(SUBSCRIPTION_PAGE_COPY.en.heroTitle);
    expect(EXPERIENCE_ROUTES_COPY.es.title).not.toBe(EXPERIENCE_ROUTES_COPY.en.title);
    for (const route of WORLD_ROUTES) {
      expect(route.copy.es.title).not.toBe(route.copy.en.title);
      expect(route.copy.es.airports).toHaveLength(route.airports.length);
    }
    for (const adventure of ADVENTURES) {
      expect(adventure.copy.es.title).not.toBe(adventure.copy.en.title);
    }
    expect(WIX_SUBSCRIPTION_BOOKING_COPY.es.title).not.toBe(WIX_SUBSCRIPTION_BOOKING_COPY.en.title);
    const thankYouSrc = readFileSync(path.join(REPO_ROOT, 'app/(public)/subscriptions/thank-you/page.tsx'), 'utf8');
    expect(thankYouSrc).toContain("badge: 'COMPRA CONFIRMADA'");
  });
});

describe('#17 offers client bundle diet: server-computed numeric props, zero subscription-passes in client JS', () => {
  it('passes plain numbers from Server Component page.tsx and removes subscription-passes & language prop from client UI', () => {
    const offersPageSrc = readFileSync(path.join(REPO_ROOT, 'app/(public)/offers/page.tsx'), 'utf8');
    const moreOffersSrc = readFileSync(path.join(REPO_ROOT, 'components/offers/MoreOffersSection.tsx'), 'utf8');
    const birthdaySrc = readFileSync(path.join(REPO_ROOT, 'components/offers/BirthdaySection.tsx'), 'utf8');
    const offersContentSrc = readFileSync(path.join(REPO_ROOT, 'components/offers/OffersPageContent.tsx'), 'utf8');

    expect(offersPageSrc).toContain('getConsumerTrackSavingPercent');
    expect(offersPageSrc).toContain('getProTrackSavingRange');
    expect(offersPageSrc).toContain('consumerTrackSavingPercent=');
    expect(offersPageSrc).toContain('proTrackSavingMinPercent=');
    expect(offersPageSrc).toContain('proTrackSavingMaxPercent=');

    for (const clientSrc of [moreOffersSrc, birthdaySrc, offersContentSrc]) {
      expect(clientSrc).not.toContain('@/lib/data/subscription-passes');
      expect(clientSrc).not.toMatch(/import\s+\{[^}]*\}\s+from\s+'@\/lib\/offers\/offers-data'/);
    }
    expect(moreOffersSrc).not.toMatch(/\blanguage\s*[:?,}]/);

    // Sanity-check the computed numeric values from the registries.
    expect(getBirthdayExample().price.percent).toBeGreaterThan(0);
    expect(getDaytimePromotion().priceIls).toBeGreaterThan(0);
    expect(getGiftCardRange().minIls).toBeLessThan(getGiftCardRange().maxIls);
    expect(getConsumerTrackSavingPercent()).toBeGreaterThan(0);
    const proRange = getProTrackSavingRange();
    expect(proRange.minPercent).toBeGreaterThan(0);
    expect(proRange.maxPercent).toBeGreaterThanOrEqual(proRange.minPercent);
  });
});
