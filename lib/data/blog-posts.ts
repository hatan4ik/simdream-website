import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { BlogCategory, BlogPost } from './blog-categories';

/**
 * Server-side blog corpus stored in `public/data/blog-posts.json` rather than
 * statically bundled into the Wix Worker (~964 KB saved). Node/build/test reads
 * load synchronously from disk; Cloudflare/Wix Workers fall back to static assets.
 */
export * from './blog-categories';

// Keep literal path segments so Turbopack traces only this asset, not the full project.
const PUBLIC_BLOG_POSTS_PATH = path.join(process.cwd(), 'public', 'data', 'blog-posts.json');
let cachedPosts: readonly BlogPost[] | null = null;
let inflightLoad: Promise<readonly BlogPost[]> | null = null;

/** Test seam: clears the in-process blog corpus cache. */
export function resetBlogPostsCacheForTests(): void {
  cachedPosts = null;
  inflightLoad = null;
}

function publicAssetsOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '');
  if (configured && /^https?:\/\//i.test(configured)) return configured;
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

export const BLOG_POSTS: readonly BlogPost[] = loadFromDiskSync();

/** Loads the Hebrew fallback corpus from disk (Node/tests) or static assets (Wix Worker). */
export async function loadBlogPosts(): Promise<readonly BlogPost[]> {
  if (cachedPosts && cachedPosts.length > 0) return cachedPosts;
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async (): Promise<readonly BlogPost[]> => {
    try {
      try {
        const parsed = JSON.parse(await readFile(PUBLIC_BLOG_POSTS_PATH, 'utf8')) as BlogPost[];
        cachedPosts = parsed;
        return parsed;
      } catch {
        // Worker runtime without local public/ filesystem access: fetch from static assets.
      }

      try {
        const res = await fetch(`${publicAssetsOrigin()}/data/blog-posts.json`, {
          cache: 'force-cache',
          signal: AbortSignal.timeout(3000),
        });
        if (!res.ok) return [];
        const parsed = (await res.json()) as BlogPost[];
        cachedPosts = parsed;
        return parsed;
      } catch {
        return [];
      }
    } finally {
      inflightLoad = null;
    }
  })();

  return inflightLoad;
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

/** Filters blog posts by category. */
export function getBlogPostsByCategory(category: BlogCategory): readonly BlogPost[] {
  return getAllBlogPosts().filter((p) => p.category === category);
}

/** Gets featured blog posts for highlights and hero spotlight. */
export function getFeaturedBlogPosts(limit = 3): readonly BlogPost[] {
  return getAllBlogPosts().slice(0, limit);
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
