import 'server-only';

import path from 'node:path';
import { createStaticJsonAssetCache } from '@/lib/data/static-json-loader';
import type { Language } from './languages';
import type { NamespaceCopyMap } from './namespace-registry';

/**
 * Subset of namespaces SSR-resolved on the server for multi-locale first paint.
 *
 * Each namespace is loaded on demand from its pre-generated per-locale JSON asset
 * (`public/data/i18n/ns/<namespace>/<lang>.json`) via local disk in Node/build/tests
 * and Cloudflare `ASSETS` (with HTTP fallback) in `workerd`. Keeping all 7-locale TS
 * registries out of this module removes ~490 KiB of copy from `.wix-worker/worker.js`
 * while preserving genuine 7-locale SSR first paint.
 */
export const SSR_COPY_NAMESPACES = [
  'pro',
  'subscriptions',
  'subscription-passes',
  'world-tour-80',
  'about',
  'fear-of-flying',
  'experiences',
  'hero-spotlight',
  'home-readouts',
  'ground-school',
  'crew-club',
  'points-guide',
  'offers',
  'contact',
  'legal-consent',
  'legal-pages',
  'accessibility',
  'booking-scheduler',
  'page-faqs',
  'blog-cta',
] as const;

type ServerCopyNamespace = (typeof SSR_COPY_NAMESPACES)[number];

// Capture the repo-relative static namespace root once at module load.
const PUBLIC_NAMESPACE_DIR = path.join(process.cwd(), 'public', 'data', 'i18n', 'ns');

const serverNamespaceCache = createStaticJsonAssetCache<unknown>('server-namespace');

/** Test seam: clears the in-process server namespace cache. */
export function resetServerNamespaceCacheForTests(): void {
  serverNamespaceCache.clear();
}

function loadServerNamespaceAsset<K extends ServerCopyNamespace>(
  namespace: K,
  language: Language
): Promise<NamespaceCopyMap[K] | null> {
  return serverNamespaceCache.load({
    key: `${namespace}:${language}`,
    diskPath: path.join(PUBLIC_NAMESPACE_DIR, namespace, `${language}.json`),
    assetPath: `/data/i18n/ns/${namespace}/${language}.json`,
  }) as Promise<NamespaceCopyMap[K] | null>;
}

/**
 * Resolves a single language's copy dictionary for an SSR-registered namespace on the server
 * for genuine multi-locale SSR first paint, keeping all 7-locale TS registries out of both
 * the browser bundle and `.wix-worker/worker.js`.
 */
export async function getServerNamespaceCopy<K extends ServerCopyNamespace>(
  namespace: K,
  language: Language
): Promise<NamespaceCopyMap[K]> {
  const direct = await loadServerNamespaceAsset(namespace, language);
  if (direct !== null) return direct;

  if (language !== 'en') {
    const enFallback = await loadServerNamespaceAsset(namespace, 'en');
    if (enFallback !== null) return enFallback;
  }

  if (language !== 'he') {
    const heFallback = await loadServerNamespaceAsset(namespace, 'he');
    if (heFallback !== null) return heFallback;
  }

  throw new Error(
    `[server-namespace] Failed to load static JSON for namespace "${namespace}" (language "${language}").`
  );
}
