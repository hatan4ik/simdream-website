import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import blogSitemapEntries from '@/lib/data/blog-sitemap-entries.json';
import { resolveTrustedRequestOrigin } from '@/lib/data/static-json-loader';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { LANGUAGES } from '@/lib/i18n/translations';
import { importEdges, importEdgesOf, rel } from './_support/import-graph';
import { CF_CONTEXT_SYMBOL as CF_SYMBOL, REPO_ROOT, parseSource, sourceFiles, withDiskAbsent } from './_support/source';

/**
 * Guards for the Wix worker budget (docs/modules/wix-bundle-diet.md). The worker is bundled from
 * every server chunk, and a module that two Turbopack layers both import is bundled twice, so a
 * large table that a server component reaches by accident costs its size once per layer.
 */

const relative = rel;
const abs = (repoRel: string) => path.join(REPO_ROOT, repoRel);

/** True when the file imports a value (not only types) from a module whose specifier matches. */
function importsValueFrom(file: string, matches: (specifier: string) => boolean): boolean {
  const source = parseSource(file);
  return source.statements.some((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return false;
    if (!matches(statement.moduleSpecifier.text)) return false;
    const clause = statement.importClause;
    if (!clause) return true; // side-effect import
    if (clause.isTypeOnly) return false;
    if (clause.name) return true; // default import
    const bindings = clause.namedBindings;
    if (!bindings) return true;
    if (ts.isNamespaceImport(bindings)) return true;
    return bindings.elements.some((element) => !element.isTypeOnly);
  });
}

function expectNoValueImport(files: readonly string[], bannedResolvedPath: RegExp) {
  const offenders = files.flatMap((file) =>
    importEdgesOf(path.isAbsolute(file) ? file : abs(file))
      .filter((edge) => !edge.typeOnly && bannedResolvedPath.test(relative(edge.to)))
      .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`)
  );
  expect(offenders).toEqual([]);
}

function expectNoSpecifierImport(files: readonly string[], specifierRegex: RegExp) {
  const offenders = files
    .map((file) => (path.isAbsolute(file) ? file : abs(file)))
    .filter((file) => importsValueFrom(file, (specifier) => specifierRegex.test(specifier)))
    .map(relative);
  expect(offenders).toEqual([]);
}

describe('language codes (kept outside translations.ts)', () => {
  it('lists the interface languages in the order of LANGUAGES', () => {
    expect([...LANGUAGE_CODES]).toEqual(LANGUAGES.map((language) => language.code));
  });
});

describe('the root layout graph does not bundle the translation tables a second time', () => {
  const serverEntryFiles = [abs('app/layout.tsx'), ...sourceFiles('lib/seo'), ...sourceFiles('components/seo')];

  it('scans real files and blocks translations.ts/de.ts from server entrypoints, server-locale.ts, and Server Components', () => {
    expect(serverEntryFiles.length).toBeGreaterThan(5);
    expect(serverEntryFiles.some((file) => relative(file) === 'lib/seo/structured-data.ts')).toBe(true);
    for (const file of serverEntryFiles) expect(readFileSync(file, 'utf8').length, relative(file)).toBeGreaterThan(0);
    expectNoSpecifierImport(serverEntryFiles, /(^|\/)i18n\/translations$/);

    const serverComponents = sourceFiles('app').filter((file) => !/^\s*['"]use client['"];?/.test(readFileSync(file, 'utf8')));
    expectNoValueImport([abs('lib/i18n/server-locale.ts'), ...serverComponents], /^lib\/i18n\/(translations|de)\.ts$/);
  });
});

const CLIENT_ONLY_NAME = /(Intl|-intl|\.intl)\.tsx?$/;
const isClientOnly = (file: string) => CLIENT_ONLY_NAME.test(file);
const NON_HEBREW_COPY = /^lib\/legal\/content\/[a-z-]+\.(en|ru|fr|ar|es|de)\.ts$/;

describe('non-Hebrew copy stays out of the server graph', () => {
  const edges = importEdges();
  const clientOnlyFiles = [...new Set(edges.map((edge) => edge.to).filter(isClientOnly))];

  it('finds the client-only modules', () => {
    expect(clientOnlyFiles.map(relative)).toEqual(
      expect.arrayContaining(['lib/legal/loaders-intl.ts', 'components/legal/rules/RulesBodyIntl.tsx', 'components/legal/privacy/PrivacyBodyIntl.tsx'])
    );
  });

  it.each(clientOnlyFiles.map((file) => [relative(file), file] as const))(
    '%s is imported only through dynamic(..., { ssr: false }) or by another client-only module',
    (_name, file) => {
      const offenders = edges
        .filter((edge) => edge.to === file && !edge.typeOnly && !edge.dynamicSsrFalse && !isClientOnly(edge.from))
        .map((edge) => `${relative(edge.from)} ${edge.dynamicImport ? 'import()' : 'import'} (not ssr: false)`);
      expect(offenders).toEqual([]);
    }
  );

  it('keeps every non-Hebrew legal body behind a client-only loader', () => {
    const importers = edges
      .filter((edge) => NON_HEBREW_COPY.test(relative(edge.to)) && !edge.typeOnly && !isClientOnly(edge.from))
      .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`);
    expect(importers).toEqual([]);
  });
});

describe('the Wix birthday routes reach their shared modules through birthday-pricing-server first', () => {
  const server = abs('lib/wix/birthday-pricing-server.ts');
  const valueEdgesOf = (file: string) =>
    importEdgesOf(file).filter((edge) => !edge.typeOnly && !edge.dynamicImport && !edge.dynamicSsrFalse);
  const reachCache = new Map<string, Set<string>>();
  const reachable = (file: string): Set<string> => {
    const known = reachCache.get(file);
    if (known) return known;
    const reached = new Set<string>([file]);
    reachCache.set(file, reached);
    for (const edge of valueEdgesOf(file)) for (const target of reachable(edge.to)) reached.add(target);
    return reached;
  };
  const shared = [...reachable(server)].filter((file) => /^lib\/wix\/birthday-[a-z-]+\.ts$/.test(relative(file)));
  const routes = sourceFiles('app').filter((file) => /\/route\.ts$/.test(file) && valueEdgesOf(file).some((edge) => edge.to === server));

  it('finds the shared modules and the routes that import them', () => {
    expect(shared.map(relative)).toEqual(expect.arrayContaining(['lib/wix/birthday-pricing-server.ts', 'lib/wix/birthday-pricing-claim.ts']));
    expect(routes.map(relative)).toEqual(expect.arrayContaining([
      'app/api/offers/capabilities/route.ts',
      'app/api/wix/birthday-pricing/v1/calculate-price/route.ts',
      'app/api/wix/birthday/claim/route.ts',
    ]));
  });

  it.each(routes.map((file) => [relative(file), file] as const))(
    '%s imports nothing before birthday-pricing-server that reaches a lib/wix/birthday-* module',
    (_name, file) => {
      const edges = valueEdgesOf(file);
      const serverAt = edges.findIndex((edge) => edge.to === server);
      const early = edges
        .slice(0, serverAt)
        .filter((edge) => shared.some((module) => reachable(edge.to).has(module)))
        .map((edge) => relative(edge.to));
      expect(early).toEqual([]);
    }
  );
});

const SEVEN_LOCALE_SSR_SOURCES = new RegExp(
  '^(' + [
    'components/about/about-copy\\.ts', 'components/fear-of-flying/fear-copy\\.ts',
    'components/home/home-hero-spotlight-copy\\.ts', 'components/pro/pro-copy\\.ts',
    'lib/data/experience-routes-namespace\\.ts', 'lib/data/subscription-page-copy\\.ts',
    'lib/data/subscription-passes-namespace\\.ts',
  ].join('|') + ')$'
);

const SEVEN_LOCALE_CLIENT_HYDRATED_SOURCES = new RegExp(
  '^(' + [
    'components/consent/consent-copy\\.ts', 'components/scheduler/storefront-copy\\.ts',
    'components/scheduler/storefront-express-copy\\.ts', 'lib/scheduler/package-selector-copy\\.ts',
    'lib/i18n/booking-blueprint-copy\\.ts', 'lib/i18n/wix-subscription-booking-copy\\.ts',
    'lib/booking/client/upgrade-promo-copy\\.ts', 'lib/booking/client/extras-copy\\.ts',
    'lib/data/ground-school\\.ts', 'lib/discounts/birthday/copy\\.ts',
    'lib/loyalty/dashboard-vouchers-copy\\.ts', 'lib/loyalty/guest-benefits-copy\\.ts',
    'lib/loyalty/points-guide-copy\\.ts', 'lib/loyalty/crew-club-copy\\.ts',
    'lib/loyalty/crew-club-promo-copy\\.ts', 'lib/loyalty/member-copy/index\\.ts',
    'lib/loyalty/phase2-copy/index\\.ts', 'lib/offers/offers-copy\\.ts',
    'lib/offers/salute-heroes-copy\\.ts', 'lib/refund/copy/index\\.ts',
    'components/blog/blog-cta-copy\\.ts', 'components/contact/contact-copy\\.ts',
    'components/home/home-readouts-copy\\.ts', 'lib/ground-school/copy/index\\.ts',
    'lib/legal/index\\.ts', 'lib/legal/consent-copy\\.ts',
    'lib/legal/page-copy\\.ts', 'lib/legal/rules-headings\\.ts',
    'lib/data/subscription-thank-you-copy\\.ts', 'components/experiences/world-trio-modal-copy\\.ts',
  ].join('|') + ')$'
);

describe('Lean bundle isolation guards (blog sitemap index, route index, lazy Wix SDK & catalog split)', () => {
  it('keeps blog-sitemap-entries.json in exact parity with getAllBlogPosts() and member-client on @wix/sdk only', () => {
    const expected = getAllBlogPosts().map((post) => ({
      slug: post.slug,
      datePublished: post.datePublished,
      ...(post.dateModified ? { dateModified: post.dateModified } : {}),
    }));
    expect(blogSitemapEntries).toEqual(expected);

    const memberClientWixImports = parseSource(abs('lib/wix/member-client.ts')).statements.flatMap((s) =>
      ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier) && s.moduleSpecifier.text.startsWith('@wix/')
        ? [s.moduleSpecifier.text]
        : []
    );
    expect(memberClientWixImports).toEqual(['@wix/sdk']);
  });

  it.each<{ label: string; files: readonly string[]; bannedValue?: RegExp; bannedSpecifier?: RegExp }>([
    { label: 'sitemap off blog-posts.ts', files: ['app/sitemap.ts'], bannedSpecifier: /(^|\/)data\/blog-posts$/ },
    { label: 'AuthProvider off member-client & seed-data', files: ['lib/auth/auth-context.tsx'], bannedSpecifier: /(^|\/)(wix\/member-client|db\/seed-data)$/ },
    { label: 'mail handlers off experience-routes', files: ['lib/sendgrid.ts'], bannedSpecifier: /(^|\/)data\/experience-routes$/ },
    {
      label: '/experiences UI & intent off 7-locale experience-routes',
      files: [
        'app/(public)/experiences/page.tsx', 'components/experiences/ExperiencesView.tsx',
        'components/experiences/ExperiencesSubscriptionsSection.tsx', 'components/experiences/WorldRoutesSection.tsx',
        'components/experiences/RouteVisualShowcase.tsx', 'components/experiences/WorldTrioDialogBody.tsx',
        'components/booking/RouteIntentBanner.tsx', 'components/booking/hooks/use-booking-url-intent.ts',
        'components/contact/use-contact-url-prefill.ts',
      ],
      bannedValue: /^lib\/data\/experience-routes(-namespace|-section-copy|-expansion-west|-expansion-east|-wave2-[a-z-]+)?\.ts$/,
    },
    {
      label: 'RouteIntentBanner & WorldTrioDialogBody off experience-routes-he',
      files: ['components/booking/RouteIntentBanner.tsx', 'components/experiences/WorldTrioDialogBody.tsx'],
      bannedSpecifier: /(^|\/)data\/experience-routes-he(-wave2)?$/,
    },
    {
      label: '/experiences, /subscriptions, /pro & loyalty off 7-locale subscription-passes',
      files: [
        'components/experiences/ExperiencesView.tsx', 'components/experiences/ExperiencesSubscriptionsSection.tsx',
        'components/subscriptions/SubscriptionsView.tsx', 'components/subscriptions/SubscriptionPassCard.tsx',
        'components/subscriptions/useSubscriptionCheckout.ts', 'components/pro/ProSessionsView.tsx',
        'components/pro/ProTracksAndBridgeSection.tsx', 'components/contact/use-contact-url-prefill.ts',
        'app/api/subscriptions/checkout/route.ts', 'lib/offers/offers-data.ts', 'lib/wix/plans.ts',
        'lib/wix/loyalty-settlement.ts', 'lib/wix/loyalty-rank-history.ts',
      ],
      bannedValue: /^lib\/data\/subscription-passes(-namespace)?\.ts$/,
    },
    { label: 'member callback off member-client', files: ['app/wix/members/callback/page.tsx'], bannedSpecifier: /(^|\/)wix\/member-client$/ },
    { label: 'lib/wix/catalog off subscription-passes', files: ['lib/wix/catalog.ts'], bannedSpecifier: /(^|\/)data\/subscription-passes$/ },
    { label: 'server Wix client off @wix/*', files: ['lib/wix/client.ts'], bannedSpecifier: /^@wix\// },
    { label: 'birthday-pricing-config off zod', files: ['lib/wix/birthday-pricing-config.ts'], bannedSpecifier: /^zod$/ },
    {
      label: 'offers UI off subscription-passes & offers-data',
      files: ['components/offers/MoreOffersSection.tsx', 'components/offers/BirthdaySection.tsx', 'components/offers/OffersPageContent.tsx'],
      bannedSpecifier: /(^|\/)(data\/subscription-passes|offers\/offers-data)$/,
    },
    {
      label: 'HomeHeroSpotlight graph off 7-locale copy',
      files: ['components/home/HomeHeroSpotlight.tsx', 'components/home/HomeHero.tsx', 'components/home/HomePageView.tsx', 'components/home/home-hero-spotlight-specs.ts'],
      bannedValue: /^components\/home\/home-hero-spotlight-copy(-primary|-secondary)?\.ts$/,
    },
    {
      label: 'HomeHeroSpotlight modules off heavy catalogs',
      files: [
        'components/home/HomeHeroSpotlight.tsx', 'components/home/hero-spotlight-controller.ts',
        'components/home/home-hero-spotlight-specs.ts', 'components/home/home-hero-spotlight-copy.ts',
        'components/home/home-hero-spotlight-copy-primary.ts', 'components/home/home-hero-spotlight-copy-secondary.ts',
      ],
      bannedSpecifier: /(^|\/)(offers-data|subscription-passes|blog-slug-map)(\.json)?$/,
    },
    {
      label: 'Crew Club & booking loyalty UI off 7-locale barrels',
      files: [
        'components/crew-club/MemberCrewClubPanel.tsx', 'components/crew-club/MemberVoucherConverter.tsx',
        'components/crew-club/WingmanFriendClaimCard.tsx', 'components/crew-club/MemberRankPerksBar.tsx',
        'components/crew-club/MemberLedgerList.tsx', 'components/crew-club/MemberWingmanReferralCard.tsx',
        'components/booking/LoyaltyRedeemToggle.tsx', 'components/booking/GuestCrewClubPrompt.tsx',
        'components/booking/hooks/use-booking-loyalty.ts',
      ],
      bannedValue: /^lib\/loyalty\/(member-copy|phase2-copy)(\/index)?\.ts$/,
    },
    {
      label: 'Ground School checkout off gift-cards.ts',
      files: ['app/api/ground-school/checkout/route.ts', 'lib/wix/ground-school.ts'],
      bannedSpecifier: /(^|\/)gift-cards$/,
    },
    {
      label: 'server-namespace.ts off namespace-registry & 7-locale SSR sources',
      files: ['lib/i18n/server-namespace.ts'],
      bannedSpecifier: /(^|\/)namespace-registry$/,
      bannedValue: SEVEN_LOCALE_SSR_SOURCES,
    },
  ])('keeps $label', ({ files, bannedValue, bannedSpecifier }) => {
    if (bannedValue) expectNoValueImport(files, bannedValue);
    if (bannedSpecifier) expectNoSpecifierImport(files, bannedSpecifier);
  });

  it('keeps blog-slug-map.json, Hebrew legal bodies, and client-hydrated 7-locale namespaces out of Worker/UI graphs', () => {
    const runtimeFiles = [...sourceFiles('app'), ...sourceFiles('components'), ...sourceFiles('lib')];
    expectNoSpecifierImport(runtimeFiles, /(^|\/)blog-slug-map(\.json)?$/);

    const legalLoadersFile = abs('lib/legal/loaders.ts');
    expect(readFileSync(legalLoadersFile, 'utf8')).not.toMatch(/['"]\.\/content\//);
    expectNoSpecifierImport([legalLoadersFile], /(^|\/)content\//);

    const rulesCoreJsonOffenders = runtimeFiles
      .filter((file) => !isClientOnly(file))
      .filter((file) => /rules-core\.[a-z]{2}\.json/.test(readFileSync(file, 'utf8')) && relative(file) !== 'lib/legal/loaders.ts')
      .map(relative);
    expect(rulesCoreJsonOffenders).toEqual([]);

    const guardedRoutesAndUi = [...sourceFiles('app'), ...sourceFiles('components')].filter(
      (file) => !SEVEN_LOCALE_CLIENT_HYDRATED_SOURCES.test(relative(file))
    );
    expectNoValueImport(guardedRoutesAndUi, SEVEN_LOCALE_CLIENT_HYDRATED_SOURCES);
  });
});

describe('getServerNamespaceCopy static JSON asset loader', () => {
  afterEach(() => {
    vi.doUnmock('next/headers');
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('resolves trusted Wix preview/staging request hosts over primaryDomain without force-cache and blocks SSRF hosts', async () => {
    expect(resolveTrustedRequestOrigin('q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBe(
      'https://q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com'
    );
    expect(resolveTrustedRequestOrigin('www.simdream.co.il')).toBe('https://www.simdream.co.il');
    expect(resolveTrustedRequestOrigin('simdream.co.il')).toBe('https://simdream.co.il');
    for (const bad of ['evil.example.com', 'evil.wix-site-host.com.attacker.test', 'a.b.wix-site-host.com', 'user@www.simdream.co.il']) {
      expect(resolveTrustedRequestOrigin(bad), bad).toBeNull();
    }

    await withDiskAbsent(async () => {
      vi.doMock('next/headers', () => ({
        headers: vi.fn().mockResolvedValue(new Headers({ host: 'q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com' })),
      }));
      vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://www.simdream.co.il');

      const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
        expect(init?.cache).toBeUndefined();
        expect(init?.redirect).toBe('error');
        return url === 'https://q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/i18n/ns/hero-spotlight/he.json'
          ? Response.json({ controls: { carouselLabel: 'PREVIEW OK' } })
          : new Response('not found', { status: 404 });
      });
      vi.stubGlobal('fetch', fetchMock);
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      const diskless = await import('@/lib/i18n/server-namespace');
      diskless.resetServerNamespaceCacheForTests();
      expect(await diskless.getServerNamespaceCopy('hero-spotlight', 'he')).toEqual({ controls: { carouselLabel: 'PREVIEW OK' } });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it('loads all 7 SSR namespaces from disk, caches resolved values, and falls back via ASSETS/HTTP/en/he when disk is absent', async () => {
    const { getServerNamespaceCopy, resetServerNamespaceCacheForTests } = await import('@/lib/i18n/server-namespace');
    resetServerNamespaceCacheForTests();

    const enPro = await getServerNamespaceCopy('pro', 'en');
    expect(await getServerNamespaceCopy('pro', 'en')).toBe(enPro);
    expect(enPro.heroTitle).toBeTruthy();
    expect((await getServerNamespaceCopy('about', 'de')).heroTitle).toBeTruthy();

    await withDiskAbsent(async () => {
      const diskless = await import('@/lib/i18n/server-namespace');
      diskless.resetServerNamespaceCacheForTests();

      const assetsFetch = vi.fn(async (url: string) => {
        if (url === 'https://assets.local/data/i18n/ns/about/fr.json') return Response.json({ heroTitle: 'FR ASSETS' });
        if (url === 'https://assets.local/data/i18n/ns/about/en.json') return Response.json({ heroTitle: 'EN FALLBACK' });
        if (url === 'https://assets.local/data/i18n/ns/pro/he.json') return Response.json({ heroTitle: 'HE FALLBACK' });
        return new Response('not found', { status: 404 });
      });
      (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = { env: { ASSETS: { fetch: assetsFetch } } };
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('not found', { status: 404 })));
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(await diskless.getServerNamespaceCopy('about', 'fr')).toEqual({ heroTitle: 'FR ASSETS' });
      expect(await diskless.getServerNamespaceCopy('about', 'es')).toEqual({ heroTitle: 'EN FALLBACK' });
      expect(await diskless.getServerNamespaceCopy('pro', 'en')).toEqual({ heroTitle: 'HE FALLBACK' });
      await expect(diskless.getServerNamespaceCopy('fear-of-flying', 'he')).rejects.toThrow('Failed to load static JSON for namespace "fear-of-flying"');
    });
  });

  it('loads server locale bundles from disk, caches resolved values, and falls back via ASSETS/en/he when disk is absent', async () => {
    const { getServerLocaleBundle, resetServerLocaleCacheForTests } = await import('@/lib/i18n/server-locale');
    resetServerLocaleCacheForTests();

    const enBundle = await getServerLocaleBundle('en');
    expect(await getServerLocaleBundle('en')).toBe(enBundle);
    expect(enBundle.t.nav.experiences).toBeTruthy();

    await withDiskAbsent(async () => {
      const diskless = await import('@/lib/i18n/server-locale');
      const setAssets = (routes: Record<string, unknown>) => {
        diskless.resetServerLocaleCacheForTests();
        (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = {
          env: {
            ASSETS: {
              fetch: vi.fn(async (url: string) =>
                url in routes ? Response.json(routes[url]) : new Response('not found', { status: 404 })
              ),
            },
          },
        };
      };
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('not found', { status: 404 })));
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      setAssets({
        'https://assets.local/data/i18n/fr.json': { t: { nav: { home: 'FR ASSETS' } } },
        'https://assets.local/data/i18n/en.json': { t: { nav: { home: 'EN FALLBACK' } } },
        'https://assets.local/data/i18n/he.json': { t: { nav: { home: 'HE FALLBACK' } } },
      });
      expect(await diskless.getServerLocaleBundle('fr')).toEqual({ t: { nav: { home: 'FR ASSETS' } } });
      expect(await diskless.getServerLocaleBundle('es')).toEqual({ t: { nav: { home: 'EN FALLBACK' } } });

      setAssets({ 'https://assets.local/data/i18n/he.json': { t: { nav: { home: 'HE FALLBACK' } } } });
      expect(await diskless.getServerLocaleBundle('en')).toEqual({ t: { nav: { home: 'HE FALLBACK' } } });

      setAssets({});
      await expect(diskless.getServerLocaleBundle('he')).rejects.toThrow('Failed to load static JSON for locale "he"');
    });
  });
});
