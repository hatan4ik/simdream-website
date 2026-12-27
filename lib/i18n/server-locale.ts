import 'server-only';

import path from 'node:path';
import { createStaticJsonAssetCache, loadWithLocaleFallback } from '@/lib/data/static-json-loader';
import type { Language } from './languages';
import type { LocaleBundle } from './locale-bundle';

const PUBLIC_I18N_DIR = path.join(process.cwd(), 'public', 'data', 'i18n');
const serverLocaleCache = createStaticJsonAssetCache<LocaleBundle>('server-locale');

/** Test seam: clears the in-process server locale bundle cache. */
export function resetServerLocaleCacheForTests(): void {
  serverLocaleCache.clear();
}

function loadServerLocaleAsset(language: string): Promise<LocaleBundle | null> {
  return serverLocaleCache.load({
    key: language,
    diskPath: path.join(PUBLIC_I18N_DIR, `${language}.json`),
    assetPath: `/data/i18n/${language}.json`,
  });
}

/**
 * Resolves a single language's UI + catalog dictionary on the server for SSR first paint from
 * `public/data/i18n/<lang>.json` (local disk in Node/tests, Cloudflare `ASSETS` or trusted HTTP
 * in `workerd`). Keeps `lib/i18n/translations.ts` and `lib/i18n/de.ts` out of both the browser
 * bundle and `.wix-worker/worker.js` while preserving genuine 7-locale SSR first paint.
 */
export function getServerLocaleBundle(language: Language): Promise<LocaleBundle> {
  return loadWithLocaleFallback(
    language,
    loadServerLocaleAsset,
    `[server-locale] Failed to load static JSON for locale "${language}".`
  );
}
