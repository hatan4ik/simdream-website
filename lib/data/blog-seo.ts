import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getShortSlugMatch, getShortSlugMatchSync, type ShortSlugMatch } from './blog-legacy-slugs';
import {
  BLOG_SEO_LANGS,
  isBlogSeoLang,
  resolveShortSlug,
  type BlogSeoLang,
} from './blog-short-slugs';
import { fetchStaticJsonFallback } from './static-json-loader';

export { BLOG_SEO_LANGS, isBlogSeoLang, resolveShortSlug, type BlogSeoLang };

export interface LocalizedBlogSeo {
  shortSlug: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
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

  const fallback = await fetchStaticJsonFallback<CompactSeoByTid>('/data/blog-seo.json', 'blog-seo');
  if (fallback) {
    cachedSeoData = fallback;
    return fallback;
  }
  return null;
}

function pickLocalized(
  data: CompactSeoByTid | null,
  match: ShortSlugMatch | undefined,
  lang: string | undefined = 'he'
): LocalizedBlogSeo | undefined {
  if (!data || !match) return undefined;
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
  const [data, match] = await Promise.all([loadBlogSeoData(), getShortSlugMatch(slugOrId)]);
  return pickLocalized(data, match, lang);
}

/** Synchronous Node-only helper for build-time generators (`llms-txt.ts`). */
export function getLocalizedBlogSeoSync(
  slugOrId: string | undefined,
  lang: string | undefined = 'he'
): LocalizedBlogSeo | undefined {
  return pickLocalized(loadFromDiskSync(), getShortSlugMatchSync(slugOrId), lang);
}
