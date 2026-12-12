'use client';

import { useMemo } from 'react';
import type { FlightAddon, MissionUpgradePromo } from '@/types';
import type { Adventure, EXPERIENCE_ROUTES_COPY, WorldRoute } from '@/lib/data/experience-routes';
import { hydrateExperienceRoutesCopy } from '@/lib/data/experience-routes-meta';
import { EXPERIENCES_COPY_HE } from '@/lib/data/experience-routes-he';
import { SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';

interface RouteIntentBannerProps {
  /** A World Trio sold as an add-on, deep-linked with `?route=`. */
  selectedRoute: WorldRoute | undefined;
  /** An on-request World Trio that a captain confirms before the visit. */
  requestedRoute: WorldRoute | undefined;
  /** A scenario Flight Adventure carried from `/experiences#world-routes`. */
  selectedAdventure?: Adventure | undefined;
  /** Localized route/adventure labels resolved lazily by `useBookingUrlIntent`. */
  routesCopy?: typeof EXPERIENCE_ROUTES_COPY;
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
  routesCopy,
  selectedRouteAddon,
  hasSelectedRouteAddon,
  isNoiseFreeBooking,
  upgradePromo,
  totalDurationMinutes,
  subtotalIls,
}: RouteIntentBannerProps) {
  const { language } = useLanguage();
  const hasIntent = Boolean(!isNoiseFreeBooking && (selectedRoute || requestedRoute || selectedAdventure));
  const experiencesCopy = useNamespaceCopyForLanguage(
    'experiences',
    hasIntent && !routesCopy ? language : 'he',
    'he',
    EXPERIENCES_COPY_HE
  );
  const hydratedFallback = useMemo(
    () => hydrateExperienceRoutesCopy(experiencesCopy.section),
    [experiencesCopy.section]
  );

  if (!hasIntent) return null;

  const routeCopy = routesCopy ? (routesCopy[language] || routesCopy.en) : hydratedFallback;
  const stepCopy = SCHEDULER_STEP1_COPY[language] || SCHEDULER_STEP1_COPY.en;
  const selectedRouteText =
    selectedRoute?.copy[language] ||
    selectedRoute?.copy.en ||
    (selectedRoute ? experiencesCopy.routes[selectedRoute.id] : undefined);
  const selectedAdventureText =
    selectedAdventure?.copy[language] ||
    selectedAdventure?.copy.en ||
    (selectedAdventure ? experiencesCopy.adventures[selectedAdventure.id] : undefined);

  if (!isNoiseFreeBooking && selectedAdventure && selectedAdventureText && !selectedRoute) {
    return (
      <section
        data-adventure-booking-intent={selectedAdventure.id}
        aria-live="polite"
        className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-300">
            {routeCopy.adventuresBadge}
          </p>
          <h2 className="mt-1 text-base sm:text-lg font-bold text-white">{selectedAdventureText.title}</h2>
          <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-300">
            {selectedAdventureText.description}
          </p>
        </div>
        <div className="shrink-0 rounded-xl border border-amber-400/30 bg-slate-950/60 px-3 py-2 text-right rtl:text-left">
          <p className="text-sm font-mono font-bold text-amber-300">
            {routeCopy.fromSession(selectedAdventure.minimumSessionMinutes)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">{routeCopy.routeRequestPriceNote}</p>
        </div>
      </section>
    );
  }

  if (!(((hasSelectedRouteAddon && selectedRouteAddon) || requestedRoute) && selectedRouteText && !isNoiseFreeBooking)) {
    return null;
  }

  const icaoLine = selectedRoute?.airports.map((a) => a.icao).join(' · ');
  const showPromoPrice = Boolean(upgradePromo?.isPromoActive && totalDurationMinutes && subtotalIls);

  return (
    <section
      data-route-booking-intent={requestedRoute ? undefined : true}
      data-route-request-intent={requestedRoute ? true : undefined}
      aria-live="polite"
      className="rounded-2xl border border-sky-400/40 bg-sky-500/10 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-sky-300">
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
            ? routeCopy.routeRequestDescription
            : routeCopy.bookingIntentDescription(totalDurationMinutes ?? 90)}
        </p>
      </div>
      <div className="shrink-0 rounded-xl border border-sky-400/30 bg-slate-950/60 px-3.5 py-2.5 text-right rtl:text-left">
        {requestedRoute ? (
          <>
            <p className="text-[10px] font-mono uppercase text-slate-400">{routeCopy.routeRequestSaved}</p>
            <p className="text-sm font-mono font-bold text-sky-300">{routeCopy.routeRequestConfirmation}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{routeCopy.routeRequestPriceNote}</p>
          </>
        ) : showPromoPrice && upgradePromo ? (
          <div className="space-y-0.5">
            <p className="text-[10px] font-mono uppercase text-slate-400">{routeCopy.bookingIntentAddOn}</p>
            <p className="text-sm font-mono font-black text-white tabular-nums" dir="ltr">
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
          <div dir="ltr">
            <p className="text-[10px] font-mono uppercase text-slate-400">{routeCopy.bookingIntentAddOn}</p>
            <p className="text-sm font-mono font-bold text-sky-300">
              +{selectedRouteAddon!.durationMinutes} min · +{formatCurrency(selectedRouteAddon!.priceIls)}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
