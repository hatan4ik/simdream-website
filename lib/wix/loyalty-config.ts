/**
 * Feature-flag configuration for SimDream Crew Club's live Wix Loyalty V2 integration.
 *
 * Intentionally free of `server-only` and `birthday-pricing-config` imports so both
 * CLI readiness checks and Next.js routes can read the flag without interfering with
 * Turbopack's birthday server chunk sharing (`tests/unit/worker-bundle-rules.test.ts`).
 *
 * Fail-closed: stays `false` until Wix Loyalty is installed/activated on the Wix site
 * and `WIX_LOYALTY_ENABLED=true` is explicitly configured in the server environment.
 */

export const WIX_LOYALTY_ENABLED_ENV = 'WIX_LOYALTY_ENABLED';
export const WIX_LOYALTY_PROGRAM_ID_ENV = 'WIX_LOYALTY_PROGRAM_ID';

export function isWixLoyaltyFlagEnabled(): boolean {
  return process.env[WIX_LOYALTY_ENABLED_ENV]?.trim().toLowerCase() === 'true';
}

export function getWixLoyaltyProgramId(): string | null {
  const value = process.env[WIX_LOYALTY_PROGRAM_ID_ENV]?.trim();
  return value || null;
}
