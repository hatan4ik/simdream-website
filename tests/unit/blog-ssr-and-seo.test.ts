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
  buildBlogFaqJsonLd,
  buildBlogPostingJsonLd,
} from '@/lib/seo/blog-structured-data';
import { GET as getRssFeed } from '@/app/rss.xml/route';
import { blogPostPath } from '@/lib/seo/site-routes';
import * as wixClient from '@/lib/wix/client';
import * as wixConfig from '@/lib/wix/config';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';
import { ARABIC_RE, EASTERN_ARABIC_DIGITS_RE, HEBREW_RE, renderInLanguage } from './_support/i18n-helpers';
import { getReactHookHarness } from './_support/react-hook-harness';
import { CF_CONTEXT_SYMBOL as CF_SYMBOL, REPO_ROOT, withDiskAbsent as runDiskAbsent } from './_support/source';

const mockState = vi.hoisted(() => ({
  routedLocale: null as string | null,
  languageOverride: null as { language: Language; languageResolved: boolean } | null,
  listWixBlogPosts: vi.fn<(options?: { language?: string }) => Promise<readonly BlogPost[]>>(),
}));

vi.mock('react', async (importOriginal) => {
  const { wrapReactWithHookHarness } = await import('./_support/react-hook-harness');
  return wrapReactWithHookHarness(await importOriginal<typeof import('react')>());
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
vi.mock('@/lib/i18n/use-namespace-copy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n/use-namespace-copy')>();
  return {
    ...actual,
    useNamespaceCopyForLanguage: ((namespace: string, language: Language, initialLanguage?: Language, initialCopy?: unknown) => {
      if (getReactHookHarness().active) {
        if (initialCopy !== undefined && initialLanguage === language) return initialCopy;
        return JSON.parse(readFileSync(path.join(REPO_ROOT, 'public', 'data', 'i18n', 'ns', namespace, `${language}.json`), 'utf8'));
      }
      return actual.useNamespaceCopyForLanguage(namespace as never, language, initialLanguage, initialCopy as never);
    }) as typeof actual.useNamespaceCopyForLanguage,
  };
});

import BlogPage from '@/app/(public)/blog/page';
import { BlogCard } from '@/components/blog/BlogCard';
import { BlogIndexView } from '@/components/blog/BlogIndexView';
import { BlogPostPageView } from '@/components/blog/BlogPostPageView';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { getServerLocaleBundle } from '@/lib/i18n/server-locale';
import { getServerNamespaceCopy } from '@/lib/i18n/server-namespace';
import { setNamespaceFallbackForTests } from '@/lib/i18n/use-namespace-copy';
import * as blogPostsModule from '@/lib/data/blog-posts';
import { getRelatedGuidesForPage } from '@/lib/seo/related-guides';
import { resolveBlogPost } from '@/lib/wix/blog';

const CYRILLIC_RE = /[\u0400-\u04FF]/;
const COVER = 'https://static.wixstatic.com/media/49097a_89df782bcec442a4921ae970d077c0f1~mv2.webp';

const makeBlogPost = (overrides: Partial<BlogPost> = {}): BlogPost => ({
  id: 'post-en-1', slug: 'boeing-737-max-crosswind-landing', shortSlug: '737-crosswind', canonicalPath: '/post/en/737-crosswind',
  title: 'Mastering Crosswind Landings in the Boeing 737 MAX', excerpt: 'How airline captains fly the crab-to-decrab transition on wet runways.',
  coverImage: COVER, datePublished: '2026-11-12', readingTimeMinutes: 6, category: 'aviation_knowledge', ctaTarget: 'general_booking',
  contentNodes: [], language: 'en', ...overrides,
});
const makeSeoPayload = (tid: string) => ({
  [tid]: { he: ['t', 'd'], en: ['t', 'd'], ru: ['t', 'd'], fr: ['t', 'd'], es: ['t', 'd'], ar: ['t', 'd'], de: ['t', 'd'] },
});
const renderWithLang = async (children: React.ReactElement, language: Language = 'he', withBundle = false) =>
  withBundle
    ? renderToStaticMarkup(React.createElement(LanguageProvider, { initialLanguage: language, routedLanguage: language, initialBundle: await getServerLocaleBundle(language), children }))
    : renderInLanguage(language, children);

const withDiskAbsent = (
  run: (mods: {
    blogPosts: typeof import('@/lib/data/blog-posts');
    blogSeo: typeof import('@/lib/data/blog-seo');
    blogLegacySlugs: typeof import('@/lib/data/blog-legacy-slugs');
  }) => Promise<void>
) =>
  runDiskAbsent(async () => {
    const [blogPosts, blogSeo, blogLegacySlugs] = await Promise.all([
      import('@/lib/data/blog-posts'),
      import('@/lib/data/blog-seo'),
      import('@/lib/data/blog-legacy-slugs'),
    ]);
    blogPosts.resetBlogPostsCacheForTests();
    blogSeo.resetBlogSeoCacheForTests();
    blogLegacySlugs.resetBlogSlugMapCacheForTests();
    await run({ blogPosts, blogSeo, blogLegacySlugs });
  });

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

  it('covers all 41 posts across all 7 languages with unique ASCII shortSlugs', async () => {
    const entries = Object.entries(SHORT_SLUG_BY_TID);
    expect(entries).toHaveLength(getAllBlogPosts().length);
    expect(entries).toHaveLength(41);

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
      const match = await getShortSlugMatch(post.slug);
      expect(match, post.slug).toBeDefined();
      expect(match?.isLegacy).toBe(true);
      expect(resolveShortSlug(post.slug)).toBe(match?.shortSlug);
      expect(blogPostPath(post.slug, 'he')).toBe(`/post/${match?.shortSlug}`);
      expect((await getLocalizedBlogSeo(post.slug, 'he'))?.shortSlug).toBe(match?.shortSlug);
    }

    const bySlug = (blogSlugMapData as { bySlug: Record<string, { translationId: string; language: string }> }).bySlug;
    for (const [legacySlug, info] of Object.entries(bySlug)) {
      const match = await getShortSlugMatch(legacySlug);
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
    expect(heMeta.robots).toMatchObject({
      index: true,
      follow: true,
      googleBot: expect.objectContaining({ 'max-image-preview': 'large' }),
    });

    const enFallback = await resolveBlogPost('aircraft-systems-guide', 'en');
    expect(enFallback?.hasTranslatedBody).toBe(false);
    const enMeta = await buildBlogPostMetadata(enFallback);
    expect(enMeta.robots).toEqual({ index: false, follow: true });
    expect(enMeta.alternates?.canonical).toBe('https://www.simdream.co.il/post/aircraft-systems-guide');
    expect(enMeta.title).toBe((await getLocalizedBlogSeo('aircraft-systems-guide', 'en'))?.metaTitle);

    // Arabic blog post metadata uses Latin/English author name (zero Hebrew script leakage) (#5)
    const arPost = makeBlogPost({
      id: 'post-ar-meta',
      slug: 'aircraft-systems-guide',
      shortSlug: 'aircraft-systems-guide',
      canonicalPath: '/post/ar/aircraft-systems-guide',
      language: 'ar',
      hasTranslatedBody: true,
      title: 'دليل أنظمة الطائرة بوينغ 737 MAX',
      excerpt: 'شرح عملي لقمرة القيادة من طياري SimDream.',
    });
    const arMeta = await buildBlogPostMetadata(arPost);
    const arAuthors = Array.isArray(arMeta.authors) ? arMeta.authors : arMeta.authors ? [arMeta.authors] : [];
    expect(arAuthors).toHaveLength(1);
    expect(arAuthors[0]?.name).toBe(getBlogAuthor(arPost.authorId).nameEn);
    expect(String(arAuthors[0]?.name)).not.toMatch(HEBREW_RE);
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
    expect(meta.robots).toMatchObject({
      index: true,
      follow: true,
      googleBot: expect.objectContaining({ 'max-image-preview': 'large' }),
    });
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

  const makeBlogStaticFetch = (prefix: string, id: string, legacySlug: string, lang: string, tid: string) =>
    vi.fn(async (url: string) => {
      if (url === `${prefix}/data/blog-posts.json`) return Response.json([makeBlogPost({ id, slug: `${id}-slug`, title: 'Static Post', excerpt: 'Excerpt' })]);
      if (url === `${prefix}/data/blog-seo.json`) return Response.json(makeSeoPayload(tid));
      if (url === `${prefix}/data/blog-slug-map.json`) {
        return Response.json({ bySlug: { [legacySlug]: { translationId: '67660d2d-af7a-402d-b9db-408e73d5c114', language: lang } }, byTranslationId: {} });
      }
      return new Response('not found', { status: 404 });
    });

  it('fetches blog static JSON via HTTP or Cloudflare ASSETS when disk is absent, and logs warnings on failover errors', async () => {
    const appOrigin = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
    const files = ['blog-posts.json', 'blog-seo.json', 'blog-slug-map.json'] as const;
    vi.stubEnv('NEXT_PUBLIC_APP_URL', `${appOrigin}/`);
    const baseHttpFetch = makeBlogStaticFetch(appOrigin, 'p1', 'legacy-test-slug', 'en', 'tid-1');
    const httpFetch = stubFetchRoutes([], (url) => baseHttpFetch(url)).spy;

    await withDiskAbsent(async ({ blogPosts, blogSeo, blogLegacySlugs }) => {
      expect(await blogPosts.loadBlogPosts()).toHaveLength(1);
      expect(await blogSeo.loadBlogSeoData()).toHaveProperty('tid-1');
      expect(await blogLegacySlugs.getShortSlugMatch('legacy-test-slug')).toMatchObject({ shortSlug: 'aircraft-systems-guide', language: 'en', isLegacy: true });
      for (const file of files) expect(httpFetch).toHaveBeenCalledWith(`${appOrigin}/data/${file}`, expect.objectContaining({ redirect: 'error' }));
    });

    const assetsFetch = makeBlogStaticFetch('https://assets.local', 'cf-1', 'cf-legacy-slug', 'fr', 'cf-tid');
    (globalThis as Record<symbol, unknown>)[CF_SYMBOL] = { env: { ASSETS: { fetch: assetsFetch } } };
    const fallbackHttp = stubFetchRoutes([]).spy;

    await withDiskAbsent(async ({ blogPosts, blogSeo, blogLegacySlugs }) => {
      expect((await blogPosts.loadBlogPosts())[0]?.id).toBe('cf-1');
      expect(await blogSeo.loadBlogSeoData()).toHaveProperty('cf-tid');
      expect(await blogLegacySlugs.getShortSlugMatch('cf-legacy-slug')).toMatchObject({ shortSlug: 'aircraft-systems-guide', language: 'fr', isLegacy: true });
      for (const file of files) expect(assetsFetch).toHaveBeenCalledWith(`https://assets.local/data/${file}`);
      expect(fallbackHttp).not.toHaveBeenCalled();

      blogPosts.resetBlogPostsCacheForTests();
      blogSeo.resetBlogSeoCacheForTests();
      blogLegacySlugs.resetBlogSlugMapCacheForTests();
      delete (globalThis as Record<symbol, unknown>)[CF_SYMBOL];
      stubFetchSequence([new Error('network down')]);
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(await blogPosts.loadBlogPosts()).toEqual([]);
      expect(await blogSeo.loadBlogSeoData()).toBeNull();
      expect(await blogLegacySlugs.loadBlogSlugMap()).toBeNull();
      for (const tag of ['[blog-posts]', '[blog-seo]', '[blog-slug-map]']) expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining(tag), 'network down');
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

  it('builds BlogPosting and BreadcrumbList JSON-LD with Organization/Person author, speakable selectors, publisher, dateModified policy, and locales', () => {
    const author = getBlogAuthor(samplePost.authorId);
    const expectedSampleSpeakable = [
      'h1',
      ...(samplePost.quickAnswer?.trim() ? ['[data-aeo-summary]'] : []),
      ...(samplePost.faq?.some((item) => item.question.trim() && item.answer.trim()) ? ['[data-faq-section]'] : []),
    ];
    const sampleLd = buildBlogPostingJsonLd(samplePost);
    expect(sampleLd).toMatchObject({
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: samplePost.title, description: samplePost.excerpt,
      image: [samplePost.coverImage], datePublished: samplePost.datePublished, inLanguage: 'he-IL',
      mainEntityOfPage: { '@type': 'WebPage', '@id': blogPostCanonicalUrl(samplePost) },
      author: { '@type': 'Organization', name: author.nameHe, alternateName: author.nameEn, description: author.roleHe, url: author.url, sameAs: [...author.sameAs], parentOrganization: { '@type': 'Organization', url: FACILITY_INFO.primaryDomain } },
      publisher: { '@type': 'Organization', name: 'Sim Dream LTD', logo: { '@type': 'ImageObject', url: `${FACILITY_INFO.primaryDomain}/brand/simdream-logo.png` } },
      speakable: { '@type': 'SpeakableSpecification', cssSelector: expectedSampleSpeakable },
    });
    expect(buildBlogPostingJsonLd({ ...samplePost, quickAnswer: undefined, faq: undefined }).speakable).toEqual({
      '@type': 'SpeakableSpecification',
      cssSelector: ['h1'],
    });
    expect(sampleLd.author).not.toHaveProperty('jobTitle');
    expect(sampleLd.author).not.toHaveProperty('worksFor');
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

    expect(buildBlogBreadcrumbJsonLd(samplePost)).toMatchObject({
      '@type': 'BreadcrumbList', inLanguage: 'he-IL',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: BLOG_BREADCRUMB_LABELS.he.home, item: FACILITY_INFO.primaryDomain },
        { '@type': 'ListItem', position: 2, name: BLOG_BREADCRUMB_LABELS.he.blog, item: `${FACILITY_INFO.primaryDomain}/blog` },
        { '@type': 'ListItem', position: 3, name: samplePost.title, item: blogPostCanonicalUrl(samplePost) },
      ],
    });
    for (const label of Object.values(BLOG_BREADCRUMB_LABELS.he)) expect(label).toMatch(/^[\u0590-\u05FF\s]+$/);

    const enPost: BlogPost = { ...samplePost, language: 'en', title: 'Does Autopilot Land by Itself?', authorId: 'edan-eisenberg', quickAnswer: undefined, faq: undefined };
    const edan = getBlogAuthor('edan-eisenberg');
    expect(buildBlogPostingJsonLd(enPost)).toMatchObject({
      inLanguage: 'en-US',
      mainEntityOfPage: { '@id': `${FACILITY_INFO.primaryDomain}${blogPostPath(samplePost.slug, 'en')}` },
      author: { '@type': 'Person', name: edan.nameEn, alternateName: edan.nameHe, jobTitle: edan.roleEn, description: edan.roleEn, worksFor: { '@type': 'Organization', url: FACILITY_INFO.primaryDomain } },
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1'] },
    });
    expect(
      buildBlogPostingJsonLd({ ...enPost, quickAnswer: 'Summary answer.' }).speakable
    ).toEqual({ '@type': 'SpeakableSpecification', cssSelector: ['h1', '[data-aeo-summary]'] });
    expect(
      buildBlogPostingJsonLd({ ...enPost, faq: [{ question: 'Q?', answer: 'A.' }] }).speakable
    ).toEqual({ '@type': 'SpeakableSpecification', cssSelector: ['h1', '[data-faq-section]'] });
    expect(
      buildBlogPostingJsonLd({ ...enPost, quickAnswer: 'Summary answer.', faq: [{ question: 'Q?', answer: 'A.' }] }).speakable
    ).toEqual({ '@type': 'SpeakableSpecification', cssSelector: ['h1', '[data-aeo-summary]', '[data-faq-section]'] });
    const enBread = buildBlogBreadcrumbJsonLd(enPost);
    expect(enBread.inLanguage).toBe('en-US');
    expect(enBread.itemListElement.slice(0, 2).map((i) => i.name)).toEqual([BLOG_BREADCRUMB_LABELS.en.home, BLOG_BREADCRUMB_LABELS.en.blog]);
    expect(buildBlogFaqJsonLd({ ...samplePost, faq: undefined })).toBeNull();
    expect(buildBlogFaqJsonLd(samplePost)).toMatchObject({ '@type': 'FAQPage', inLanguage: 'he-IL' });
    const faqLd = buildBlogFaqJsonLd({
      language: 'en',
      faq: [{ question: 'How long is PPL Ground School?', answer: '8 weeks and 60 classroom hours.' }],
    });
    expect(faqLd).toMatchObject({
      '@type': 'FAQPage',
      inLanguage: 'en-US',
      mainEntity: [{ '@type': 'Question', name: 'How long is PPL Ground School?' }],
    });
  });

  it('renders article lang, TOC anchors, quick answer, visible FAQ + FAQPage JSON-LD, service hub links, and ground_school/workshops CTAs', async () => {
    const richPost = makeBlogPost({
      language: 'en',
      category: 'airline_prep',
      ctaTarget: 'ground_school',
      authorId: 'edan-eisenberg',
      quickAnswer: 'FAA Private Pilot Ground School takes 8 weeks and 60 classroom hours.',
      contentNodes: [
        { type: 'heading', level: 2, text: 'Course Timeline' },
        { type: 'paragraph', text: '16 structured lessons.' },
        { type: 'heading', level: 2, text: 'Syllabus Breakdown' },
        { type: 'paragraph', text: 'Airspace, weather, navigation.' },
        { type: 'heading', level: 2, text: 'Tuition and Endorsement' },
        { type: 'paragraph', text: 'Includes knowledge test endorsement.' },
      ],
      faq: [
        { question: 'Is online attendance available?', answer: 'Yes, Tel Aviv, live online, or hybrid.' },
      ],
    });
    const html = await renderWithLang(React.createElement(BlogPostPageView, { post: richPost }), 'en');
    expect(html).toContain('<article dir="ltr" lang="en"');
    expect(html).toContain('href="#section-1"');
    expect(html).toContain('id="section-1"');
    expect(html).toContain('id="section-3"');
    expect(html).toContain('FAA Private Pilot Ground School takes 8 weeks and 60 classroom hours.');
    expect(html).toContain('data-aeo-summary=');
    expect(html).toContain('data-faq-section=');
    expect(html).toContain('Is online attendance available?');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('"cssSelector":["h1","[data-aeo-summary]","[data-faq-section]"]');
    expect(html).toContain('href="/en/ground-school"');
    expect(html).toContain('href="/en/pro"');
    expect(html).toContain('Idan Eisenberg');

    const workshopHtml = await renderWithLang(
      React.createElement(BlogPostPageView, { post: makeBlogPost({ language: 'en', ctaTarget: 'workshops' }) }),
      'en'
    );
    expect(workshopHtml).toContain('href="/en/workshops"');
    expect(workshopHtml).not.toContain('data-aeo-summary');
    expect(workshopHtml).not.toContain('data-faq-section');
    expect(workshopHtml).toContain('"cssSelector":["h1"]');
  });

  it('serves a valid RSS 2.0 feed at /rss.xml with canonical article links and cache headers', async () => {
    const res = await getRssFeed();
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/rss+xml; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=3600');
    const xml = await res.text();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">');
    expect(xml).toContain(`href="${FACILITY_INFO.primaryDomain}/rss.xml"`);
    expect(xml.match(/<item>/g)?.length).toBe(allPosts.length);
  });

  it('escapes hostile script-closing payloads via serializeJsonLd on BlogPostPageView', async () => {
    const BREAKOUT = '</script><script>alert(1)</script>';
    const hostile: BlogPost = { ...samplePost, faq: undefined, title: `Title ${BREAKOUT}`, seoDescription: `Description ${BREAKOUT}` };
    const markup = await renderWithLang(React.createElement(BlogPostPageView, { post: hostile }), 'he');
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
    id: 'post-en-2', slug: 'kai-tak-checkerboard-approach', shortSlug: 'kai-tak', canonicalPath: '/post/en/kai-tak',
    title: 'Inside the Legendary Kai Tak Checkerboard Approach', excerpt: 'Flying the IGS Runway 13 visual turn with an active 737 captain.',
    datePublished: '2026-11-08', readingTimeMinutes: 5,
  }),
];
const FRENCH_POSTS: readonly BlogPost[] = [
  makeBlogPost({ id: 'post-fr-1', canonicalPath: '/post/fr/737-crosswind', title: 'Maîtriser les atterrissages par vent de travers en Boeing 737 MAX', excerpt: 'Comment les commandants gèrent la dérive sur piste mouillée.', language: 'fr' }),
];

const hookHarness = getReactHookHarness();

describe('/<lang>/blog Server Component SSR and mount-fetch skip', () => {
  afterEach(() => {
    hookHarness.reset();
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

    const html = await renderWithLang(pageElement, 'en', true);
    expect(html).toContain('Mastering Crosswind Landings in the Boeing 737 MAX');
    expect(html).toContain('Inside the Legendary Kai Tak Checkerboard Approach');
    expect(html).toContain('href="/post/en/737-crosswind"');
    expect(html).toContain('href="/post/en/kai-tak"');
    expect(html).not.toMatch(HEBREW_RE);
  });

  it('skips mount fetch when SSR matched initialLanguage, fetches on language switch or degraded Hebrew fallback', () => {
    const fetchMock = stubFetchRoutes([
      ['/api/blog', () => Response.json({ posts: FRENCH_POSTS })],
    ]).spy;
    hookHarness.active = true;

    const renderView = (lang: Language, initialPosts: readonly BlogPost[] = ENGLISH_POSTS) => {
      hookHarness.beginRender();
      mockState.languageOverride = { language: lang, languageResolved: true };
      BlogIndexView({ initialPosts, initialLanguage: 'en' });
      hookHarness.flushChangedEffects();
    };

    renderView('en');
    expect(fetchMock).not.toHaveBeenCalled();

    renderView('fr');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/blog?language=fr');

    // Reset harness and verify degraded Hebrew fallback triggers mount fetch for 'en'
    hookHarness.reset();
    hookHarness.active = true;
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

    const html = await renderWithLang(pageElement, 'en', true);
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
    expect(arHtml).not.toMatch(EASTERN_ARABIC_DIGITS_RE);
    // Safari WebKit IntlText span wrapper inside <time> on regular and featured BlogCard (#6)
    expect(arHtml).toMatch(/<time dateTime="2026-11-12"><span>[^<]+<\/span><\/time>/);
    const featuredCardHtml = renderToStaticMarkup(
      React.createElement(BlogCard, {
        featured: true,
        post: makeBlogPost({ id: 'post-en-feat', datePublished: '2026-11-12', language: 'en' }),
      })
    );
    expect(featuredCardHtml).toMatch(/<time dateTime="2026-11-12"><span>[^<]+<\/span><\/time>/);

    // Arabic BlogPostPageView formats visible <time> with Western Latin digits inside IntlText (#5)
    const arArticleHtml = renderInLanguage(
      'ar',
      React.createElement(BlogPostPageView, {
        post: makeBlogPost({
          id: 'post-ar-view',
          title: 'أسرار هبوط بوينغ 737 MAX',
          excerpt: 'شرح عملي من طياري SimDream.',
          canonicalPath: '/post/ar/737-crosswind',
          datePublished: '2026-11-12',
          language: 'ar',
        }),
        corpus: [],
      })
    );
    expect(arArticleHtml).toMatch(/<time dateTime="2026-11-12"><span>[^<]*2026[^<]*<\/span><\/time>/);
    expect(arArticleHtml).not.toMatch(EASTERN_ARABIC_DIGITS_RE);

    hookHarness.active = true;
    mockState.languageOverride = { language: 'en', languageResolved: true };
    hookHarness.states.set(2, '   ');
    const viewHtml = renderToStaticMarkup(BlogIndexView({ initialPosts: ENGLISH_POSTS, initialLanguage: 'en' }));
    expect(viewHtml).toContain('Featured Cockpit Dispatch');
    expect(viewHtml.match(/href="\/post\/en\/737-crosswind"/g)?.length).toBeGreaterThanOrEqual(1);
    expect(viewHtml.match(/class="sd-bc-t"/g)).toHaveLength(1);
  });

  it('SSRs English BlogPostPageView with initialCtaCopy containing zero Hebrew and resolves related guides without loading blog-posts.json', async () => {
    const enCtaCopy = await getServerNamespaceCopy('blog-cta', 'en');
    setNamespaceFallbackForTests(null);
    try {
      const postHtml = await renderWithLang(
        React.createElement(BlogPostPageView, {
          post: ENGLISH_POSTS[0]!,
          corpus: ENGLISH_POSTS,
          initialCtaCopy: enCtaCopy,
        }),
        'en',
        true
      );
      const articleHtml = /<article[\s\S]*<\/article>/.exec(postHtml)?.[0] ?? '';
      expect(articleHtml).toBeTruthy();
      expect(articleHtml).toContain(enCtaCopy.targets[ENGLISH_POSTS[0]!.ctaTarget].buttonLabel);
      expect(articleHtml).toContain(enCtaCopy.whatsappLabel);
      expect(articleHtml).not.toMatch(HEBREW_RE);
    } finally {
      setNamespaceFallbackForTests((namespace, language) =>
        JSON.parse(
          readFileSync(path.join(REPO_ROOT, 'public', 'data', 'i18n', 'ns', namespace, `${language}.json`), 'utf8')
        ) as never
      );
    }

    const loadPostsSpy = vi.spyOn(blogPostsModule, 'loadBlogPosts');
    for (const lang of BLOG_SEO_LANGS) {
      const guides = await getRelatedGuidesForPage('experiences', lang);
      expect(guides).toHaveLength(3);
      for (const guide of guides) {
        expect(guide.href).toBe(blogPostPath(guide.slug, lang));
        expect(guide.title.length).toBeGreaterThan(5);
        expect(guide.description.length).toBeGreaterThan(10);
      }
    }
    expect(loadPostsSpy).not.toHaveBeenCalled();
  });
});
