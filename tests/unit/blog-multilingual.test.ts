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

// The article view mounts BlogPostLanguageSync, which needs an App Router.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
}));

// ---------------------------------------------------------------------------
// Blog language routing & index hero localization
// ---------------------------------------------------------------------------

function renderBlogIndex(language: Language): string {
  const posts = getAllBlogPosts().slice(0, 2);
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, {
      initialLanguage: language,
      children: React.createElement(BlogIndexView, { initialPosts: posts }),
    })
  );
}

describe('extractPathLocale', () => {
  it('extracts supported locale prefixes from Wix Multilingual paths', () => {
    expect(extractPathLocale('/en/blog')).toBe('en');
    expect(extractPathLocale('/ru/blog')).toBe('ru');
    expect(extractPathLocale('/he')).toBe('he');
    expect(extractPathLocale('/fr/')).toBe('fr');
    expect(extractPathLocale('/ar/pro')).toBe('ar');
    expect(extractPathLocale('/es/experiences')).toBe('es');
    expect(extractPathLocale('/de/blog')).toBe('de');
  });

  it('returns null for unprefixed, unsupported, or nested locale segments', () => {
    expect(extractPathLocale('/blog')).toBeNull();
    expect(extractPathLocale('/post/en/slug')).toBeNull();
    expect(extractPathLocale('/english/blog')).toBeNull();
    expect(extractPathLocale('/pt/blog')).toBeNull();
    expect(extractPathLocale('')).toBeNull();
    expect(extractPathLocale(null)).toBeNull();
    expect(extractPathLocale(undefined)).toBeNull();
  });
});

describe('BlogIndexView hero localization', () => {
  it('renders the original Hebrew hero copy by default', () => {
    const html = renderBlogIndex('he');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('יומן הטיסה של סים דרים · FLIGHT DECK JOURNAL');
    expect(html).toContain('מאמרים, מדריכים ותובנות מתא הטייס');
    expect(html).toContain('ידע תעופתי אמיתי');
  });

  it('localizes the hero header and direction for English and Russian', () => {
    const enHtml = renderBlogIndex('en');
    expect(enHtml).toContain('dir="ltr"');
    expect(enHtml).toContain('SIM DREAM FLIGHT DECK JOURNAL');
    expect(enHtml).toContain('Articles, Guides &amp; Cockpit Insights');
    expect(enHtml).not.toContain('מאמרים, מדריכים ותובנות מתא הטייס');

    const ruHtml = renderBlogIndex('ru');
    expect(ruHtml).toContain('dir="ltr"');
    expect(ruHtml).toContain('БОРТОВОЙ ЖУРНАЛ SIM DREAM');
    expect(ruHtml).toContain('Статьи, руководства и заметки из кабины');
    expect(ruHtml).not.toContain('מאמרים, מדריכים ותובנות מתא הטייס');
  });

  it('keeps Arabic hero copy RTL and free of Hebrew characters', () => {
    const arHtml = renderBlogIndex('ar');
    expect(arHtml).toContain('dir="rtl"');
    expect(arHtml).toContain('مقالات وأدلة ورؤى من قمرة القيادة');
    expect(arHtml).not.toContain('מאמרים, מדריכים ותובנות מתא הטייס');
  });
});

// ---------------------------------------------------------------------------
// Blog article language sync state machine
// ---------------------------------------------------------------------------

// Regression for the 2026-11-24 finding: a visitor whose saved site language differs from the language of the
// article they open (a direct link, a search result) was bounced between the article and its translation
// forever (35 navigations in 3 s, history.length 13 to 50 in 4 s). The page's effect 2 saw the stale saved
// language in the same commit in which effect 1 corrected it, took that for a language-menu toggle and pushed
// the sibling path; the sibling page did the same in reverse.

const SYNC_SIBLINGS: Record<string, string> = { he: '/post/slug', en: '/post/en/slug', ru: '/post/ru/slug' };
const syncSupported = (language: string) => language in SYNC_SIBLINGS;

/**
 * Plays a visit the way React does: one effect run per render, a `setLanguage` request lands in the next render,
 * a navigation mounts the sibling page (fresh state, the site language carries over).
 */
function simulateArticleVisit(options: { saved: string; article: string; toggles?: string[] }) {
  let article = options.article;
  let language = options.saved;
  let state: BlogLanguageSyncState = initialBlogLanguageSyncState();
  const navigations: string[] = [];
  const toggles = [...(options.toggles ?? [])];

  for (let render = 0; render < 40; render += 1) {
    const step = nextBlogLanguageStep({ articleLanguage: article, language, supported: syncSupported }, state);
    state = step.state;
    if (step.action === 'set-language') {
      language = step.language;
      continue;
    }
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
  it('never navigates when the saved language already matches the article', () => {
    expect(simulateArticleVisit({ saved: 'he', article: 'he' })).toEqual({ navigations: [], language: 'he', article: 'he' });
    expect(simulateArticleVisit({ saved: 'en', article: 'en' })).toEqual({ navigations: [], language: 'en', article: 'en' });
  });

  it('lets the article win over a different saved language, without navigating', () => {
    // The loop: saved English, Hebrew article.
    expect(simulateArticleVisit({ saved: 'en', article: 'he' })).toEqual({ navigations: [], language: 'he', article: 'he' });
    expect(simulateArticleVisit({ saved: 'he', article: 'en' })).toEqual({ navigations: [], language: 'en', article: 'en' });
    expect(simulateArticleVisit({ saved: 'ru', article: 'he' })).toEqual({ navigations: [], language: 'he', article: 'he' });
  });

  it('navigates once to the translation when the visitor picks another language afterwards', () => {
    expect(simulateArticleVisit({ saved: 'en', article: 'he', toggles: ['en'] })).toEqual({
      navigations: ['en'],
      language: 'en',
      article: 'en',
    });
    expect(simulateArticleVisit({ saved: 'he', article: 'he', toggles: ['ru'] })).toEqual({
      navigations: ['ru'],
      language: 'ru',
      article: 'ru',
    });
  });

  it('follows two deliberate switches in a row, one navigation each', () => {
    expect(simulateArticleVisit({ saved: 'he', article: 'he', toggles: ['en', 'ru'] }).navigations).toEqual(['en', 'ru']);
  });

  it('does nothing when the visitor switches back to the language the article is in', () => {
    expect(simulateArticleVisit({ saved: 'he', article: 'he', toggles: ['he'] }).navigations).toEqual([]);
  });

  it('waits while a requested language change has not landed yet (the stale render)', () => {
    const first = nextBlogLanguageStep({ articleLanguage: 'he', language: 'en', supported: syncSupported }, initialBlogLanguageSyncState());
    expect(first).toMatchObject({ action: 'set-language', language: 'he' });
    // Same commit, the language state is still the stale 'en': this must not look like a toggle.
    const stale = nextBlogLanguageStep({ articleLanguage: 'he', language: 'en', supported: syncSupported }, first.state);
    expect(stale.action).toBe('none');
    const landed = nextBlogLanguageStep({ articleLanguage: 'he', language: 'he', supported: syncSupported }, stale.state);
    expect(landed.action).toBe('none');
  });

  it('leaves an article in an unsupported language alone', () => {
    expect(
      nextBlogLanguageStep({ articleLanguage: 'xx', language: 'en', supported: syncSupported }, initialBlogLanguageSyncState())
    ).toMatchObject({ action: 'none' });
  });

  it('is bounded: no starting point produces more than one navigation without a toggle', () => {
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

/** What `resolveBlogPost` returns for a translated article: English content and `hasTranslatedBody`. */
function englishPost(overrides: Partial<BlogPost> = {}): BlogPost {
  const hebrew = getAllBlogPosts()[0]!;
  return {
    ...hebrew,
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

function renderArticle(post: BlogPost): string {
  return renderToStaticMarkup(
    React.createElement(LanguageProvider, {
      initialLanguage: 'en',
      children: React.createElement(BlogPostPageView, { post }),
    })
  );
}

function jsonLdPayloads(markup: string): Array<Record<string, unknown>> {
  return [...markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (match) => JSON.parse(match[1]!) as Record<string, unknown>
  );
}

describe('a translated (English) article page renders translated', () => {
  const markup = renderArticle(englishPost());
  // Visible text only: the BlogPosting author keeps its Hebrew registry name inside the JSON-LD (existing design),
  // and the related-articles aside lists the Hebrew master titles. The two JSON-LD scripts precede the <article>
  // element, so slicing from it needs no HTML stripping; the article ends where the related-articles aside starts.
  const articleStart = markup.indexOf('<article');
  expect(articleStart, 'the article element').toBeGreaterThan(-1);
  const withoutRelated = markup.slice(articleStart).split('<aside')[0]!;

  it('shows the English title, excerpt and body, left to right', () => {
    expect(markup).toMatch(/<h1[^>]*>Aircraft Systems Guide: Mastering the Cockpit Without Getting Lost<\/h1>/);
    expect(markup).toContain('A pilot-written map of the 737 cockpit systems.');
    expect(markup).toContain(EN_BODY);
    expect(markup).toContain('Start with the overhead panel');
    expect(markup).toContain('<article dir="ltr"');
  });

  it('carries no Hebrew in the article itself: breadcrumb, byline, labels and body are English', () => {
    expect(withoutRelated).toContain(BLOG_BREADCRUMB_LABELS.en.home);
    expect(withoutRelated).toContain(BLOG_BREADCRUMB_LABELS.en.blog);
    expect(withoutRelated).toContain('min read');
    expect(withoutRelated).not.toMatch(HEBREW_RE);
  });

  it('declares the article English in both JSON-LD graphs with a self-referencing canonical', () => {
    const [posting, breadcrumb] = jsonLdPayloads(markup) as [
      { headline: string; inLanguage: string; mainEntityOfPage: { '@id': string } },
      { inLanguage: string; itemListElement: Array<{ name: string; item: string }> },
    ];
    expect(posting.headline).toBe(EN_TITLE);
    expect(posting.inLanguage).toBe('en-US');
    expect(posting.mainEntityOfPage['@id']).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);
    expect(breadcrumb.inLanguage).toBe('en-US');
    expect(breadcrumb.itemListElement.map((crumb) => crumb.name)).toEqual([
      BLOG_BREADCRUMB_LABELS.en.home,
      BLOG_BREADCRUMB_LABELS.en.blog,
      EN_TITLE,
    ]);
    expect(breadcrumb.itemListElement[2]!.item).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);
  });

  it('has indexable metadata: English title, self-referencing canonical and every hreflang alternate', async () => {
    const meta = await buildBlogPostMetadata(englishPost({ seoTitle: 'Aircraft Systems Guide | SimDream' }));
    expect(meta.title).toBe('Aircraft Systems Guide | SimDream');
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);
    expect(meta.openGraph?.url).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);
    const languages = meta.alternates?.languages as Record<string, string>;
    expect(Object.keys(languages).sort()).toEqual([...BLOG_SEO_LANGS, 'x-default'].sort());
    expect(languages.he).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    expect(languages['x-default']).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    for (const lang of BLOG_SEO_LANGS.filter((l) => l !== 'he')) {
      expect(languages[lang]).toBe(`${BLOG_ORIGIN}/post/${lang}/${SHORT_SLUG}`);
    }
  });

  it('falls back to the post title for the metadata title when Wix sends no SEO title', async () => {
    const meta = await buildBlogPostMetadata(englishPost());
    expect(String(meta.title)).toContain(EN_TITLE.slice(0, 20));
    expect(String(meta.title)).not.toMatch(HEBREW_RE);
  });
});

describe('an English article without a translated body is noindex and points at the Hebrew page (#183)', () => {
  it('sets noindex,follow and a Hebrew canonical while the hreflang set stays complete', async () => {
    const meta = await buildBlogPostMetadata(
      englishPost({ hasTranslatedBody: false, title: getAllBlogPosts()[0]!.title, seoTitle: undefined })
    );
    expect(meta.robots).toEqual({ index: false, follow: true });
    expect(meta.alternates?.canonical).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    expect(meta.openGraph?.url).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    const languages = meta.alternates?.languages as Record<string, string>;
    expect(languages['x-default']).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
    expect(languages.en).toBe(`${BLOG_ORIGIN}/post/en/${SHORT_SLUG}`);
  });

  it('indexes the Hebrew master even when hasTranslatedBody is false', async () => {
    const meta = await buildBlogPostMetadata(englishPost({ language: 'he', hasTranslatedBody: false }));
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toBe(`${BLOG_ORIGIN}/post/${SHORT_SLUG}`);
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

/** A response in which every expected post exists exactly once, in its own language. */
function healthyOutcome(lang: string, slugs: readonly string[]): BlogQueryOutcome {
  return {
    language: lang,
    slugs,
    status: 200,
    posts: slugs.map((slug) => ({ slug, language: lang })),
  };
}

function healthyBatches(): BlogQueryOutcome[] {
  return planQueries(CONTRACT_GROUPS, CONTRACT_LANGS).map((q) => healthyOutcome(q.language, q.slugs));
}

describe('Wix blog language contract: query bodies', () => {
  it('sends the exact body resolveBlogPost sends for one slug', () => {
    expect(buildExactQueryBody('a-en', 'en')).toEqual({
      query: { filter: { slug: { $eq: 'a-en' }, language: { $eq: 'en' } } },
      fieldsets: ['URL'],
    });
  });

  it('batches slugs with $in (never the rejected $hasSome) and one language per request', () => {
    const body = buildBatchQueryBody(['a-en', 'b-en'], 'en');
    expect(body.query.filter).toEqual({ slug: { $in: ['a-en', 'b-en'] }, language: { $eq: 'en' } });
    expect(JSON.stringify(body)).not.toContain('$hasSome');
    expect(body.fieldsets).toEqual(['URL']);
  });
});

describe('Wix blog language contract: planning', () => {
  it('plans one batch per language holding every group slug', () => {
    const plan = planQueries(CONTRACT_GROUPS, CONTRACT_LANGS);
    expect(plan.map((q) => q.language)).toEqual([...CONTRACT_LANGS]);
    expect(plan[1].slugs).toEqual(['a-en', 'b-en']);
  });

  it('expects one check per group and language', () => {
    expect(buildLanguageChecks(CONTRACT_GROUPS, CONTRACT_LANGS)).toHaveLength(6);
  });
});

describe('evaluateBlogLanguageContract', () => {
  it('passes when every group has exactly one post per language', () => {
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, healthyBatches());
    expect(report.ok).toBe(true);
    expect(report.issues).toEqual([]);
    expect(summarizeContract(report)).toMatchObject({ groups: 2, languages: 3, checks: 6, groupsComplete: 2 });
  });

  it('reports a missing language and which group lacks it', () => {
    const outcomes = healthyBatches().map((o) =>
      o.language === 'ru' ? { ...o, posts: o.posts.filter((p) => p.slug !== 'b-ru') } : o
    );
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, outcomes);
    expect(report.ok).toBe(false);
    expect(report.issues).toEqual([
      expect.objectContaining({ kind: 'missing', translationId: 'tid-b', language: 'ru', slug: 'b-ru' }),
    ]);
    expect(summarizeContract(report).groupsComplete).toBe(1);
    expect(summarizeContract(report).missingGroups).toEqual([]);
  });

  it('reports a group with no post in any language as a missing group', () => {
    const outcomes = healthyBatches().map((o) => ({
      ...o,
      posts: o.posts.filter((p) => !p.slug?.startsWith('b-')),
    }));
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, outcomes);
    expect(report.issues.map((i) => i.kind)).toEqual(['missing', 'missing', 'missing']);
    expect(summarizeContract(report).missingGroups).toEqual(['tid-b']);
  });

  it('reports a post that carries another language than the one requested', () => {
    const outcomes = healthyBatches().map((o) =>
      o.language === 'en'
        ? { ...o, posts: o.posts.map((p) => (p.slug === 'a-en' ? { ...p, language: 'he' } : p)) }
        : o
    );
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, outcomes);
    expect(report.ok).toBe(false);
    expect(report.issues).toEqual([
      expect.objectContaining({ kind: 'wrong-language', translationId: 'tid-a', language: 'en', slug: 'a-en' }),
    ]);
    expect(report.issues[0].detail).toContain('he');
  });

  it('reports two posts sharing the same slug and language', () => {
    const outcomes = healthyBatches().map((o) =>
      o.language === 'he' ? { ...o, posts: [...o.posts, { slug: 'a-he', language: 'he' }] } : o
    );
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, outcomes);
    expect(report.issues).toEqual([
      expect.objectContaining({ kind: 'duplicate', translationId: 'tid-a', language: 'he', slug: 'a-he' }),
    ]);
  });

  it('reports an HTTP 4xx once per request, not once per slug, and never also as missing', () => {
    const outcomes: BlogQueryOutcome[] = healthyBatches().map((o) =>
      o.language === 'en'
        ? { ...o, status: 400, posts: [], errorBody: "Field 'blogSeo.slug' is using non allowed operator '$hasSome'" }
        : o
    );
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, outcomes);
    expect(report.ok).toBe(false);
    expect(report.issues).toHaveLength(1);
    expect(report.issues[0]).toMatchObject({ kind: 'http-error', language: 'en', status: 400 });
    expect(report.issues[0].detail).toContain('$hasSome');
  });

  it('reports a network failure with no status', () => {
    const outcomes: BlogQueryOutcome[] = healthyBatches().map((o) =>
      o.language === 'ru' ? { ...o, status: 0, posts: [], errorBody: 'fetch failed' } : o
    );
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, outcomes);
    expect(report.issues).toEqual([expect.objectContaining({ kind: 'http-error', language: 'ru', status: 0 })]);
  });

  it('reports a request that was never made (for example after HTTP 429 stopped the run)', () => {
    const outcomes = healthyBatches().filter((o) => o.language !== 'ru');
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, outcomes);
    expect(report.ok).toBe(false);
    expect(report.issues.map((i) => i.kind)).toEqual(['not-checked', 'not-checked']);
  });

  it('reports a group whose slug map has no slug for a language', () => {
    const groups: BlogLanguageGroups = { ...CONTRACT_GROUPS, 'tid-c': { he: 'c-he', en: 'c-en' } };
    const outcomes = planQueries(groups, CONTRACT_LANGS).map((q) => healthyOutcome(q.language, q.slugs));
    const report = evaluateBlogLanguageContract(groups, CONTRACT_LANGS, outcomes);
    expect(report.issues).toEqual([
      expect.objectContaining({ kind: 'no-slug', translationId: 'tid-c', language: 'ru' }),
    ]);
  });

  it('checks an exact-body probe like a batch: its own HTTP error and its own post count', () => {
    const probeFail: BlogQueryOutcome = { language: 'en', slugs: ['a-en'], status: 400, posts: [], errorBody: 'bad', probe: true };
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, [...healthyBatches(), probeFail]);
    expect(report.issues).toEqual([expect.objectContaining({ kind: 'http-error', language: 'en', status: 400 })]);
    const probeOk: BlogQueryOutcome = { ...healthyOutcome('en', ['a-en']), probe: true };
    expect(evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, [...healthyBatches(), probeOk]).ok).toBe(true);
  });

  it('refuses to call a truncated page proof of absence', () => {
    const outcomes = healthyBatches().map((o) =>
      o.language === 'en' ? { ...o, posts: [], truncated: true } : o
    );
    const report = evaluateBlogLanguageContract(CONTRACT_GROUPS, CONTRACT_LANGS, outcomes);
    expect(report.issues).toEqual([expect.objectContaining({ kind: 'truncated', language: 'en' })]);
  });
});
