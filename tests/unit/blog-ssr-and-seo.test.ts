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
import { BLOG_SEO_LANGS, getLocalizedBlogSeo, getLocalizedBlogSeoSync, resolveShortSlug } from '@/lib/data/blog-seo';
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
  const h = mockState.harness;
  const wrap = {
    ...actual,
    useState: (initial?: unknown) => {
      if (!h.active) return actual.useState(initial);
      const idx = h.stateIndex++;
      if (!h.states.has(idx)) h.states.set(idx, typeof initial === 'function' ? (initial as () => unknown)() : initial);
      return [
        h.states.get(idx),
        (next: unknown) => h.states.set(idx, typeof next === 'function' ? (next as (p: unknown) => unknown)(h.states.get(idx)) : next),
      ];
    },
    useRef: (initial?: unknown) => {
      if (!h.active) return actual.useRef(initial);
      const idx = h.refIndex++;
      if (!h.refs.has(idx)) h.refs.set(idx, { current: initial });
      return h.refs.get(idx)!;
    },
    useMemo: (factory: () => unknown, deps?: readonly unknown[]) =>
      h.active ? factory() : actual.useMemo(factory, deps as React.DependencyList),
    useEffect: (cb: () => void | (() => void), deps?: readonly unknown[]) =>
      h.active ? void h.effects.push({ cb, deps }) : actual.useEffect(cb, deps),
  };
  return { ...wrap, default: wrap };
});

vi.mock('next/headers', () => ({
  headers: async () => new Headers(mockState.routedLocale ? { 'x-simdream-locale': mockState.routedLocale } : {}),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/wix/blog', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/wix/blog')>()),
  listWixBlogPosts: (options?: { language?: string }) => mockState.listWixBlogPosts(options),
}));
vi.mock('@/lib/i18n/language-context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/language-context')>();
  return {
    ...actual,
    useLanguage: () => (mockState.languageOverride ? (mockState.languageOverride as ReturnType<typeof actual.useLanguage>) : actual.useLanguage()),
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
const COVER = 'https://static.wixstatic.com/media/49097a_89df782bcec442a4921ae970d077c0f1~mv2.webp';
const CF_SYMBOL = Symbol.for('__cloudflare-context__');

const makeBlogPost = (overrides: Partial<BlogPost> = {}): BlogPost => ({
  id: 'post-en-1',
  slug: 'boeing-737-max-crosswind-landing',
  shortSlug: '737-crosswind',
  canonicalPath: '/post/en/737-crosswind',
  title: 'Mastering Crosswind Landings in the Boeing 737 MAX',
  excerpt: 'How airline captains fly the crab-to-decrab transition on wet runways.',
  coverImage: COVER,
  datePublished: '2026-11-12',
  readingTimeMinutes: 6,
  category: 'aviation_knowledge',
  ctaTarget: 'general_booking',
  contentNodes: [],
  language: 'en',
  ...overrides,
});

const makeSeoPayload = (tid: string) => ({
  [tid]: { he: ['t', 'd'], en: ['t', 'd'], ru: ['t', 'd'], fr: ['t', 'd'], es: ['t', 'd'], ar: ['t', 'd'], de: ['t', 'd'] },
});

const renderWithLang = (children: React.ReactNode, language: Language = 'he', withBundle = false) =>
  renderToStaticMarkup(
    React.createElement(LanguageProvider, {
      initialLanguage: language,
      ...(withBundle ? { routedLanguage: language, initialBundle: getServerLocaleBundle(language) } : {}),
      children,
    })
  );

async function withDiskAbsent(run: (mods: { blogPosts: typeof import('@/lib/data/blog-posts'); blogSeo: typeof import('@/lib/data/blog-seo') }) => Promise<void>) {
  vi.resetModules();
  vi.doMock('node:fs/promises', () => ({
    readFile: vi.fn().mockRejectedValue(Object.assign(new Error('ENOENT'), { code: 'ENOENT' })),
  }));
  try {
    const blogPosts = await import('@/lib/data/blog-posts');
    const blogSeo = await import('@/lib/data/blog-seo');
    blogPosts.resetBlogPostsCacheForTests();
    blogSeo.resetBlogSeoCacheForTests();
    await run({ blogPosts, blogSeo });
  } finally {
    delete (globalThis as Record<symbol, unknown>)[CF_SYMBOL];
    vi.doUnmock('node:fs/promises');
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
}

describe('blog-seo.json registry & short canonical URLs', () => {
  afterEach(() => vi.restoreAllMocks());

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
    const entries = Object.entries(SHORT_SLUG_BY_TID);
    expect(entries).toHaveLength(getAllBlogPosts().length);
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
        for (const [excluded, re] of [['he', HEBREW_RE], ['ar', ARABIC_RE], ['ru', CYRILLIC_RE]] as const) {
          if (lang !== excluded) {
            expect(loc!.metaTitle).not.toMatch(re);
            expect(loc!.metaDescription).not.toMatch(re);
          }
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
      expect((await getLocalizedBlogSeo(post.slug, 'he'))?.shortSlug).toBe(match?.shortSlug);
    }

    const bySlug = (blogSlugMapData as { bySlug: Record<string, { translationId: string; language: string }> }).bySlug;
    for (const [legacySlug, info] of Object.entries(bySlug)) {
      const match = getShortSlugMatch(legacySlug);
      expect(match, legacySlug).toMatchObject({ translationId: info.translationId, isLegacy: true });
      expect((await getLocalizedBlogSeo(legacySlug, info.language))?.shortSlug).toBe(match?.shortSlug);
    }
  });

  it('builds localized metadata with hreflang alternates + x-default and guards language-mismatch fallbacks', async () => {
    const hePost = await resolveBlogPost('aircraft-systems-guide', 'he');
    expect(hePost?.hasTranslatedBody).toBe(true);
    const heMeta = await buildBlogPostMetadata(hePost);
    expect(heMeta.alternates?.canonical).toBe('https://www.simdream.co.il/post/aircraft-systems-guide');
    expect(heMeta.alternates?.languages?.['x-default']).toBe('https://www.simdream.co.il/post/aircraft-systems-guide');
    expect(heMeta.alternates?.languages?.en).toBe('https://www.simdream.co.il/post/en/aircraft-systems-guide');
    expect(heMeta.robots).toBeUndefined();

    const enFallback = await resolveBlogPost('aircraft-systems-guide', 'en');
    expect(enFallback?.hasTranslatedBody).toBe(false);
    const enMeta = await buildBlogPostMetadata(enFallback);
    expect(enMeta.robots).toEqual({ index: false, follow: true });
    expect(enMeta.alternates?.canonical).toBe('https://www.simdream.co.il/post/aircraft-systems-guide');
    expect(enMeta.title).toBe((await getLocalizedBlogSeo('aircraft-systems-guide', 'en'))?.metaTitle);
  });

  it('prefers Wix seoData.tags when live Wix Blog returns SEO tags', async () => {
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(true);
    vi.spyOn(wixClient, 'wixPost').mockResolvedValue({
      posts: [{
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
        richContent: { nodes: [{ type: 'PARAGRAPH', nodes: [{ textData: { text: 'Translated English body.' } }] }] },
      }],
    });

    const post = await resolveBlogPost('aircraft-systems-guide', 'en');
    expect(post).toMatchObject({
      hasTranslatedBody: true,
      seoTitle: 'Custom Wix SEO Title | SimDream',
      seoDescription: 'Custom Wix SEO description for 737 cockpit systems.',
    });
    const meta = await buildBlogPostMetadata(post);
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toBe('https://www.simdream.co.il/post/en/aircraft-systems-guide');
  });

  it('handles concurrent cold-start loads and serves warm value caches for loadBlogPosts and loadBlogSeoData', async () => {
    const { loadBlogPosts, resetBlogPostsCacheForTests } = await import('@/lib/data/blog-posts');
    const { loadBlogSeoData, resetBlogSeoCacheForTests } = await import('@/lib/data/blog-seo');
    resetBlogPostsCacheForTests();
    resetBlogSeoCacheForTests();

    const [p1, p2] = await Promise.all([loadBlogPosts(), loadBlogPosts()]);
    expect(p1.length).toBeGreaterThan(0);
    expect(p2.length).toBe(p1.length);
    expect(await loadBlogPosts()).toBe(await loadBlogPosts());

    const [s1, s2] = await Promise.all([loadBlogSeoData(), loadBlogSeoData()]);
    expect(s1).not.toBeNull();
    expect(s2).not.toBeNull();
    expect(await loadBlogSeoData()).toBe(await loadBlogSeoData());
  });

  it('fetches blog-posts.json and blog-seo.json from NEXT_PUBLIC_APP_URL when local public/ disk is absent', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://headless-staging.wix-site-host.com/');
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/data/blog-posts.json')) return Response.json([makeBlogPost({ id: 'p1', slug: 'test-post', title: 'Test', excerpt: 'Excerpt' })]);
      if (url.endsWith('/data/blog-seo.json')) return Response.json(makeSeoPayload('tid-1'));
      return new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await withDiskAbsent(async ({ blogPosts, blogSeo }) => {
      expect(await blogPosts.loadBlogPosts()).toHaveLength(1);
      expect(await blogSeo.loadBlogSeoData()).toHaveProperty('tid-1');
      expect(fetchMock).toHaveBeenCalledWith('https://headless-staging.wix-site-host.com/data/blog-posts.json', expect.any(Object));
      expect(fetchMock).toHaveBeenCalledWith('https://headless-staging.wix-site-host.com/data/blog-seo.json', expect.any(Object));
    });
  });

  it('prefers Cloudflare ASSETS binding over HTTP fallback and logs warnings on fallback errors', async () => {
    const assetsFetch = vi.fn(async (url: string) => {
      if (url === 'https://assets.local/data/blog-posts.json') return Response.json([makeBlogPost({ id: 'cf-1', slug: 'cf-post', title: 'CF Post', excerpt: 'CF Excerpt' })]);
      if (url === 'https://assets.local/data/blog-seo.json') return Response.json(makeSeoPayload('cf-tid'));
      return new Response('not found', { status: 404 });
    });
    (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = { env: { ASSETS: { fetch: assetsFetch } } };
    const httpFetch = vi.fn();
    vi.stubGlobal('fetch', httpFetch);

    await withDiskAbsent(async ({ blogPosts, blogSeo }) => {
      const posts = await blogPosts.loadBlogPosts();
      expect(posts).toHaveLength(1);
      expect(posts[0]?.id).toBe('cf-1');
      expect(await blogSeo.loadBlogSeoData()).toHaveProperty('cf-tid');
      expect(assetsFetch).toHaveBeenCalledWith('https://assets.local/data/blog-posts.json');
      expect(assetsFetch).toHaveBeenCalledWith('https://assets.local/data/blog-seo.json');
      expect(httpFetch).not.toHaveBeenCalled();

      blogPosts.resetBlogPostsCacheForTests();
      blogSeo.resetBlogSeoCacheForTests();
      delete (globalThis as Record<symbol, unknown>)[CF_SYMBOL];
      httpFetch.mockRejectedValue(new Error('network down'));
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(await blogPosts.loadBlogPosts()).toEqual([]);
      expect(await blogSeo.loadBlogSeoData()).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[blog-posts]'), 'network down');
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[blog-seo]'), 'network down');
    });
  });
});

const allPosts = getAllBlogPosts();
const samplePost = allPosts[0]!;

describe('blog structured data, authors & JSON-LD escaping', () => {
  it('registers official-only E-E-A-T author profiles for every post', () => {
    const author = getBlogAuthor();
    expect(author).toMatchObject({ id: DEFAULT_BLOG_AUTHOR_ID, url: `${FACILITY_INFO.primaryDomain}/about` });
    expect(author.nameHe).toMatch(HEBREW_RE);
    expect(author.roleHe).toMatch(HEBREW_RE);

    const official = new Set<string>([...Object.values(FACILITY_INFO.social), FACILITY_INFO.googleMapsUrl]);
    for (const candidate of Object.values(BLOG_AUTHORS)) {
      expect(candidate.sameAs.length).toBeGreaterThan(0);
      for (const url of candidate.sameAs) expect(official.has(url), url).toBe(true);
    }
    for (const post of allPosts) expect(BLOG_AUTHORS[getBlogAuthor(post.authorId).id]).toBeDefined();
  });

  it('builds BlogPosting JSON-LD with registry Person author, publisher, core fields, and dateModified policy', () => {
    const jsonLd = buildBlogPostingJsonLd(samplePost);
    const author = getBlogAuthor(samplePost.authorId);
    expect(jsonLd).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: samplePost.title,
      description: samplePost.excerpt,
      image: [samplePost.coverImage],
      datePublished: samplePost.datePublished,
      inLanguage: 'he-IL',
      mainEntityOfPage: { '@type': 'WebPage', '@id': blogPostCanonicalUrl(samplePost) },
      author: {
        '@type': 'Person',
        name: author.nameHe,
        alternateName: author.nameEn,
        jobTitle: author.roleEn,
        url: author.url,
        sameAs: [...author.sameAs],
        worksFor: { '@type': 'Organization', url: FACILITY_INFO.primaryDomain },
      },
      publisher: {
        '@type': 'Organization',
        name: 'Sim Dream LTD',
        logo: { '@type': 'ImageObject', url: `${FACILITY_INFO.primaryDomain}/brand/simdream-logo.png` },
      },
    });
    expect(blogPostCanonicalUrl(samplePost)).toBe(`${FACILITY_INFO.primaryDomain}${blogPostPath(samplePost.slug, 'he')}`);

    for (const post of allPosts) {
      const ld = buildBlogPostingJsonLd(post);
      if (post.dateModified) {
        expect(ld.dateModified).toBe(post.dateModified);
        expect(post.dateModified >= post.datePublished).toBe(true);
      } else {
        expect(ld).not.toHaveProperty('dateModified');
      }
    }
    expect(buildBlogPostingJsonLd({ ...samplePost, dateModified: '2026-11-01' }).dateModified).toBe('2026-11-01');
  });

  it('builds localized BreadcrumbList JSON-LD for Hebrew and English posts', () => {
    const heLd = buildBlogBreadcrumbJsonLd(samplePost);
    expect(heLd).toMatchObject({
      '@type': 'BreadcrumbList',
      inLanguage: 'he-IL',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: BLOG_BREADCRUMB_LABELS.he.home, item: FACILITY_INFO.primaryDomain },
        { '@type': 'ListItem', position: 2, name: BLOG_BREADCRUMB_LABELS.he.blog, item: `${FACILITY_INFO.primaryDomain}/blog` },
        { '@type': 'ListItem', position: 3, name: samplePost.title, item: blogPostCanonicalUrl(samplePost) },
      ],
    });
    for (const label of Object.values(BLOG_BREADCRUMB_LABELS.he)) expect(label).toMatch(/^[\u0590-\u05FF\s]+$/);

    const enPost: BlogPost = { ...samplePost, language: 'en', title: 'Does Autopilot Land by Itself?' };
    expect(buildBlogPostingJsonLd(enPost)).toMatchObject({
      inLanguage: 'en-US',
      mainEntityOfPage: { '@id': `${FACILITY_INFO.primaryDomain}${blogPostPath(samplePost.slug, 'en')}` },
    });
    const enBread = buildBlogBreadcrumbJsonLd(enPost);
    expect(enBread.inLanguage).toBe('en-US');
    expect(enBread.itemListElement.slice(0, 2).map((i) => i.name)).toEqual([
      BLOG_BREADCRUMB_LABELS.en.home,
      BLOG_BREADCRUMB_LABELS.en.blog,
    ]);
  });

  it('escapes hostile script-closing payloads via serializeJsonLd on BlogPostPageView', () => {
    const BREAKOUT = '</script><script>alert(1)</script>';
    const hostile: BlogPost = { ...samplePost, title: `Title ${BREAKOUT}`, seoDescription: `Description ${BREAKOUT}` };
    const markup = renderWithLang(React.createElement(BlogPostPageView, { post: hostile }), 'he');
    const payloads = [...markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]!);

    expect(markup.match(/<script/g)).toHaveLength(2);
    expect(markup.match(/<\/script>/g)).toHaveLength(2);
    expect(payloads).toHaveLength(2);
    for (const payload of payloads) expect(payload).not.toMatch(/<\/script/i);

    const [posting, breadcrumb] = payloads.map((p) => JSON.parse(p) as Record<string, unknown>);
    expect(posting!.headline).toBe(hostile.title);
    expect(posting!.description).toBe(hostile.seoDescription);
    expect((breadcrumb!.itemListElement as Array<{ name: string }>).at(-1)!.name).toBe(hostile.title);

    const source = readFileSync(path.join(REPO_ROOT, 'components/blog/BlogPostPageView.tsx'), 'utf8');
    expect(source).toContain('serializeJsonLd(blogPostingJsonLd)');
    expect(source).toContain('serializeJsonLd(breadcrumbJsonLd)');
    expect(source).not.toContain('JSON.stringify');
  });
});

const ENGLISH_POSTS: readonly BlogPost[] = [
  makeBlogPost(),
  makeBlogPost({
    id: 'post-en-2',
    slug: 'kai-tak-checkerboard-approach',
    shortSlug: 'kai-tak',
    canonicalPath: '/post/en/kai-tak',
    title: 'Inside the Legendary Kai Tak Checkerboard Approach',
    excerpt: 'Flying the IGS Runway 13 visual turn with an active 737 captain.',
    datePublished: '2026-11-08',
    readingTimeMinutes: 5,
  }),
];

const FRENCH_POSTS: readonly BlogPost[] = [
  makeBlogPost({
    id: 'post-fr-1',
    canonicalPath: '/post/fr/737-crosswind',
    title: 'Maîtriser les atterrissages par vent de travers en Boeing 737 MAX',
    excerpt: 'Comment les commandants gèrent la dérive sur piste mouillée.',
    language: 'fr',
  }),
];

function flushChangedEffects() {
  const h = mockState.harness;
  for (let i = 0; i < h.effects.length; i += 1) {
    const effect = h.effects[i]!;
    const prev = h.prevDeps[i];
    const changed = !prev || !effect.deps || prev.length !== effect.deps.length || effect.deps.some((d, idx) => !Object.is(d, prev[idx]));
    if (changed) {
      h.prevDeps[i] = effect.deps ? [...effect.deps] : undefined;
      effect.cb();
    }
  }
}

describe('/<lang>/blog Server Component SSR and mount-fetch skip', () => {
  afterEach(() => {
    Object.assign(mockState.harness, { active: false, stateIndex: 0, refIndex: 0, effects: [], prevDeps: [] });
    mockState.harness.states.clear();
    mockState.harness.refs.clear();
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

    const html = renderWithLang(pageElement, 'en', true);
    expect(html).toContain('Mastering Crosswind Landings in the Boeing 737 MAX');
    expect(html).toContain('Inside the Legendary Kai Tak Checkerboard Approach');
    expect(html).toContain('href="/post/en/737-crosswind"');
    expect(html).toContain('href="/post/en/kai-tak"');
    expect(html).not.toMatch(HEBREW_RE);
  });

  it('skips mount fetch when SSR matched initialLanguage, fetches on language switch or degraded Hebrew fallback', () => {
    const fetchMock = vi.fn(async (_url: string) => ({ ok: true, json: async () => ({ posts: FRENCH_POSTS }) }));
    vi.stubGlobal('fetch', fetchMock);
    mockState.harness.active = true;

    const renderView = (lang: Language, initialPosts: readonly BlogPost[] = ENGLISH_POSTS) => {
      mockState.harness.stateIndex = 0;
      mockState.harness.refIndex = 0;
      mockState.harness.effects = [];
      mockState.languageOverride = { language: lang, languageResolved: true };
      BlogIndexView({ initialPosts, initialLanguage: 'en' });
      flushChangedEffects();
    };

    renderView('en');
    expect(fetchMock).not.toHaveBeenCalled();

    renderView('fr');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/blog?language=fr');

    // Reset harness and verify degraded Hebrew fallback triggers mount fetch for 'en'
    mockState.harness.states.clear();
    mockState.harness.refs.clear();
    mockState.harness.prevDeps = [];
    fetchMock.mockClear();
    renderView('en', ENGLISH_POSTS.map((p) => ({ ...p, language: 'he' })));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/blog?language=en');
  });

  it('strips full contentNodes, siblingSlugs, and unused metadata from initialPosts on /en/blog SSR', async () => {
    const heavyBodyMarker = 'HEAVY_ARTICLE_BODY_SHOULD_NEVER_ENTER_INDEX_SSR_PAYLOAD';
    const heavyPosts: readonly BlogPost[] = Array.from({ length: 39 }, (_, i) =>
      makeBlogPost({
        id: `708fda78-388e-42e5-8a17-${String(i).padStart(12, '0')}`,
        slug: `boeing-737-max-flight-deck-guide-article-${i + 1}`,
        shortSlug: `737-guide-${i + 1}`,
        canonicalPath: `/post/en/737-guide-${i + 1}`,
        title: `Boeing 737 MAX Cockpit Guide #${i + 1}: Mastering Precision Approaches`,
        excerpt: 'Find out how active airline captains fly stabilized approaches, crosswind landings, and authentic Boeing 737 MAX procedures in Tel Aviv.',
        datePublished: '2026-11-09',
        dateModified: '2026-12-01',
        contentNodes: [
          { type: 'heading', level: 2, text: `Section ${i + 1}` },
          { type: 'paragraph', text: `${heavyBodyMarker} `.repeat(40) },
        ],
        translationId: `a9bb1a95-fec0-46fd-9856-${String(i).padStart(12, '0')}`,
        siblingSlugs: { he: `he-${i}`, en: `en-${i}`, ru: `ru-${i}`, fr: `fr-${i}`, es: `es-${i}`, ar: `ar-${i}`, de: `de-${i}` },
        seoTitle: `SEO Title ${i + 1}`,
        seoDescription: `Long SEO description ${i + 1}`,
        seoKeywords: ['boeing 737', 'flight simulator', 'tel aviv'],
        hasTranslatedBody: true,
      })
    );

    mockState.routedLocale = 'en';
    mockState.listWixBlogPosts.mockResolvedValueOnce(heavyPosts);
    const pageElement = await BlogPage();
    const viewProps = (
      pageElement.props.children as React.ReactElement<{
        children: React.ReactElement<{ initialPosts: readonly BlogIndexPost[]; initialLanguage: Language }>;
      }>
    ).props.children.props;
    const serialized = JSON.stringify(viewProps.initialPosts);

    expect(viewProps.initialPosts).toHaveLength(39);
    for (const forbidden of [heavyBodyMarker, 'contentNodes', 'siblingSlugs', 'translationId', 'ctaTarget', 'seoDescription', 'hasTranslatedBody']) {
      expect(serialized).not.toContain(forbidden);
    }
    expect(Buffer.byteLength(serialized, 'utf8')).toBeLessThan(25_000);
    expect(viewProps.initialPosts[0]).toEqual({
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

    const html = renderWithLang(pageElement, 'en', true);
    expect(html).not.toContain(heavyBodyMarker);
    expect(html).not.toMatch(HEBREW_RE);
    expect(new Set(html.match(/href="\/post\/en\/737-guide-\d+"/g) ?? []).size).toBe(39);
    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(70_000);
  });

  it('toBlogIndexPost optionally preserves slug, BlogCard renders AA purple badge & Western Arabic digits, and whitespace search stays featured', () => {
    const projected = toBlogIndexPost(
      makeBlogPost({ contentNodes: [{ type: 'paragraph', text: 'Full body' }], siblingSlugs: { he: 'he', en: 'en' }, translationId: 'tid-1' }),
      { includeSlug: true }
    );
    expect(projected).toMatchObject({ slug: ENGLISH_POSTS[0]!.slug, canonicalPath: ENGLISH_POSTS[0]!.canonicalPath });
    expect('contentNodes' in projected || 'siblingSlugs' in projected || 'translationId' in projected).toBe(false);

    expect(BLOG_CATEGORIES.find((c) => c.id === 'aviation_knowledge')?.badgeColor).toBe(
      'border-purple-500/30 bg-purple-500/10 text-purple-400'
    );
    const arHtml = renderToStaticMarkup(
      React.createElement(BlogCard, {
        post: makeBlogPost({ id: 'post-ar-1', title: 'أسرار هبوط بوينغ 737 MAX', excerpt: 'شرح عملي من قباطنة SimDream.', canonicalPath: '/post/ar/737-crosswind', language: 'ar' }),
      })
    );
    expect(arHtml).toContain('text-purple-400');
    expect(arHtml).not.toContain('indigo');
    expect(arHtml).toContain('2026');
    expect(arHtml).toContain('12');
    expect(arHtml).not.toMatch(/[\u0660-\u0669]/);

    mockState.harness.active = true;
    mockState.languageOverride = { language: 'en', languageResolved: true };
    mockState.harness.states.set(2, '   ');
    const viewHtml = renderToStaticMarkup(BlogIndexView({ initialPosts: ENGLISH_POSTS, initialLanguage: 'en' }));
    expect(viewHtml).toContain('Featured Cockpit Dispatch');
    expect(viewHtml.match(/href="\/post\/en\/737-crosswind"/g)?.length).toBeGreaterThanOrEqual(1);
    expect(viewHtml.match(/class="sd-bc-t"/g)).toHaveLength(1);
  });
});
