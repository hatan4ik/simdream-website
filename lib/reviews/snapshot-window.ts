/**
 * The twice-daily Google reviews cadence on the Israel wall clock: a new window opens at 06:00 and
 * at 17:00 Asia/Jerusalem (the same hours `scripts/google-reviews-snapshot-hour.mjs` lets the
 * GitHub cron through). The window id names the boundary that opened the current window, so any
 * two instants in the same window share an id and a cached read is reused until the next boundary.
 */
import { israelMinutesNow, israelToday } from '@/lib/scheduler/israel-clock';
import { addDaysToYmd } from '@/lib/utils';

export const SNAPSHOT_HOURS = [6, 17] as const;

function israelParts(now: Date): { day: string; hour: number } {
  return { day: israelToday(now), hour: Math.floor(israelMinutesNow(now) / 60) };
}

/**
 * `YYYY-MM-DDT06` or `YYYY-MM-DDT17` on the Israel calendar: the boundary that opened the window
 * `now` falls in. Before 06:00 the window is the previous day's 17:00 one.
 */
export function snapshotWindowId(now: Date = new Date()): string {
  const { day, hour } = israelParts(now);
  if (hour >= SNAPSHOT_HOURS[1]) return `${day}T17`;
  if (hour >= SNAPSHOT_HOURS[0]) return `${day}T06`;
  return `${addDaysToYmd(day, -1)}T17`;
}
