import { israelOffsetMs, israelToday, israelWallClock } from '@/lib/scheduler/israel-clock';
import { addDaysToYmd, isCalendarDate } from '@/lib/utils';

/**
 * Israel wall-clock helpers for the refund rules. Pure and dependency-free: they delegate to the
 * cached Asia/Jerusalem clock in `lib/scheduler/israel-clock.ts` and shared date helpers in `lib/utils.ts`.
 */
const DAY_MS = 86_400_000;
const pad = (value: number) => String(value).padStart(2, '0');

export { isCalendarDate };

/** Israel calendar date of an instant, `YYYY-MM-DD`. */
export function israelDateOf(instant: Date): string {
  return israelToday(instant);
}

/** Israel wall-clock time of an instant, `HH:mm`. */
export function israelTimeOf(instant: Date): string {
  const { hour, minute } = israelWallClock(instant);
  return `${pad(hour)}:${pad(minute)}`;
}

/** The instant at which the Israel wall clock reads `date` `time` (`YYYY-MM-DD`, `HH:mm`). */
export function israelLocalToInstant(date: string, time: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  // The offset depends on the instant being sought; two passes settle it except inside a DST gap.
  const firstGuess = naive - israelOffsetMs(naive);
  return new Date(naive - israelOffsetMs(firstGuess));
}

/** Whole calendar days from `from` to `to` (both `YYYY-MM-DD`); negative when `to` is earlier. */
export function calendarDaysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

/** `date` shifted by whole calendar days. */
export const shiftCalendarDate = addDaysToYmd;

/** Day of the week of a calendar date: 0 = Sunday ... 6 = Saturday. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

