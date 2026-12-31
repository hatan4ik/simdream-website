'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Compass, Globe, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { SKELETON_CLASS } from '@/components/ui/skeleton';
import { WorldRouteBanner } from '@/components/experiences/WorldRouteBanner';
import { RouteRegionFilter } from '@/components/experiences/WorldTrioPrimitives';
import {
  MINIMUM_ROUTE_REQUEST_MINUTES,
  WORLD_ROUTES_META,
  hydrateExperienceRoutesCopy,
  type RouteRegion,
} from '@/lib/data/experience-routes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import {
  retryNamespaceCopy,
  useNamespaceLoadFailure,
  useOptionalNamespaceCopy,
} from '@/lib/i18n/use-namespace-copy';

const INCLUDED_WORLD_ROUTES = WORLD_ROUTES_META.filter((route) => !route.addonId);

interface IncludedWorldTrioPickerProps {
  /** Effective total mission duration (base flight + any selected upgrades). */
  effectiveDurationMinutes: number;
  /** Currently selected included World Trio route id (from URL or chosen in Step 2). */
  selectedRouteId: string | null;
  /** Toggle or clear the chosen included World Trio. */
  onSelectRoute: (routeId: string | null) => void;
}

/**
 * Collapsible picker inside `/book` Step 2 letting 60m+ recreational flyers choose any of
 * SimDream's 21 Included World Trios (Spaceports KTTS, Forbidden Skies ZKPY, Seven Wonders,
 * Books, IFR Charts, etc.) at ₪0 extra. Lazily loads active-locale `experiences` JSON only
 * when expanded or when a route is already selected.
 */
export function IncludedWorldTrioPicker({
  effectiveDurationMinutes,
  selectedRouteId,
  onSelectRoute,
}: IncludedWorldTrioPickerProps) {
  const { language, t } = useLanguage();
  const { includedTrios: copy } = useBookingSchedulerCopy();
  const [isOpen, setIsOpen] = useState(false);
  const [region, setRegion] = useState<RouteRegion | 'all'>('all');

  const shouldLoadCopy = isOpen || Boolean(selectedRouteId);
  const experiencesCopy = useOptionalNamespaceCopy('experiences', language, shouldLoadCopy);
  const experiencesLoadFailed = useNamespaceLoadFailure('experiences', language);
  const routesCopy = useMemo(
    () => (experiencesCopy ? hydrateExperienceRoutesCopy(experiencesCopy.section) : null),
    [experiencesCopy]
  );

  const availableCount = useMemo(
    () =>
      INCLUDED_WORLD_ROUTES.filter(
        (route) => effectiveDurationMinutes >= (route.minimumSessionMinutes ?? MINIMUM_ROUTE_REQUEST_MINUTES)
      ).length,
    [effectiveDurationMinutes]
  );

  const visibleRoutes = useMemo(
    () => (region === 'all' ? INCLUDED_WORLD_ROUTES : INCLUDED_WORLD_ROUTES.filter((route) => route.region === region)),
    [region]
  );

  if (effectiveDurationMinutes < MINIMUM_ROUTE_REQUEST_MINUTES) {
    return null;
  }

  const selectedRoute = selectedRouteId
    ? INCLUDED_WORLD_ROUTES.find((route) => route.id === selectedRouteId)
    : undefined;
  const selectedRouteText = selectedRoute && experiencesCopy ? experiencesCopy.routes[selectedRoute.id] : undefined;
  const hasLocked90Routes = availableCount < INCLUDED_WORLD_ROUTES.length;

  return (
    <section
      data-included-trio-picker
      aria-labelledby="included-world-trio-picker-title"
      className="rounded-2xl border border-sky-500/30 bg-slate-900/60 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-sky-400">
            <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.badge}</span>
          </div>
          <h2 id="included-world-trio-picker-title" className="text-base sm:text-lg font-bold text-white leading-snug">
            {copy.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {copy.subtitle(availableCount)}
          </p>
        </div>

        <button
          type="button"
          data-included-trio-toggle
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="inline-flex items-center justify-center gap-1.5 shrink-0 min-h-[44px] px-4 py-2 rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-xs sm:text-sm font-semibold text-sky-300 hover:text-white cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isOpen ? copy.hideCta : copy.browseCta(INCLUDED_WORLD_ROUTES.length)}</span>
          {isOpen ? <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" /> : <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />}
        </button>
      </div>

      {selectedRoute && (
        <div
          data-included-trio-selected={selectedRoute.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="text-slate-300 font-medium">{copy.selectedPrefix}</span>
            <span className="font-bold text-white">
              {selectedRouteText ? selectedRouteText.title : selectedRoute.id}
            </span>
            <bdi
              dir="ltr"
              className="rounded-md border border-slate-700 bg-slate-950/70 px-1.5 py-0.5 font-mono text-xs font-bold text-sky-300"
            >
              {selectedRoute.airports.map((a) => a.icao).join(' · ')}
            </bdi>
          </div>
          <button
            type="button"
            data-included-trio-clear
            onClick={() => onSelectRoute(null)}
            className="inline-flex items-center gap-1 min-h-8 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-950/70 hover:border-red-400/50 text-slate-300 hover:text-white cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.clearSelection}</span>
          </button>
        </div>
      )}

      {isOpen && (
        <div className="space-y-3 pt-1 border-t border-slate-800">
          {hasLocked90Routes && (
            <p className="text-xs text-slate-400 leading-relaxed">
              {copy.requires90Hint(INCLUDED_WORLD_ROUTES.length)}
            </p>
          )}

          {!experiencesCopy || !routesCopy ? (
            experiencesLoadFailed ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200"
              >
                <span>{copy.loadError}</span>
                <button
                  type="button"
                  onClick={() => void retryNamespaceCopy('experiences', language)}
                  className="shrink-0 rounded-lg border border-red-400/50 px-2.5 py-1 font-semibold text-white hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer"
                >
                  {t.booking.retryLoad}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" aria-busy="true">
                <div className={`h-24 ${SKELETON_CLASS}`} />
                <div className={`h-24 ${SKELETON_CLASS}`} />
              </div>
            )
          ) : (
            <>
              <RouteRegionFilter region={region} onSelectRegion={setRegion} copy={routesCopy} compact />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto p-1">
                {visibleRoutes.map((route) => {
                  const text = experiencesCopy.routes[route.id];
                  if (!text) return null;
                  const minMinutes = route.minimumSessionMinutes ?? MINIMUM_ROUTE_REQUEST_MINUTES;
                  const isEligible = effectiveDurationMinutes >= minMinutes;
                  const isSelected = selectedRouteId === route.id;

                  return (
                    <button
                      key={route.id}
                      type="button"
                      disabled={!isEligible}
                      aria-pressed={isSelected}
                      data-included-trio-option={route.id}
                      onClick={() => onSelectRoute(route.id)}
                      className={`text-start overflow-hidden rounded-xl border transition-colors flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                        isSelected
                          ? 'border-sky-400 bg-sky-500/15 cursor-pointer'
                          : isEligible
                            ? 'border-slate-800 bg-slate-950/70 hover:border-sky-500/40 cursor-pointer'
                            : 'border-slate-800/70 bg-slate-950/40 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <WorldRouteBanner routeId={route.id} flush />
                      <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between w-full">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-bold text-white leading-snug">{text.title}</span>
                            <Badge variant={isSelected ? 'emerald' : isEligible ? 'sky' : 'slate'} className="shrink-0">
                              {isEligible ? copy.includedTag : copy.requires90Tag}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{text.tagline}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {route.airports.map((airport, idx) => (
                            <span
                              key={airport.icao}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-xs text-slate-200"
                            >
                              <bdi dir="ltr" className="font-mono font-bold text-sky-300">
                                {airport.icao}
                              </bdi>
                              <span className="truncate max-w-[110px]">{text.airports[idx]?.name}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-slate-400">{copy.captainConfirmNote}</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
