import { getBlogPostBySlug, loadBlogPosts, type BlogPost, type BlogContentNode } from '@/lib/data/blog-posts';
import blogSlugMapData from '@/lib/data/blog-slug-map.json';
import { resolveShortSlug } from '@/lib/data/blog-short-slugs';
import { getShortSlugMatch } from '@/lib/data/blog-legacy-slugs';
import { blogPostPath } from '@/lib/seo/site-routes';
import { isWixConfigured } from './config';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import { wixPost } from './client';
import { queryBlogPostsResponseSchema, wixBlogPostSchema, type WixBlogPost } from './blog-schema';
import {
  FALLBACK_REASON_NO_POST,
  FALLBACK_REASON_NO_SLUG,
  FALLBACK_REASON_SHAPE,
  describeWixFailure,
  warnBlogFallback,
} from './blog-fallback';

// Re-exported so `lib/wix/index.ts` and its callers keep one import path.
export { wixBlogPostSchema };
export type { WixBlogPost };

const WIX_BLOG_QUERY_POSTS_URL = 'https://www.wixapis.com/blog/v3/posts/query';
const DEFAULT_BLOG_COVER = 'https://static.wixstatic.com/media/49097a_89df782bcec442a4921ae970d077c0f1~mv2.webp';

interface BlogSlugMapEntry { translationId: string; language: string; }
interface BlogGroupMeta {
  localSlug?: string;
  category?: BlogPost['category'];
  coverImage?: string;
  ctaTarget?: BlogPost['ctaTarget'];
  [key: string]: unknown;
}
interface BlogSlugMap { bySlug: Record<string, BlogSlugMapEntry>; byTranslationId: Record<string, BlogGroupMeta>; }

const blogSlugMap: BlogSlugMap = blogSlugMapData as unknown as BlogSlugMap;

interface WixBlogListOptions { limit?: number; language?: string; }

function extractSiblingSlugs(group: BlogGroupMeta | undefined): Record<string, string> {
  if (!group) return {};
  const result: Record<string, string> = {};
  for (const lang of ['he', 'en', 'ru', 'fr', 'es', 'ar', 'de'] as const) {
    const s = group[lang];
    if (typeof s === 'string' && s) result[lang] = s;
  }
  if (!result.he && group.localSlug) result.he = group.localSlug;
  return result;
}

interface WixRichTextLeaf { textData?: { text?: string }; }
interface WixContainerNode {
  type?: string;
  headingData?: { level?: number };
  nodes?: Array<{ nodes?: WixRichTextLeaf[]; textData?: { text?: string } }>;
}

function convertWixRichContentNodes(wixNodes: unknown): BlogContentNode[] {
  if (!Array.isArray(wixNodes)) return [];
  const result: BlogContentNode[] = [];
  for (const item of wixNodes) {
    if (!item || typeof item !== 'object') continue;
    const node = item as WixContainerNode;
    const subNodes = Array.isArray(node.nodes) ? node.nodes : [];
    if (node.type === 'HEADING') {
      const level = node.headingData?.level === 3 ? 3 : 2;
      const text = collectNodeText(node).trim();
      if (text) result.push({ type: 'heading', level, text });
    } else if (node.type === 'PARAGRAPH') {
      const text = collectNodeText(node);
      if (text.trim()) result.push({ type: 'paragraph', text });
    } else if (node.type === 'BULLETED_LIST' || node.type === 'ORDERED_LIST') {
      const items: string[] = [];
      for (const li of subNodes) {
        if (!li || typeof li !== 'object') continue;
        // Ricos nests list text as LIST_ITEM -> PARAGRAPH -> TEXT; descend recursively to support both forms.
        const itemText = collectNodeText(li).trim();
        if (itemText) items.push(itemText);
      }
      if (items.length > 0) result.push({ type: 'list', items });
    }
  }
  return result;
}

function collectNodeText(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const record = node as { textData?: { text?: unknown }; nodes?: unknown };
  const ownText = typeof record.textData?.text === 'string' ? record.textData.text : '';
  const childText = Array.isArray(record.nodes) ? record.nodes.map(collectNodeText).join('') : '';
  return ownText + childText;
}

function safeDecodeURIComponent(value: string): string {
  try { return decodeURIComponent(value); } catch { return value; }
}

function extractWixSeo(
  wixPostItem: Pick<WixBlogPost, 'seoData'>
): { seoTitle?: string; seoDescription?: string } {
  const tags = wixPostItem.seoData?.tags ?? [];
  const titleTag = tags.find((t) => t.type === 'title' && typeof t.children === 'string' && t.children.trim());
  const descTag = tags.find(
    (t) => t.type === 'meta' && t.props?.name === 'description' && typeof t.props?.content === 'string'
  );
  const seoTitle = titleTag?.children?.trim() || wixPostItem.seoData?.title?.trim() || undefined;
  const seoDescription =
    (typeof descTag?.props?.content === 'string' ? descTag.props.content.trim() : undefined) ||
    wixPostItem.seoData?.description?.trim() ||
    undefined;

  return { seoTitle, seoDescription };
}

const WIX_BLOG_LIST_CACHE_TTL_MS = 5 * 60 * 1000;
const WIX_BLOG_POST_MISS_TTL_MS = 2 * 60 * 1000;
const WIX_BLOG_ERROR_BACKOFF_MS = 60 * 1000;
const WIX_BLOG_POST_CACHE_MAX = 200;
const MAX_NEGATIVE_BLOG_SLUGS = 500;
const WIX_BLOG_PAGE_LIMIT = 50;
const MAX_BLOG_PAGES = 10;
const wixBlogListCache = new Map<string, { posts: readonly BlogPost[]; expiresAt: number }>();
const wixBlogPostCache = new Map<string, { post: BlogPost; expiresAt: number }>();
const wixBlogNegativeSlugs = new Map<string, number>();
let wixBlogRetryAfterMs = 0;

/** Test seam: clears the per-isolate Wix blog caches and error backoff timer. */
export function resetWixBlogListCacheForTests(): void {
  wixBlogListCache.clear();
  wixBlogPostCache.clear();
  wixBlogNegativeSlugs.clear();
  wixBlogRetryAfterMs = 0;
}

function evictIfAtCapacity<V>(cache: Map<string, V>, max: number, isExpired: (value: V) => boolean): void {
  if (cache.size < max) return;
  for (const [k, value] of cache) if (isExpired(value)) cache.delete(k);
  const oldest = cache.size >= max ? cache.keys().next().value : undefined;
  if (oldest !== undefined) cache.delete(oldest);
}

function cacheBlogPost(key: string, post: BlogPost, ttlMs: number): void {
  const now = Date.now();
  wixBlogNegativeSlugs.delete(key);
  evictIfAtCapacity(wixBlogPostCache, WIX_BLOG_POST_CACHE_MAX, (entry) => entry.expiresAt <= now);
  wixBlogPostCache.set(key, { post, expiresAt: now + ttlMs });
}

function cacheNegativeBlogSlug(key: string): void {
  const now = Date.now();
  evictIfAtCapacity(wixBlogNegativeSlugs, MAX_NEGATIVE_BLOG_SLUGS, (expiresAt) => expiresAt <= now);
  wixBlogNegativeSlugs.set(key, now + WIX_BLOG_POST_MISS_TTL_MS);
}

/**
 * Queries blog posts from the Wix Blog v3 API for the requested language,
 * falling back seamlessly to the authoritative local repository of published articles.
 */
export async function listWixBlogPosts(
  options: WixBlogListOptions = {}
): Promise<readonly BlogPost[]> {
  const targetLang = options.language || 'he';
  const explicitLimit = options.limit;
  const pageLimit = explicitLimit !== undefined ? Math.min(explicitLimit, WIX_BLOG_PAGE_LIMIT) : WIX_BLOG_PAGE_LIMIT;
  const maxPages = explicitLimit !== undefined && explicitLimit <= WIX_BLOG_PAGE_LIMIT ? 1 : MAX_BLOG_PAGES;
  const cacheKey = `${targetLang}:${explicitLimit ?? 'all'}`;

  if (isWixConfigured()) {
    const cached = wixBlogListCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.posts;
    let fallbackReason: string | undefined;
    if (Date.now() < wixBlogRetryAfterMs) {
      fallbackReason = 'Wix Blog API backoff active';
    } else try {
      const seenIds = new Set<string>();
      const collected: WixBlogPost[] = [];
      let cursor: string | undefined;
      let parseFailed = false;
      let incomplete = false;
      const startedAt = Date.now();
      for (let page = 0; page < maxPages; page += 1) {
        if (page > 0 && Date.now() - startedAt > AVAILABILITY_TOTAL_TIMEOUT_MS) { incomplete = true; break; }
        let raw: unknown;
        try {
          raw = await wixPost<unknown>(
            WIX_BLOG_QUERY_POSTS_URL,
            { query: { filter: { language: { $eq: targetLang } }, cursorPaging: { limit: pageLimit, ...(cursor ? { cursor } : {}) } } },
            { timeoutMs: UPSTREAM_READ_TIMEOUT_MS }
          );
        } catch (error) {
          if (page > 0 && collected.length > 0) { incomplete = true; break; }
          wixBlogRetryAfterMs = Date.now() + WIX_BLOG_ERROR_BACKOFF_MS;
          throw error;
        }
        const parsed = queryBlogPostsResponseSchema.safeParse(raw);
        if (!parsed.success) { parseFailed = true; incomplete = true; break; }
        for (const post of parsed.data.posts) {
          if (post.language === targetLang && !seenIds.has(post.id)) { seenIds.add(post.id); collected.push(post); }
        }
        if (explicitLimit !== undefined && collected.length >= explicitLimit) break;
        const nextCursor = parsed.data.pagingMetadata?.cursors?.next ?? undefined;
        if (!nextCursor || parsed.data.pagingMetadata?.hasNext === false || parsed.data.posts.length === 0) break;
        if (page === maxPages - 1) { incomplete = true; break; }
        cursor = nextCursor;
      }
      const posts = explicitLimit !== undefined ? collected.slice(0, explicitLimit) : collected;
      if (posts.length > 0) {
        const needsLocalFallback = posts.some((p) => {
          const groupMeta = p.translationId ? blogSlugMap.byTranslationId[p.translationId] : undefined;
          return Boolean(
            groupMeta?.localSlug &&
              (!groupMeta.coverImage || !p.excerpt || !p.firstPublishedDate || !p.minutesToRead || !groupMeta.category || !groupMeta.ctaTarget)
          );
        });
        const localBySlug = needsLocalFallback
          ? new Map((await loadBlogPosts()).map((post) => [post.slug, post] as const))
          : null;
        const sortedPosts = posts.map((p) => {
          const groupMeta = p.translationId ? blogSlugMap.byTranslationId[p.translationId] : undefined;
          const localFallback = groupMeta?.localSlug && localBySlug ? localBySlug.get(groupMeta.localSlug) : undefined;
          const coverImage = groupMeta?.coverImage || localFallback?.coverImage || DEFAULT_BLOG_COVER;
          const lang = p.language || targetLang;
          const shortSlug = resolveShortSlug(p.translationId || p.slug);
          const seo = extractWixSeo(p);
          return {
            id: p.id, slug: p.slug, shortSlug, canonicalPath: blogPostPath(shortSlug, lang),
            title: p.title, excerpt: p.excerpt || localFallback?.excerpt || '', coverImage,
            datePublished: p.firstPublishedDate?.split('T')[0] || localFallback?.datePublished || '2026-11-09',
            readingTimeMinutes: p.minutesToRead || localFallback?.readingTimeMinutes || 5,
            category: groupMeta?.category || localFallback?.category || 'aviation_knowledge',
            ctaTarget: groupMeta?.ctaTarget || localFallback?.ctaTarget || 'general_booking',
            contentNodes: [], language: lang, translationId: p.translationId, siblingSlugs: extractSiblingSlugs(groupMeta),
            ...(seo.seoTitle ? { seoTitle: seo.seoTitle } : {}),
            ...(seo.seoDescription ? { seoDescription: seo.seoDescription } : {}),
            hasTranslatedBody: true,
          };
        }).toSorted((a, b) => b.datePublished.localeCompare(a.datePublished));
        if (!incomplete) {
          const now = Date.now();
          evictIfAtCapacity(wixBlogListCache, 16, (entry) => entry.expiresAt <= now);
          wixBlogListCache.set(cacheKey, { posts: sortedPosts, expiresAt: now + WIX_BLOG_LIST_CACHE_TTL_MS });
        }
        return sortedPosts;
      }
      fallbackReason = parseFailed ? FALLBACK_REASON_SHAPE : FALLBACK_REASON_NO_POST;
    } catch (error) {
      fallbackReason = describeWixFailure(error);
    }
    warnBlogFallback('list', targetLang, fallbackReason);
  }

  const localPosts = (await loadBlogPosts()).toSorted((a, b) => b.datePublished.localeCompare(a.datePublished));
  return localPosts.map((p) => {
    const entry = blogSlugMap.bySlug[p.slug];
    const group = entry ? blogSlugMap.byTranslationId[entry.translationId] : undefined;
    const shortSlug = resolveShortSlug(entry?.translationId || p.slug);
    return {
      ...p,
      contentNodes: [],
      shortSlug,
      canonicalPath: blogPostPath(shortSlug, 'he'),
      language: 'he',
      translationId: entry?.translationId,
      siblingSlugs: extractSiblingSlugs(group),
      hasTranslatedBody: true,
    };
  });
}

/**
 * Resolves a blog post by its shortSlug or legacy slug (in Hebrew or any translated language)
 * from the live Wix Blog API or local registry.
 */
export async function resolveBlogPost(slug: string, requestedLang?: string): Promise<BlogPost | undefined> {
  const decoded = safeDecodeURIComponent(slug).trim().toLowerCase();
  const slugEntry = blogSlugMap.bySlug[decoded] || blogSlugMap.bySlug[slug];
  const slugMatch = getShortSlugMatch(slug);
  const targetLang = requestedLang || slugMatch?.language || slugEntry?.language || 'he';
  const matchedTid = slugMatch?.translationId || slugEntry?.translationId;
  const matchedGroup = matchedTid ? blogSlugMap.byTranslationId[matchedTid] : undefined;
  // Reject obvious scanner probes (file extensions, oversized strings) without hitting Wix Blog v3.
  if (!matchedGroup && !slugEntry && !slugMatch && (!decoded || decoded.length > 180 || /\.[a-z0-9]{1,8}$/i.test(decoded))) {
    return undefined;
  }
  const postCacheKey = `${targetLang}:${decoded}`;
  const now = Date.now();
  const cachedPost = wixBlogPostCache.get(postCacheKey);
  if (cachedPost && cachedPost.expiresAt > now) return cachedPost.post;
  const negativeExpiry = wixBlogNegativeSlugs.get(postCacheKey);
  if (negativeExpiry !== undefined) {
    if (negativeExpiry > now) return undefined;
    wixBlogNegativeSlugs.delete(postCacheKey);
  }
  const wixQuerySlug =
    (matchedGroup && typeof matchedGroup[targetLang] === 'string' && matchedGroup[targetLang]) ||
    (targetLang === 'he' && matchedGroup?.localSlug) ||
    safeDecodeURIComponent(slug);

  let wixFallbackReason: string | undefined;
  if (isWixConfigured()) {
    if (now < wixBlogRetryAfterMs) {
      wixFallbackReason = 'Wix Blog API backoff active';
    } else try {
      let raw: unknown;
      try {
        raw = await wixPost<unknown>(WIX_BLOG_QUERY_POSTS_URL, {
          query: {
            filter: {
              // `$eq`, not `$hasSome`: Wix answers HTTP 400 to `$hasSome` on a post slug although the Query
              // Posts reference lists it (verified on the live API, 2026-11-24).
              slug: { $eq: wixQuerySlug },
              language: { $eq: targetLang },
            },
          },
          fieldsets: ['URL', 'RICH_CONTENT', 'SEO'],
        }, { timeoutMs: UPSTREAM_READ_TIMEOUT_MS });
      } catch (error) {
        wixBlogRetryAfterMs = Date.now() + WIX_BLOG_ERROR_BACKOFF_MS;
        throw error;
      }
      const parsed = queryBlogPostsResponseSchema.safeParse(raw);
      if (parsed.success && parsed.data.posts.length > 0) {
        // Do not let a stale or ignored Wix filter replace a localized route
        // with a different language's content.
        const p = parsed.data.posts.find((post) => post.language === targetLang);
        if (!p) throw new Error('Wix returned no post in the requested language');
        const contentNodes = convertWixRichContentNodes(p.richContent?.nodes);
        const groupMeta = p.translationId ? blogSlugMap.byTranslationId[p.translationId] : matchedGroup;
        const needsLocalFallback = Boolean(
          groupMeta?.localSlug &&
            (!groupMeta.coverImage || !p.excerpt || !p.firstPublishedDate || !p.minutesToRead || !groupMeta.category || !groupMeta.ctaTarget || contentNodes.length === 0)
        );
        const localFallback = needsLocalFallback && groupMeta?.localSlug ? getBlogPostBySlug(groupMeta.localSlug, await loadBlogPosts()) : undefined;
        const coverImage = groupMeta?.coverImage || localFallback?.coverImage || DEFAULT_BLOG_COVER;
        const lang = p.language || targetLang;
        const shortSlug = resolveShortSlug(p.translationId || matchedTid || p.slug);
        const seo = extractWixSeo(p);

        const resolved: BlogPost = {
          id: p.id, slug: p.slug, shortSlug, canonicalPath: blogPostPath(shortSlug, lang),
          title: p.title, excerpt: p.excerpt || localFallback?.excerpt || '', coverImage,
          datePublished: p.firstPublishedDate?.split('T')[0] || localFallback?.datePublished || '2026-11-09',
          dateModified: p.lastPublishedDate?.split('T')[0],
          readingTimeMinutes: p.minutesToRead || localFallback?.readingTimeMinutes || 5,
          category: groupMeta?.category || localFallback?.category || 'aviation_knowledge',
          ctaTarget: groupMeta?.ctaTarget || localFallback?.ctaTarget || 'general_booking',
          authorId: localFallback?.authorId,
          contentNodes: contentNodes.length > 0 ? contentNodes : (localFallback?.contentNodes || []),
          language: lang, translationId: p.translationId || matchedTid, siblingSlugs: extractSiblingSlugs(groupMeta),
          ...(seo.seoTitle ? { seoTitle: seo.seoTitle } : {}),
          ...(seo.seoDescription ? { seoDescription: seo.seoDescription } : {}),
          hasTranslatedBody: lang === 'he' || contentNodes.length > 0,
        };
        cacheBlogPost(postCacheKey, resolved, WIX_BLOG_LIST_CACHE_TTL_MS);
        return resolved;
      }
      wixFallbackReason = parsed.success ? FALLBACK_REASON_NO_SLUG : FALLBACK_REASON_SHAPE;
    } catch (error) {
      wixFallbackReason = describeWixFailure(error);
    }
  }

  // Local fallback by Hebrew slug or shortSlug/legacySlug translationId:
  const localCorpus = await loadBlogPosts();
  const local =
    getBlogPostBySlug(slug, localCorpus) ??
    (matchedGroup?.localSlug ? getBlogPostBySlug(matchedGroup.localSlug, localCorpus) : undefined);
  if (local) {
    // Warn only when a local article is actually served in place of Wix's: an unknown slug is a plain 404.
    if (wixFallbackReason) warnBlogFallback('post', targetLang, wixFallbackReason);
    const entry = blogSlugMap.bySlug[local.slug];
    const tid = matchedTid || entry?.translationId;
    const group = tid ? blogSlugMap.byTranslationId[tid] : undefined;
    const shortSlug = resolveShortSlug(tid || local.slug);
    return {
      ...local,
      slug: slugMatch && !slugMatch.isLegacy ? shortSlug : slug,
      shortSlug,
      canonicalPath: blogPostPath(shortSlug, targetLang),
      language: targetLang,
      translationId: tid,
      siblingSlugs: extractSiblingSlugs(group),
      hasTranslatedBody: targetLang === 'he',
    };
  }

  if (wixFallbackReason === FALLBACK_REASON_NO_SLUG) {
    cacheNegativeBlogSlug(postCacheKey);
  }
  return undefined;
}
