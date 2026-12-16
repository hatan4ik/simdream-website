import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import blogSitemapEntries from '@/lib/data/blog-sitemap-entries.json';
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

describe('language codes (kept outside translations.ts)', () => {
  it('lists the interface languages in the order of LANGUAGES', () => {
    expect([...LANGUAGE_CODES]).toEqual(LANGUAGES.map((language) => language.code));
  });
});

describe('the root layout graph does not bundle the translation tables a second time', () => {
  // These files run in the React Server Components layer for every page. `translations.ts` is
  // 380 KB: a value import from it here put a second copy into the worker (0.30 MiB, measured).
  const serverEntryFiles = [
    path.join(REPO_ROOT, 'app/layout.tsx'),
    ...sourceFiles('lib/seo'),
    ...sourceFiles('components/seo'),
  ];

  it('scans real files', () => {
    expect(serverEntryFiles.length).toBeGreaterThan(5);
    expect(serverEntryFiles.some((file) => relative(file) === 'lib/seo/structured-data.ts')).toBe(true);
  });

  it.each(serverEntryFiles.map((file) => [relative(file), file] as const))(
    '%s imports no value from lib/i18n/translations',
    (_name, file) => {
      const text = readFileSync(file, 'utf8');
      expect(text.length).toBeGreaterThan(0);
      expect(importsValueFrom(file, (specifier) => /(^|\/)i18n\/translations$/.test(specifier))).toBe(false);
    }
  );

  it('keeps lib/i18n/translations.ts and lib/i18n/de.ts out of server-locale.ts and every Server Component', () => {
    const serverLocaleFile = path.join(REPO_ROOT, 'lib/i18n/server-locale.ts');
    const serverComponents = sourceFiles('app').filter(
      (file) => !/^\s*['"]use client['"];?/.test(readFileSync(file, 'utf8'))
    );
    const forbidden = /^lib\/i18n\/(translations|de)\.ts$/;
    const offenders = [serverLocaleFile, ...serverComponents].flatMap((file) =>
      importEdgesOf(file)
        .filter((edge) => !edge.typeOnly && forbidden.test(relative(edge.to)))
        .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`)
    );
    expect(offenders).toEqual([]);
  });
});

/**
 * The server renders the Hebrew default and nothing else (`app/layout.tsx` passes DEFAULT_LANGUAGE; a
 * visitor's saved language is restored in the browser). So text in the other five languages is never
 * needed in the worker. A module whose file name ends in `Intl`, `-intl` or `.intl` is CLIENT-ONLY: it
 * may be reached only through `next/dynamic(() => import(...), { ssr: false })` (Next keeps such an
 * import out of the server module graph) or from another client-only module. A plain `import()` in a
 * client component is NOT enough: the server bundle still includes that chunk.
 */
const CLIENT_ONLY_NAME = /(Intl|-intl|\.intl)\.tsx?$/;
const isClientOnly = (file: string) => CLIENT_ONLY_NAME.test(file);

/** Per-language copy that must be client-only for every language except Hebrew. */
const NON_HEBREW_COPY = /^lib\/legal\/content\/[a-z-]+\.(en|ru|fr|ar|es|de)\.ts$/;

describe('non-Hebrew copy stays out of the server graph', () => {
  const edges = importEdges();
  const clientOnlyFiles = [...new Set(edges.map((edge) => edge.to).filter(isClientOnly))];

  it('finds the client-only modules', () => {
    const names = clientOnlyFiles.map(relative);
    expect(names).toContain('lib/legal/loaders-intl.ts');
    expect(names).toContain('components/legal/rules/RulesBodyIntl.tsx');
    expect(names).toContain('components/legal/privacy/PrivacyBodyIntl.tsx');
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

/**
 * The Wix birthday routes (claim, pricing provider, offer capabilities) share one server chunk holding
 * `lib/wix/birthday-pricing-server.ts` and the `lib/wix/birthday-*` modules it imports, and one copy of
 * zod. Turbopack emits identical chunks under different names when routes reach the same modules in a
 * different order, and esbuild then bundles each name: measured 2026-11-15, the claim route importing
 * `birthday-claim-request` before `birthday-pricing-server` gave it its own copy of the birthday chunk
 * and of zod; moving that import removed 192,176 B from the worker (docs/modules/wix-bundle-diet.md,
 * section 7). So a route reaches those modules through `birthday-pricing-server` first: no import
 * before it may reach them.
 */
describe('the Wix birthday routes reach their shared modules through birthday-pricing-server first', () => {
  const server = path.join(REPO_ROOT, 'lib/wix/birthday-pricing-server.ts');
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
  const routes = sourceFiles('app').filter(
    (file) => /\/route\.ts$/.test(file) && valueEdgesOf(file).some((edge) => edge.to === server)
  );

  it('finds the shared modules and the routes that import them', () => {
    expect(shared.map(relative)).toEqual(
      expect.arrayContaining(['lib/wix/birthday-pricing-server.ts', 'lib/wix/birthday-pricing-claim.ts'])
    );
    expect(routes.map(relative)).toEqual(
      expect.arrayContaining([
        'app/api/offers/capabilities/route.ts',
        'app/api/wix/birthday-pricing/v1/calculate-price/route.ts',
        'app/api/wix/birthday/claim/route.ts',
      ])
    );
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

describe('Lean bundle isolation guards (blog sitemap index, route index, lazy Wix SDK & catalog split)', () => {
  it('keeps blog-sitemap-entries.json in exact parity with getAllBlogPosts() and out of blog-posts.ts in app/sitemap.ts', () => {
    const expected = getAllBlogPosts().map((post) => ({
      slug: post.slug,
      datePublished: post.datePublished,
      ...(post.dateModified ? { dateModified: post.dateModified } : {}),
    }));
    expect(blogSitemapEntries).toEqual(expected);
    expect(
      importsValueFrom(path.join(REPO_ROOT, 'app/sitemap.ts'), (specifier) => /(^|\/)data\/blog-posts$/.test(specifier))
    ).toBe(false);
  });

  it('keeps AuthProvider free of static @wix/sdk and seed-data value imports', () => {
    const authContext = path.join(REPO_ROOT, 'lib/auth/auth-context.tsx');
    expect(importsValueFrom(authContext, (specifier) => /(^|\/)wix\/member-client$/.test(specifier))).toBe(false);
    expect(importsValueFrom(authContext, (specifier) => /(^|\/)db\/seed-data$/.test(specifier))).toBe(false);
  });

  it('keeps mail handlers off the seven-language experience-routes catalog', () => {
    for (const file of ['lib/sendgrid.ts']) {
      expect(
        importsValueFrom(path.join(REPO_ROOT, file), (specifier) => /(^|\/)data\/experience-routes$/.test(specifier))
      ).toBe(false);
    }
  });

  it('keeps /experiences UI, WorldTrioDialogBody, and RouteIntentBanner off the 7-language experience-routes catalog', () => {
    const guarded = [
      'app/(public)/experiences/page.tsx',
      'components/experiences/ExperiencesView.tsx',
      'components/experiences/ExperiencesSubscriptionsSection.tsx',
      'components/experiences/WorldRoutesSection.tsx',
      'components/experiences/RouteVisualShowcase.tsx',
      'components/experiences/WorldTrioDialogBody.tsx',
      'components/booking/RouteIntentBanner.tsx',
      'components/booking/hooks/use-booking-url-intent.ts',
      'components/contact/use-contact-url-prefill.ts',
    ];
    const sevenLocaleExperiences = /^lib\/data\/experience-routes(-namespace|-section-copy|-expansion-west|-expansion-east)?\.ts$/;
    for (const file of guarded) {
      const offenders = importEdgesOf(path.join(REPO_ROOT, file))
        .filter((edge) => !edge.typeOnly && sevenLocaleExperiences.test(relative(edge.to)))
        .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`);
      expect(offenders, file).toEqual([]);
    }
    for (const file of ['components/booking/RouteIntentBanner.tsx', 'components/experiences/WorldTrioDialogBody.tsx']) {
      expect(
        importsValueFrom(path.join(REPO_ROOT, file), (specifier) => /(^|\/)data\/experience-routes-he$/.test(specifier)),
        file
      ).toBe(false);
    }
  });

  it('keeps /experiences, /subscriptions, and /pro client UI off the 7-language subscription-passes catalog', () => {
    const guarded = [
      'components/experiences/ExperiencesView.tsx',
      'components/experiences/ExperiencesSubscriptionsSection.tsx',
      'components/subscriptions/SubscriptionsView.tsx',
      'components/subscriptions/SubscriptionPassCard.tsx',
      'components/subscriptions/useSubscriptionCheckout.ts',
      'components/pro/ProSessionsView.tsx',
      'components/pro/ProTracksAndBridgeSection.tsx',
      'components/contact/use-contact-url-prefill.ts',
      'app/api/subscriptions/checkout/route.ts',
      'lib/offers/offers-data.ts',
      'lib/wix/plans.ts',
      'lib/wix/loyalty-settlement.ts',
      'lib/wix/loyalty-rank-history.ts',
    ];
    const sevenLocalePasses = /^lib\/data\/subscription-passes(-namespace)?\.ts$/;
    for (const file of guarded) {
      const offenders = importEdgesOf(path.join(REPO_ROOT, file))
        .filter((edge) => !edge.typeOnly && sevenLocalePasses.test(relative(edge.to)))
        .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`);
      expect(offenders, file).toEqual([]);
    }
  });

  it('keeps booking URL intent, RouteIntentBanner, member callback, catalog, and offers client UI off heavy static value imports', () => {
    for (const file of [
      'components/booking/hooks/use-booking-url-intent.ts',
      'components/booking/RouteIntentBanner.tsx',
    ]) {
      expect(
        importsValueFrom(path.join(REPO_ROOT, file), (specifier) => /(^|\/)data\/experience-routes$/.test(specifier)),
        file
      ).toBe(false);
    }

    expect(
      importsValueFrom(
        path.join(REPO_ROOT, 'app/wix/members/callback/page.tsx'),
        (specifier) => /(^|\/)wix\/member-client$/.test(specifier)
      )
    ).toBe(false);

    expect(
      importsValueFrom(
        path.join(REPO_ROOT, 'lib/wix/catalog.ts'),
        (specifier) => /(^|\/)data\/subscription-passes$/.test(specifier)
      )
    ).toBe(false);

    const memberClientSource = parseSource(path.join(REPO_ROOT, 'lib/wix/member-client.ts'));
    const memberClientWixImports = memberClientSource.statements.flatMap((statement) => {
      if (
        !ts.isImportDeclaration(statement) ||
        !ts.isStringLiteral(statement.moduleSpecifier) ||
        !statement.moduleSpecifier.text.startsWith('@wix/')
      ) {
        return [];
      }
      return [statement.moduleSpecifier.text];
    });
    expect(memberClientWixImports).toEqual(['@wix/sdk']);

    const serverClientFile = path.join(REPO_ROOT, 'lib/wix/client.ts');
    expect(importsValueFrom(serverClientFile, (specifier) => specifier.startsWith('@wix/'))).toBe(false);

    const birthdayConfigFile = path.join(REPO_ROOT, 'lib/wix/birthday-pricing-config.ts');
    expect(importsValueFrom(birthdayConfigFile, (specifier) => specifier === 'zod')).toBe(false);

    for (const file of [
      'components/offers/MoreOffersSection.tsx',
      'components/offers/BirthdaySection.tsx',
      'components/offers/OffersPageContent.tsx',
    ]) {
      expect(
        importsValueFrom(path.join(REPO_ROOT, file), (specifier) => /(^|\/)data\/subscription-passes$/.test(specifier)),
        file
      ).toBe(false);
      expect(
        importsValueFrom(path.join(REPO_ROOT, file), (specifier) => /(^|\/)offers\/offers-data$/.test(specifier)),
        file
      ).toBe(false);
    }
  });

  it('keeps HomeHeroSpotlight client graph off the 7-locale hero-spotlight copy dictionaries and heavy catalogs', () => {
    const guarded = [
      'components/home/HomeHeroSpotlight.tsx',
      'components/home/HomeHero.tsx',
      'components/home/HomePageView.tsx',
      'components/home/home-hero-spotlight-specs.ts',
    ];
    const sevenLocaleHeroSpotlight =
      /^components\/home\/home-hero-spotlight-copy(-primary|-secondary)?\.ts$/;
    for (const file of guarded) {
      const offenders = importEdgesOf(path.join(REPO_ROOT, file))
        .filter((edge) => !edge.typeOnly && sevenLocaleHeroSpotlight.test(relative(edge.to)))
        .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`);
      expect(offenders, file).toEqual([]);
    }

    const spotlightModules = [
      'components/home/HomeHeroSpotlight.tsx',
      'components/home/hero-spotlight-controller.ts',
      'components/home/home-hero-spotlight-specs.ts',
      'components/home/home-hero-spotlight-copy.ts',
      'components/home/home-hero-spotlight-copy-primary.ts',
      'components/home/home-hero-spotlight-copy-secondary.ts',
    ];
    const heavyCatalogs = /(^|\/)(offers-data|subscription-passes|blog-slug-map)(\.json)?$/;
    for (const file of spotlightModules) {
      expect(importsValueFrom(path.join(REPO_ROOT, file), (specifier) => heavyCatalogs.test(specifier)), file).toBe(false);
    }
  });

  it('keeps Crew Club and booking loyalty client components off the 7-locale member-copy and phase2-copy barrels', () => {
    const clientFiles = [
      'components/crew-club/MemberCrewClubPanel.tsx',
      'components/crew-club/MemberVoucherConverter.tsx',
      'components/crew-club/WingmanFriendClaimCard.tsx',
      'components/crew-club/MemberRankPerksBar.tsx',
      'components/crew-club/MemberLedgerList.tsx',
      'components/crew-club/MemberWingmanReferralCard.tsx',
      'components/booking/LoyaltyRedeemToggle.tsx',
      'components/booking/GuestCrewClubPrompt.tsx',
      'components/booking/hooks/use-booking-loyalty.ts',
    ];
    const loyaltyCopyBarrels = /^lib\/loyalty\/(member-copy|phase2-copy)(\/index)?\.ts$/;
    for (const file of clientFiles) {
      const offenders = importEdgesOf(path.join(REPO_ROOT, file))
        .filter((edge) => !edge.typeOnly && loyaltyCopyBarrels.test(relative(edge.to)))
        .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`);
      expect(offenders, file).toEqual([]);
    }
  });

  it('keeps blog-slug-map.json and Hebrew legal content bodies out of Worker-bundled modules', () => {
    const runtimeFiles = [...sourceFiles('app'), ...sourceFiles('components'), ...sourceFiles('lib')];

    const blogSlugMapOffenders = runtimeFiles
      .filter((file) =>
        importsValueFrom(file, (specifier) => /(^|\/)blog-slug-map(\.json)?$/.test(specifier))
      )
      .map(relative);
    expect(blogSlugMapOffenders).toEqual([]);

    const legalLoadersFile = path.join(REPO_ROOT, 'lib/legal/loaders.ts');
    const legalLoadersSource = readFileSync(legalLoadersFile, 'utf8');
    expect(legalLoadersSource).not.toMatch(/['"]\.\/content\//);
    expect(
      importsValueFrom(legalLoadersFile, (specifier) => /(^|\/)content\//.test(specifier))
    ).toBe(false);

    const rulesCoreJsonOffenders = runtimeFiles
      .filter((file) => !isClientOnly(file))
      .filter((file) => /rules-core\.[a-z]{2}\.json/.test(readFileSync(file, 'utf8')) && relative(file) !== 'lib/legal/loaders.ts')
      .map(relative);
    expect(rulesCoreJsonOffenders).toEqual([]);
  });

  it('keeps Ground School checkout off lib/wix/gift-cards.ts', () => {
    for (const file of ['app/api/ground-school/checkout/route.ts', 'lib/wix/ground-school.ts']) {
      expect(importsValueFrom(path.join(REPO_ROOT, file), (specifier) => /(^|\/)gift-cards$/.test(specifier)), file).toBe(false);
    }
  });

  it('keeps client-hydrated and SSR 7-locale copy namespaces out of server-namespace.ts, pages, and client UI', () => {
    // server-namespace.ts loads per-locale JSON assets from disk / Cloudflare ASSETS instead of
    // importing namespace-registry.ts or any of the 7 7-locale TS registries into `.wix-worker/worker.js`.
    const serverNamespaceFile = path.join(REPO_ROOT, 'lib/i18n/server-namespace.ts');
    expect(
      importsValueFrom(serverNamespaceFile, (specifier) => /(^|\/)namespace-registry$/.test(specifier))
    ).toBe(false);

    const sevenLocaleSsrSources = new RegExp(
      '^(' +
        [
          'components/about/about-copy\\.ts',
          'components/fear-of-flying/fear-copy\\.ts',
          'components/home/home-hero-spotlight-copy\\.ts',
          'components/pro/pro-copy\\.ts',
          'lib/data/experience-routes-namespace\\.ts',
          'lib/data/subscription-page-copy\\.ts',
          'lib/data/subscription-passes-namespace\\.ts',
        ].join('|') +
        ')$'
    );
    const serverNamespaceOffenders = importEdgesOf(serverNamespaceFile)
      .filter((edge) => !edge.typeOnly && sevenLocaleSsrSources.test(relative(edge.to)))
      .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`);
    expect(serverNamespaceOffenders).toEqual([]);

    const sevenLocaleClientHydratedSources = new RegExp(
      '^(' +
        [
          'components/consent/consent-copy\\.ts',
          'components/scheduler/storefront-copy\\.ts',
          'components/scheduler/storefront-express-copy\\.ts',
          'lib/scheduler/package-selector-copy\\.ts',
          'lib/i18n/booking-blueprint-copy\\.ts',
          'lib/i18n/wix-subscription-booking-copy\\.ts',
          'lib/booking/client/upgrade-promo-copy\\.ts',
          'lib/booking/client/extras-copy\\.ts',
          'lib/data/ground-school\\.ts',
          'lib/discounts/birthday/copy\\.ts',
          'lib/loyalty/dashboard-vouchers-copy\\.ts',
          'lib/loyalty/guest-benefits-copy\\.ts',
          'lib/loyalty/points-guide-copy\\.ts',
          'lib/loyalty/crew-club-copy\\.ts',
          'lib/loyalty/crew-club-promo-copy\\.ts',
          'lib/loyalty/member-copy/index\\.ts',
          'lib/loyalty/phase2-copy/index\\.ts',
          'lib/offers/offers-copy\\.ts',
          'lib/offers/salute-heroes-copy\\.ts',
          'lib/refund/copy/index\\.ts',
          'components/blog/blog-cta-copy\\.ts',
          'components/contact/contact-copy\\.ts',
          'components/home/home-readouts-copy\\.ts',
          'lib/ground-school/copy/index\\.ts',
          'lib/legal/index\\.ts',
          'lib/legal/consent-copy\\.ts',
          'lib/legal/page-copy\\.ts',
          'lib/legal/rules-headings\\.ts',
        ].join('|') +
        ')$'
    );

    const guardedRoutesAndUi = [
      ...sourceFiles('app'),
      ...sourceFiles('components'),
    ].filter((file) => !sevenLocaleClientHydratedSources.test(relative(file)));

    const offenders = guardedRoutesAndUi.flatMap((file) =>
      importEdgesOf(file)
        .filter((edge) => !edge.typeOnly && sevenLocaleClientHydratedSources.test(relative(edge.to)))
        .map((edge) => `${relative(edge.from)} -> ${relative(edge.to)}`)
    );
    expect(offenders).toEqual([]);
  });
});

describe('getServerNamespaceCopy static JSON asset loader', () => {
  afterEach(() => {
    vi.doUnmock('next/headers');
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('resolves trusted Wix preview/staging request hosts over primaryDomain without force-cache and blocks SSRF hosts', async () => {
    const { resolveTrustedRequestOrigin } = await import('@/lib/data/static-json-loader');
    expect(resolveTrustedRequestOrigin('q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com')).toBe(
      'https://q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com'
    );
    expect(resolveTrustedRequestOrigin('www.simdream.co.il')).toBe('https://www.simdream.co.il');
    expect(resolveTrustedRequestOrigin('simdream.co.il')).toBe('https://simdream.co.il');
    expect(resolveTrustedRequestOrigin('evil.example.com')).toBeNull();
    expect(resolveTrustedRequestOrigin('evil.wix-site-host.com.attacker.test')).toBeNull();
    expect(resolveTrustedRequestOrigin('a.b.wix-site-host.com')).toBeNull();
    expect(resolveTrustedRequestOrigin('user@www.simdream.co.il')).toBeNull();

    await withDiskAbsent(async () => {
      vi.doMock('next/headers', () => ({
        headers: vi.fn().mockResolvedValue(
          new Headers({ host: 'q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com' })
        ),
      }));
      vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://www.simdream.co.il');

      const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
        // workerd rejects cache: 'force-cache' — verify it is never sent and redirects are blocked
        expect(init?.cache).toBeUndefined();
        expect(init?.redirect).toBe('error');
        if (url === 'https://q6l18q-headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/data/i18n/ns/hero-spotlight/he.json') {
          return Response.json({ controls: { carouselLabel: 'PREVIEW OK' } });
        }
        return new Response('not found', { status: 404 });
      });
      vi.stubGlobal('fetch', fetchMock);
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      const diskless = await import('@/lib/i18n/server-namespace');
      diskless.resetServerNamespaceCacheForTests();
      const copy = await diskless.getServerNamespaceCopy('hero-spotlight', 'he');
      expect(copy).toEqual({ controls: { carouselLabel: 'PREVIEW OK' } });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it('loads all 7 SSR namespaces from disk, caches resolved values, and falls back via ASSETS/HTTP/en/he when disk is absent', async () => {
    const { getServerNamespaceCopy, resetServerNamespaceCacheForTests } = await import('@/lib/i18n/server-namespace');
    resetServerNamespaceCacheForTests();

    const enPro = await getServerNamespaceCopy('pro', 'en');
    const enProCached = await getServerNamespaceCopy('pro', 'en');
    expect(enProCached).toBe(enPro);
    expect(enPro.heroTitle).toBeTruthy();

    const deAbout = await getServerNamespaceCopy('about', 'de');
    expect(deAbout.heroTitle).toBeTruthy();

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
      await expect(diskless.getServerNamespaceCopy('fear-of-flying', 'he')).rejects.toThrow(
        'Failed to load static JSON for namespace "fear-of-flying"'
      );
    });
  });

  it('loads server locale bundles from disk, caches resolved values, and falls back via ASSETS/en/he when disk is absent', async () => {
    const { getServerLocaleBundle, resetServerLocaleCacheForTests } = await import('@/lib/i18n/server-locale');
    resetServerLocaleCacheForTests();

    const enBundle = await getServerLocaleBundle('en');
    const enBundleCached = await getServerLocaleBundle('en');
    expect(enBundleCached).toBe(enBundle);
    expect(enBundle.t.nav.experiences).toBeTruthy();

    await withDiskAbsent(async () => {
      const diskless = await import('@/lib/i18n/server-locale');
      diskless.resetServerLocaleCacheForTests();

      const assetsFetch = vi.fn(async (url: string) => {
        if (url === 'https://assets.local/data/i18n/fr.json') return Response.json({ t: { nav: { home: 'FR ASSETS' } } });
        if (url === 'https://assets.local/data/i18n/en.json') return Response.json({ t: { nav: { home: 'EN FALLBACK' } } });
        if (url === 'https://assets.local/data/i18n/he.json') return Response.json({ t: { nav: { home: 'HE FALLBACK' } } });
        return new Response('not found', { status: 404 });
      });
      (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = { env: { ASSETS: { fetch: assetsFetch } } };
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('not found', { status: 404 })));
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(await diskless.getServerLocaleBundle('fr')).toEqual({ t: { nav: { home: 'FR ASSETS' } } });
      expect(await diskless.getServerLocaleBundle('es')).toEqual({ t: { nav: { home: 'EN FALLBACK' } } });

      diskless.resetServerLocaleCacheForTests();
      (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = {
        env: {
          ASSETS: {
            fetch: vi.fn(async (url: string) =>
              url === 'https://assets.local/data/i18n/he.json'
                ? Response.json({ t: { nav: { home: 'HE FALLBACK' } } })
                : new Response('not found', { status: 404 })
            ),
          },
        },
      };
      expect(await diskless.getServerLocaleBundle('en')).toEqual({ t: { nav: { home: 'HE FALLBACK' } } });

      diskless.resetServerLocaleCacheForTests();
      (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = {
        env: { ASSETS: { fetch: vi.fn().mockResolvedValue(new Response('not found', { status: 404 })) } },
      };
      await expect(diskless.getServerLocaleBundle('he')).rejects.toThrow(
        'Failed to load static JSON for locale "he"'
      );
    });
  });
});
