import { afterEach, describe, expect, it, vi } from 'vitest';
import { BLOG_CATEGORIES, getAllBlogPosts, getBlogPostBySlug, getRelatedBlogPosts } from '@/lib/data/blog-posts';
import blogSlugMapData from '@/lib/data/blog-slug-map.json';
import { listWixBlogPosts, resetWixBlogListCacheForTests, resolveBlogPost } from '@/lib/wix/blog';
import * as wixClient from '@/lib/wix/client';
import * as wixConfig from '@/lib/wix/config';

const ALL_LOCALES = ['he', 'en', 'ru', 'fr', 'es', 'ar', 'de'] as const;
const HE_SLUG = 'מדריך-ללימוד-מערכות-מטוס-בלי-ללכת-לאיבוד';
const EN_SLUG = 'aircraft-systems-guide-mastering-the-cockpit-without-getting-lost';

const makeBlogPost = (n: number, prefix = 'post') => ({
  id: `${prefix}-${n}`,
  slug: `${prefix}-slug-${n}`,
  title: `${prefix} ${n}`,
  language: 'en',
  firstPublishedDate: `2026-11-${String((n % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
});

afterEach(() => {
  vi.useRealTimers();
  resetWixBlogListCacheForTests();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('Wix Headless Blog System & 41-Article Content Engine', () => {
  it('loads all 41 aviation articles with complete metadata, resolves Hebrew/encoded/translated slugs, and provides related posts', async () => {
    const posts = getAllBlogPosts();
    expect(posts).toHaveLength(41);
    for (const post of posts) {
      expect(post.id).toBeDefined();
      expect(post.slug).toBeTruthy();
      expect(post.title).toBeTruthy();
      expect(post.excerpt).toBeTruthy();
      expect(post.coverImage).toMatch(/^https?:\/\//);
      expect(post.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(post.readingTimeMinutes).toBeGreaterThanOrEqual(1);
      expect(post.contentNodes.length).toBeGreaterThan(0);
      expect(['airline_prep', 'cockpit_skills', 'gifts_and_events', 'fear_of_flying', 'aviation_knowledge']).toContain(post.category);
    }

    const postRaw = getBlogPostBySlug(HE_SLUG);
    expect(postRaw).toMatchObject({ slug: HE_SLUG, category: 'airline_prep' });
    expect(getBlogPostBySlug(encodeURIComponent(HE_SLUG))?.id).toBe(postRaw?.id);

    const related = getRelatedBlogPosts(posts[0]!, 3);
    expect(related).toHaveLength(3);
    expect(related.some((p) => p.id === posts[0]!.id)).toBe(false);

    // Local/test fallback mode + translated slug group
    expect(await listWixBlogPosts()).toHaveLength(41);
    const limitedFallback = await listWixBlogPosts({ language: 'he', limit: 3 });
    expect(limitedFallback).toHaveLength(3);
    expect(limitedFallback.map((p) => p.datePublished)).toEqual(
      [...limitedFallback.map((p) => p.datePublished)].toSorted((a, b) => b.localeCompare(a))
    );
    expect(await listWixBlogPosts({ language: 'he', limit: 0 })).toEqual([]);
    expect((await resolveBlogPost(HE_SLUG))?.category).toBe('airline_prep');
    expect(await resolveBlogPost('non-existent-slug-xyz')).toBeUndefined();
    const translated = await resolveBlogPost(EN_SLUG);
    expect(translated).toMatchObject({ slug: EN_SLUG, language: 'en' });
    expect(translated?.siblingSlugs?.he).toBeTruthy();
  });

  it('provides multilingual category labels and BlogConversionCta copy across all 7 supported languages', async () => {
    for (const cat of BLOG_CATEGORIES) {
      for (const lang of ALL_LOCALES) {
        const label = cat[`label${lang.charAt(0).toUpperCase() + lang.slice(1)}` as keyof typeof cat];
        expect(typeof label).toBe('string');
        expect(label).toBeTruthy();
      }
    }
    const { BLOG_CTA_COPY, BLOG_CTA_WHATSAPP_LABELS } = await import('@/components/blog/blog-cta-copy');
    for (const lang of ALL_LOCALES) {
      expect(BLOG_CTA_WHATSAPP_LABELS[lang].length).toBeGreaterThan(5);
      for (const target of ['pro', 'experiences', 'vouchers', 'fear_of_flying', 'ground_school', 'workshops', 'general_booking'] as const) {
        expect(BLOG_CTA_COPY[lang][target].title.length).toBeGreaterThan(5);
        expect(BLOG_CTA_COPY[lang][target].buttonLabel.length).toBeGreaterThan(3);
      }
    }
  });

  it('fetches and maps live Wix blog posts (richContent, headings, links, lists) and guards against mismatched-language responses', async () => {
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(true);
    const wixPost = vi.spyOn(wixClient, 'wixPost').mockResolvedValue({
      posts: [{
        id: 'test-wix-post-1', title: 'Live Wix Test Article', slug: 'live-wix-test-article', excerpt: 'An excerpt from live Wix.',
        firstPublishedDate: '2026-11-10T12:00:00Z', lastPublishedDate: '2026-11-10T14:00:00Z', minutesToRead: 7, language: 'en',
        translationId: '67660d2d-af7a-402d-b9db-408e73d5c114',
        richContent: {
          nodes: [
            { type: 'HEADING', headingData: { level: 2 }, nodes: [{ textData: { text: 'Flight Briefing' } }] },
            { type: 'HEADING', headingData: { level: 3 }, nodes: [{ textData: { text: 'Cockpit Systems' } }] },
            { type: 'PARAGRAPH', nodes: [{ textData: { text: 'Authentic ' } }, { type: 'LINK', nodes: [{ textData: { text: 'Boeing 737 procedural description.' } }] }] },
            { type: 'BULLETED_LIST', nodes: [
              { type: 'LIST_ITEM', nodes: [{ type: 'PARAGRAPH', nodes: [{ textData: { text: 'Item 1' } }] }] },
              { type: 'LIST_ITEM', nodes: [{ type: 'PARAGRAPH', nodes: [{ textData: { text: 'Item 2' } }] }] },
            ] },
          ],
        },
      }],
      totalCount: 1,
    });

    const list = await listWixBlogPosts({ language: 'en' });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'test-wix-post-1', language: 'en', readingTimeMinutes: 7 });
    expect(wixPost).toHaveBeenCalledWith('https://www.wixapis.com/blog/v3/posts/query', { query: { filter: { language: { $eq: 'en' } }, cursorPaging: { limit: 50 } } }, { timeoutMs: 8_000 });

    const resolved = await resolveBlogPost('live-wix-test-article', 'en');
    expect(resolved?.title).toBe('Live Wix Test Article');
    expect(resolved?.contentNodes).toEqual([
      expect.objectContaining({ type: 'heading' }),
      expect.objectContaining({ type: 'heading' }),
      { type: 'paragraph', text: 'Authentic Boeing 737 procedural description.' },
      { type: 'list', items: ['Item 1', 'Item 2'] },
    ]);
    expect(wixPost).toHaveBeenLastCalledWith('https://www.wixapis.com/blog/v3/posts/query', { query: { filter: { slug: { $eq: 'live-wix-test-article' }, language: { $eq: 'en' } } }, fieldsets: ['URL', 'RICH_CONTENT', 'SEO'] }, { timeoutMs: 8_000 });

    // Mismatched language responses fall back to requested language
    resetWixBlogListCacheForTests();
    wixPost.mockResolvedValue({ posts: [{ id: 'wrong-lang', title: 'English response that must not replace Hebrew', slug: 'aircraft-systems-guide', language: 'en' }] });
    const heResolved = await resolveBlogPost('aircraft-systems-guide', 'he');
    expect(wixPost).toHaveBeenLastCalledWith('https://www.wixapis.com/blog/v3/posts/query', { query: { filter: { slug: { $eq: HE_SLUG }, language: { $eq: 'he' } } }, fieldsets: ['URL', 'RICH_CONTENT', 'SEO'] }, { timeoutMs: 8_000 });
    expect(heResolved?.language).toBe('he');
    expect(heResolved?.title).not.toBe('English response that must not replace Hebrew');

    const heList = await listWixBlogPosts({ language: 'he' });
    expect(heList).toHaveLength(41);
    expect(heList.every((p) => p.language === 'he')).toBe(true);

    // Errors fall back cleanly
    resetWixBlogListCacheForTests();
    wixPost.mockRejectedValue(new Error('Wix API timeout'));
    expect((await listWixBlogPosts({ language: 'he' })).length).toBeGreaterThan(0);
    expect((await resolveBlogPost(HE_SLUG))?.category).toBe('airline_prep');
  });

  it('preserves quickAnswer and faq on live Wix Blog v3 Hebrew flagship posts while omitting them for non-Hebrew locales', async () => {
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(true);
    const tid = '705485f1-a3f4-4e9a-a03e-6c24f25f91a9';
    const localHe = getBlogPostBySlug('fear-of-flying-cbt-exposure-737-he');
    expect(localHe?.quickAnswer).toBeTruthy();
    expect(localHe?.faq?.length).toBeGreaterThan(0);

    const wixPost = vi.spyOn(wixClient, 'wixPost').mockImplementation(async (_url, body) => {
      const lang = (body as { query: { filter: { language: { $eq: string } } } }).query.filter.language.$eq;
      const slug = (body as { query: { filter: { slug: { $eq: string } } } }).query.filter.slug.$eq;
      return {
        posts: [{
          id: `live-fof-${lang}`,
          title: lang === 'he' ? 'איך להתגבר על פחד טיסה בסימולטור 737' : 'Overcoming Fear of Flying in a 737 Simulator',
          slug,
          excerpt: lang === 'he' ? 'תקציר מלא מהשרת.' : 'Full excerpt from live Wix.',
          firstPublishedDate: '2026-12-01T10:00:00Z',
          lastPublishedDate: '2026-12-05T10:00:00Z',
          minutesToRead: 8,
          language: lang,
          translationId: tid,
          richContent: {
            nodes: [{ type: 'PARAGRAPH', nodes: [{ textData: { text: lang === 'he' ? 'גוף מלא מוויקס.' : 'Complete English body from live Wix.' } }] }],
          },
        }],
      };
    });

    const heResolved = await resolveBlogPost('fear-of-flying-cbt-exposure-737', 'he');
    expect(wixPost).toHaveBeenCalledTimes(1);
    expect(heResolved?.quickAnswer).toBe(localHe?.quickAnswer);
    expect(heResolved?.faq).toEqual(localHe?.faq);

    const enResolved = await resolveBlogPost('fear-of-flying-cbt-exposure-737', 'en');
    expect(wixPost).toHaveBeenCalledTimes(2);
    expect(enResolved?.quickAnswer).toBeUndefined();
    expect(enResolved?.faq).toBeUndefined();
  });
});

describe('resolveBlogPost sends only $eq filter operators across all 7 locales', () => {
  const TRANSLATION_ID = '1d47b886-a23f-43d9-86cc-54bf8ab2513a';
  const group = blogSlugMapData.byTranslationId[TRANSLATION_ID] as Record<string, string>;

  it.each(ALL_LOCALES)('asks for the %s post by slug with $eq', async (language) => {
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(true);
    const wixPost = vi.spyOn(wixClient, 'wixPost').mockResolvedValue({
      posts: [{ id: `post-${language}`, title: `Title ${language}`, slug: group[language], language, translationId: TRANSLATION_ID }],
    });
    const resolved = await resolveBlogPost(group[language]!, language);
    const filter = (wixPost.mock.calls[0]![1] as { query: { filter: Record<string, Record<string, unknown>> } }).query.filter;
    expect(filter.slug).toEqual({ $eq: group[language] });
    expect(Object.keys(filter.slug)).toEqual(['$eq']);
    expect(filter.language).toEqual({ $eq: language });
    expect(resolved).toMatchObject({ title: `Title ${language}`, language });
  });
});

describe('blog fallback warnings, caching, cursor pagination, and 60s error backoff', () => {
  const okPost = (language: string) => ({ posts: [{ id: `p-${language}`, title: `T ${language}`, slug: 'aircraft-systems-guide', language }] });
  const warned = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map((c) => `${String(c[0])} ${String(c[1] ?? '')}`).join('\n');

  it('logs warnings on degraded fallbacks and stays quiet on success, unconfigured, or plain 404', async () => {
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const wixPost = vi.spyOn(wixClient, 'wixPost');

    wixPost.mockRejectedValueOnce(new Error('Wix says no'));
    expect((await resolveBlogPost('aircraft-systems-guide', 'en'))?.hasTranslatedBody).toBe(false);
    resetWixBlogListCacheForTests();
    wixPost.mockResolvedValueOnce({ posts: [] }).mockResolvedValueOnce({ posts: 'not-a-list' });
    await resolveBlogPost('aircraft-systems-guide', 'ru');
    await resolveBlogPost('aircraft-systems-guide', 'fr');
    expect(warn).toHaveBeenCalledTimes(3);
    expect(warned(warn)).toMatch(/"en"[\s\S]*Wix says no/);
    expect(warned(warn)).toMatch(/"ru"/);
    expect(warned(warn)).toMatch(/"fr"/);

    warn.mockClear();
    resetWixBlogListCacheForTests();
    wixPost.mockRejectedValueOnce(new Error('list down')).mockResolvedValueOnce({ posts: 'not-a-list' }).mockResolvedValueOnce({ posts: [] });
    await listWixBlogPosts({ language: 'en' });
    resetWixBlogListCacheForTests();
    await listWixBlogPosts({ language: 'ru' });
    await listWixBlogPosts({ language: 'de' });
    expect(warn).toHaveBeenCalledTimes(3);
    expect(warned(warn)).toMatch(/"en"[\s\S]*list down/);
    expect(warned(warn)).toMatch(/"ru"/);
    expect(warned(warn)).toMatch(/"de"/);

    warn.mockClear();
    resetWixBlogListCacheForTests();
    wixPost.mockResolvedValue(okPost('he'));
    await resolveBlogPost('aircraft-systems-guide', 'he');
    wixPost.mockResolvedValue(okPost('en'));
    expect((await listWixBlogPosts({ language: 'en' }))[0]?.language).toBe('en');
    wixPost.mockResolvedValue({ posts: [] });
    expect(await resolveBlogPost('no-such-article-anywhere', 'en')).toBeUndefined();
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(false);
    await resolveBlogPost('aircraft-systems-guide', 'en');
    expect(warn).not.toHaveBeenCalled();
  });

  it('handles malformed percent-encoding, strips fallback contentNodes, and paginates >50 posts without caching truncated pages', async () => {
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_API_KEY', '');
    await expect(resolveBlogPost('%E0%A4%A', 'en')).resolves.toBeUndefined();
    const fallbackPosts = await listWixBlogPosts({ language: 'he' });
    expect(fallbackPosts.length).toBeGreaterThan(0);
    for (const p of fallbackPosts) { expect(p.contentNodes).toEqual([]); expect(p.canonicalPath).toMatch(/^\/post\//); }

    resetWixBlogListCacheForTests();
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(true);
    const page1 = Array.from({ length: 50 }, (_, i) => makeBlogPost(i + 1));
    const page2 = [makeBlogPost(50), ...Array.from({ length: 5 }, (_, i) => makeBlogPost(i + 51))];
    const postSpy = vi
      .spyOn(wixClient, 'wixPost')
      .mockResolvedValueOnce({ posts: page1, pagingMetadata: { hasNext: true, cursors: { next: 'cursor-p2' } } })
      .mockResolvedValueOnce({ posts: page2, pagingMetadata: { hasNext: false, cursors: {} } });

    expect(await listWixBlogPosts({ language: 'en' })).toHaveLength(55);
    expect(await listWixBlogPosts({ language: 'en' })).toHaveLength(55);
    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(postSpy).toHaveBeenNthCalledWith(2, 'https://www.wixapis.com/blog/v3/posts/query', { query: { filter: { language: { $eq: 'en' } }, cursorPaging: { limit: 50, cursor: 'cursor-p2' } } }, { timeoutMs: 8_000 });

    resetWixBlogListCacheForTests();
    postSpy.mockReset().mockResolvedValueOnce({ posts: page1.slice(0, 10), pagingMetadata: { hasNext: true, cursors: { next: 'ignored' } } });
    expect(await listWixBlogPosts({ language: 'en', limit: 10 })).toHaveLength(10);
    expect(postSpy).toHaveBeenCalledTimes(1);

    // Truncated page-2 parse/timeout is not cached
    resetWixBlogListCacheForTests();
    const tp1 = [makeBlogPost(1, 'trunc'), makeBlogPost(2, 'trunc')];
    const tp2 = [makeBlogPost(3, 'trunc')];
    postSpy.mockReset()
      .mockResolvedValueOnce({ posts: tp1, pagingMetadata: { hasNext: true, cursors: { next: 'c2' } } })
      .mockResolvedValueOnce({ posts: 'malformed-page-2' })
      .mockResolvedValueOnce({ posts: tp1, pagingMetadata: { hasNext: true, cursors: { next: 'c2' } } })
      .mockRejectedValueOnce(new Error('page 2 timeout'))
      .mockResolvedValueOnce({ posts: tp1, pagingMetadata: { hasNext: true, cursors: { next: 'c2' } } })
      .mockResolvedValueOnce({ posts: tp2, pagingMetadata: { hasNext: false, cursors: {} } });
    expect(await listWixBlogPosts({ language: 'en' })).toHaveLength(2);
    expect(await listWixBlogPosts({ language: 'en' })).toHaveLength(2);
    expect(await listWixBlogPosts({ language: 'en' })).toHaveLength(3);
    expect(await listWixBlogPosts({ language: 'en' })).toHaveLength(3);
    expect(postSpy).toHaveBeenCalledTimes(6);
  });

  it('caches resolved posts, negatively caches misses (2m), evicts past 200 entries, and enforces 60s error backoff', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-01T10:00:00Z') });
    vi.spyOn(wixConfig, 'isWixConfigured').mockReturnValue(true);
    const postSpy = vi.spyOn(wixClient, 'wixPost').mockImplementation(async (_url, body) => {
      const slug = (body as { query: { filter: { slug: { $eq: string } } } }).query.filter.slug.$eq;
      if (slug.startsWith('missing-')) return { posts: [] };
      return { posts: [{ id: `id-${slug}`, slug, title: `Title ${slug}`, language: 'en', firstPublishedDate: '2026-12-01T00:00:00.000Z' }] };
    });

    expect((await resolveBlogPost('cached-article-1', 'en'))?.id).toBe('id-cached-article-1');
    expect((await resolveBlogPost('cached-article-1', 'en'))?.id).toBe('id-cached-article-1');
    expect(postSpy).toHaveBeenCalledTimes(1);

    expect(await resolveBlogPost('missing-slug-alpha', 'en')).toBeUndefined();
    expect(await resolveBlogPost('missing-slug-alpha', 'en')).toBeUndefined();
    expect(postSpy).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2 * 60 * 1000 + 1);
    expect(await resolveBlogPost('missing-slug-alpha', 'en')).toBeUndefined();
    expect(postSpy).toHaveBeenCalledTimes(3);

    resetWixBlogListCacheForTests();
    postSpy.mockClear();
    for (let i = 0; i < 201; i += 1) await resolveBlogPost(`evict-article-${i}`, 'en');
    expect(postSpy).toHaveBeenCalledTimes(201);
    await resolveBlogPost('evict-article-0', 'en');
    expect(postSpy).toHaveBeenCalledTimes(202);

    resetWixBlogListCacheForTests();
    postSpy.mockClear();
    expect((await resolveBlogPost('protected-valid-article', 'en'))?.id).toBe('id-protected-valid-article');
    for (let i = 0; i < 250; i += 1) expect(await resolveBlogPost(`missing-probe-${i}`, 'en')).toBeUndefined();
    const callsBefore = postSpy.mock.calls.length;
    expect((await resolveBlogPost('protected-valid-article', 'en'))?.id).toBe('id-protected-valid-article');
    expect(postSpy).toHaveBeenCalledTimes(callsBefore);

    // Audit #15: 60s error backoff
    resetWixBlogListCacheForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    postSpy.mockReset()
      .mockRejectedValueOnce(new Error('Wix Blog v3 outage'))
      .mockResolvedValue({ posts: [{ id: 'recovered-1', slug: EN_SLUG, title: 'Recovered English Post', language: 'en', firstPublishedDate: '2026-12-01T00:00:00.000Z' }] });
    expect((await listWixBlogPosts({ language: 'en' })).length).toBeGreaterThan(0);
    await listWixBlogPosts({ language: 'fr' });
    expect(await resolveBlogPost(EN_SLUG, 'en')).toBeDefined();
    expect(postSpy).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect((await resolveBlogPost(EN_SLUG, 'en'))?.id).toBe('recovered-1');
    expect(postSpy).toHaveBeenCalledTimes(2);
  });
});
