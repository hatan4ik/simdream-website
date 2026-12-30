'use client';

import React, { useState, useRef } from 'react';
import { IntlText } from '@/components/ui/IntlText';
import { BookingCalendarPicker } from '@/components/scheduler/BookingCalendarPicker';
import { DepartureSlotGrid } from '@/components/scheduler/DepartureSlotGrid';
import { PackageInclusionsDialog } from '@/components/scheduler/PackageInclusionsDialog';
import { PackageSelectorStrip, type MissionLockedSummary } from '@/components/scheduler/PackageSelectorStrip';
import { useSchedulerViewModel } from '@/components/scheduler/hooks';
import { FlightAddon, FlightSlot, SimulatorPackage } from '@/types';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import {
  isPromo45IneligibleDate,
  nextPromo45DateRecovery,
  type DurationAvailability,
} from '@/lib/scheduler/availability-view-model';
import { getPromo45IneligibleCopy } from '@/lib/scheduler/promo-45-copy';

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
  const { language, isRTL } = useLanguage();
  const { step1: copy, blueprint: bpCopy, getPackageIdentity } = useBookingSchedulerCopy();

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

  const promo45Copy = getPromo45IneligibleCopy(language);
  const promoIneligible = isPromo45IneligibleDate(selectedPackage.id, selectedDate)
    ? (() => {
        const target = nextPromo45DateRecovery(selectedDate, calendarTodayYmd);
        return {
          title: promo45Copy.ineligibleTitle,
          hint: promo45Copy.ineligibleHint,
          jumpLabel: promo45Copy.jumpToNextPromoDay(formatCalendarDate(target.date, language)),
          targetDate: target.date,
          beyondHorizon: target.beyondHorizon,
        };
      })()
    : undefined;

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
        mobileStatusCountLabel={!loading ? copy.formatAvailableCount(openSlotCount) : undefined}
        mobileJumpLabel={`${copy.selectTime} ↓`}
        onJumpToSlots={() => slotsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      />

      {/* SECTION 2: IDENTITY-FIRST FLIGHT MISSION SELECTOR */}
      <PackageSelectorStrip
        options={durationOptions}
        selectedPackage={selectedPackage}
        selectedDate={selectedDate}
        onSelectPackage={onSelectPackage}
        onOpenBlueprint={setBlueprintModalPackage}
        language={language}
        isRTL={isRTL}
        copy={copy}
        whatIncludedBtn={bpCopy.whatIncludedBtn}
        missionLockedSummary={missionLockedSummary}
      />

      {/* SECTION 3: CLEAN DEPARTURE TIME SLOTS */}
      <div
        id="booking-departure-slots"
        ref={slotsSectionRef}
        className="scroll-mt-28 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-6 space-y-5 shadow-lg min-w-0 max-w-full"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-white">
              {copy.selectTime} — <IntlText className="text-sky-400">{formatCalendarDate(selectedDate, language)}</IntlText>
            </h2>
          </div>
          {!loading && (
            <span className="text-xs font-medium tabular-nums text-emerald-400">
              {copy.formatAvailableCount(openSlotCount)}
            </span>
          )}
        </div>

        <DepartureSlotGrid
          variant="wizard"
          loading={loading}
          slotsLoadFailed={slotsLoadFailed}
          onRetrySlots={onRetrySlots}
          openSlotCount={openSlotCount}
          slotsByPeriod={slotsByPeriod}
          periodLabels={{ morning: copy.morning, afternoon: copy.afternoon, evening: copy.evening }}
          selectedPackage={selectedPackage}
          selectedSlot={selectedSlot}
          onSelectSlot={onSelectSlot}
          effectiveSlotDurationMinutes={effectiveSlotDurationMinutes}
          effectiveSlotPriceIls={effectiveSlotPriceIls}
          recommendedLabel={copy.recommended}
          noSlotsTitle={copy.noSlotsForDuration}
          promoIneligible={promoIneligible}
          checkNextDayLabel={copy.checkNextDay}
          nextDay={nextDay}
          onSelectDate={handleSelectDate}
          zeroSlotAlternatives={alternativeDurations}
          formatAlternativeLabel={({ pkg, effectiveDurationMinutes }) => {
            const altIdentity = getPackageIdentity(pkg.id, pkg.title);
            return copy.tryMission(altIdentity.name, effectiveDurationMinutes);
          }}
          onSelectPackage={onSelectPackage}
          onClearDurationAddons={onClearDurationAddons}
        />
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
          panelClassName="relative max-w-2xl w-full rounded-2xl border border-sky-500/40 bg-slate-900 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90dvh] overflow-y-auto overscroll-contain text-start"
          selectButtonClassName="w-full sm:w-auto"
        />
      )}
    </div>
  );
}
