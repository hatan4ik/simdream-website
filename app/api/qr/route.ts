import { NextRequest, NextResponse } from 'next/server';
import { resolvePublicSiteOrigin } from '@/lib/config/public-site-origin';
import { isSecondaryWixLanguage, localizeInternalHref } from '@/lib/i18n/locale-routing';
import { encodeQrPngBase64 } from '@/lib/qr';

export const dynamic = 'force-dynamic';

const VALID_CERT_CODE_RE = /^SDGC-(?:30|45|60|90|120)-[A-Z0-9]{8}$/;

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Stateless PNG QR endpoint strictly locked to issued `SDGC-*` Flight Gift Certificate codes
 * (never an arbitrary-URL relay). Allows Wix native Email Transmission V1 and Gmail to render
 * a real crisp scannable QR image inline without relying on unsupported CID attachments.
 */
export function GET(request: NextRequest): NextResponse {
  const rawCode = request.nextUrl.searchParams.get('code')?.trim().toUpperCase() ?? '';
  if (!VALID_CERT_CODE_RE.test(rawCode)) {
    return NextResponse.json(
      { error: 'Invalid certificate code.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // Prefer `locale` over `lang` because Wix Edge intercepts `?lang=` with a 301 redirect.
  const rawLang = (request.nextUrl.searchParams.get('locale') ?? request.nextUrl.searchParams.get('lang'))?.trim().toLowerCase();
  const language = isSecondaryWixLanguage(rawLang) ? rawLang : 'he';
  const siteOrigin = resolvePublicSiteOrigin(request.nextUrl.origin);
  const qrUrl = `${siteOrigin}${localizeInternalHref(`/r/${encodeURIComponent(rawCode)}`, language)}`;
  const pngBase64 = encodeQrPngBase64(qrUrl, { scale: 6, quietZone: 3 });
  const pngBytes = base64ToUint8Array(pngBase64);

  return new NextResponse(pngBytes.slice().buffer, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'private, max-age=3600',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
