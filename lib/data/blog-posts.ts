import path from 'node:path';
import type { BlogPost } from './blog-categories';
import { createStaticJsonAssetCache } from './static-json-loader';

/**
 * Server-side blog corpus stored in `public/data/blog-posts.json` rather than
 * statically bundled into the Wix Worker (~964 KB saved). Node/build/test reads
 * load synchronously from disk; Cloudflare/Wix Workers fall back to static assets.
 */
export * from './blog-categories';

// Keep literal path segments so Turbopack traces only this asset, not the full project.
const PUBLIC_BLOG_POSTS_PATH = path.join(process.cwd(), 'public', 'data', 'blog-posts.json');
const blogPostsCache = createStaticJsonAssetCache<readonly BlogPost[]>('blog-posts');

/** Test seam: clears the in-process blog corpus cache. */
export function resetBlogPostsCacheForTests(): void {
  blogPostsCache.clear();
}

function loadFromDiskSync(): readonly BlogPost[] {
  return blogPostsCache.loadSync('blog-posts', PUBLIC_BLOG_POSTS_PATH) ?? [];
}

/** Loads the Hebrew fallback corpus from disk (Node/tests), Cloudflare ASSETS, or HTTP static assets. */
export async function loadBlogPosts(): Promise<readonly BlogPost[]> {
  return (
    (await blogPostsCache.load({
      key: 'blog-posts',
      diskPath: PUBLIC_BLOG_POSTS_PATH,
      assetPath: '/data/blog-posts.json',
    })) ?? []
  );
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
