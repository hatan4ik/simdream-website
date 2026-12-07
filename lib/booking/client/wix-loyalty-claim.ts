import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import type { OffPeakUpgradeId } from '@/lib/loyalty/loyalty-rules';
import { isWixBirthdayClaimEmail, WixBirthdayClaimContactError } from './wix-birthday-claim';

export interface WixLoyaltyClaimRequestInput {
  packageId: string;
  flightDate: string;
  startTime: string;
  redeemIls?: number;
  upgradeId?: OffPeakUpgradeId;
  selectedAddonIds?: readonly string[];
  pilotEmail: string;
  pilotPhone?: string;
}

export interface WixLoyaltyPricingClaimResult {
  fieldId: string;
  token: string;
  discountIls: number;
  creditsChargedIls?: number;
  upgradeId?: OffPeakUpgradeId;
  remainingBalanceIls?: number;
}

/**
 * In-memory reuse window for server-signed loyalty claims (never stored in localStorage or URL).
 * Prevents duplicate Wix Loyalty V2 point holds when a pilot edits notes or retries checkout
 * with the same slot, redemption/upgrade, add-ons, and contact within 5 minutes.
 */
export const LOYALTY_CLAIM_REUSE_MS = 5 * 60 * 1000;

interface CachedLoyaltyClaim {
  requestedAt: number;
  claim: Promise<WixLoyaltyPricingClaimResult | null>;
}

const claimCache = new Map<string, CachedLoyaltyClaim>();

/** Clears the in-memory loyalty claim cache (primarily for deterministic unit tests). */
export function clearWixLoyaltyClaimCache(): void {
  claimCache.clear();
}

function buildLoyaltyClaimCacheKey(
  input: WixLoyaltyClaimRequestInput,
  normalizedEmail: string,
  phone: string
): string {
  const sortedAddonIds = [...(input.selectedAddonIds ?? [])].sort().join(',');
  return [
    input.packageId,
    input.flightDate,
    input.startTime,
    input.upgradeId ?? '',
    input.redeemIls ?? '',
    sortedAddonIds,
    normalizedEmail,
    phone,
  ].join('\u001f');
}

async function fetchLoyaltyPricingClaim(
  input: WixLoyaltyClaimRequestInput,
  normalizedEmail: string,
  phone: string,
  accessToken: string,
  fallbackError: string
): Promise<WixLoyaltyPricingClaimResult | null> {
  const response = await fetch('/api/wix/loyalty/claim', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      packageId: input.packageId,
      flightDate: input.flightDate,
      startTime: input.startTime,
      ...(input.upgradeId
        ? {
            upgradeId: input.upgradeId,
            ...(input.selectedAddonIds ? { selectedAddonIds: input.selectedAddonIds } : {}),
          }
        : { redeemIls: input.redeemIls }),
      email: normalizedEmail,
      ...(phone ? { phone } : {}),
    }),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== 'object') {
    throw new Error(fallbackError);
  }
  const parsed = data as {
    applied?: unknown;
    fieldId?: unknown;
    token?: unknown;
    discountIls?: unknown;
    creditsChargedIls?: unknown;
    upgradeId?: unknown;
    remainingBalanceIls?: unknown;
  };
  if (parsed.applied === false) {
    return null;
  }
  if (
    parsed.applied === true &&
    typeof parsed.fieldId === 'string' &&
    typeof parsed.token === 'string' &&
    typeof parsed.discountIls === 'number'
  ) {
    return {
      fieldId: parsed.fieldId,
      token: parsed.token,
      discountIls: parsed.discountIls,
      ...(typeof parsed.creditsChargedIls === 'number' ? { creditsChargedIls: parsed.creditsChargedIls } : {}),
      ...(parsed.upgradeId === 'extra_jumpseat' ||
      parsed.upgradeId === 'offpeak_plus_30m' ||
      parsed.upgradeId === 'offpeak_module'
        ? { upgradeId: parsed.upgradeId }
        : {}),
      ...(typeof parsed.remainingBalanceIls === 'number' ? { remainingBalanceIls: parsed.remainingBalanceIls } : {}),
    };
  }
  throw new Error(fallbackError);
}

/**
 * Browser side of `POST /api/wix/loyalty/claim`. Exchanges a signed-in member's requested
 * whole-shekel Flight Credits offset or eligible Off-Peak Cockpit Upgrade for a short-lived
 * server-signed Wix Bookings pricing claim bound to the pilot's contact and chosen slot.
 */
export function requestWixLoyaltyPricingClaim(
  input: WixLoyaltyClaimRequestInput,
  accessToken: string,
  fallbackError: string
): Promise<WixLoyaltyPricingClaimResult | null> {
  if (!isWixBirthdayClaimEmail(input.pilotEmail)) {
    return Promise.reject(new WixBirthdayClaimContactError());
  }
  const normalizedEmail = normalizeMemberEmail(input.pilotEmail);
  const phone = input.pilotPhone?.trim() ?? '';
  const cacheKey = buildLoyaltyClaimCacheKey(input, normalizedEmail, phone);
  const now = Date.now();

  const existing = claimCache.get(cacheKey);
  if (existing && now - existing.requestedAt < LOYALTY_CLAIM_REUSE_MS) {
    return existing.claim;
  }

  for (const [key, cached] of claimCache.entries()) {
    if (now - cached.requestedAt >= LOYALTY_CLAIM_REUSE_MS) {
      claimCache.delete(key);
    }
  }

  const claim = fetchLoyaltyPricingClaim(input, normalizedEmail, phone, accessToken, fallbackError).then(
    (result) => {
      if (result === null && claimCache.get(cacheKey) === entry) {
        claimCache.delete(cacheKey);
      }
      return result;
    },
    (error) => {
      if (claimCache.get(cacheKey) === entry) {
        claimCache.delete(cacheKey);
      }
      throw error;
    }
  );
  const entry: CachedLoyaltyClaim = { requestedAt: now, claim };
  claimCache.set(cacheKey, entry);
  return claim;
}
