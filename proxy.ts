import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import packageJson from './package.json';
import { languageFromLocalePathname, stripLocalePrefix } from '@/lib/i18n/locale-routing';

const REQUEST_LANGUAGE_HEADER = 'x-simdream-locale';
const REQUEST_PATHNAME_HEADER = 'x-simdream-pathname';
const INTERNAL_LOCALE_MARK_HEADER = 'x-simdream-locale-mark';
const BLOG_POST_LOCALE_RE = /^\/post\/(en|ru|fr|ar|es|de)(?:\/|$)/i;
// Process-scoped random mark (lazily initialized on first request for Cloudflare workerd
// global-scope compliance): lets Next.js's post-rewrite internal proxy pass keep the locale
// set on pass 1 while still stripping any client-forged header.
let proxyInstanceLocaleMark: string | null = null;
function getLocaleMark(): string {
  return (proxyInstanceLocaleMark ??= crypto.randomUUID());
}

function blogPostLanguageFromPathname(pathname: string): string | null {
  const match = BLOG_POST_LOCALE_RE.exec(pathname);
  return match ? match[1]!.toLowerCase() : null;
}

function createContentSecurityPolicy(nonce: string): string {
  const development = process.env.NODE_ENV === 'development';
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    // React and the existing utility-first UI render style attributes. Unlike script-src,
    // style-src 'unsafe-inline' does not permit JavaScript execution in modern browsers.
    "style-src 'self' 'unsafe-inline'",
    // Google Maps author photos on reviews (Places policy asks for the avatar), and the
    // Wix media host that serves every blog cover in public/data/blog-posts.json (the 41
    // migrated articles). tests/unit/seo-integrity.test.ts keeps the two lists in step.
    "img-src 'self' data: blob: https://lh3.googleusercontent.com https://static.wixstatic.com",
    // Approved short-form marketing clips use Wix's dedicated video CDN. Keep this
    // narrower than a generic media wildcard so the registry and CSP agree.
    "media-src 'self' https://video.wixstatic.com",
    "font-src 'self' data:",
    // The browser-side Wix Headless client mints its anonymous visitor token
    // and calls Bookings/Cart V2 at www.wixapis.com, while @wix/members calls
    // edge.wixapis.com for the signed-in member profile. Keep both explicit instead
    // of allowing a broad third-party wildcard.
    `connect-src 'self'${development ? ' ws: wss:' : ''} https://www.wixapis.com https://edge.wixapis.com`,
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

function applyContentSecurityPolicy(
  response: NextResponse,
  nonce: string,
  noIndexPreview: boolean,
  isRedeemPath: boolean,
  hasBookCodeParam: boolean
): NextResponse {
  response.headers.set('Content-Security-Policy', createContentSecurityPolicy(nonce));
  response.headers.set('X-SimDream-Release', `v${packageJson.version}`);
  if (noIndexPreview) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }
  if (isRedeemPath || hasBookCodeParam) {
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
  }
  if (isRedeemPath) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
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

  const localeMark = getLocaleMark();
  const prefixLanguage = languageFromLocalePathname(request.nextUrl.pathname);
  const postLanguage = prefixLanguage ? null : blogPostLanguageFromPathname(request.nextUrl.pathname);
  const language = prefixLanguage ?? postLanguage;
  const resolvedPathname = prefixLanguage ? stripLocalePrefix(request.nextUrl.pathname) : request.nextUrl.pathname;
  requestHeaders.set(REQUEST_PATHNAME_HEADER, resolvedPathname);
  // Never rewrite locale-prefixed API paths (e.g. /en/api/*) onto /api/*, and return JSON 404
  // instead of falling through to an unprotected HTML 404 page.
  if (prefixLanguage && (resolvedPathname === '/api' || resolvedPathname.startsWith('/api/'))) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  if (language) {
    requestHeaders.set(REQUEST_LANGUAGE_HEADER, language);
    requestHeaders.set(INTERNAL_LOCALE_MARK_HEADER, localeMark);
  } else if (requestHeaders.get(INTERNAL_LOCALE_MARK_HEADER) !== localeMark) {
    requestHeaders.delete(REQUEST_LANGUAGE_HEADER);
    requestHeaders.delete(INTERNAL_LOCALE_MARK_HEADER);
  }

  const isRedeemPath = resolvedPathname === '/r' || resolvedPathname.startsWith('/r/');
  const hasBookCodeParam = resolvedPathname === '/book' && request.nextUrl.searchParams.has('code');

  if (!prefixLanguage) {
    return applyContentSecurityPolicy(
      NextResponse.next({ request: { headers: requestHeaders } }),
      nonce,
      noIndexPreview,
      isRedeemPath,
      hasBookCodeParam
    );
  }

  const destination = request.nextUrl.clone();
  destination.pathname = resolvedPathname;
  return applyContentSecurityPolicy(
    NextResponse.rewrite(destination, { request: { headers: requestHeaders } }),
    nonce,
    noIndexPreview,
    isRedeemPath,
    hasBookCodeParam
  );
}

export const config = {
  matcher: [
    {
      source: '/((?!api(?:/|$)|_next/static|_next/image|fonts/|favicon.ico).*)',
    },
  ],
};
