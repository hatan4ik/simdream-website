import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { NOT_FOUND_COPY, NotFoundView, notFoundCopyFor } from '@/components/not-found';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import { BLOG_SEO_LANGS } from '@/lib/data/blog-seo';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { LANGUAGE_CODES } from '@/lib/i18n/language-preference';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { translations, type Language } from '@/lib/i18n/translations';
import { PUBLIC_SITE_ROUTES, blogPostPath, siteUrl } from '@/lib/seo/site-routes';
import { REPO_ROOT } from './_support/source';

/**
 * Every public page is either in the sitemap (in all 7 languages) or deliberately kept out
 * of the index, and the sitemap never advertises a page that is noindex, a redirect, or
 * missing. The 39 blog articles are expanded across all 7 languages from the corpus.
 */

const APP = path.join(REPO_ROOT, 'app');
const PUBLIC_GROUP = path.join(APP, '(public)');
const BASE_URL = FACILITY_INFO.primaryDomain;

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

/** App Router path for a page file: route groups such as (public) are not URL segments. */
function routeOf(file: string): string {
  const segments = path
    .relative(APP, path.dirname(file))
    .split(path.sep)
    .filter((segment) => segment && !/^\(.*\)$/.test(segment));
  return `/${segments.join('/')}`;
}

/** `robots: { index: false }` on the page or on a layout in the same directory (the login pattern). */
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
const posts = getAllBlogPosts();

/** Static pages and the dynamic article route expanded across all 7 canonical URLs. */
function expand(page: PageFile): PageFile[] {
  if (page.route === '/post/[...segments]') {
    return BLOG_SEO_LANGS.flatMap((lang) =>
      posts.map((post) => ({ ...page, route: blogPostPath(post.slug, lang) }))
    );
  }
  if (page.route.includes('[')) throw new Error(`Teach route-coverage.test.ts how to expand ${page.route}`);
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
// Localized 404 NotFoundView contract (merged from not-found-page.test.ts)
// ---------------------------------------------------------------------------

const HEBREW_RE = /[\u0590-\u05FF]/;
const ARABIC_RE = /[\u0600-\u06FF]/;
const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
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
