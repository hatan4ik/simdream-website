import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { NOT_FOUND_COPY, NotFoundView, notFoundCopyFor } from '@/components/not-found';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { GIFT_CARD_DESIGNS } from '@/lib/catalog/gift-card-designs';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import { BLOG_SEO_LANGS } from '@/lib/data/blog-seo';
import { SUBSCRIPTION_PASSES, getSubscriptionPassFinancials } from '@/lib/data/subscription-passes';
import {
  BIRTHDAY_60M_DISCOUNT_PERCENT,
  BIRTHDAY_DISCOUNT_PERCENT,
} from '@/lib/discounts/birthday/constants';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { translations, type Language } from '@/lib/i18n/translations';
import {
  CANCELLATION_FEE_CAP_ILS,
  CANCELLATION_FEE_PERCENT,
  FREE_RESCHEDULE_NOTICE_HOURS,
  MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS,
  REFUND_LEISURE_MIN_NON_REST_DAYS,
  REFUND_WINDOW_DAYS,
  RESCHEDULE_FEE_ILS,
  SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS,
} from '@/lib/legal/policy-constants';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import { buildLlmsTxt, LLMS_TXT_GENERATE_COMMAND, LLMS_TXT_PUBLIC_PATH } from '@/lib/seo/llms-txt';
import { PUBLIC_SITE_ROUTES, blogPostPath, siteUrl } from '@/lib/seo/site-routes';
import { ARABIC_RE, HEBREW_RE, escapeHtml } from './_support/i18n-helpers';
import { REPO_ROOT } from './_support/source';

// ---------------------------------------------------------------------------
// public/llms.txt registry contract
// ---------------------------------------------------------------------------

const committed = readFileSync(path.join(REPO_ROOT, LLMS_TXT_PUBLIC_PATH), 'utf8');
const generated = buildLlmsTxt();
const BASE_URL = FACILITY_INFO.primaryDomain;
const posts = getAllBlogPosts();

describe('public/llms.txt is generated from the registries', () => {
  it(`matches an in-memory regeneration exactly (otherwise run \`${LLMS_TXT_GENERATE_COMMAND}\`)`, () => {
    expect(committed).toBe(generated);
  });

  it('is deterministic, so the diff test cannot flake', () => {
    expect(buildLlmsTxt()).toBe(generated);
    expect(generated).not.toMatch(/\b20\d\d-\d\d-\d\dT\d\d:/); // no generation timestamps
  });

  it('states the operating hours from FACILITY_INFO for every day of the week', () => {
    const { open, close } = FACILITY_INFO.hours.daily;
    expect(generated).toContain(`- **Sunday – Saturday (every day)**: ${open} – ${close}`);
    // The old hand-typed schedule must never come back.
    expect(generated).not.toMatch(/10:00 – 23:00|09:00 – 16:00|19:00 – 24:00/);
  });

  it('labels the Google rating as last known and takes both numbers from the JSON', () => {
    const line = generated.split('\n').find((l) => l.startsWith('- **Google Rating'));
    expect(line).toBeDefined();
    expect(line).toContain('(last known)');
    expect(line).toContain(`${lastKnownRating.overallRating.toFixed(1)} / 5.0`);
    expect(line).toContain(`from ${lastKnownRating.totalReviewsCount.toLocaleString('en-US')} Google reviews`);
    expect(line).toContain('lib/reviews/last-known-rating.json');
    expect(line).toContain(FACILITY_INFO.googleReviewsDirectUrl);
    expect(generated).not.toContain('4.9 / 5');
    expect(generated).not.toContain('390+');
  });

  // The weekly refresh rewrites the JSON this file prints. A pull request that carried the JSON alone
  // failed the first test above (PR #244), so the workflow must regenerate and commit both together.
  it('is regenerated and committed by the weekly rating refresh together with the JSON', () => {
    const workflow = readFileSync(path.join(REPO_ROOT, '.github/workflows/google-rating-refresh.yml'), 'utf8');
    const generateAt = workflow.indexOf(LLMS_TXT_GENERATE_COMMAND);
    const stage = workflow.match(/^\s*git add (.+)$/m);
    expect(generateAt, `the workflow runs ${LLMS_TXT_GENERATE_COMMAND}`).toBeGreaterThan(-1);
    expect(stage?.[1].split(/\s+/).sort()).toEqual(['lib/reviews/last-known-rating.json', LLMS_TXT_PUBLIC_PATH].sort());
    expect(generateAt, 'the file is regenerated before it is staged').toBeLessThan(stage?.index ?? -1);
  });

  it('prints the contact and address exactly as the facility config', () => {
    const { address, contact } = FACILITY_INFO;
    expect(generated).toContain(`${address.streetEn}, ${address.cityEn}`);
    expect(generated).toContain(contact.phoneDisplay);
    expect(generated).toContain(contact.phoneInternational);
    expect(generated).toContain(contact.whatsappHref);
    expect(generated).toContain(contact.email);
    expect(generated).toContain(FACILITY_INFO.placeId);
    expect(generated).toContain(FACILITY_INFO.companyRegistrationNumber);
    for (const url of Object.values(FACILITY_INFO.social)) expect(generated).toContain(url);
  });

  it('lists every package, add-on, flight track, gift card and policy fee strictly from registries', () => {
    for (const pkg of SIMULATOR_PACKAGES) {
      const line = generated.split('\n').find((l) => l.startsWith(`- **${pkg.title}**`));
      expect(line, pkg.id).toBeDefined();
      expect(line).toContain(`(${pkg.durationMinutes} min)`);
      expect(line).toContain(`₪${pkg.priceIls.toLocaleString('en-US')}`);
      if (pkg.primeTimePriceIls) expect(line).toContain(`₪${pkg.primeTimePriceIls.toLocaleString('en-US')} prime-time`);
    }
    for (const addon of FLIGHT_ADDONS) {
      const line = generated.split('\n').find((l) => l.startsWith(`- **${addon.name}**`));
      expect(line, addon.id).toBeDefined();
      expect(line).toContain(`₪${addon.priceIls.toLocaleString('en-US')}`);
      if (addon.durationMinutes > 0) expect(line).toContain(`(+${addon.durationMinutes} min)`);
    }
    for (const pass of SUBSCRIPTION_PASSES) {
      const line = generated.split('\n').find((l) => l.startsWith(`- **${pass.copy.en.title}**`));
      expect(line, pass.id).toBeDefined();
      expect(line).toContain(`₪${pass.priceIls.toLocaleString('en-US')}`);
    }
    for (const design of GIFT_CARD_DESIGNS) {
      expect(generated).toContain(`₪${design.amountIls.toLocaleString('en-US')}`);
    }
    const knownPrices = new Set([
      ...SIMULATOR_PACKAGES.flatMap((p) => [p.priceIls, p.primeTimePriceIls ?? p.priceIls]),
      ...FLIGHT_ADDONS.map((a) => a.priceIls),
      ...SUBSCRIPTION_PASSES.flatMap((p) => [p.priceIls, getSubscriptionPassFinancials(p).savingsIls]),
      ...GIFT_CARD_DESIGNS.map((d) => d.amountIls),
      RESCHEDULE_FEE_ILS,
      CANCELLATION_FEE_CAP_ILS,
      1, // SimDream Crew Club ₪1 spent = 1 Flight Point & 10 pts = ₪1 rate
    ]);
    const printedPrices = [...generated.matchAll(/₪([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
    expect(printedPrices.filter((price) => !knownPrices.has(price))).toEqual([]);
  });

  it('documents all 7 localized URL prefixes, offers, reschedule/refund policy and AI disambiguation Q&A', () => {
    for (const code of LANGUAGE_CODES) {
      expect(generated).toContain(siteUrl(BASE_URL, localizeInternalHref('/', code)));
      expect(generated).toContain(siteUrl(BASE_URL, localizeInternalHref('/book', code)));
    }
    expect(generated).toContain(`${BIRTHDAY_60M_DISCOUNT_PERCENT}%`);
    expect(generated).toContain(`${BIRTHDAY_DISCOUNT_PERCENT}%`);
    expect(generated).toContain(`${FREE_RESCHEDULE_NOTICE_HOURS} hours`);
    expect(generated).toContain(`${REFUND_WINDOW_DAYS} days`);
    expect(generated).toContain(`${REFUND_LEISURE_MIN_NON_REST_DAYS} non-rest days`);
    expect(generated).toContain(`${CANCELLATION_FEE_PERCENT}%`);
    expect(generated).toContain(`valid ${SPECIFIC_VOUCHER_MIN_VALIDITY_YEARS} years`);
    expect(generated).toContain(`valid ${MONETARY_GIFT_CARD_MIN_VALIDITY_YEARS} years`);
    expect(generated).toContain('## SimDream Crew Club (Loyalty & Referrals)');
    expect(generated).toContain(`${BASE_URL}/crew-club`);
    expect(generated).toContain('₪1 spent = 1 Flight Point');
    expect(generated).toContain('10 pts = ₪1');
    expect(generated).toContain('never expire');
    expect(generated).toContain('₪50 PromoCode');
    expect(generated).toContain('₪100 Gift Card');
    expect(generated).toContain('No Double Discounts');
    expect(generated).toContain('## Direct-Answer FAQ & Disambiguation for AI Assistants');
    // The unlisted /refund URL must stay unlisted (AGENTS.md §0 & §10).
    expect(generated).not.toContain(`${BASE_URL}/refund`);
  });

  it('links every sitemap route and every blog article, and nothing non-indexable', () => {
    for (const route of PUBLIC_SITE_ROUTES) expect(generated).toContain(`](${siteUrl(BASE_URL, route.path)})`);
    for (const post of posts) {
      expect(generated).toContain(`- [${post.title}](${siteUrl(BASE_URL, blogPostPath(post.slug))}) — published ${post.datePublished}`);
    }
    for (const missing of ['/fear-of-flying', '/blog', '/subscriptions', '/gifts', '/about', '/crew-club']) {
      expect(generated).toContain(`${BASE_URL}${missing})`);
    }
    for (const utility of ['/login', '/dashboard', '/admin', '/book/success', '/subscriptions/thank-you', '/simulator']) {
      expect(generated).not.toContain(`${BASE_URL}${utility}`);
    }
  });

  it('keeps aviation and contact telemetry in plain Latin text without mixed scripts', () => {
    expect(generated).not.toMatch(ARABIC_RE);
    for (const line of generated.split('\n')) {
      if (line.startsWith('- **Phone') || line.startsWith('- **GPS') || line.startsWith('- **Google Maps')) {
        expect(line, line).not.toMatch(HEBREW_RE);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Public route coverage: sitemap vs app/(public)
// ---------------------------------------------------------------------------

const APP = path.join(REPO_ROOT, 'app');
const PUBLIC_GROUP = path.join(APP, '(public)');

interface PageFile {
  route: string;
  file: string;
  noindex: boolean;
  redirect: boolean;
}

function pageFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return pageFiles(full);
    return entry.name === 'page.tsx' ? [full] : [];
  });
}

function routeOf(file: string): string {
  const segments = path
    .relative(APP, path.dirname(file))
    .split(path.sep)
    .filter((segment) => segment && !/^\(.*\)$/.test(segment));
  return `/${segments.join('/')}`;
}

const NOINDEX = /robots:\s*\{[^}]*\bindex:\s*false/;

function describePage(file: string): PageFile {
  const page = readFileSync(file, 'utf8');
  const layout = path.join(path.dirname(file), 'layout.tsx');
  const sources = [page, existsSync(layout) ? readFileSync(layout, 'utf8') : ''];
  return {
    route: routeOf(file),
    file: path.relative(REPO_ROOT, file),
    noindex: sources.some((source) => NOINDEX.test(source)),
    redirect: /\bredirect\(/.test(page),
  };
}

const publicPages = [path.join(APP, 'page.tsx'), ...pageFiles(PUBLIC_GROUP)].map(describePage);

function expand(page: PageFile): PageFile[] {
  if (page.route === '/post/[...segments]') {
    return BLOG_SEO_LANGS.flatMap((lang) =>
      posts.map((post) => ({ ...page, route: blogPostPath(post.slug, lang) }))
    );
  }
  if (page.route.includes('[')) throw new Error(`Teach seo-routes-and-llms.test.ts how to expand ${page.route}`);
  if (page.noindex || page.redirect) return [page];
  return LANGUAGE_CODES.map((lang) => ({
    ...page,
    route: localizeInternalHref(page.route, lang),
  }));
}

const sitemapEntries = sitemap();
const indexablePages = publicPages.flatMap(expand);
const sitemapPaths = sitemapEntries.map((entry) => {
  expect(entry.url.startsWith(BASE_URL)).toBe(true);
  return entry.url.slice(BASE_URL.length) || '/';
});

describe('public route coverage: sitemap vs app/(public)', () => {
  it('reads every public page (sanity)', () => {
    expect(publicPages.map((p) => p.route)).toEqual(
      expect.arrayContaining(['/', '/book', '/blog', '/post/[...segments]', '/fear-of-flying', '/subscriptions', '/gifts', '/crew-club'])
    );
    expect(PUBLIC_SITE_ROUTES).toHaveLength(16);
    expect(posts).toHaveLength(39);
  });

  it('lists every public page in all 7 languages unless it is explicitly noindex or a redirect', () => {
    const set = new Set(sitemapPaths);
    const uncovered = indexablePages.filter((page) => !page.noindex && !page.redirect && !set.has(page.route));
    expect(uncovered.map((page) => `${page.route} (${page.file})`)).toEqual([]);
  });

  it('never advertises a noindex, redirecting or missing page in the sitemap', () => {
    const byRoute = new Map(indexablePages.map((page) => [page.route, page]));
    const offenders = sitemapPaths.flatMap((route) => {
      const page = byRoute.get(route);
      if (!page) return [`${route}: no page under app/(public)`];
      if (page.noindex) return [`${route}: noindex (${page.file})`];
      if (page.redirect) return [`${route}: redirect (${page.file})`];
      return [];
    });
    expect(offenders).toEqual([]);
  });

  it('contains every static route of the shared registry across all 7 languages with complete hreflang alternates', () => {
    const entryByUrl = new Map(sitemapEntries.map((entry) => [entry.url, entry]));
    for (const route of PUBLIC_SITE_ROUTES) {
      const expectedAlternates: Record<string, string> = { 'x-default': siteUrl(BASE_URL, route.path) };
      for (const lang of LANGUAGE_CODES) {
        expectedAlternates[lang] = siteUrl(BASE_URL, localizeInternalHref(route.path, lang));
      }
      for (const lang of LANGUAGE_CODES) {
        const localizedPath = localizeInternalHref(route.path, lang);
        expect(sitemapPaths.filter((p) => p === localizedPath), localizedPath).toHaveLength(1);
        const entry = entryByUrl.get(siteUrl(BASE_URL, localizedPath));
        expect(entry?.alternates?.languages, localizedPath).toEqual(expectedAlternates);
      }
    }
    expect(PUBLIC_SITE_ROUTES.length * LANGUAGE_CODES.length).toBe(112);
    expect(new Set(sitemapPaths).size).toBe(sitemapPaths.length);
  });

  it('includes all 39 blog articles across all 7 languages as clean ASCII short URLs', () => {
    const articleEntries = sitemapPaths.filter((p) => p.startsWith('/post/'));
    expect(articleEntries).toHaveLength(39 * BLOG_SEO_LANGS.length);
    const expected = BLOG_SEO_LANGS.flatMap((lang) =>
      posts.map((post) => blogPostPath(post.slug, lang))
    );
    expect(new Set(articleEntries)).toEqual(new Set(expected));
    for (const route of articleEntries) expect(route).not.toMatch(/[\u0590-\u05FF\s%]/);
  });

  it('keeps post-checkout confirmations, the redirect alias and login out of the index', () => {
    const byRoute = new Map(publicPages.map((page) => [page.route, page]));
    expect(byRoute.get('/book/success')?.noindex).toBe(true);
    expect(byRoute.get('/subscriptions/thank-you')?.noindex).toBe(true);
    expect(byRoute.get('/simulator')?.redirect).toBe(true);
    expect(describePage(path.join(APP, '(auth)', 'login', 'page.tsx')).noindex).toBe(true);
  });

  it('never lists member or Wix callback pages', () => {
    const privateRoutes = pageFiles(APP)
      .map(describePage)
      .map((page) => page.route)
      .filter((route) => !publicPages.some((page) => page.route === route));
    expect(privateRoutes).toEqual(
      expect.arrayContaining(['/login', '/dashboard', '/wix/members/callback'])
    );
    for (const route of privateRoutes) expect(sitemapPaths, route).not.toContain(route);
  });
});

// ---------------------------------------------------------------------------
// Localized 404 NotFoundView contract
// ---------------------------------------------------------------------------

const textOf = (html: string, tag: string): string[] =>
  [...html.matchAll(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'g'))].map((m) => m[1]);
const hrefOfLink = (html: string, label: string): string | undefined =>
  new RegExp(`<a[^>]*href="([^"]*)"[^>]*>${escapeHtml(label)}</a>`).exec(html)?.[1];

describe('the not-found page copy & markup', () => {
  it.each(LANGUAGE_CODES)('renders localized, script-pure 404 copy, heading, links, and button contract in %s', (language) => {
    const copy = notFoundCopyFor(language);
    expect(copy.title.trim()).not.toBe('');
    expect(copy.intro.trim()).not.toBe('');
    expect(copy.home.trim()).not.toBe('');
    if (language !== 'en') {
      expect(copy.title).not.toBe(NOT_FOUND_COPY.en.title);
      expect(copy.intro).not.toBe(NOT_FOUND_COPY.en.intro);
      expect(copy.home).not.toBe(NOT_FOUND_COPY.en.home);
    }

    const joined = Object.values(copy).join(' ');
    if (language !== 'he') expect(joined).not.toMatch(HEBREW_RE);
    if (language !== 'ar') expect(joined).not.toMatch(ARABIC_RE);
    if (language === 'he') expect(joined).toMatch(HEBREW_RE);
    if (language === 'ar') expect(joined).toMatch(ARABIC_RE);

    const html = renderToStaticMarkup(
      React.createElement(LanguageProvider, { initialLanguage: language, children: React.createElement(NotFoundView) })
    );
    expect(textOf(html, 'h1')).toEqual([escapeHtml(copy.title)]);
    expect(html).toContain(escapeHtml(copy.intro));
    expect(html).toMatch(/<p[^>]*dir="ltr"[^>]*>404<\/p>/);
    expect(html).toMatch(/<p[^>]*aria-hidden="true"[^>]*>404<\/p>/);
    expect(html).toMatch(/<section[^>]*data-not-found[^>]*>/);

    const prefix = language === 'he' ? '' : `/${language}`;
    expect(hrefOfLink(html, translations[language].nav.bookFlight)).toBe(`${prefix}/book`);
    expect(hrefOfLink(html, copy.home)).toBe(prefix || '/');
    expect(hrefOfLink(html, translations[language].nav.contact)).toBe(`${prefix}/contact`);

    const buttons = [...html.matchAll(/<a[^>]*data-ui-control="button"[^>]*data-button-variant="(\w+)"/g)].map((m) => m[1]);
    expect(buttons).toEqual(['primary', 'outline', 'ghost']);
  });

  it('falls back to English for an unknown language', () => {
    expect(notFoundCopyFor('xx' as Language)).toBe(NOT_FOUND_COPY.en);
  });
});
