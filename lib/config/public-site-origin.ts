import { FACILITY_INFO } from './facility-info';

const ALLOWED_PROD_HOSTS = new Set(['simdream.co.il', 'www.simdream.co.il']);
const ALLOWED_WIX_PREVIEW_HOST_RE = /^(?:[a-z0-9-]+-)?headless-ciwstxzqhgf-hatan4ik-1408\.wix-site-host\.com$/i;

function normalizeAllowedOrigin(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    const hostname = parsed.hostname.toLowerCase();
    if (ALLOWED_PROD_HOSTS.has(hostname) || ALLOWED_WIX_PREVIEW_HOST_RE.test(hostname)) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical public HTTPS site origin for transactional email links, QR codes,
 * and printable pass routes — zero code edits required when failing over Staging to Production.
 *
 * Precedence:
 * 1. Explicit allowlisted `NEXT_PUBLIC_APP_URL` (overrides Wix internal forwarder host if set on prod).
 * 2. Allowlisted `requestOrigin` (`new URL(request.url).origin` — automatically resolves to Staging today
 *    and `www.simdream.co.il` after DNS cutover even with env unset).
 * 3. `FACILITY_INFO.primaryDomain` (`https://www.simdream.co.il`).
 */
export function resolvePublicSiteOrigin(requestOrigin?: string | null): string {
  return (
    normalizeAllowedOrigin(process.env.NEXT_PUBLIC_APP_URL) ??
    normalizeAllowedOrigin(requestOrigin) ??
    FACILITY_INFO.primaryDomain
  );
}

/** Returns bare display host (e.g. `simdream.co.il` or staging host) without protocol or `www.`. */
export function formatDisplayHost(origin: string): string {
  try {
    return new URL(origin).host.replace(/^www\./i, '');
  } catch {
    return 'simdream.co.il';
  }
}
