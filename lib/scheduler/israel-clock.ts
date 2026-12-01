// The simulator operates on Israel wall-clock time whatever time zone the server runs in.
export const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';

const ISRAEL_WALL_CLOCK_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: ISRAEL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export interface IsraelWallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const pad2 = (value: number) => String(value).padStart(2, '0');

/** Israel wall-clock fields for an instant, using a single cached `Intl.DateTimeFormat`. */
export function israelWallClock(instant: Date): IsraelWallClock {
  const parts = ISRAEL_WALL_CLOCK_FORMATTER.formatToParts(instant);
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'hour') hour = Number(part.value);
    else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'second') second = Number(part.value);
  }
  return { year, month, day, hour, minute, second };
}

/** Israel's offset from UTC at an instant, in milliseconds (+2 h in winter, +3 h in summer). */
export function israelOffsetMs(instantMs: number): number {
  const c = israelWallClock(new Date(instantMs));
  const asUtc = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second);
  return asUtc - Math.floor(instantMs / 1_000) * 1_000;
}

/** Israel calendar date (YYYY-MM-DD) and minutes since midnight for an ISO timestamp or Date. */
export function israelDateMinutes(instant: string | Date): { date: string; minutes: number } | null {
  const parsed = instant instanceof Date ? instant : new Date(instant);
  if (!Number.isFinite(parsed.getTime())) return null;
  const c = israelWallClock(parsed);
  if (![c.year, c.month, c.day, c.hour, c.minute].every(Number.isFinite)) return null;
  return {
    date: `${String(c.year).padStart(4, '0')}-${pad2(c.month)}-${pad2(c.day)}`,
    minutes: c.hour * 60 + c.minute,
  };
}

/** Today's calendar date in Israel (YYYY-MM-DD). */
export function israelToday(now = new Date()): string {
  const c = israelWallClock(now);
  return `${String(c.year).padStart(4, '0')}-${pad2(c.month)}-${pad2(c.day)}`;
}

/** Minutes since midnight on the Israel wall clock. */
export function israelMinutesNow(now = new Date()): number {
  const c = israelWallClock(now);
  return c.hour * 60 + c.minute;
}

/** True when a departure (Israel date and HH:mm) has already left. Earlier dates count as departed. */
export function hasDeparted(date: string, startTime: string, now = new Date()): boolean {
  const today = israelToday(now);
  if (date !== today) return date < today;
  const [hours, minutes] = startTime.split(':').map(Number);
  return hours * 60 + minutes <= israelMinutesNow(now);
}
