'use client';

import React from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import { IntlText } from '@/components/ui/IntlText';
import { BookingPeriodPager } from '@/components/scheduler/BookingPeriodPager';
import type { CalendarMode, SchedulerViewModel } from '@/components/scheduler/hooks';
import type { Language } from '@/lib/i18n/translations';
import { formatCalendarDate, formatCalendarDayNumber } from '@/lib/i18n/calendar-presentation';

interface BookingCalendarPickerProps {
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
          ? 'inline-flex flex-wrap max-w-full items-center bg-slate-950 p-1 rounded-xl border border-slate-800'
          : 'inline-flex flex-wrap max-w-full rounded-xl bg-slate-950 p-1 border border-slate-800'
      }
    >
      {(['week', 'month'] as const).map((mode) => {
        const active = calendarMode === mode;
        const label = mode === 'week' ? viewWeekLabel : viewMonthLabel;
        const className = isWizard
          ? `min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              active ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`
          : `min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors touch-manipulation cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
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
      ? `scroll-mb-56 w-full min-w-0 aspect-square min-h-[36px] sm:aspect-auto sm:h-12 sm:min-h-[48px] rounded-xl border text-center font-semibold text-sm tabular-nums transition-colors flex items-center justify-center touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
          isDisabled
            ? 'opacity-25 border-transparent text-slate-600 cursor-not-allowed'
            : isSelected
            ? 'border-sky-400 bg-sky-500 text-slate-950 font-bold cursor-pointer'
            : cell.isCurrentMonth
            ? 'border-slate-800/80 bg-slate-950/70 text-white hover:border-slate-700 cursor-pointer'
            : 'border-slate-800/50 bg-slate-950/60 text-slate-400 hover:border-slate-700 cursor-pointer'
        }`
      : `w-full min-w-0 aspect-square min-h-[36px] sm:aspect-auto sm:h-12 sm:min-h-[48px] rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors flex items-center justify-center touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
          isDisabled
            ? 'border-transparent text-slate-700 opacity-35 cursor-not-allowed'
            : isSelected
            ? 'border-sky-400 bg-sky-500 text-slate-950 font-bold ring-2 ring-sky-400/40 cursor-pointer'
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2 min-w-0">
            <CalendarIcon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{title}</span>
          </h2>
          {renderModeButtons()}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span>{title}</span>
            </h2>
            {subtitle && <p className="text-sm sm:text-xs text-slate-400">{subtitle}</p>}
          </div>
          {renderModeButtons()}
        </div>
      )}

      {calendarMode === 'week' ? (
        <div className="space-y-2.5">
          <BookingPeriodPager
            mode="week"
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
                ? 'flex md:grid md:grid-cols-7 gap-2 overflow-x-auto py-1 -mx-1 px-1 snap-x snap-mandatory rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400'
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
                      ? `scroll-mb-56 snap-start shrink-0 min-w-[68px] sm:min-w-0 min-h-[72px] p-2.5 rounded-xl border text-center transition-colors flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-35 ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 text-white ring-2 ring-sky-400'
                            : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                        }`
                      : `min-h-[64px] py-2 px-1 sm:p-2 rounded-xl border text-center transition-colors flex flex-col items-center justify-center touch-manipulation select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-35 ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 text-white ring-2 ring-sky-400'
                            : 'border-slate-800/90 bg-slate-950/70 hover:border-slate-700 text-slate-300'
                        }`
                  }
                >
                  {isWizard ? (
                    <>
                      <IntlText className={`text-xs font-medium ${isSelected ? 'text-sky-300 font-semibold' : 'text-slate-400'}`}>
                        {day.weekdayLabel}
                      </IntlText>
                      <IntlText className="text-lg sm:text-xl font-bold tabular-nums text-white leading-tight my-0.5">
                        {dayNumber}
                      </IntlText>
                      <IntlText className="text-xs text-slate-400">{day.monthShortLabel}</IntlText>
                    </>
                  ) : (
                    <>
                      <IntlText className={`text-xs font-medium ${isSelected ? 'text-sky-300 font-semibold' : 'text-slate-400'}`}>
                        {day.weekdayLabel}
                      </IntlText>
                      <IntlText className="text-sm sm:text-base font-bold font-mono tabular-nums text-white my-0.5">
                        {dayNumber}
                      </IntlText>
                      <IntlText className="text-xs text-slate-400">{day.monthShortLabel}</IntlText>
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
          <BookingPeriodPager
            mode="month"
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
            className="w-full pb-1 rounded-xl"
          >
            {isWizard ? (
              <>
                <div className="grid w-full grid-cols-7 gap-1 sm:gap-1.5 text-center text-xs font-medium text-slate-400">
                  {weekdayNames.map((dName, idx) => (
                    <div key={idx} className="min-w-0 truncate py-1">
                      {dName}
                    </div>
                  ))}
                </div>
                <div className="grid w-full grid-cols-7 gap-1 sm:gap-1.5">
                  {monthGridDays.map(renderMonthCell)}
                </div>
              </>
            ) : (
              <div className="grid w-full grid-cols-7 gap-1 sm:gap-1.5 text-center">
                {weekdayNames.map((d, idx) => (
                  <div key={`${idx}-${d}`} className="min-w-0 truncate text-xs font-medium text-slate-400 py-1">
                    <IntlText>{d}</IntlText>
                  </div>
                ))}
                {monthGridDays.map(renderMonthCell)}
              </div>
            )}
          </div>

          <div className="lg:hidden pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                <IntlText className="font-bold text-white">{formatCalendarDate(selectedDate, language)}</IntlText>
              </span>
              {mobileStatusCountLabel && (
                <span className="text-emerald-400">{mobileStatusCountLabel}</span>
              )}
            </div>
            <button
              type="button"
              onClick={onJumpToSlots}
              className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 text-xs font-mono font-bold hover:bg-sky-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 touch-manipulation cursor-pointer"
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
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3 sm:p-6 space-y-4 shadow-lg">
        {content}
      </div>
    );
  }

  return content;
}
