import type { CaptureConfig } from '@keploy/capture-sdk';

export const KEPLOY_INGEST_ENDPOINT = 'https://api.keploy.io/ui/v1/ingest';
export const KEPLOY_INGEST_ORIGIN = 'https://api.keploy.io';

const ALLOWED_EXACT_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const ALLOWED_STAGING_SUFFIXES = ['.wix-site-host.com', '.vercel.app'] as const;

/**
 * Only permit Keploy UI session capture on local development or staging/preview
 * origins — never on the production `simdream.co.il` domain.
 */
export function isAllowedKeployHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  if (!normalized) return false;
  if (ALLOWED_EXACT_HOSTS.has(normalized)) return true;
  return ALLOWED_STAGING_SUFFIXES.some(
    (suffix) => normalized.endsWith(suffix) && normalized.length > suffix.length
  );
}

/** True when an uncommitted Keploy UI ingest key is configured in the environment. */
export function isKeployCaptureEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(env.NEXT_PUBLIC_KEPLOY_INGEST_KEY?.trim());
}

/**
 * Build the `@keploy/capture-sdk` configuration with client-side field masking
 * and PII redaction for SimDream's booking, voucher, and member flows.
 */
export function buildKeployCaptureConfig(apiKey: string): CaptureConfig {
  return {
    endpoint: KEPLOY_INGEST_ENDPOINT,
    apiKey: apiKey.trim(),
    privacyMode: 'balanced',
    honorPrivacySignals: true,
    privacy: {
      blockSelectors: ['[data-keploy-block]', '[data-admin-credentials]'],
      sensitiveHeaders: ['x-admin-token', 'x-wix-client-id'],
      piiPatterns: [
        { name: 'simdream-voucher-code', pattern: /SD-VOUCH-[A-Z0-9-]+/i },
        { name: 'email-address', pattern: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
        { name: 'israeli-phone', pattern: /(?:\+972|0)5\d[- ]?\d{3}[- ]?\d{4}/ },
      ],
    },
  };
}
