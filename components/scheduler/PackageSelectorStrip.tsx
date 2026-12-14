'use client';

import React, { useState } from 'react';
import { Award, ChevronDown, ChevronRight, Clock, Info, Users } from 'lucide-react';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { packageHasWorldTrio } from '@/lib/data/experience-routes-meta';
import type { SimulatorPackage } from '@/types';
import type { Language } from '@/lib/i18n/languages';
import { useBookingSchedulerCopyForLanguage } from '@/lib/i18n/use-booking-scheduler-copy';
import { getPackageFormulaBadge } from '@/lib/scheduler/package-presentation';
import type { SchedulerStep1Copy } from '@/lib/scheduler/package-selector-copy';
import { formatCurrency } from '@/lib/utils';

interface PackageOptionItem {
  pkg: SimulatorPackage;
  isSelected: boolean;
  isSoldOut: boolean;
  fromPriceIls: number;
  effectiveDurationMinutes?: number;
}

export interface MissionLockedSummary {
  title: string;
  minutes: number;
  priceIls: number;
}

interface PackageSelectorStripProps {
  options: PackageOptionItem[];
  selectedPackage: SimulatorPackage;
  onSelectPackage: (pkg: SimulatorPackage) => void;
  onOpenBlueprint: (pkg: SimulatorPackage) => void;
  language: Language;
  isRTL: boolean;
  copy: SchedulerStep1Copy;
  whatIncludedBtn: string;
  missionLockedSummary?: MissionLockedSummary | null;
}

/**
 * Identity-first mission selector for `/book` Wizard Step 1.
 * Leads every card with its real mission name (e.g. Captain's Command, Captains' Challenge)
 * followed by a 1-line identity hook and tabular duration/price telemetry, and collapses to a
 * focused single-row summary when a bookable World Trio mission is locked in from `/experiences`.
 */
export function PackageSelectorStrip({
  options,
  selectedPackage,
  onSelectPackage,
  onOpenBlueprint,
  language,
  isRTL,
  copy,
  whatIncludedBtn,
  missionLockedSummary = null,
}: PackageSelectorStripProps) {
  const [showAllLengths, setShowAllLengths] = useState(false);
  const { getPackageIdentity } = useBookingSchedulerCopyForLanguage(language);
  const heading = selectedPackage.category === 'training' ? copy.selectProBlock : copy.selectMission;
  const formulaBadge = getPackageFormulaBadge(selectedPackage.durationMinutes, selectedPackage.category, language);

  if (missionLockedSummary && !showAllLengths) {
    return (
      <div
        data-mission-locked-selector
        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 shadow-lg flex flex-wrap items-center justify-between gap-3"
      >
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-sky-400">
            {copy.missionLockedLabel}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm sm:text-base font-semibold text-white">{missionLockedSummary.title}</span>
            <bdi
              dir="ltr"
              className="text-xs font-mono font-bold text-emerald-400 tabular-nums px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30"
            >
              {copy.minutesShort(missionLockedSummary.minutes)} · {formatCurrency(missionLockedSummary.priceIls)}
            </bdi>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAllLengths(true)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/70 px-3 text-xs font-semibold text-slate-300 hover:border-sky-400/60 hover:text-white transition-colors touch-manipulation cursor-pointer"
        >
          <span>{copy.changeFlightLength}</span>
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-6 space-y-4 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
          <Clock className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span>{heading}</span>
        </h2>
        <div className="flex items-center gap-2">
          {missionLockedSummary && (
            <button
              type="button"
              onClick={() => setShowAllLengths(false)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-700 bg-slate-950/70 px-3 text-xs font-semibold text-slate-300 hover:text-white transition-colors touch-manipulation cursor-pointer"
            >
              {copy.hideFlightLengths}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenBlueprint(selectedPackage)}
            className="hidden sm:inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 text-sm font-semibold text-sky-200 hover:border-sky-400/60 hover:bg-sky-500/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors touch-manipulation cursor-pointer"
          >
            <span>{whatIncludedBtn}</span>
            <ChevronRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Identity-First Mission Cards: Name → 1-line hook → Duration & Price telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr gap-2.5">
        {options.map(({ pkg, isSelected, isSoldOut, fromPriceIls, effectiveDurationMinutes }) => {
          const identity = getPackageIdentity(pkg.id, pkg.title);
          const isBestValue = pkg.id === 'pkg-ultimate-90';
          const shownDuration = effectiveDurationMinutes ?? pkg.durationMinutes;
          return (
            <div
              key={pkg.id}
              className={`relative rounded-xl border transition-colors flex flex-col justify-between ${
                isSelected
                  ? 'border-sky-400 bg-sky-500/20 text-white ring-2 ring-sky-400'
                  : isSoldOut
                  ? 'border-slate-800/60 bg-slate-950/40 text-slate-400 hover:border-slate-700'
                  : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <button
                type="button"
                data-booking-duration={pkg.durationMinutes}
                data-package-id={pkg.id}
                aria-pressed={isSelected}
                onClick={() => onSelectPackage(pkg)}
                className={`flex-1 min-h-[84px] w-full p-3 text-start flex flex-col justify-between gap-2 cursor-pointer touch-manipulation rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isSelected ? 'pb-2 sm:pb-3' : ''
                }`}
              >
                <div className="space-y-1 w-full pe-11">
                  {identity.flag && (
                    <span
                      className={`inline-block text-xs font-medium px-1.5 py-0.5 rounded border ${
                        isBestValue
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                      }`}
                    >
                      {identity.flag}
                    </span>
                  )}
                  <div className="text-sm font-semibold text-white leading-snug">{identity.name}</div>
                  {identity.hook && (
                    <p className="text-xs text-slate-300 leading-snug">{identity.hook}</p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-800/80 w-full flex items-center justify-between gap-2">
                  {isSoldOut ? (
                    <span className="text-xs text-amber-400 font-semibold">
                      {copy.zeroSlotsToday}
                    </span>
                  ) : (
                    <bdi dir="ltr" className="text-xs font-mono text-slate-300 tabular-nums">
                      {copy.minutesShort(shownDuration)}
                    </bdi>
                  )}
                  <bdi
                    dir="ltr"
                    className={`text-xs sm:text-sm font-mono font-bold tabular-nums ${
                      isSelected ? 'text-sky-300' : 'text-white'
                    }`}
                  >
                    {formatCurrency(fromPriceIls)}
                  </bdi>
                </div>
              </button>

              <button
                type="button"
                data-package-info={pkg.id}
                onClick={() => onOpenBlueprint(pkg)}
                aria-label={`${whatIncludedBtn}: ${identity.name}`}
                className={`absolute top-1.5 end-1.5 z-10 inline-flex size-10 sm:size-9 items-center justify-center rounded-lg border transition-colors touch-manipulation cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isSelected
                    ? 'border-sky-400/40 bg-slate-950/70 text-sky-200 hover:border-sky-300 hover:text-white'
                    : 'border-slate-700 bg-slate-900/80 text-sky-300 hover:border-sky-400/60 hover:text-white'
                }`}
              >
                <Info className="w-4 h-4" aria-hidden="true" />
              </button>

              {isSelected && (
                <div className="px-3 pb-3 pt-1 sm:hidden">
                  <button
                    type="button"
                    data-package-included-cta={pkg.id}
                    onClick={() => onOpenBlueprint(pkg)}
                    className="inline-flex min-h-11 sm:min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:border-sky-300 hover:bg-sky-500/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors touch-manipulation cursor-pointer"
                  >
                    <span>{whatIncludedBtn}</span>
                    <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Selected mission summary & truthful guest count */}
      <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-xs font-mono px-2 py-0.5 rounded border ${formulaBadge.cls}`}>
              {formulaBadge.text}
            </span>
            {packageHasWorldTrio(selectedPackage) && <WorldTrioTrigger openGuideInNewTab />}
          </div>
          <p className="text-slate-300 text-xs leading-relaxed max-w-2xl">{selectedPackage.shortDesc}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            {copy.guestsIncluded(selectedPackage.guestSeats)}
          </span>
          <span className="flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            {copy.captainIncluded}
          </span>
        </div>
      </div>
    </div>
  );
}
