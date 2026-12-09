import { FACILITY_INFO } from '@/lib/config/facility-info';
import { cancelResponseBody } from '@/lib/http/timeouts';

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

  try {
    const res = await fetch(`${publicAssetsOrigin()}${normalizedPath}`, {
      cache: 'force-cache',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      await cancelResponseBody(res);
      console.warn(`[${logTag}] HTTP asset fallback returned HTTP ${res.status} for ${normalizedPath}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (error) {
    console.warn(
      `[${logTag}] HTTP asset fallback failed for ${normalizedPath}:`,
      error instanceof Error ? error.message : 'unknown'
    );
    return null;
  }
}
