'use client';

import React, { useState } from 'react';
import { Award, ChevronRight, Clock, Info, Plane, Users } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { packageHasWorldTrio } from '@/lib/data/experience-routes-meta';
import type { SimulatorPackage } from '@/types';
import type { Language } from '@/lib/i18n/languages';
import { useBookingSchedulerCopyForLanguage } from '@/lib/i18n/use-booking-scheduler-copy';
import { isPromo45IneligibleDate } from '@/lib/scheduler/availability-view-model';
import { getPromo45IneligibleCopy } from '@/lib/scheduler/promo-45-copy';
import type { SchedulerStep1Copy } from '@/lib/scheduler/package-selector-copy';
import { formatCurrency } from '@/lib/utils';
import { MissionLockedBanner, PackageFlagPill, type MissionLockedSummary } from './MissionLockedBanner';

export type { MissionLockedSummary };

interface PackageOptionItem {
  pkg: SimulatorPackage;
  isSelected: boolean;
  isSoldOut: boolean;
  fromPriceIls: number;
  effectiveDurationMinutes?: number;
  /** Optional live open slot count shown in Express Shop mode when available. */
  openSlotCount?: number;
}

interface PackageSelectorStripProps {
  options: PackageOptionItem[];
  selectedPackage: SimulatorPackage;
  selectedDate?: string;
  onSelectPackage: (pkg: SimulatorPackage) => void;
  onOpenBlueprint: (pkg: SimulatorPackage) => void;
  language: Language;
  isRTL: boolean;
  copy: SchedulerStep1Copy;
  whatIncludedBtn: string;
  missionLockedSummary?: MissionLockedSummary | null;
  /** Overrides the step heading (used by Express Shop). */
  headingOverride?: string;
  /** Optional subtitle rendered beneath the heading (used by Express Shop). */
  subtitle?: string;
  /** Optional scroll target ref attached to the outer container. */
  sectionRef?: React.RefObject<HTMLElement | null>;
  /** Adds `data-booking-package-card={duration}` in Express Shop so existing E2E hooks stay intact. */
  cardDataAttr?: 'wizard' | 'storefront';
  /** Formats live open slot count directly on each available card (Express Shop advantage). */
  formatOpenSlots?: (count: number) => string;
  /** Uses a balanced 3+2 grid for 5 packages inside narrow sidebar layouts (zero empty 6th slot). */
  balancedFiveLayout?: boolean;
  /** Optional element rendered below the summary footer (e.g. RecreationalScopeNotice). */
  footerSlot?: React.ReactNode;
}

/**
 * Identity-first mission selector shared by `/book` Wizard Step 2 and Express Shop.
 * Leads every card with its flag, real mission name, full-width 1-line hook, per-card `(i)`
 * blueprint button, and tabular duration/price telemetry, and collapses to a single-row banner
 * when a bookable World Trio mission is locked in from `/experiences`.
 */
export function PackageSelectorStrip({
  options,
  selectedPackage,
  selectedDate = '',
  onSelectPackage,
  onOpenBlueprint,
  language,
  isRTL,
  copy,
  whatIncludedBtn,
  missionLockedSummary = null,
  headingOverride,
  subtitle,
  sectionRef,
  cardDataAttr = 'wizard',
  formatOpenSlots,
  balancedFiveLayout = false,
  footerSlot,
}: PackageSelectorStripProps) {
  const [showAllLengths, setShowAllLengths] = useState(false);
  const { getPackageIdentity, getPackageFormulaBadge } = useBookingSchedulerCopyForLanguage(language);
  const promo45Copy = getPromo45IneligibleCopy(language);
  const heading = headingOverride ?? (selectedPackage.category === 'training' ? copy.selectProBlock : copy.selectMission);
  const formulaBadge = getPackageFormulaBadge(selectedPackage.durationMinutes, selectedPackage.category);
  const useBalancedFive = balancedFiveLayout && options.length === 5;
  const gridClass = useBalancedFive
    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 min-w-0'
    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5 min-w-0';

  if (missionLockedSummary && !showAllLengths) {
    return (
      <MissionLockedBanner
        as={sectionRef ? 'section' : 'div'}
        sectionRef={sectionRef}
        summary={missionLockedSummary}
        label={copy.missionLockedLabel}
        minutesText={copy.minutesShort(missionLockedSummary.minutes)}
        changeLabel={copy.changeFlightLength}
        onExpand={() => setShowAllLengths(true)}
      />
    );
  }

  return (
    <section
      ref={sectionRef}
      className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-6 space-y-4 shadow-lg min-w-0 max-w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2 min-w-0">
            <Clock className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{heading}</span>
          </h2>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {missionLockedSummary && (
            <button
              type="button"
              onClick={() => setShowAllLengths(false)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-700 bg-slate-950/70 px-3 text-xs font-semibold text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors touch-manipulation cursor-pointer"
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
            <ChevronRight className={`w-4 h-4 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Identity-First Mission Cards: Flag + Name → full-width hook → Duration & Price telemetry */}
      <div className={gridClass}>
        {options.map(({ pkg, isSelected, isSoldOut, fromPriceIls, effectiveDurationMinutes, openSlotCount }, index) => {
          const identity = getPackageIdentity(pkg.id, pkg.title);
          const isBestValue = pkg.id === 'pkg-ultimate-90';
          const shownDuration = effectiveDurationMinutes ?? pkg.durationMinutes;
          const availabilityNote = isSoldOut
            ? isPromo45IneligibleDate(pkg.id, selectedDate)
              ? promo45Copy.ineligibleBadge
              : copy.zeroSlotsToday
            : null;
          const spanClass = useBalancedFive ? (index < 3 ? 'lg:col-span-2' : 'lg:col-span-3') : '';
          return (
            <div
              key={pkg.id}
              className={`relative min-w-0 rounded-xl border transition-colors flex flex-col justify-between ${spanClass} ${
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
                {...(cardDataAttr === 'storefront' ? { 'data-booking-package-card': pkg.durationMinutes } : {})}
                aria-pressed={isSelected}
                onClick={() => onSelectPackage(pkg)}
                className={`flex-1 min-h-[84px] min-w-0 w-full p-3 text-start flex flex-col justify-between gap-2 cursor-pointer touch-manipulation rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                  isSelected ? 'pb-2 sm:pb-3' : ''
                }`}
              >
                <div className="space-y-1.5 w-full min-w-0">
                  <div className="space-y-1 pe-11 min-w-0">
                    {identity.flag && <PackageFlagPill flag={identity.flag} isBestValue={isBestValue} />}
                    <div className="text-sm font-semibold text-white leading-snug">{identity.name}</div>
                  </div>
                  {identity.hook && (
                    <p className="text-xs text-slate-300 leading-snug">
                      <BidiText text={identity.hook} />
                    </p>
                  )}
                  {availabilityNote ? (
                    <p className="text-xs text-amber-400 font-medium leading-snug">{availabilityNote}</p>
                  ) : formatOpenSlots && typeof openSlotCount === 'number' ? (
                    <p className="text-xs text-emerald-400 font-medium tabular-nums leading-snug">
                      <span aria-hidden="true">●</span> {formatOpenSlots(openSlotCount)}
                    </p>
                  ) : null}
                </div>

                <div className="pt-2 border-t border-slate-800/80 w-full flex items-center justify-between gap-2 min-w-0">
                  <bdi dir="ltr" className="text-xs font-medium text-slate-300 tabular-nums whitespace-nowrap">
                    {copy.minutesShort(shownDuration)}
                  </bdi>
                  <bdi
                    dir="ltr"
                    className={`text-sm font-bold tabular-nums whitespace-nowrap ${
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
                className={`absolute top-1.5 end-1.5 z-10 inline-flex size-11 sm:size-9 items-center justify-center rounded-lg border transition-colors touch-manipulation cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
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

      {/* Selected mission formula & truthful trust markers (no duplicate shortDesc echo) */}
      <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border ${formulaBadge.cls}`}>
            <Plane className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <BidiText text={formulaBadge.text} />
          </span>
          {packageHasWorldTrio(selectedPackage) && <WorldTrioTrigger openGuideInNewTab />}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{copy.guestsIncluded(selectedPackage.guestSeats)}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{copy.captainIncluded}</span>
          </span>
        </div>
      </div>

      {footerSlot}
    </section>
  );
}
