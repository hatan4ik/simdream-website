'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, BookOpen, ChevronDown, ChevronUp, Clock, CloudLightning, Compass, Globe, GraduationCap,
  HeartHandshake, MapPin, Plane, Quote, Users, Video, Zap, type LucideIcon,
} from 'lucide-react';
import { FLIGHT_ADDONS } from '@/lib/catalog/flight-catalog';
import { resolveWorldTrioOffer } from '@/lib/scheduler/mission-upgrade-promo';
import { getWorldRoutesPreviewLabels } from '@/lib/data/world-tour-nav-label';
import {
  ADVENTURES_META,
  WORLD_ROUTES_META,
  countRouteAirports,
  hydrateExperienceRoutesCopy,
  type AdventureMeta,
  type ExperiencesNamespaceCopy,
  type RouteRegion,
  type WorldRouteMeta,
} from '@/lib/data/experience-routes-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AdventureBanner } from '@/components/experiences/AdventureBanner';
import { RouteVisualShowcase } from '@/components/experiences/RouteVisualShowcase';
import { WorldRouteBanner } from '@/components/experiences/WorldRouteBanner';
import {
  RouteAirportList,
  RouteDifficultyMeter,
  RouteRegionFilter,
  WorldTrioPillarsExplainer,
} from '@/components/experiences/WorldTrioPrimitives';
import type { AddonIconName } from '@/types';

const ICONS: Record<AddonIconName, LucideIcon> = {
  Zap, CloudLightning, Compass, Globe, Video, BookOpen, Users, GraduationCap, HeartHandshake,
};

const addonFor = (route: WorldRouteMeta) => (route.addonId ? FLIGHT_ADDONS.find((a) => a.id === route.addonId) : undefined);
const requestHref = (route: WorldRouteMeta) =>
  `/book?${new URLSearchParams({
    package: route.minimumSessionMinutes === 90 ? 'ultimate-aviator-90' : 'captains-command-60',
    route: route.id,
  }).toString()}`;
const ADVENTURE_PACKAGE_SLUGS: Record<AdventureMeta['minimumSessionMinutes'], string> = { 45: 'daytime-promo-45', 60: 'captains-command-60', 90: 'ultimate-aviator-90' };
const adventureBookHref = (adventure: AdventureMeta) =>
  `/book?${new URLSearchParams({ package: ADVENTURE_PACKAGE_SLUGS[adventure.minimumSessionMinutes], adventure: adventure.id }).toString()}`;
const adventureInquiryHref = (id: string) => `/contact?subject=route&route=${encodeURIComponent(id)}`;
function bookHref(route: WorldRouteMeta): string {
  const addon = addonFor(route);
  if (!addon) return requestHref(route);
  return `/book?${new URLSearchParams({ package: 'captains-command-60', addons: addon.id, route: route.id }).toString()}`;
}

/** Curated 6-route preview covering all 6 world regions (5 bookable + Israel home skies). */
const FEATURED_ROUTE_IDS: readonly string[] = [
  'route-extreme-airports',
  'route-classical-eu',
  'route-israel-home-skies',
  'route-us-megacities',
  'route-night-neon',
  'route-middle-east-legends',
];

interface WorldRoutesSectionProps {
  initialLanguage?: Language;
  initialCopy?: ExperiencesNamespaceCopy;
  /** Optional preview cap when viewing all regions; deep links (`#world-routes`) and filters auto-expand. */
  previewCount?: number;
}

/**
 * Experience Flights ("טיסות חוויה"): the World Trio route catalog and flight adventures,
 * written in the captain's voice. Rendered on /experiences under the package grid.
 */
export function WorldRoutesSection({ initialLanguage, initialCopy, previewCount }: WorldRoutesSectionProps) {
  const { t, language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const experiencesCopy = useNamespaceCopy('experiences', initialLanguage, initialCopy);
  const copy = useMemo(() => hydrateExperienceRoutesCopy(experiencesCopy.section), [experiencesCopy.section]);
  const previewLabels = useMemo(() => getWorldRoutesPreviewLabels(language), [language]);
  const [region, setRegion] = useState<RouteRegion | 'all'>('all');
  const [expandedAll, setExpandedAll] = useState(false);

  useEffect(() => {
    const syncFromHash = () => {
      if (window.location.hash === '#world-routes') setExpandedAll(true);
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const visibleRoutes = useMemo(
    () => (region === 'all' ? WORLD_ROUTES_META : WORLD_ROUTES_META.filter((route) => route.region === region)),
    [region]
  );
  const canCollapse = Boolean(previewCount && region === 'all' && visibleRoutes.length > previewCount);
  const displayedRoutes = useMemo(() => {
    if (!canCollapse || expandedAll || !previewCount) return visibleRoutes;
    const featured = FEATURED_ROUTE_IDS
      .map((id) => visibleRoutes.find((route) => route.id === id))
      .filter((route): route is WorldRouteMeta => Boolean(route));
    const featuredIds = new Set(featured.map((route) => route.id));
    return [...featured, ...visibleRoutes.filter((route) => !featuredIds.has(route.id))].slice(0, previewCount);
  }, [canCollapse, expandedAll, previewCount, visibleRoutes]);
  const airportCount = countRouteAirports();
  const arrowFlip = isRTL ? 'rotate-180' : '';
  const sampleTrioOffer = resolveWorldTrioOffer('addon-extreme-airports');

  return (
    <section id="world-routes" aria-labelledby="world-routes-title" className="space-y-10 scroll-mt-24">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <Badge variant="sky">{copy.badge}</Badge>
        <h2 id="world-routes-title" className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-[1.2]">
          {copy.title}
        </h2>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.subtitle}</p>
      </div>

      {/* Captain's introduction */}
      <figure className="mx-auto max-w-3xl rounded-2xl border border-orange-500/30 bg-slate-900/60 p-5 sm:p-6 flex gap-4 items-start sd-panel-lift">
        <div className="shrink-0 flex h-11 w-11 items-center justify-center rounded-full border border-orange-500/40 bg-orange-500/10 text-orange-500">
          <Plane className="h-5 w-5" aria-hidden="true" />
        </div>
        <blockquote className="text-slate-200 text-sm sm:text-base leading-relaxed">{copy.captainIntro}</blockquote>
      </figure>

      {/* Stats */}
      <dl className="grid grid-cols-3 gap-3 max-w-3xl mx-auto text-center">
        {[
          { value: String(WORLD_ROUTES_META.length), label: copy.statsRoutes },
          { value: String(airportCount), label: copy.statsAirports },
          { value: '24,000+', label: copy.statsWorldwide },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col gap-1 rounded-xl border border-slate-800 bg-slate-900/60 px-2 py-3 sm:py-4 sd-card-lift">
            <dt className="order-2 text-xs text-slate-400 leading-tight">{stat.label}</dt>
            <dd className="text-xl sm:text-3xl font-bold tabular-nums text-sky-400 font-mono" dir="ltr">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Interactive Scenario Visual Switcher (approved illustrative cockpit context, no video dependency) */}
      <RouteVisualShowcase initialLanguage={initialLanguage} initialCopy={initialCopy} />

      {/* Region filter */}
      <RouteRegionFilter region={region} onSelectRegion={setRegion} copy={copy} />

      {/* Visual Explainer: Included Routes vs. Extended Missions */}
      <div className="max-w-4xl mx-auto rounded-2xl border border-sky-500/25 bg-slate-900/80 p-5 sm:p-6 space-y-4 sd-panel-lift">
        <div className="text-center space-y-1">
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center justify-center gap-2">
            <Compass className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <span>{copy.howItWorksTitle}</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto">
            {copy.howItWorksSubtitle}
          </p>
        </div>

        <WorldTrioPillarsExplainer copy={copy} sampleOffer={sampleTrioOffer} />
      </div>

      {/* Trio cards */}
      <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 list-none p-0 m-0" data-world-routes>
        {displayedRoutes.map((route) => {
          const text = experiencesCopy.routes[route.id];
          if (!text) return null;
          const addon = addonFor(route);
          const trioOffer = addon ? resolveWorldTrioOffer(addon.id) : null;
          const Icon = ICONS[route.icon];
          const difficultyText = copy.difficultyLevels[route.difficulty];
          return (
            <li key={route.id} className="min-w-0">
              <Card
                borderAccent={addon ? 'sky' : 'none'}
                // No backdrop blur: with 36 cards on a 7,000px section, WebKit without a GPU
                // (the CI runner) rasterises each blur per repaint, stalls, and crashes.
                className="h-full flex flex-col gap-5 backdrop-blur-none sd-card-lift"
                data-world-route={route.id}
                data-route-status={addon ? 'bookable' : 'on_request'}
              >
                <WorldRouteBanner routeId={route.id} />

                {/* Region + status */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-sky-400 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="leading-tight">{copy.regions[route.region]}</span>
                  </div>
                  {trioOffer ? (
                    <Badge variant="emerald" className="shrink-0">
                      {copy.bookableBadge(trioOffer.totalMinutes)} • <bdi dir="ltr" className="tabular-nums">{formatCurrency(trioOffer.totalIls)}</bdi>
                    </Badge>
                  ) : (
                    <Badge variant="slate" className="shrink-0">
                      {route.minimumSessionMinutes === 90 ? copy.onRequest90Badge : copy.onRequestBadge}
                    </Badge>
                  )}
                </div>

                {/* Title */}
                <div className="space-y-1.5">
                  <h3 className="text-xl sm:text-2xl font-bold text-white leading-tight">{text.title}</h3>
                  <p className="text-slate-400 text-sm leading-relaxed">{text.tagline}</p>
                </div>

                {/* Airports */}
                <RouteAirportList route={route} text={text} />

                {/* Difficulty */}
                <RouteDifficultyMeter
                  difficulty={route.difficulty}
                  difficultyLabel={copy.difficultyLabel}
                  difficultyText={difficultyText}
                />

                {/* Captain's note */}
                <figure className="border-s-2 border-orange-500/50 ps-3 py-0.5 space-y-1.5">
                  <figcaption className="flex items-center gap-2 text-xs font-semibold text-orange-500">
                    <Quote className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copy.pilotNoteLabel}</span>
                  </figcaption>
                  <blockquote className="text-sm text-slate-300 leading-relaxed">{text.pilotNote}</blockquote>
                </figure>

                {/* Best for */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-400">{copy.bestForLabel}:</span>
                  {text.bestFor.map((tag) => (
                    <span key={tag} className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-300">
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Footer */}
                <div className="mt-auto pt-2 flex flex-col gap-3">
                  {trioOffer && (
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-sky-400">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {copy.extraMinutes(
                          trioOffer.totalMinutes,
                          formatCurrency(trioOffer.upgradeDeltaIls),
                          formatCurrency(trioOffer.savingsIls)
                        )}
                      </span>
                    </div>
                  )}
                  {trioOffer ? (
                    <Link
                      href={localHref(bookHref(route))}
                      data-ui-control="button"
                      data-button-variant="primary"
                      className={buttonClassName('primary', 'md', 'w-full min-h-[44px]')}
                    >
                      <span className="tabular-nums">
                        {copy.bookTrioCta(trioOffer.totalMinutes, formatCurrency(trioOffer.totalIls))}
                        <span className="sr-only"> — {text.title}</span>
                      </span>
                      <ArrowRight className={`w-4 h-4 ${arrowFlip}`} aria-hidden="true" />
                    </Link>
                  ) : (
                    <Link
                      href={localHref(requestHref(route))}
                      data-ui-control="button"
                      data-button-variant="outline"
                      className={buttonClassName('outline', 'md', 'w-full min-h-[44px]')}
                    >
                      <span>
                        {route.minimumSessionMinutes === 90 ? copy.requestRoute90Cta : copy.requestRouteCta}
                        <span className="sr-only"> — {text.title}</span>
                      </span>
                      <ArrowRight className={`w-4 h-4 ${arrowFlip}`} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      {canCollapse && (
        <div className="flex flex-col items-center gap-2.5 pt-2">
          {!expandedAll && (
            <p className="text-xs text-slate-400 tabular-nums" data-world-routes-summary>
              {previewLabels.showingSummary(displayedRoutes.length, visibleRoutes.length)}
            </p>
          )}
          <button
            type="button"
            data-world-routes-toggle
            aria-expanded={expandedAll}
            onClick={() => setExpandedAll((prev) => !prev)}
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'md', 'min-h-[44px]')}
          >
            <span>{expandedAll ? previewLabels.showFeatured : previewLabels.showAll(visibleRoutes.length)}</span>
            {expandedAll
              ? <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              : <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />}
          </button>
        </div>
      )}

      <p className="text-center text-xs text-slate-400 max-w-2xl mx-auto leading-relaxed">
        {copy.bookableHint} {copy.onRequestHint}
      </p>

      {/* Adventures */}
      <div className="space-y-6 pt-4">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <Badge variant="amber">{copy.adventuresBadge}</Badge>
          <h3 className="text-2xl sm:text-3xl font-bold text-white leading-[1.22]">{copy.adventuresTitle}</h3>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.adventuresSubtitle}</p>
        </div>

        <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 list-none p-0 m-0" data-adventures>
          {ADVENTURES_META.map((adventure) => {
            const text = experiencesCopy.adventures[adventure.id];
            if (!text) return null;
            const Icon = ICONS[adventure.icon];
            return (
              <li key={adventure.id} className="min-w-0">
                <Card borderAccent="amber" className="h-full flex flex-col gap-4 backdrop-blur-none sd-card-lift" data-adventure={adventure.id}>
                  <AdventureBanner adventureId={adventure.id} />
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 min-w-0">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{text.where}</span>
                    </div>
                  </div>
                  <h4 className="text-lg sm:text-xl font-bold text-white leading-tight">{text.title}</h4>
                  <p className="text-sm text-slate-300 leading-relaxed">{text.description}</p>
                  <div className="mt-auto pt-2 flex flex-col gap-3">
                    <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
                      <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copy.fromSession(adventure.minimumSessionMinutes)}</span>
                    </div>
                    <Link
                      href={localHref(adventureBookHref(adventure))}
                      data-ui-control="button"
                      data-button-variant="primary"
                      className={buttonClassName('primary', 'md', 'w-full min-h-[44px]')}
                    >
                      <span>
                        {t.experiences.bookThisFlight}
                        <span className="sr-only"> — {text.title}</span>
                      </span>
                      <ArrowRight className={`w-4 h-4 ${arrowFlip}`} aria-hidden="true" />
                    </Link>
                    <Link
                      href={localHref(adventureInquiryHref(adventure.id))}
                      className="text-xs text-slate-400 hover:text-amber-300 text-center block underline"
                    >
                      <span>
                        {copy.askCaptainCta}
                        <span className="sr-only"> — {text.title}</span>
                      </span>
                    </Link>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
