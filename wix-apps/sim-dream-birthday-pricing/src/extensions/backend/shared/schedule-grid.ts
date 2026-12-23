import {
  byStartEnd,
  calendarDayDistance,
  mergeOpenIntervals,
  normalizeAvailabilitySlots,
  splitWindowsByNonBookingBlocks,
  type AvailabilityTimeSlotRecord,
  type CapacityInterval,
  type FreeWindow,
} from './availability-slots';
import { servicePricingFor } from './birthday-claim';

export type { AvailabilityTimeSlotRecord };

const HOURS_SUN_THU = { openMinutes: 10 * 60, closeMinutes: 22 * 60 }; // 10:00–22:00 Israel time (Sun–Thu)
const HOURS_FRIDAY = { openMinutes: 9 * 60, closeMinutes: 17 * 60 }; // 09:00–17:00 Israel time (Fri)
const HOURS_SATURDAY = { openMinutes: 19 * 60, closeMinutes: 23 * 60 }; // 19:00–23:00 Israel time (Sat)

/** Mirrors `getHoursForDayOfWeek()` in `lib/config/facility-info.ts`. */
export function operatingHoursForWeekday(weekday: string): { openMinutes: number; closeMinutes: number } {
  if (weekday === 'Fri') return HOURS_FRIDAY;
  if (weekday === 'Sat') return HOURS_SATURDAY;
  return HOURS_SUN_THU;
}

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

function projectPeerBookingsOnDate(
  flightDate: string,
  activeBookings: readonly DayBookingRecord[],
  currentBookingId: string | undefined,
  dayCloseMinutes: number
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
    if (endMinutes > 0 && startMinutes < dayCloseMinutes) {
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
  window: FreeWindow,
  baseEligible: readonly number[]
): boolean {
  const { leftBooking: before, rightBooking: after } = window;
  const endMinutes = startMinutes + durationMinutes;
  const minFillerGap = SHORTEST_FILLER_MINUTES + SHORT_SESSION_CLEARANCE_MINUTES;

  if (before && startMinutes - before.endMinutes >= minFillerGap) {
    const earliestFillerStart = ceilToRaster(Math.max(window.startMinutes, before.endMinutes + SHORT_SESSION_CLEARANCE_MINUTES));
    const potentialBefore = earliestFillerStart + SHORTEST_FILLER_MINUTES <= startMinutes;
    const fitsBefore = (targetStart: number) => earliestFillerStart + minFillerGap <= targetStart;
    if (potentialBefore && !fitsBefore(startMinutes) && baseEligible.some((alt) => alt > startMinutes && fitsBefore(alt))) {
      return false;
    }
  }

  if (after && after.startMinutes - endMinutes >= minFillerGap) {
    const latestFillerEnd = floorToRaster(Math.min(window.endMinutes, after.startMinutes - SHORT_SESSION_CLEARANCE_MINUTES));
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
  stepClearance: number,
  candidateStarts?: readonly number[]
): number[] {
  const minStart = window.leftBooking ? Math.max(window.startMinutes, window.leftBooking.endMinutes + edgeClearance) : window.startMinutes;
  const maxEnd = window.rightBooking ? Math.min(window.endMinutes, window.rightBooking.startMinutes - edgeClearance) : window.endMinutes;
  const maxStart =
    packageId === PROMO_45_PACKAGE_ID
      ? Math.min(PROMO_45_LAST_START_MINUTES, maxEnd - durationMinutes)
      : maxEnd - durationMinutes;

  let baseEligible: number[];
  if (candidateStarts) {
    baseEligible = candidateStarts.filter((start) => start >= minStart && start <= maxStart);
    if (baseEligible.length === 0) return [];
  } else {
    const firstStart = ceilToRaster(minStart);
    if (firstStart > maxStart) return [];
    baseEligible = [];
    for (let start = firstStart; start <= maxStart; start += RASTER_STEP_MINUTES) baseEligible.push(start);
  }
  const preserving = baseEligible.filter((start) => preservesAdjacentCapacity(start, durationMinutes, window, baseEligible));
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
 * SimDream's capacity-preserving departure grid. When `availableTimeSlots` is
 * supplied (production pricing SPI), every start and full `[start, end]` span
 * must exist inside live Wix bookable availability (respecting same-day lead
 * time and Wix Calendar Blocked Time windows) and fail closed when empty.
 */
export function isOnCapacityPreservingGrid(input: {
  packageId: string;
  startDate: string;
  endDate?: string;
  flightDate: string;
  currentBookingId?: string;
  activeBookings: readonly DayBookingRecord[];
  availableTimeSlots?: readonly AvailabilityTimeSlotRecord[];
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

  const { openMinutes: operatingOpen, closeMinutes: operatingClose } = operatingHoursForWeekday(startClock.weekday);
  const startMinutes = startClock.minutes;
  const endMinutes = startMinutes + durationMinutes;
  if (startMinutes < operatingOpen || endMinutes > operatingClose) return false;

  if (input.packageId === PROMO_45_PACKAGE_ID) {
    const isSunToTue = startClock.weekday === 'Sun' || startClock.weekday === 'Mon' || startClock.weekday === 'Tue';
    if (!isSunToTue || startMinutes < PROMO_45_OPEN_MINUTES || startMinutes > PROMO_45_LAST_START_MINUTES) {
      return false;
    }
  }

  const peerIntervals = projectPeerBookingsOnDate(input.flightDate, input.activeBookings, input.currentBookingId, operatingClose);
  if (peerIntervals.some((b) => startMinutes < b.endMinutes && b.startMinutes < endMinutes)) return false;

  let windows: FreeWindow[];
  let candidateStarts: number[] | undefined;
  if (input.availableTimeSlots !== undefined) {
    const rawSlots = normalizeAvailabilitySlots(
      input.flightDate,
      input.availableTimeSlots,
      operatingOpen,
      operatingClose
    );
    const sellableSlots =
      input.packageId === PROMO_45_PACKAGE_ID
        ? rawSlots.filter((s) => s.startMinutes >= PROMO_45_OPEN_MINUTES && s.startMinutes <= PROMO_45_LAST_START_MINUTES)
        : rawSlots;
    if (sellableSlots.length === 0) return false;
    const openIntervals = mergeOpenIntervals(rawSlots);
    const fitsOpen = (s: number, e: number) => openIntervals.some((i) => s >= i.startMinutes && e <= i.endMinutes);
    const projected: number[] = [];
    const seen = new Set<number>();
    for (const slot of sellableSlots) {
      if (seen.has(slot.startMinutes)) continue;
      const projEnd = slot.startMinutes + durationMinutes;
      if (projEnd > operatingClose || !fitsOpen(slot.startMinutes, projEnd)) continue;
      if (peerIntervals.some((b) => slot.startMinutes < b.endMinutes && b.startMinutes < projEnd)) continue;
      seen.add(slot.startMinutes);
      projected.push(slot.startMinutes);
    }
    if (!seen.has(startMinutes)) return false;
    candidateStarts = projected;
    const dayOpen = projected[0];
    const dayClose = projected[projected.length - 1] + durationMinutes;
    windows = splitWindowsByNonBookingBlocks(partitionFreeWindows(dayOpen, dayClose, peerIntervals), openIntervals);
  } else {
    const dayOpen = input.packageId === PROMO_45_PACKAGE_ID ? Math.max(PROMO_45_OPEN_MINUTES, operatingOpen) : operatingOpen;
    windows = partitionFreeWindows(dayOpen, operatingClose, peerIntervals);
  }

  const enclosing = windows.find((w) => startMinutes >= w.startMinutes && endMinutes <= w.endMinutes);
  if (!enclosing) return false;

  const pick = (edge: number, step: number) =>
    pickStartsInWindow(enclosing, input.packageId, durationMinutes, edge, step, candidateStarts);
  const normalPicks = pick(NORMAL_CLEARANCE_MINUTES, NORMAL_CLEARANCE_MINUTES);
  const accepted = new Set(normalPicks);

  if (SHORT_SESSION_DURATIONS.has(durationMinutes)) {
    if (normalPicks.length === 0) {
      for (const s of pick(SHORT_SESSION_CLEARANCE_MINUTES, SHORT_SESSION_CLEARANCE_MINUTES)) accepted.add(s);
    } else if (normalPicks.length === 1 && enclosing.leftBooking && enclosing.rightBooking) {
      const tightEdge = pick(SHORT_SESSION_CLEARANCE_MINUTES, NORMAL_CLEARANCE_MINUTES);
      if (tightEdge.length >= 2) {
        for (const s of tightEdge) accepted.add(s);
      } else {
        const tightFull = pick(SHORT_SESSION_CLEARANCE_MINUTES, SHORT_SESSION_CLEARANCE_MINUTES);
        if (tightFull.length >= 2) for (const s of tightFull) accepted.add(s);
      }
    }
  }

  return accepted.has(startMinutes);
}
