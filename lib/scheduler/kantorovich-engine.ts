import type { Booking, FlightSlot, SlotBlockPeriod } from '@/types';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { hasDeparted } from './israel-clock';
import { getKantorovichPricing } from './kantorovich-pricing';
import { isWithin45MinutePromoWindow } from './promo-45-window';

export { getKantorovichPricing, type KantorovichPricing } from './kantorovich-pricing';
export { evaluateDailyEfficiency, toPublicCapacityReport } from './kantorovich-efficiency';

export const TURNAROUND_MINUTES = 15;

/**
 * Valid full-slot durations (Flight + 15m turnaround):
 * - 30m flight -> 45m reserved (x3)
 * - 45m promo  -> 60m reserved (x2, daytime only)
 * - 60m flight -> 75m reserved (x1, base standard)
 * - 90m flight -> 105m reserved (x4)
 * - 120m pro   -> 150m reserved (2x75m block)
 */
export const VALID_RESERVED_DURATIONS_DAY = [45, 60, 75, 105, 150];
export const VALID_RESERVED_DURATIONS_PRIME = [45, 75, 105, 150]; // In prime time, 60m promo is disabled

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function getReservedMinutesForFlight(durationMinutes: number): number {
  // Active 30m discovery flight (plus any historical 20m booking) occupies one 45m block.
  if (durationMinutes <= 30) return 45;
  // 120m Pro assessment occupies a full 150m constructor block (120m flight + 30m briefing/turnaround).
  if (durationMinutes === 120) return 150;
  if (durationMinutes === 240) return 255;
  return durationMinutes + TURNAROUND_MINUTES;
}

export interface DayOperatingConfig {
  dayOfWeek: number; // 0 = Sun ... 5 = Fri, 6 = Sat
  openMinutes: number;
  closeMinutes: number;
  totalFundMinutes: number;
  operatingWindow: string;
  isSaturday: boolean;
  isFriday: boolean;
}

export function getDayOperatingConfig(dateString: string): DayOperatingConfig {
  const [year, month, day] = dateString.split('-').map(Number);
  const dayOfWeek = new Date(year, (month || 1) - 1, day || 1).getDay();
  const { open, close, openMin, closeMin } = FACILITY_INFO.hours.daily;

  // Every day mirrors Wix's configured business and Nathanel staff availability.
  // Saturday keeps its prime-time pricing semantics; Sun–Tue promo stays disabled on Saturday.
  return {
    dayOfWeek,
    openMinutes: openMin,
    closeMinutes: closeMin,
    totalFundMinutes: closeMin - openMin,
    operatingWindow: `${open} – ${close}`,
    isSaturday: dayOfWeek === 6,
    isFriday: dayOfWeek === 5,
  };
}

/**
 * Longest mission (pure flight minutes, at least `baseMinutes`) such that every mission
 * length up to it reserves no more than `windowMinutes`. The buffer map is not monotonic
 * (a 120-minute mission reserves 150 minutes, a 121-minute one 136), so the limit stops
 * at the first length that would overrun the window.
 */
export function longestMissionWithin(windowMinutes: number, baseMinutes: number): number {
  let longest = baseMinutes;
  for (let minutes = baseMinutes + 1; getReservedMinutesForFlight(minutes) <= windowMinutes; minutes++) {
    longest = minutes;
  }
  return longest;
}

/** The ₪490 45-minute discounted flight is a Sun–Tue daytime-only offer. */
export function is45MinutePromoDay(dateString: string): boolean {
  const { dayOfWeek } = getDayOperatingConfig(dateString);
  return dayOfWeek >= 0 && dayOfWeek <= 2;
}

/**
 * Checks whether a gap can be filled by sellable packages. When `intervalStartMinutes` is given,
 * a 60m promo block may only start inside `isWithin45MinutePromoWindow(t)` (10:00–18:00 on Sun–Tue).
 */
export function canTileIntervalZeroWaste(
  gapMinutes: number,
  isPrimeTime: boolean,
  is45MinutePromoAvailable = true,
  intervalStartMinutes?: number
): boolean {
  if (gapMinutes === 0) return true;
  if (gapMinutes < 45) return false;

  const promoEligible = !isPrimeTime && is45MinutePromoAvailable;
  const dp = new Array(gapMinutes + 1).fill(false);
  dp[0] = true;

  for (let i = 0; i <= gapMinutes; i++) {
    if (!dp[i]) continue;
    const allowPromoHere =
      promoEligible && (intervalStartMinutes === undefined || isWithin45MinutePromoWindow(intervalStartMinutes + i));
    const allowed = allowPromoHere ? VALID_RESERVED_DURATIONS_DAY : VALID_RESERVED_DURATIONS_PRIME;
    for (const block of allowed) {
      if (i + block <= gapMinutes) dp[i + block] = true;
    }
  }

  return dp[gapMinutes];
}

function getBlockMetadata(startMinutes: number, config: DayOperatingConfig): { period: SlotBlockPeriod; label: string } {
  if (config.isSaturday) return { period: 'saturday_prime', label: 'Saturday Operations (09:00–24:00)' };
  if (startMinutes < 15 * 60) return { period: 'morning', label: 'Morning Operations (09:00–15:00)' };
  if (startMinutes < 18 * 60) return { period: 'afternoon', label: 'Afternoon Operations (15:00–18:00)' };
  return { period: 'evening', label: 'Evening Prime-Time Operations (18:00–24:00)' };
}

function getConstructor150Blocks(config: Pick<DayOperatingConfig, 'openMinutes' | 'closeMinutes'>) {
  const blocks: Array<{ start: number; end: number }> = [];
  for (let start = config.openMinutes; start + 150 <= config.closeMinutes; start += 150) {
    blocks.push({ start, end: start + 150 });
  }
  return blocks;
}

/**
 * Adds candidate starts at this package's actual reserved cadence in either direction
 * from an availability boundary (30m -> 45m steps, 60m -> 75m steps, etc.), reconnecting
 * the grid at each booking's turnaround rather than a fixed 75-minute display grid.
 */
function addReservedCadenceStarts(
  candidates: Set<number>,
  anchorMinutes: number,
  reservedDuration: number,
  config: Pick<DayOperatingConfig, 'openMinutes' | 'closeMinutes'>,
  direction: 1 | -1
): void {
  if (direction === 1) {
    for (let start = anchorMinutes; start + reservedDuration <= config.closeMinutes; start += reservedDuration) {
      if (start >= config.openMinutes) candidates.add(start);
    }
    return;
  }
  for (let start = anchorMinutes - reservedDuration; start >= config.openMinutes; start -= reservedDuration) {
    if (start + reservedDuration <= config.closeMinutes) candidates.add(start);
  }
}

/**
 * `minSellableGaps` judges the time left before and after a departure by what a customer can still buy
 * (nothing, or at least the shortest 45-minute reservation) instead of by exact zero-waste tiling. Wix
 * mode uses it: Wix owns the bookings, and an add-on mission of 80 minutes (95 reserved) can never be
 * tiled exactly, so the strict rule would hide every later departure of the day.
 */
export interface SlotGenerationOptions {
  minSellableGaps?: boolean;
}

/** The only fields slot generation reads from a booking: a reserved interval is enough. */
export type ReservedBooking = Pick<Booking, 'bookingDate' | 'startTime' | 'endTime' | 'durationMinutes' | 'status'>;

/**
 * Generates the smart Kantorovich time-slot grid for a given date and requested flight duration.
 * Incorporates:
 * - T_reserved = T_play + 15 min
 * - Package-specific departure cadence: 30m -> 45m, 45m -> 60m, 60m -> 75m, 90m -> 105m, 120m -> 150m
 * - Cadence reconnection at each booked interval and at the operating-day close
 * - 09:00-24:00 operating window, Sunday through Saturday
 * - 150-minute block Smart Pairing & Anti-Gap Zero-Waste protection
 * - Discounted Promotion: 45m departs Sunday–Tuesday 10:00-18:00; 90m is a flat 850 ILS
 */
export function generateKantorovichSlots(
  dateString: string,
  durationMinutes: number,
  existingBookings: readonly ReservedBooking[],
  options: SlotGenerationOptions = {}
): FlightSlot[] {
  const config = getDayOperatingConfig(dateString);
  const reservedDuration = getReservedMinutesForFlight(durationMinutes);
  const isPromoDay = is45MinutePromoDay(dateString);

  // Convert active bookings for this date into reserved intervals [startMin, reservedEndMin]
  const bookedIntervals = existingBookings
    .filter((b) => b.bookingDate === dateString && b.status !== 'cancelled')
    .map((b) => {
      const startMin = timeToMinutes(b.startTime);
      const flightEndMin = timeToMinutes(b.endTime);
      const flightDur = b.durationMinutes || Math.max(30, flightEndMin - startMin);
      const resEndMin = startMin + getReservedMinutesForFlight(flightDur);
      return { booking: b, startMin, endMin: resEndMin, flightDur, reservedDur: resEndMin - startMin };
    })
    .sort((a, b) => a.startMin - b.startMin);

  const candidateStarts = new Set<number>();
  addReservedCadenceStarts(candidateStarts, config.openMinutes, reservedDuration, config, 1);
  // Closing-aligned candidate so a valid final mission is not discarded when the day is not an exact multiple.
  candidateStarts.add(config.closeMinutes - reservedDuration);
  for (const booking of bookedIntervals) {
    addReservedCadenceStarts(candidateStarts, booking.startMin, reservedDuration, config, -1);
    addReservedCadenceStarts(candidateStarts, booking.endMin, reservedDuration, config, 1);
  }

  const constructor150Blocks = getConstructor150Blocks(config);
  const sortedStarts = Array.from(candidateStarts).sort((a, b) => a - b);
  const slots: FlightSlot[] = [];

  for (const startMin of sortedStarts) {
    const flightEndMin = startMin + durationMinutes;
    const reservedEndMin = startMin + reservedDuration;
    if (reservedEndMin > config.closeMinutes) continue;

    const startTimeStr = minutesToTime(startMin);
    const { period, label } = getBlockMetadata(startMin, config);
    const pricing = getKantorovichPricing(durationMinutes, startMin, config.isSaturday);
    const baseSlot: FlightSlot = {
      id: `slot-${dateString}-${startTimeStr}`,
      date: dateString,
      startTime: startTimeStr,
      endTime: minutesToTime(flightEndMin),
      reservedEndTime: minutesToTime(reservedEndMin),
      durationMinutes,
      totalReservedMinutes: reservedDuration,
      available: false,
      blockPeriod: period,
      blockLabel: label,
      isPrimeTime: pricing.isPrimeTime,
      dynamicPriceIls: pricing.dynamicPriceIls,
      basePriceIls: pricing.basePriceIls,
      yieldPerMinIls: pricing.yieldPerMinIls,
    };

    // Discounted 45-minute promotion runs Sunday–Tuesday, departing 10:00–18:00.
    // Keep closed candidates in the result for diagnostics and the zero-slots UX.
    if (durationMinutes === 45 && !isPromoDay) {
      slots.push({
        ...baseSlot,
        disabledReason: 'promo_days_only',
        disabledNote: 'Discounted 45-minute promotion (₪490) is available Sunday–Tuesday only.',
      });
      continue;
    }

    if (durationMinutes === 45 && !isWithin45MinutePromoWindow(startMin)) {
      slots.push({
        ...baseSlot,
        disabledReason: 'daytime_only_promo',
        disabledNote: 'Discounted 45-minute promotion (₪490) departs from 10:00 to 18:00 only.',
      });
      continue;
    }

    // Check collision with existing bookings
    const overlappingBooking = bookedIntervals.find((b) => startMin < b.endMin && reservedEndMin > b.startMin);
    if (overlappingBooking) {
      slots.push({
        ...baseSlot,
        disabledReason: 'booked',
        disabledNote: `Reserved (${minutesToTime(overlappingBooking.startMin)}–${minutesToTime(overlappingBooking.endMin)} incl. 15m prep)`,
      });
      continue;
    }

    // Anti-Gap Zero-Waste Validation (Rule #1 of Kantorovich): only real reservations and operating window bound capacity.
    let prevBoundary = config.openMinutes;
    for (const b of bookedIntervals) {
      if (b.endMin <= startMin && b.endMin > prevBoundary) prevBoundary = b.endMin;
    }

    let nextBoundary = config.closeMinutes;
    for (const b of bookedIntervals) {
      if (b.startMin >= reservedEndMin && b.startMin < nextBoundary) nextBoundary = b.startMin;
    }

    const gapBefore = startMin - prevBoundary;
    const gapAfter = nextBoundary - reservedEndMin;
    const gapOk = (gap: number, startMinutes: number) =>
      options.minSellableGaps
        ? gap === 0 || gap >= 45
        : canTileIntervalZeroWaste(gap, config.isSaturday || startMinutes > 18 * 60, isPromoDay, startMinutes);
    const validBefore = gapOk(gapBefore, prevBoundary);
    const tightWindowFlush =
      Boolean(options.minSellableGaps) &&
      gapBefore === 0 &&
      gapAfter > 0 &&
      gapAfter < 45 &&
      (nextBoundary === config.closeMinutes || nextBoundary - prevBoundary < reservedDuration + 45);
    const validAfter = tightWindowFlush || gapOk(gapAfter, reservedEndMin);

    if (!validBefore || !validAfter) {
      const badGap = !validBefore ? gapBefore : gapAfter;
      const suggestedStart = !validBefore ? prevBoundary : Math.max(prevBoundary, nextBoundary - reservedDuration);
      const suggested = minutesToTime(suggestedStart);
      const suggestedNext = minutesToTime(suggestedStart + reservedDuration);
      slots.push({
        ...baseSlot,
        disabledReason: 'orphan_gap',
        suggestedAlternativeTime: `${suggested} / ${suggestedNext}`,
        disabledNote: `Zero-Waste Lock: Leaves ${badGap}m dead window. Choose ${suggested} or ${suggestedNext}.`,
      });
      continue;
    }

    // Smart Pairing & Recommendation Detection (Rule #2: 150-Minute Constructor)
    let smartRecommendation: FlightSlot['smartRecommendation'] = null;
    let recommendationNote: string | undefined;

    for (const blk of constructor150Blocks) {
      if (startMin >= blk.start && reservedEndMin <= blk.end) {
        const usedInBlk = bookedIntervals
          .filter((b) => b.startMin >= blk.start && b.endMin <= blk.end)
          .reduce((acc, b) => acc + b.reservedDur, 0);
        if (usedInBlk > 0 && usedInBlk + reservedDuration === 150) {
          smartRecommendation = 'optimal_150_pair';
          recommendationNote = `Smart 150m Pairing: Perfectly completes ${minutesToTime(blk.start)}–${minutesToTime(blk.end)} block with 0m waste!`;
          break;
        }
      }
    }

    if (!smartRecommendation && durationMinutes === 45 && isPromoDay && period === 'afternoon') {
      smartRecommendation = 'daytime_promo_fit';
      recommendationNote = 'Optimal 60m grid alignment in 15:00–18:00 afternoon window';
    } else if (!smartRecommendation && (gapBefore === 0 || gapAfter === 0)) {
      smartRecommendation = 'zero_waste_fit';
      recommendationNote = 'Zero-Waste aligned slot (includes +15m technical turnaround)';
    }

    let nextHardStop = config.closeMinutes;
    for (const b of bookedIntervals) {
      if (b.startMin >= startMin && b.startMin < nextHardStop) nextHardStop = b.startMin;
    }

    slots.push({
      ...baseSlot,
      available: true,
      smartRecommendation,
      recommendationNote,
      disabledReason: null,
      maxAvailableMinutes: longestMissionWithin(nextHardStop - startMin, durationMinutes),
    });
  }

  return slots;
}

/**
 * Closes departures that have already left by Israel time. Slot generation is a pure
 * function of the day's bookings; the caller supplies the clock.
 */
export function closeDepartedSlots(slots: FlightSlot[], now: Date): FlightSlot[] {
  return slots.map((slot) =>
    slot.available && hasDeparted(slot.date, slot.startTime, now)
      ? {
          ...slot,
          available: false,
          disabledReason: 'departed',
          disabledNote: 'This departure has already left.',
          smartRecommendation: null,
        }
      : slot
  );
}
