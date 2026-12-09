'use client';

import React from 'react';
import { Check, ChevronRight, Layers } from 'lucide-react';
import type { SchedulerViewModel } from '@/components/scheduler/hooks';
import type { StorefrontCalendarCopy } from '@/components/scheduler/storefront-copy';
import type { SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import type { Language } from '@/lib/i18n/translations';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { sanitizePackageTitle } from '@/lib/scheduler/mission-calculator';
import { getPackageFormulaBadge } from '@/lib/scheduler/package-presentation';
import { getPackageIdentity } from '@/lib/scheduler/package-selector-copy';

export interface StorefrontPackagesSectionProps {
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
}: StorefrontPackagesSectionProps) {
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
        <span className="text-xs font-mono tabular-nums text-slate-400">
          {calendarCopy.edition}:{' '}
          <strong className="text-amber-400">
            {selectedIdentityName} · <bdi dir="ltr">{calendarCopy.minutes(totalDurationMinutes)}</bdi>
          </strong>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visiblePackages.map(({ pkg, isSelected, isSoldOut, openSlotCount: slotCount, fromPriceIls: displayPrice, effectiveDurationMinutes }) => {
          const isAvailable = !isSoldOut;
          const identity = getPackageIdentity(pkg.id, language, sanitizePackageTitle(pkg.title));
          const formulaBadge = getPackageFormulaBadge(pkg.durationMinutes, pkg.category, language);

          return (
            // The card is a real button; the blueprint trigger sits beside it, never inside it,
            // so neither control is nested in the other (keyboard and screen readers work).
            <div key={pkg.id} className="flex flex-col gap-1.5">
              <button
                type="button"
                data-booking-package-card={pkg.durationMinutes}
                aria-pressed={isSelected}
                onClick={() => onSelectPackage(pkg)}
                className={`flex-1 min-h-72 p-4 rounded-2xl border text-start transition-colors flex flex-col justify-between relative cursor-pointer ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/10 ring-1 ring-amber-400/50'
                    : !isAvailable
                    ? 'border-slate-800/60 bg-slate-950/40 hover:border-slate-700'
                    : 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-base text-white leading-snug">{identity.name}</div>
                    {!isAvailable ? (
                      <span className="shrink-0 text-[10px] font-mono text-amber-400 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded">
                        {calendarCopy.noSlotsToday}
                      </span>
                    ) : identity.flag ? (
                      <span
                        className={`shrink-0 text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                          isSelected
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                        }`}
                      >
                        {identity.flag}
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{identity.hook}</p>

                  {/* Formula Pill (What is included at a glance) */}
                  <div
                    className={`inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border leading-tight ${formulaBadge.cls}`}
                  >
                    <span>{formulaBadge.text}</span>
                  </div>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-800/80 flex items-baseline justify-between gap-2">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-bold font-mono tabular-nums text-white">
                        {formatCurrency(displayPrice)}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-sky-300">
                        <bdi dir="ltr">{calendarCopy.minutes(effectiveDurationMinutes ?? pkg.durationMinutes)}</bdi>
                      </span>
                    </div>
                    <div className="text-xs font-mono tabular-nums">
                      {!isAvailable ? (
                        <span className="text-amber-400">● {calendarCopy.noSlotsToday}</span>
                      ) : (
                        <span className="text-emerald-400">● {calendarCopy.slotsOpenToday(slotCount)}</span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-mono font-semibold px-2.5 py-1 rounded-lg shrink-0 ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950'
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
                className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 text-sm font-semibold text-sky-200 hover:border-sky-400/60 hover:bg-sky-500/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors touch-manipulation"
              >
                <span>{whatIncludedBtn}</span>
                <ChevronRight className={`w-4 h-4 shrink-0 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
