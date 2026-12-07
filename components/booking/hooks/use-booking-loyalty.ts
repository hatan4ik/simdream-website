'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FlightSlot } from '@/types';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';
import {
  requestWixLoyaltyPricingClaim,
  type WixBirthdayClaimPilot,
  type WixLoyaltyPricingClaimResult,
} from '@/lib/booking/client';
import {
  calculateFlightCreditsEarn,
  calculateMaxRedeemableIls,
  isCrewClubOffPeakDeparture,
  REDEEM_MIN_ILS,
  type CrewRankId,
} from '@/lib/loyalty/loyalty-rules';
import { getCrewClubMemberCopy } from '@/lib/loyalty/member-copy';
import { useServerLoyaltyEnabled } from '../ServerIsraelToday';

export interface UseBookingLoyaltyArgs {
  packageId: string;
  flightDate: string;
  selectedSlot: FlightSlot | null;
  tierPriceIls: number;
  paidDurationMinutes: number;
  canUseWixNativeCheckout: boolean;
  isWixSubscriptionRedemption: boolean;
  birthdayDiscountApplied: boolean;
  hasCouponApplied: boolean;
  isNoiseFreeBooking: boolean;
}

interface MemberLoyaltySnapshot {
  balanceIls: number;
  rankId: CrewRankId;
  withinCurrencyWindow: boolean;
}

const DEFAULT_SNAPSHOT: MemberLoyaltySnapshot = { balanceIls: 0, rankId: 'cadet', withinCurrencyWindow: false };

function parseSnapshot(data: unknown): MemberLoyaltySnapshot {
  if (!data || typeof data !== 'object' || (data as { enabled?: unknown }).enabled !== true) return DEFAULT_SNAPSHOT;
  const parsed = data as { balanceIls?: unknown; rank?: { id?: unknown }; withinCurrencyWindow?: unknown };
  const rankId = parsed.rank?.id;
  return {
    balanceIls:
      typeof parsed.balanceIls === 'number' && Number.isFinite(parsed.balanceIls)
        ? Math.max(0, Math.floor(parsed.balanceIls))
        : 0,
    rankId:
      rankId === 'cadet' || rankId === 'first_officer' || rankId === 'captain' || rankId === 'fleet_captain'
        ? rankId
        : 'cadet',
    withinCurrencyWindow: parsed.withinCurrencyWindow === true,
  };
}

export function useBookingLoyalty(args: UseBookingLoyaltyArgs) {
  const {
    packageId,
    flightDate,
    selectedSlot,
    tierPriceIls,
    paidDurationMinutes,
    canUseWixNativeCheckout,
    isWixSubscriptionRedemption,
    birthdayDiscountApplied,
    hasCouponApplied,
    isNoiseFreeBooking,
  } = args;

  const serverLoyaltyEnabled = useServerLoyaltyEnabled();
  const { user } = useAuth();
  const { language } = useLanguage();
  const copy = getCrewClubMemberCopy(language).booking;

  const loyaltyEnabled = serverLoyaltyEnabled === true && canUseWixNativeCheckout && !isWixSubscriptionRedemption;
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<MemberLoyaltySnapshot>(DEFAULT_SNAPSHOT);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    if (!loyaltyEnabled || !user) {
      setSnapshot(DEFAULT_SNAPSHOT);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);

    void (async () => {
      try {
        const headers: Record<string, string> = {};
        const { isWixBrowserClientConfigured, getWixMemberAccessToken } = await import('@/lib/wix/member-client');
        if (isWixBrowserClientConfigured()) {
          const token = await getWixMemberAccessToken();
          if (token) headers.Authorization = `Bearer ${token}`;
        }
        const response = await fetch('/api/loyalty/account', { headers, cache: 'no-store' });
        const data: unknown = await response.json().catch(() => null);
        if (active) setSnapshot(response.ok ? parseSnapshot(data) : DEFAULT_SNAPSHOT);
      } catch {
        if (active) setSnapshot(DEFAULT_SNAPSHOT);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => { active = false; };
  }, [loyaltyEnabled, user?.id]);

  const isOffPeak = loyaltyEnabled && selectedSlot ? isCrewClubOffPeakDeparture(flightDate, selectedSlot.startTime) : false;
  const blockedByOtherOffer = loyaltyEnabled && (birthdayDiscountApplied || hasCouponApplied || isWixSubscriptionRedemption);
  const maxRedeemableIls = loyaltyEnabled
    ? calculateMaxRedeemableIls({ subtotalIls: tierPriceIls, availableBalanceIls: snapshot.balanceIls, isOffPeak, packageId, hasOtherOfferApplied: blockedByOtherOffer })
    : 0;

  useEffect(() => {
    if (!loyaltyEnabled || blockedByOtherOffer || maxRedeemableIls === 0) setApplied(false);
  }, [loyaltyEnabled, blockedByOtherOffer, maxRedeemableIls]);

  const effectiveApplied = loyaltyEnabled && applied && !blockedByOtherOffer && maxRedeemableIls > 0;
  const discountIls = effectiveApplied ? maxRedeemableIls : 0;
  const estimatedEarnIls = loyaltyEnabled
    ? calculateFlightCreditsEarn({
        packageId,
        paidDurationMinutes,
        rankId: snapshot.rankId,
        withinCurrencyWindow: snapshot.withinCurrencyWindow,
        hasAnyDiscountApplied: blockedByOtherOffer || discountIls > 0,
      })
    : 0;

  const toggleApplied = useCallback(() => {
    if (!loyaltyEnabled || blockedByOtherOffer || maxRedeemableIls === 0) return;
    setApplied((prev) => !prev);
  }, [loyaltyEnabled, blockedByOtherOffer, maxRedeemableIls]);

  const createWixLoyaltyPricingClaim = useCallback(
    async (pilot: WixBirthdayClaimPilot): Promise<WixLoyaltyPricingClaimResult | null> => {
      if (!effectiveApplied || discountIls < REDEEM_MIN_ILS || !selectedSlot) return null;
      const { isWixBrowserClientConfigured, getWixMemberAccessToken } = await import('@/lib/wix/member-client');
      const accessToken = isWixBrowserClientConfigured() ? await getWixMemberAccessToken() : null;
      if (!accessToken) throw new Error(copy.claimError);
      return requestWixLoyaltyPricingClaim(
        { packageId, flightDate, startTime: selectedSlot.startTime, redeemIls: discountIls, pilotEmail: pilot.email, pilotPhone: pilot.phone },
        accessToken,
        copy.claimError
      );
    },
    [effectiveApplied, discountIls, selectedSlot, packageId, flightDate, copy.claimError]
  );

  return {
    enabled: loyaltyEnabled,
    loading: loyaltyEnabled && loading,
    signedIn: loyaltyEnabled && Boolean(user),
    isNoiseFreeBooking,
    balanceIls: loyaltyEnabled ? snapshot.balanceIls : 0,
    maxRedeemableIls,
    applied: effectiveApplied,
    discountIls,
    estimatedEarnIls,
    isOffPeak,
    blockedByOtherOffer,
    toggleApplied,
    createWixLoyaltyPricingClaim,
  };
}

export type BookingLoyalty = ReturnType<typeof useBookingLoyalty>;
