'use client';

import React from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import { IntlText } from '@/components/ui/IntlText';
import { BookingMonthPager } from '@/components/scheduler/BookingMonthPager';
import { BookingWeekPager } from '@/components/scheduler/BookingWeekPager';
import type { CalendarMode, SchedulerViewModel } from '@/components/scheduler/hooks';
import type { Language } from '@/lib/i18n/translations';
import { formatCalendarDate, formatCalendarDayNumber } from '@/lib/i18n/calendar-presentation';

export interface BookingCalendarPickerProps {
  variant: 'wizard' | 'storefront';
  title: string;
  subtitle?: string;
  calendarMode: CalendarMode;
  onCalendarModeChange: (mode: CalendarMode) => void;
  selectedDate: string;
  calendarTodayYmd: string;
  viewMonthDate: Date;
  onBrowseMonth: (month: Date) => void;
  weekDays: SchedulerViewModel['weekDays'];
  maxDate: string;
  weekdayNames: string[];
  monthGridDays: SchedulerViewModel['monthGridDays'];
  onSelectDate: (date: string) => void;
  language: Language;
  isRTL: boolean;
  viewWeekLabel: string;
  viewMonthLabel: string;
  previousMonthLabel: string;
  nextMonthLabel: string;
  mobileStatusCountLabel?: string;
  mobileJumpLabel: string;
  onJumpToSlots: () => void;
}

export function BookingCalendarPicker({
  variant,
  title,
  subtitle,
  calendarMode,
  onCalendarModeChange,
  selectedDate,
  calendarTodayYmd,
  viewMonthDate,
  onBrowseMonth,
  weekDays,
  maxDate,
  weekdayNames,
  monthGridDays,
  onSelectDate,
  language,
  isRTL,
  viewWeekLabel,
  viewMonthLabel,
  previousMonthLabel,
  nextMonthLabel,
  mobileStatusCountLabel,
  mobileJumpLabel,
  onJumpToSlots,
}: BookingCalendarPickerProps) {
  const isWizard = variant === 'wizard';

  const renderModeButtons = () => (
    <div
      className={
        isWizard
          ? 'inline-flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800'
          : 'inline-flex rounded-xl bg-slate-950 p-1 border border-slate-800'
      }
    >
      {(['week', 'month'] as const).map((mode) => {
        const active = calendarMode === mode;
        const label = mode === 'week' ? viewWeekLabel : viewMonthLabel;
        const className = isWizard
          ? `px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              active ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`
          : `min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all touch-manipulation cursor-pointer ${
              active ? 'bg-sky-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={active}
            onClick={() => onCalendarModeChange(mode)}
            className={className}
          >
            {label}
          </button>
        );
      })}
    </div>
  );

  const renderMonthCell = (cell: SchedulerViewModel['monthGridDays'][number]) => {
    const isSelected = cell.dateStr === selectedDate;
    const isDisabled = cell.isPast || cell.isBeyondHorizon;
    const cellClassName = isWizard
      ? `scroll-mb-56 min-h-[48px] min-w-[48px] h-12 w-12 rounded-xl border text-center font-semibold text-sm transition-colors flex items-center justify-center touch-manipulation select-none ${
          isDisabled
            ? 'opacity-25 border-transparent text-slate-600 cursor-not-allowed'
            : isSelected
            ? 'border-sky-400 bg-sky-500 text-slate-950 font-black shadow-glow cursor-pointer'
            : cell.isCurrentMonth
            ? 'border-slate-800/80 bg-slate-950/70 text-white hover:border-slate-700 cursor-pointer'
            : 'border-slate-800/50 bg-slate-950/60 text-slate-400 hover:border-slate-700 cursor-pointer'
        }`
      : `min-h-[48px] min-w-[48px] h-12 w-12 rounded-xl border font-mono text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center touch-manipulation select-none ${
          isDisabled
            ? 'border-transparent text-slate-700 opacity-35 cursor-not-allowed'
            : isSelected
            ? 'border-amber-300 bg-amber-400 text-slate-950 font-black shadow-md ring-2 ring-amber-400/40 cursor-pointer'
            : cell.isCurrentMonth
            ? 'border-slate-800/80 bg-slate-900/80 text-slate-200 hover:bg-slate-800 hover:border-slate-700 cursor-pointer'
            : 'border-slate-800/40 bg-slate-950/60 text-slate-400 hover:bg-slate-800 cursor-pointer'
        }`;

    return (
      <button
        key={cell.dateStr}
        type="button"
        data-calendar-date={cell.dateStr}
        aria-label={cell.dayLabel}
        aria-pressed={isSelected}
        disabled={isDisabled}
        onClick={() => onSelectDate(cell.dateStr)}
        className={cellClassName}
      >
        {formatCalendarDayNumber(cell.dayNumber, language)}
      </button>
    );
  };

  const content = (
    <>
      {isWizard ? (
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{title}</span>
          </h2>
          {renderModeButtons()}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-sky-400 shrink-0" />
              <span>{title}</span>
            </h2>
            {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
          </div>
          {renderModeButtons()}
        </div>
      )}

      {calendarMode === 'week' ? (
        <div className="space-y-2.5">
          <BookingWeekPager
            selectedDate={selectedDate}
            calendarTodayYmd={calendarTodayYmd}
            weekStartDate={weekDays[0].dateStr}
            weekEndDate={weekDays[6].dateStr}
            language={language}
            isRTL={isRTL}
            onSelectDate={onSelectDate}
          />
          <div
            role={isWizard ? 'region' : undefined}
            aria-label={isWizard ? title : undefined}
            tabIndex={isWizard ? 0 : undefined}
            className={
              isWizard
                ? 'flex md:grid md:grid-cols-7 gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x snap-mandatory rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400'
                : 'grid grid-cols-7 gap-1 sm:gap-1.5'
            }
          >
            {weekDays.map((day) => {
              const isSelected = day.dateStr === selectedDate;
              const isDisabled =
                (calendarTodayYmd !== '' && day.dateStr < calendarTodayYmd) ||
                (maxDate !== '' && day.dateStr > maxDate);
              const dayNumber = formatCalendarDayNumber(day.dayNumber, language);

              return (
                <button
                  key={day.dateStr}
                  type="button"
                  data-calendar-date={day.dateStr}
                  aria-pressed={isSelected}
                  disabled={isDisabled}
                  onClick={() => onSelectDate(day.dateStr)}
                  className={
                    isWizard
                      ? `scroll-mb-56 snap-start shrink-0 min-w-[68px] sm:min-w-0 min-h-[72px] p-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center disabled:cursor-not-allowed disabled:opacity-35 ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 text-white ring-2 ring-sky-400 shadow-glow'
                            : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                        }`
                      : `min-h-[64px] py-2 px-1 sm:p-2 rounded-xl border text-center transition-all flex flex-col items-center justify-center touch-manipulation select-none cursor-pointer active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                          isSelected
                            ? 'border-amber-400 bg-amber-500/15 text-white shadow-md ring-1 ring-amber-400/50'
                            : 'border-slate-800/90 bg-slate-950/70 hover:border-slate-700 text-slate-300'
                        }`
                  }
                >
                  {isWizard ? (
                    <>
                      <IntlText className={`text-xs font-medium ${isSelected ? 'text-sky-300 font-bold' : 'text-slate-400'}`}>
                        {day.weekdayLabel}
                      </IntlText>
                      <IntlText className="text-lg sm:text-xl font-black text-white leading-tight my-0.5">
                        {dayNumber}
                      </IntlText>
                      <IntlText className="text-xs text-slate-400">{day.monthShortLabel}</IntlText>
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-medium text-slate-400">{day.weekdayLabel}</span>
                      <span className="text-sm sm:text-base font-black font-mono tabular-nums text-white my-0.5">{dayNumber}</span>
                      <span className="text-xs text-slate-400">{day.monthShortLabel}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className={
            isWizard
              ? 'space-y-3'
              : 'p-3 sm:p-4 rounded-xl border border-slate-800 bg-slate-950/80 space-y-3'
          }
        >
          <BookingMonthPager
            viewMonthDate={viewMonthDate}
            selectedDate={selectedDate}
            calendarTodayYmd={calendarTodayYmd}
            language={language}
            isRTL={isRTL}
            previousLabel={previousMonthLabel}
            nextLabel={nextMonthLabel}
            onChangeMonth={onBrowseMonth}
            onToday={() => onSelectDate(calendarTodayYmd)}
          />

          <div
            role="region"
            aria-label={title}
            tabIndex={0}
            className="overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {isWizard ? (
              <>
                <div className="grid min-w-[384px] grid-cols-7 gap-2 text-center text-xs font-medium text-slate-400">
                  {weekdayNames.map((dName, idx) => (
                    <div key={idx} className="py-1">
                      {dName}
                    </div>
                  ))}
                </div>
                <div className="grid min-w-[384px] grid-cols-7 gap-2">
                  {monthGridDays.map(renderMonthCell)}
                </div>
              </>
            ) : (
              <div className="grid min-w-[384px] grid-cols-7 gap-2 text-center">
                {weekdayNames.map((d) => (
                  <div key={d} className="text-xs font-medium text-slate-400 py-1">
                    {d}
                  </div>
                ))}
                {monthGridDays.map(renderMonthCell)}
              </div>
            )}
          </div>

          <div className="lg:hidden pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
            <div className="text-xs font-mono text-slate-300 flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              {isWizard ? (
                <IntlText className="font-bold text-white truncate">{formatCalendarDate(selectedDate, language)}</IntlText>
              ) : (
                <span className="font-bold text-white truncate">{formatCalendarDate(selectedDate, language)}</span>
              )}
              {mobileStatusCountLabel && (
                <span className="text-emerald-400 shrink-0">• {mobileStatusCountLabel}</span>
              )}
            </div>
            <button
              type="button"
              onClick={onJumpToSlots}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 text-xs font-mono font-bold hover:bg-sky-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer"
            >
              {mobileJumpLabel}
            </button>
          </div>
        </div>
      )}
    </>
  );

  if (isWizard) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-6 space-y-4 shadow-lg">
        {content}
      </div>
    );
  }

  return content;
}
