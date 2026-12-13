import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BlogPost } from '@/lib/data/blog-categories';
import type { Language } from '@/lib/i18n/languages';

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

vi.mock('@/lib/wix/blog', () => ({
  listWixBlogPosts: (options?: { language?: string }) => mockState.listWixBlogPosts(options),
}));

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
import { BLOG_CATEGORIES, toBlogIndexPost, type BlogIndexPost } from '@/lib/data/blog-categories';
import { LanguageProvider } from '@/lib/i18n/language-context';
import { getServerLocaleBundle } from '@/lib/i18n/server-locale';

const HEBREW = /[\u0590-\u05FF]/;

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
    expect(html).not.toMatch(HEBREW);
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
    expect(html).not.toMatch(HEBREW);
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
