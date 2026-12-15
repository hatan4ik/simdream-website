import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { BlogPost } from './blog-categories';
import {
  SHORT_SLUG_BY_TID,
  TID_BY_SHORT_SLUG,
  isBlogSeoLang,
  type BlogSeoLang,
} from './blog-short-slugs';
import { fetchStaticJsonFallback } from './static-json-loader';

export interface BlogSlugMapEntry {
  translationId: string;
  language: string;
}

export interface BlogGroupMeta {
  localSlug?: string;
  category?: BlogPost['category'];
  coverImage?: string;
  ctaTarget?: BlogPost['ctaTarget'];
  [key: string]: unknown;
}

export interface BlogSlugMap {
  bySlug: Record<string, BlogSlugMapEntry>;
  byTranslationId: Record<string, BlogGroupMeta>;
}

export interface ShortSlugMatch {
  translationId: string;
  shortSlug: string;
  language?: BlogSeoLang;
  isLegacy: boolean;
}

// Keep literal path segments so Turbopack traces only this asset, not the full project.
const PUBLIC_BLOG_SLUG_MAP_PATH = path.join(process.cwd(), 'public', 'data', 'blog-slug-map.json');
let cachedSlugMap: BlogSlugMap | null = null;

/** Test seam: clears the in-process blog slug-map cache. */
export function resetBlogSlugMapCacheForTests(): void {
  cachedSlugMap = null;
}

function loadFromDiskSync(): BlogSlugMap | null {
  if (cachedSlugMap) return cachedSlugMap;
  try {
    const parsed = JSON.parse(readFileSync(PUBLIC_BLOG_SLUG_MAP_PATH, 'utf8')) as BlogSlugMap;
    cachedSlugMap = parsed;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Loads `public/data/blog-slug-map.json` from disk (Node/tests), Cloudflare ASSETS, or HTTP
 * static assets, keeping ~79 KiB of legacy slug tables out of `.wix-worker/worker.js`.
 */
export async function loadBlogSlugMap(): Promise<BlogSlugMap | null> {
  if (cachedSlugMap) return cachedSlugMap;

  try {
    const raw = await readFile(PUBLIC_BLOG_SLUG_MAP_PATH, 'utf8');
    const parsed = JSON.parse(raw) as BlogSlugMap;
    cachedSlugMap = parsed;
    return parsed;
  } catch {
    // Worker runtime without local public/ filesystem access: fall through to ASSETS or HTTP.
  }

  const fallback = await fetchStaticJsonFallback<BlogSlugMap>('/data/blog-slug-map.json', 'blog-slug-map');
  if (fallback) {
    cachedSlugMap = fallback;
    return fallback;
  }
  return null;
}

function normalizeSlugInput(slugOrId: string | undefined): { raw: string; decoded: string; lower: string } | null {
  if (!slugOrId) return null;
  const raw = slugOrId.trim();
  if (!raw) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw).trim();
  } catch {
    decoded = raw;
  }
  return { raw, decoded, lower: decoded.toLowerCase() };
}

function matchDirectShortSlug(raw: string, lower: string): ShortSlugMatch | undefined {
  const directShort = SHORT_SLUG_BY_TID[raw];
  if (directShort) {
    return { translationId: raw, shortSlug: directShort, isLegacy: false };
  }

  const tidFromShort = TID_BY_SHORT_SLUG[lower];
  if (tidFromShort) {
    return { translationId: tidFromShort, shortSlug: lower, isLegacy: false };
  }

  return undefined;
}

function matchLegacySlug(
  slugMap: BlogSlugMap | null,
  raw: string,
  decoded: string,
  lower: string
): ShortSlugMatch | undefined {
  if (!slugMap) return undefined;
  const slugEntry =
    slugMap.bySlug[raw] ??
    slugMap.bySlug[decoded] ??
    slugMap.bySlug[lower] ??
    slugMap.bySlug[raw.toLowerCase()];

  if (slugEntry) {
    const shortSlug = SHORT_SLUG_BY_TID[slugEntry.translationId];
    if (shortSlug) {
      return {
        translationId: slugEntry.translationId,
        shortSlug,
        language: isBlogSeoLang(slugEntry.language) ? slugEntry.language : undefined,
        isLegacy: true,
      };
    }
  }

  return undefined;
}

export async function getShortSlugMatch(
  slugOrId: string | undefined,
  prefetchedMap?: BlogSlugMap | null
): Promise<ShortSlugMatch | undefined> {
  const normalized = normalizeSlugInput(slugOrId);
  if (!normalized) return undefined;

  const direct = matchDirectShortSlug(normalized.raw, normalized.lower);
  if (direct) return direct;

  const slugMap = prefetchedMap !== undefined ? prefetchedMap : await loadBlogSlugMap();
  return matchLegacySlug(slugMap, normalized.raw, normalized.decoded, normalized.lower);
}

/** Synchronous Node-only helper for build-time generators (`llms-txt.ts`). */
export function getShortSlugMatchSync(slugOrId: string | undefined): ShortSlugMatch | undefined {
  const normalized = normalizeSlugInput(slugOrId);
  if (!normalized) return undefined;

  const direct = matchDirectShortSlug(normalized.raw, normalized.lower);
  if (direct) return direct;

  return matchLegacySlug(loadFromDiskSync(), normalized.raw, normalized.decoded, normalized.lower);
}
