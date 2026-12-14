import { addDaysToYmd, isCalendarDate } from '@/lib/utils';

/** Calendar-date arithmetic on plain YYYY-MM-DD values (UTC-midnight backed, zero local-TZ or DST drift). */
export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

const MIN_YEAR = 1000;
const DAY_MS = 86_400_000;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/** Strict YYYY-MM-DD: exactly that shape and a real calendar date (no 2026-02-30, no 2026-2-3). */
export function parseIsoDate(value: unknown): CivilDate | null {
  if (typeof value !== 'string' || !isCalendarDate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return year >= MIN_YEAR ? { year, month, day } : null;
}

export function formatIsoDate({ year, month, day }: CivilDate): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Days since 1970-01-01 (negative before). */
export function toDayNumber({ year, month, day }: CivilDate): number {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

export function fromDayNumber(dayNumber: number): CivilDate {
  const date = new Date(dayNumber * DAY_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function addDays(date: CivilDate, days: number): CivilDate {
  return parseIsoDate(addDaysToYmd(formatIsoDate(date), days)) ?? fromDayNumber(toDayNumber(date) + days);
}

export function compareCivil(a: CivilDate, b: CivilDate): number {
  return toDayNumber(a) - toDayNumber(b);
}
