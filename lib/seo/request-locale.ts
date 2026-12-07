import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { Language } from '@/lib/i18n/languages';
import { DEFAULT_LANGUAGE } from '@/lib/i18n/language-preference';
import { isSecondaryWixLanguage } from '@/lib/i18n/locale-routing';
import { buildPageMetadata, type SeoPageKey } from './seo-config';

/**
 * Resolves the active request locale from the `x-simdream-locale` header set by `proxy.ts`
 * for Wix Multilingual prefixed URLs (`/en/...`, `/ru/...`, `/fr/...`, `/ar/...`, `/es/...`, `/de/...`).
 * Root URLs without a secondary prefix resolve to Hebrew (`DEFAULT_LANGUAGE`).
 */
export async function resolveRequestLanguage(): Promise<Language> {
  const routed = (await headers()).get('x-simdream-locale');
  return isSecondaryWixLanguage(routed) ? routed : DEFAULT_LANGUAGE;
}

/** Server helper for route `generateMetadata()` exports across all 7 languages. */
export async function buildLocalizedPageMetadata(pageKey: SeoPageKey): Promise<Metadata> {
  return buildPageMetadata(pageKey, await resolveRequestLanguage());
}
