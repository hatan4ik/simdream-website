'use client';

import React from 'react';
import { Check, Clock } from 'lucide-react';
import { BookingCalendarPicker } from '@/components/scheduler/BookingCalendarPicker';
import { DepartureSlotGrid } from '@/components/scheduler/DepartureSlotGrid';
import type { SchedulerViewModel } from '@/components/scheduler/hooks';
import type { StorefrontCalendarCopy } from '@/components/scheduler/storefront-copy';
import type { FlightSlot, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { useBookingSchedulerCopy } from '@/lib/i18n/use-booking-scheduler-copy';
import { isPromo45IneligibleDate, nextPromo45DateRecovery } from '@/lib/scheduler/availability-view-model';
import { getPromo45IneligibleCopy } from '@/lib/scheduler/promo-45-copy';

interface StorefrontDepartureSectionProps {
  selectedDate: string;
  calendarTodayYmd: string;
  viewModel: SchedulerViewModel;
  selectedPackage: SimulatorPackage;
  selectedSlot: FlightSlot | null;
  effectiveSlotPriceIls?: number;
  onSelectSlot: (slot: FlightSlot) => void;
  onSelectPackage: (pkg: SimulatorPackage) => void;
  onClearDurationAddons?: () => void;
  loadingSlots: boolean;
  slotsLoadFailed: boolean;
  onRetrySlots?: () => void;
  cleanPackageTitle: string;
  effectiveEndTime: string;
  maxAvailableMinutes: number;
  totalDurationMinutes: number;
  totalIls: number;
  packagesActionLabel: string;
  calendarCopy: StorefrontCalendarCopy;
  slotsContainerRef: React.RefObject<HTMLDivElement | null>;
  onScrollToSlots: () => void;
  onScrollToPackages: () => void;
  onScrollToBuyBox: () => void;
}

export function StorefrontDepartureSection({
  selectedDate,
  calendarTodayYmd,
  viewModel,
  selectedPackage,
  selectedSlot,
  effectiveSlotPriceIls,
  onSelectSlot,
  onSelectPackage,
  onClearDurationAddons,
  loadingSlots,
  slotsLoadFailed,
  onRetrySlots,
  cleanPackageTitle,
  effectiveEndTime,
  maxAvailableMinutes,
  totalDurationMinutes,
  totalIls,
  packagesActionLabel,
  calendarCopy,
  slotsContainerRef,
  onScrollToSlots,
  onScrollToPackages,
  onScrollToBuyBox,
}: StorefrontDepartureSectionProps) {
  const { language, isRTL } = useLanguage();
  const { step1: stepCopy } = useBookingSchedulerCopy();
  const {
    calendarMode,
    setCalendarMode,
    viewMonthDate,
    browseMonth,
    weekDays,
    maxDate,
    weekdayNames,
    monthGridDays,
    selectDate: selectCalendarDate,
    openSlotCount: availableSlotCount,
    slotsByPeriod: groupedSlots,
    zeroSlotAlternatives,
    nextDay,
  } = viewModel;

  const hasValidSelectedSlot = !loadingSlots && Boolean(selectedSlot && selectedSlot.date === selectedDate);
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
    <section
      id="storefront-departure-section"
      className="p-4 sm:p-6 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4 sm:space-y-5"
    >
      <BookingCalendarPicker
        variant="storefront"
        title={calendarCopy.departureTitle}
        subtitle={calendarCopy.departureSubtitle}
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
        onSelectDate={selectCalendarDate}
        language={language}
        isRTL={isRTL}
        viewWeekLabel={calendarCopy.viewWeek}
        viewMonthLabel={calendarCopy.viewMonth}
        previousMonthLabel={calendarCopy.previousMonth}
        nextMonthLabel={calendarCopy.nextMonth}
        mobileStatusCountLabel={loadingSlots ? undefined : calendarCopy.openSlotsCount(availableSlotCount)}
        mobileJumpLabel={calendarCopy.jumpToTimes}
        onJumpToSlots={onScrollToSlots}
      />

      {/* Departure Time Slots */}
      <div ref={slotsContainerRef} className="pt-2 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span>{calendarCopy.departureSlots(formatCalendarDate(selectedDate, language))}</span>
          </span>
          {hasValidSelectedSlot && selectedSlot && (
            <span className="text-xs font-mono tabular-nums text-emerald-400 font-semibold">
              {calendarCopy.selectedWindow}{' '}
              <bdi dir="ltr">
                {selectedSlot.startTime}–{effectiveEndTime || selectedSlot.endTime}
              </bdi>{' '}
              ({calendarCopy.maxAvailable(maxAvailableMinutes)})
            </span>
          )}
        </div>

        <DepartureSlotGrid
          variant="storefront"
          loading={loadingSlots}
          slotsLoadFailed={slotsLoadFailed}
          onRetrySlots={onRetrySlots}
          openSlotCount={availableSlotCount}
          slotsByPeriod={groupedSlots}
          periodLabels={{
            morning: calendarCopy.morning,
            afternoon: calendarCopy.afternoon,
            evening: calendarCopy.evening,
          }}
          selectedPackage={selectedPackage}
          selectedSlot={selectedSlot}
          onSelectSlot={onSelectSlot}
          effectiveSlotPriceIls={effectiveSlotPriceIls}
          recommendedLabel={stepCopy.recommended}
          formatSlotSubtitle={(slot) => calendarCopy.upToFit(slot.maxAvailableMinutes ?? slot.durationMinutes)}
          noSlotsTitle={calendarCopy.noSlots(cleanPackageTitle, formatCalendarDate(selectedDate, language))}
          noSlotsHint={calendarCopy.noSlotsHint}
          promoIneligible={promoIneligible}
          checkNextDayLabel={calendarCopy.checkNextDay}
          nextDay={nextDay}
          onSelectDate={selectCalendarDate}
          zeroSlotAlternatives={zeroSlotAlternatives}
          formatAlternativeLabel={({ effectiveDurationMinutes, fromPriceIls }) =>
            calendarCopy.tryFlight(effectiveDurationMinutes, formatCurrency(fromPriceIls))
          }
          onSelectPackage={onSelectPackage}
          onClearDurationAddons={onClearDurationAddons}
          footer={
            hasValidSelectedSlot && selectedSlot?.available ? (
              <div className="lg:hidden mt-3 p-3.5 rounded-xl border border-sky-500/40 bg-slate-950/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs font-mono tabular-nums space-y-0.5">
                  <div className="text-emerald-400 font-semibold flex flex-wrap items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{formatCalendarDate(selectedDate, language)}</span>
                    <span aria-hidden="true">•</span>
                    <bdi dir="ltr" className="text-sky-400">
                      {selectedSlot.startTime}–{effectiveEndTime || selectedSlot.endTime}
                    </bdi>
                  </div>
                  <div className="text-xs text-slate-300 tabular-nums">
                    {cleanPackageTitle} (<bdi dir="ltr">{calendarCopy.minutes(totalDurationMinutes)}</bdi>{' '}
                    <span aria-hidden="true">•</span> <bdi dir="ltr">{formatCurrency(totalIls)}</bdi>)
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onScrollToPackages}
                    className="flex-1 sm:flex-initial px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 text-xs font-mono font-semibold hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer"
                  >
                    {packagesActionLabel}
                  </button>
                  <button
                    type="button"
                    onClick={onScrollToBuyBox}
                    className="flex-1 sm:flex-initial px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-mono font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer"
                  >
                    {calendarCopy.jumpToCheckout}
                  </button>
                </div>
              </div>
            ) : null
          }
        />
      </div>
    </section>
  );
}
