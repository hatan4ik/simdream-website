'use client';

import { useMemo } from 'react';
import type { FlightAddon, MissionUpgradePromo } from '@/types';
import {
  hydrateExperienceRoutesCopy,
  type AdventureMeta,
  type ExperiencesNamespaceCopy,
  type WorldRouteMeta,
} from '@/lib/data/experience-routes-meta';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { useOptionalNamespaceCopy } from '@/lib/i18n/use-namespace-copy';

interface RouteIntentBannerProps {
  /** A World Trio sold as an add-on, deep-linked with `?route=`. */
  selectedRoute: WorldRouteMeta | undefined;
  /** An on-request World Trio that a captain confirms before the visit. */
  requestedRoute: WorldRouteMeta | undefined;
  /** A scenario Flight Adventure carried from `/experiences#world-routes`. */
  selectedAdventure?: AdventureMeta | undefined;
  /** Active-locale `experiences` namespace copy resolved lazily by `useBookingUrlIntent`. */
  experiencesCopy?: ExperiencesNamespaceCopy | null;
  /** The add-on of `selectedRoute`, when the catalog offers it for this booking. */
  selectedRouteAddon: FlightAddon | undefined;
  /** The add-on is currently part of the booking. */
  hasSelectedRouteAddon: boolean;
  /** Noise-free flows (PRO, Fear of Flying) never show route intent. */
  isNoiseFreeBooking: boolean;
  /** Active promotional tier bump-up so the banner shows the real 90m / ₪850 deal, never raw +₪450. */
  upgradePromo?: MissionUpgradePromo;
  /** Effective mission duration in minutes (e.g. 90). */
  totalDurationMinutes?: number;
  /** Effective pre-voucher subtotal in ILS (e.g. 850). */
  subtotalIls?: number;
}

/**
 * Tells the visitor which World Trio or Flight Adventure they arrived for: either the add-on that
 * was preselected, the custom route request a captain confirms, or the chosen scenario adventure.
 * Renders nothing when there is no route or adventure intent.
 */
export function RouteIntentBanner({
  selectedRoute,
  requestedRoute,
  selectedAdventure,
  experiencesCopy,
  selectedRouteAddon,
  hasSelectedRouteAddon,
  isNoiseFreeBooking,
  upgradePromo,
  totalDurationMinutes,
  subtotalIls,
}: RouteIntentBannerProps) {
  const { language } = useLanguage();
  const { step1: stepCopy } = useBookingSchedulerCopy();
  const hasIntent = Boolean(!isNoiseFreeBooking && (selectedRoute || requestedRoute || selectedAdventure));
  const fetchedExperiencesCopy = useOptionalNamespaceCopy(
    'experiences',
    language,
    hasIntent && !experiencesCopy
  );
  const resolvedExperiencesCopy = experiencesCopy ?? fetchedExperiencesCopy;
  const routeCopy = useMemo(
    () => (resolvedExperiencesCopy ? hydrateExperienceRoutesCopy(resolvedExperiencesCopy.section) : null),
    [resolvedExperiencesCopy]
  );

  if (!hasIntent) return null;

  const isAdventureIntent = Boolean(selectedAdventure && !selectedRoute);
  const isRouteIntent = Boolean((hasSelectedRouteAddon && selectedRouteAddon) || requestedRoute);

  if (!isAdventureIntent && !isRouteIntent) {
    return null;
  }

  const icaoLine = selectedRoute?.airports.map((a) => a.icao).join(' · ');

  // Compact script-safe fallback while the active locale's JSON bundle is in flight (zero Hebrew flash).
  if (!resolvedExperiencesCopy || !routeCopy) {
    return (
      <section
        aria-live="polite"
        aria-busy="true"
        data-route-intent-loading
        className={`rounded-2xl border px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isAdventureIntent
            ? 'border-amber-400/40 bg-amber-500/10'
            : 'border-sky-400/40 bg-sky-500/10'
        }`}
      >
        <div className="min-w-0 space-y-2 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {selectedRouteAddon && !requestedRoute && !isAdventureIntent ? (
              <h2 className="text-base sm:text-lg font-bold text-white">{selectedRouteAddon.name}</h2>
            ) : (
              <span className="h-5 w-44 rounded bg-slate-800/80 animate-pulse inline-block" />
            )}
            {icaoLine && (
              <bdi
                dir="ltr"
                className="rounded-md border border-slate-700 bg-slate-950/70 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-sky-300"
              >
                {icaoLine}
              </bdi>
            )}
          </div>
          <span className="h-3.5 w-64 max-w-full rounded bg-slate-800/60 animate-pulse block" />
        </div>
      </section>
    );
  }

  const selectedRouteText = selectedRoute ? resolvedExperiencesCopy.routes[selectedRoute.id] : undefined;
  const selectedAdventureText = selectedAdventure ? resolvedExperiencesCopy.adventures[selectedAdventure.id] : undefined;

  if (isAdventureIntent && selectedAdventure && selectedAdventureText) {
    return (
      <section
        data-adventure-booking-intent={selectedAdventure.id}
        aria-live="polite"
        className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="text-xs font-mono font-bold text-amber-300">
            {routeCopy.adventuresBadge}
          </p>
          <h2 className="mt-1 text-base sm:text-lg font-bold text-white">{selectedAdventureText.title}</h2>
          <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-300">
            {selectedAdventureText.description}
          </p>
        </div>
        <div className="shrink-0 rounded-xl border border-amber-400/30 bg-slate-950/60 px-3 py-2 text-end">
          <p className="text-sm font-mono font-bold text-amber-300">
            {routeCopy.fromSession(selectedAdventure.minimumSessionMinutes)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">{routeCopy.routeRequestPriceNote}</p>
        </div>
      </section>
    );
  }

  if (!isRouteIntent || !selectedRouteText) {
    return null;
  }

  const showPromoPrice = Boolean(upgradePromo?.isPromoActive && totalDurationMinutes && subtotalIls);

  return (
    <section
      data-route-booking-intent={requestedRoute ? undefined : true}
      data-route-request-intent={requestedRoute ? true : undefined}
      aria-live="polite"
      className="rounded-2xl border border-sky-400/40 bg-sky-500/10 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <p className="text-xs font-mono font-bold text-sky-300">
          {requestedRoute ? routeCopy.routeRequestEyebrow : routeCopy.bookingIntentEyebrow}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h2 className="text-base sm:text-lg font-bold text-white">{selectedRouteText.title}</h2>
          {icaoLine && (
            <bdi
              dir="ltr"
              className="rounded-md border border-slate-700 bg-slate-950/70 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-sky-300"
            >
              {icaoLine}
            </bdi>
          )}
        </div>
        <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-300">
          {requestedRoute
            ? (requestedRoute.minimumSessionMinutes === 90
                ? routeCopy.routeRequest90Description
                : routeCopy.routeRequestDescription)
            : routeCopy.bookingIntentDescription(totalDurationMinutes ?? 90)}
        </p>
      </div>
      <div className="shrink-0 rounded-xl border border-sky-400/30 bg-slate-950/60 px-3.5 py-2.5 text-end">
        {requestedRoute ? (
          <>
            <p className="text-xs font-mono text-slate-400">{routeCopy.routeRequestSaved}</p>
            <p className="text-sm font-mono font-bold text-sky-300">{routeCopy.routeRequestConfirmation}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{routeCopy.routeRequestPriceNote}</p>
          </>
        ) : showPromoPrice && upgradePromo ? (
          <div className="space-y-0.5">
            <p className="text-xs font-mono text-slate-400">{routeCopy.bookingIntentAddOn}</p>
            <p className="text-sm font-mono font-bold text-white tabular-nums" dir="ltr">
              <bdi dir="ltr">{stepCopy.minutesShort(totalDurationMinutes!)}</bdi> ·{' '}
              <span className="text-emerald-400">{formatCurrency(subtotalIls!)}</span>
            </p>
            {upgradePromo.savingsIls > 0 && (
              <p className="text-[11px] font-mono text-emerald-400 tabular-nums">
                <bdi dir="ltr" className="line-through text-slate-400 me-1.5">
                  {formatCurrency(upgradePromo.strikeOutAnchorSubtotalIls)}
                </bdi>
                <span>{stepCopy.saveBadge(formatCurrency(upgradePromo.savingsIls))}</span>
              </p>
            )}
          </div>
        ) : (
          <div>
            <p className="text-xs font-mono text-slate-400">{routeCopy.bookingIntentAddOn}</p>
            <p className="text-sm font-mono font-bold text-sky-300 tabular-nums">
              <bdi dir="ltr">+{stepCopy.minutesShort(selectedRouteAddon!.durationMinutes)} · +{formatCurrency(selectedRouteAddon!.priceIls)}</bdi>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
