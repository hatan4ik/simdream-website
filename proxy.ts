import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin-guard';
import { languageFromLocalePathname, stripLocalePrefix } from '@/lib/i18n/locale-routing';
import { KEPLOY_INGEST_ORIGIN, isKeployCaptureEnabled } from '@/lib/testing/keploy-capture';

const REQUEST_LANGUAGE_HEADER = 'x-simdream-locale';
const INTERNAL_LOCALE_MARK_HEADER = 'x-simdream-locale-mark';
// Process-scoped random mark: lets Next.js's post-rewrite internal proxy pass keep
// the locale set on pass 1 while still stripping any client-forged header.
const PROXY_INSTANCE_LOCALE_MARK = crypto.randomUUID();

function createContentSecurityPolicy(nonce: string): string {
  const development = process.env.NODE_ENV === 'development';
  const keployEnabled = isKeployCaptureEnabled();
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    // React and the existing utility-first UI render style attributes. Unlike script-src,
    // style-src 'unsafe-inline' does not permit JavaScript execution in modern browsers.
    "style-src 'self' 'unsafe-inline'",
    // Google Maps author photos on reviews (Places policy asks for the avatar), and the
    // Wix media host that serves every blog cover in lib/data/blog-posts.json (the 39
    // migrated articles). tests/unit/seo-integrity.test.ts keeps the two lists in step.
    "img-src 'self' data: blob: https://lh3.googleusercontent.com https://static.wixstatic.com",
    // Approved short-form marketing clips use Wix's dedicated video CDN. Keep this
    // narrower than a generic media wildcard so the registry and CSP agree.
    "media-src 'self' https://video.wixstatic.com",
    "font-src 'self' data:",
    // The browser-side Wix Headless client mints its anonymous visitor token
    // and calls Bookings/Cart V2 at www.wixapis.com, while @wix/members calls
    // edge.wixapis.com for the signed-in member profile. Keep both explicit instead
    // of allowing a broad third-party wildcard. Keploy ingest is added only when
    // NEXT_PUBLIC_KEPLOY_INGEST_KEY is explicitly configured for local/staging QA.
    `connect-src 'self'${development ? ' ws: wss:' : ''} https://*.supabase.co wss://*.supabase.co https://www.wixapis.com https://edge.wixapis.com${keployEnabled ? ` ${KEPLOY_INGEST_ORIGIN}` : ''}`,
    ...(keployEnabled ? ["worker-src 'self' blob:"] : []),
    'frame-src https://www.google.com https://maps.google.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com",
    "frame-ancestors 'none'",
  ];
  return directives.join('; ');
}

function applyContentSecurityPolicy(response: NextResponse, nonce: string): NextResponse {
  response.headers.set('Content-Security-Policy', createContentSecurityPolicy(nonce));
  return response;
}

/**
 * Match the admin route family without treating look-alikes such as `/admin;x`
 * as a protected route. Decode once first because path encodings otherwise let
 * a genuine `/admin` request fall through the proxy matcher.
 */
function isAdminRoute(pathname: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // A malformed encoding cannot be a valid application route.
    return false;
  }

  return (
    decoded === '/admin' ||
    decoded.startsWith('/admin/') ||
    decoded === '/admin.rsc' ||
    /^\/_next\/data\/[^/]+\/admin\.json$/.test(decoded)
  );
}

// Next.js 16 proxy guard for the admin shell and a strict per-request CSP. Wix
// Multilingual secondary locales (`/en/...`, `/fr/...`) are internally rewritten
// to the shared route tree while the locale travels as a request header.
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);

  const language = languageFromLocalePathname(request.nextUrl.pathname);
  const resolvedPathname = language ? stripLocalePrefix(request.nextUrl.pathname) : request.nextUrl.pathname;
  if (language) {
    requestHeaders.set(REQUEST_LANGUAGE_HEADER, language);
    requestHeaders.set(INTERNAL_LOCALE_MARK_HEADER, PROXY_INSTANCE_LOCALE_MARK);
  } else if (requestHeaders.get(INTERNAL_LOCALE_MARK_HEADER) !== PROXY_INSTANCE_LOCALE_MARK) {
    requestHeaders.delete(REQUEST_LANGUAGE_HEADER);
    requestHeaders.delete(INTERNAL_LOCALE_MARK_HEADER);
  }

  if (isAdminRoute(resolvedPathname)) {
    const denied = await requireAdmin(request);
    if (denied) return applyContentSecurityPolicy(denied, nonce);
  }

  if (!language) {
    return applyContentSecurityPolicy(NextResponse.next({ request: { headers: requestHeaders } }), nonce);
  }

  const destination = request.nextUrl.clone();
  destination.pathname = resolvedPathname;
  return applyContentSecurityPolicy(
    NextResponse.rewrite(destination, { request: { headers: requestHeaders } }),
    nonce
  );
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico).*)',
    },
  ],
};
