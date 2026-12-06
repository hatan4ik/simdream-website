import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import packageJson from './package.json';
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
    // Wix media host that serves every blog cover in public/data/blog-posts.json (the 39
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
    `connect-src 'self'${development ? ' ws: wss:' : ''} https://www.wixapis.com https://edge.wixapis.com${keployEnabled ? ` ${KEPLOY_INGEST_ORIGIN}` : ''}`,
    ...(keployEnabled ? ["worker-src 'self' blob:"] : []),
    'frame-src https://www.google.com https://maps.google.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  return directives.join('; ');
}

function isWixHostedPreviewHost(host: string | null): boolean {
  return Boolean(host && host.split(':', 1)[0].toLowerCase().endsWith('.wix-site-host.com'));
}

function applyContentSecurityPolicy(response: NextResponse, nonce: string, noIndexPreview: boolean): NextResponse {
  response.headers.set('Content-Security-Policy', createContentSecurityPolicy(nonce));
  if (noIndexPreview) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    response.headers.set('X-SimDream-Release', `v${packageJson.version}`);
  }
  return response;
}

// Next.js 16 proxy enforcing a strict per-request CSP and Wix Multilingual
// secondary locale rewrites (`/en/...`, `/fr/...`) via `x-simdream-locale`.
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  const noIndexPreview = isWixHostedPreviewHost(request.headers.get('host'));

  const language = languageFromLocalePathname(request.nextUrl.pathname);
  const resolvedPathname = language ? stripLocalePrefix(request.nextUrl.pathname) : request.nextUrl.pathname;
  // Never rewrite locale-prefixed API paths (e.g. /en/api/*) onto /api/*, and return JSON 404
  // instead of falling through to an unprotected HTML 404 page.
  if (language && (resolvedPathname === '/api' || resolvedPathname.startsWith('/api/'))) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  if (language) {
    requestHeaders.set(REQUEST_LANGUAGE_HEADER, language);
    requestHeaders.set(INTERNAL_LOCALE_MARK_HEADER, PROXY_INSTANCE_LOCALE_MARK);
  } else if (requestHeaders.get(INTERNAL_LOCALE_MARK_HEADER) !== PROXY_INSTANCE_LOCALE_MARK) {
    requestHeaders.delete(REQUEST_LANGUAGE_HEADER);
    requestHeaders.delete(INTERNAL_LOCALE_MARK_HEADER);
  }

  if (!language) {
    return applyContentSecurityPolicy(NextResponse.next({ request: { headers: requestHeaders } }), nonce, noIndexPreview);
  }

  const destination = request.nextUrl.clone();
  destination.pathname = resolvedPathname;
  return applyContentSecurityPolicy(
    NextResponse.rewrite(destination, { request: { headers: requestHeaders } }),
    nonce,
    noIndexPreview
  );
}

export const config = {
  matcher: [
    {
      source: '/((?!api(?:/|$)|_next/static|_next/image|favicon.ico).*)',
    },
  ],
};
