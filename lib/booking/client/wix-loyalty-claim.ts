import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import type { OffPeakUpgradeId } from '@/lib/loyalty/loyalty-rules';
import { isWixBirthdayClaimEmail, WixBirthdayClaimContactError } from './wix-birthday-claim';

export interface WixLoyaltyClaimRequestInput {
  packageId: string;
  flightDate: string;
  startTime: string;
  redeemIls?: number;
  upgradeId?: OffPeakUpgradeId;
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
 * Browser side of `POST /api/wix/loyalty/claim`. Exchanges a signed-in member's requested
 * whole-shekel Flight Credits offset or eligible Off-Peak Cockpit Upgrade for a short-lived
 * server-signed Wix Bookings pricing claim bound to the pilot's contact and chosen slot.
 */
export async function requestWixLoyaltyPricingClaim(
  input: WixLoyaltyClaimRequestInput,
  accessToken: string,
  fallbackError: string
): Promise<WixLoyaltyPricingClaimResult | null> {
  if (!isWixBirthdayClaimEmail(input.pilotEmail)) {
    throw new WixBirthdayClaimContactError();
  }
  const phone = input.pilotPhone?.trim();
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
      ...(input.upgradeId ? { upgradeId: input.upgradeId } : { redeemIls: input.redeemIls }),
      email: normalizeMemberEmail(input.pilotEmail),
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
