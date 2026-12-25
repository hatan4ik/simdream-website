import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path, { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareOpenNextForWix } from '../../scripts/prepare-opennext-for-wix.mjs';
import { restoreUtf8Literals } from '../../scripts/wix-worker-charset.mjs';
import { findBrokenCookieImports } from '../../scripts/wix-worker-guards.mjs';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import blogSitemapEntries from '@/lib/data/blog-sitemap-entries.json';
import { resolveTrustedRequestOrigin } from '@/lib/data/static-json-loader';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { LANGUAGES } from '@/lib/i18n/translations';
import { importEdges, importEdgesOf, rel } from './_support/import-graph';
import { CF_CONTEXT_SYMBOL as CF_SYMBOL, REPO_ROOT, parseSource, sourceFiles, walk, withDiskAbsent } from './_support/source';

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

const allImportEdges = importEdges();

const CLIENT_ONLY_NAME = /(Intl|-intl|\.intl)\.tsx?$/;
const isClientOnly = (file: string) => CLIENT_ONLY_NAME.test(file);
const NON_HEBREW_COPY = /^lib\/legal\/content\/[a-z-]+\.(en|ru|fr|ar|es|de)\.ts$/;

describe('non-Hebrew copy stays out of the server graph', () => {
  const edges = allImportEdges;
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
    'lib/data/world-tour-80-copy(-primary|-secondary|-es-de)?\\.ts',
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
        'components/crew-club/MemberSocialFollowCard.tsx', 'components/crew-club/CrewClubEarnCalculator.tsx',
        'components/crew-club/MemberLedgerList.tsx', 'components/crew-club/MemberWingmanReferralCard.tsx',
        'components/booking/LoyaltyRedeemToggle.tsx', 'components/booking/GuestCrewClubPrompt.tsx',
        'components/booking/hooks/use-booking-loyalty.ts',
      ],
      bannedValue: /^lib\/loyalty\/(member-copy|phase2-copy|points-guide-copy)(\/index)?\.ts$/,
    },
    {
      label: 'Ground School checkout off gift-cards.ts',
      files: ['app/api/ground-school/checkout/route.ts', 'lib/wix/ground-school.ts'],
      bannedSpecifier: /(^|\/)gift-cards$/,
    },
    {
      label: 'TrackCheckoutModal & ConsumerScopeNotice off 7-locale track-checkout-copy',
      files: [
        'components/subscriptions/TrackCheckoutModal.tsx',
        'components/subscriptions/ConsumerScopeNotice.tsx',
        'components/subscriptions/SubscriptionsView.tsx',
        'components/experiences/ExperiencesSubscriptionsSection.tsx',
        'components/pro/ProTracksAndBridgeSection.tsx',
      ],
      bannedValue: /^components\/subscriptions\/track-checkout-copy\.ts$/,
    },
    {
      label: 'Blog views & cards off 7-locale blog-article-ui',
      files: [
        'components/blog/BlogIndexView.tsx',
        'components/blog/BlogCard.tsx',
        'components/blog/BlogPostPageView.tsx',
      ],
      bannedValue: /^components\/blog\/blog-article-ui\.ts$/,
    },
    {
      label: 'Scheduler package strips off 7-locale package-presentation',
      files: [
        'components/scheduler/PackageSelectorStrip.tsx',
        'components/scheduler/StorefrontPackagesSection.tsx',
      ],
      bannedValue: /^lib\/scheduler\/package-presentation\.ts$/,
    },
    {
      label: 'WorldTour80 UI & pages off 7-locale world-tour-80-copy',
      files: [
        'app/(public)/experiences/page.tsx',
        'app/(public)/subscriptions/page.tsx',
        'components/world-tour/WorldTour80Section.tsx',
        'components/world-tour/WorldTourFundraisingCard.tsx',
        'components/subscriptions/SubscriptionsView.tsx',
        'components/experiences/ExperiencesSubscriptionsSection.tsx',
        'components/contact/use-contact-url-prefill.ts',
      ],
      bannedValue: /^lib\/data\/world-tour-80-copy(-primary|-secondary|-es-de)?\.ts$/,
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

// ---------------------------------------------------------------------------
// Wix browser boundary & CLI server-only isolation
// ---------------------------------------------------------------------------

describe('the Wix browser boundary', () => {
  const planted = (repoRelative: string, text: string) => parseSource(abs(repoRelative), text);
  const SHARED_MODULE = abs('lib/wix/cart-v2-shared.ts');
  const BIRTHDAY_PRICING_CONFIG = abs('lib/wix/birthday-pricing-config.ts');
  const SERVER_ADAPTERS = [abs('lib/wix/gift-cards.ts')];
  const BROWSER_ADAPTERS = [
    abs('lib/wix/booking-checkout-client.ts'),
    abs('lib/wix/cart-v2-client.ts'),
    ...sourceFiles('lib/booking/client'),
  ];
  const ENVIRONMENT_FREE = [SHARED_MODULE, abs('lib/wix/checkout-prefill.ts'), ...BROWSER_ADAPTERS];
  const SERVER_MODULES: Readonly<Record<string, string>> = {
    'lib/wix/birthday-pricing-config.ts': 'reads pricing provider secrets',
    'lib/wix/gift-cards.ts': 'server Gift Card adapter',
    'lib/wix/client.ts': 'server anonymous-visitor client',
    'lib/sendgrid.ts': 'reads SENDGRID_API_KEY',
  };

  type ImportGraph = ReadonlyMap<string, readonly string[]>;

  function valueGraph(edges: ReturnType<typeof importEdges>): Map<string, string[]> {
    const graph = new Map<string, string[]>();
    for (const edge of edges) {
      if (!edge.typeOnly) graph.set(edge.from, [...(graph.get(edge.from) ?? []), edge.to]);
    }
    return graph;
  }

  const valueImports = valueGraph(allImportEdges);

  function hasUseClientDirective(source: ts.SourceFile): boolean {
    for (const stmt of source.statements) {
      if (!ts.isExpressionStatement(stmt) || !ts.isStringLiteral(stmt.expression)) return false;
      if (stmt.expression.text === 'use client') return true;
    }
    return false;
  }

  const CLIENT_ENTRIES = [
    ...new Set([
      ...sourceFiles('app', 'components', 'lib').filter((entry) => hasUseClientDirective(parseSource(entry))),
      ...BROWSER_ADAPTERS,
      SHARED_MODULE,
    ]),
  ];

  function reachableFrom(entries: readonly string[], graph: ImportGraph = valueImports): Map<string, string | null> {
    const reachedBy = new Map<string, string | null>(entries.map((entry) => [entry, null]));
    const queue = [...entries];
    for (let current = queue.shift(); current; current = queue.shift()) {
      for (const next of graph.get(current) ?? []) {
        if (reachedBy.has(next)) continue;
        reachedBy.set(next, current);
        queue.push(next);
      }
    }
    return reachedBy;
  }

  function importChain(reachedBy: Map<string, string | null>, target: string): string {
    const names: string[] = [];
    for (let at: string | null | undefined = target; at; at = reachedBy.get(at)) names.unshift(relative(at));
    return names.join(' -> ');
  }

  const serverModulesReached = (reach: Map<string, string | null>) =>
    Object.keys(SERVER_MODULES).map(abs).filter((target) => reach.has(target)).map((target) => importChain(reach, target));

  const importsServerOnly = (source: ts.SourceFile) =>
    source.statements.some((s) => ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier) && s.moduleSpecifier.text === 'server-only');

  function processReferences(source: ts.SourceFile): string[] {
    const found: string[] = [];
    walk(source, (node) => {
      const mentions =
        (ts.isIdentifier(node) && node.text === 'process') ||
        (ts.isStringLiteralLike(node) && node.text === 'process' && ts.isElementAccessExpression(node.parent) && node.parent.argumentExpression === node);
      if (!mentions) return;
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      found.push(`${line + 1}: ${node.parent.getText(source)}`);
    });
    return found;
  }

  function valueImportSpecifiers(source: ts.SourceFile): string[] {
    return source.statements.flatMap((stmt) => {
      if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) return [];
      const clause = stmt.importClause;
      const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : null;
      const typeOnly = clause !== undefined && (clause.isTypeOnly || (!clause.name && named !== null && named.length > 0 && named.every((el) => el.isTypeOnly)));
      return typeOnly ? [] : [stmt.moduleSpecifier.text];
    });
  }

  const PLANTED_ENVIRONMENT_READS = [
    'export const key = process.env.WIX_API_KEY;',
    "export const key = process.env['WIX_API_KEY'];",
    'export const key = process?.env?.WIX_API_KEY;',
    'const { env } = process;\nexport const key = env.WIX_API_KEY;',
    'const { env: { WIX_API_KEY } } = process;\nexport const key = WIX_API_KEY;',
    'const proc = process;\nexport const key = proc.env.WIX_API_KEY;',
    "export const key = process['env'].WIX_API_KEY;",
    'export const key = globalThis.process.env.WIX_API_KEY;',
    "export const key = globalThis['process'].env.WIX_API_KEY;",
    'export const all = Object.entries(process.env);',
  ];

  function plantedClientReach(imports: string): Map<string, string | null> {
    const entry = abs('components/planted/Planted.tsx');
    const graph = new Map(valueImports);
    for (const [from, targets] of valueGraph(importEdgesOf(entry, planted(relative(entry), `'use client';\n${imports}\n`)))) graph.set(from, targets);
    return reachableFrom([entry], graph);
  }

  const browserReach = reachableFrom(CLIENT_ENTRIES);

  it('walks real client entries into lib/wix and detects guarded server markers', () => {
    const entries = CLIENT_ENTRIES.map(relative);
    expect(entries.length).toBeGreaterThan(50);
    expect(entries).toContain('lib/wix/member-client.ts');
    expect(entries).toContain('lib/booking/client/wix-checkout-cart.ts');
    const reached = [...browserReach.keys()].map(relative);
    expect(reached).toContain('lib/wix/checkout-prefill.ts');
    expect(reached).toContain('lib/wix/catalog.ts');

    expect(reachableFrom([abs('app/api/wix/birthday/claim/route.ts')]).has(BIRTHDAY_PRICING_CONFIG)).toBe(true);
    expect(importsServerOnly(parseSource(abs('lib/wix/booking-checkout.ts')))).toBe(true);
    expect(processReferences(parseSource(BIRTHDAY_PRICING_CONFIG))).not.toEqual([]);
    expect(processReferences(planted('lib/wix/planted.ts', "// process.env.WIX_API_KEY\nexport const label = 'process.env';\n"))).toEqual([]);
  });

  it.each(PLANTED_ENVIRONMENT_READS)('catches planted environment read %j', (code) => {
    expect(processReferences(planted('lib/wix/planted.ts', code))).not.toEqual([]);
  });

  it.each(Object.keys(SERVER_MODULES))('catches planted browser import of %s', (target) => {
    const specifier = `@/${target.replace(/\.tsx?$/, '')}`;
    expect(serverModulesReached(plantedClientReach(`import * as planted from '${specifier}';`))).toContain(`components/planted/Planted.tsx -> ${target}`);
  });

  it('catches transitive server imports and unresolvable specifiers while allowing packages/assets', () => {
    expect(serverModulesReached(plantedClientReach("import { listWixServices } from '@/lib/wix/bookings';"))).toContain(
      'components/planted/Planted.tsx -> lib/wix/bookings.ts -> lib/wix/client.ts'
    );
    const at = 'lib/wix/planted.ts';
    for (const [code, msg] of [
      ["import { a } from './does-not-exist';", "lib/wix/planted.ts: cannot resolve import './does-not-exist'"],
      ["export * from '@/lib/wix/does-not-exist';", "cannot resolve import '@/lib/wix/does-not-exist'"],
      ["const late = () => import('../does-not-exist');", "cannot resolve import '../does-not-exist'"],
    ]) {
      expect(() => importEdgesOf(abs(at), planted(at, code))).toThrow(msg);
    }
    expect(() => importEdgesOf(abs(at), planted(at, "import { a } from '@/lib/wix/client';"))).not.toThrow();
    expect(importEdgesOf(abs(at), planted(at, "import config from '../../wix.config.json';\nimport { z } from 'zod';"))).toEqual([]);
  });

  it('keeps Cart V2 adapters on the shared value-free module and blocks server-only / server modules from browser reach', () => {
    for (const adapter of [abs('lib/wix/booking-checkout-client.ts'), abs('lib/wix/cart-v2-client.ts'), ...SERVER_ADAPTERS]) {
      expect(valueImports.get(adapter) ?? [], relative(adapter)).toContain(SHARED_MODULE);
    }
    const shared = parseSource(SHARED_MODULE);
    expect(valueImportSpecifiers(shared)).toEqual([]);
    expect(importsServerOnly(shared)).toBe(false);
    expect([...browserReach.keys()].filter((r) => importsServerOnly(parseSource(r))).map((r) => importChain(browserReach, r))).toEqual([]);
    expect(serverModulesReached(browserReach)).toEqual([]);
  });

  it('keeps CI CLI scripts free of server-only imports outside Next.js', () => {
    const cliScripts = [
      abs('scripts/check-wix-blog-languages.ts'),
      abs('scripts/check-wix-benefit-pools.ts'),
      abs('lib/wix/gift-cards.ts'),
    ];
    const cliGraph = new Map(valueImports);
    const pending = [...cliScripts];
    while (pending.length > 0) {
      const current = pending.shift()!;
      if (cliGraph.has(current)) continue;
      const targets = valueGraph(importEdgesOf(current)).get(current) ?? [];
      cliGraph.set(current, targets);
      for (const next of targets) {
        if (!cliGraph.has(next)) pending.push(next);
      }
    }
    const cliReach = reachableFrom(cliScripts, cliGraph);
    expect(cliReach.has(abs('lib/wix/client.ts'))).toBe(true);
    expect(cliReach.has(abs('lib/wix/http.ts'))).toBe(true);
    expect(cliReach.has(abs('lib/wix/gift-cards.ts'))).toBe(true);
    expect(cliReach.has(abs('lib/wix/gift-certificate-codec.ts'))).toBe(true);
    expect(
      [...cliReach.keys()].filter((r) => importsServerOnly(parseSource(r))).map((r) => importChain(cliReach, r))
    ).toEqual([]);
  });

  it.each(ENVIRONMENT_FREE.map((m) => [relative(m), m] as const))('%s never mentions process', (_name, m) => {
    expect(processReferences(parseSource(m))).toEqual([]);
  });
});

describe('getServerNamespaceCopy static JSON asset loader', () => {
  const stub404Fetch = () => vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response('not found', { status: 404 })));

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

  it('loads all registered SSR namespaces from disk, caches resolved values, and falls back via ASSETS/HTTP/en/he when disk is absent', async () => {
    const { SSR_COPY_NAMESPACES, getServerNamespaceCopy, resetServerNamespaceCacheForTests } = await import('@/lib/i18n/server-namespace');
    resetServerNamespaceCacheForTests();

    expect(SSR_COPY_NAMESPACES).toContain('blog-cta');
    for (const namespace of SSR_COPY_NAMESPACES) {
      const enCopy = await getServerNamespaceCopy(namespace, 'en');
      expect(await getServerNamespaceCopy(namespace, 'en')).toBe(enCopy);
      expect(enCopy && typeof enCopy === 'object', `en copy for ${namespace}`).toBe(true);
      const heCopy = await getServerNamespaceCopy(namespace, 'he');
      expect(heCopy && typeof heCopy === 'object', `he copy for ${namespace}`).toBe(true);
    }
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
      stub404Fetch();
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
      stub404Fetch();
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

// ---------------------------------------------------------------------------
// Wix Worker build guards (charset, cookie import, wrangler.jsonc, prepare-opennext)
// ---------------------------------------------------------------------------

describe('Wix Worker build scripts & wrangler.jsonc', () => {
  const PREPARE_SCRIPT = resolve(REPO_ROOT, 'scripts/prepare-opennext-for-wix.mjs');
  const DO_FILES = ['bucket-cache-purge.js', 'queue.js', 'sharded-tag-cache.js'];
  const CF_IMPORT = 'import { DurableObject } from "cloudflare:workers";';
  const WORKER_FIXTURE = [...DO_FILES.map((f, i) => `export { H${i} } from "./.build/durable-objects/${f}";`), 'export default { fetch() {} };', ''].join('\n');
  const workspaces: string[] = [];

  const createWs = (opts: { worker?: string | null; doSrc?: (f: string) => string } = {}) => {
    const root = mkdtempSync(join(tmpdir(), 'prepare-opennext-'));
    workspaces.push(root);
    const gen = join(root, '.open-next/.build/durable-objects');
    mkdirSync(gen, { recursive: true });
    for (const f of DO_FILES) writeFileSync(join(gen, f), opts.doSrc?.(f) ?? `${CF_IMPORT}\nexport class Handler extends DurableObject {}\n`);
    if (opts.worker !== null) writeFileSync(join(root, '.open-next/worker.js'), opts.worker ?? WORKER_FIXTURE);
    return root;
  };

  async function runShortWrites(root: string, bytesPerWrite: number) {
    const probe = await open(fileURLToPath(import.meta.url), 'r');
    const proto = Object.getPrototypeOf(probe) as { write: (b: Buffer, o: number, l: number, p: number) => Promise<{ bytesWritten: number; buffer: Buffer }> };
    await probe.close();
    const orig = proto.write;
    proto.write = function (b, o, l, p) {
      return bytesPerWrite === 0 ? Promise.resolve({ bytesWritten: 0, buffer: b }) : orig.call(this, b, o, Math.min(l, bytesPerWrite), p);
    };
    try { await prepareOpenNextForWix(root); } finally { proto.write = orig; }
  }

  afterEach(() => {
    for (const root of workspaces.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  it.each([
    ['Hebrew/Arabic/Cyrillic escapes', String.raw`const t={he:"\u05e9\u05dc\u05d5\u05dd",ar:"\u0645\u0631\u062d\u0628\u0627",ru:"\u043f\u0440\u0438\u0432\u0435\u0442"};`, 'const t={he:"שלום",ar:"مرحبا",ru:"привет"};'],
    ['ASCII no-op', 'export default { fetch(r) { return new Response("ok"); } };', 'export default { fetch(r) { return new Response("ok"); } };'],
    ['escaped backslash', String.raw`const literal="\\u05d0"; const pattern=/\\u05d0/;`, String.raw`const literal="\\u05d0"; const pattern=/\\u05d0/;`],
    ['even backslash run', String.raw`"\\\u05d0"`, String.raw`"\\א"`],
    ['surrogates/controls kept', String.raw`"\ud83d\ude80 \u0000 \u001b \u2028 \u2029 \ufeff \u007f \u0085"`, String.raw`"\ud83d\ude80 \u0000 \u001b \u2028 \u2029 \ufeff \u007f \u0085"`],
  ])('restoreUtf8Literals: %s', (_label, input, expected) => {
    expect(restoreUtf8Literals(input)).toBe(expected);
  });

  it('restoreUtf8Literals preserves regex semantics and shrinks multilingual escapes', () => {
    const restored = restoreUtf8Literals(String.raw`/[\u0590-\u05ff]+/u`);
    const pattern = new Function(`return ${restored};`)() as RegExp;
    expect([pattern.test('שלום'), pattern.test('hello')]).toEqual([true, false]);
    const text = 'מערכות סימולציה (ישראל) — טיסת חוויה בבואינג 737';
    const escaped = JSON.stringify(text).replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
    const out = restoreUtf8Literals(escaped);
    expect(JSON.parse(out)).toBe(text);
    expect(Buffer.byteLength(out)).toBeLessThan(Buffer.byteLength(escaped) * 0.6);
  });

  it.each([
    ['v1.31.1 node-mode', 'var import_cookie = __toESM(require_dist(), 1);', 0],
    ['minified node-mode', 'var import_cookie=__toESM(require_dist(),1),x=2;', 0],
    ['missing flag', 'var import_cookie = __toESM(require_dist());', 1],
    ['minified missing flag', 'var import_cookie=__toESM(require_dist2());', 1],
    ['multiple occurrences', 'var import_cookie = __toESM(require_dist());\nvar import_other = __toESM(require_other());\nvar import_cookie2 = __toESM(require_dist());', 2],
    ['no cookie', 'export default { fetch() { return new Response("ok"); } };', 0],
  ])('findBrokenCookieImports: %s', (_label, src, count) => {
    expect(findBrokenCookieImports(src)).toHaveLength(count);
  });

  it('pins wrangler.jsonc to minimal minified bundle keys & ASSETS binding', () => {
    const file = path.join(REPO_ROOT, 'wrangler.jsonc');
    const { config, error } = ts.parseConfigFileTextToJson(file, readFileSync(file, 'utf8'));
    expect(error).toBeUndefined();
    expect(Object.keys(config).sort()).toEqual(['$schema', 'assets', 'compatibility_date', 'compatibility_flags', 'main', 'minify', 'name'].sort());
    expect(config).toMatchObject({ assets: { directory: '.open-next/assets', binding: 'ASSETS' }, main: '.open-next/worker.js', minify: true });
  });

  it('prepare-opennext-for-wix handles CLI smoke, UTF-8, short writes, and missing/malformed inputs', async () => {
    const cliRoot = createWs();
    const res = spawnSync(process.execPath, [PREPARE_SCRIPT], { cwd: cliRoot, encoding: 'utf8' });
    expect(res.status, res.stderr).toBe(0);
    expect(res.stdout).toContain('Normalized OpenNext optional Durable Object modules');
    const expectedWorker = WORKER_FIXTURE.replaceAll('./.build/durable-objects/', './durable-objects/');
    expect(readFileSync(join(cliRoot, '.open-next/worker.js'), 'utf8')).toBe(expectedWorker);
    for (const f of DO_FILES) {
      expect(readFileSync(join(cliRoot, '.open-next/durable-objects', f), 'utf8')).toBe('class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }\nexport class Handler extends DurableObject {}\n');
      expect(readFileSync(join(cliRoot, '.open-next/.build/durable-objects', f), 'utf8')).toContain(CF_IMPORT);
    }

    const utf8Text = `// עברית, العربية, русский, 🛫\n${WORKER_FIXTURE}`;
    const utf8Root = createWs({ worker: utf8Text });
    await prepareOpenNextForWix(utf8Root);
    expect(readFileSync(join(utf8Root, '.open-next/worker.js'), 'utf8')).toBe(utf8Text.replaceAll('./.build/durable-objects/', './durable-objects/'));

    const shortRoot = createWs();
    await runShortWrites(shortRoot, 7);
    expect(readFileSync(join(shortRoot, '.open-next/worker.js'), 'utf8')).toBe(expectedWorker);
    await expect(runShortWrites(createWs(), 0)).rejects.toThrow('the rewritten file is incomplete');

    const noDoRoot = createWs();
    rmSync(join(noDoRoot, '.open-next/.build'), { recursive: true, force: true });
    await expect(prepareOpenNextForWix(noDoRoot)).rejects.toThrow();
    expect(readFileSync(join(noDoRoot, '.open-next/worker.js'), 'utf8')).toBe(WORKER_FIXTURE);

    await expect(prepareOpenNextForWix(createWs({ worker: null }))).rejects.toThrow(/worker\.js/);
    const noImportRoot = createWs({ worker: 'export default { fetch() {} };\n' });
    await expect(prepareOpenNextForWix(noImportRoot)).rejects.toThrow('Expected OpenNext Durable Object imports were not found in worker.js.');
    await expect(prepareOpenNextForWix(createWs({ doSrc: (f) => (f === 'queue.js' ? 'export class Handler {}\n' : `${CF_IMPORT}\n`) }))).rejects.toThrow('Expected Cloudflare DurableObject import was not found in queue.js.');
  });
});
