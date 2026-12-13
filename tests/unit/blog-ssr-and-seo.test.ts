import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { BLOG_AUTHORS, DEFAULT_BLOG_AUTHOR_ID, getBlogAuthor } from '@/lib/data/blog-authors';
import { BLOG_CATEGORIES, toBlogIndexPost, type BlogIndexPost, type BlogPost } from '@/lib/data/blog-categories';
import { getShortSlugMatch } from '@/lib/data/blog-legacy-slugs';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import {
  BLOG_SEO_LANGS,
  getLocalizedBlogSeo,
  getLocalizedBlogSeoSync,
  resolveShortSlug,
} from '@/lib/data/blog-seo';
import { SHORT_SLUG_BY_TID } from '@/lib/data/blog-short-slugs';
import blogSlugMapData from '@/lib/data/blog-slug-map.json';
import type { Language } from '@/lib/i18n/languages';
import { buildBlogPostMetadata } from '@/lib/seo/blog-post-metadata';
import {
  BLOG_BREADCRUMB_LABELS,
  blogPostCanonicalUrl,
  buildBlogBreadcrumbJsonLd,
  buildBlogPostingJsonLd,
} from '@/lib/seo/blog-structured-data';
import { blogPostPath } from '@/lib/seo/site-routes';
import * as wixClient from '@/lib/wix/client';
import * as wixConfig from '@/lib/wix/config';
import { REPO_ROOT } from './_support/source';

const mockState = vi.hoisted(() => ({
  routedLocale: null as string | null,
  languageOverride: null as { language: Language; languageResolved: boolean } | null,
  listWixBlogPosts: vi.fn<(options?: { language?: string }) => Promise<readonly BlogPost[]>>(),
  harness: {
    active: false,
    stateIndex: 0,
    refIndex: 0,
    states: new Map<number, unknown>(),
    refs: new Map<number, { current: unknown }>(),
    effects: [] as Array<{ cb: () => void | (() => void); deps?: readonly unknown[] }>,
    prevDeps: [] as Array<readonly unknown[] | undefined>,
  },
}));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const wrap = {
    ...actual,
    useState: (initial?: unknown) => {
      if (!mockState.harness.active) return actual.useState(initial);
      const idx = mockState.harness.stateIndex++;
      if (!mockState.harness.states.has(idx)) {
        mockState.harness.states.set(idx, typeof initial === 'function' ? (initial as () => unknown)() : initial);
      }
      const setState = (next: unknown) => {
        const prev = mockState.harness.states.get(idx);
        mockState.harness.states.set(idx, typeof next === 'function' ? (next as (p: unknown) => unknown)(prev) : next);
      };
      return [mockState.harness.states.get(idx), setState];
    },
    useRef: (initial?: unknown) => {
      if (!mockState.harness.active) return actual.useRef(initial);
      const idx = mockState.harness.refIndex++;
      if (!mockState.harness.refs.has(idx)) mockState.harness.refs.set(idx, { current: initial });
      return mockState.harness.refs.get(idx)!;
    },
    useMemo: (factory: () => unknown, deps?: readonly unknown[]) =>
      mockState.harness.active ? factory() : actual.useMemo(factory, deps as React.DependencyList),
    useEffect: (cb: () => void | (() => void), deps?: readonly unknown[]) => {
      if (!mockState.harness.active) return actual.useEffect(cb, deps);
      mockState.harness.effects.push({ cb, deps });
    },
  };
  return { ...wrap, default: wrap };
});

vi.mock('next/headers', () => ({
  headers: async () => new Headers(mockState.routedLocale ? { 'x-simdream-locale': mockState.routedLocale } : {}),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/wix/blog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/wix/blog')>();
  return {
    ...actual,
    listWixBlogPosts: (options?: { language?: string }) => mockState.listWixBlogPosts(options),
  };
});

vi.mock('@/lib/i18n/language-context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/language-context')>();
  return {
    ...actual,
    useLanguage: () => {
      if (mockState.languageOverride) {
        return {
          language: mockState.languageOverride.language,
          languageResolved: mockState.languageOverride.languageResolved,
        } as ReturnType<typeof actual.useLanguage>;
      }
      return actual.useLanguage();
    },
  };
});

import BlogPage from '@/app/(public)/blog/page';
import { BlogCard } from '@/components/blog/BlogCard';
import { BlogIndexView } from '@/components/blog/BlogIndexView';
import { BlogPostPageView } from '@/components/blog/BlogPostPageView';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { getServerLocaleBundle } from '@/lib/i18n/server-locale';
import { resolveBlogPost } from '@/lib/wix/blog';

const HEBREW_RE = /[\u0590-\u05FF]/;
const ARABIC_RE = /[\u0600-\u06FF]/;
const CYRILLIC_RE = /[\u0400-\u04FF]/;

// ---------------------------------------------------------------------------
// Blog SEO registry & short canonical URLs
// ---------------------------------------------------------------------------

describe('blog-seo.json registry & short canonical URLs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves checked-in SEO data when the invoking working directory has no public data', () => {
    const originalCwd = process.cwd();
    const emptyCwd = mkdtempSync(path.join(tmpdir(), 'simdream-blog-seo-'));

    try {
      process.chdir(emptyCwd);
      expect(getLocalizedBlogSeoSync('aircraft-systems-guide', 'en')?.shortSlug).toBe('aircraft-systems-guide');
    } finally {
      process.chdir(originalCwd);
      rmSync(emptyCwd, { recursive: true, force: true });
    }
  });

  it('covers all 39 posts across all 7 languages with unique ASCII shortSlugs', async () => {
    const posts = getAllBlogPosts();
    const entries = Object.entries(SHORT_SLUG_BY_TID);
    expect(entries).toHaveLength(posts.length);
    expect(entries).toHaveLength(39);

    const seenSlugs = new Set<string>();

    for (const [tid, shortSlug] of entries) {
      expect(shortSlug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(shortSlug.length).toBeLessThanOrEqual(55);
      const words = shortSlug.split('-');
      expect(words.length).toBeGreaterThanOrEqual(3);
      expect(words.length).toBeLessThanOrEqual(6);
      expect(seenSlugs.has(shortSlug)).toBe(false);
      seenSlugs.add(shortSlug);

      for (const lang of BLOG_SEO_LANGS) {
        const loc = await getLocalizedBlogSeo(tid, lang);
        expect(loc).toBeDefined();
        expect(loc!.shortSlug).toBe(shortSlug);
        expect(loc!.metaTitle.length).toBeGreaterThanOrEqual(48);
        expect(loc!.metaTitle.length).toBeLessThanOrEqual(60);
        expect(loc!.metaTitle.endsWith('| SimDream')).toBe(true);
        expect(loc!.metaDescription.length).toBeGreaterThanOrEqual(135);
        expect(loc!.metaDescription.length).toBeLessThanOrEqual(160);
        expect(loc!.keywords.length).toBeGreaterThanOrEqual(3);
        expect(loc!.keywords.length).toBeLessThanOrEqual(5);

        if (lang !== 'he') {
          expect(loc!.metaTitle).not.toMatch(HEBREW_RE);
          expect(loc!.metaDescription).not.toMatch(HEBREW_RE);
        }
        if (lang !== 'ar') {
          expect(loc!.metaTitle).not.toMatch(ARABIC_RE);
          expect(loc!.metaDescription).not.toMatch(ARABIC_RE);
        }
        if (lang !== 'ru') {
          expect(loc!.metaTitle).not.toMatch(CYRILLIC_RE);
          expect(loc!.metaDescription).not.toMatch(CYRILLIC_RE);
        }
      }
    }
  });

  it('resolves every legacy slug from blog-posts.json and blog-slug-map.json to its shortSlug', async () => {
    for (const post of getAllBlogPosts()) {
      const match = getShortSlugMatch(post.slug);
      expect(match, post.slug).toBeDefined();
      expect(match?.isLegacy).toBe(true);
      expect(resolveShortSlug(post.slug)).toBe(match?.shortSlug);
      expect(blogPostPath(post.slug, 'he')).toBe(`/post/${match?.shortSlug}`);
      const loc = await getLocalizedBlogSeo(post.slug, 'he');
      expect(loc?.shortSlug).toBe(match?.shortSlug);
    }

    const bySlug = (blogSlugMapData as { bySlug: Record<string, { translationId: string; language: string }> }).bySlug;
    for (const [legacySlug, info] of Object.entries(bySlug)) {
      const match = getShortSlugMatch(legacySlug);
      expect(match, legacySlug).toBeDefined();
      expect(match?.translationId).toBe(info.translationId);
      expect(match?.isLegacy).toBe(true);
      expect((await getLocalizedBlogSeo(legacySlug, info.language))?.shortSlug).toBe(match?.shortSlug);
    }
  });

  it('builds localized metadata with all 6 hreflang alternates + x-default and guards language-mismatch fallbacks', async () => {
    const hePost = await resolveBlogPost('aircraft-systems-guide', 'he');
    expect(hePost).toBeDefined();
    expect(hePost?.hasTranslatedBody).toBe(true);
    const heMeta = await buildBlogPostMetadata(hePost);
    expect(heMeta.alternates?.canonical).toBe('https://www.simdream.co.il/post/aircraft-systems-guide');
    expect(heMeta.alternates?.languages?.['x-default']).toBe('https://www.simdream.co.il/post/aircraft-systems-guide');
    expect(heMeta.alternates?.languages?.en).toBe('https://www.simdream.co.il/post/en/aircraft-systems-guide');
    expect(heMeta.robots).toBeUndefined();

    // Non-Hebrew fallback without live Wix translated body should noindex & canonicalize to Hebrew
    const enFallback = await resolveBlogPost('aircraft-systems-guide', 'en');
    expect(enFallback).toBeDefined();
    expect(enFallback?.hasTranslatedBody).toBe(false);
    const enFallbackMeta = await buildBlogPostMetadata(enFallback);
    expect(enFallbackMeta.robots).toEqual({ index: false, follow: true });
    expect(enFallbackMeta.alternates?.canonical).toBe('https://www.simdream.co.il/post/aircraft-systems-guide');
    expect(enFallbackMeta.title).toBe((await getLocalizedBlogSeo('aircraft-systems-guide', 'en'))?.metaTitle);
  });

  it('prefers Wix seoData.tags when live Wix Blog returns SEO tags', async () => {
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(true);
    vi.spyOn(wixClient, 'wixPost').mockResolvedValue({
      posts: [
        {
          id: 'live-1',
          title: 'Aircraft Systems Guide',
          slug: 'aircraft-systems-guide-mastering-the-cockpit-without-getting-lost',
          excerpt: 'Fallback excerpt',
          language: 'en',
          translationId: '67660d2d-af7a-402d-b9db-408e73d5c114',
          seoData: {
            tags: [
              { type: 'title', children: 'Custom Wix SEO Title | SimDream' },
              { type: 'meta', props: { name: 'description', content: 'Custom Wix SEO description for 737 cockpit systems.' } },
            ],
          },
          richContent: {
            nodes: [{ type: 'PARAGRAPH', nodes: [{ textData: { text: 'Translated English body.' } }] }],
          },
        },
      ],
    });

    const post = await resolveBlogPost('aircraft-systems-guide', 'en');
    expect(post?.hasTranslatedBody).toBe(true);
    expect(post?.seoTitle).toBe('Custom Wix SEO Title | SimDream');
    expect(post?.seoDescription).toBe('Custom Wix SEO description for 737 cockpit systems.');
    const meta = await buildBlogPostMetadata(post);
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toBe('https://www.simdream.co.il/post/en/aircraft-systems-guide');
  });

  it('handles concurrent cold-start loads and serves warm value caches for loadBlogPosts and loadBlogSeoData', async () => {
    const { loadBlogPosts, resetBlogPostsCacheForTests } = await import('@/lib/data/blog-posts');
    const { loadBlogSeoData, resetBlogSeoCacheForTests } = await import('@/lib/data/blog-seo');
    resetBlogPostsCacheForTests();
    resetBlogSeoCacheForTests();

    const [firstPosts, secondPosts] = await Promise.all([loadBlogPosts(), loadBlogPosts()]);
    expect(firstPosts.length).toBeGreaterThan(0);
    expect(secondPosts.length).toBe(firstPosts.length);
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

  it('fetches blog-posts.json and blog-seo.json from NEXT_PUBLIC_APP_URL when local public/ disk is absent', async () => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://headless-staging.wix-site-host.com/');
    vi.doMock('node:fs/promises', () => ({
      readFile: vi.fn().mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT' })),
    }));
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.endsWith('/data/blog-posts.json')) {
        return new Response(
          JSON.stringify([
            {
              id: 'p1',
              slug: 'test-post',
              title: 'Test',
              excerpt: 'Excerpt',
              coverImage: 'https://static.wixstatic.com/media/test.webp',
              datePublished: '2026-11-01',
              readingTimeMinutes: 4,
              category: 'aviation_knowledge',
              ctaTarget: 'general_booking',
              contentNodes: [],
            },
          ]),
          { status: 200 }
        );
      }
      if (url.endsWith('/data/blog-seo.json')) {
        return new Response(
          JSON.stringify({
            'tid-1': { he: ['t', 'd'], en: ['t', 'd'], ru: ['t', 'd'], fr: ['t', 'd'], es: ['t', 'd'], ar: ['t', 'd'], de: ['t', 'd'] },
          }),
          { status: 200 }
        );
      }
      return new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      const blogPosts = await import('@/lib/data/blog-posts');
      const blogSeo = await import('@/lib/data/blog-seo');
      blogPosts.resetBlogPostsCacheForTests();
      blogSeo.resetBlogSeoCacheForTests();

      const posts = await blogPosts.loadBlogPosts();
      const seo = await blogSeo.loadBlogSeoData();

      expect(posts).toHaveLength(1);
      expect(seo).toHaveProperty('tid-1');
      expect(fetchMock).toHaveBeenCalledWith(
        'https://headless-staging.wix-site-host.com/data/blog-posts.json',
        expect.any(Object)
      );
      expect(fetchMock).toHaveBeenCalledWith(
        'https://headless-staging.wix-site-host.com/data/blog-seo.json',
        expect.any(Object)
      );
    } finally {
      vi.doUnmock('node:fs/promises');
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it('prefers Cloudflare ASSETS binding over HTTP fallback and logs warnings on fallback errors', async () => {
    vi.resetModules();
    vi.doMock('node:fs/promises', () => ({
      readFile: vi.fn().mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT' })),
    }));
    const cfSymbol = Symbol.for('__cloudflare-context__');
    const assetsFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url === 'https://assets.local/data/blog-posts.json') {
        return new Response(
          JSON.stringify([
            {
              id: 'cf-1',
              slug: 'cf-post',
              title: 'CF Post',
              excerpt: 'CF Excerpt',
              coverImage: 'https://static.wixstatic.com/media/test.webp',
              datePublished: '2026-11-01',
              readingTimeMinutes: 3,
              category: 'aviation_knowledge',
              ctaTarget: 'general_booking',
              contentNodes: [],
            },
          ]),
          { status: 200 }
        );
      }
      if (url === 'https://assets.local/data/blog-seo.json') {
        return new Response(
          JSON.stringify({
            'cf-tid': { he: ['t', 'd'], en: ['t', 'd'], ru: ['t', 'd'], fr: ['t', 'd'], es: ['t', 'd'], ar: ['t', 'd'], de: ['t', 'd'] },
          }),
          { status: 200 }
        );
      }
      return new Response('not found', { status: 404 });
    });
    (globalThis as Record<symbol, unknown>)[cfSymbol] = { env: { ASSETS: { fetch: assetsFetch } } };
    const httpFetch = vi.fn();
    vi.stubGlobal('fetch', httpFetch);

    try {
      const blogPosts = await import('@/lib/data/blog-posts');
      const blogSeo = await import('@/lib/data/blog-seo');
      blogPosts.resetBlogPostsCacheForTests();
      blogSeo.resetBlogSeoCacheForTests();

      const posts = await blogPosts.loadBlogPosts();
      const seo = await blogSeo.loadBlogSeoData();

      expect(posts).toHaveLength(1);
      expect(posts[0]?.id).toBe('cf-1');
      expect(seo).toHaveProperty('cf-tid');
      expect(assetsFetch).toHaveBeenCalledWith('https://assets.local/data/blog-posts.json');
      expect(assetsFetch).toHaveBeenCalledWith('https://assets.local/data/blog-seo.json');
      expect(httpFetch).not.toHaveBeenCalled();

      // Verify warning log when ASSETS and HTTP both fail
      blogPosts.resetBlogPostsCacheForTests();
      blogSeo.resetBlogSeoCacheForTests();
      delete (globalThis as Record<symbol, unknown>)[cfSymbol];
      httpFetch.mockRejectedValue(new Error('network down'));
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(await blogPosts.loadBlogPosts()).toEqual([]);
      expect(await blogSeo.loadBlogSeoData()).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[blog-posts]'), 'network down');
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[blog-seo]'), 'network down');
    } finally {
      delete (globalThis as Record<symbol, unknown>)[cfSymbol];
      vi.doUnmock('node:fs/promises');
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});

// ---------------------------------------------------------------------------
// Blog structured data & JSON-LD escaping
// ---------------------------------------------------------------------------

const allPosts = getAllBlogPosts();
const samplePost = allPosts[0]!;
const POST_VIEW = 'components/blog/BlogPostPageView.tsx';

describe('blog author registry (E-E-A-T bylines)', () => {
  it('has a default byline whose profiles are only the official Sim Dream channels', () => {
    const author = getBlogAuthor();
    expect(author.id).toBe(DEFAULT_BLOG_AUTHOR_ID);
    expect(author.nameHe).toMatch(HEBREW_RE);
    expect(author.roleHe).toMatch(HEBREW_RE);
    expect(author.url).toBe(`${FACILITY_INFO.primaryDomain}/about`);
    const official = new Set<string>([...Object.values(FACILITY_INFO.social), FACILITY_INFO.googleMapsUrl]);
    for (const candidate of Object.values(BLOG_AUTHORS)) {
      expect(candidate.sameAs.length).toBeGreaterThan(0);
      for (const url of candidate.sameAs) expect(official.has(url), url).toBe(true);
    }
  });

  it('resolves every post to a registered author', () => {
    for (const post of allPosts) expect(BLOG_AUTHORS[getBlogAuthor(post.authorId).id]).toBeDefined();
  });
});

describe('BlogPosting JSON-LD', () => {
  it('names a Person author backed by the registry, with the publisher kept', () => {
    const jsonLd = buildBlogPostingJsonLd(samplePost);
    const author = getBlogAuthor(samplePost.authorId);
    expect(jsonLd['@type']).toBe('BlogPosting');
    expect(jsonLd.author['@type']).toBe('Person');
    expect(jsonLd.author.name).toBe(author.nameHe);
    expect(jsonLd.author.alternateName).toBe(author.nameEn);
    expect(jsonLd.author.jobTitle).toBe(author.roleEn);
    expect(jsonLd.author.url).toBe(author.url);
    expect(jsonLd.author.sameAs).toEqual([...author.sameAs]);
    expect(jsonLd.author.worksFor).toMatchObject({ '@type': 'Organization', url: FACILITY_INFO.primaryDomain });
    expect(jsonLd.publisher).toMatchObject({
      '@type': 'Organization',
      name: 'Sim Dream LTD',
      logo: { '@type': 'ImageObject', url: `${FACILITY_INFO.primaryDomain}/brand/simdream-logo.png` },
    });
  });

  it('keeps the existing BlogPosting fields', () => {
    const jsonLd = buildBlogPostingJsonLd(samplePost);
    expect(jsonLd).toMatchObject({
      '@context': 'https://schema.org',
      headline: samplePost.title,
      description: samplePost.excerpt,
      image: [samplePost.coverImage],
      datePublished: samplePost.datePublished,
      inLanguage: 'he-IL',
      mainEntityOfPage: { '@type': 'WebPage', '@id': blogPostCanonicalUrl(samplePost) },
    });
    expect(blogPostCanonicalUrl(samplePost)).toBe(`${FACILITY_INFO.primaryDomain}${blogPostPath(samplePost.slug, 'he')}`);
  });

  it('omits dateModified when the corpus has none, and never mirrors datePublished', () => {
    for (const post of allPosts) {
      const jsonLd = buildBlogPostingJsonLd(post);
      if (post.dateModified) {
        expect(jsonLd.dateModified).toBe(post.dateModified);
        expect(post.dateModified >= post.datePublished).toBe(true);
      } else {
        expect(jsonLd).not.toHaveProperty('dateModified');
      }
    }
    const edited: BlogPost = { ...samplePost, dateModified: '2026-11-01' };
    expect(buildBlogPostingJsonLd(edited).dateModified).toBe('2026-11-01');
  });
});

describe('BreadcrumbList JSON-LD', () => {
  it('is Home → Blog → article title in the page language', () => {
    const jsonLd = buildBlogBreadcrumbJsonLd(samplePost);
    expect(jsonLd['@type']).toBe('BreadcrumbList');
    expect(jsonLd.inLanguage).toBe('he-IL');
    expect(jsonLd.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: BLOG_BREADCRUMB_LABELS.he.home, item: FACILITY_INFO.primaryDomain },
      { '@type': 'ListItem', position: 2, name: BLOG_BREADCRUMB_LABELS.he.blog, item: `${FACILITY_INFO.primaryDomain}/blog` },
      { '@type': 'ListItem', position: 3, name: samplePost.title, item: blogPostCanonicalUrl(samplePost) },
    ]);
    for (const label of Object.values(BLOG_BREADCRUMB_LABELS.he)) expect(label).toMatch(/^[\u0590-\u05FF\s]+$/);
  });

  it('supports localized inLanguage and BreadcrumbList labels for non-Hebrew posts', () => {
    const enPost: BlogPost = { ...samplePost, language: 'en', title: 'Does Autopilot Land by Itself?' };
    const postingEn = buildBlogPostingJsonLd(enPost);
    const breadcrumbEn = buildBlogBreadcrumbJsonLd(enPost);
    expect(postingEn.inLanguage).toBe('en-US');
    expect(postingEn.mainEntityOfPage['@id']).toBe(`${FACILITY_INFO.primaryDomain}${blogPostPath(samplePost.slug, 'en')}`);
    expect(breadcrumbEn.inLanguage).toBe('en-US');
    expect(breadcrumbEn.itemListElement[0]?.name).toBe(BLOG_BREADCRUMB_LABELS.en.home);
    expect(breadcrumbEn.itemListElement[1]?.name).toBe(BLOG_BREADCRUMB_LABELS.en.blog);
  });
});

describe('JSON-LD scripts on the article view', () => {
  const BREAKOUT = '</script><script>alert(1)</script>';

  function renderJsonLdPayloads(post: BlogPost): { markup: string; payloads: string[] } {
    const markup = renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: 'he',
        children: React.createElement(BlogPostPageView, { post }),
      })
    );
    const payloads = [...markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => match[1]!);
    return { markup, payloads };
  }

  it('keeps a title and SEO description that carry a script end tag inside the JSON-LD string', () => {
    const hostile: BlogPost = {
      ...samplePost,
      title: `Title ${BREAKOUT}`,
      seoDescription: `Description ${BREAKOUT}`,
    };

    const { markup, payloads } = renderJsonLdPayloads(hostile);

    // Exactly the two JSON-LD scripts open and close: no payload ended early, none opened a second script.
    expect(markup.match(/<script/g), 'script elements in the article markup').toHaveLength(2);
    expect(markup.match(/<\/script>/g), 'script end tags in the article markup').toHaveLength(2);
    expect(payloads).toHaveLength(2);
    for (const payload of payloads) expect(payload).not.toMatch(/<\/script/i);

    const [posting, breadcrumb] = payloads.map((payload) => JSON.parse(payload) as Record<string, unknown>);
    expect(posting!.headline).toBe(hostile.title);
    expect(posting!.description).toBe(hostile.seoDescription);
    const trail = breadcrumb!.itemListElement as Array<{ name: string }>;
    expect(trail.at(-1)!.name).toBe(hostile.title);
  });

  it('serialises both scripts with serializeJsonLd, never a bare JSON.stringify', () => {
    const source = readFileSync(path.join(REPO_ROOT, POST_VIEW), 'utf8');
    expect(source).toContain('serializeJsonLd(blogPostingJsonLd)');
    expect(source).toContain('serializeJsonLd(breadcrumbJsonLd)');
    expect(source).not.toContain('JSON.stringify');
  });
});

// ---------------------------------------------------------------------------
// /<lang>/blog Server Component SSR and mount-fetch skip
// ---------------------------------------------------------------------------

const ENGLISH_POSTS: readonly BlogPost[] = [
  {
    id: 'post-en-1',
    slug: 'boeing-737-max-crosswind-landing',
    shortSlug: '737-crosswind',
    canonicalPath: '/post/en/737-crosswind',
    title: 'Mastering Crosswind Landings in the Boeing 737 MAX',
    excerpt: 'How airline captains fly the crab-to-decrab transition on wet runways.',
    coverImage: 'https://static.wixstatic.com/media/49097a_89df782bcec442a4921ae970d077c0f1~mv2.webp',
    datePublished: '2026-11-12',
    readingTimeMinutes: 6,
    category: 'aviation_knowledge',
    ctaTarget: 'general_booking',
    contentNodes: [],
    language: 'en',
  },
  {
    id: 'post-en-2',
    slug: 'kai-tak-checkerboard-approach',
    shortSlug: 'kai-tak',
    canonicalPath: '/post/en/kai-tak',
    title: 'Inside the Legendary Kai Tak Checkerboard Approach',
    excerpt: 'Flying the IGS Runway 13 visual turn with an active 737 captain.',
    coverImage: 'https://static.wixstatic.com/media/49097a_89df782bcec442a4921ae970d077c0f1~mv2.webp',
    datePublished: '2026-11-08',
    readingTimeMinutes: 5,
    category: 'aviation_knowledge',
    ctaTarget: 'general_booking',
    contentNodes: [],
    language: 'en',
  },
];

const FRENCH_POSTS: readonly BlogPost[] = [
  {
    ...ENGLISH_POSTS[0]!,
    id: 'post-fr-1',
    canonicalPath: '/post/fr/737-crosswind',
    title: 'Maîtriser les atterrissages par vent de travers en Boeing 737 MAX',
    excerpt: 'Comment les commandants gèrent la dérive sur piste mouillée.',
    language: 'fr',
  },
];

function resetHarness() {
  mockState.harness.active = false;
  mockState.harness.stateIndex = 0;
  mockState.harness.refIndex = 0;
  mockState.harness.states.clear();
  mockState.harness.refs.clear();
  mockState.harness.effects = [];
  mockState.harness.prevDeps = [];
}

function flushChangedEffects() {
  for (let i = 0; i < mockState.harness.effects.length; i += 1) {
    const effect = mockState.harness.effects[i]!;
    const prev = mockState.harness.prevDeps[i];
    const changed =
      !prev ||
      !effect.deps ||
      prev.length !== effect.deps.length ||
      effect.deps.some((dep, idx) => !Object.is(dep, prev[idx]));
    if (changed) {
      mockState.harness.prevDeps[i] = effect.deps ? [...effect.deps] : undefined;
      effect.cb();
    }
  }
}

describe('/<lang>/blog Server Component SSR and mount-fetch skip', () => {
  afterEach(() => {
    resetHarness();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    mockState.routedLocale = null;
    mockState.languageOverride = null;
    mockState.listWixBlogPosts.mockReset();
  });

  it('SSRs /en/blog with English posts and /post/en/ links and zero Hebrew flash', async () => {
    mockState.routedLocale = 'en';
    mockState.listWixBlogPosts.mockResolvedValueOnce(ENGLISH_POSTS);

    const pageElement = await BlogPage();
    expect(mockState.listWixBlogPosts).toHaveBeenCalledWith({ language: 'en' });

    const html = renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: 'en',
        routedLanguage: 'en',
        initialBundle: getServerLocaleBundle('en'),
        children: pageElement,
      })
    );

    expect(html).toContain('Mastering Crosswind Landings in the Boeing 737 MAX');
    expect(html).toContain('Inside the Legendary Kai Tak Checkerboard Approach');
    expect(html).toContain('href="/post/en/737-crosswind"');
    expect(html).toContain('href="/post/en/kai-tak"');
    expect(html).not.toMatch(HEBREW_RE);
  });

  it('skips the initial mount fetch when SSR already provided posts in initialLanguage, and fetches on language switch', () => {
    const fetchMock = vi.fn(async (_url: string) => ({
      ok: true,
      json: async () => ({ posts: FRENCH_POSTS }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    mockState.harness.active = true;

    const renderView = (lang: Language, initialPosts = ENGLISH_POSTS) => {
      mockState.harness.stateIndex = 0;
      mockState.harness.refIndex = 0;
      mockState.harness.effects = [];
      mockState.languageOverride = { language: lang, languageResolved: true };
      BlogIndexView({ initialPosts, initialLanguage: 'en' });
      flushChangedEffects();
    };

    // Initial mount on /en/blog with English SSR posts: skips redundant mount fetch.
    renderView('en');
    expect(fetchMock).not.toHaveBeenCalled();

    // Client-side language switch to French: fetches /api/blog?language=fr.
    renderView('fr');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/blog?language=fr');
  });

  it('still fetches /api/blog?language=en on mount if SSR had to fall back to Hebrew posts', () => {
    const fetchMock = vi.fn(async (_url: string) => ({
      ok: true,
      json: async () => ({ posts: ENGLISH_POSTS }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    mockState.harness.active = true;

    const degradedHebrewPosts: readonly BlogPost[] = ENGLISH_POSTS.map((p) => ({ ...p, language: 'he' }));
    mockState.languageOverride = { language: 'en', languageResolved: true };
    BlogIndexView({ initialPosts: degradedHebrewPosts, initialLanguage: 'en' });
    flushChangedEffects();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/blog?language=en');
  });

  it('strips full contentNodes bodies, siblingSlugs, and unused metadata from initialPosts on /en/blog SSR', async () => {
    const heavyBodyMarker = 'HEAVY_ARTICLE_BODY_SHOULD_NEVER_ENTER_INDEX_SSR_PAYLOAD';
    const heavyPosts: readonly BlogPost[] = Array.from({ length: 39 }, (_, index) => ({
      id: `708fda78-388e-42e5-8a17-${String(index).padStart(12, '0')}`,
      slug: `boeing-737-max-flight-deck-guide-article-${index + 1}`,
      shortSlug: `737-guide-${index + 1}`,
      canonicalPath: `/post/en/737-guide-${index + 1}`,
      title: `Boeing 737 MAX Cockpit Guide #${index + 1}: Mastering Precision Approaches`,
      excerpt:
        'Find out how active airline captains fly stabilized approaches, crosswind landings, and authentic Boeing 737 MAX procedures in Tel Aviv.',
      coverImage: 'https://static.wixstatic.com/media/49097a_62c4ed711b2e4a83b385661316d7942a~mv2.webp',
      datePublished: '2026-11-09',
      dateModified: '2026-12-01',
      readingTimeMinutes: 6,
      category: 'aviation_knowledge',
      ctaTarget: 'general_booking',
      contentNodes: [
        { type: 'heading', level: 2, text: `Section ${index + 1}` },
        { type: 'paragraph', text: `${heavyBodyMarker} `.repeat(40) },
      ],
      language: 'en',
      translationId: `a9bb1a95-fec0-46fd-9856-${String(index).padStart(12, '0')}`,
      siblingSlugs: {
        he: `סימולטור-בואינג-מדריך-מלא-מאמר-${index + 1}`,
        en: `boeing-737-max-flight-deck-guide-article-${index + 1}`,
        ru: `rukovodstvo-po-simulyatoru-boeing-737-statya-${index + 1}`,
        fr: `guide-simulateur-boeing-737-max-article-${index + 1}`,
        es: `guia-simulador-boeing-737-max-articulo-${index + 1}`,
        ar: `دليل-محاكي-بوينغ-737-ماكس-مقال-${index + 1}`,
        de: `boeing-737-max-simulator-leitfaden-artikel-${index + 1}`,
      },
      seoTitle: `SEO Title ${index + 1}`,
      seoDescription: `Long SEO description ${index + 1}`,
      seoKeywords: ['boeing 737', 'flight simulator', 'tel aviv'],
      hasTranslatedBody: true,
    }));

    mockState.routedLocale = 'en';
    mockState.listWixBlogPosts.mockResolvedValueOnce(heavyPosts);

    const pageElement = await BlogPage();
    const container = pageElement.props.children as React.ReactElement<{
      children: React.ReactElement<{ initialPosts: readonly BlogIndexPost[]; initialLanguage: Language }>;
    }>;
    const viewProps = container.props.children.props;
    const serializedProps = JSON.stringify(viewProps.initialPosts);

    expect(viewProps.initialPosts).toHaveLength(39);
    expect(serializedProps).not.toContain(heavyBodyMarker);
    expect(serializedProps).not.toContain('contentNodes');
    expect(serializedProps).not.toContain('siblingSlugs');
    expect(serializedProps).not.toContain('translationId');
    expect(serializedProps).not.toContain('ctaTarget');
    expect(serializedProps).not.toContain('seoDescription');
    expect(serializedProps).not.toContain('hasTranslatedBody');
    expect(Buffer.byteLength(serializedProps, 'utf8')).toBeLessThan(25_000);

    const first = viewProps.initialPosts[0]!;
    expect(first).toEqual({
      id: heavyPosts[0]!.id,
      title: heavyPosts[0]!.title,
      excerpt: heavyPosts[0]!.excerpt,
      coverImage: heavyPosts[0]!.coverImage,
      datePublished: heavyPosts[0]!.datePublished,
      readingTimeMinutes: heavyPosts[0]!.readingTimeMinutes,
      category: heavyPosts[0]!.category,
      canonicalPath: heavyPosts[0]!.canonicalPath,
      language: 'en',
    });

    const html = renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: 'en',
        routedLanguage: 'en',
        initialBundle: getServerLocaleBundle('en'),
        children: pageElement,
      })
    );

    expect(html).not.toContain(heavyBodyMarker);
    expect(html).not.toMatch(HEBREW_RE);
    // All 39 articles remain linked (1 featured + 38 grid), and the 39-card SSR markup stays lean.
    const uniquePostLinks = new Set(html.match(/href="\/post\/en\/737-guide-\d+"/g) ?? []);
    expect(uniquePostLinks.size).toBe(39);
    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(70_000);
  });

  it('toBlogIndexPost optionally preserves slug for /api/blog while stripping heavy fields', () => {
    const projected = toBlogIndexPost(
      {
        ...ENGLISH_POSTS[0]!,
        contentNodes: [{ type: 'paragraph', text: 'Full body that should be omitted' }],
        siblingSlugs: { he: 'he-slug', en: 'en-slug' },
        translationId: 'tid-1',
      },
      { includeSlug: true }
    );

    expect(projected.slug).toBe(ENGLISH_POSTS[0]!.slug);
    expect(projected.canonicalPath).toBe(ENGLISH_POSTS[0]!.canonicalPath);
    expect('contentNodes' in projected).toBe(false);
    expect('siblingSlugs' in projected).toBe(false);
    expect('translationId' in projected).toBe(false);
  });

  it('uses WCAG AA purple badge tokens for aviation_knowledge and Western Latin digits for Arabic BlogCard dates', () => {
    const aviationCat = BLOG_CATEGORIES.find((c) => c.id === 'aviation_knowledge');
    expect(aviationCat?.badgeColor).toBe('border-purple-500/30 bg-purple-500/10 text-purple-400');

    const arPost: BlogIndexPost = {
      ...ENGLISH_POSTS[0]!,
      id: 'post-ar-1',
      title: 'أسرار هبوط بوينغ 737 MAX',
      excerpt: 'شرح عملي من قباطنة SimDream.',
      canonicalPath: '/post/ar/737-crosswind',
      language: 'ar',
    };
    const html = renderToStaticMarkup(React.createElement(BlogCard, { post: arPost }));
    expect(html).toContain('text-purple-400');
    expect(html).not.toContain('indigo');
    expect(html).toContain('2026');
    expect(html).toContain('12');
    expect(html).not.toMatch(/[\u0660-\u0669]/);
  });

  it('treats whitespace-only search as empty in BlogIndexView so the featured article stays featured', () => {
    mockState.harness.active = true;
    mockState.languageOverride = { language: 'en', languageResolved: true };
    // Pre-populate searchQuery state (index 2: posts=0, selectedCategory=1, searchQuery=2) with spaces.
    mockState.harness.states.set(2, '   ');

    const tree = BlogIndexView({ initialPosts: ENGLISH_POSTS, initialLanguage: 'en' });
    const html = renderToStaticMarkup(tree);
    expect(html).toContain('Featured Cockpit Dispatch');
    expect(html.match(/href="\/post\/en\/737-crosswind"/g)?.length).toBeGreaterThanOrEqual(1);
    expect(html.match(/class="sd-bc-t"/g)).toHaveLength(1);
  });
});
