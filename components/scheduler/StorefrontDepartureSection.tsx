'use client';

import React from 'react';
import { Check, Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { BookingCalendarPicker } from '@/components/scheduler/BookingCalendarPicker';
import type { SchedulerViewModel } from '@/components/scheduler/hooks';
import type { StorefrontCalendarCopy } from '@/components/scheduler/storefront-copy';
import type { FlightSlot, SimulatorPackage } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatCalendarDate } from '@/lib/i18n/calendar-presentation';
import { SLOT_PERIODS } from '@/lib/scheduler/availability-view-model';
import { packagePriceForSlot } from '@/lib/scheduler/mission-calculator';
import { SCHEDULER_STEP1_COPY } from '@/lib/scheduler/package-selector-copy';

export interface StorefrontDepartureSectionProps {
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
  const { t, language, isRTL } = useLanguage();
  const stepCopy = SCHEDULER_STEP1_COPY[language] || SCHEDULER_STEP1_COPY.en;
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
        mobileStatusCountLabel={calendarCopy.openSlotsCount(availableSlotCount)}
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
          {selectedSlot && (
            <span className="text-xs font-mono tabular-nums text-emerald-400 font-semibold">
              {calendarCopy.selectedWindow}{' '}
              <bdi dir="ltr">
                {selectedSlot.startTime}–{effectiveEndTime || selectedSlot.endTime}
              </bdi>{' '}
              ({calendarCopy.maxAvailable(maxAvailableMinutes)})
            </span>
          )}
        </div>

        {loadingSlots ? (
          <div aria-busy="true" className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            <span role="status" className="sr-only">
              {t.booking.loadingDepartures}
            </span>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                aria-hidden="true"
                className="h-14 rounded-xl bg-slate-950/60 border border-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : slotsLoadFailed ? (
          <div className="p-6 rounded-2xl bg-slate-950/90 border border-red-500/30 text-center space-y-4">
            <div role="alert" className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-white">{t.booking.slotsLoadError}</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">{t.booking.slotsLoadErrorHint}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {onRetrySlots && (
                <Button type="button" variant="secondary" size="sm" onClick={onRetrySlots} className="font-mono text-xs">
                  {t.booking.retryLoad}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="booking-next-day"
                disabled={nextDay.beyondHorizon}
                onClick={() => selectCalendarDate(nextDay.date)}
              >
                {calendarCopy.checkNextDay}
              </Button>
            </div>
          </div>
        ) : availableSlotCount === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-950/90 border border-amber-500/30 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-500/10 text-amber-400 mx-auto">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-white">
                {calendarCopy.noSlots(cleanPackageTitle, formatCalendarDate(selectedDate, language))}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {calendarCopy.noSlotsHint}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {zeroSlotAlternatives.map(({ pkg: altPkg, fromPriceIls, effectiveDurationMinutes, requiresClearingDurationAddons }) => (
                <Button
                  key={altPkg.id}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (requiresClearingDurationAddons) onClearDurationAddons?.();
                    onSelectPackage(altPkg);
                  }}
                  className="font-mono text-xs tabular-nums"
                >
                  {calendarCopy.tryFlight(effectiveDurationMinutes, formatCurrency(fromPriceIls))}
                </Button>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="booking-next-day"
                disabled={nextDay.beyondHorizon}
                onClick={() => selectCalendarDate(nextDay.date)}
              >
                {calendarCopy.checkNextDay}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {SLOT_PERIODS.map((period) => {
              const periodSlots = groupedSlots[period];
              if (periodSlots.length === 0) return null;
              const periodLabel = calendarCopy[period];

              return (
                <div key={period} className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-400">
                    {periodLabel}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {periodSlots.map((slot) => {
                      const isSelected = selectedSlot?.id === slot.id;
                      const isRecommended =
                        slot.smartRecommendation === 'optimal_150_pair' ||
                        slot.smartRecommendation === 'friday_30m_closer';
                      const maxWin = slot.maxAvailableMinutes ?? slot.durationMinutes;
                      const slotPrice =
                        effectiveSlotPriceIls ?? packagePriceForSlot(selectedPackage, slot.isPrimeTime);

                      return (
                        <button
                          key={slot.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => onSelectSlot(slot)}
                          className={`relative min-h-[64px] px-3 py-2.5 rounded-xl border text-start transition-colors flex flex-col justify-between gap-1 touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                            isSelected
                              ? 'border-sky-400 bg-sky-500/20 text-white ring-2 ring-sky-400 cursor-pointer'
                              : isRecommended
                              ? 'border-emerald-500/50 bg-emerald-950/20 hover:border-emerald-400 text-white cursor-pointer'
                              : 'border-slate-800 bg-slate-950/80 hover:border-sky-500/50 text-slate-200 cursor-pointer'
                          }`}
                        >
                          {isRecommended && (
                            <span className="inline-flex items-center text-xs font-medium text-emerald-400">
                              {stepCopy.recommended}
                            </span>
                          )}
                          <div className="flex items-center justify-between gap-1.5 w-full">
                            <span className="font-mono text-sm font-bold tabular-nums" dir="ltr">
                              {slot.startTime}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <bdi
                                dir="ltr"
                                className={`text-xs font-mono font-semibold tabular-nums ${
                                  isSelected ? 'text-sky-300' : 'text-emerald-400'
                                }`}
                              >
                                {formatCurrency(slotPrice)}
                              </bdi>
                              {isSelected && (
                                <span className="w-4 h-4 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center shrink-0">
                                  <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-400">
                            {calendarCopy.upToFit(maxWin)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Mobile Quick-Action Confirmation Bar Immediately Below Departure Slots */}
            {selectedSlot?.available && (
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
            )}
          </div>
        )}
      </div>
    </section>
  );
}
