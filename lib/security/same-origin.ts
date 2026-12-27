import 'server-only';

import { NextResponse } from 'next/server';
import { hasUsableValue } from '@/lib/config/server-env';
import { NO_STORE } from '@/lib/http/read-json-body';

const WIX_HOST_SUFFIX = '.wix-site-host.com';
const WIX_PREVIEW_PREFIX = /^[a-z0-9]{4,16}$/;

/**
 * Wix Managed Hosting deploys immutable previews on `https://<previewId>-<site>.wix-site-host.com`
 * while its edge proxy (`Pepyaka`) rewrites `Host` / `X-Forwarded-Host` / `request.url` to the
 * canonical `<site>.wix-site-host.com` host. Accepting ONLY a single-label alphanumeric preview
 * prefix of a receiving `.wix-site-host.com` origin keeps CSRF isolation per Wix site while
 * letting preview deployments run same-origin POSTs.
 */
function isWixPreviewOfReceivingOrigin(origins: Set<string>, candidate: URL): boolean {
  if (candidate.protocol !== 'https:' || candidate.port !== '') return false;
  const candidateHost = candidate.hostname.toLowerCase();
  if (!candidateHost.endsWith(WIX_HOST_SUFFIX)) return false;
  for (const raw of origins) {
    let base: URL;
    try {
      base = new URL(raw);
    } catch {
      continue;
    }
    if (base.protocol !== 'https:' || base.port !== '') continue;
    const baseHost = base.hostname.toLowerCase();
    if (!baseHost.endsWith(WIX_HOST_SUFFIX)) continue;
    const expectedSuffix = `-${baseHost}`;
    if (!candidateHost.endsWith(expectedSuffix)) continue;
    const prefix = candidateHost.slice(0, candidateHost.length - expectedSuffix.length);
    if (WIX_PREVIEW_PREFIX.test(prefix)) return true;
  }
  return false;
}

function addReceivingOrigin(origins: Set<string>, candidate: URL, allowTlsUpgrade: boolean): void {
  origins.add(candidate.origin);
  // Behind a TLS-terminating reverse proxy (e.g. Wix Managed Hosting) that forwards public HTTPS
  // traffic to the app over internal HTTP without `X-Forwarded-Proto: https`, browsers send
  // `Origin: https://<host>` while `request.url` and `Host` carry `http://` on the default port.
  // Upgrading the same standard-port host to HTTPS never widens cross-site trust and never
  // allows an HTTPS-to-HTTP downgrade.
  if (allowTlsUpgrade && candidate.protocol === 'http:' && candidate.port === '') {
    try {
      origins.add(new URL(`https://${candidate.hostname}`).origin);
    } catch {
      // Unparseable hostname adds no origin.
    }
  }
}

/**
 * Origins this deployment answers on. request.url alone is not enough: next start reports it as
 * localhost even when the browser connected to 127.0.0.1 or a real hostname, so the Host the
 * browser actually used (or the proxy's X-Forwarded-Host) and the configured public URL count too.
 * A cross-site page cannot forge Host or Origin, and setting X-Forwarded-Host would need a CORS
 * preflight that is never granted.
 */
function receivingOrigins(request: Request): Set<string> {
  const requestUrl = new URL(request.url);
  // Only allow the one-way standard-port http→https upgrade when the runtime itself received the
  // request over internal HTTP (e.g. behind Wix's TLS-terminating edge proxy). An already-HTTPS
  // request never upgrades a conflicting `x-forwarded-proto: http` header.
  const receivedOverInternalHttp = requestUrl.protocol === 'http:';
  const origins = new Set<string>();
  addReceivingOrigin(origins, requestUrl, receivedOverInternalHttp);
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (hasUsableValue(configured)) {
    try {
      origins.add(new URL(configured).origin);
    } catch {
      // A malformed configured URL adds no origin.
    }
  }
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host')?.split(',')[0]?.trim();
  const protocol = (request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || requestUrl.protocol.replace(':', '')).toLowerCase();
  // A bare host[:port] only: userinfo or a path would let URL parsing yield a different origin.
  if (host && /^[A-Za-z0-9.\-[\]:]+$/.test(host) && (protocol === 'http' || protocol === 'https')) {
    try {
      // Browsers serialise Origin canonically (lowercase host, no default port); proxies may not.
      addReceivingOrigin(origins, new URL(`${protocol}://${host}`), receivedOverInternalHttp);
    } catch {
      // An unparseable host adds no origin.
    }
  }
  return origins;
}

/**
 * True when `origin` (an Origin header value) is one this deployment answers on; false for any
 * other origin and for one that does not parse ("null", "not a url"). Shared with the admin guard.
 */
export function isReceivingOrigin(request: Request, origin: string): boolean {
  try {
    const parsed = new URL(origin);
    const origins = receivingOrigins(request);
    if (origins.has(parsed.origin)) return true;
    // Preview-prefix relaxation only applies to browser same-origin requests whose Host was
    // rewritten by Wix's edge; cross-subdomain (`same-site`) requests from an older preview
    // must never bypass CSRF checks against the canonical origin or admin routes.
    return request.headers.get('sec-fetch-site') === 'same-origin' && isWixPreviewOfReceivingOrigin(origins, parsed);
  } catch {
    return false;
  }
}

/**
 * The 403 to send when a public POST comes from another site, or `null` to carry on. A browser
 * always sends Origin on a cross-site POST; a script without one (curl) is not a CSRF vector.
 */
export function rejectCrossOrigin(request: Request): NextResponse | null {
  const denied = () => NextResponse.json({ error: 'Cross-origin requests are not allowed.' }, { status: 403, headers: NO_STORE });
  if (request.headers.get('sec-fetch-site') === 'cross-site') return denied();
  const origin = request.headers.get('origin');
  if (!origin) return null;
  return isReceivingOrigin(request, origin) ? null : denied();
}
