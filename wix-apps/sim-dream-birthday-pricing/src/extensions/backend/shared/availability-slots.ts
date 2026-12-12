export interface AvailabilityTimeSlotRecord {
  localStartDate?: string | null;
  localEndDate?: string | null;
  bookable?: boolean | null;
}

export interface CapacityInterval {
  startMinutes: number;
  endMinutes: number;
}

export interface FreeWindow {
  startMinutes: number;
  endMinutes: number;
  leftBooking?: CapacityInterval;
  rightBooking?: CapacityInterval;
}

const MIN_NON_BOOKING_BLOCK_MINUTES = 30;
const LOCAL_DATE_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

export function calendarDayDistance(fromDate: string, toDate: string): number {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86_400_000);
}

export function byStartEnd(left: CapacityInterval, right: CapacityInterval): number {
  return left.startMinutes - right.startMinutes || left.endMinutes - right.endMinutes;
}

function parseLocalDateTime(value: string | null | undefined): { date: string; minutes: number } | null {
  if (!value) return null;
  const match = LOCAL_DATE_TIME.exec(value);
  if (!match) return null;
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  if (hour < 0 || hour >= 24 || minute < 0 || minute >= 60) return null;
  return { date: match[1], minutes: hour * 60 + minute };
}

export function normalizeAvailabilitySlots(
  flightDate: string,
  timeSlots: readonly AvailabilityTimeSlotRecord[],
  operatingOpenMinutes: number,
  operatingCloseMinutes: number
): CapacityInterval[] {
  const intervals: CapacityInterval[] = [];
  for (const slot of timeSlots) {
    if (slot.bookable === false) continue;
    const start = parseLocalDateTime(slot.localStartDate);
    const end = parseLocalDateTime(slot.localEndDate);
    if (!start || !end || start.date !== flightDate) continue;
    const startMinutes = start.minutes;
    const endMinutes = end.minutes + calendarDayDistance(flightDate, end.date) * 24 * 60;
    if (endMinutes <= startMinutes || startMinutes < operatingOpenMinutes || endMinutes > operatingCloseMinutes) {
      continue;
    }
    intervals.push({ startMinutes, endMinutes });
  }
  return intervals.sort(byStartEnd);
}

export function mergeOpenIntervals(slots: readonly CapacityInterval[]): CapacityInterval[] {
  const merged: CapacityInterval[] = [];
  for (const slot of slots) {
    const prev = merged[merged.length - 1];
    if (prev && slot.startMinutes <= prev.endMinutes) {
      prev.endMinutes = Math.max(prev.endMinutes, slot.endMinutes);
    } else {
      merged.push({ startMinutes: slot.startMinutes, endMinutes: slot.endMinutes });
    }
  }
  return merged;
}

export function splitWindowsByNonBookingBlocks(
  windows: readonly FreeWindow[],
  openIntervals: readonly CapacityInterval[]
): FreeWindow[] {
  if (openIntervals.length === 0) return [...windows];
  const coalesced: CapacityInterval[] = [];
  for (const interval of openIntervals) {
    const prev = coalesced[coalesced.length - 1];
    if (prev && interval.startMinutes - prev.endMinutes < MIN_NON_BOOKING_BLOCK_MINUTES) {
      prev.endMinutes = Math.max(prev.endMinutes, interval.endMinutes);
    } else {
      coalesced.push({ startMinutes: interval.startMinutes, endMinutes: interval.endMinutes });
    }
  }
  const split: FreeWindow[] = [];
  for (const window of windows) {
    let matched = false;
    for (const open of coalesced) {
      const startMinutes = Math.max(window.startMinutes, open.startMinutes);
      const endMinutes = Math.min(window.endMinutes, open.endMinutes);
      if (endMinutes <= startMinutes) continue;
      matched = true;
      split.push({
        startMinutes,
        endMinutes,
        leftBooking:
          window.leftBooking && open.startMinutes - window.leftBooking.endMinutes < MIN_NON_BOOKING_BLOCK_MINUTES
            ? window.leftBooking
            : undefined,
        rightBooking:
          window.rightBooking && window.rightBooking.startMinutes - open.endMinutes < MIN_NON_BOOKING_BLOCK_MINUTES
            ? window.rightBooking
            : undefined,
      });
    }
    if (!matched) split.push(window);
  }
  return split;
}
