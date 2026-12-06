import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { getShortSlugMatch } from './blog-legacy-slugs';
import {
  BLOG_SEO_LANGS,
  SHORT_SLUG_BY_TID,
  isBlogSeoLang,
  resolveShortSlug,
  type BlogSeoLang,
} from './blog-short-slugs';

export { BLOG_SEO_LANGS, isBlogSeoLang, resolveShortSlug, type BlogSeoLang };

export interface LocalizedBlogSeo {
  shortSlug: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
}

export interface BlogSeoPostRecord {
  translationId: string;
  shortSlug: string;
  locales: Record<BlogSeoLang, LocalizedBlogSeo>;
}

type CompactLocaleTuple = [string, string];
type CompactSeoByTid = Record<string, Record<BlogSeoLang, CompactLocaleTuple>>;

const LANG_BASE_KEYWORDS: Record<BlogSeoLang, readonly [string, string, string]> = {
  he: ['SimDream', 'סימולטור טיסה', 'בואינג 737'],
  en: ['SimDream', 'Boeing 737 simulator', 'flight training'],
  ru: ['SimDream', 'авиасимулятор', 'Боинг 737'],
  fr: ['SimDream', 'simulateur de vol', 'Boeing 737'],
  es: ['SimDream', 'simulador de vuelo', 'Boeing 737'],
  ar: ['SimDream', 'محاكي طيران', 'بوينغ 737'],
  de: ['SimDream', 'Flugsimulator', 'Boeing 737'],
};

// Keep literal path segments so Turbopack traces only this asset, not the full project.
const PUBLIC_SEO_JSON_PATH = path.join(process.cwd(), 'public', 'data', 'blog-seo.json');
let cachedSeoData: CompactSeoByTid | null = null;

/** Test seam: clears the in-process blog SEO cache. */
export function resetBlogSeoCacheForTests(): void {
  cachedSeoData = null;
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

function buildKeywords(lang: BlogSeoLang, shortSlug: string): string[] {
  return [...LANG_BASE_KEYWORDS[lang], shortSlug.replace(/-/g, ' ')];
}

function loadFromDiskSync(): CompactSeoByTid | null {
  if (cachedSeoData) return cachedSeoData;
  try {
    const parsed = JSON.parse(readFileSync(PUBLIC_SEO_JSON_PATH, 'utf8')) as CompactSeoByTid;
    cachedSeoData = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export async function loadBlogSeoData(): Promise<CompactSeoByTid | null> {
  if (cachedSeoData) return cachedSeoData;

  try {
    const raw = await readFile(PUBLIC_SEO_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as CompactSeoByTid;
    cachedSeoData = parsed;
    return parsed;
  } catch {
    // Worker runtime without local public/ filesystem access: fall through to ASSETS or HTTP.
  }

  const assets = getCloudflareAssetsBinding();
  if (assets) {
    try {
      const res = await assets.fetch('https://assets.local/data/blog-seo.json');
      if (res.ok) {
        const parsed = (await res.json()) as CompactSeoByTid;
        cachedSeoData = parsed;
        return parsed;
      }
      console.warn(`[blog-seo] Cloudflare ASSETS returned HTTP ${res.status} for /data/blog-seo.json`);
    } catch (error) {
      console.warn(
        '[blog-seo] Cloudflare ASSETS read failed for /data/blog-seo.json:',
        error instanceof Error ? error.message : 'unknown'
      );
    }
  }

  try {
    const res = await fetch(`${publicAssetsOrigin()}/data/blog-seo.json`, {
      cache: 'force-cache',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.warn(`[blog-seo] HTTP asset fallback returned HTTP ${res.status} for /data/blog-seo.json`);
      return null;
    }
    const parsed = (await res.json()) as CompactSeoByTid;
    cachedSeoData = parsed;
    return parsed;
  } catch (error) {
    console.warn(
      '[blog-seo] HTTP asset fallback failed for /data/blog-seo.json:',
      error instanceof Error ? error.message : 'unknown'
    );
    return null;
  }
}

function buildRecord(
  data: CompactSeoByTid,
  tid: string,
  shortSlug: string
): BlogSeoPostRecord | undefined {
  const entry = data[tid];
  if (!entry) return undefined;
  const locales = {} as Record<BlogSeoLang, LocalizedBlogSeo>;
  for (const lang of BLOG_SEO_LANGS) {
    const [metaTitle, metaDescription] = entry[lang];
    locales[lang] = {
      shortSlug,
      metaTitle,
      metaDescription,
      keywords: buildKeywords(lang, shortSlug),
    };
  }
  return { translationId: tid, shortSlug, locales };
}

export async function getAllBlogSeoRecords(): Promise<readonly BlogSeoPostRecord[]> {
  const data = await loadBlogSeoData();
  if (!data) return [];
  const records: BlogSeoPostRecord[] = [];
  for (const [tid, shortSlug] of Object.entries(SHORT_SLUG_BY_TID)) {
    const rec = buildRecord(data, tid, shortSlug);
    if (rec) records.push(rec);
  }
  return records;
}

export async function getBlogSeoBySlugOrId(slugOrId: string | undefined): Promise<{
  record: BlogSeoPostRecord;
  language?: BlogSeoLang;
  isLegacy: boolean;
} | undefined> {
  const match = getShortSlugMatch(slugOrId);
  if (!match) return undefined;
  const data = await loadBlogSeoData();
  if (!data) return undefined;
  const rec = buildRecord(data, match.translationId, match.shortSlug);
  if (!rec) return undefined;
  return { record: rec, language: match.language, isLegacy: match.isLegacy };
}

function pickLocalized(
  data: CompactSeoByTid | null,
  slugOrId: string | undefined,
  lang: string | undefined = 'he'
): LocalizedBlogSeo | undefined {
  if (!data) return undefined;
  const match = getShortSlugMatch(slugOrId);
  if (!match) return undefined;
  const resolvedLang: BlogSeoLang = isBlogSeoLang(lang) ? lang : 'he';
  const entry = data[match.translationId]?.[resolvedLang];
  if (!entry) return undefined;
  const [metaTitle, metaDescription] = entry;
  return {
    shortSlug: match.shortSlug,
    metaTitle,
    metaDescription,
    keywords: buildKeywords(resolvedLang, match.shortSlug),
  };
}

export async function getLocalizedBlogSeo(
  slugOrId: string | undefined,
  lang: string | undefined = 'he'
): Promise<LocalizedBlogSeo | undefined> {
  const data = await loadBlogSeoData();
  return pickLocalized(data, slugOrId, lang);
}

/** Synchronous Node-only helper for build-time generators (`llms-txt.ts`). */
export function getLocalizedBlogSeoSync(
  slugOrId: string | undefined,
  lang: string | undefined = 'he'
): LocalizedBlogSeo | undefined {
  return pickLocalized(loadFromDiskSync(), slugOrId, lang);
}
