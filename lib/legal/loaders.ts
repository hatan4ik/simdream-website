import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fetchStaticJsonFallback } from '@/lib/data/static-json-loader';
import type { LegalBody, PrivacyBody } from './types';

/**
 * Server-side loaders for the long Hebrew legal text (`rules-core.he.json`, `rules-extra.he.json`,
 * `privacy.he.json`), emitted to `public/data/legal/` by `scripts/generate-i18n-bundles.ts` from
 * the SSoT files in `lib/legal/content/`.
 *
 * Loading from static assets (local disk in Node/tests, Cloudflare `ASSETS` or trusted HTTP in
 * `workerd`) keeps ~113 KiB of Hebrew legal text out of `.wix-worker/worker.js` while preserving
 * full first-paint Hebrew SSR in `RulesBodyHebrew` and `PrivacyBodyHebrew`.
 *
 * The other six languages stay in `./loaders-intl`, which only client-only modules import through
 * `next/dynamic(..., { ssr: false })`.
 */

// Keep literal path segments so Turbopack traces only these assets, not the full project.
const PUBLIC_RULES_CORE_HE_PATH = path.join(process.cwd(), 'public', 'data', 'legal', 'rules-core.he.json');
const PUBLIC_RULES_EXTRA_HE_PATH = path.join(process.cwd(), 'public', 'data', 'legal', 'rules-extra.he.json');
const PUBLIC_PRIVACY_HE_PATH = path.join(process.cwd(), 'public', 'data', 'legal', 'privacy.he.json');

/**
 * Plain-value per-isolate cache (`key` -> resolved JSON payload).
 * Never store `fetch()` Promises here: `workerd` forbids sharing request-scoped I/O Promises
 * across requests.
 */
const hebrewLegalCache = new Map<string, unknown>();

/** Test seam: clears the in-process Hebrew legal JSON cache. */
export function resetHebrewLegalCacheForTests(): void {
  hebrewLegalCache.clear();
}

async function loadHebrewLegalJson<T>(cacheKey: string, diskPath: string, assetPath: string): Promise<T> {
  const cached = hebrewLegalCache.get(cacheKey);
  if (cached !== undefined) {
    return cached as T;
  }

  try {
    const raw = await readFile(diskPath, 'utf8');
    const parsed = JSON.parse(raw) as T;
    hebrewLegalCache.set(cacheKey, parsed);
    return parsed;
  } catch {
    // Worker runtime without local public/ filesystem access: fall through to ASSETS or HTTP.
  }

  const fallback = await fetchStaticJsonFallback<T>(assetPath, 'legal-he');
  if (fallback !== null) {
    hebrewLegalCache.set(cacheKey, fallback);
    return fallback;
  }

  throw new Error(`[legal-he] Failed to load static JSON for "${assetPath}".`);
}

/** Rules chapters 1 to 23 (2026.12 Terms), in Hebrew. */
export function loadRulesCoreHe(): Promise<LegalBody> {
  return loadHebrewLegalJson<LegalBody>('rules-core:he', PUBLIC_RULES_CORE_HE_PATH, '/data/legal/rules-core.he.json');
}

/** Rules chapter 24 (SimDream Crew Club & Wingman Referrals), in Hebrew. */
export function loadRulesExtraHe(): Promise<LegalBody> {
  return loadHebrewLegalJson<LegalBody>(
    'rules-extra:he',
    PUBLIC_RULES_EXTRA_HE_PATH,
    '/data/legal/rules-extra.he.json'
  );
}

/** Privacy policy, in Hebrew. */
export function loadPrivacyHe(): Promise<PrivacyBody> {
  return loadHebrewLegalJson<PrivacyBody>('privacy:he', PUBLIC_PRIVACY_HE_PATH, '/data/legal/privacy.he.json');
}
