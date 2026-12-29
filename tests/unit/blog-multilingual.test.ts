import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BlogIndexView } from '@/components/blog/BlogIndexView';
import { BlogPostPageView } from '@/components/blog/BlogPostPageView';
import {
  initialBlogLanguageSyncState,
  nextBlogLanguageStep,
  type BlogLanguageSyncState,
} from '@/lib/blog/language-sync';
import { getAllBlogPosts, type BlogPost } from '@/lib/data/blog-posts';
import { BLOG_SEO_LANGS } from '@/lib/data/blog-short-slugs';
import { LanguageProvider, type Language } from '@/lib/i18n/language-context';
import { extractPathLocale } from '@/lib/i18n/language-preference';
import { resolveNamespaceCopy } from '@/lib/i18n/namespace-registry';
import { buildBlogPostMetadata } from '@/lib/seo/blog-post-metadata';
import { BLOG_BREADCRUMB_LABELS } from '@/lib/seo/blog-structured-data';
import {
  buildBatchQueryBody,
  buildExactQueryBody,
  buildLanguageChecks,
  evaluateBlogLanguageContract,
  planQueries,
  summarizeContract,
  type BlogLanguageGroups,
  type BlogQueryOutcome,
} from '@/lib/wix/blog-language-contract';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
}));

// ---------------------------------------------------------------------------
// Blog language routing & index hero localization
// ---------------------------------------------------------------------------

function renderBlogIndex(language: Language): string {
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, {
      initialLanguage: language,
      children: React.createElement(BlogIndexView, { initialPosts: getAllBlogPosts().slice(0, 2) }),
    })
  );
}

describe('extractPathLocale & BlogIndexView hero localization', () => {
  it.each<[string | null | undefined, Language | null]>([
    ['/en/blog', 'en'], ['/ru/blog', 'ru'], ['/he', 'he'], ['/fr/', 'fr'],
    ['/ar/pro', 'ar'], ['/es/experiences', 'es'], ['/de/blog', 'de'],
    ['/blog', null], ['/post/en/slug', 'en'], ['/post/ar/slug', 'ar'], ['/post/hebrew-slug', null], ['/english/blog', null],
    ['/pt/blog', null], ['', null], [null, null], [undefined, null],
  ])('extractPathLocale(%j) -> %j', (input, expected) => {
    expect(extractPathLocale(input)).toBe(expected);
  });

  it.each<[Language, 'rtl' | 'ltr', string[], boolean]>([
    ['he', 'rtl', ['יומן הטיסה של סימדרים · FLIGHT DECK JOURNAL', 'מאמרים, מדריכים ותובנות מתא הטייס', 'ידע תעופתי אמיתי'], false],
    ['en', 'ltr', ['SimDream FLIGHT DECK JOURNAL', 'Articles, Guides &amp; Cockpit Insights'], true],
    ['ru', 'ltr', ['БОРТЖУРНАЛ SimDream', 'Статьи, разборы и заметки из кабины'], true],
    ['ar', 'rtl', ['مقالات وأدلة ورؤى من قمرة القيادة'], true],
  ])('renders %s blog index hero (%s)', (lang, dir, expected, forbidHeTitle) => {
    const html = renderBlogIndex(lang);
    expect(html).toContain(`dir="${dir}"`);
    for (const s of expected) expect(html).toContain(s);
    if (forbidHeTitle) expect(html).not.toContain('מאמרים, מדריכים ותובנות מתא הטייס');
  });
});

// ---------------------------------------------------------------------------
// Blog article language sync state machine
// ---------------------------------------------------------------------------

const SYNC_SIBLINGS: Record<string, string> = { he: '/post/slug', en: '/post/en/slug', ru: '/post/ru/slug' };
const syncSupported = (language: string) => language in SYNC_SIBLINGS;

function simulateArticleVisit(options: { saved: string; article: string; toggles?: string[] }) {
  let article = options.article;
  let language = options.saved;
  let state: BlogLanguageSyncState = initialBlogLanguageSyncState();
  const navigations: string[] = [];
  const toggles = [...(options.toggles ?? [])];

  for (let render = 0; render < 40; render += 1) {
    const step = nextBlogLanguageStep({ articleLanguage: article, language, supported: syncSupported }, state);
    state = step.state;
    if (step.action === 'set-language') { language = step.language; continue; }
    if (step.action === 'navigate') {
      navigations.push(step.language);
      article = step.language;
      state = initialBlogLanguageSyncState();
      continue;
    }
    const toggle = toggles.shift();
    if (toggle === undefined) break;
    language = toggle;
  }
  return { navigations, language, article };
}

describe('blog article language sync', () => {
  it.each([
    [{ saved: 'he', article: 'he' }, { navigations: [], language: 'he', article: 'he' }],
    [{ saved: 'en', article: 'en' }, { navigations: [], language: 'en', article: 'en' }],
    [{ saved: 'en', article: 'he' }, { navigations: [], language: 'he', article: 'he' }],
    [{ saved: 'he', article: 'en' }, { navigations: [], language: 'en', article: 'en' }],
    [{ saved: 'ru', article: 'he' }, { navigations: [], language: 'he', article: 'he' }],
    [{ saved: 'en', article: 'he', toggles: ['en'] }, { navigations: ['en'], language: 'en', article: 'en' }],
    [{ saved: 'he', article: 'he', toggles: ['ru'] }, { navigations: ['ru'], language: 'ru', article: 'ru' }],
    [{ saved: 'he', article: 'he', toggles: ['en', 'ru'] }, { navigations: ['en', 'ru'], language: 'ru', article: 'ru' }],
    [{ saved: 'he', article: 'he', toggles: ['he'] }, { navigations: [], language: 'he', article: 'he' }],
  ])('simulateArticleVisit(%j) -> %j', (opts, expected) => {
    expect(simulateArticleVisit(opts)).toEqual(expected);
  });

  it('ignores stale renders, leaves unsupported languages alone, and never loops on any starting pair', () => {
    const first = nextBlogLanguageStep({ articleLanguage: 'he', language: 'en', supported: syncSupported }, initialBlogLanguageSyncState());
    expect(first).toMatchObject({ action: 'set-language', language: 'he' });
    const stale = nextBlogLanguageStep({ articleLanguage: 'he', language: 'en', supported: syncSupported }, first.state);
    expect(stale.action).toBe('none');
    expect(nextBlogLanguageStep({ articleLanguage: 'he', language: 'he', supported: syncSupported }, stale.state).action).toBe('none');
    expect(nextBlogLanguageStep({ articleLanguage: 'xx', language: 'en', supported: syncSupported }, initialBlogLanguageSyncState())).toMatchObject({ action: 'none' });

    for (const saved of Object.keys(SYNC_SIBLINGS)) {
      for (const article of Object.keys(SYNC_SIBLINGS)) {
        expect(simulateArticleVisit({ saved, article }).navigations, `${saved} on ${article}`).toEqual([]);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Translated article rendering & metadata
// ---------------------------------------------------------------------------

const HEBREW_RE = /[\u0590-\u05FF]/;
const SHORT_SLUG = 'aircraft-systems-guide';
const TRANSLATION_ID = '67660d2d-af7a-402d-b9db-408e73d5c114';
const BLOG_ORIGIN = 'https://www.simdream.co.il';
const EN_TITLE = 'Aircraft Systems Guide: Mastering the Cockpit Without Getting Lost';
const EN_BODY = 'Every system on the Boeing 737 flight deck has one job.';

function englishPost(overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    ...getAllBlogPosts()[0]!,
    id: 'live-en-1',
    slug: 'aircraft-systems-guide-mastering-the-cockpit-without-getting-lost',
    shortSlug: SHORT_SLUG,
    canonicalPath: `/post/en/${SHORT_SLUG}`,
    title: EN_TITLE,
    excerpt: 'A pilot-written map of the 737 cockpit systems.',
    contentNodes: [
      { type: 'heading', level: 2, text: 'Start with the overhead panel' },
      { type: 'paragraph', text: EN_BODY },
    ],
    language: 'en',
    translationId: TRANSLATION_ID,
    siblingSlugs: { he: 'a-he', en: 'a-en' },
    hasTranslatedBody: true,
    ...overrides,
  };
}

describe('translated article rendering & metadata', () => {
  const markup = renderToStaticMarkup(
    React.createElement(LanguageProvider, {
      initialLanguage: 'en',
      children: React.createElement(BlogPostPageView, {
        post: englishPost(),
        initialCtaCopy: resolveNamespaceCopy('blog-cta', 'en'),
      }),
    })
  );
  const articleStart = markup.indexOf('<article');
  const withoutRelated = markup.slice(articleStart).split('<aside')[0]!;

  it('renders English copy LTR with zero Hebrew in article and localized JSON-LD graphs', () => {
    expect(articleStart).toBeGreaterThan(-1);
    expect(markup).toMatch(/<h1[^>]*>Aircraft Systems Guide: Mastering the Cockpit Without Getting Lost<\/h1>/);
    expect(markup).toContain('A pilot-written map of the 737 cockpit systems.');
    expect(markup).toContain(EN_BODY);
    expect(markup).toContain('Start with the overhead panel');
    expect(markup).toContain('<article dir="ltr"');

    expect(withoutRelated).toContain(BLOG_BREADCRUMB_LABELS.en.home);
    expect(withoutRelated).toContain(BLOG_BREADCRUMB_LABELS.en.blog);
    expect(withoutRelated).toContain('min read');
    expect(withoutRelated).not.toMatch(HEBREW_RE);

    const [posting, breadcrumb] = [...markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (m) => JSON.parse(m[1]!) as Record<string, unknown>
    ) as [
      { headline: string; inLanguage: string; mainEntityOfPage: { '@id': string } },
      { inLanguage: string; itemListElement: Array<{ name: string; item: string }> },
    ];
    expect(posting).toMatchObject({ headline: EN_TITLE, inLanguage: 'en-US', mainEntityOfPage: { '@id': `${BLOG_ORIGIN}/post/en/${SHORT_SLUG}` } });
    expect(breadcrumb.inLanguage).toBe('en-US');
    expect(breadcrumb.itemListElement.map((c) => c.name)).toEqual([BLOG_BREADCRUMB_LABELS.en.home, BLOG_BREADCRUMB_LABELS.en.blog, EN_TITLE]);
    expect(breadcrumb.itemListElement[2]!.item).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);
  });

  it('builds indexable metadata for translated/Hebrew posts and noindex + Hebrew canonical for untranslated fallback (#183)', async () => {
    const meta = await buildBlogPostMetadata(englishPost({ seoTitle: 'Aircraft Systems Guide | SimDream' }));
    expect(meta.title).toBe('Aircraft Systems Guide | SimDream');
    expect(meta.robots).toMatchObject({
      index: true,
      follow: true,
      googleBot: expect.objectContaining({ 'max-image-preview': 'large' }),
    });
    expect(meta.alternates?.canonical).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);
    expect(meta.openGraph?.url).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);
    const languages = meta.alternates?.languages as Record<string, string>;
    expect(Object.keys(languages).sort()).toEqual([...BLOG_SEO_LANGS, 'x-default'].sort());
    expect(languages.he).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    expect(languages['x-default']).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    for (const lang of BLOG_SEO_LANGS.filter((l) => l !== 'he')) expect(languages[lang]).toBe(`${BLOG_ORIGIN}/post/${lang}/${SHORT_SLUG}`);

    const fallbackTitle = await buildBlogPostMetadata(englishPost());
    expect(String(fallbackTitle.title)).toContain(EN_TITLE.slice(0, 20));
    expect(String(fallbackTitle.title)).not.toMatch(HEBREW_RE);

    const untranslated = await buildBlogPostMetadata(englishPost({ hasTranslatedBody: false, title: getAllBlogPosts()[0]!.title, seoTitle: undefined }));
    expect(untranslated.robots).toEqual({ index: false, follow: true });
    expect(untranslated.alternates?.canonical).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    expect(untranslated.openGraph?.url).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    expect((untranslated.alternates?.languages as Record<string, string>).en).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);

    const heMaster = await buildBlogPostMetadata(englishPost({ language: 'he', hasTranslatedBody: false }));
    expect(heMaster.robots).toMatchObject({
      index: true,
      follow: true,
      googleBot: expect.objectContaining({ 'max-image-preview': 'large' }),
    });
    expect(heMaster.alternates?.canonical).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
  });
});

// ---------------------------------------------------------------------------
// Wix Blog language contract
// ---------------------------------------------------------------------------

const CONTRACT_LANGS = ['he', 'en', 'ru'] as const;
const CONTRACT_GROUPS: BlogLanguageGroups = {
  'tid-a': { he: 'a-he', en: 'a-en', ru: 'a-ru' },
  'tid-b': { he: 'b-he', en: 'b-en', ru: 'b-ru' },
};
const healthyOutcome = (lang: string, slugs: readonly string[]): BlogQueryOutcome => ({
  language: lang, slugs, status: 200, posts: slugs.map((slug) => ({ slug, language: lang })),
});
const healthyBatches = (): BlogQueryOutcome[] => planQueries(CONTRACT_GROUPS, CONTRACT_LANGS).map((q) => healthyOutcome(q.language, q.slugs));

describe('Wix blog language contract', () => {
  it('builds exact/batch query bodies ($in, never $hasSome), plans queries, and passes healthy batches', () => {
    expect(buildExactQueryBody('a-en', 'en')).toEqual({ query: { filter: { slug: { $eq: 'a-en' }, language: { $eq: 'en' } } }, fieldsets: ['URL'] });
    const batch = buildBatchQueryBody(['a-en', 'b-en'], 'en');
    expect(batch.query.filter).toEqual({ slug: { $in: ['a-en', 'b-en'] }, language: { $eq: 'en' } });
    expect(JSON.stringify(batch)).not.toContain('$hasSome');
    expect(batch.fieldsets).toEqual(['URL']);

    const plan = planQueries(CONTRACT_GROUPS, CONTRACT_LANGS);
    expect(plan.map((q) => q.language)).toEqual([...CONTRACT_LANGS]);
    expect(plan[1].slugs).toEqual(['a-en', 'b-en']);
    expect(buildLanguageChecks(CONTRACT_GROUPS, CONTRACT_LANGS)).toHaveLength(6);

    const healthy = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, healthyBatches());
    expect(healthy.ok).toBe(true);
    expect(healthy.issues).toEqual([]);
    expect(summarizeContract(healthy)).toMatchObject({ groups: 2, languages: 3, checks: 6, groupsComplete: 2 });

    const probeOk: BlogQueryOutcome = { ...healthyOutcome('en', ['a-en']), probe: true };
    expect(evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, [...healthyBatches(), probeOk]).ok).toBe(true);
  });

  it.each<{
    label: string;
    groups?: BlogLanguageGroups;
    outcomes: () => BlogQueryOutcome[];
    expectedIssues: Array<Record<string, unknown>>;
    summary?: Record<string, unknown>;
    detailContains?: string;
  }>([
    {
      label: 'missing single language',
      outcomes: () => healthyBatches().map((o) => (o.language === 'ru' ? { ...o, posts: o.posts.filter((p) => p.slug !== 'b-ru') } : o)),
      expectedIssues: [{ kind: 'missing', translationId: 'tid-b', language: 'ru', slug: 'b-ru' }],
      summary: { groupsComplete: 1, missingGroups: [] },
    },
    {
      label: 'entire missing group',
      outcomes: () => healthyBatches().map((o) => ({ ...o, posts: o.posts.filter((p) => !p.slug?.startsWith('b-')) })),
      expectedIssues: [{ kind: 'missing' }, { kind: 'missing' }, { kind: 'missing' }],
      summary: { missingGroups: ['tid-b'] },
    },
    {
      label: 'wrong language returned',
      outcomes: () => healthyBatches().map((o) => (o.language === 'en' ? { ...o, posts: o.posts.map((p) => (p.slug === 'a-en' ? { ...p, language: 'he' } : p)) } : o)),
      expectedIssues: [{ kind: 'wrong-language', translationId: 'tid-a', language: 'en', slug: 'a-en' }],
      detailContains: 'he',
    },
    {
      label: 'duplicate slug+language',
      outcomes: () => healthyBatches().map((o) => (o.language === 'he' ? { ...o, posts: [...o.posts, { slug: 'a-he', language: 'he' }] } : o)),
      expectedIssues: [{ kind: 'duplicate', translationId: 'tid-a', language: 'he', slug: 'a-he' }],
    },
    {
      label: 'HTTP 400 once per request',
      outcomes: () => healthyBatches().map((o) => (o.language === 'en' ? { ...o, status: 400, posts: [], errorBody: "non allowed operator '$hasSome'" } : o)),
      expectedIssues: [{ kind: 'http-error', language: 'en', status: 400 }],
      detailContains: '$hasSome',
    },
    {
      label: 'network failure status 0',
      outcomes: () => healthyBatches().map((o) => (o.language === 'ru' ? { ...o, status: 0, posts: [], errorBody: 'fetch failed' } : o)),
      expectedIssues: [{ kind: 'http-error', language: 'ru', status: 0 }],
    },
    {
      label: 'unmade request (not-checked)',
      outcomes: () => healthyBatches().filter((o) => o.language !== 'ru'),
      expectedIssues: [{ kind: 'not-checked' }, { kind: 'not-checked' }],
    },
    {
      label: 'missing slug in slug map (no-slug)',
      groups: { ...CONTRACT_GROUPS, 'tid-c': { he: 'c-he', en: 'c-en' } },
      outcomes: () => planQueries({ ...CONTRACT_GROUPS, 'tid-c': { he: 'c-he', en: 'c-en' } }, CONTRACT_LANGS).map((q) => healthyOutcome(q.language, q.slugs)),
      expectedIssues: [{ kind: 'no-slug', translationId: 'tid-c', language: 'ru' }],
    },
    {
      label: 'failing exact-body probe',
      outcomes: () => [...healthyBatches(), { language: 'en', slugs: ['a-en'], status: 400, posts: [], errorBody: 'bad', probe: true }],
      expectedIssues: [{ kind: 'http-error', language: 'en', status: 400 }],
    },
    {
      label: 'truncated page',
      outcomes: () => healthyBatches().map((o) => (o.language === 'en' ? { ...o, posts: [], truncated: true } : o)),
      expectedIssues: [{ kind: 'truncated', language: 'en' }],
    },
  ])('reports $label', ({ groups, outcomes, expectedIssues, summary, detailContains }) => {
    const report = evaluateBlogLanguageContract(groups ?? CONTRACT_GROUPS, CONTRACT_LANGS, outcomes());
    expect(report.ok).toBe(false);
    expect(report.issues).toHaveLength(expectedIssues.length);
    expectedIssues.forEach((matcher, i) => expect(report.issues[i]).toMatchObject(matcher));
    if (summary) expect(summarizeContract(report)).toMatchObject(summary);
    if (detailContains) expect(report.issues[0]!.detail).toContain(detailContains);
  });
});
