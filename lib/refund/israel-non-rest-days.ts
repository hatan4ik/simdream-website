import { weekdayOf } from '@/lib/scheduler/israel-clock';
import { addDaysToYmd } from '@/lib/utils';

/**
 * Israeli statutory rest days ("ימי מנוחה" under §18A of the Law and Administration Ordinance)
 * for 2026–2030: Pesach I & VII, Yom HaAtzmaut (with statutory Fri/Sat/Mon shifts), Shavuot,
 * Rosh Hashanah I & II, Yom Kippur, Sukkot I, and Shemini Atzeret / Simchat Torah.
 *
 * Verified against the Hebrew calendar (5786–5791) and Israeli Independence Day Law shifts.
 */
export const ISRAEL_STATUTORY_REST_HOLIDAYS: ReadonlySet<string> = new Set([
  // 2026 (5786–5787)
  '2026-04-02', // Pesach I (15 Nisan)
  '2026-04-08', // Pesach VII (21 Nisan)
  '2026-04-22', // Yom HaAtzmaut (5 Iyar, Wed)
  '2026-05-22', // Shavuot (6 Sivan)
  '2026-09-12', // Rosh Hashanah I (1 Tishrei)
  '2026-09-13', // Rosh Hashanah II (2 Tishrei)
  '2026-09-21', // Yom Kippur (10 Tishrei)
  '2026-09-26', // Sukkot I (15 Tishrei)
  '2026-10-03', // Shemini Atzeret / Simchat Torah (22 Tishrei)

  // 2027 (5787–5788)
  '2027-04-22', // Pesach I (15 Nisan)
  '2027-04-28', // Pesach VII (21 Nisan)
  '2027-05-12', // Yom HaAtzmaut (5 Iyar, Wed)
  '2027-06-11', // Shavuot (6 Sivan)
  '2027-10-02', // Rosh Hashanah I (1 Tishrei)
  '2027-10-03', // Rosh Hashanah II (2 Tishrei)
  '2027-10-11', // Yom Kippur (10 Tishrei)
  '2027-10-16', // Sukkot I (15 Tishrei)
  '2027-10-23', // Shemini Atzeret / Simchat Torah (22 Tishrei)

  // 2028 (5788–5789)
  '2028-04-11', // Pesach I (15 Nisan)
  '2028-04-17', // Pesach VII (21 Nisan)
  '2028-05-02', // Yom HaAtzmaut (6 Iyar, Tue — deferred from Mon 5 Iyar)
  '2028-05-31', // Shavuot (6 Sivan)
  '2028-09-21', // Rosh Hashanah I (1 Tishrei)
  '2028-09-22', // Rosh Hashanah II (2 Tishrei)
  '2028-09-30', // Yom Kippur (10 Tishrei)
  '2028-10-05', // Sukkot I (15 Tishrei)
  '2028-10-12', // Shemini Atzeret / Simchat Torah (22 Tishrei)

  // 2029 (5789–5790)
  '2029-03-31', // Pesach I (15 Nisan)
  '2029-04-06', // Pesach VII (21 Nisan)
  '2029-04-19', // Yom HaAtzmaut (4 Iyar, Thu — advanced from Fri 5 Iyar)
  '2029-05-20', // Shavuot (6 Sivan)
  '2029-09-10', // Rosh Hashanah I (1 Tishrei)
  '2029-09-11', // Rosh Hashanah II (2 Tishrei)
  '2029-09-19', // Yom Kippur (10 Tishrei)
  '2029-09-24', // Sukkot I (15 Tishrei)
  '2029-10-01', // Shemini Atzeret / Simchat Torah (22 Tishrei)

  // 2030 (5790–5791)
  '2030-04-18', // Pesach I (15 Nisan)
  '2030-04-24', // Pesach VII (21 Nisan)
  '2030-05-08', // Yom HaAtzmaut (5 Iyar, Wed)
  '2030-06-07', // Shavuot (6 Sivan)
  '2030-09-28', // Rosh Hashanah I (1 Tishrei)
  '2030-09-29', // Rosh Hashanah II (2 Tishrei)
  '2030-10-07', // Yom Kippur (10 Tishrei)
  '2030-10-12', // Sukkot I (15 Tishrei)
  '2030-10-19', // Shemini Atzeret / Simchat Torah (22 Tishrei)
]);

const WEEKEND_DAYS = new Set([6]); // Saturday (6) is the weekly statutory rest day (§18A); Friday is a non-rest day.

/** True when `ymd` (`YYYY-MM-DD`) is an Israeli statutory rest holiday (2026–2030). */
export function isIsraelStatutoryHoliday(ymd: string): boolean {
  return ISRAEL_STATUTORY_REST_HOLIDAYS.has(ymd);
}

/**
 * True when `ymd` is a day that is not a statutory rest day ("יום שאינו יום מנוחה")
 * under Israeli Consumer Protection Law & Law and Administration Ordinance §18A:
 * Sunday–Friday and not one of the 9 Israeli statutory rest holidays (Saturday + 9 holidays are rest days).
 */
export function isIsraelNonRestDay(ymd: string): boolean {
  return !WEEKEND_DAYS.has(weekdayOf(ymd)) && !ISRAEL_STATUTORY_REST_HOLIDAYS.has(ymd);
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
