'use client';

import React from 'react';
import { Check } from 'lucide-react';
import {
  ROUTE_REGIONS,
  WORLD_ROUTES_META,
  type ExperienceRoutesCopy,
  type RouteRegion,
  type WorldRouteCopy,
  type WorldRouteMeta,
} from '@/lib/data/experience-routes-meta';
import type { resolveWorldTrioOffer } from '@/lib/scheduler/mission-upgrade-promo';
import { formatCurrency } from '@/lib/utils';

type WorldTrioOfferSummary = Pick<
  ReturnType<typeof resolveWorldTrioOffer>,
  'totalMinutes' | 'upgradeDeltaIls' | 'totalIls' | 'savingsIls' | 'anchorIls'
>;

const INCLUDED_ROUTE_COUNT = WORLD_ROUTES_META.filter((route) => !route.addonId).length;

export function RouteAirportList({
  route,
  text,
  compact = false,
}: {
  route: WorldRouteMeta;
  text: WorldRouteCopy;
  compact?: boolean;
}) {
  return (
    <ol className={`${compact ? 'space-y-2' : 'space-y-2.5'} list-none p-0 m-0`}>
      {route.airports.map((airport, index) => {
        const airportText = text.airports[index];
        return (
          <li key={airport.icao} className={`flex ${compact ? 'gap-2.5' : 'gap-3'} items-start`}>
            <bdi
              dir="ltr"
              className="shrink-0 mt-0.5 inline-flex items-center rounded-md border border-slate-700 bg-slate-950/70 px-1.5 py-0.5 font-mono text-xs font-bold text-sky-300 tracking-wider"
            >
              {airport.icao}
            </bdi>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-100 leading-snug">
                {airportText.name}{' '}
                <bdi dir="ltr" className="font-mono text-xs text-slate-400">
                  {airport.iata}
                </bdi>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed">{airportText.sight}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function RouteRegionFilter({
  region,
  onSelectRegion,
  copy,
  compact = false,
}: {
  region: RouteRegion | 'all';
  onSelectRegion: (region: RouteRegion | 'all') => void;
  copy: Pick<ExperienceRoutesCopy, 'filterAll' | 'regions'>;
  compact?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={copy.filterAll}
      className={compact ? 'flex flex-wrap gap-1.5' : 'flex flex-wrap items-center justify-center gap-2'}
    >
      {(['all', ...ROUTE_REGIONS] as const).map((value) => {
        const active = region === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectRegion(value)}
            className={
              compact
                ? `px-3 py-1.5 rounded-full text-xs font-semibold transition-colors min-h-9 cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    active
                      ? 'bg-sky-700 text-white'
                      : 'bg-slate-950/70 text-slate-300 hover:text-white border border-slate-800'
                  }`
                : `px-4 py-2 rounded-full text-xs font-semibold transition-colors min-h-[44px] touch-manipulation cursor-pointer ${
                    active
                      ? 'bg-sky-700 text-white'
                      : 'bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
                  }`
            }
          >
            {value === 'all' ? copy.filterAll : copy.regions[value]}
          </button>
        );
      })}
    </div>
  );
}

export function WorldTrioPillarsExplainer({
  copy,
  sampleOffer,
  compact = false,
  headingTag = 'h4',
}: {
  copy: Pick<
    ExperienceRoutesCopy,
    'includedPillarTitle' | 'includedPillarDesc' | 'extendedPillarTitle' | 'extendedPillarDesc'
  >;
  sampleOffer: WorldTrioOfferSummary;
  compact?: boolean;
  headingTag?: 'h3' | 'h4';
}) {
  const Heading = headingTag;
  const badgeClass = compact ? 'h-5 w-5' : 'h-6 w-6';
  const checkClass = compact ? 'w-3 h-3' : 'w-3.5 h-3.5 shrink-0';
  const cardPad = compact ? 'p-3.5 space-y-1.5' : 'p-4 space-y-2';
  const headingClass = 'text-sm font-bold text-white';

  return (
    <div className={compact ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 md:grid-cols-2 gap-4 pt-1'}>
      <div className={`rounded-xl border border-slate-800 bg-slate-950/60 ${cardPad}`}>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`flex ${badgeClass} items-center justify-center rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-bold shrink-0`}
          >
            <Check className={checkClass} aria-hidden="true" />
          </span>
          <Heading className={headingClass}>{copy.includedPillarTitle}</Heading>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          {copy.includedPillarDesc(INCLUDED_ROUTE_COUNT)}
        </p>
      </div>

      <div className={`rounded-xl border border-emerald-500/30 bg-emerald-950/20 ${cardPad}`}>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`flex ${badgeClass} items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-bold shrink-0`}
          >
            +
          </span>
          <Heading className={`${headingClass} tabular-nums`}>
            {copy.extendedPillarTitle(
              sampleOffer.totalMinutes,
              formatCurrency(sampleOffer.upgradeDeltaIls),
              formatCurrency(sampleOffer.totalIls)
            )}
          </Heading>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed tabular-nums">
          {copy.extendedPillarDesc(
            sampleOffer.totalMinutes,
            formatCurrency(sampleOffer.savingsIls),
            formatCurrency(sampleOffer.anchorIls)
          )}
        </p>
      </div>
    </div>
  );
}

export function RouteDifficultyMeter({
  difficulty,
  difficultyLabel,
  difficultyText,
  compact = false,
}: {
  difficulty: 1 | 2 | 3 | 4 | 5;
  difficultyLabel: string;
  difficultyText: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex items-center ${compact ? 'gap-2 text-slate-300' : 'gap-3 text-slate-400'} text-xs`}>
      <span
        role="img"
        aria-label={`${difficultyLabel}: ${difficulty}/5, ${difficultyText}`}
        className="inline-flex items-center gap-1"
        dir="ltr"
      >
        {[1, 2, 3, 4, 5].map((level) => (
          <span
            key={level}
            aria-hidden="true"
            className={`${compact ? 'h-2 w-2' : 'h-2.5 w-2.5'} rounded-full ${
              level <= difficulty ? (compact ? 'bg-orange-400' : 'bg-orange-500') : 'bg-slate-700'
            }`}
          />
        ))}
      </span>
      <span>{difficultyText}</span>
    </div>
  );
}
