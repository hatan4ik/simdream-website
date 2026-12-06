import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { BlogPost } from './blog-categories';

/**
 * Server-side blog corpus stored in `public/data/blog-posts.json` rather than
 * statically bundled into the Wix Worker (~964 KB saved). Node/build/test reads
 * load synchronously from disk; Cloudflare/Wix Workers fall back to static assets.
 */
export * from './blog-categories';

// Keep literal path segments so Turbopack traces only this asset, not the full project.
const PUBLIC_BLOG_POSTS_PATH = path.join(process.cwd(), 'public', 'data', 'blog-posts.json');
let cachedPosts: readonly BlogPost[] | null = null;

/** Test seam: clears the in-process blog corpus cache. */
export function resetBlogPostsCacheForTests(): void {
  cachedPosts = null;
}

interface CloudflareAssetsBinding {
  fetch(input: string | URL | Request): Promise<Response>;
}

function getCloudflareAssetsBinding(): CloudflareAssetsBinding | null {
  const ctx = (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] as
    | { env?: { ASSETS?: CloudflareAssetsBinding } }
    | undefined;
  const assets = ctx?.env?.ASSETS;
  return assets && typeof assets.fetch === 'function' ? assets : null;
}

function publicAssetsOrigin(): string {
  for (const candidate of [process.env.NEXT_PUBLIC_APP_URL, process.env.OPEN_NEXT_ORIGIN]) {
    const trimmed = candidate?.trim().replace(/\/$/, '');
    if (trimmed && /^https?:\/\//i.test(trimmed)) return trimmed;
  }
  return FACILITY_INFO.primaryDomain;
}

function loadFromDiskSync(): readonly BlogPost[] {
  if (cachedPosts) return cachedPosts;
  try {
    const parsed = JSON.parse(readFileSync(PUBLIC_BLOG_POSTS_PATH, 'utf8')) as BlogPost[];
    cachedPosts = parsed;
    return parsed;
  } catch {
    return [];
  }
}

/** Loads the Hebrew fallback corpus from disk (Node/tests), Cloudflare ASSETS, or HTTP static assets. */
export async function loadBlogPosts(): Promise<readonly BlogPost[]> {
  if (cachedPosts && cachedPosts.length > 0) return cachedPosts;

  try {
    const parsed = JSON.parse(await readFile(PUBLIC_BLOG_POSTS_PATH, 'utf8')) as BlogPost[];
    cachedPosts = parsed;
    return parsed;
  } catch {
    // Worker runtime without local public/ filesystem access: fall through to ASSETS or HTTP.
  }

  const assets = getCloudflareAssetsBinding();
  if (assets) {
    try {
      const res = await assets.fetch('https://assets.local/data/blog-posts.json');
      if (res.ok) {
        const parsed = (await res.json()) as BlogPost[];
        cachedPosts = parsed;
        return parsed;
      }
      console.warn(`[blog-posts] Cloudflare ASSETS returned HTTP ${res.status} for /data/blog-posts.json`);
    } catch (error) {
      console.warn(
        '[blog-posts] Cloudflare ASSETS read failed for /data/blog-posts.json:',
        error instanceof Error ? error.message : 'unknown'
      );
    }
  }

  try {
    const res = await fetch(`${publicAssetsOrigin()}/data/blog-posts.json`, {
      cache: 'force-cache',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.warn(`[blog-posts] HTTP asset fallback returned HTTP ${res.status} for /data/blog-posts.json`);
      return [];
    }
    const parsed = (await res.json()) as BlogPost[];
    cachedPosts = parsed;
    return parsed;
  } catch (error) {
    console.warn(
      '[blog-posts] HTTP asset fallback failed for /data/blog-posts.json:',
      error instanceof Error ? error.message : 'unknown'
    );
    return [];
  }
}

/** Returns all published blog posts in reverse-chronological order. */
export function getAllBlogPosts(): readonly BlogPost[] {
  return loadFromDiskSync().toSorted((a, b) => b.datePublished.localeCompare(a.datePublished));
}

/** Finds a blog post by its raw or URI-encoded slug. */
export function getBlogPostBySlug(slug: string | undefined, posts: readonly BlogPost[] = loadFromDiskSync()): BlogPost | undefined {
  if (!slug) return undefined;
  let decoded: string;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    decoded = slug;
  }
  const normalized = decoded.trim().toLowerCase();
  return posts.find((p) => {
    const postSlug = p.slug.trim().toLowerCase();
    const encodedPostSlug = encodeURIComponent(p.slug).toLowerCase();
    return postSlug === normalized || p.slug === slug || encodedPostSlug === slug.toLowerCase();
  });
}

/** Gets related posts sharing category or context, excluding the current post. */
export function getRelatedBlogPosts(
  currentPost: BlogPost,
  limit = 3,
  posts: readonly BlogPost[] = getAllBlogPosts()
): readonly BlogPost[] {
  const ordered = posts.toSorted((a, b) => b.datePublished.localeCompare(a.datePublished));
  const sameCategory = ordered.filter(
    (p) => p.id !== currentPost.id && p.category === currentPost.category
  );
  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }
  const others = ordered.filter(
    (p) => p.id !== currentPost.id && p.category !== currentPost.category
  );
  return [...sameCategory, ...others].slice(0, limit);
}
