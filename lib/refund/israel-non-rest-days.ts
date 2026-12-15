import { weekdayOf } from '@/lib/scheduler/israel-clock';
import { addDaysToYmd } from '@/lib/utils';

const WEEKEND_DAYS = new Set([6]); // Saturday (6) is the weekly statutory rest day (§18A); Friday is a non-rest day.

const hebrewCalendarFormatter = new Intl.DateTimeFormat('en-u-ca-hebrew', {
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

/**
 * Resolves the 9 Israeli statutory rest holidays ("ימי מנוחה" under §18A of the Law and
 * Administration Ordinance) for any Gregorian year via Node's native `en-u-ca-hebrew` ICU
 * calendar: Pesach I & VII (Nisan 15 & 21), Shavuot (Sivan 6), Rosh Hashanah I & II (Tishri 1–2),
 * Yom Kippur (Tishri 10), Sukkot I (Tishri 15), Shemini Atzeret / Simchat Torah (Tishri 22),
 * and Yom HaAtzmaut (Iyar 3/4/5/6 under the 4-case Israeli Independence Day Law shift rules:
 * Fri 5 Iyar → Thu 4 Iyar, Sat 5 Iyar → Thu 3 Iyar, Mon 5 Iyar → Tue 6 Iyar, Wed 5 Iyar → Wed 5 Iyar).
 */
export function isIsraelStatutoryHoliday(ymd: string): boolean {
  const [year, month, day] = ymd.split('-').map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  if (Number.isNaN(date.getTime())) return false;

  const parts = hebrewCalendarFormatter.formatToParts(date);
  const hMonth = parts.find((part) => part.type === 'month')?.value;
  const hDay = Number(parts.find((part) => part.type === 'day')?.value);

  if (hMonth === 'Nisan') return hDay === 15 || hDay === 21;
  if (hMonth === 'Sivan') return hDay === 6;
  if (hMonth === 'Tishri') return hDay === 1 || hDay === 2 || hDay === 10 || hDay === 15 || hDay === 22;
  if (hMonth === 'Iyar') {
    const dow = date.getUTCDay();
    return (
      (hDay === 3 && dow === 4) || // 5 Iyar is Saturday → advanced to Thursday 3 Iyar
      (hDay === 4 && dow === 4) || // 5 Iyar is Friday → advanced to Thursday 4 Iyar
      (hDay === 5 && dow !== 1 && dow !== 5 && dow !== 6) || // Unshifted (Wednesday 5 Iyar)
      (hDay === 6 && dow === 2) // 5 Iyar is Monday → deferred to Tuesday 6 Iyar
    );
  }
  return false;
}

/**
 * True when `ymd` is a day that is not a statutory rest day ("יום שאינו יום מנוחה")
 * under Israeli Consumer Protection Law & Law and Administration Ordinance §18A:
 * Sunday–Friday and not one of the 9 Israeli statutory rest holidays (Saturday + 9 holidays are rest days).
 */
export function isIsraelNonRestDay(ymd: string): boolean {
  return !WEEKEND_DAYS.has(weekdayOf(ymd)) && !isIsraelStatutoryHoliday(ymd);
}

/**
 * Returns the Israel calendar date (`YYYY-MM-DD`) that lies `count` non-rest days before `ymd`.
 */
export function subtractIsraelNonRestDays(ymd: string, count: number): string {
  let cursor = ymd;
  let remaining = Math.max(0, Math.floor(count));
  while (remaining > 0) {
    cursor = addDaysToYmd(cursor, -1);
    if (isIsraelNonRestDay(cursor)) remaining -= 1;
  }
  return cursor;
}

/**
 * Adds calendar months to a `YYYY-MM-DD` date, clamping end-of-month dates
 * (e.g., `2026-10-31` + 4 months → `2027-02-28`). Used for Clause 4.20 (§14C1).
 */
export function addMonthsToYmd(ymd: string, months: number): string {
  const [year, month, day] = ymd.split('-').map(Number);
  const totalMonths = month - 1 + months;
  const targetYear = year + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDay);
  return new Date(Date.UTC(targetYear, targetMonth, clampedDay)).toISOString().slice(0, 10);
}
