'use client';

import React, { useState } from 'react';
import { Check, ChevronRight, Layers, Users } from 'lucide-react';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import { RecreationalScopeNotice } from '@/components/ui/RecreationalScopeNotice';
import { packageHasWorldTrio } from '@/lib/data/experience-routes-meta';
import type { SchedulerViewModel } from '@/components/scheduler/hooks';
import { MissionLockedBanner, PackageFlagPill, type MissionLockedSummary } from '@/components/scheduler/MissionLockedBanner';
import type { StorefrontCalendarCopy } from '@/components/scheduler/storefront-copy';
import type { SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import type { Language } from '@/lib/i18n/languages';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { useBookingSchedulerCopyForLanguage } from '@/lib/i18n/use-booking-scheduler-copy';
import { isPromo45IneligibleDate } from '@/lib/scheduler/availability-view-model';
import { getPromo45IneligibleCopy } from '@/lib/scheduler/promo-45-copy';
import { sanitizePackageTitle } from '@/lib/scheduler/mission-calculator';

interface StorefrontPackagesSectionProps {
  packagesSectionRef: React.RefObject<HTMLElement | null>;
  selectedDate: string;
  selectedIdentityName: string;
  totalDurationMinutes: number;
  visiblePackages: SchedulerViewModel['packageOptions'];
  onSelectPackage: (pkg: SimulatorPackage) => void;
  onOpenBlueprint: (pkg: SimulatorPackage) => void;
  calendarCopy: StorefrontCalendarCopy;
  whatIncludedBtn: string;
  language: Language;
  isRTL: boolean;
  missionLockedSummary?: MissionLockedSummary | null;
  /** Optional pre-booking scope reminder shown under recreational single-session packages. */
  scopeNotice?: { text: string; linkLabel: string; href: string } | null;
}

export function StorefrontPackagesSection({
  packagesSectionRef,
  selectedDate,
  selectedIdentityName,
  totalDurationMinutes,
  visiblePackages,
  onSelectPackage,
  onOpenBlueprint,
  calendarCopy,
  whatIncludedBtn,
  language,
  isRTL,
  missionLockedSummary = null,
  scopeNotice = null,
}: StorefrontPackagesSectionProps) {
  const [showAllLengths, setShowAllLengths] = useState(false);
  const { step1: stepCopy, getPackageIdentity, getPackageFormulaBadge } = useBookingSchedulerCopyForLanguage(language);
  const promo45Copy = getPromo45IneligibleCopy(language);

  if (missionLockedSummary && !showAllLengths) {
    return (
      <MissionLockedBanner
        as="section"
        sectionRef={packagesSectionRef}
        summary={missionLockedSummary}
        label={stepCopy.missionLockedLabel}
        minutesText={stepCopy.minutesShort(missionLockedSummary.minutes)}
        changeLabel={stepCopy.changeFlightLength}
        onExpand={() => setShowAllLengths(true)}
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
      />
    );
  }

  return (
    <section ref={packagesSectionRef} className="p-4 sm:p-6 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3.5">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <span>{calendarCopy.selectPackageTitle}</span>
          </h2>
          <p className="text-xs text-slate-400">
            {calendarCopy.packagesAvailable(formatCalendarDate(selectedDate, language))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {visiblePackages.some(({ pkg }) => packageHasWorldTrio(pkg)) && (
            <WorldTrioTrigger openGuideInNewTab />
          )}
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {calendarCopy.edition}:{' '}
            <strong className="text-sky-400">
              {selectedIdentityName} <span aria-hidden="true">·</span>{' '}
              <bdi dir="ltr">{calendarCopy.minutes(totalDurationMinutes)}</bdi>
            </strong>
          </span>
          {missionLockedSummary && (
            <button
              type="button"
              onClick={() => setShowAllLengths(false)}
              className="inline-flex min-h-9 items-center rounded-lg border border-slate-700 bg-slate-950/70 px-3 text-xs font-semibold text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors touch-manipulation cursor-pointer"
            >
              {stepCopy.hideFlightLengths}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visiblePackages.map(({ pkg, isSelected, isSoldOut, openSlotCount: slotCount, fromPriceIls: displayPrice, effectiveDurationMinutes }) => {
          const isAvailable = !isSoldOut;
          const identity = getPackageIdentity(pkg.id, sanitizePackageTitle(pkg.title));
          const isBestValue = pkg.id === 'pkg-ultimate-90';
          const shownDuration = isSelected ? (effectiveDurationMinutes ?? pkg.durationMinutes) : pkg.durationMinutes;
          const formulaBadge = getPackageFormulaBadge(shownDuration, pkg.category);

          return (
            // The card is a real button; the blueprint trigger sits beside it, never inside it,
            // so neither control is nested in the other (keyboard and screen readers work).
            <div key={pkg.id} className="flex flex-col gap-1.5 min-w-0">
              <button
                type="button"
                data-booking-package-card={pkg.durationMinutes}
                aria-pressed={isSelected}
                onClick={() => onSelectPackage(pkg)}
                className={`flex-1 min-h-72 p-4 rounded-2xl border text-start transition-colors flex flex-col justify-between relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isSelected
                    ? 'border-sky-400 bg-sky-500/20 ring-2 ring-sky-400'
                    : !isAvailable
                    ? 'border-slate-800/60 bg-slate-950/40 hover:border-slate-700'
                    : 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
                }`}
              >
                <div className="space-y-2.5 w-full">
                  <div className="space-y-1.5">
                    {identity.flag && (
                      <PackageFlagPill
                        flag={identity.flag}
                        isBestValue={isBestValue}
                        className="text-xs font-mono font-semibold px-2 py-0.5"
                      />
                    )}
                    <div className="font-bold text-base text-white leading-snug">{identity.name}</div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{identity.hook}</p>

                  {/* Formula Pill (What is included at a glance) */}
                  <div
                    className={`inline-flex items-center gap-1 text-xs font-mono px-2 py-0.5 rounded border leading-tight ${formulaBadge.cls}`}
                  >
                    <span>{formulaBadge.text}</span>
                  </div>

                  {pkg.category !== 'corporate' && pkg.guestSeats > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-300">
                      <Users className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                      <span>{stepCopy.guestsIncluded(pkg.guestSeats)}</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 mt-3 border-t border-slate-800/80 w-full flex flex-wrap items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <bdi dir="ltr" className="text-lg font-bold font-mono tabular-nums text-white">
                        {formatCurrency(displayPrice)}
                      </bdi>
                      <span className="text-xs font-mono tabular-nums text-sky-300">
                        <bdi dir="ltr">{calendarCopy.minutes(effectiveDurationMinutes ?? pkg.durationMinutes)}</bdi>
                      </span>
                    </div>
                    <div className="text-xs font-mono tabular-nums">
                      {!isAvailable ? (
                        <span className="text-amber-400">
                          <span aria-hidden="true">●</span>{' '}
                          {isPromo45IneligibleDate(pkg.id, selectedDate)
                            ? promo45Copy.ineligibleBadge
                            : calendarCopy.noSlotsToday}
                        </span>
                      ) : (
                        <span className="text-emerald-400">
                          <span aria-hidden="true">●</span> {calendarCopy.slotsOpenToday(slotCount)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-mono font-semibold px-2.5 py-1 rounded-lg shrink-0 ${
                      isSelected
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{calendarCopy.selected}</span>
                      </>
                    ) : (
                      calendarCopy.select
                    )}
                  </span>
                </div>
              </button>
              {/* A visible, touch-friendly package-inclusions control separate from the card button. */}
              <button
                type="button"
                data-package-details-trigger
                onClick={() => onOpenBlueprint(pkg)}
                className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 text-sm font-semibold text-sky-200 hover:border-sky-400/60 hover:bg-sky-500/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors touch-manipulation cursor-pointer"
              >
                <span>{whatIncludedBtn}</span>
                <ChevronRight className={`w-4 h-4 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {scopeNotice && (
        <RecreationalScopeNotice
          text={scopeNotice.text}
          linkLabel={scopeNotice.linkLabel}
          href={scopeNotice.href}
          isRTL={isRTL}
        />
      )}
    </section>
  );
}
