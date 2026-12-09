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

export interface StorefrontDepartureSectionProps {
  selectedDate: string;
  calendarTodayYmd: string;
  viewModel: SchedulerViewModel;
  selectedSlot: FlightSlot | null;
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
  selectedSlot,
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
    <section className="p-4 sm:p-6 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4 sm:space-y-5">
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
                disabled={nextDay.beyondHorizon}
                onClick={() => selectCalendarDate(nextDay.date)}
                className="font-mono text-xs text-sky-400 border-sky-500/40 hover:bg-sky-500/10"
              >
                {calendarCopy.checkNextDay}
              </Button>
            </div>
          </div>
        ) : availableSlotCount === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-950/90 border border-amber-500/30 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-500/10 text-amber-400 mx-auto">
              <Clock className="w-5 h-5" />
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
                disabled={nextDay.beyondHorizon}
                onClick={() => selectCalendarDate(nextDay.date)}
                className="font-mono text-xs text-sky-400 border-sky-500/40 hover:bg-sky-500/10"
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
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    {periodSlots.map((slot) => {
                      const isSelected = selectedSlot?.id === slot.id;
                      const isOptimal = slot.smartRecommendation === 'optimal_150_pair';
                      const maxWin = slot.maxAvailableMinutes ?? slot.durationMinutes;

                      return (
                        <button
                          key={slot.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => onSelectSlot(slot)}
                          className={`relative min-h-[56px] px-3 py-2.5 rounded-xl border text-start transition-colors flex flex-col justify-between touch-manipulation select-none ${
                            isSelected
                              ? 'border-amber-400 bg-amber-500/15 text-white ring-1 ring-amber-400/50 cursor-pointer'
                              : isOptimal
                              ? 'border-emerald-500/40 bg-emerald-950/20 hover:border-emerald-400 text-white cursor-pointer'
                              : 'border-slate-800 bg-slate-950/80 hover:border-sky-500/50 text-slate-200 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-sm font-bold tabular-nums" dir="ltr">
                              {slot.startTime}
                            </span>
                            {isSelected ? (
                              <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                            ) : isOptimal ? (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                            ) : null}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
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
              <div className="lg:hidden mt-3 p-3.5 rounded-xl border border-amber-500/40 bg-slate-950/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs font-mono tabular-nums space-y-0.5">
                  <div className="text-emerald-400 font-semibold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{formatCalendarDate(selectedDate, language)}</span>
                    <bdi dir="ltr" className="text-amber-400">
                      • {selectedSlot.startTime}–{effectiveEndTime || selectedSlot.endTime}
                    </bdi>
                  </div>
                  <div className="text-xs text-slate-300 tabular-nums">
                    {cleanPackageTitle} ({totalDurationMinutes}m • {formatCurrency(totalIls)})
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
                    className="flex-1 sm:flex-initial px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 touch-manipulation cursor-pointer"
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
