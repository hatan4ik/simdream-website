import 'server-only';

import { cancelResponseBody } from '@/lib/http/timeouts';
import { escapeHtml, type SendgridMailAttachment } from '@/lib/sendgrid-transport';
import { buildBoardingPassEmailHtml, type SplitBoardingPassEmailInput } from './gift-certificate-email-html';

type GiftCertPdfProvider = 'cloudflare' | 'pdfshift' | 'browserless';

// Shared budget leaves plenty of headroom under Wix's 8 s order-webhook forwarder timeout.
const PDF_TOTAL_BUDGET_MS = 2_500;
const MIN_PROVIDER_ATTEMPT_MS = 800;
const MIN_PDF_BYTES = 500;
// Cap at 2.5 MB to avoid ~40 MB+ base64/JSON memory spikes inside Cloudflare Workers (`workerd`).
const MAX_PDF_BYTES = 2_500_000;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // `%PDF-`
const DEFAULT_BROWSERLESS_BASE_URL = 'https://production-sfo.browserless.io';

interface ResolvedPdfConfig {
  provider: GiftCertPdfProvider;
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

/** Resolves all configured HTML-to-PDF providers in priority order (`cloudflare` → `pdfshift` → `browserless`), or just the explicit override. */
function resolveGiftCertPdfProviders(): GiftCertPdfProvider[] {
  const explicit = process.env.GIFT_CERT_PDF_PROVIDER?.trim().toLowerCase();
  const hasCloudflare = Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_API_TOKEN?.trim()
  );
  const hasPdfShift = Boolean(process.env.PDFSHIFT_API_KEY?.trim());
  const hasBrowserless = Boolean(process.env.BROWSERLESS_API_KEY?.trim());

  if (explicit === 'cloudflare') return hasCloudflare ? ['cloudflare'] : [];
  if (explicit === 'pdfshift') return hasPdfShift ? ['pdfshift'] : [];
  if (explicit === 'browserless') return hasBrowserless ? ['browserless'] : [];

  const providers: GiftCertPdfProvider[] = [];
  if (hasCloudflare) providers.push('cloudflare');
  if (hasPdfShift) providers.push('pdfshift');
  if (hasBrowserless) providers.push('browserless');
  return providers;
}

/** Resolves the primary configured HTML-to-PDF provider from server-only env vars, or null when unconfigured. */
export function resolveGiftCertPdfProvider(): GiftCertPdfProvider | null {
  return resolveGiftCertPdfProviders()[0] ?? null;
}

export function isGiftCertificatePdfConfigured(): boolean {
  return resolveGiftCertPdfProvider() !== null;
}

function buildProviderRequest(provider: GiftCertPdfProvider, html: string): ResolvedPdfConfig {
  const pdfOptions = {
    format: 'A4',
    landscape: true,
    printBackground: true,
    margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
  };

  if (provider === 'cloudflare') {
    const accountId = encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID!.trim());
    const token = process.env.CLOUDFLARE_API_TOKEN!.trim();
    return {
      provider,
      url: `https://api.cloudflare.com/client/v4/accounts/${accountId}/browser-rendering/pdf`,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      // Cloudflare Browser Rendering strictly requires lowercase `"a4"`.
      body: { html, pdfOptions: { ...pdfOptions, format: 'a4' } },
    };
  }

  if (provider === 'pdfshift') {
    const apiKey = process.env.PDFSHIFT_API_KEY!.trim();
    const basicAuth = btoa(`api:${apiKey}`);
    return {
      provider,
      url: 'https://api.pdfshift.io/v3/convert/pdf',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: {
        source: html,
        landscape: true,
        format: 'A4',
        use_print: true,
        margin: '12mm',
      },
    };
  }

  const baseUrl = (process.env.BROWSERLESS_BASE_URL?.trim() || DEFAULT_BROWSERLESS_BASE_URL).replace(/\/+$/, '');
  const token = encodeURIComponent(process.env.BROWSERLESS_API_KEY!.trim());
  return {
    provider,
    url: `${baseUrl}/pdf?token=${token}`,
    headers: { 'Content-Type': 'application/json' },
    body: { html, options: pdfOptions },
  };
}

/**
 * Pure Web-API base64 encoder safe for Cloudflare `workerd` (no Node `Buffer` dependency).
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/** Validates PDF magic bytes (`%PDF-`) and Wix Email Transmission attachment bounds. */
export function isValidPdfBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < MIN_PDF_BYTES || bytes.byteLength > MAX_PDF_BYTES) return false;
  return PDF_MAGIC.every((magic, index) => bytes[index] === magic);
}

/**
 * Wraps the shared split-card Boarding Pass HTML (with embedded data-URI QR and buyer's
 * personal message) in a print-ready A4 landscape HTML document supporting all 7 locales
 * (Hebrew/Arabic RTL, connected Arabic shaping, Russian Cyrillic).
 */
export function buildGiftCertificatePdfHtml(
  input: Omit<SplitBoardingPassEmailInput, 'inlineQrDataUrl' | 'hideEmailActions'> & {
    qrPngBase64: string;
    disclosureHtml?: string;
  }
): string {
  const { copy } = input;
  const passMarkup = buildBoardingPassEmailHtml({
    ...input,
    inlineQrDataUrl: `data:image/png;base64,${input.qrPngBase64}`,
    hideEmailActions: true,
  });
  const title = escapeHtml(`${copy.headingPrefix} ${input.packageTitle}`);
  const footer = escapeHtml(copy.venueFooter);
  const disclosureBlock = input.disclosureHtml
    ? `<div style="margin-top:10px;max-width:680px;margin-left:auto;margin-right:auto">${input.disclosureHtml}</div>`
    : '';

  return [
    '<!DOCTYPE html>',
    `<html lang="${escapeHtml(copy.locale)}" dir="${copy.dir}">`,
    '<head>',
    '<meta charset="utf-8" />',
    `<title>${title}</title>`,
    '<link rel="preconnect" href="https://fonts.googleapis.com" />',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;600;700;800;900&family=Noto+Sans+Arabic:wght@400;600;700;800&display=swap" />',
    '<style>',
    '@page { size: A4 landscape; margin: 10mm; }',
    '* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }',
    'html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #f8fafc; color: #0f172a; font-family: "Heebo", "Noto Sans Arabic", "Segoe UI", Arial, sans-serif; }',
    '.sheet { width: 100%; min-height: 186mm; display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 6mm 8mm; page-break-inside: avoid; break-inside: avoid; }',
    '.card { width: 100%; max-width: 960px; zoom: 1.32; }',
    '.card > div { max-width: 100% !important; font-family: inherit !important; }',
    '.footer { margin-top: 14px; font-size: 11px; color: #475569; text-align: center; letter-spacing: 0.01em; }',
    '</style>',
    '</head>',
    '<body>',
    '<div class="sheet">',
    `<div class="card">${passMarkup}</div>`,
    `<div class="footer">${footer}</div>`,
    disclosureBlock,
    '</div>',
    '</body>',
    '</html>',
  ].join('');
}

async function readBoundedPdfBytes(response: Response): Promise<Uint8Array | null> {
  const declaredLen = Number(response.headers.get('content-length') ?? NaN);
  if (Number.isFinite(declaredLen) && declaredLen > MAX_PDF_BYTES) {
    await cancelResponseBody(response);
    return null;
  }
  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes.byteLength <= MAX_PDF_BYTES ? bytes : null;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PDF_BYTES) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Renders arbitrary print-ready HTML as a verified A4-landscape PDF attachment using the
 * configured provider failover chain (`cloudflare` → `pdfshift` → `browserless`).
 * Best-effort: returns `null` when unconfigured, timed out, or invalid so email delivery
 * never aborts due to Wix's all-or-nothing attachment rule.
 */
export async function renderHtmlToPdfAttachment(
  html: string,
  filename: string,
  deadlineAtMsOverride?: number
): Promise<SendgridMailAttachment | null> {
  const providers = resolveGiftCertPdfProviders();
  if (providers.length === 0) return null;

  const deadlineAtMs = deadlineAtMsOverride ?? Date.now() + PDF_TOTAL_BUDGET_MS;
  for (const provider of providers) {
    const remainingMs = deadlineAtMs - Date.now();
    if (remainingMs < MIN_PROVIDER_ATTEMPT_MS) break;
    const request = buildProviderRequest(provider, html);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), remainingMs);

    try {
      const response = await fetch(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify(request.body),
        signal: controller.signal,
      });
      if (!response.ok) {
        await cancelResponseBody(response);
        console.error('Gift certificate PDF render failed', { provider, status: response.status });
        continue;
      }

      const bytes = await readBoundedPdfBytes(response);
      if (!bytes || !isValidPdfBytes(bytes)) {
        console.error('Gift certificate PDF validation failed', { provider, size: bytes?.byteLength ?? -1 });
        continue;
      }

      return {
        content: uint8ArrayToBase64(bytes),
        filename,
        type: 'application/pdf',
        disposition: 'attachment',
      };
    } catch (error) {
      console.error('Gift certificate PDF render error', {
        provider,
        error: error instanceof Error ? error.name : 'unknown',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }
  return null;
}

/**
 * Renders the Gift Certificate Boarding Pass as a verified PDF attachment for Wix Email
 * Transmission V1. Never logs raw PDF bytes, coupon codes, personal messages, or recipient emails.
 */
export async function renderGiftCertificatePdfAttachment(
  input: Omit<SplitBoardingPassEmailInput, 'inlineQrDataUrl' | 'hideEmailActions'> & {
    qrPngBase64: string;
    disclosureHtml?: string;
  },
  deadlineAtMsOverride?: number
): Promise<SendgridMailAttachment | null> {
  if (resolveGiftCertPdfProviders().length === 0) return null;
  return renderHtmlToPdfAttachment(
    buildGiftCertificatePdfHtml(input),
    `SimDream-Gift-Certificate-${Math.round(input.durationMinutes)}m.pdf`,
    deadlineAtMsOverride
  );
}
