import type { WixTimeSlot } from './bookings';

const NORMAL_CLEARANCE_MINUTES = 15;
const SHORT_SESSION_CLEARANCE_MINUTES = 5;
const SHORT_SESSION_DURATIONS = new Set([30, 45]);

export interface WixCapacityInterval {
  startMinutes: number;
  endMinutes: number;
}

export interface WixNormalizedAvailability extends WixCapacityInterval {
  packageId: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  timeSlot: WixTimeSlot;
}

interface FilterCapacityPreservingStartsInput {
  selectedPackageId: string;
  availability: readonly WixNormalizedAvailability[];
  /**
   * A signed Wix pricing-provider slot may carry a native add-on duration that
   * cannot be reconstructed from the base-service Time Slots request. It is
   * still evaluated against every raw Wix candidate as a potential filler.
   */
  selectedCandidates?: readonly WixNormalizedAvailability[];
  confirmedBookings: readonly WixCapacityInterval[];
}

interface LocalDateTime {
  dayIndex: number;
  minutes: number;
}

function parseLocalDateTime(value: string): LocalDateTime | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  const dayIndex = Date.UTC(Number(year), Number(month) - 1, Number(day)) / 86_400_000;
  const minutes = Number(hour) * 60 + Number(minute);
  return Number.isFinite(dayIndex) && minutes >= 0 && minutes < 24 * 60 ? { dayIndex, minutes } : null;
}

function localTime(value: string): string | null {
  const matched = /T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value);
  return matched?.[1] ?? null;
}

/**
 * Turns Wix's local appointment payload into validated capacity candidates.
 * Invalid or non-bookable records are ignored: the policy must never invent a
 * departure from malformed upstream data.
 */
export function normalizeWixAvailability(packageId: string, timeSlots: readonly WixTimeSlot[]): WixNormalizedAvailability[] {
  return timeSlots
    .flatMap((timeSlot) => {
      if (timeSlot.bookable === false) return [];
      const start = parseLocalDateTime(timeSlot.localStartDate);
      const end = parseLocalDateTime(timeSlot.localEndDate);
      const startTime = localTime(timeSlot.localStartDate);
      const endTime = localTime(timeSlot.localEndDate);
      const startMinutes = start?.minutes;
      const endMinutes = start && end ? end.minutes + (end.dayIndex - start.dayIndex) * 24 * 60 : undefined;
      if (startMinutes === undefined || endMinutes === undefined || !startTime || !endTime || endMinutes <= startMinutes) return [];
      return [
        {
          packageId,
          startMinutes,
          endMinutes,
          startTime,
          endTime,
          durationMinutes: endMinutes - startMinutes,
          timeSlot,
        },
      ];
    })
    .sort((left, right) => left.startMinutes - right.startMinutes || left.endMinutes - right.endMinutes);
}

function durationOf(interval: WixCapacityInterval): number {
  return interval.endMinutes - interval.startMinutes;
}

function clearanceFor(left: WixCapacityInterval, right: WixCapacityInterval): number {
  return SHORT_SESSION_DURATIONS.has(durationOf(left)) || SHORT_SESSION_DURATIONS.has(durationOf(right))
    ? SHORT_SESSION_CLEARANCE_MINUTES
    : NORMAL_CLEARANCE_MINUTES;
}

function hasRequiredClearance(left: WixCapacityInterval, right: WixCapacityInterval): boolean {
  return right.startMinutes - left.endMinutes >= clearanceFor(left, right);
}

function orderedBookings(bookings: readonly WixCapacityInterval[]): WixCapacityInterval[] {
  return [...bookings]
    .filter((booking) => Number.isFinite(booking.startMinutes) && Number.isFinite(booking.endMinutes) && booking.endMinutes > booking.startMinutes)
    .sort((left, right) => left.startMinutes - right.startMinutes || left.endMinutes - right.endMinutes);
}

function hasOverlap(candidate: WixCapacityInterval, booking: WixCapacityInterval): boolean {
  return candidate.startMinutes < booking.endMinutes && booking.startMinutes < candidate.endMinutes;
}

function previousBooking(candidate: WixCapacityInterval, bookings: readonly WixCapacityInterval[]): WixCapacityInterval | undefined {
  return bookings.filter((booking) => booking.endMinutes <= candidate.startMinutes).at(-1);
}

function nextBooking(candidate: WixCapacityInterval, bookings: readonly WixCapacityInterval[]): WixCapacityInterval | undefined {
  return bookings.find((booking) => booking.startMinutes >= candidate.endMinutes);
}

function fillerFitsBetween(
  filler: WixNormalizedAvailability,
  fromMinutes: number,
  toMinutes: number,
  leftBoundary?: WixCapacityInterval,
  rightBoundary?: WixCapacityInterval,
  selected?: WixCapacityInterval
): boolean {
  if (filler.startMinutes < fromMinutes || filler.endMinutes > toMinutes) return false;
  if (leftBoundary && !hasRequiredClearance(leftBoundary, filler)) return false;
  if (rightBoundary && !hasRequiredClearance(filler, rightBoundary)) return false;
  if (!selected) return true;
  return filler.endMinutes <= selected.startMinutes
    ? hasRequiredClearance(filler, selected)
    : hasRequiredClearance(selected, filler);
}

/**
 * Keeps raw Wix starts only when a chosen departure does not destroy the
 * immediately adjacent real booking opportunity. The five-minute exception is
 * deliberate and narrow: at least one side of that pair must be a 30/45-minute
 * session. No candidate absent from Wix can be introduced here.
 */
export function filterCapacityPreservingStarts({
  selectedPackageId,
  availability,
  selectedCandidates,
  confirmedBookings,
}: FilterCapacityPreservingStartsInput): WixNormalizedAvailability[] {
  const selected = selectedCandidates
    ? [...selectedCandidates]
    : availability.filter((candidate) => candidate.packageId === selectedPackageId);
  const bookings = orderedBookings(confirmedBookings);
  if (bookings.length === 0) return selected;

  return selected.filter((candidate) => {
    if (bookings.some((booking) => hasOverlap(candidate, booking))) return false;
    const before = previousBooking(candidate, bookings);
    const after = nextBooking(candidate, bookings);
    if (before && !hasRequiredClearance(before, candidate)) return false;
    if (after && !hasRequiredClearance(candidate, after)) return false;

    if (before) {
      const potentialBefore = availability.some((filler) =>
        fillerFitsBetween(filler, before.endMinutes, candidate.startMinutes, before)
      );
      const preservedBefore = availability.some((filler) =>
        fillerFitsBetween(filler, before.endMinutes, candidate.startMinutes, before, undefined, candidate)
      );
      if (potentialBefore && !preservedBefore) return false;
    }

    if (after) {
      const potentialAfter = availability.some((filler) =>
        fillerFitsBetween(filler, candidate.endMinutes, after.startMinutes, undefined, after)
      );
      const preservedAfter = availability.some((filler) =>
        fillerFitsBetween(filler, candidate.endMinutes, after.startMinutes, undefined, after, candidate)
      );
      if (potentialAfter && !preservedAfter) return false;
    }

    return true;
  });
}
