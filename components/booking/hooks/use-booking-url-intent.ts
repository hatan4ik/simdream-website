'use client';

import { useMemo } from 'react';
import {
  ADVENTURES_META,
  WORLD_ROUTES_META,
  type AdventureMeta,
  type ExperiencesNamespaceCopy,
  type WorldRouteMeta,
} from '@/lib/data/experience-routes-meta';
import {
  isWixSubscriptionRequested,
  mergeRequestedAddonIds,
  requestedPackageSlug,
  type SearchParamsReader,
} from '@/lib/booking/client';
import { useLanguage } from '@/lib/i18n/language-context';
import { useOptionalNamespaceCopy } from '@/lib/i18n/use-namespace-copy';

export interface BookingAdventureIntent extends AdventureMeta {
  /** Localized adventure title once the active locale JSON resolves. */
  title?: string;
}

export interface BookingUrlIntent {
  /** A World Trio sold as an add-on (`?route=`), preselecting its add-on. */
  selectedRoute: WorldRouteMeta | undefined;
  /** An on-request World Trio (`?route=`) that a captain confirms before the visit. */
  requestedRoute: WorldRouteMeta | undefined;
  /** A scenario Flight Adventure (`?adventure=`) carried into the matching package. */
  selectedAdventure: BookingAdventureIntent | undefined;
  /** Active-locale `experiences` namespace copy fetched only when `?route=` or `?adventure=` is present. */
  experiencesCopy: ExperiencesNamespaceCopy | null;
  /** `?addons=` plus the selected route's add-on, each once. Customer intent only. */
  requestedAddonIds: string[];
  /** `?package=` slug (aliases resolved), or the default package. */
  defaultPackageSlug: string;
  /** `?voucher=` code to prefill. */
  initialVoucherCode: string;
  /** `?subscription=wix` asks for a Wix subscription redemption. */
  wixSubscriptionRequested: boolean;
}

/** Reads the `/book` query string. Every value is intent; the server validates IDs and prices. */
export function useBookingUrlIntent(searchParams: SearchParamsReader): BookingUrlIntent {
  const { language } = useLanguage();
  const routeParam = searchParams.get('route') ?? '';
  const adventureParam = searchParams.get('adventure') ?? '';

  const selectedRoute = useMemo(
    () => (routeParam ? WORLD_ROUTES_META.find((route) => route.id === routeParam) : undefined),
    [routeParam]
  );
  const requestedRoute = selectedRoute && !selectedRoute.addonId ? selectedRoute : undefined;
  const selectedAdventureMeta = useMemo(
    () => (adventureParam ? ADVENTURES_META.find((adventure) => adventure.id === adventureParam) : undefined),
    [adventureParam]
  );

  // Fetch ONLY the active locale's JSON (`/data/i18n/ns/experiences/<lang>.json`) when a route or adventure is present.
  const hasCatalogIntent = Boolean(selectedRoute || selectedAdventureMeta);
  const experiencesCopy = useOptionalNamespaceCopy('experiences', language, hasCatalogIntent);

  const selectedAdventure = useMemo<BookingAdventureIntent | undefined>(() => {
    if (!selectedAdventureMeta) return undefined;
    const title = experiencesCopy?.adventures[selectedAdventureMeta.id]?.title;
    return title ? { ...selectedAdventureMeta, title } : selectedAdventureMeta;
  }, [selectedAdventureMeta, experiencesCopy]);

  const addonsParam = searchParams.get('addons');
  const requestedAddonIds = useMemo(
    () => mergeRequestedAddonIds(addonsParam, selectedRoute?.addonId),
    [addonsParam, selectedRoute?.addonId]
  );

  return {
    selectedRoute,
    requestedRoute,
    selectedAdventure,
    experiencesCopy,
    requestedAddonIds,
    defaultPackageSlug: requestedPackageSlug(searchParams),
    initialVoucherCode: searchParams.get('voucher') || searchParams.get('code') || '',
    wixSubscriptionRequested: isWixSubscriptionRequested(searchParams),
  };
}
