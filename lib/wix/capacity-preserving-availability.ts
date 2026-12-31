import { getHoursForDayOfWeek } from '@/lib/config/facility-info';
import { is45MinutePromoDay } from '@/lib/scheduler/kantorovich-engine';
import { isWithin45MinutePromoWindow, weekdayOf } from '@/lib/scheduler/israel-clock';
import type { WixTimeSlot } from './bookings';

const NORMAL_CLEARANCE_MINUTES = 15;
const SHORT_SESSION_CLEARANCE_MINUTES = 5;
const MIN_NON_BOOKING_BLOCK_MINUTES = 30;
const SHORT_SESSION_DURATIONS = new Set([30, 45]);
const PROMO_45_PACKAGE_ID = 'pkg-promo-45';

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
  /** Israel flight date (`YYYY-MM-DD`), used to enforce the Sun–Tue 10:00–18:00 45-minute promotion window. */
  date?: string;
  availability: readonly WixNormalizedAvailability[];
  /**
   * Native duration add-on Time Slots for the selected package, kept separate from
   * `availability` so neighbor-gap checks and base duration summaries use plain
   * unextended service slots.
   */
  extendedSelectedAvailability?: readonly WixNormalizedAvailability[];
  /**
   * A signed Wix pricing-provider slot may carry a native add-on duration that
   * cannot be reconstructed from the base-service Time Slots request. It is
   * still evaluated against the same free-window duration cadence and fillers.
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

function byStartEnd(left: WixCapacityInterval, right: WixCapacityInterval): number {
  return left.startMinutes - right.startMinutes || left.endMinutes - right.endMinutes;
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
      return [{ packageId, startMinutes, endMinutes, startTime, endTime, durationMinutes: endMinutes - startMinutes, timeSlot }];
    })
    .sort(byStartEnd);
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
    .sort(byStartEnd);
}

function hasOverlap(candidate: WixCapacityInterval, booking: WixCapacityInterval): boolean {
  return candidate.startMinutes < booking.endMinutes && booking.startMinutes < candidate.endMinutes;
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

interface FreeWindow {
  startMinutes: number;
  endMinutes: number;
  leftBooking?: WixCapacityInterval;
  rightBooking?: WixCapacityInterval;
}

function isAllowedByPackageWindow(packageId: string, date: string | undefined, candidate: WixNormalizedAvailability): boolean {
  if (date) {
    const hours = getHoursForDayOfWeek(weekdayOf(date));
    if (candidate.startMinutes < hours.openMin || candidate.endMinutes > hours.closeMin) return false;
  }
  if (packageId !== PROMO_45_PACKAGE_ID) return true;
  if (date && !is45MinutePromoDay(date)) return false;
  return isWithin45MinutePromoWindow(candidate.startMinutes);
}

function partitionFreeWindows(
  dayOpenMinutes: number,
  dayCloseMinutes: number,
  bookings: readonly WixCapacityInterval[]
): FreeWindow[] {
  const windows: FreeWindow[] = [];
  let cursor = dayOpenMinutes;
  let leftBooking: WixCapacityInterval | undefined;
  let trailingRightBooking: WixCapacityInterval | undefined;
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

function splitWindowsByNonBookingBlocks(
  windows: readonly FreeWindow[],
  openIntervals: readonly WixCapacityInterval[]
): FreeWindow[] {
  if (openIntervals.length === 0) return [...windows];
  // Coalesce gaps shorter than the shortest sellable session (30m) so sparse
  // mocks or sub-30m notches are not treated as Wix Blocked Time boundaries.
  const mergedOpen: WixCapacityInterval[] = [];
  for (const interval of openIntervals) {
    const prev = mergedOpen[mergedOpen.length - 1];
    if (prev && interval.startMinutes - prev.endMinutes < MIN_NON_BOOKING_BLOCK_MINUTES) {
      prev.endMinutes = Math.max(prev.endMinutes, interval.endMinutes);
    } else {
      mergedOpen.push({ startMinutes: interval.startMinutes, endMinutes: interval.endMinutes });
    }
  }
  const split: FreeWindow[] = [];
  for (const window of windows) {
    let matched = false;
    for (const open of mergedOpen) {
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

function preservesAdjacentCapacity(
  candidate: WixNormalizedAvailability,
  before: WixCapacityInterval | undefined,
  after: WixCapacityInterval | undefined,
  availability: readonly WixNormalizedAvailability[],
  baseEligible: readonly WixNormalizedAvailability[]
): boolean {
  // Shortest sellable session is 30m + 5m minimum clearance = 35m; smaller gaps cannot hold a filler.
  if (before && candidate.startMinutes - before.endMinutes >= 35) {
    const potentialBefore = availability.some((filler) =>
      fillerFitsBetween(filler, before.endMinutes, candidate.startMinutes, before)
    );
    const fitsBefore = (target: WixNormalizedAvailability) =>
      availability.some((filler) => fillerFitsBetween(filler, before.endMinutes, target.startMinutes, before, undefined, target));
    if (potentialBefore && !fitsBefore(candidate) && baseEligible.some((alt) => alt.startMinutes > candidate.startMinutes && fitsBefore(alt))) {
      return false;
    }
  }
  if (after && after.startMinutes - candidate.endMinutes >= 35) {
    const potentialAfter = availability.some((filler) =>
      fillerFitsBetween(filler, candidate.endMinutes, after.startMinutes, undefined, after)
    );
    const fitsAfter = (target: WixNormalizedAvailability) =>
      availability.some((filler) => fillerFitsBetween(filler, target.endMinutes, after.startMinutes, undefined, after, target));
    if (potentialAfter && !fitsAfter(candidate) && baseEligible.some((alt) => alt.endMinutes < candidate.endMinutes && fitsAfter(alt))) {
      return false;
    }
  }
  return true;
}

function stepCadenceInWindows(
  candidates: readonly WixNormalizedAvailability[],
  bookings: readonly WixCapacityInterval[],
  availability: readonly WixNormalizedAvailability[],
  openIntervals: readonly WixCapacityInterval[]
): WixNormalizedAvailability[] {
  if (candidates.length === 0) return [];
  const dayOpen = candidates[0].startMinutes;
  const dayClose = candidates.reduce((max, item) => Math.max(max, item.endMinutes), 0);
  const windows = splitWindowsByNonBookingBlocks(partitionFreeWindows(dayOpen, dayClose, bookings), openIntervals);

  const pickInWindow = (
    window: FreeWindow,
    leftClearance: number,
    rightClearance: number,
    stepClearance: number
  ): WixNormalizedAvailability[] => {
    const minStart = window.leftBooking
      ? Math.max(window.startMinutes, window.leftBooking.endMinutes + leftClearance)
      : window.startMinutes;
    const maxEnd = window.rightBooking
      ? Math.min(window.endMinutes, window.rightBooking.startMinutes - rightClearance)
      : window.endMinutes;
    const baseEligible = candidates.filter(
      (candidate) =>
        candidate.startMinutes >= minStart &&
        candidate.endMinutes <= maxEnd &&
        !bookings.some((booking) => hasOverlap(candidate, booking))
    );
    const preservingEligible = baseEligible.filter((candidate) =>
      preservesAdjacentCapacity(candidate, window.leftBooking, window.rightBooking, availability, baseEligible)
    );
    const eligible = preservingEligible.length > 0 ? preservingEligible : baseEligible;
    const chosen: WixNormalizedAvailability[] = [];
    let nextAllowed = -Infinity;
    for (const candidate of eligible) {
      if (candidate.startMinutes >= nextAllowed) {
        chosen.push(candidate);
        nextAllowed = candidate.endMinutes + stepClearance;
      }
    }
    return chosen;
  };

  const pickShort = (window: FreeWindow, stepClearance: number) =>
    pickInWindow(window, SHORT_SESSION_CLEARANCE_MINUTES, SHORT_SESSION_CLEARANCE_MINUTES, stepClearance).filter((candidate) =>
      SHORT_SESSION_DURATIONS.has(candidate.durationMinutes)
    );

  const hasShortCandidates = candidates.some((candidate) => SHORT_SESSION_DURATIONS.has(candidate.durationMinutes));
  const offered: WixNormalizedAvailability[] = [];
  for (const window of windows) {
    let picks = pickInWindow(window, NORMAL_CLEARANCE_MINUTES, NORMAL_CLEARANCE_MINUTES, NORMAL_CLEARANCE_MINUTES);
    if (hasShortCandidates && picks.length === 0) {
      // Narrow 5-minute exception when normal 15m clearance loses every real 30m/45m slot (e.g. 45m gap).
      picks = pickShort(window, SHORT_SESSION_CLEARANCE_MINUTES);
    } else if (hasShortCandidates && picks.length === 1 && window.leftBooking && window.rightBooking) {
      // Bounded tight window (e.g. 120m gap for 2x45m): prefer 5m outer edge clearance with full 15m
      // internal turnaround, falling back to 5m internal step only when needed to fit >=2 short sessions.
      const tightEdgePicks = pickShort(window, NORMAL_CLEARANCE_MINUTES);
      if (tightEdgePicks.length >= 2) {
        picks = tightEdgePicks;
      } else {
        const tightFullPicks = pickShort(window, SHORT_SESSION_CLEARANCE_MINUTES);
        if (tightFullPicks.length >= 2) picks = tightFullPicks;
      }
    }
    offered.push(...picks);
  }
  return offered;
}

/**
 * Merges overlapping or contiguous sellable availability intervals into continuous open
 * simulator windows. Any mid-day Wix Blocked Time (where no service has slots) splits the
 * intervals so neither signed-slot validation nor `maxAvailableMinutes` extends across it.
 */
export function mergeOpenIntervals(slots: readonly WixCapacityInterval[]): WixCapacityInterval[] {
  const openIntervals: WixCapacityInterval[] = [];
  for (const slot of [...slots].sort(byStartEnd)) {
    const prev = openIntervals[openIntervals.length - 1];
    if (prev && slot.startMinutes <= prev.endMinutes) {
      prev.endMinutes = Math.max(prev.endMinutes, slot.endMinutes);
    } else {
      openIntervals.push({ startMinutes: slot.startMinutes, endMinutes: slot.endMinutes });
    }
  }
  return openIntervals;
}

/**
 * Steps raw Wix starts at `effectiveDuration + 15m` turnaround inside each free window between
 * confirmed Wix bookings and Wix non-booking blocks, keeping only departures that exist in Wix
 * Time Slots and preserve adjacent real booking opportunities. The 5-minute short-session
 * exception applies to 30m/45m flights when 15m clearance leaves 0 slots, or on a bounded window
 * when it unlocks >=2 short sessions. No candidate absent from Wix is ever introduced.
 */
export function filterCapacityPreservingStarts({
  selectedPackageId,
  date,
  availability,
  extendedSelectedAvailability,
  selectedCandidates,
  confirmedBookings,
}: FilterCapacityPreservingStartsInput): WixNormalizedAvailability[] {
  const bookings = orderedBookings(confirmedBookings);
  // Exclude unsellable package slots (such as 45m promo on Wed-Sat or outside 10:00-18:00)
  // before judging whether adjacent gaps still hold a real sellable booking.
  const sellableAvailability = availability.filter((candidate) =>
    isAllowedByPackageWindow(candidate.packageId, date, candidate)
  );
  const baseSelected = sellableAvailability.filter((candidate) => candidate.packageId === selectedPackageId).sort(byStartEnd);
  const openIntervals = mergeOpenIntervals(sellableAvailability);

  if (!selectedCandidates) {
    const activeCandidates = extendedSelectedAvailability
      ? extendedSelectedAvailability.filter((candidate) => isAllowedByPackageWindow(selectedPackageId, date, candidate)).sort(byStartEnd)
      : baseSelected;
    const windowOpenIntervals = extendedSelectedAvailability
      ? mergeOpenIntervals([...sellableAvailability, ...activeCandidates])
      : openIntervals;
    return stepCadenceInWindows(activeCandidates, bookings, sellableAvailability, windowOpenIntervals);
  }

  // Signed pricing-provider validation: project the signed duration across raw base starts inside
  // merged sellable open intervals (never across Wix Blocked Time) and apply the same cadence.
  const fitsInOpenInterval = (startMinutes: number, endMinutes: number) =>
    openIntervals.some((interval) => startMinutes >= interval.startMinutes && endMinutes <= interval.endMinutes);

  return selectedCandidates.filter((signed) => {
    if (!isAllowedByPackageWindow(selectedPackageId, date, signed)) return false;
    if (bookings.some((booking) => hasOverlap(signed, booking))) return false;
    if (baseSelected.length === 0) return false;
    const projected: WixNormalizedAvailability[] = [];
    const seenStarts = new Set<number>();
    for (const base of baseSelected) {
      if (seenStarts.has(base.startMinutes)) continue;
      const endMinutes = base.startMinutes + signed.durationMinutes;
      if (!fitsInOpenInterval(base.startMinutes, endMinutes)) continue;
      seenStarts.add(base.startMinutes);
      projected.push({ ...base, endMinutes, durationMinutes: signed.durationMinutes });
    }
    if (!seenStarts.has(signed.startMinutes)) return false;
    const offered = stepCadenceInWindows(projected, bookings, sellableAvailability, openIntervals);
    return offered.some((candidate) => candidate.startMinutes === signed.startMinutes && candidate.endMinutes === signed.endMinutes);
  });
}
