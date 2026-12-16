import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Booking } from '@/types';
import {
  calendarDayLabel,
  calendarMonthCells,
  calendarNavigationLabels,
  calendarWeekDays,
  calendarWeekdayNames,
  formatCalendarDate,
  formatCalendarDayNumber,
  formatCalendarMonth,
  monthStartForYmd,
} from '@/lib/i18n/calendar-presentation';
import { clampToBookingHorizon, isBeyondBookingHorizon, maxBookableDate } from '@/lib/scheduler/booking-horizon';
import {
  canTileIntervalZeroWaste,
  generateKantorovichSlots,
  getDayOperatingConfig,
  getReservedMinutesForFlight,
  is45MinutePromoDay,
  minutesToTime,
  timeToMinutes,
} from '@/lib/scheduler/kantorovich-engine';
import { ALL_LANGUAGES, ARABIC_RE, HEBREW_RE } from './_support/i18n-helpers';
import {
  ENGINE_DURATIONS,
  WEEKDAY_DATES,
  bookEngineOfferedSlots,
  bookingStepsArb,
  dateArb,
  liveIntervals,
  makeBooking,
} from './_support/scheduler';

const availabilityMocks = vi.hoisted(() => ({ getWixCapacityPreservingSlots: vi.fn() }));

vi.mock('@/lib/wix/availability-adapter', () => ({
  getWixCapacityPreservingSlots: availabilityMocks.getWixCapacityPreservingSlots,
}));

import { offeredWixDepartureFor } from '@/lib/wix/booking-grid-policy';

// ---------------------------------------------------------------------------
// Booking horizon
// ---------------------------------------------------------------------------

describe('booking horizon', () => {
  it('ends on the same calendar date one year from today', () => {
    expect(maxBookableDate('2026-11-08')).toBe('2027-11-08');
    expect(maxBookableDate('2026-12-31')).toBe('2027-12-31');
    expect(maxBookableDate('2027-02-28')).toBe('2028-02-28');
  });

  it('rolls a leap day back to 28 February when the next year has none', () => {
    expect(maxBookableDate('2028-02-29')).toBe('2029-02-28');
    expect(maxBookableDate('2027-02-28')).toBe('2028-02-28');
  });

  it('is unknown, and never rejects, before today is known', () => {
    expect(maxBookableDate('')).toBe('');
    expect(maxBookableDate('not-a-date')).toBe('');
    expect(isBeyondBookingHorizon('2099-01-01', '')).toBe(false);
    expect(clampToBookingHorizon('2099-01-01', '')).toBe('2099-01-01');
  });

  it('accepts the last day and rejects the day after it', () => {
    expect(isBeyondBookingHorizon('2027-11-08', '2026-11-08')).toBe(false);
    expect(isBeyondBookingHorizon('2027-11-09', '2026-11-08')).toBe(true);
    expect(isBeyondBookingHorizon('2026-11-08', '2026-11-08')).toBe(false);
  });

  it('clamps a later date to the last bookable day and leaves earlier dates alone', () => {
    expect(clampToBookingHorizon('2030-06-01', '2026-11-08')).toBe('2027-11-08');
    expect(clampToBookingHorizon('2027-03-14', '2026-11-08')).toBe('2027-03-14');
  });
});

// ---------------------------------------------------------------------------
// Localized calendar presentation
// ---------------------------------------------------------------------------

describe('localized calendar presentation', () => {
  it('uses Sunday-first weeks for English and Monday-first weeks for French and Russian', () => {
    expect(calendarWeekDays('2026-11-04', 'en').map((day) => day.dateStr)).toEqual([
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
    ]);
    expect(calendarWeekDays('2026-11-04', 'fr')[0]?.dateStr).toBe('2026-11-02');
    expect(calendarWeekDays('2026-11-04', 'ru')[0]?.dateStr).toBe('2026-11-02');
    expect(calendarWeekdayNames('en')).toHaveLength(7);
  });

  it('builds a stable six-week month grid with selectable adjacent future dates', () => {
    const cells = calendarMonthCells(new Date(2026, 9, 1), 'en', '2026-10-20');

    expect(cells).toHaveLength(42);
    expect(cells[0]?.dateStr).toBe('2026-09-27');
    expect(cells.at(-1)?.dateStr).toBe('2026-11-07');
    expect(cells.find((cell) => cell.dateStr === '2026-11-02')).toMatchObject({
      isCurrentMonth: false,
      isPast: false,
    });
  });

  it('formats dates in the visitor language without cross-script contamination', () => {
    expect(formatCalendarDate('2026-11-04', 'he')).toMatch(/[\u0590-\u05FF]/);
    expect(formatCalendarDate('2026-11-04', 'ar')).toMatch(/[\u0600-\u06FF]/);
  });

  it('keeps week pager controls complete and isolated in all seven languages', () => {
    for (const language of ALL_LANGUAGES) {
      const labels = calendarNavigationLabels(language);
      expect(labels.previousWeek).not.toHaveLength(0);
      expect(labels.nextWeek).not.toHaveLength(0);
      expect(labels.today).not.toHaveLength(0);
      expect(labels.horizonNote).not.toHaveLength(0);
    }

    expect(calendarNavigationLabels('he').nextWeek).toMatch(HEBREW_RE);
    expect(calendarNavigationLabels('ar').nextWeek).toMatch(ARABIC_RE);
    for (const key of ['today', 'horizonNote'] as const) {
      expect(calendarNavigationLabels('he')[key]).toMatch(HEBREW_RE);
      expect(calendarNavigationLabels('he')[key]).not.toMatch(ARABIC_RE);
      expect(calendarNavigationLabels('ar')[key]).toMatch(ARABIC_RE);
      expect(calendarNavigationLabels('ar')[key]).not.toMatch(HEBREW_RE);
    }
  });

  it('flags month cells past the one-year booking horizon', () => {
    const cells = calendarMonthCells(new Date(2027, 10, 1), 'en', '2026-11-08');

    expect(cells.find((cell) => cell.dateStr === '2027-11-08')?.isBeyondHorizon).toBe(false);
    expect(cells.find((cell) => cell.dateStr === '2027-11-09')?.isBeyondHorizon).toBe(true);
    expect(calendarMonthCells(new Date(2026, 10, 1), 'en', '2026-11-08').some((cell) => cell.isBeyondHorizon)).toBe(false);
  });

  it('retains safe, readable output when an upstream calendar value is malformed', () => {
    expect(formatCalendarDate('not-a-date', 'es')).toBe('not-a-date');
    expect(calendarDayLabel('not-a-date', 'en')).toBe('not-a-date');
    expect(formatCalendarDayNumber(12, 'es')).toBe('12');
    expect(formatCalendarMonth(new Date(2026, 10, 1), 'es')).toMatch(/2026/);
    expect(monthStartForYmd('not-a-date')).toBeInstanceOf(Date);
  });
});

// ---------------------------------------------------------------------------
// Wix pricing departure policy
// ---------------------------------------------------------------------------

describe('Wix pricing departure policy', () => {
  beforeEach(() => {
    availabilityMocks.getWixCapacityPreservingSlots.mockReset();
  });

  it('prices an unconfirmed departure only when the shared capacity-preserving calendar offers it', async () => {
    availabilityMocks.getWixCapacityPreservingSlots.mockResolvedValue([
      { startTime: '12:20', available: true, isPrimeTime: false },
    ]);

    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-27T10:20:00.000Z', 'CREATED')
    ).resolves.toEqual({ flightDate: '2026-12-27', startTime: '12:20', isPrimeTime: false });
    expect(availabilityMocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith('2026-12-27', 'pkg-captain-60');
  });

  it('uses the signed Wix slot end time when the unconfirmed booking has native duration add-ons', async () => {
    availabilityMocks.getWixCapacityPreservingSlots.mockResolvedValue([
      { startTime: '12:20', available: true, isPrimeTime: false },
    ]);

    await expect(
      offeredWixDepartureFor(
        'pkg-captain-60',
        '2026-12-27T10:20:00.000Z',
        'CREATED',
        '2026-12-27T11:50:00.000Z'
      )
    ).resolves.toEqual({ flightDate: '2026-12-27', startTime: '12:20', isPrimeTime: false });
    expect(availabilityMocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith('2026-12-27', 'pkg-captain-60', {
      selectedTimeSlot: {
        localStartDate: '2026-12-27T12:20:00',
        localEndDate: '2026-12-27T13:50:00',
        bookable: true,
      },
    });
  });

  it('refuses an unconfirmed draft start that raw Wix capacity does not offer, without a fixed-grid fallback', async () => {
    availabilityMocks.getWixCapacityPreservingSlots.mockResolvedValue([]);

    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-27T10:20:00.000Z', 'CREATED')
    ).resolves.toBeNull();
  });

  it('fails closed when the capacity source cannot be read', async () => {
    availabilityMocks.getWixCapacityPreservingSlots.mockRejectedValue(new Error('Booking Reader unavailable'));

    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-27T10:20:00.000Z', 'CREATED')
    ).rejects.toThrow('Booking Reader unavailable');
  });

  it('prices CONFIRMED and PENDING native bookings from their Wix start without querying live availability', async () => {
    availabilityMocks.getWixCapacityPreservingSlots.mockResolvedValue([]);

    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-26T17:30:00.000Z', 'CONFIRMED')
    ).resolves.toEqual({ flightDate: '2026-12-26', startTime: '19:30', isPrimeTime: true });
    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-27T08:15:00.000Z', 'PENDING')
    ).resolves.toEqual({ flightDate: '2026-12-27', startTime: '10:15', isPrimeTime: false });
    expect(availabilityMocks.getWixCapacityPreservingSlots).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Kantorovich completeness oracle
// ---------------------------------------------------------------------------

/**
 * Completeness oracle for the slot engine.
 *
 * The engine is proven *sound* elsewhere (nothing it offers can break a day). This section asks the
 * opposite question: of all departures the business rules would accept, how many does the engine
 * actually sell? The oracle enumerates every 15-minute-aligned start that fits the operating
 * window, overlaps no live booking, respects the discounted-promotion rule and adds no orphan
 * capacity according to evaluateDailyEfficiency, the admin dashboard's zero-waste judge.
 *
 * Judging a gap by where it starts is exact for this catalog: every multiple of 15 minutes from
 * 75 upwards tiles with 45- and 75-minute blocks alone, so the discounted-promotion 60-minute block
 * is only ever needed for a 60-minute gap, and such a gap is tileable only on a Sun–Tue daytime.
 */
type FreeWindow = { start: number; end: number };

/** Maximal free windows between live bookings and the operating-window edges. */
function freeWindows(date: string, bookings: readonly Booking[]): FreeWindow[] {
  const config = getDayOperatingConfig(date);
  const windows: FreeWindow[] = [];
  let cursor = config.openMinutes;
  for (const interval of liveIntervals(bookings, date).sort((a, b) => a.start - b.start)) {
    if (interval.start > cursor) windows.push({ start: cursor, end: interval.start });
    cursor = Math.max(cursor, interval.end);
  }
  if (cursor < config.closeMinutes) windows.push({ start: cursor, end: config.closeMinutes });
  return windows;
}

/**
 * Exact O(1)-per-candidate zero-waste oracle: inserting a non-overlapping booking inside maximal
 * free window `[w.start, w.end)` changes total day orphan minutes by
 * `(orphan(before) + orphan(after)) - orphan(w)`, mathematically identical to
 * `countOrphanGapMinutes(date, [...bookings, candidate]) - countOrphanGapMinutes(date, bookings)`.
 */
function safeStarts(
  date: string,
  duration: number,
  bookings: readonly Booking[],
  windows: readonly FreeWindow[] = freeWindows(date, bookings)
): number[] {
  const config = getDayOperatingConfig(date);
  const isPromoDay = is45MinutePromoDay(date);
  const reserved = getReservedMinutesForFlight(duration);
  const orphanMinutes = (gap: number, gapStart: number) =>
    gap === 0 || canTileIntervalZeroWaste(gap, config.isSaturday || gapStart > 18 * 60, isPromoDay, gapStart) ? 0 : gap;
  const safe: number[] = [];
  for (const window of windows) {
    if (window.end - window.start < reserved) continue;
    const windowOrphan = orphanMinutes(window.end - window.start, window.start);
    const offset = (window.start - config.openMinutes) % 15;
    const first = offset === 0 ? window.start : window.start + (15 - offset);
    for (let start = first; start + reserved <= window.end; start += 15) {
      // The promotion departs 10:00-18:00 inclusive on its days; stated here independently of the engine.
      if (duration === 45 && (!isPromoDay || start < 10 * 60 || start > 18 * 60)) {
        continue;
      }
      const afterOrphan =
        orphanMinutes(start - window.start, window.start) +
        orphanMinutes(window.end - (start + reserved), start + reserved);
      if (afterOrphan > windowOrphan) continue;
      safe.push(start);
    }
  }
  return safe;
}

function offeredStarts(date: string, duration: number, bookings: readonly Booking[]): number[] {
  return generateKantorovichSlots(date, duration, [...bookings])
    .filter((slot) => slot.available)
    .map((slot) => timeToMinutes(slot.startTime));
}

const EXHAUSTIVE = process.env.FAST_CHECK_EXHAUSTIVE === '1';
const SOUNDNESS_RUNS = EXHAUSTIVE ? 200 : 50;
const COMPLETENESS_SAMPLE_RUNS = EXHAUSTIVE ? 600 : 120;

const scenario = fc.record({ date: dateArb, steps: bookingStepsArb, duration: fc.constantFrom(...ENGINE_DURATIONS) });

describe('slot engine soundness against the exact zero-waste oracle', () => {
  it('offers only departures the oracle also accepts', () => {
    let checked = 0;
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const bookings = bookEngineOfferedSlots(date, steps);
        const safe = new Set(safeStarts(date, duration, bookings));
        const offered = offeredStarts(date, duration, bookings);
        checked += offered.length;
        expect(offered.filter((start) => !safe.has(start)).map(minutesToTime)).toEqual([]);
      }),
      { numRuns: SOUNDNESS_RUNS }
    );
    expect(checked).toBeGreaterThan(EXHAUSTIVE ? 500 : 100);
  });

  it('offers every departure at most once and on the 15-minute raster', () => {
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const offered = offeredStarts(date, duration, bookEngineOfferedSlots(date, steps));
        expect(new Set(offered).size).toBe(offered.length);
        expect(offered.filter((start) => start % 15 !== 0)).toEqual([]);
      }),
      { numRuns: SOUNDNESS_RUNS }
    );
  });
});

describe('slot engine completeness: duration-aware cadence', () => {
  /**
   * The customer calendar follows each service's own reserved duration, not an
   * unrelated 75-minute constructor display grid. The zero-waste oracle remains
   * the safety guard: a newly visible cadence start must never create a dead gap.
   */
  const tuesday = WEEKDAY_DATES.tuesday;
  const fencedAfternoon = [
    makeBooking({ bookingDate: tuesday, startTime: '15:15', durationMinutes: 30 }), // reserved until 16:00
    makeBooking({ bookingDate: tuesday, startTime: '19:15', durationMinutes: 60 }), // reserved until 20:30
  ];
  const WINDOW = { start: 16 * 60, end: 19 * 60 + 15 };
  const inWindow = (starts: number[], duration: number) =>
    starts.filter((start) => start >= WINDOW.start && start + getReservedMinutesForFlight(duration) <= WINDOW.end).map(minutesToTime);

  it('exposes duration-valid 90-minute departures inside an otherwise free window', () => {
    expect(inWindow(safeStarts(tuesday, 90, fencedAfternoon), 90)).toEqual(['16:00', '16:45', '17:30']);
    expect(inWindow(offeredStarts(tuesday, 90, fencedAfternoon), 90)).toEqual(['16:00', '17:30']);
  });

  it('reconnects a 30-minute service on its 45-minute reserved cadence after a live booking', () => {
    const bookings = [makeBooking({ bookingDate: tuesday, startTime: '10:00', durationMinutes: 30 })];
    const starts = offeredStarts(tuesday, 30, bookings).map(minutesToTime);
    expect(starts.slice(0, 3)).toEqual(['10:45', '11:30', '12:00']);
  });

  it('keeps the share of dark (day, duration) pairs and dark windows within the measured bound', () => {
    // Fixed seed: this is a ratchet on the current trade-off, not a search for new failures.
    const sample = fc.sample(fc.record({ date: dateArb, steps: bookingStepsArb }), { numRuns: COMPLETENESS_SAMPLE_RUNS, seed: 7 });
    let pairs = 0;
    let darkPairs = 0;
    let windows = 0;
    let darkWindows = 0;
    for (const { date, steps } of sample) {
      const bookings = bookEngineOfferedSlots(date, steps);
      const dayWindows = freeWindows(date, bookings);
      for (const duration of ENGINE_DURATIONS) {
        const safe = safeStarts(date, duration, bookings, dayWindows);
        const offered = offeredStarts(date, duration, bookings);
        pairs += 1;
        if (safe.length > 0 && offered.length === 0) darkPairs += 1;
        const reserved = getReservedMinutesForFlight(duration);
        for (const window of dayWindows) {
          const fits = (start: number) => start >= window.start && start + reserved <= window.end;
          if (!safe.some(fits)) continue;
          windows += 1;
          if (!offered.some(fits)) darkWindows += 1;
        }
      }
    }
    const report = { pairs, darkPairs, darkPairShare: darkPairs / pairs, windows, darkWindows, darkWindowShare: darkWindows / windows };
    console.log(`completeness ratchet: ${JSON.stringify(report)}`);
    expect(pairs).toBe(COMPLETENESS_SAMPLE_RUNS * ENGINE_DURATIONS.length);
    expect(report.darkPairShare).toBe(0);
    expect(report.darkWindowShare).toBe(0);
    // The exhaustive 600-scenario oracle (FAST_CHECK_EXHAUSTIVE=1) can exceed Vitest's
    // 20s default when the complete suite is sharing CPU; keep the budget generous.
  }, 60_000);
});
