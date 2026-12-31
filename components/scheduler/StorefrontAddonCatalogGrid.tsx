'use client';

import type { ReactNode } from 'react';
import { ExternalLink, Globe } from 'lucide-react';
import { AddonCard } from '@/components/booking/AddonCard';
import type { StorefrontExpressCopy } from '@/components/scheduler/storefront-express-copy';
import { WORLD_TRIO_ADDON_IDS, getWorldRouteByAddonId } from '@/lib/data/experience-routes-meta';
import type { UpgradePromoCopy } from '@/lib/booking/client';
import type { DurationAvailability } from '@/lib/scheduler/availability-view-model';
import { previewAddonUpgrade } from '@/lib/scheduler/mission-upgrade-promo';
import type { FlightAddon, FlightSlot, MissionManifestCalculation, SimulatorPackage } from '@/types';

interface StorefrontAddonCatalogGridProps {
  filteredAddons: FlightAddon[];
  allAddons: FlightAddon[];
  selectedPackage: SimulatorPackage;
  selectedSlot: FlightSlot | null;
  selectedAddons: string[];
  hasSelectedAddons: boolean;
  manifest: MissionManifestCalculation;
  durationAvailability: DurationAvailability;
  expressCopy: StorefrontExpressCopy;
  promoCopy: UpgradePromoCopy;
  worldTrioHeading: string;
  experiencesLabel: string;
  experiencesHref: string;
  opensInNewTabLabel: string;
  getAddonIcon: (addon: FlightAddon) => ReactNode;
  onToggleAddon: (addonId: string) => void;
  onInspectTrio: (addonId: string) => void;
}

/**
 * Splits Express Shop add-ons into two scannable bands: compact cockpit/guest modules
 * (fast 2-second choice) followed by visual World Trio cards with 16:7 scenic approach
 * banners, ICAO chips, and a new-tab link to the full editorial `/experiences` guide.
 */
export function StorefrontAddonCatalogGrid({
  filteredAddons,
  allAddons,
  selectedPackage,
  selectedSlot,
  selectedAddons,
  hasSelectedAddons,
  manifest,
  durationAvailability,
  expressCopy,
  promoCopy,
  worldTrioHeading,
  experiencesLabel,
  experiencesHref,
  opensInNewTabLabel,
  getAddonIcon,
  onToggleAddon,
  onInspectTrio,
}: StorefrontAddonCatalogGridProps) {
  const renderCard = (addon: FlightAddon) => {
    const preview = previewAddonUpgrade({
      pkg: selectedPackage,
      isPrimeTime: selectedSlot?.isPrimeTime,
      selectedAddonIds: selectedAddons,
      candidateAddon: addon,
      availableAddons: allAddons,
      maxSlotMinutes: manifest.maxAvailableMinutes,
      durationAvailability,
    });
    const isBundledInActivePromo = Boolean(
      manifest.upgradePromo?.isPromoActive &&
        manifest.upgradePromo.bundledMissionAddonIds.includes(addon.id)
    );
    const routeMeta = getWorldRouteByAddonId(addon.id);

    return (
      <AddonCard
        variant="storefront"
        key={addon.id}
        addon={addon}
        icon={getAddonIcon(addon)}
        isWorldBundle={Boolean(routeMeta)}
        hasSelectedAddons={hasSelectedAddons}
        preview={preview}
        isBundledInActivePromo={isBundledInActivePromo}
        maxAvailableMinutes={manifest.maxAvailableMinutes}
        selectedStartTime={selectedSlot?.startTime}
        expressCopy={expressCopy}
        promoCopy={promoCopy}
        onToggle={() => onToggleAddon(addon.id)}
        onInspectTrio={routeMeta ? () => onInspectTrio(addon.id) : undefined}
        routeMeta={routeMeta}
      />
    );
  };

  const moduleCards = filteredAddons.filter((addon) => !WORLD_TRIO_ADDON_IDS.has(addon.id));
  const routeCards = filteredAddons.filter((addon) => WORLD_TRIO_ADDON_IDS.has(addon.id));

  return (
    <div className="space-y-6">
      {moduleCards.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {moduleCards.map(renderCard)}
        </div>
      )}

      {routeCards.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
              <Globe className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span>
                {worldTrioHeading} ({routeCards.length})
              </span>
            </h3>
            <a
              href={experiencesHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-white underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
            >
              <span>
                {experiencesLabel}
                <span className="sr-only"> ({opensInNewTabLabel})</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {routeCards.map(renderCard)}
          </div>
        </div>
      )}
    </div>
  );
}
