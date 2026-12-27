import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { cancelResponseBody } from '@/lib/http/timeouts';

interface CloudflareAssetsBinding {
  fetch(input: string | URL | Request): Promise<Response>;
}

const TRUSTED_PROD_HOSTS = new Set(['simdream.co.il', 'www.simdream.co.il']);
const WIX_PREVIEW_HOST_RE = /^(?:[a-z0-9]+-)?headless-ciwstxzqhgf-hatan4ik-1408\.wix-site-host\.com$/;
const LOCAL_DEV_HOST_RE = /^(?:localhost|127\.0\.0\.1)(?::(\d{1,5}))?$/;

function getCloudflareAssetsBinding(): CloudflareAssetsBinding | null {
  const ctx = (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] as
    | { env?: { ASSETS?: CloudflareAssetsBinding } }
    | undefined;
  const assets = ctx?.env?.ASSETS;
  return assets && typeof assets.fetch === 'function' ? assets : null;
}

/**
 * Validates a request `Host` / `X-Forwarded-Host` header against our strict origin allowlist
 * so SSR static-asset fetches work on Wix preview & staging hosts without SSRF risk.
 */
export function resolveTrustedRequestOrigin(rawHost: string | null, rawProto?: string | null): string | null {
  if (!rawHost) return null;
  const first = rawHost.split(',')[0]?.trim().toLowerCase() ?? '';
  if (!first || /[\s/@\\]/.test(first)) return null;

  const hostname = first.split(':', 1)[0] ?? '';
  if (TRUSTED_PROD_HOSTS.has(hostname) || WIX_PREVIEW_HOST_RE.test(hostname)) {
    return `https://${hostname}`;
  }

  if (process.env.NODE_ENV !== 'production') {
    const localMatch = LOCAL_DEV_HOST_RE.exec(first);
    if (localMatch) {
      const port = localMatch[1] ? Number(localMatch[1]) : null;
      if (port === null || (port >= 1 && port <= 65535)) {
        const proto = rawProto?.split(',')[0]?.trim().toLowerCase() === 'https' ? 'https' : 'http';
        return `${proto}://${first}`;
      }
    }
  }

  return null;
}

async function currentRequestOrigin(): Promise<string | null> {
  try {
    const { headers } = await import('next/headers');
    const requestHeaders = await headers();
    const proto = requestHeaders.get('x-forwarded-proto');
    return (
      resolveTrustedRequestOrigin(requestHeaders.get('host'), proto) ??
      resolveTrustedRequestOrigin(requestHeaders.get('x-forwarded-host'), proto)
    );
  } catch {
    // Outside a Next.js request context (build/SSG/unit tests).
    return null;
  }
}

async function candidateAssetOrigins(): Promise<string[]> {
  const raw = [
    await currentRequestOrigin(),
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.OPEN_NEXT_ORIGIN,
    FACILITY_INFO.primaryDomain,
  ];
  const seen = new Set<string>();
  for (const candidate of raw) {
    const trimmed = candidate?.trim().replace(/\/$/, '');
    if (trimmed && /^https?:\/\//i.test(trimmed)) seen.add(trimmed);
  }
  return [...seen];
}

/**
 * Fallback loader for static JSON assets under `public/` when local disk access is unavailable
 * (Cloudflare/Wix Workers). Callers must read their own literal `path.join(process.cwd(), ...)`
 * path first so Turbopack traces only that file's JSON asset.
 */
export async function fetchStaticJsonFallback<T>(assetPath: string, logTag: string): Promise<T | null> {
  const normalizedPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;

  const assets = getCloudflareAssetsBinding();
  if (assets) {
    try {
      const res = await assets.fetch(`https://assets.local${normalizedPath}`);
      if (res.ok) return (await res.json()) as T;
      await cancelResponseBody(res);
      console.warn(`[${logTag}] Cloudflare ASSETS returned HTTP ${res.status} for ${normalizedPath}`);
    } catch (error) {
      console.warn(
        `[${logTag}] Cloudflare ASSETS read failed for ${normalizedPath}:`,
        error instanceof Error ? error.message : 'unknown'
      );
    }
  }

  // Try trusted current request origin first (Wix preview/staging hosts serve new assets
  // before DNS cutover to primaryDomain), then configured env origins. Omit `cache: 'force-cache'`
  // because Cloudflare workerd rejects unsupported RequestInit cache modes and callers cache in-isolate.
  for (const origin of await candidateAssetOrigins()) {
    try {
      const res = await fetch(`${origin}${normalizedPath}`, {
        redirect: 'error',
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) return (await res.json()) as T;
      await cancelResponseBody(res);
      console.warn(`[${logTag}] HTTP asset fallback returned HTTP ${res.status} for ${origin}${normalizedPath}`);
    } catch (error) {
      console.warn(
        `[${logTag}] HTTP asset fallback failed for ${origin}${normalizedPath}:`,
        error instanceof Error ? error.message : 'unknown'
      );
    }
  }

  return null;
}

interface StaticJsonAssetRequest {
  key: string;
  diskPath: string;
  assetPath: string;
}

interface StaticJsonAssetCache<T> {
  load(request: StaticJsonAssetRequest): Promise<T | null>;
  loadSync(key: string, diskPath: string): T | null;
  clear(): void;
}

/**
 * Plain-value per-isolate cache for static JSON assets under `public/`.
 * Never stores `fetch()` Promises (`workerd` forbids sharing request-scoped I/O across requests).
 * Callers pass literal `path.join(process.cwd(), ...)` paths so Turbopack traces only that asset.
 */
export function createStaticJsonAssetCache<T>(logTag: string): StaticJsonAssetCache<T> {
  const cache = new Map<string, T>();
  return {
    async load({ key, diskPath, assetPath }): Promise<T | null> {
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      try {
        const parsed = JSON.parse(await readFile(diskPath, 'utf8')) as T;
        cache.set(key, parsed);
        return parsed;
      } catch {
        // Worker runtime without local public/ filesystem access: fall through to ASSETS or HTTP.
      }
      const fallback = await fetchStaticJsonFallback<T>(assetPath, logTag);
      if (fallback !== null) {
        cache.set(key, fallback);
        return fallback;
      }
      return null;
    },
    loadSync(key: string, diskPath: string): T | null {
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      try {
        const parsed = JSON.parse(readFileSync(diskPath, 'utf8')) as T;
        cache.set(key, parsed);
        return parsed;
      } catch {
        return null;
      }
    },
    clear(): void {
      cache.clear();
    },
  };
}

/** Loads a localized static asset with `requested -> 'en' -> 'he'` fallback, throwing when all three fail. */
export async function loadWithLocaleFallback<T>(
  language: string,
  load: (lang: string) => Promise<T | null>,
  errorMessage: string
): Promise<T> {
  const direct = await load(language);
  if (direct !== null) return direct;
  if (language !== 'en') {
    const enFallback = await load('en');
    if (enFallback !== null) return enFallback;
  }
  if (language !== 'he') {
    const heFallback = await load('he');
    if (heFallback !== null) return heFallback;
  }
  throw new Error(errorMessage);
}
