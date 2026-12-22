import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IntlText } from '@/components/ui/IntlText';
import {
  calendarNavigationLabels,
  formatCalendarDate,
  formatCalendarMonth,
} from '@/lib/i18n/calendar-presentation';
import type { Language } from '@/lib/i18n/languages';
import { clampToBookingHorizon, maxBookableDate } from '@/lib/scheduler/booking-horizon';
import { addDaysToYmd } from '@/lib/utils';

type BookingPeriodPagerProps =
  | {
      mode: 'month';
      viewMonthDate: Date;
      selectedDate: string;
      calendarTodayYmd: string;
      language: Language;
      isRTL: boolean;
      previousLabel: string;
      nextLabel: string;
      onChangeMonth: (month: Date) => void;
      onToday: () => void;
    }
  | {
      mode: 'week';
      selectedDate: string;
      calendarTodayYmd: string;
      weekStartDate: string;
      weekEndDate: string;
      language: Language;
      isRTL: boolean;
      onSelectDate: (date: string) => void;
    };

const monthNumber = (year: number, monthIndex: number) => year * 12 + monthIndex;
const monthNumberOfYmd = (ymd: string) => monthNumber(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1);

const PAGER_BUTTON_CLASS =
  'shrink-0 min-w-[44px] min-h-[44px] sm:min-w-[48px] sm:min-h-[48px] p-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-300 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-35 flex items-center justify-center touch-manipulation cursor-pointer transition-colors';

/**
 * Shared month/week period paging for both booking interfaces.
 * Respects the one-year booking horizon and shows a "Today" shortcut once away from today.
 */
export function BookingPeriodPager(props: BookingPeriodPagerProps) {
  const { selectedDate, calendarTodayYmd, language, isRTL } = props;
  const maxDate = maxBookableDate(calendarTodayYmd);
  const copy = calendarNavigationLabels(language);

  let canPrevious: boolean;
  let canNext: boolean;
  let showToday: boolean;
  let previousLabel: string;
  let nextLabel: string;
  let onPrevious: () => void;
  let onNext: () => void;
  let onToday: () => void;

  if (props.mode === 'month') {
    const year = props.viewMonthDate.getFullYear();
    const month = props.viewMonthDate.getMonth();
    const viewMonthNumber = monthNumber(year, month);
    const todayKnown = calendarTodayYmd !== '';
    canPrevious = !todayKnown || viewMonthNumber > monthNumberOfYmd(calendarTodayYmd);
    canNext = maxDate === '' || viewMonthNumber < monthNumberOfYmd(maxDate);
    showToday =
      todayKnown && (selectedDate !== calendarTodayYmd || viewMonthNumber !== monthNumberOfYmd(calendarTodayYmd));
    previousLabel = props.previousLabel;
    nextLabel = props.nextLabel;
    onPrevious = () => props.onChangeMonth(new Date(year, month - 1, 1));
    onNext = () => props.onChangeMonth(new Date(year, month + 1, 1));
    onToday = props.onToday;
  } else {
    const rawPreviousWeekDate = addDaysToYmd(selectedDate, -7);
    const previousWeekDate =
      calendarTodayYmd !== '' && rawPreviousWeekDate < calendarTodayYmd ? calendarTodayYmd : rawPreviousWeekDate;
    canPrevious = calendarTodayYmd === '' || props.weekStartDate > calendarTodayYmd;
    canNext = maxDate === '' || props.weekEndDate < maxDate;
    showToday =
      calendarTodayYmd !== '' &&
      (calendarTodayYmd < props.weekStartDate || calendarTodayYmd > props.weekEndDate);
    previousLabel = copy.previousWeek;
    nextLabel = copy.nextWeek;
    onPrevious = () => props.onSelectDate(previousWeekDate);
    onNext = () => props.onSelectDate(clampToBookingHorizon(addDaysToYmd(selectedDate, 7), calendarTodayYmd));
    onToday = () => props.onSelectDate(calendarTodayYmd);
  }

  const isMonth = props.mode === 'month';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <button
          type="button"
          data-calendar-previous-month={isMonth ? '' : undefined}
          data-calendar-previous-week={!isMonth ? '' : undefined}
          aria-label={previousLabel}
          disabled={!canPrevious}
          onClick={onPrevious}
          className={PAGER_BUTTON_CLASS}
        >
          <ChevronLeft className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {isMonth ? (
          <span className="min-w-0 flex-1 text-sm sm:text-base font-semibold text-white text-center break-words">
            {formatCalendarMonth(props.viewMonthDate, language)}
          </span>
        ) : (
          <IntlText className="min-w-0 flex-1 text-xs sm:text-sm font-semibold tabular-nums text-white text-center break-words">
            {`${formatCalendarDate(props.weekStartDate, language)} – ${formatCalendarDate(props.weekEndDate, language)}`}
          </IntlText>
        )}
        <button
          type="button"
          data-calendar-next-month={isMonth ? '' : undefined}
          data-calendar-next-week={!isMonth ? '' : undefined}
          aria-label={nextLabel}
          disabled={!canNext}
          onClick={onNext}
          className={PAGER_BUTTON_CLASS}
        >
          <ChevronRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>
      {showToday && (
        <div className="flex justify-center">
          <Button type="button" variant="secondary" data-calendar-today onClick={onToday}>
            {copy.today}
          </Button>
        </div>
      )}
      {!canNext && (
        <p data-calendar-horizon-note className="text-center text-xs text-slate-400">
          {copy.horizonNote}
        </p>
      )}
    </div>
  );
}
