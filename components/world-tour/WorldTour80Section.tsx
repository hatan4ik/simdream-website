'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Compass, Globe2, Plane, Sparkles, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  WORLD_TOUR_SUBSCRIPTION_PASSES_META,
  getSubscriptionPassMetaFinancials,
  type SubscriptionPassMeta,
  type SubscriptionPassesNamespaceCopy,
} from '@/lib/data/subscription-passes-meta';
import {
  WORLD_TOUR_80_HEMISPHERES,
  type WorldTour80NamespaceCopy,
  type WorldTourHemisphereId,
} from '@/lib/data/world-tour-80-meta';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import { formatCurrency } from '@/lib/utils';
import { WorldTourFundraisingCard } from './WorldTourFundraisingCard';
import { WorldTourRouteMap } from './WorldTourRouteMap';
import {
  WORLD_TOUR_HERO_DIMENSIONS,
  WORLD_TOUR_LEG_DIMENSIONS,
  getWorldTourHeroSrc,
  getWorldTourLegBannerSrc,
} from '@/lib/media/world-tour-media';

interface WorldTour80SectionProps {
  language: Language;
  initialLanguage?: Language;
  initialCopy?: WorldTour80NamespaceCopy;
  initialPassesCopy?: SubscriptionPassesNamespaceCopy;
  isRTL: boolean;
  localHref: (href: string) => string;
  pendingPassId: string | null;
  onSelectTrack: (pass: SubscriptionPassMeta, title: string) => void;
}

const GRAND_120_PACKAGE = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-grand-120')!;

export function WorldTour80Section({
  language,
  initialLanguage,
  initialCopy,
  initialPassesCopy,
  isRTL,
  localHref,
  pendingPassId,
  onSelectTrack,
}: WorldTour80SectionProps) {
  const { t } = useLanguage();
  const [hemisphere, setHemisphere] = useState<WorldTourHemisphereId>('northern');
  const [activeLeg, setActiveLeg] = useState<number | null>(null);
  const copy = useNamespaceCopyForLanguage('world-tour-80', language, initialLanguage, initialCopy);
  const passesCopy = useNamespaceCopyForLanguage(
    'subscription-passes',
    language,
    initialLanguage,
    initialPassesCopy
  );

  const activeMeta = WORLD_TOUR_80_HEMISPHERES[hemisphere];
  const activeCopy = copy.hemispheres[hemisphere];
  const tour60 = WORLD_TOUR_SUBSCRIPTION_PASSES_META.find((p) => p.id === 'world-tour-80-10x60')!;
  const tour90 = WORLD_TOUR_SUBSCRIPTION_PASSES_META.find((p) => p.id === 'world-tour-80-10x90')!;
  const fin60 = getSubscriptionPassMetaFinancials(tour60);
  const fin90 = getSubscriptionPassMetaFinancials(tour90);

  return (
    <section
      id="world-tour-80"
      data-world-tour-80
      className="scroll-mt-28 space-y-8 pt-4"
    >
      {/* 1. Header & Boeing 737 MAX 8 Telemetry Strip */}
      <div className="rounded-3xl border border-sky-500/25 bg-slate-900/80 p-6 sm:p-10 space-y-6 overflow-hidden">
        <div
          data-world-tour-hero={hemisphere}
          className="-mx-6 -mt-6 sm:-mx-10 sm:-mt-10 overflow-hidden border-b border-slate-800 aspect-[16/6]"
        >
          <img
            src={getWorldTourHeroSrc(hemisphere)}
            alt=""
            aria-hidden="true"
            width={WORLD_TOUR_HERO_DIMENSIONS.width}
            height={WORLD_TOUR_HERO_DIMENSIONS.height}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="text-center max-w-3xl mx-auto space-y-3">
          <Badge variant="sky">{copy.badge}</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-[1.2]">
            {copy.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs font-mono">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/70 border border-slate-800 text-sky-300">
            <Plane className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <bdi dir="ltr">{copy.telemetryAircraft}</bdi>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/70 border border-slate-800 text-slate-200">
            <Compass className="w-3.5 h-3.5 shrink-0 text-sky-400" aria-hidden="true" />
            <span>{copy.telemetryLegs}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/70 border border-slate-800 text-orange-400">
            <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.telemetryDateLine}</span>
          </span>
        </div>

        {/* 2. Northern vs. Southern Hemisphere Switcher */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-y border-slate-800 py-4">
          <div
            role="group"
            aria-label={copy.title}
            className="inline-flex flex-wrap p-1 rounded-xl bg-slate-950/70 border border-slate-800 gap-1"
          >
            {(['northern', 'southern'] as const).map((id) => (
              <button
                key={id}
                type="button"
                data-world-tour-hemisphere={id}
                aria-pressed={hemisphere === id}
                onClick={() => {
                  setHemisphere(id);
                  setActiveLeg(null);
                }}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  hemisphere === id
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                {copy.hemispheres[id].tabLabel}
              </button>
            ))}
          </div>

          <div className="text-xs font-mono text-slate-300 flex items-center gap-2 shrink-0">
            <span className="text-slate-400">{copy.totalLabel}:</span>
            <bdi dir="ltr" className="text-sky-300 font-semibold tabular-nums">
              {activeMeta.totalDistanceNm.toLocaleString('en-US')} {copy.nmUnit}
            </bdi>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{activeCopy.subtitle}</p>

        {/* 2b. Spherical Great-Circle Route Map */}
        <WorldTourRouteMap hemisphere={hemisphere} activeLegNumber={activeLeg} />

        {/* 3. 10-Leg Route Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-world-tour-legs={hemisphere}>
          {activeMeta.legs.map((leg, index) => {
            const legCopy = activeCopy.legs[index];
            const legBannerSrc = getWorldTourLegBannerSrc(hemisphere, leg.legNumber);
            return (
              <div
                key={`${hemisphere}-${leg.legNumber}`}
                onMouseEnter={() => setActiveLeg(leg.legNumber)}
                onMouseLeave={() => setActiveLeg(null)}
                className="rounded-2xl border border-slate-800 bg-slate-950/70 overflow-hidden transition-colors hover:border-sky-500/50"
              >
                {legBannerSrc && (
                  <div
                    data-world-tour-leg-banner={`${hemisphere}-${leg.legNumber}`}
                    className="aspect-[16/7] overflow-hidden border-b border-slate-800"
                  >
                    <img
                      src={legBannerSrc}
                      alt=""
                      aria-hidden="true"
                      width={WORLD_TOUR_LEG_DIMENSIONS.width}
                      height={WORLD_TOUR_LEG_DIMENSIONS.height}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300 font-semibold tabular-nums">
                        {copy.legPrefix} {String(leg.legNumber).padStart(2, '0')}
                      </span>
                      <bdi dir="ltr" className="font-bold text-white tracking-wide">
                        {leg.fromIcao} → {leg.toIcao}
                      </bdi>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      {leg.highlightTag && (
                        <Badge variant="orange" className="text-[11px] font-mono py-0.5 px-2">
                          {copy.tags[leg.highlightTag]}
                        </Badge>
                      )}
                      <bdi dir="ltr" className="text-slate-400 tabular-nums">
                        {leg.distanceNm.toLocaleString('en-US')} {copy.nmUnit}
                      </bdi>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-white">{legCopy.routeName}</p>
                  <p className="text-xs text-slate-300 leading-relaxed">{legCopy.brief}</p>
                </div>
              </div>
            );
          })}
        </div>

        {activeCopy.homeBaseNote && (
          <p className="text-xs text-sky-300 bg-sky-500/10 border border-sky-500/20 rounded-xl px-4 py-3 leading-relaxed">
            {activeCopy.homeBaseNote}
          </p>
        )}

        {/* 4. Three Ways to Fly (Dedicated 10x60, Dedicated 10x90, 120m Express) */}
        <div className="space-y-4 pt-4 border-t border-slate-800">
          <div className="space-y-1">
            <h3 className="text-xl sm:text-2xl font-bold text-white">{copy.packagesTitle}</h3>
            <p className="text-sm text-slate-300">{copy.packagesSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Dedicated 10x60 */}
            <div
              id={tour60.id}
              data-subscription-pass={tour60.id}
              className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <Badge variant="slate">{copy.dedicated60Badge}</Badge>
                <h4 className="text-lg font-bold text-white">
                  {passesCopy.passes[tour60.id].title}
                </h4>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-bold tabular-nums text-white">
                    <bdi dir="ltr">{formatCurrency(tour60.priceIls)}</bdi>
                  </span>
                  <span className="text-xs font-mono text-emerald-400 tabular-nums">
                    {passesCopy.section.savingsLabel}{' '}
                    <bdi dir="ltr">{formatCurrency(fin60.savingsIls)}</bdi>
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {passesCopy.passes[tour60.id].summary}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                data-action="buy-subscription"
                disabled={pendingPassId === tour60.id}
                onClick={() => onSelectTrack(tour60, passesCopy.passes[tour60.id].title)}
                className="w-full justify-between min-h-[44px]"
              >
                <span>
                  {pendingPassId === tour60.id
                    ? passesCopy.section.redirectingToPayment
                    : copy.startTourCta}
                  <span className="sr-only"> — {passesCopy.passes[tour60.id].title}</span>
                </span>
                <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
              </Button>
            </div>

            {/* Flagship Dedicated 10x90 */}
            <div
              id={tour90.id}
              data-subscription-pass={tour90.id}
              className="rounded-2xl border border-sky-500/40 bg-slate-950/70 p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <Badge variant="sky">{copy.dedicated90Badge}</Badge>
                <h4 className="text-lg font-bold text-white">
                  {passesCopy.passes[tour90.id].title}
                </h4>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-bold tabular-nums text-white">
                    <bdi dir="ltr">{formatCurrency(tour90.priceIls)}</bdi>
                  </span>
                  <span className="text-xs font-mono text-emerald-400 tabular-nums">
                    {passesCopy.section.savingsLabel}{' '}
                    <bdi dir="ltr">{formatCurrency(fin90.savingsIls)}</bdi>
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {passesCopy.passes[tour90.id].summary}
                </p>
                <p className="flex items-start gap-1.5 text-xs text-sky-300">
                  <Users className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{copy.dedicated90CoPilotNote}</span>
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="md"
                data-action="buy-subscription"
                disabled={pendingPassId === tour90.id}
                onClick={() => onSelectTrack(tour90, passesCopy.passes[tour90.id].title)}
                className="w-full justify-between min-h-[44px]"
              >
                <span>
                  {pendingPassId === tour90.id
                    ? passesCopy.section.redirectingToPayment
                    : copy.startTourCta}
                  <span className="sr-only"> — {passesCopy.passes[tour90.id].title}</span>
                </span>
                <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
              </Button>
            </div>

            {/* Single-Session 120m Express */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <Badge variant="amber">{copy.express120Badge}</Badge>
                <h4 className="text-lg font-bold text-white">{copy.express120Title}</h4>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-bold tabular-nums text-white">
                    <bdi dir="ltr">{formatCurrency(GRAND_120_PACKAGE.priceIls)}</bdi>
                  </span>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    <bdi dir="ltr">{GRAND_120_PACKAGE.durationMinutes} {t.booking.minutesShort}</bdi>
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {copy.express120Desc}
                </p>
              </div>
              <Link
                href={localHref(`/book?package=${GRAND_120_PACKAGE.slug}`)}
                data-ui-control="button"
                data-button-variant="outline"
                className={buttonClassName('outline', 'md', 'w-full justify-between min-h-[44px]')}
              >
                <span>{copy.express120Cta}</span>
                <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Existing 5x / 10x Flight Track Callout */}
          <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-semibold text-white">{copy.existingTrackTitle}</p>
              <p className="text-slate-300 leading-relaxed">{copy.existingTrackDesc}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Fundraising & Charity Relay Sub-Section */}
      <WorldTourFundraisingCard copy={copy} isRTL={isRTL} localHref={localHref} />
    </section>
  );
}
