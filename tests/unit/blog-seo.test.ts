import { describe, expect, it, vi, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getAllBlogPosts } from '@/lib/data/blog-posts';
import { getShortSlugMatch } from '@/lib/data/blog-legacy-slugs';
import blogSlugMapData from '@/lib/data/blog-slug-map.json';
import { SHORT_SLUG_BY_TID } from '@/lib/data/blog-short-slugs';
import {
  BLOG_SEO_LANGS,
  getLocalizedBlogSeo,
  getLocalizedBlogSeoSync,
  resolveShortSlug,
} from '@/lib/data/blog-seo';
import { buildBlogPostMetadata } from '@/lib/seo/blog-post-metadata';
import { blogPostPath } from '@/lib/seo/site-routes';
import { resolveBlogPost } from '@/lib/wix/blog';
import * as wixConfig from '@/lib/wix/config';
import * as wixClient from '@/lib/wix/client';

const HEBREW_RE = /[\u0590-\u05FF]/;
const ARABIC_RE = /[\u0600-\u06FF]/;
const CYRILLIC_RE = /[\u0400-\u04FF]/;

describe('blog-seo.json registry & short canonical URLs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves checked-in SEO data when the invoking working directory has no public data', () => {
    const originalCwd = process.cwd();
    const emptyCwd = mkdtempSync(path.join(tmpdir(), 'simdream-blog-seo-'));

    try {
      process.chdir(emptyCwd);
      expect(getLocalizedBlogSeoSync('aircraft-systems-guide', 'en')?.shortSlug)
        .toBe('aircraft-systems-guide');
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
