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

interface IsraelWallClock {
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
function israelOffsetMs(instantMs: number): number {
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

/** Israel wall-clock time of an instant, `HH:mm`. */
export function israelTimeOf(instant: Date): string {
  const { hour, minute } = israelWallClock(instant);
  return `${pad2(hour)}:${pad2(minute)}`;
}

/** The instant at which the Israel wall clock reads `date` `time` (`YYYY-MM-DD`, `HH:mm` or `HH:mm:ss`, default `00:00`). */
export function israelLocalToInstant(date: string, time = '00:00'): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour = 0, minute = 0, second = 0] = time.split(':').map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute, second);
  // Two passes settle DST transitions except inside a nonexistent spring-forward gap.
  const firstGuess = naive - israelOffsetMs(naive);
  return new Date(naive - israelOffsetMs(firstGuess));
}

const DAY_MS = 86_400_000;

/** Whole calendar days from `from` to `to` (both `YYYY-MM-DD`); negative when `to` is earlier. */
export function calendarDaysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

/** Day of the week of a calendar date: 0 = Sunday ... 6 = Saturday. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** True when an Israel date + start minute falls in Prime Time (Saturday all day, or 18:00 onward). */
export function isPrimeTimeSlot(date: string, startMinutes: number): boolean {
  return weekdayOf(date) === 6 || startMinutes >= 18 * 60;
}

/** True when a departure (Israel date and HH:mm) has already left. Earlier dates count as departed. */
export function hasDeparted(date: string, startTime: string, now = new Date()): boolean {
  const today = israelToday(now);
  if (date !== today) return date < today;
  const [hours, minutes] = startTime.split(':').map(Number);
  return hours * 60 + minutes <= israelMinutesNow(now);
}

/** Israel timezone abbreviation (`'IDT'` in UTC+3 summer, `'IST'` in UTC+2 winter) for a Date or `YYYY-MM-DD`. */
export function israelTimeZoneLabel(input: string | Date = new Date()): 'IST' | 'IDT' {
  let instantMs: number;
  if (input instanceof Date) {
    instantMs = input.getTime();
  } else {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (!match) return 'IST';
    instantMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  }
  if (!Number.isFinite(instantMs)) return 'IST';
  return israelOffsetMs(instantMs) >= 3 * 3_600_000 ? 'IDT' : 'IST';
}

/** Departure window of the 45-minute Discounted Promotion, in minutes from midnight; both ends are sold. */
const PROMO_45_FIRST_DEPARTURE_MINUTES = 10 * 60;
const PROMO_45_LAST_DEPARTURE_MINUTES = 18 * 60;

export function isWithin45MinutePromoWindow(startMinutes: number): boolean {
  return startMinutes >= PROMO_45_FIRST_DEPARTURE_MINUTES && startMinutes <= PROMO_45_LAST_DEPARTURE_MINUTES;
}
