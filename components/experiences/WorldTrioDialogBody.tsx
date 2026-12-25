'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Compass, ExternalLink, Globe, Plane, Quote, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import {
  WORLD_ROUTES_META,
  hydrateExperienceRoutesCopy,
  type RouteRegion,
} from '@/lib/data/experience-routes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import { useOptionalNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { resolveWorldTrioOffer } from '@/lib/scheduler/mission-upgrade-promo';
import { MODAL_SHELL, useNativeModal } from '@/lib/ui/use-native-modal';
import { formatCurrency } from '@/lib/utils';
import { WORLD_TRIO_MODAL_COPY_HE } from './world-trio-modal-he';
import {
  RouteAirportList,
  RouteDifficultyMeter,
  RouteRegionFilter,
  WorldTrioPillarsExplainer,
} from './WorldTrioPrimitives';

interface WorldTrioDialogBodyProps {
  /** When set to a bookable Trio add-on ID, opens focused directly on that Trio's 3 airports. */
  initialAddonId?: string | null;
  /** Open the `/experiences#world-routes` link in a new tab so in-progress `/book` state is preserved. */
  openGuideInNewTab?: boolean;
  onClose: () => void;
}

/**
 * Lazy-loaded World Trio explainer and route inspector `<dialog>`.
 * Dynamically imported by `WorldTrioDialog` so `experience-routes.ts` adds 0 KB to initial loads.
 */
export function WorldTrioDialogBody({
  initialAddonId = null,
  openGuideInNewTab = false,
  onClose,
}: WorldTrioDialogBodyProps) {
  const { language, isRTL, t } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const { dialogRef, requestClose, lightDismissPointerDown, lightDismiss } = useNativeModal(onClose);
  const [focusedAddonId, setFocusedAddonId] = useState<string | null>(initialAddonId);
  const [region, setRegion] = useState<RouteRegion | 'all'>('all');
  const titleRef = useRef<HTMLHeadingElement>(null);

  const experiencesCopy = useOptionalNamespaceCopy('experiences', language, true);
  const routesCopy = useMemo(
    () => (experiencesCopy ? hydrateExperienceRoutesCopy(experiencesCopy.section) : null),
    [experiencesCopy]
  );
  const modalCopy = experiencesCopy?.modal ?? (language === 'he' ? WORLD_TRIO_MODAL_COPY_HE : null);
  const focusedRoute = useMemo(
    () => (focusedAddonId ? WORLD_ROUTES_META.find((route) => route.addonId === focusedAddonId) : undefined),
    [focusedAddonId]
  );
  const visibleRoutes = useMemo(
    () => (region === 'all' ? WORLD_ROUTES_META : WORLD_ROUTES_META.filter((route) => route.region === region)),
    [region]
  );
  const sampleOffer = resolveWorldTrioOffer('addon-extreme-airports');
  const focusedOffer = focusedRoute?.addonId ? resolveWorldTrioOffer(focusedRoute.addonId) : null;
  const focusedText = focusedRoute && experiencesCopy ? (experiencesCopy.routes[focusedRoute.id] ?? null) : null;
  const guideHref = localHref('/experiences#world-routes');

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="world-trio-modal-title"
      data-world-trio-dialog
      className={`${MODAL_SHELL} items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4`}
      onPointerDown={lightDismissPointerDown}
      onClick={(event) => {
        event.stopPropagation();
        lightDismiss(event);
      }}
    >
      <div className="w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 sm:px-6 py-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-medium">
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {routesCopy
                  ? (focusedRoute ? routesCopy.regions[focusedRoute.region] : routesCopy.badge)
                  : (modalCopy?.whatIsWorldTrio ?? t.nav.experiences)}
              </span>
            </div>
            <h2
              ref={titleRef}
              tabIndex={-1}
              id="world-trio-modal-title"
              className="text-lg sm:text-2xl font-bold text-white leading-snug rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {routesCopy
                ? (focusedText ? focusedText.title : routesCopy.title)
                : (modalCopy?.whatIsWorldTrio ?? t.nav.experiences)}
            </h2>
            {routesCopy ? (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {focusedText ? focusedText.tagline : routesCopy.howItWorksSubtitle}
              </p>
            ) : (
              <span className="h-4 w-56 max-w-full rounded bg-slate-800/80 animate-pulse block mt-1" />
            )}
          </div>

          <button
            type="button"
            onClick={requestClose}
            aria-label={modalCopy?.closeDialogLabel ?? t.nav.closeMenu}
            className="h-11 w-11 inline-flex items-center justify-center shrink-0 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-5">
          {!experiencesCopy || !routesCopy || !modalCopy ? (
            <div className="space-y-4" aria-busy="true" data-world-trio-loading>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="h-24 rounded-xl border border-slate-800 bg-slate-950/60 animate-pulse" />
                <div className="h-24 rounded-xl border border-slate-800 bg-slate-950/60 animate-pulse" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="h-36 rounded-xl border border-slate-800 bg-slate-950/60 animate-pulse" />
                <div className="h-36 rounded-xl border border-slate-800 bg-slate-950/60 animate-pulse" />
              </div>
            </div>
          ) : focusedRoute && focusedText ? (
            <div className="space-y-4" data-world-trio-focused={focusedRoute.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {focusedOffer && (
                  <Badge variant="emerald">
                    {routesCopy.bookableBadge(focusedOffer.totalMinutes)} •{' '}
                    <bdi dir="ltr" className="tabular-nums">
                      {formatCurrency(focusedOffer.totalIls)}
                    </bdi>
                  </Badge>
                )}
                <RouteDifficultyMeter
                  difficulty={focusedRoute.difficulty}
                  difficultyLabel={routesCopy.difficultyLabel}
                  difficultyText={routesCopy.difficultyLevels[focusedRoute.difficulty]}
                  compact
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3">
                <h3 className="text-xs font-mono font-semibold text-sky-300 flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{modalCopy.airportsHeading}</span>
                </h3>
                <RouteAirportList route={focusedRoute} text={focusedText} compact />
              </div>

              <div className="rounded-xl border border-orange-500/30 bg-slate-950/60 p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-400">
                  <Quote className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{routesCopy.pilotNoteLabel}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{focusedText.pilotNote}</p>
              </div>

              {focusedText.bestFor.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-400 me-1">{routesCopy.bestForLabel}:</span>
                  {focusedText.bestFor.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-slate-700 bg-slate-950/70 px-2.5 py-0.5 text-xs text-slate-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFocusedAddonId(null);
                    requestAnimationFrame(() => titleRef.current?.focus());
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:border-sky-400/60 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors"
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{modalCopy.browseAllTrios}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5" data-world-trio-catalog>
              {/* Included vs Extended 90m Explainer */}
              <WorldTrioPillarsExplainer copy={routesCopy} sampleOffer={sampleOffer} compact headingTag="h3" />

              {/* Region Filter */}
              <RouteRegionFilter region={region} onSelectRegion={setRegion} copy={routesCopy} compact />

              {/* World Trios List */}
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 list-none p-0 m-0">
                {visibleRoutes.map((route) => {
                  const text = experiencesCopy.routes[route.id];
                  if (!text) return null;
                  const offer = route.addonId ? resolveWorldTrioOffer(route.addonId) : null;
                  return (
                    <li
                      key={route.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-mono text-sky-400">{routesCopy.regions[route.region]}</span>
                        {offer ? (
                          <Badge variant="emerald">
                            {routesCopy.bookableBadge(offer.totalMinutes)}
                          </Badge>
                        ) : (
                          <Badge variant="slate">
                            {route.minimumSessionMinutes === 90 ? routesCopy.onRequest90Badge : routesCopy.onRequestBadge}
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-sm sm:text-base font-bold text-white leading-snug">{text.title}</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">{text.tagline}</p>
                      </div>
                      <RouteAirportList route={route} text={text} compact />
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        {modalCopy && (
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-slate-800 px-5 sm:px-6 py-3.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              onClick={requestClose}
              className="w-full sm:w-auto text-slate-400 hover:text-white"
            >
              {modalCopy.closeBtn}
            </Button>
            {openGuideInNewTab ? (
              <a
                href={guideHref}
                target="_blank"
                rel="noopener noreferrer"
                data-ui-control="button"
                data-button-variant="secondary"
                className={buttonClassName('secondary', 'sm', 'w-full sm:w-auto')}
              >
                <span>
                  {modalCopy.openFullGuide}
                  <span className="sr-only"> {modalCopy.opensInNewTab}</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              <Link
                href={guideHref}
                onClick={requestClose}
                data-ui-control="button"
                data-button-variant="secondary"
                className={buttonClassName('secondary', 'sm', 'w-full sm:w-auto')}
              >
                <span>{modalCopy.openFullGuide}</span>
                <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
