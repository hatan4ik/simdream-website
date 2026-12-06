'use client';

import React, { useState, useRef } from 'react';
import { Sparkles, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IntlText } from '@/components/ui/IntlText';
import { BookingCalendarPicker } from '@/components/scheduler/BookingCalendarPicker';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { PackageSelectorStrip, type MissionLockedSummary } from '@/components/scheduler/PackageSelectorStrip';
import { useSchedulerViewModel } from '@/components/scheduler/hooks';
import { FlightAddon, FlightSlot, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { SLOT_PERIODS, type DurationAvailability } from '@/lib/scheduler/availability-view-model';
import { addMinutesToTime, packagePriceForSlot } from '@/lib/scheduler/mission-calculator';
import { getPackageIdentity, SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';
import { BOOKING_BLUEPRINT_COPY } from '@/lib/i18n/booking-blueprint-copy';

interface KantorovichCalendarSchedulerProps {
  selectedDate: string;
  /** Hydration-safe Israel business date supplied by the booking page. */
  calendarTodayYmd: string;
  onSelectDate: (date: string) => void;
  selectedPackage: SimulatorPackage;
  packages: SimulatorPackage[];
  onSelectPackage: (pkg: SimulatorPackage) => void;
  slots: FlightSlot[];
  selectedSlot: FlightSlot | null;
  onSelectSlot: (slot: FlightSlot) => void;
  durationAvailability?: DurationAvailability;
  loading: boolean;
  /** The availability request failed: show the error and a retry, never a sold-out day (REL-10). */
  slotsLoadFailed?: boolean;
  onRetrySlots?: () => void;
  /** When a preselected add-on promo upgrades the grid (e.g. 60m -> 90m), show the real slot end time and price. */
  effectiveSlotDurationMinutes?: number;
  effectiveSlotPriceIls?: number;
  /** Active add-ons so mission cards & zero-slot recovery reflect upgraded duration, price and open slots. */
  selectedAddonIds?: readonly string[];
  addons?: readonly FlightAddon[];
  /** Clears time-extending add-ons when a zero-slot fallback requires the base flight duration. */
  onClearDurationAddons?: () => void;
  /** Collapses the package selector to a focused locked-mission summary on deep-linked World Trio bookings. */
  missionLockedSummary?: MissionLockedSummary | null;
}

export function KantorovichCalendarScheduler({
  selectedDate,
  calendarTodayYmd,
  onSelectDate,
  selectedPackage,
  packages,
  onSelectPackage,
  slots,
  selectedSlot,
  onSelectSlot,
  durationAvailability,
  loading,
  slotsLoadFailed = false,
  onRetrySlots,
  effectiveSlotDurationMinutes,
  effectiveSlotPriceIls,
  selectedAddonIds,
  addons,
  onClearDurationAddons,
  missionLockedSummary = null,
}: KantorovichCalendarSchedulerProps) {
  const { t, language, isRTL } = useLanguage();
  const copy = SCHEDULER_STEP1_COPY[language] || SCHEDULER_STEP1_COPY.en;
  const bpCopy = BOOKING_BLUEPRINT_COPY[language] || BOOKING_BLUEPRINT_COPY.en;

  const [blueprintModalPackage, setBlueprintModalPackage] = useState<SimulatorPackage | null>(null);
  const slotsSectionRef = useRef<HTMLDivElement>(null);

  // Availability, calendar and zero-slot recovery are shared with the storefront (AGENTS.md §4.4).
  // One option per duration; every duration stays visible (rule 1), so the 45m promo on a Saturday
  // shows its "0 slots" badge instead of disappearing. Recovery offers only durations of this scope
  // with open departures that day (rule 3).
  const {
    calendarMode,
    setCalendarMode,
    viewMonthDate,
    browseMonth,
    weekDays,
    maxDate,
    weekdayNames,
    monthGridDays,
    selectDate: handleSelectDate,
    openSlotCount,
    slotsByPeriod,
    packageOptions: durationOptions,
    zeroSlotAlternatives: alternativeDurations,
    nextDay,
  } = useSchedulerViewModel({
    selectedDate,
    calendarTodayYmd,
    language,
    onSelectDate,
    slots,
    packages,
    selectedPackage,
    durationAvailability,
    layout: 'per-duration',
    selectedAddonIds,
    addons,
  });

  // Open slots only (booked and internally locked slots are never listed), in Morning, Afternoon
  // and Evening groups; an empty group is not shown.
  const cleanPeriodGroups = SLOT_PERIODS.map((id) => ({ id, label: copy[id], items: slotsByPeriod[id] })).filter(
    (g) => g.items.length > 0
  );

  return (
    <div className="space-y-6 select-none" style={{ touchAction: 'manipulation' }}>
      {/* SECTION 1: MOBILE-OPTIMIZED CALENDAR PICKER */}
      <BookingCalendarPicker
        variant="wizard"
        title={copy.selectDate}
        calendarMode={calendarMode}
        onCalendarModeChange={setCalendarMode}
        selectedDate={selectedDate}
        calendarTodayYmd={calendarTodayYmd}
        viewMonthDate={viewMonthDate}
        onBrowseMonth={browseMonth}
        weekDays={weekDays}
        maxDate={maxDate}
        weekdayNames={weekdayNames}
        monthGridDays={monthGridDays}
        onSelectDate={handleSelectDate}
        language={language}
        isRTL={isRTL}
        viewWeekLabel={copy.viewWeek}
        viewMonthLabel={copy.viewMonth}
        previousMonthLabel={copy.previousMonth}
        nextMonthLabel={copy.nextMonth}
        mobileStatusCountLabel={!(loading && openSlotCount === 0) ? copy.formatAvailableCount(openSlotCount) : undefined}
        mobileJumpLabel={`${copy.selectTime} ↓`}
        onJumpToSlots={() => slotsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      />

      {/* SECTION 2: IDENTITY-FIRST FLIGHT MISSION SELECTOR */}
      <PackageSelectorStrip
        options={durationOptions}
        selectedPackage={selectedPackage}
        onSelectPackage={onSelectPackage}
        onOpenBlueprint={setBlueprintModalPackage}
        language={language}
        isRTL={isRTL}
        copy={copy}
        whatIncludedBtn={bpCopy.whatIncludedBtn}
        missionLockedSummary={missionLockedSummary}
      />

      {/* SECTION 3: CLEAN DEPARTURE TIME SLOTS */}
      <div ref={slotsSectionRef} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-6 space-y-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white">
              {copy.selectTime} — <IntlText className="text-sky-400">{formatCalendarDate(selectedDate, language)}</IntlText>
            </h2>
          </div>
          <span className="text-xs font-mono text-emerald-400">
            {!(loading && openSlotCount === 0) && copy.formatAvailableCount(openSlotCount)}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div
                key={n}
                className="h-16 rounded-xl bg-slate-950/60 border border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : slotsLoadFailed ? (
          <div data-wizard-slots-failed className="p-6 rounded-xl bg-slate-950/90 border border-red-500/30 text-center space-y-4">
            <div role="alert" className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-white">{t.booking.slotsLoadError}</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">{t.booking.slotsLoadErrorHint}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {onRetrySlots && (
                <Button type="button" variant="secondary" size="sm" onClick={onRetrySlots}>
                  {t.booking.retryLoad}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-sky-500/50 text-sky-300 hover:bg-sky-500/10"
                disabled={nextDay.beyondHorizon}
                onClick={() => handleSelectDate(nextDay.date)}
              >
                {copy.checkNextDay}
              </Button>
            </div>
          </div>
        ) : openSlotCount === 0 ? (
          <div className="p-6 rounded-xl bg-slate-950/70 border border-slate-800 text-center space-y-4">
            <p className="text-sm text-slate-300">{copy.noSlotsForDuration}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-sky-500/50 text-sky-300 hover:bg-sky-500/10"
                disabled={nextDay.beyondHorizon}
                onClick={() => {
                  handleSelectDate(nextDay.date);
                }}
              >
                {copy.checkNextDay}
              </Button>
              {alternativeDurations.map(({ pkg, effectiveDurationMinutes, requiresClearingDurationAddons }) => {
                const altIdentity = getPackageIdentity(pkg.id, language, pkg.title);
                return (
                  <Button
                    key={pkg.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    data-wizard-try-duration={effectiveDurationMinutes}
                    onClick={() => {
                      if (requiresClearingDurationAddons) onClearDurationAddons?.();
                      onSelectPackage(pkg);
                    }}
                  >
                    {copy.tryMission(altIdentity.name, effectiveDurationMinutes)}
                  </Button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {cleanPeriodGroups.map((group) => (
              <div key={group.id} className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {group.label}
                </h3>

                {/* 2 columns on iPhone for generous tap targets, 3 on tablet, 4 on desktop */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {group.items.map((slot) => {
                    const isSelected = selectedSlot?.id === slot.id;
                    const isRecommended =
                      slot.smartRecommendation === 'optimal_150_pair' ||
                      slot.smartRecommendation === 'friday_30m_closer';
                    const slotDuration = effectiveSlotDurationMinutes ?? selectedPackage.durationMinutes;
                    const slotPrice =
                      effectiveSlotPriceIls ?? packagePriceForSlot(selectedPackage, slot.isPrimeTime);

                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => onSelectSlot(slot)}
                        className={`scroll-mb-56 relative min-h-[64px] px-3.5 py-3 rounded-xl border text-left transition-all flex flex-col justify-center ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 ring-2 ring-sky-400 shadow-glow'
                            : isRecommended
                            ? 'border-emerald-500/60 bg-emerald-950/20 hover:border-emerald-400'
                            : 'border-slate-800 bg-slate-950/80 hover:border-slate-700'
                        }`}
                      >
                        {isRecommended && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 mb-0.5">
                            <Sparkles className="w-3 h-3" />
                            {copy.recommended}
                          </span>
                        )}

                        <div className="flex items-center justify-between w-full gap-1">
                          <span
                            className="text-base sm:text-lg font-black text-white font-mono tracking-tight"
                            dir="ltr"
                          >
                            {slot.startTime}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-xs sm:text-sm font-mono font-bold ${
                                isSelected ? 'text-sky-300' : 'text-emerald-400'
                              }`}
                            >
                              {formatCurrency(slotPrice)}
                            </span>
                            {isSelected && (
                              <span className="w-4 h-4 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="text-[11px] font-mono text-slate-400" dir="ltr">
                          {slot.startTime} – {addMinutesToTime(slot.startTime, slotDuration)} ({slotDuration}m)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* =====================================================================
          MISSION BLUEPRINT / WHAT'S INCLUDED INTERACTIVE MODAL DIALOG
         ===================================================================== */}
      {blueprintModalPackage && (
        <PackageInclusionsDialog
          pkg={blueprintModalPackage}
          copy={bpCopy}
          isRTL={isRTL}
          onClose={() => setBlueprintModalPackage(null)}
          onSelect={onSelectPackage}
          overlayClassName="bg-slate-950/80 backdrop-blur-md items-center justify-center p-4 px-safe-area-4 pb-safe-area-4 animate-in fade-in"
          panelClassName="relative max-w-2xl w-full rounded-2xl border-2 border-sky-500/40 bg-slate-900 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto text-left rtl:text-right"
          selectButtonClassName="w-full sm:w-auto font-black bg-sky-500 hover:bg-sky-400 text-slate-950 px-6 shadow-glow"
        />
      )}
    </div>
  );
}
