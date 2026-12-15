import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fetchStaticJsonFallback } from '@/lib/data/static-json-loader';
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
type ServerCopyNamespace =
  | 'pro'
  | 'subscriptions'
  | 'subscription-passes'
  | 'about'
  | 'fear-of-flying'
  | 'experiences'
  | 'hero-spotlight';

// Capture the repo-relative static namespace root once at module load.
const PUBLIC_NAMESPACE_DIR = path.join(process.cwd(), 'public', 'data', 'i18n', 'ns');

/**
 * Plain-value per-isolate cache (`${namespace}:${language}` -> resolved JSON payload).
 * Never store `fetch()` Promises here: `workerd` forbids sharing request-scoped I/O
 * Promises across requests.
 */
const serverNamespaceCache = new Map<string, unknown>();

/** Test seam: clears the in-process server namespace cache. */
export function resetServerNamespaceCacheForTests(): void {
  serverNamespaceCache.clear();
}

async function loadServerNamespaceAsset<K extends ServerCopyNamespace>(
  namespace: K,
  language: Language
): Promise<NamespaceCopyMap[K] | null> {
  const cacheKey = `${namespace}:${language}`;
  const cached = serverNamespaceCache.get(cacheKey);
  if (cached !== undefined) {
    return cached as NamespaceCopyMap[K];
  }

  try {
    const raw = await readFile(path.join(PUBLIC_NAMESPACE_DIR, namespace, `${language}.json`), 'utf8');
    const parsed = JSON.parse(raw) as NamespaceCopyMap[K];
    serverNamespaceCache.set(cacheKey, parsed);
    return parsed;
  } catch {
    // Worker runtime without local public/ filesystem access: fall through to ASSETS or HTTP.
  }

  const fallback = await fetchStaticJsonFallback<NamespaceCopyMap[K]>(
    `/data/i18n/ns/${namespace}/${language}.json`,
    'server-namespace'
  );
  if (fallback !== null) {
    serverNamespaceCache.set(cacheKey, fallback);
    return fallback;
  }

  return null;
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
