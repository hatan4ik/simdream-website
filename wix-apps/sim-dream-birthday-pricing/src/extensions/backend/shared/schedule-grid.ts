import { servicePricingFor } from './birthday-claim';

export const OPERATING_OPEN_MINUTES = 9 * 60; // 09:00 Israel time (Sun–Sat)
export const OPERATING_CLOSE_MINUTES = 24 * 60; // 24:00 Israel time (Sun–Sat)
export const NORMAL_CLEARANCE_MINUTES = 15;
export const SHORT_SESSION_CLEARANCE_MINUTES = 5;

const PROMO_45_PACKAGE_ID = 'pkg-promo-45';
const PROMO_45_OPEN_MINUTES = 10 * 60;
const PROMO_45_LAST_START_MINUTES = 18 * 60;
const RASTER_STEP_MINUTES = 5;
const SHORT_SESSION_DURATIONS = new Set([30, 45]);
const SHORTEST_FILLER_MINUTES = 30;
const RFC3339_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;

export const PACKAGE_DURATION_MINUTES: Readonly<Record<string, number>> = {
  'pkg-discovery-30': 30,
  'pkg-promo-45': 45,
  'pkg-captain-60': 60,
  'pkg-ultimate-90': 90,
  'pkg-grand-120': 120,
  'pkg-pro-60': 60,
  'pkg-pro-90': 90,
  'pkg-assessment-prep-120': 120,
  'pkg-fear-of-flying-90': 60,
  'pkg-corporate-crm': 240,
};

export interface DayBookingRecord {
  id?: string;
  _id?: string;
  status?: string;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  bookedEntity?: {
    slot?: { serviceId?: string; startDate?: string | Date | null; endDate?: string | Date | null };
  };
  additionalFields?: Array<{ _id?: string; id?: string; value?: string | null }>;
}

interface CapacityInterval {
  startMinutes: number;
  endMinutes: number;
}

interface FreeWindow {
  startMinutes: number;
  endMinutes: number;
  leftBooking?: CapacityInterval;
  rightBooking?: CapacityInterval;
}

interface IsraelClockParts {
  date: string;
  minutes: number;
  weekday: string;
}

/**
 * Only CONFIRMED and PENDING peer bookings consume simulator capacity or a
 * Crew Club loyalty hold. Unpaid CREATED drafts, CANCELED/CANCELLED, and
 * DECLINED records never block peer bookings.
 */
export function isActiveBookingStatus(status: unknown): boolean {
  const normalized = typeof status === 'string' ? status.trim().toUpperCase() : '';
  return normalized === 'CONFIRMED' || normalized === 'PENDING';
}

export function bookingRecordId(booking: { _id?: unknown; id?: unknown } | null | undefined): string | undefined {
  if (!booking) return undefined;
  const raw = typeof booking._id === 'string' ? booking._id : typeof booking.id === 'string' ? booking.id : '';
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toTimestampMs(value: string | Date | null | undefined): number {
  if (value instanceof Date) return value.getTime();
  return typeof value === 'string' ? Date.parse(value) : Number.NaN;
}

function parseWholeMinuteInstant(value: string | undefined): number | null {
  if (!value || !RFC3339_INSTANT.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms % 60_000 === 0 ? ms : null;
}

function israelClockParts(ms: number): IsraelClockParts | null {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  const year = get('year'), month = get('month'), day = get('day');
  const hour = get('hour'), minute = get('minute'), weekday = get('weekday');
  if (!year || !month || !day || !hour || !minute || !weekday) return null;
  const hourNum = Number(hour);
  const minuteNum = Number(minute);
  if (!Number.isFinite(hourNum) || !Number.isFinite(minuteNum)) return null;
  return { date: `${year}-${month}-${day}`, minutes: hourNum * 60 + minuteNum, weekday };
}

function calendarDayDistance(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86_400_000);
}

function byStartEnd(left: CapacityInterval, right: CapacityInterval): number {
  return left.startMinutes - right.startMinutes || left.endMinutes - right.endMinutes;
}

function projectPeerBookingsOnDate(
  flightDate: string,
  activeBookings: readonly DayBookingRecord[],
  currentBookingId: string | undefined
): CapacityInterval[] {
  const intervals: CapacityInterval[] = [];
  for (const peer of activeBookings) {
    if (!isActiveBookingStatus(peer.status)) continue;
    const peerId = bookingRecordId(peer);
    if (currentBookingId && peerId && peerId === currentBookingId) continue;

    const serviceId = peer.bookedEntity?.slot?.serviceId?.trim();
    const spec = serviceId ? servicePricingFor(serviceId) : undefined;
    if (serviceId && !spec) continue;

    const startRaw = peer.startDate ?? peer.bookedEntity?.slot?.startDate;
    const endRaw = peer.endDate ?? peer.bookedEntity?.slot?.endDate;
    const startMs = toTimestampMs(startRaw);
    if (!Number.isFinite(startMs)) continue;

    let endMs = toTimestampMs(endRaw);
    if (!Number.isFinite(endMs) && spec) {
      const baseDur = PACKAGE_DURATION_MINUTES[spec.packageId];
      if (baseDur) endMs = startMs + baseDur * 60_000;
    }
    if (!Number.isFinite(endMs) || endMs <= startMs) continue;

    const start = israelClockParts(startMs);
    const end = israelClockParts(endMs);
    if (!start || !end) continue;

    const startMinutes = start.minutes + calendarDayDistance(flightDate, start.date) * 24 * 60;
    let endMinutes = end.minutes + calendarDayDistance(flightDate, end.date) * 24 * 60;
    // Preserve true UTC duration across Israel autumn DST fall-back (01:00–02:00 repeated).
    if (endMinutes <= startMinutes) {
      endMinutes = startMinutes + Math.max(1, Math.round((endMs - startMs) / 60_000));
    }
    if (endMinutes > 0 && startMinutes < OPERATING_CLOSE_MINUTES) {
      intervals.push({ startMinutes, endMinutes });
    }
  }
  return intervals.sort(byStartEnd);
}

function partitionFreeWindows(
  dayOpenMinutes: number,
  dayCloseMinutes: number,
  bookings: readonly CapacityInterval[]
): FreeWindow[] {
  const windows: FreeWindow[] = [];
  let cursor = dayOpenMinutes;
  let leftBooking: CapacityInterval | undefined;
  let trailingRightBooking: CapacityInterval | undefined;

  for (const booking of bookings) {
    if (booking.endMinutes <= dayOpenMinutes) {
      if (!leftBooking || booking.endMinutes >= leftBooking.endMinutes) leftBooking = booking;
      continue;
    }
    if (booking.startMinutes >= dayCloseMinutes) {
      trailingRightBooking = booking;
      break;
    }
    if (booking.startMinutes > cursor) {
      windows.push({ startMinutes: cursor, endMinutes: booking.startMinutes, leftBooking, rightBooking: booking });
    }
    cursor = Math.max(cursor, booking.endMinutes);
    if (!leftBooking || booking.endMinutes >= leftBooking.endMinutes) leftBooking = booking;
  }

  if (cursor < dayCloseMinutes) {
    windows.push({ startMinutes: cursor, endMinutes: dayCloseMinutes, leftBooking, rightBooking: trailingRightBooking });
  }
  return windows;
}

const ceilToRaster = (minutes: number) => Math.ceil(minutes / RASTER_STEP_MINUTES) * RASTER_STEP_MINUTES;
const floorToRaster = (minutes: number) => Math.floor(minutes / RASTER_STEP_MINUTES) * RASTER_STEP_MINUTES;

function preservesAdjacentCapacity(
  startMinutes: number,
  durationMinutes: number,
  before: CapacityInterval | undefined,
  after: CapacityInterval | undefined,
  baseEligible: readonly number[]
): boolean {
  const endMinutes = startMinutes + durationMinutes;
  const minFillerGap = SHORTEST_FILLER_MINUTES + SHORT_SESSION_CLEARANCE_MINUTES;

  if (before && startMinutes - before.endMinutes >= minFillerGap) {
    const earliestFillerStart = ceilToRaster(Math.max(OPERATING_OPEN_MINUTES, before.endMinutes + SHORT_SESSION_CLEARANCE_MINUTES));
    const potentialBefore = earliestFillerStart + SHORTEST_FILLER_MINUTES <= startMinutes;
    const fitsBefore = (targetStart: number) => earliestFillerStart + minFillerGap <= targetStart;
    if (potentialBefore && !fitsBefore(startMinutes) && baseEligible.some((alt) => alt > startMinutes && fitsBefore(alt))) {
      return false;
    }
  }

  if (after && after.startMinutes - endMinutes >= minFillerGap) {
    const latestFillerEnd = floorToRaster(Math.min(OPERATING_CLOSE_MINUTES, after.startMinutes - SHORT_SESSION_CLEARANCE_MINUTES));
    const potentialAfter = ceilToRaster(endMinutes) + SHORTEST_FILLER_MINUTES <= latestFillerEnd;
    const fitsAfter = (targetStart: number) =>
      ceilToRaster(targetStart + durationMinutes + SHORT_SESSION_CLEARANCE_MINUTES) + SHORTEST_FILLER_MINUTES <= latestFillerEnd;
    if (potentialAfter && !fitsAfter(startMinutes) && baseEligible.some((alt) => alt < startMinutes && fitsAfter(alt))) {
      return false;
    }
  }

  return true;
}

function pickStartsInWindow(
  window: FreeWindow,
  packageId: string,
  durationMinutes: number,
  edgeClearance: number,
  stepClearance: number
): number[] {
  const minStart = window.leftBooking ? Math.max(window.startMinutes, window.leftBooking.endMinutes + edgeClearance) : window.startMinutes;
  const maxEnd = window.rightBooking ? Math.min(window.endMinutes, window.rightBooking.startMinutes - edgeClearance) : window.endMinutes;
  const maxStart =
    packageId === PROMO_45_PACKAGE_ID
      ? Math.min(PROMO_45_LAST_START_MINUTES, maxEnd - durationMinutes)
      : maxEnd - durationMinutes;

  const firstStart = ceilToRaster(minStart);
  if (firstStart > maxStart) return [];

  const baseEligible: number[] = [];
  for (let start = firstStart; start <= maxStart; start += RASTER_STEP_MINUTES) baseEligible.push(start);
  const preserving = baseEligible.filter((start) =>
    preservesAdjacentCapacity(start, durationMinutes, window.leftBooking, window.rightBooking, baseEligible)
  );
  const eligible = preserving.length > 0 ? preserving : baseEligible;

  const chosen: number[] = [];
  let nextAllowed = -Infinity;
  for (const start of eligible) {
    if (start >= nextAllowed) {
      chosen.push(start);
      nextAllowed = start + durationMinutes + stepClearance;
    }
  }
  return chosen;
}

/**
 * Validates an unconfirmed booking's `(packageId, startDate, endDate)` against
 * SimDream's capacity-preserving departure grid (09:00–24:00 Sun–Sat Israel time,
 * `effectiveDuration + 15m` stepping inside each free window between active
 * `CONFIRMED`/`PENDING` bookings, with the narrow 5m short-session exception for
 * 30m/45m sessions when 15m clearance leaves zero slots or a bounded tight gap
 * unlocks >=2 short sessions).
 */
export function isOnCapacityPreservingGrid(input: {
  packageId: string;
  startDate: string;
  endDate?: string;
  flightDate: string;
  currentBookingId?: string;
  activeBookings: readonly DayBookingRecord[];
}): boolean {
  const baseDuration = PACKAGE_DURATION_MINUTES[input.packageId];
  if (!baseDuration) return false;

  const startMs = parseWholeMinuteInstant(input.startDate);
  if (startMs === null) return false;
  const startClock = israelClockParts(startMs);
  if (!startClock || startClock.date !== input.flightDate) return false;

  let durationMinutes = baseDuration;
  if (input.endDate !== undefined) {
    const endMs = parseWholeMinuteInstant(input.endDate);
    if (endMs === null || endMs <= startMs) return false;
    durationMinutes = Math.round((endMs - startMs) / 60_000);
    if (durationMinutes < baseDuration) return false;
  }

  const startMinutes = startClock.minutes;
  const endMinutes = startMinutes + durationMinutes;
  if (startMinutes < OPERATING_OPEN_MINUTES || endMinutes > OPERATING_CLOSE_MINUTES) return false;

  if (input.packageId === PROMO_45_PACKAGE_ID) {
    const isSunToTue = startClock.weekday === 'Sun' || startClock.weekday === 'Mon' || startClock.weekday === 'Tue';
    if (!isSunToTue || startMinutes < PROMO_45_OPEN_MINUTES || startMinutes > PROMO_45_LAST_START_MINUTES) {
      return false;
    }
  }

  const peerIntervals = projectPeerBookingsOnDate(input.flightDate, input.activeBookings, input.currentBookingId);
  if (peerIntervals.some((b) => startMinutes < b.endMinutes && b.startMinutes < endMinutes)) return false;

  const dayOpen = input.packageId === PROMO_45_PACKAGE_ID ? PROMO_45_OPEN_MINUTES : OPERATING_OPEN_MINUTES;
  const windows = partitionFreeWindows(dayOpen, OPERATING_CLOSE_MINUTES, peerIntervals);
  const enclosing = windows.find((w) => startMinutes >= w.startMinutes && endMinutes <= w.endMinutes);
  if (!enclosing) return false;

  const normalPicks = pickStartsInWindow(
    enclosing,
    input.packageId,
    durationMinutes,
    NORMAL_CLEARANCE_MINUTES,
    NORMAL_CLEARANCE_MINUTES
  );
  const accepted = new Set(normalPicks);

  if (SHORT_SESSION_DURATIONS.has(durationMinutes)) {
    if (normalPicks.length === 0) {
      for (const s of pickStartsInWindow(enclosing, input.packageId, durationMinutes, SHORT_SESSION_CLEARANCE_MINUTES, SHORT_SESSION_CLEARANCE_MINUTES)) {
        accepted.add(s);
      }
    } else if (normalPicks.length === 1 && enclosing.leftBooking && enclosing.rightBooking) {
      const tightEdge = pickStartsInWindow(enclosing, input.packageId, durationMinutes, SHORT_SESSION_CLEARANCE_MINUTES, NORMAL_CLEARANCE_MINUTES);
      if (tightEdge.length >= 2) {
        for (const s of tightEdge) accepted.add(s);
      } else {
        const tightFull = pickStartsInWindow(enclosing, input.packageId, durationMinutes, SHORT_SESSION_CLEARANCE_MINUTES, SHORT_SESSION_CLEARANCE_MINUTES);
        if (tightFull.length >= 2) for (const s of tightFull) accepted.add(s);
      }
    }
  }

  return accepted.has(startMinutes);
}
