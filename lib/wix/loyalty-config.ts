/**
 * Feature-flag and webhook/cron configuration for SimDream Crew Club's live Wix Loyalty V2 integration.
 *
 * Intentionally free of `server-only` and `birthday-pricing-config` imports so both
 * CLI readiness checks and Next.js routes can read the config without interfering with
 * Turbopack's birthday server chunk sharing (`tests/unit/worker-bundle-rules.test.ts`).
 *
 * Fail-closed: stays `false` / `null` until explicitly configured in the server environment.
 */

export const WIX_LOYALTY_ENABLED_ENV = 'WIX_LOYALTY_ENABLED';
export const WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV = 'WIX_LOYALTY_WEBHOOK_PUBLIC_KEY';
export const WIX_LOYALTY_WEBHOOK_APP_ID_ENV = 'WIX_LOYALTY_WEBHOOK_APP_ID';
export const WIX_LOYALTY_CRON_SECRET_ENV = 'WIX_LOYALTY_CRON_SECRET';
export const WIX_LOYALTY_REFERRAL_SECRET_ENV = 'WIX_LOYALTY_REFERRAL_SECRET';

const FALLBACK_WEBHOOK_PUBLIC_KEY_ENV = 'WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY';
const FALLBACK_WEBHOOK_APP_ID_ENV = 'WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID';
const FALLBACK_REFERRAL_SECRET_ENV = 'WIX_BIRTHDAY_CLAIM_SECRET';
const FALLBACK_CLAIM_FIELD_ID_ENV = 'WIX_BIRTHDAY_CLAIM_FIELD_ID';
const MINIMUM_CRON_SECRET_BYTES = 32;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface WixLoyaltyWebhookConfig {
  appId: string;
  publicKey: string;
}

function readTrimmedEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value || null;
}

export function isWixLoyaltyFlagEnabled(): boolean {
  return process.env[WIX_LOYALTY_ENABLED_ENV]?.trim().toLowerCase() === 'true';
}

/**
 * Returns RS256 verification settings for Wix Loyalty order webhooks, falling back to
 * the Wix pricing-provider app credentials when dedicated loyalty webhook env vars are unset.
 * Fail-closed: requires a valid UUID app ID and a PEM public key.
 */
export function getWixLoyaltyWebhookConfig(): WixLoyaltyWebhookConfig | null {
  const appId = readTrimmedEnv(WIX_LOYALTY_WEBHOOK_APP_ID_ENV) ?? readTrimmedEnv(FALLBACK_WEBHOOK_APP_ID_ENV);
  const publicKey =
    readTrimmedEnv(WIX_LOYALTY_WEBHOOK_PUBLIC_KEY_ENV) ?? readTrimmedEnv(FALLBACK_WEBHOOK_PUBLIC_KEY_ENV);
  if (!appId || !publicKey) return null;
  if (!UUID_PATTERN.test(appId) || !publicKey.includes('BEGIN PUBLIC KEY')) return null;
  return { appId, publicKey };
}

/**
 * Returns the shared Bearer secret authenticating scheduled loyalty maintenance jobs
 * (hold reconciliation, referral settlement). Fail-closed if shorter than 32 UTF-8 bytes.
 */
export function getWixLoyaltyCronSecret(): string | null {
  const secret = readTrimmedEnv(WIX_LOYALTY_CRON_SECRET_ENV);
  if (!secret) return null;
  return new TextEncoder().encode(secret).byteLength >= MINIMUM_CRON_SECRET_BYTES ? secret : null;
}

/**
 * Returns the HMAC-SHA-256 signing secret for Wingman referral codes, falling back to
 * `WIX_BIRTHDAY_CLAIM_SECRET` when unset. Fail-closed if shorter than 32 UTF-8 bytes.
 */
export function getWixLoyaltyReferralSecret(): string | null {
  const secret = readTrimmedEnv(WIX_LOYALTY_REFERRAL_SECRET_ENV) ?? readTrimmedEnv(FALLBACK_REFERRAL_SECRET_ENV);
  if (!secret) return null;
  return new TextEncoder().encode(secret).byteLength >= MINIMUM_CRON_SECRET_BYTES ? secret : null;
}

/**
 * Returns the HMAC-SHA-256 secret authenticating Wix CLI Custom App order webhooks
 * (`WIX_BIRTHDAY_CLAIM_SECRET`), independent of `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED`.
 * Fail-closed if unset or shorter than 32 UTF-8 bytes.
 */
export function getWixLoyaltyCliWebhookSecret(): string | null {
  const secret = readTrimmedEnv(FALLBACK_REFERRAL_SECRET_ENV);
  if (!secret) return null;
  return new TextEncoder().encode(secret).byteLength >= MINIMUM_CRON_SECRET_BYTES ? secret : null;
}

/**
 * Returns the custom booking additional-field ID carrying signed promotion claims
 * (`WIX_BIRTHDAY_CLAIM_FIELD_ID`), independent of `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED`.
 */
export function getWixLoyaltyClaimFieldId(): string | undefined {
  return readTrimmedEnv(FALLBACK_CLAIM_FIELD_ID_ENV) ?? undefined;
}
