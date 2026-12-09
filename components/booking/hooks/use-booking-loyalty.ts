'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  isEligibleLoyaltyPackage,
  isUpgradeEligibleForSelection,
  OFFPEAK_UPGRADES,
  REDEEM_MIN_ILS,
  type CrewRankId,
  type OffPeakUpgradeId,
  type OffPeakUpgradeSpec,
} from '@/lib/loyalty/loyalty-rules';
import { loadCrewClubMemberCopy } from '@/lib/loyalty/load-member-copy';
import { CREW_CLUB_MEMBER_COPY_EN } from '@/lib/loyalty/member-copy/en';
import { getWixMemberAuthHeaders, getWixMemberBearerToken } from '@/lib/wix/member-auth-headers';
import { useServerLoyaltyEnabled } from '../ServerIsraelToday';

export interface UseBookingLoyaltyArgs {
  packageId: string;
  flightDate: string;
  selectedSlot: FlightSlot | null;
  tierPriceIls: number;
  canUseWixNativeCheckout: boolean;
  isWixSubscriptionRedemption: boolean;
  birthdayDiscountApplied: boolean;
  hasCouponApplied: boolean;
  isNoiseFreeBooking: boolean;
  selectedAddonIds?: readonly string[];
}

interface MemberLoyaltySnapshot {
  balanceIls: number;
  rankId: CrewRankId;
  withinCurrencyWindow: boolean;
}

const DEFAULT_SNAPSHOT: MemberLoyaltySnapshot = { balanceIls: 0, rankId: 'cadet', withinCurrencyWindow: false };
const LOYALTY_CLAIM_CACHE_TTL_MS = 9 * 60 * 1000;

interface CachedLoyaltyClaim {
  key: string;
  claim: WixLoyaltyPricingClaimResult;
  expiresAtMs: number;
}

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
    canUseWixNativeCheckout,
    isWixSubscriptionRedemption,
    birthdayDiscountApplied,
    hasCouponApplied,
    isNoiseFreeBooking,
    selectedAddonIds,
  } = args;

  const serverLoyaltyEnabled = useServerLoyaltyEnabled();
  const { user } = useAuth();
  const { language } = useLanguage();

  const loyaltyEnabled = serverLoyaltyEnabled === true && canUseWixNativeCheckout && !isWixSubscriptionRedemption;
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<MemberLoyaltySnapshot>(DEFAULT_SNAPSHOT);
  const [applied, setApplied] = useState(false);
  const [selectedUpgradeId, setSelectedUpgradeId] = useState<OffPeakUpgradeId | null>(null);
  const claimCacheRef = useRef<CachedLoyaltyClaim | null>(null);

  useEffect(() => {
    claimCacheRef.current = null;
  }, [user?.id]);

  useEffect(() => {
    if (!loyaltyEnabled || !user) {
      setSnapshot(DEFAULT_SNAPSHOT);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setLoading(true);

    void (async () => {
      try {
        const headers = await getWixMemberAuthHeaders();
        if (!active) return;
        const response = await fetch('/api/loyalty/account', {
          headers,
          cache: 'no-store',
          signal: controller.signal,
        });
        const data: unknown = await response.json().catch(() => null);
        if (active) setSnapshot(response.ok ? parseSnapshot(data) : DEFAULT_SNAPSHOT);
      } catch {
        if (active && !controller.signal.aborted) setSnapshot(DEFAULT_SNAPSHOT);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [loyaltyEnabled, user?.id]);

  const isOffPeak = loyaltyEnabled && selectedSlot ? isCrewClubOffPeakDeparture(flightDate, selectedSlot.startTime) : false;
  const blockedByOtherOffer = loyaltyEnabled && (birthdayDiscountApplied || hasCouponApplied || isWixSubscriptionRedemption);
  const maxRedeemableIls = loyaltyEnabled
    ? calculateMaxRedeemableIls({ subtotalIls: tierPriceIls, availableBalanceIls: snapshot.balanceIls, isOffPeak, packageId, hasOtherOfferApplied: blockedByOtherOffer })
    : 0;

  const availableUpgrades: OffPeakUpgradeSpec[] = useMemo(() => {
    if (!loyaltyEnabled || !isEligibleLoyaltyPackage(packageId)) return [];
    return OFFPEAK_UPGRADES.filter(
      (upgrade) =>
        snapshot.balanceIls >= upgrade.creditsCostIls &&
        isUpgradeEligibleForSelection({
          upgradeId: upgrade.id,
          packageId,
          isOffPeak,
          selectedAddonIds,
        })
    );
  }, [loyaltyEnabled, packageId, snapshot.balanceIls, isOffPeak, selectedAddonIds]);

  const selectedUpgrade = useMemo(() => {
    if (!loyaltyEnabled || blockedByOtherOffer || !selectedUpgradeId) return null;
    return availableUpgrades.find((upgrade) => upgrade.id === selectedUpgradeId) ?? null;
  }, [loyaltyEnabled, blockedByOtherOffer, selectedUpgradeId, availableUpgrades]);

  useEffect(() => {
    if (!loyaltyEnabled || blockedByOtherOffer || maxRedeemableIls === 0) setApplied(false);
  }, [loyaltyEnabled, blockedByOtherOffer, maxRedeemableIls]);

  useEffect(() => {
    if (selectedUpgradeId && !selectedUpgrade) setSelectedUpgradeId(null);
  }, [selectedUpgradeId, selectedUpgrade]);

  const effectiveApplied = loyaltyEnabled && applied && !selectedUpgrade && !blockedByOtherOffer && maxRedeemableIls > 0;

  useEffect(() => {
    if (!loyaltyEnabled || (!effectiveApplied && !selectedUpgrade)) {
      claimCacheRef.current = null;
    }
  }, [loyaltyEnabled, effectiveApplied, selectedUpgrade]);
  const discountIls = selectedUpgrade ? selectedUpgrade.retailValueMinIls : effectiveApplied ? maxRedeemableIls : 0;
  const estimatedEarnIls = loyaltyEnabled
    ? calculateFlightCreditsEarn({
        packageId,
        paidAmountIls: tierPriceIls,
        rankId: snapshot.rankId,
        withinCurrencyWindow: snapshot.withinCurrencyWindow,
        hasAnyDiscountApplied: blockedByOtherOffer || discountIls > 0,
      })
    : 0;

  const toggleApplied = useCallback(() => {
    if (!loyaltyEnabled || blockedByOtherOffer || maxRedeemableIls === 0) return;
    setSelectedUpgradeId(null);
    setApplied((prev) => !prev);
  }, [loyaltyEnabled, blockedByOtherOffer, maxRedeemableIls]);

  const selectUpgrade = useCallback(
    (id: OffPeakUpgradeId | null) => {
      if (id === null) {
        setSelectedUpgradeId(null);
        return;
      }
      if (!loyaltyEnabled || blockedByOtherOffer) return;
      if (!availableUpgrades.some((upgrade) => upgrade.id === id)) return;
      setApplied(false);
      setSelectedUpgradeId((prev) => (prev === id ? null : id));
    },
    [loyaltyEnabled, blockedByOtherOffer, availableUpgrades]
  );

  const createWixLoyaltyPricingClaim = useCallback(
    async (pilot: WixBirthdayClaimPilot): Promise<WixLoyaltyPricingClaimResult | null> => {
      if (!selectedSlot) return null;
      if (!selectedUpgrade && (!effectiveApplied || discountIls < REDEEM_MIN_ILS)) return null;
      const addonKey = selectedAddonIds ? [...selectedAddonIds].sort().join(',') : '';
      const cacheKey = `${packageId}|${flightDate}|${selectedSlot.startTime}|${selectedUpgrade?.id ?? ''}|${discountIls}|${pilot.email.trim().toLowerCase()}|${pilot.phone.trim()}|${addonKey}`;
      const cached = claimCacheRef.current;
      if (cached && cached.key === cacheKey && cached.expiresAtMs > Date.now()) {
        return cached.claim;
      }
      const claimError = (await loadCrewClubMemberCopy(language).catch(() => CREW_CLUB_MEMBER_COPY_EN)).booking.claimError;
      const accessToken = await getWixMemberBearerToken();
      if (!accessToken) throw new Error(claimError);
      const claim = await requestWixLoyaltyPricingClaim(
        selectedUpgrade
          ? {
              packageId,
              flightDate,
              startTime: selectedSlot.startTime,
              upgradeId: selectedUpgrade.id,
              ...(selectedAddonIds ? { selectedAddonIds } : {}),
              pilotEmail: pilot.email,
              pilotPhone: pilot.phone,
            }
          : { packageId, flightDate, startTime: selectedSlot.startTime, redeemIls: discountIls, pilotEmail: pilot.email, pilotPhone: pilot.phone },
        accessToken,
        claimError
      );
      if (claim) {
        claimCacheRef.current = { key: cacheKey, claim, expiresAtMs: Date.now() + LOYALTY_CLAIM_CACHE_TTL_MS };
      }
      return claim;
    },
    [selectedSlot, selectedUpgrade, effectiveApplied, discountIls, packageId, flightDate, selectedAddonIds, language]
  );

  return {
    enabled: loyaltyEnabled,
    loading: loyaltyEnabled && loading,
    signedIn: loyaltyEnabled && Boolean(user),
    isNoiseFreeBooking,
    balanceIls: loyaltyEnabled ? snapshot.balanceIls : 0,
    maxRedeemableIls,
    applied: effectiveApplied,
    selectedUpgradeId: selectedUpgrade?.id ?? null,
    availableUpgrades,
    discountIls,
    estimatedEarnIls,
    isOffPeak,
    blockedByOtherOffer,
    toggleApplied,
    selectUpgrade,
    createWixLoyaltyPricingClaim,
  };
}

export type BookingLoyalty = ReturnType<typeof useBookingLoyalty>;
