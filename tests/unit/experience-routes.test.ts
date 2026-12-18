import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const navMockState = vi.hoisted(() => ({
  routedLocale: null as string | null,
  pathname: '/experiences',
}));

vi.mock('next/headers', () => ({
  headers: async () => new Headers(navMockState.routedLocale ? { 'x-simdream-locale': navMockState.routedLocale } : {}),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => navMockState.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

import ExperiencesPage from '@/app/(public)/experiences/page';
import { RouteIntentBanner } from '@/components/booking/RouteIntentBanner';
import { WorldTrioDialog } from '@/components/experiences/WorldTrioDialog';
import { WorldTrioDialogBody } from '@/components/experiences/WorldTrioDialogBody';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import {
  WORLD_TRIO_ADDON_IDS,
  isWorldTrioAddonId,
  packageHasWorldTrio,
} from '@/lib/data/experience-routes-meta';
import { WORLD_TRIO_MODAL_COPY } from '@/components/experiences/world-trio-modal-copy';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { SUBSCRIPTION_SECTION_COPY } from '@/lib/data/subscription-passes';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { getServerLocaleBundle } from '@/lib/i18n/server-locale';
import { translations, type Language } from '@/lib/i18n/translations';
import { setNamespaceFallbackForTests } from '@/lib/i18n/use-namespace-copy';
import {
  ADVENTURES,
  EXPERIENCE_ROUTES_COPY,
  MINIMUM_ROUTE_REQUEST_MINUTES,
  ROUTE_REGIONS,
  WORLD_ROUTES,
  countRouteAirports,
  findOnRequestWorldRoute,
} from '@/lib/data/experience-routes';
import { ADVENTURES_META, WORLD_ROUTES_META } from '@/lib/data/experience-routes-meta';
import { EXPERIENCES_COPY_HE } from '@/lib/data/experience-routes-he';
import { EXPERIENCES_NAMESPACE_COPY } from '@/lib/data/experience-routes-namespace';
import {
  MINIMUM_ROUTE_REQUEST_MINUTES as INDEX_MIN_MINUTES,
  ON_REQUEST_ROUTE_INDEX,
  ON_REQUEST_ROUTE_STATUS_COPY,
  getOnRequestRouteTitle,
} from '@/lib/data/on-request-route-index';
import {
  ALL_LANGUAGES as CODES,
  ARABIC_RE as ARABIC,
  FORBIDDEN_SCRIPTS,
  HEBREW_RE as HEBREW,
  stringLeaves as collectStringLeaves,
} from './_support/i18n-helpers';

/** ICAO location indicators are four upper-case letters (ICAO Doc 7910). */
const ICAO = /^[A-Z]{4}$/;
const IATA = /^[A-Z]{3}$/;

const invokeCopyFn = (fn: (...args: never[]) => unknown) =>
  String((fn as unknown as (n: number, a?: string, b?: string) => string)(90, '₪160', '₪290'));
const stringLeaves = (value: unknown, path = '') => collectStringLeaves(value, path, invokeCopyFn);

function copyFor(language: Language): Array<[string, string]> {
  return [
    ...stringLeaves(EXPERIENCE_ROUTES_COPY[language] ?? EXPERIENCE_ROUTES_COPY.en, 'section'),
    ...WORLD_ROUTES.flatMap((route) => stringLeaves(route.copy[language] ?? route.copy.en, route.id)),
    ...ADVENTURES.flatMap((adventure) => stringLeaves(adventure.copy[language] ?? adventure.copy.en, adventure.id)),
  ];
}

const TRIO_ADDON_IDS = FLIGHT_ADDONS.filter((addon) => /\bTrio\b/.test(addon.name)).map((addon) => addon.id);

describe('experience routes catalog: World Trios', () => {
  it('lists every World Trio sold as a booking add-on exactly once, with the catalog as price authority', () => {
    const listed = WORLD_ROUTES.filter((route) => route.addonId).map((route) => route.addonId);
    expect([...listed].sort()).toEqual([...TRIO_ADDON_IDS].sort());
    expect(TRIO_ADDON_IDS.length).toBeGreaterThanOrEqual(8);
    for (const route of WORLD_ROUTES) {
      if (!route.addonId) continue;
      const addon = FLIGHT_ADDONS.find((entry) => entry.id === route.addonId);
      expect(addon, route.id).toBeDefined();
      // The section displays the add-on price and minutes; the route never carries its own.
      expect(route).not.toHaveProperty('priceIls');
      expect(route).not.toHaveProperty('durationMinutes');
    }
  });

  it('proposes additional on-request routes beyond the bookable add-ons', () => {
    const onRequest = WORLD_ROUTES.filter((route) => !route.addonId);
    expect(onRequest.length).toBeGreaterThanOrEqual(6);
    expect(onRequest.some((route) => route.region === 'israel')).toBe(true);
  });

  it('flies exactly three real airports per trio, each airport curated once across the catalog', () => {
    const seen = new Map<string, string>();
    for (const route of WORLD_ROUTES) {
      expect(route.airports, route.id).toHaveLength(3);
      for (const airport of route.airports) {
        expect(airport.icao, `${route.id} ICAO`).toMatch(ICAO);
        expect(airport.iata, `${route.id} IATA`).toMatch(IATA);
        expect(seen.get(airport.icao), `${airport.icao} appears in ${seen.get(airport.icao)} and ${route.id}`).toBeUndefined();
        seen.set(airport.icao, route.id);
      }
    }
    expect(countRouteAirports()).toBe(WORLD_ROUTES.length * 3);
  });

  it('matches the airports named in the bookable add-on titles', () => {
    for (const route of WORLD_ROUTES) {
      if (!route.addonId) continue;
      const addon = FLIGHT_ADDONS.find((entry) => entry.id === route.addonId)!;
      for (const airport of route.airports) {
        expect(addon.name, `${route.id} ${airport.icao}`).toContain(`(${airport.icao})`);
      }
    }
  });

  it('uses unique ids, known regions and a 1–5 captain rating', () => {
    const ids = [...WORLD_ROUTES, ...ADVENTURES].map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const route of WORLD_ROUTES) {
      expect(ROUTE_REGIONS).toContain(route.region);
      expect(route.difficulty).toBeGreaterThanOrEqual(1);
      expect(route.difficulty).toBeLessThanOrEqual(5);
    }
    // Every region filter shows at least one route.
    for (const region of ROUTE_REGIONS) {
      expect(WORLD_ROUTES.some((route) => route.region === region), region).toBe(true);
    }
  });

  it('keeps adventures tied to a session length the catalog sells', () => {
    expect(ADVENTURES.length).toBeGreaterThanOrEqual(5);
    for (const adventure of ADVENTURES) {
      expect([45, 60, 90]).toContain(adventure.minimumSessionMinutes);
    }
  });
});

describe('experience routes catalog: five-language discipline (AGENTS.md section 5)', () => {
  it.each(CODES)('provides complete copy in %s with three airport descriptions per trio', (code) => {
    for (const route of WORLD_ROUTES) {
      const copy = route.copy[code] ?? route.copy.en;
      expect(copy, `${route.id} ${code}`).toBeDefined();
      expect(copy.airports).toHaveLength(3);
      expect(copy.bestFor.length).toBeGreaterThanOrEqual(2);
      expect(copy.pilotNote.length).toBeGreaterThan(40);
    }
    for (const adventure of ADVENTURES) {
      expect(adventure.copy[code] ?? adventure.copy.en, `${adventure.id} ${code}`).toBeDefined();
    }
    const leaves = copyFor(code);
    expect(leaves.length).toBeGreaterThan(200);
    expect(leaves.filter(([, text]) => text.trim() === '').map(([path]) => path)).toEqual([]);
  });

  it.each(CODES.filter((code) => code !== 'en'))('gives %s the same copy key tree as English', (code) => {
    const shape = (language: Language) => copyFor(language).map(([path]) => path);
    expect(shape(code)).toEqual(shape('en'));
  });

  it.each(CODES)('keeps foreign scripts out of %s copy', (code) => {
    const leaks = copyFor(code).filter(([, text]) => FORBIDDEN_SCRIPTS[code].some(({ pattern }) => pattern.test(text)));
    expect(leaks).toEqual([]);
  });

  it.each(['he', 'ar'] as const)('writes %s copy in its own script, not in English', (code) => {
    const own = code === 'he' ? HEBREW : ARABIC;
    const prose = copyFor(code).filter(([path]) => /pilotNote|tagline|subtitle|description/.test(path));
    expect(prose.length).toBeGreaterThan(20);
    expect(prose.filter(([, text]) => !own.test(text))).toEqual([]);
  });

  it('formats the dynamic labels with the live promo minutes and never hardcodes legacy 100-min/+₪290 copy', () => {
    for (const code of CODES) {
      const copy = EXPERIENCE_ROUTES_COPY[code] ?? EXPERIENCE_ROUTES_COPY.en;
      expect(copy.extraMinutes(90, '₪160', '₪290')).toContain('90');
      expect(copy.bookTrioCta(90, '₪850')).toContain('90');
      expect(copy.bookTrioCta(90, '₪850')).toContain('₪850');
      expect(copy.bookableBadge(90)).toContain('90');
      expect(copy.fromSession(90)).toContain('90');

      const sectionLeaves = stringLeaves(copy, 'section');
      for (const [leafPath, text] of sectionLeaves) {
        expect(text, `${code}.${leafPath}`).not.toMatch(/100\s*(min|דק|мин|دقيقة|Min)/i);
        expect(text, `${code}.${leafPath}`).not.toMatch(/\+40m|\+₪290/);
      }
    }
  });

  it.each(CODES)('supplies a complete route-request booking handoff in %s', (code) => {
    const copy = EXPERIENCE_ROUTES_COPY[code] ?? EXPERIENCE_ROUTES_COPY.en;
    expect(copy.routeRequestEyebrow.trim()).not.toHaveLength(0);
    expect(copy.routeRequestDescription.trim()).not.toHaveLength(0);
    expect(copy.routeRequest90Description.trim()).not.toHaveLength(0);
    expect(copy.onRequest90Badge.trim()).not.toHaveLength(0);
    expect(copy.requestRoute90Cta.trim()).not.toHaveLength(0);
    expect(copy.routeRequestSaved.trim()).not.toHaveLength(0);
    expect(copy.routeRequestConfirmation.trim()).not.toHaveLength(0);
    expect(copy.includedPillarTitle).toContain('60');
    expect(copy.includedPillarTitle).toContain('90');
    expect(copy.howItWorksSubtitle).toContain('60');
    expect(copy.howItWorksSubtitle).toContain('90');
    expect(copy.onRequestHint).toContain('60');
    expect(copy.onRequestHint).toContain('90');
  });

  it('resolves only non-priced World Trios as captain-confirmed requests', () => {
    const requestable = WORLD_ROUTES.filter((route) => !route.addonId);
    expect(MINIMUM_ROUTE_REQUEST_MINUTES).toBe(60);
    expect(INDEX_MIN_MINUTES).toBe(MINIMUM_ROUTE_REQUEST_MINUTES);
    expect(requestable).not.toHaveLength(0);
    expect(ON_REQUEST_ROUTE_INDEX).toEqual(
      requestable.map((route) => ({ id: route.id, enTitle: route.copy.en.title }))
    );
    for (const route of requestable) {
      expect(findOnRequestWorldRoute(route.id)).toBe(route);
    }
    for (const route of WORLD_ROUTES.filter((route) => route.addonId)) {
      expect(findOnRequestWorldRoute(route.id)).toBeUndefined();
    }
  });

  it('keeps slim on-request-route-index titles and status copy in exact parity with full experience-routes across all 7 languages', () => {
    for (const code of CODES) {
      const fullCopy = EXPERIENCE_ROUTES_COPY[code] ?? EXPERIENCE_ROUTES_COPY.en;
      expect(ON_REQUEST_ROUTE_STATUS_COPY[code]).toEqual({
        routeRequestSaved: fullCopy.routeRequestSaved,
        routeRequestConfirmation: fullCopy.routeRequestConfirmation,
      });
      for (const summary of ON_REQUEST_ROUTE_INDEX) {
        const fullRoute = WORLD_ROUTES.find((r) => r.id === summary.id)!;
        const expectedTitle = (fullRoute.copy[code] ?? fullRoute.copy.en).title;
        expect(getOnRequestRouteTitle(summary.id, code)).toBe(expectedTitle);
      }
    }
    expect(getOnRequestRouteTitle(undefined, 'he')).toBeUndefined();
    expect(getOnRequestRouteTitle('unknown-route', 'en')).toBeUndefined();
  });

  it('keeps slim experience-routes-meta and Hebrew SSR copy in exact parity with full experience-routes', () => {
    expect(WORLD_ROUTES_META).toEqual(WORLD_ROUTES.map(({ copy: _copy, ...meta }) => meta));
    expect(ADVENTURES_META).toEqual(ADVENTURES.map(({ copy: _copy, ...meta }) => meta));
    expect(EXPERIENCES_COPY_HE).toEqual(EXPERIENCES_NAMESPACE_COPY.he);
  });
});

// ---------------------------------------------------------------------------
// /<lang>/experiences Server Component SSR
// ---------------------------------------------------------------------------

function decodeHtmlEntities(html: string): string {
  return html
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&');
}

async function renderExperiencesSsr(locale: Language): Promise<string> {
  navMockState.routedLocale = locale === 'he' ? null : locale;
  navMockState.pathname = locale === 'he' ? '/experiences' : `/${locale}/experiences`;

  // Disable the unit-test namespace fallback so SSR must rely on the Server Component's
  // `getServerNamespaceCopy('experiences', initialLanguage)` slice, matching production.
  setNamespaceFallbackForTests(null);
  const pageElement = await ExperiencesPage();
  return decodeHtmlEntities(
    renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: locale,
        routedLanguage: locale === 'he' ? undefined : locale,
        initialBundle: await getServerLocaleBundle(locale),
        children: pageElement,
      })
    )
  );
}

describe('/<lang>/experiences Server Component SSR', () => {
  afterEach(() => {
    navMockState.routedLocale = null;
    navMockState.pathname = '/experiences';
    setNamespaceFallbackForTests((namespace, language) => resolveNamespaceCopy(namespace, language));
  });

  it.each<['en' | 'ru' | 'ar' | 'he', boolean]>([
    ['en', false],
    ['ru', false],
    ['ar', true],
    ['he', false],
  ])('renders /%s/experiences SSR in its own locale without Hebrew flash', async (locale, checkArabicBidi) => {
    const html = await renderExperiencesSsr(locale);
    const ns = EXPERIENCES_NAMESPACE_COPY[locale];

    expect(html).toContain(translations[locale].experiences.title);
    expect(html).toContain(ns.section.title);
    expect(html).toContain(ns.routes['route-extreme-airports'].title);
    if (locale !== 'he') {
      expect(html).toContain(translations[locale].experiences.subtitle);
      expect(html).toContain(translations[locale].packages['pkg-captain-60'].title);
      expect(html).toContain(SUBSCRIPTION_SECTION_COPY[locale].title);
      expect(html).toContain(ns.adventures['adventure-dead-sea-low-pass'].title);
      expect(html).not.toMatch(HEBREW);
    }
    if (checkArabicBidi) {
      expect(html).toContain('<bdi dir="ltr" class="tabular-nums">10 × 60</bdi>');
      expect(html).toMatch(/<bdi dir="ltr">\$\d+ USD<\/bdi>/);
    }
  });
});

// ---------------------------------------------------------------------------
// World Trio explainer modal and triggers
// ---------------------------------------------------------------------------

function renderDialogInLanguage(language: Language, element: React.ReactElement): string {
  navMockState.pathname = `/${language}/book`;
  return renderToStaticMarkup(React.createElement(LanguageProvider, { initialLanguage: language, children: element }));
}

const renderBody = (
  language: Language,
  opts: { initialAddonId?: string | null; openGuideInNewTab?: boolean } = {}
) =>
  renderDialogInLanguage(
    language,
    React.createElement(WorldTrioDialogBody, {
      initialAddonId: opts.initialAddonId ?? null,
      openGuideInNewTab: opts.openGuideInNewTab ?? false,
      onClose: vi.fn(),
    })
  );

describe('World Trio explainer modal and triggers', () => {
  afterEach(() => {
    navMockState.pathname = '/experiences';
    setNamespaceFallbackForTests((namespace, language) => resolveNamespaceCopy(namespace, language));
  });

  it('stays in exact sync with bookable World Trio routes in catalog', () => {
    const routeAddonIds = WORLD_ROUTES.filter((r) => r.addonId).map((r) => r.addonId as string);
    const catalogTrioIds = FLIGHT_ADDONS.filter((a) => /\bTrio\b/.test(a.name)).map((a) => a.id);
    expect([...WORLD_TRIO_ADDON_IDS].sort()).toEqual([...routeAddonIds].sort());
    expect([...WORLD_TRIO_ADDON_IDS].sort()).toEqual([...catalogTrioIds].sort());
    expect(isWorldTrioAddonId('addon-extreme-airports')).toBe(true);
    expect(isWorldTrioAddonId('addon-cold-dark')).toBe(false);
  });

  it('matches only 60m+ recreational packages for packageHasWorldTrio', () => {
    for (const pkg of SIMULATOR_PACKAGES) {
      expect(packageHasWorldTrio(pkg), pkg.id).toBe(pkg.category === 'recreational' && pkg.durationMinutes >= 60);
    }
  });

  it('provides clean, script-safe, debranded copy for all 7 locales', () => {
    for (const locale of CODES) {
      for (const [key, value] of Object.entries(WORLD_TRIO_MODAL_COPY[locale])) {
        expect(value.trim().length, `${locale}.${key}`).toBeGreaterThan(0);
        expect(value.toLowerCase(), `${locale}.${key}`).not.toContain('wix');
        for (const { pattern } of FORBIDDEN_SCRIPTS[locale]) expect(pattern.test(value), `${locale}.${key} leaked script`).toBe(false);
      }
    }
  });

  it('renders nothing when WorldTrioDialog is closed', () => {
    expect(renderToStaticMarkup(React.createElement(WorldTrioDialog, { open: false, onClose: vi.fn() }))).toBe('');
  });

  it('renders focused Trio mode, catalog mode, loading skeleton without Hebrew flash, and context triggers', () => {
    const focused = renderBody('en', { initialAddonId: 'addon-extreme-airports', openGuideInNewTab: true });
    for (const token of ['data-world-trio-focused="route-extreme-airports"', '<bdi dir="ltr"', 'VQPR', 'VHHX', 'LOWI', WORLD_TRIO_MODAL_COPY.en.browseAllTrios, '/experiences#world-routes', 'target="_blank"']) {
      expect(focused).toContain(token);
    }

    const catalog = renderBody('en');
    expect(catalog).toContain('data-world-trio-catalog');
    expect(catalog).toContain('VQPR');
    expect(catalog).toContain('/experiences#world-routes');
    expect(catalog).not.toContain('target="_blank"');

    setNamespaceFallbackForTests(null);
    const loading = renderBody('fr');
    expect(loading).toContain('data-world-trio-loading');
    expect(loading).not.toMatch(HEBREW);

    setNamespaceFallbackForTests((namespace, language) => resolveNamespaceCopy(namespace, language));
    const generalHtml = renderDialogInLanguage('en', React.createElement(WorldTrioTrigger, {}));
    const focusedHtml = renderDialogInLanguage('en', React.createElement(WorldTrioTrigger, { addonId: 'addon-extreme-airports' }));
    expect(generalHtml).toContain('data-world-trio-trigger="general"');
    expect(generalHtml).toContain(WORLD_TRIO_MODAL_COPY.en.whatIsWorldTrio);
    expect(focusedHtml).toContain('data-world-trio-trigger="addon-extreme-airports"');
    expect(focusedHtml).toContain(WORLD_TRIO_MODAL_COPY.en.inspectTrioRoute.replace('&', '&amp;'));
  });

  it('wires 90-minute on-request Wave 2 trios to ultimate-aviator-90 and renders their 90m badges', async () => {
    const html = await renderExperiencesSsr('en');
    expect(html).toContain('data-world-route="route-isafjordur-aurora"');
    expect(html).toContain('data-world-route="route-ifr-easter-eggs"');
    expect(html).toContain('data-world-route="route-new-seven-wonders"');
    expect(html).toContain('data-world-route="route-ifr-torture-test"');
    expect(html).toContain('/en/book?package=ultimate-aviator-90&route=route-new-seven-wonders');
    expect(html).toContain('/en/book?package=ultimate-aviator-90&route=route-ifr-torture-test');
    expect(html).toContain(EXPERIENCE_ROUTES_COPY.en.onRequest90Badge);
    expect(html).toContain(EXPERIENCE_ROUTES_COPY.en.requestRoute90Cta);

    setNamespaceFallbackForTests((namespace, language) => resolveNamespaceCopy(namespace, language));
    const catalogHtml = renderBody('en');
    expect(catalogHtml).toContain(EXPERIENCE_ROUTES_COPY.en.onRequest90Badge);
    expect(catalogHtml).toContain(EXPERIENCE_ROUTES_COPY.en.onRequestBadge);

    const route90 = WORLD_ROUTES_META.find((r) => r.id === 'route-new-seven-wonders')!;
    const route60 = WORLD_ROUTES_META.find((r) => r.id === 'route-israel-home-skies')!;
    const banner90 = renderDialogInLanguage(
      'en',
      React.createElement(RouteIntentBanner, {
        selectedRoute: route90,
        requestedRoute: route90,
        experiencesCopy: EXPERIENCES_NAMESPACE_COPY.en,
        selectedRouteAddon: undefined,
        hasSelectedRouteAddon: false,
        isNoiseFreeBooking: false,
      })
    );
    expect(banner90).toContain(EXPERIENCE_ROUTES_COPY.en.routeRequest90Description);
    expect(banner90).not.toContain(EXPERIENCE_ROUTES_COPY.en.routeRequestDescription);

    const banner60 = renderDialogInLanguage(
      'en',
      React.createElement(RouteIntentBanner, {
        selectedRoute: route60,
        requestedRoute: route60,
        experiencesCopy: EXPERIENCES_NAMESPACE_COPY.en,
        selectedRouteAddon: undefined,
        hasSelectedRouteAddon: false,
        isNoiseFreeBooking: false,
      })
    );
    expect(banner60).toContain(EXPERIENCE_ROUTES_COPY.en.routeRequestDescription);
  });
});
