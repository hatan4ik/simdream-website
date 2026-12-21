'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FlightAddon, PilotExperienceLevel, SimulatorPackage } from '@/types';
import { MINIMUM_ROUTE_REQUEST_MINUTES, WORLD_ROUTES_META } from '@/lib/data/experience-routes-meta';
import {
  filterAddonsForPackage,
  isAddonAllowedForPackage,
  packageAllowsAddons,
} from '@/lib/scheduler/mission-calculator';
import { isWixSubscriptionBookingPackageId } from '@/lib/wix/subscription-redemption';
import {
  computeRequiredMissionMinutes,
  resolvePackageSlug,
  type SearchParamsReader,
} from '@/lib/booking/client';
import type { BookingUrlIntent } from './use-booking-url-intent';

interface UseBookingSelectionArgs {
  searchParams: SearchParamsReader;
  intent: BookingUrlIntent;
  localizedPackages: SimulatorPackage[];
  localizedAddons: FlightAddon[];
}

/**
 * What is being booked: the package, its category flags (PRO, Fear of Flying, noise-free), the
 * add-ons, and the pilot experience level that is coupled to the package (an ATPL level moves the
 * booking to the PRO 60 tier and back). It owns every rule that keeps those choices consistent.
 */
export function useBookingSelection({ searchParams, intent, localizedPackages, localizedAddons }: UseBookingSelectionArgs) {
  const { defaultPackageSlug, requestedRoute, requestedAddonIds, selectedRoute, selectedAdventure, wixSubscriptionRequested } = intent;
  const preselectedAddonIds = useMemo(
    () => requestedAddonIds.filter((id) => localizedAddons.some((addon) => addon.id === id)),
    [localizedAddons, requestedAddonIds]
  );

  const minMissionMinutes = Math.max(
    requestedRoute ? (requestedRoute.minimumSessionMinutes ?? MINIMUM_ROUTE_REQUEST_MINUTES) : 0,
    selectedAdventure?.minimumSessionMinutes ?? 0
  );

  // Selected package (synced with ?package= query param when coming from Homepage or /experiences).
  // Enforce minMissionMinutes synchronously so 90m on-request routes / adventures never fire an
  // extraneous shorter-duration /api/slots request before the guard effect corrects the package.
  const matchedInitialPackage =
    localizedPackages.find(
      (p) => p.category !== 'corporate' && (p.slug === defaultPackageSlug || p.id === defaultPackageSlug)
    ) ||
    localizedPackages[2] ||
    localizedPackages[0];
  const initialIsNoiseFree =
    !packageAllowsAddons(matchedInitialPackage) ||
    (wixSubscriptionRequested && isWixSubscriptionBookingPackageId(matchedInitialPackage.id));
  const initialPackage =
    minMissionMinutes > 0 && !initialIsNoiseFree && matchedInitialPackage.durationMinutes < minMissionMinutes
      ? localizedPackages.find((p) => p.category === 'recreational' && p.durationMinutes >= minMissionMinutes) ||
        matchedInitialPackage
      : matchedInitialPackage;
  const [selectedPackage, setSelectedPackage] = useState<SimulatorPackage>(initialPackage);
  const requestedPackageSlug = searchParams.get('package');
  const lastAppliedPackageSlugRef = useRef<string | null>(requestedPackageSlug);

  useEffect(() => {
    if (lastAppliedPackageSlugRef.current === requestedPackageSlug) return;
    const previousSlug = lastAppliedPackageSlugRef.current;
    lastAppliedPackageSlugRef.current = requestedPackageSlug;
    if (requestedPackageSlug) {
      const pkgSlug = resolvePackageSlug(requestedPackageSlug);
      const matched = localizedPackages.find(
        (p) => p.category !== 'corporate' && (p.slug === pkgSlug || p.id === requestedPackageSlug)
      );
      if (matched) {
        setSelectedPackage(matched);
      }
    } else if (previousSlug !== null) {
      setSelectedPackage(initialPackage);
    }
  }, [requestedPackageSlug, localizedPackages, initialPackage]);

  const activePackage =
    localizedPackages.find((p) => p.id === selectedPackage.id) || selectedPackage;
  const isWixSubscriptionRedemption = wixSubscriptionRequested && isWixSubscriptionBookingPackageId(activePackage.id);

  // The package category is authoritative (id/slug heuristics misclassified 'pkg-promo-45'
  // as PRO). The server enforces the same noise-free rule through packageAllowsAddons.
  const isProBooking = activePackage.category === 'training';
  const isFearOfFlyingBooking = activePackage.category === 'fear_of_flying';
  const isNoiseFreeBooking = !packageAllowsAddons(activePackage) || isWixSubscriptionRedemption;

  // Scoped packages:
  // - PRO: strictly show the 3 PRO training tiers (60, 90, 120 PRO)
  // - Fear of Flying: strictly show the Fear of Flying course
  // - Recreational: show recreational consumer packages (30m, 45m, 60m, 90m, 120m)
  const scopedPackages = useMemo(() => {
    if (isWixSubscriptionRedemption) return [activePackage];
    if (isProBooking) return localizedPackages.filter((p) => p.category === 'training');
    if (isFearOfFlyingBooking) return localizedPackages.filter((p) => p.category === 'fear_of_flying');
    return localizedPackages.filter(
      (p) =>
        p.category === 'recreational' &&
        (minMissionMinutes === 0 || p.durationMinutes >= minMissionMinutes)
    );
  }, [activePackage, localizedPackages, isWixSubscriptionRedemption, isProBooking, isFearOfFlyingBooking, minMissionMinutes]);

  // An old or hand-edited URL must not leave a custom World Trio or adventure paired with a shorter flight.
  useEffect(() => {
    if (minMissionMinutes === 0 || isNoiseFreeBooking || activePackage.durationMinutes >= minMissionMinutes) return;
    const eligiblePackage = localizedPackages.find(
      (pkg) => pkg.category === 'recreational' && pkg.durationMinutes >= minMissionMinutes
    );
    if (eligiblePackage) setSelectedPackage(eligiblePackage);
  }, [activePackage.durationMinutes, isNoiseFreeBooking, localizedPackages, minMissionMinutes]);

  // Scoped add-ons (strict category isolation):
  // - Subscription redemption or PRO: strictly [] (zero add-ons)
  // - Fear of Flying: ONLY the optional Licensed CBT Therapist add-on (calm 2-step flow)
  // - Recreational: all consumer mission/guest add-ons (never CBT Therapist)
  const scopedAddons = useMemo(() => {
    if (isWixSubscriptionRedemption) return [];
    return localizedAddons.filter((addon) => isAddonAllowedForPackage(addon.id, activePackage));
  }, [activePackage, isWixSubscriptionRedemption, localizedAddons]);

  // Add-ons pre-filtered for the initial package's allowed category set
  const [selectedAddons, setSelectedAddons] = useState<string[]>(() =>
    isWixSubscriptionRedemption ? [] : filterAddonsForPackage(preselectedAddonIds, initialPackage)
  );
  const appliedAddonIntentRef = useRef<string | null>(null);

  // A deep-linked World Trio is an explicit customer choice, not a suggestion
  // that may disappear while the calendar hydrates. Use the whole manifest to
  // select and render only departures that can accommodate the base flight plus
  // every chosen add-on. The server remains the final pricing/capacity authority.
  const requiredMissionMinutes = useMemo(
    () =>
      computeRequiredMissionMinutes(
        activePackage.durationMinutes,
        selectedAddons,
        scopedAddons,
        activePackage.category
      ),
    [activePackage.category, activePackage.durationMinutes, scopedAddons, selectedAddons]
  );

  // Keep a deep link shareable across in-app navigation, but apply a given URL intent only once
  // per active package so a customer may freely remove or alter an add-on afterwards.
  const addonIntentKey = `${activePackage.id}|${requestedAddonIds.join(',')}`;
  useEffect(() => {
    if (appliedAddonIntentRef.current === addonIntentKey) return;
    appliedAddonIntentRef.current = addonIntentKey;
    setSelectedAddons(
      isWixSubscriptionRedemption ? [] : filterAddonsForPackage(preselectedAddonIds, activePackage)
    );
  }, [activePackage, addonIntentKey, isWixSubscriptionRedemption, preselectedAddonIds]);

  const selectedRouteAddon = selectedRoute?.addonId
    ? scopedAddons.find((addon) => addon.id === selectedRoute.addonId)
    : undefined;
  const hasSelectedRouteAddon = Boolean(selectedRouteAddon && selectedAddons.includes(selectedRouteAddon.id));

  useEffect(() => {
    const allowed = isWixSubscriptionRedemption
      ? []
      : filterAddonsForPackage(selectedAddons, activePackage);
    if (allowed.length !== selectedAddons.length) {
      setSelectedAddons(allowed);
    }
  }, [activePackage, isWixSubscriptionRedemption, selectedAddons]);

  const [pickedIncludedRouteId, setPickedIncludedRouteId] = useState<string | null>(
    () => requestedRoute?.id ?? null
  );
  const lastUrlRequestedRouteIdRef = useRef<string | null>(requestedRoute?.id ?? null);
  useEffect(() => {
    const nextUrlId = requestedRoute?.id ?? null;
    if (lastUrlRequestedRouteIdRef.current === nextUrlId) return;
    lastUrlRequestedRouteIdRef.current = nextUrlId;
    setPickedIncludedRouteId(nextUrlId);
  }, [requestedRoute?.id]);

  const activeRequestedRoute = useMemo(() => {
    if (isNoiseFreeBooking || !pickedIncludedRouteId) return undefined;
    return WORLD_ROUTES_META.find((route) => !route.addonId && route.id === pickedIncludedRouteId);
  }, [isNoiseFreeBooking, pickedIncludedRouteId]);

  useEffect(() => {
    if (!activeRequestedRoute || activeRequestedRoute.id === requestedRoute?.id) return;
    const needed = activeRequestedRoute.minimumSessionMinutes ?? MINIMUM_ROUTE_REQUEST_MINUTES;
    const effectiveMinutes = Math.max(activePackage.durationMinutes, requiredMissionMinutes);
    if (effectiveMinutes < needed) {
      setPickedIncludedRouteId(null);
    }
  }, [activePackage.durationMinutes, activeRequestedRoute, requestedRoute?.id, requiredMissionMinutes]);

  const handleSelectIncludedRoute = useCallback((routeId: string | null) => {
    if (!routeId) {
      setPickedIncludedRouteId(null);
      return;
    }
    const valid = WORLD_ROUTES_META.some((route) => !route.addonId && route.id === routeId);
    if (!valid) return;
    setPickedIncludedRouteId((prev) => (prev === routeId ? null : routeId));
  }, []);

  const experienceLevel: PilotExperienceLevel = isProBooking ? 'atpl' : 'beginner';

  const handleSelectPackage = useCallback((nextPackage: SimulatorPackage) => {
    setSelectedPackage(nextPackage);
  }, []);

  return {
    /** The raw selected package; availability is requested for this one. */
    selectedPackage,
    /** The selected package resolved against the current language's catalog. */
    activePackage,
    scopedPackages,
    scopedAddons,
    isProBooking,
    isFearOfFlyingBooking,
    isNoiseFreeBooking,
    isWixSubscriptionRedemption,
    /** The on-request route (from URL or picked in Step 2), absent in noise-free flows. */
    activeRequestedRoute,
    /** Select, toggle, or clear an included on-request World Trio from `/book`. */
    handleSelectIncludedRoute,
    /** The selected scenario adventure, absent in noise-free flows. */
    activeAdventure: isNoiseFreeBooking ? undefined : selectedAdventure,
    selectedAddons,
    setSelectedAddons,
    /** Base flight plus every selected add-on, in minutes. */
    requiredMissionMinutes,
    selectedRouteAddon,
    hasSelectedRouteAddon,
    experienceLevel,
    handleSelectPackage,
  };
}

export type BookingSelection = ReturnType<typeof useBookingSelection>;
