'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Adventure, EXPERIENCE_ROUTES_COPY, WorldRoute } from '@/lib/data/experience-routes';
import {
  isWixSubscriptionRequested,
  mergeRequestedAddonIds,
  requestedPackageSlug,
  type SearchParamsReader,
} from '@/lib/booking/client';

export type ExperienceRoutesCopyMap = typeof EXPERIENCE_ROUTES_COPY;

export interface BookingUrlIntent {
  /** A World Trio sold as an add-on (`?route=`), preselecting its add-on. */
  selectedRoute: WorldRoute | undefined;
  /** An on-request World Trio (`?route=`) that a captain confirms before the visit. */
  requestedRoute: WorldRoute | undefined;
  /** A scenario Flight Adventure (`?adventure=`) carried into the matching package. */
  selectedAdventure: Adventure | undefined;
  /** Route/adventure UI copy resolved alongside the lazy experience-routes module. */
  routesCopy?: ExperienceRoutesCopyMap;
  /** `?addons=` plus the selected route's add-on, each once. Customer intent only. */
  requestedAddonIds: string[];
  /** `?package=` slug (aliases resolved), or the default package. */
  defaultPackageSlug: string;
  /** `?voucher=` code to prefill. */
  initialVoucherCode: string;
  /** `?subscription=wix` asks for a Wix subscription redemption. */
  wixSubscriptionRequested: boolean;
}

interface ResolvedRouteCatalogIntent {
  key: string;
  selectedRoute: WorldRoute | undefined;
  requestedRoute: WorldRoute | undefined;
  selectedAdventure: Adventure | undefined;
  routesCopy: ExperienceRoutesCopyMap | undefined;
}

const EMPTY_CATALOG_INTENT: ResolvedRouteCatalogIntent = {
  key: '',
  selectedRoute: undefined,
  requestedRoute: undefined,
  selectedAdventure: undefined,
  routesCopy: undefined,
};

/** Reads the `/book` query string. Every value is intent; the server validates IDs and prices. */
export function useBookingUrlIntent(searchParams: SearchParamsReader): BookingUrlIntent {
  const routeParam = searchParams.get('route') ?? '';
  const adventureParam = searchParams.get('adventure') ?? '';
  const catalogKey = routeParam || adventureParam ? `${routeParam}|${adventureParam}` : '';

  const [catalogIntent, setCatalogIntent] = useState<ResolvedRouteCatalogIntent>(EMPTY_CATALOG_INTENT);

  // Lazy-load the ~163 KB experience-routes catalog only when `?route=` or `?adventure=` is present.
  useEffect(() => {
    if (!catalogKey) {
      setCatalogIntent(EMPTY_CATALOG_INTENT);
      return;
    }
    let cancelled = false;
    void import('@/lib/data/experience-routes').then((mod) => {
      if (cancelled) return;
      setCatalogIntent({
        key: catalogKey,
        selectedRoute: routeParam ? mod.WORLD_ROUTES.find((route) => route.id === routeParam) : undefined,
        requestedRoute: routeParam ? mod.findOnRequestWorldRoute(routeParam) : undefined,
        selectedAdventure: adventureParam
          ? mod.ADVENTURES.find((adventure) => adventure.id === adventureParam)
          : undefined,
        routesCopy: mod.EXPERIENCE_ROUTES_COPY,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [catalogKey, routeParam, adventureParam]);

  const activeCatalogIntent = catalogIntent.key === catalogKey ? catalogIntent : EMPTY_CATALOG_INTENT;

  const requestedAddonIds = useMemo(
    () => mergeRequestedAddonIds(searchParams.get('addons'), activeCatalogIntent.selectedRoute?.addonId),
    [searchParams, activeCatalogIntent.selectedRoute]
  );

  return {
    selectedRoute: activeCatalogIntent.selectedRoute,
    requestedRoute: activeCatalogIntent.requestedRoute,
    selectedAdventure: activeCatalogIntent.selectedAdventure,
    routesCopy: activeCatalogIntent.routesCopy,
    requestedAddonIds,
    defaultPackageSlug: requestedPackageSlug(searchParams),
    initialVoucherCode: searchParams.get('voucher') || '',
    wixSubscriptionRequested: isWixSubscriptionRequested(searchParams),
  };
}
