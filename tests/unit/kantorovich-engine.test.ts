import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { BookingStatus, FlightSlot } from '@/types';
import { FLIGHT_ADDONS, SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import {
  TURNAROUND_MINUTES,
  canTileIntervalZeroWaste,
  evaluateDailyEfficiency,
  generateKantorovichSlots,
  getDayOperatingConfig,
  getKantorovichPricing,
  getReservedMinutesForFlight,
  is45MinutePromoDay,
  minutesToTime,
  timeToMinutes,
} from '@/lib/scheduler/kantorovich-engine';
import { calculateMissionManifest } from '@/lib/scheduler/mission-calculator';
import {
  ENGINE_DURATIONS,
  WEEKDAY_DATES,
  bookEngineOfferedSlots,
  bookingStepsArb,
  dateArb,
  dateWithWeekdayArb,
  liveIntervals,
  makeBooking,
  nextHardStop,
  overlaps,
  reservedInterval,
} from './_support/scheduler';

const PRIME_TIME_START = 18 * 60;
const EXHAUSTIVE = process.env.FAST_CHECK_EXHAUSTIVE === '1';
const RUNS = { numRuns: EXHAUSTIVE ? 200 : 50 };
// This property exhaustively checks every offered minute in each generated day.
// Keep fast PR defaults while FAST_CHECK_EXHAUSTIVE=1 preserves the exhaustive nightly run.
const EXHAUSTIVE_CAPACITY_RUNS = { numRuns: EXHAUSTIVE ? 120 : 40 };
const TILING_RUNS = { numRuns: EXHAUSTIVE ? 500 : 100 };
const MIN_CHECKED = EXHAUSTIVE ? 200 : 50;
const MIN_OUTSIDE_CHECKED = EXHAUSTIVE ? 100 : 25;

const availableStarts = (slots: FlightSlot[]) => slots.filter((slot) => slot.available).map((slot) => slot.startTime);
const slotAt = (slots: FlightSlot[], startTime: string) => slots.find((slot) => slot.startTime === startTime);

describe('time helpers', () => {
  it('round-trips every minute of the day through HH:mm', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 24 * 60 }), (minutes) => {
        expect(timeToMinutes(minutesToTime(minutes))).toBe(minutes);
      })
    );
  });

  it('round-trips every valid HH:mm string', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 59 }), (hour, minute) => {
        const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
        expect(minutesToTime(timeToMinutes(time))).toBe(time);
      })
    );
  });

  it.each([
    [0, '00:00'],
    [65, '01:05'],
    [15 * 60 + 15, '15:15'],
    [24 * 60, '24:00'],
  ])('formats %i minutes as %s', (minutes, expected) => {
    expect(minutesToTime(minutes)).toBe(expected);
  });
});

describe('getReservedMinutesForFlight', () => {
  it.each([
    [30, 45],
    [45, 60],
    [60, 75],
    [90, 105],
    [120, 150],
    [240, 255],
  ])('reserves exactly the documented capacity for a %i-minute flight (%i minutes)', (flight, reserved) => {
    expect(getReservedMinutesForFlight(flight)).toBe(reserved);
  });

  it('adds exactly the 15-minute turnaround to every other flight length', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 31, max: 600 }).filter((minutes) => minutes !== 120 && minutes !== 240),
        (minutes) => {
          expect(getReservedMinutesForFlight(minutes)).toBe(minutes + TURNAROUND_MINUTES);
        }
      )
    );
  });

  it('never reserves less than the flight plus the turnaround', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 600 }), (minutes) => {
        expect(getReservedMinutesForFlight(minutes)).toBeGreaterThanOrEqual(minutes + TURNAROUND_MINUTES);
      })
    );
  });
});

describe('getDayOperatingConfig', () => {
  it.each([
    ['sunday', 0, '09:00', '24:00', 900],
    ['monday', 1, '09:00', '24:00', 900],
    ['tuesday', 2, '09:00', '24:00', 900],
    ['wednesday', 3, '09:00', '24:00', 900],
    ['thursday', 4, '09:00', '24:00', 900],
    ['friday', 5, '09:00', '24:00', 900],
    ['saturday', 6, '09:00', '24:00', 900],
  ] as const)('opens %s (day %i) from %s to %s, %i minutes', (day, dayOfWeek, open, close, fund) => {
    const config = getDayOperatingConfig(WEEKDAY_DATES[day]);
    expect(config).toMatchObject({
      dayOfWeek,
      openMinutes: timeToMinutes(open),
      closeMinutes: timeToMinutes(close),
      totalFundMinutes: fund,
      isFriday: dayOfWeek === 5,
      isSaturday: dayOfWeek === 6,
    });
  });

  it('resolves the calendar weekday of any date and a fund equal to the window length', () => {
    fc.assert(
      fc.property(dateWithWeekdayArb, ({ date, weekday }) => {
        const config = getDayOperatingConfig(date);
        expect(config.dayOfWeek).toBe(weekday);
        expect(config.closeMinutes - config.openMinutes).toBe(config.totalFundMinutes);
      })
    );
  });

  it('uses the documented calendar defaults if a legacy caller omits month or day', () => {
    expect(getDayOperatingConfig('2026-00-00').dayOfWeek).toBe(getDayOperatingConfig('2026-01-01').dayOfWeek);
  });
});

describe('canTileIntervalZeroWaste', () => {
  // Daytime blocks {45, 60, 75, 105, 150} reach every multiple of 15 from 45;
  // prime-time blocks {45, 75, 105, 150} reach all of them except 60.
  const daytimeTileable = (gap: number) => gap === 0 || (gap >= 45 && gap % 15 === 0);
  const primeTileable = (gap: number) => daytimeTileable(gap) && gap !== 60;

  it('tiles a daytime gap exactly when it is zero or a multiple of 15 of at least 45 minutes', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_500 }), (gap) => {
        expect(canTileIntervalZeroWaste(gap, false)).toBe(daytimeTileable(gap));
      }),
      TILING_RUNS
    );
  });

  it('tiles a prime-time gap the same way except for the forbidden 60-minute promo block', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_500 }), (gap) => {
        expect(canTileIntervalZeroWaste(gap, true)).toBe(primeTileable(gap));
      }),
      TILING_RUNS
    );
  });

  it('accepts a 60-minute gap in daytime and rejects it in prime time', () => {
    expect(canTileIntervalZeroWaste(60, false)).toBe(true);
    expect(canTileIntervalZeroWaste(60, true)).toBe(false);
  });

  it('rejects a 60-minute gap when the 45-minute discounted promotion is not sellable that day', () => {
    expect(canTileIntervalZeroWaste(60, false, false)).toBe(false);
    expect(canTileIntervalZeroWaste(75, false, false)).toBe(true);
  });

  it('requires a 60-minute promo block to start inside the 10:00–18:00 window when intervalStartMinutes is supplied', () => {
    expect(canTileIntervalZeroWaste(60, false, true, timeToMinutes('09:00'))).toBe(false);
    expect(canTileIntervalZeroWaste(60, false, true, timeToMinutes('09:45'))).toBe(false);
    expect(canTileIntervalZeroWaste(60, false, true, timeToMinutes('10:00'))).toBe(true);
    expect(canTileIntervalZeroWaste(60, false, true, timeToMinutes('18:00'))).toBe(true);
    expect(canTileIntervalZeroWaste(60, false, true, timeToMinutes('18:15'))).toBe(false);
  });

  it('keeps tileable gaps tileable when two of them are joined', () => {
    const tileableGap = fc.integer({ min: 0, max: 40 }).map((units) => units * 15);
    fc.assert(
      fc.property(tileableGap, tileableGap, fc.boolean(), (left, right, isPrimeTime) => {
        fc.pre(canTileIntervalZeroWaste(left, isPrimeTime) && canTileIntervalZeroWaste(right, isPrimeTime));
        expect(canTileIntervalZeroWaste(left + right, isPrimeTime)).toBe(true);
      })
    );
  });
});

describe('getKantorovichPricing', () => {
  it.each([
    [30, 450],
    [45, 490],
    [60, 690],
    [90, 850],
    [120, 1200],
  ])('charges the documented daytime tariff for a %i-minute flight (₪%i)', (duration, price) => {
    expect(getKantorovichPricing(duration, timeToMinutes('10:00'), false)).toMatchObject({
      basePriceIls: price,
      dynamicPriceIls: price,
      isPrimeTime: false,
    });
  });

  const startMinutes = fc.integer({ min: 0, max: 24 * 60 - 1 });

  it('marks prime time from 18:00 and for the whole of Saturday', () => {
    fc.assert(
      fc.property(fc.constantFrom(...ENGINE_DURATIONS), startMinutes, fc.boolean(), (duration, start, isSaturday) => {
        expect(getKantorovichPricing(duration, start, isSaturday).isPrimeTime).toBe(
          isSaturday || start >= PRIME_TIME_START
        );
      })
    );
  });

  it('keeps the 90-minute flight flat at ₪850 across daytime, evening and Saturday', () => {
    fc.assert(
      fc.property(startMinutes, fc.boolean(), (start, isSaturday) => {
        const pricing = getKantorovichPricing(90, start, isSaturday);
        expect(pricing.basePriceIls).toBe(850);
        expect(pricing.dynamicPriceIls).toBe(850);
      })
    );
  });

  it('keeps every other tariff flat across the day', () => {
    fc.assert(
      fc.property(fc.constantFrom(30, 45, 60, 120), startMinutes, fc.boolean(), (duration, start, isSaturday) => {
        const pricing = getKantorovichPricing(duration, start, isSaturday);
        expect(pricing.dynamicPriceIls).toBe(pricing.basePriceIls);
        expect(pricing).toEqual({
          ...getKantorovichPricing(duration, timeToMinutes('10:00'), false),
          isPrimeTime: isSaturday || start >= PRIME_TIME_START,
        });
      })
    );
  });

  it('reports the yield as the price per reserved minute, rounded to agorot', () => {
    fc.assert(
      fc.property(fc.constantFrom(...ENGINE_DURATIONS), startMinutes, fc.boolean(), (duration, start, isSaturday) => {
        const pricing = getKantorovichPricing(duration, start, isSaturday);
        expect(pricing.yieldPerMinIls).toBe(
          Number((pricing.dynamicPriceIls / getReservedMinutesForFlight(duration)).toFixed(2))
        );
      })
    );
  });

  it('keeps the fallback tariff internally consistent for legacy non-catalog durations', () => {
    expect(getKantorovichPricing(75, timeToMinutes('10:00'), false)).toEqual({
      basePriceIls: 900,
      dynamicPriceIls: 900,
      isPrimeTime: false,
      yieldPerMinIls: 10,
    });
  });
});

describe('generateKantorovichSlots: invariants over engine-built days', () => {
  const scenario = fc.record({ date: dateArb, steps: bookingStepsArb, duration: fc.constantFrom(...ENGINE_DURATIONS) });

  it('offers only departures inside the operating window', () => {
    let checked = 0;
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const config = getDayOperatingConfig(date);
        const open = generateKantorovichSlots(date, duration, bookEngineOfferedSlots(date, steps)).filter(
          (slot) => slot.available
        );
        checked += open.length;
        const outside = open.filter((slot) => {
          const interval = reservedInterval(slot.startTime, duration);
          return interval.start < config.openMinutes || interval.end > config.closeMinutes;
        });
        expect(outside).toEqual([]);
      }),
      RUNS
    );
    expect(checked).toBeGreaterThan(MIN_CHECKED);
  });

  it('never offers a departure whose reserved interval overlaps a live booking', () => {
    let checked = 0;
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const bookings = bookEngineOfferedSlots(date, steps);
        const live = liveIntervals(bookings, date);
        const open = generateKantorovichSlots(date, duration, bookings).filter((slot) => slot.available);
        checked += open.length * live.length;
        const colliding = open.filter((slot) =>
          live.some((interval) => overlaps(interval, reservedInterval(slot.startTime, duration)))
        );
        expect(colliding).toEqual([]);
      }),
      RUNS
    );
    expect(checked).toBeGreaterThan(MIN_CHECKED);
  });

  it('keeps every booking built from offered slots free of overlaps', () => {
    let pairs = 0;
    fc.assert(
      fc.property(dateArb, bookingStepsArb, (date, steps) => {
        const live = liveIntervals(bookEngineOfferedSlots(date, steps), date);
        pairs += (live.length * (live.length - 1)) / 2;
        const clashes = live.flatMap((a, i) => live.slice(i + 1).filter((b) => overlaps(a, b)));
        expect(clashes).toEqual([]);
      }),
      RUNS
    );
    expect(pairs).toBeGreaterThan(MIN_CHECKED);
  });

  it('describes every slot with flight and reserved end times that match the buffer map', () => {
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const slots = generateKantorovichSlots(date, duration, bookEngineOfferedSlots(date, steps));
        expect(slots.length).toBeGreaterThan(0);
        for (const slot of slots) {
          const start = timeToMinutes(slot.startTime);
          expect(slot).toMatchObject({
            id: `slot-${date}-${slot.startTime}`,
            date,
            durationMinutes: duration,
            totalReservedMinutes: getReservedMinutesForFlight(duration),
            endTime: minutesToTime(start + duration),
            reservedEndTime: minutesToTime(start + getReservedMinutesForFlight(duration)),
          });
        }
      }),
      RUNS
    );
  });

  it('reports maxAvailableMinutes as the longest mission whose every shorter length still fits the window', () => {
    let checked = 0;
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const bookings = bookEngineOfferedSlots(date, steps);
        const open = generateKantorovichSlots(date, duration, bookings).filter((slot) => slot.available);
        checked += open.length;
        for (const slot of open) {
          const start = timeToMinutes(slot.startTime);
          const window = nextHardStop(bookings, date, start) - start;
          const max = slot.maxAvailableMinutes ?? 0;
          expect(max).toBeGreaterThanOrEqual(duration);
          // Every mission length the UI and checkout accept reserves within the window (UNIT-3)...
          for (let minutes = duration + 1; minutes <= max; minutes++) {
            expect(getReservedMinutesForFlight(minutes), `${minutes}m in a ${window}m window`).toBeLessThanOrEqual(window);
          }
          // ...and the limit is tight: one minute more would overrun it.
          expect(getReservedMinutesForFlight(max + 1)).toBeGreaterThan(window);
        }
      }),
      EXHAUSTIVE_CAPACITY_RUNS
    );
    expect(checked).toBeGreaterThan(MIN_CHECKED);
  });

  it('ignores cancelled bookings and bookings on other dates', () => {
    fc.assert(
      fc.property(scenario, dateArb, ({ date, steps, duration }, otherDate) => {
        fc.pre(otherDate !== date);
        const bookings = bookEngineOfferedSlots(date, steps);
        const live = bookings.filter((booking) => booking.status !== 'cancelled');
        const elsewhere = bookEngineOfferedSlots(otherDate, steps);
        expect(generateKantorovichSlots(date, duration, [...bookings, ...elsewhere])).toEqual(
          generateKantorovichSlots(date, duration, live)
        );
      }),
      RUNS
    );
  });

  it('adds orphan capacity only through the UNIT-2 path (a daytime block that runs past 18:00)', () => {
    // Pins the anti-gap rule everywhere else, so a new way of stranding minutes cannot hide behind UNIT-2.
    let checked = 0;
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const bookings = bookEngineOfferedSlots(date, steps);
        const before = evaluateDailyEfficiency(date, bookings).orphanGapMinutes;
        const open = generateKantorovichSlots(date, duration, bookings).filter((slot) => slot.available);
        checked += open.length;
        const stranding = open
          .filter((slot) => !(!slot.isPrimeTime && reservedInterval(slot.startTime, duration).end > PRIME_TIME_START))
          .filter(
            (slot) =>
              evaluateDailyEfficiency(date, [
                ...bookings,
                makeBooking({ bookingDate: date, startTime: slot.startTime, durationMinutes: duration }),
              ]).orphanGapMinutes > before
          )
          .map((slot) => `${duration}m at ${slot.startTime}`);
        expect(stranding).toEqual([]);
      }),
      RUNS
    );
    expect(checked).toBeGreaterThan(MIN_CHECKED);
  });

  it('leaves the existing bookings untouched', () => {
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const bookings = bookEngineOfferedSlots(date, steps);
        const snapshot = structuredClone(bookings);
        generateKantorovichSlots(date, duration, bookings);
        expect(bookings).toEqual(snapshot);
      }),
      RUNS
    );
  });
});

describe('daytime promo (45 minutes)', () => {
  const FIRST_START = 10 * 60;
  const LAST_START = 18 * 60;

  it('departs only from 10:00 to 18:00 inclusive on its eligible promotion days', () => {
    let outside = 0;
    fc.assert(
      fc.property(dateArb, bookingStepsArb, (date, steps) => {
        if (!is45MinutePromoDay(date)) return;
        const closed = generateKantorovichSlots(date, 45, bookEngineOfferedSlots(date, steps)).filter((slot) => {
          const start = timeToMinutes(slot.startTime);
          return start < FIRST_START || start > LAST_START;
        });
        outside += closed.length;
        for (const slot of closed) {
          expect(slot).toMatchObject({ available: false, disabledReason: 'daytime_only_promo' });
        }
      }),
      RUNS
    );
    expect(outside).toBeGreaterThan(MIN_OUTSIDE_CHECKED);
  });

  it('keeps the departures outside the window listed as unavailable instead of hiding them', () => {
    const slots = generateKantorovichSlots(WEEKDAY_DATES.sunday, 45, []);
    for (const time of ['09:00', '19:00', '20:00', '21:00', '22:00']) {
      expect(slotAt(slots, time)).toMatchObject({ available: false, disabledReason: 'daytime_only_promo' });
    }
  });

  it('offers the promo on its 60-minute reserved cadence, rejecting 10:00 on an empty day to avoid an unfillable 09:00–10:00 gap', () => {
    const slots = generateKantorovichSlots(WEEKDAY_DATES.tuesday, 45, []);
    expect(availableStarts(slots)).toEqual(['11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00']);
    expect(slotAt(slots, '10:00')).toMatchObject({ available: false, disabledReason: 'orphan_gap' });
    expect(slotAt(slots, '16:00')?.smartRecommendation).toBe('daytime_promo_fit');
    expect(slotAt(slots, '13:00')?.totalReservedMinutes).toBe(60);
  });

  it('lists every Saturday promo departure as unavailable', () => {
    const slots = generateKantorovichSlots(WEEKDAY_DATES.saturday, 45, []);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.filter((slot) => slot.available || slot.disabledReason !== 'promo_days_only')).toEqual([]);
  });

  it.each(['wednesday', 'thursday', 'friday'] as const)('does not sell the promotion on %s', (day) => {
    const slots = generateKantorovichSlots(WEEKDAY_DATES[day], 45, []);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((slot) => !slot.available && slot.disabledReason === 'promo_days_only')).toBe(true);
  });
});

describe('Friday operating window', () => {
  it('opens 09:00–24:00 on the 30-minute flight’s 45-minute reserved cadence', () => {
    const slots = generateKantorovichSlots(WEEKDAY_DATES.friday, 30, []);
    expect(availableStarts(slots)).toEqual([
      '09:00',
      '09:45',
      '10:30',
      '11:15',
      '12:00',
      '12:45',
      '13:30',
      '14:15',
      '15:00',
      '15:45',
      '16:30',
      '17:15',
      '18:00',
      '18:45',
      '19:30',
      '20:15',
      '21:00',
      '21:45',
      '22:30',
      '23:15',
    ]);
    expect(slotAt(slots, '15:45')).toMatchObject({
      available: true,
      reservedEndTime: '16:30',
      blockPeriod: 'afternoon',
    });
  });

  it('keeps duration-specific cadences instead of forcing a shared 60-minute grid', () => {
    expect(slotAt(generateKantorovichSlots(WEEKDAY_DATES.friday, 30, []), '15:45')?.available).toBe(true);
    for (const duration of [45, 60, 90, 120]) {
      expect(slotAt(generateKantorovichSlots(WEEKDAY_DATES.friday, duration, []), '15:45')).toBeUndefined();
    }
  });

  it('uses the new 15:15 constructor start for a 60-minute flight', () => {
    expect(slotAt(generateKantorovichSlots(WEEKDAY_DATES.friday, 60, []), '15:15')).toMatchObject({
      available: true,
      reservedEndTime: '16:30',
    });
  });

  it.each([
    [60, ['09:00', '10:15', '11:30', '12:45', '14:00', '15:15', '16:30', '17:45', '19:00', '20:15', '21:30', '22:45']],
    [90, ['09:00', '10:45', '12:30', '14:15', '16:00', '17:45', '19:30', '22:15']],
    [120, ['09:00', '11:30', '14:00', '16:30', '19:00', '21:30']],
  ])('offers %i-minute flights only where they close cleanly by 24:00', (duration, expected) => {
    expect(availableStarts(generateKantorovichSlots(WEEKDAY_DATES.friday, duration, []))).toEqual(expected);
  });

  it('keeps every Friday departure inside 09:00–24:00 and applies prime-time pricing from 18:00', () => {
    let checked = 0;
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        bookingStepsArb,
        fc.constantFrom(...ENGINE_DURATIONS),
        (week, steps, duration) => {
          const date = new Date(Date.UTC(2026, 10, 6) + week * 7 * 86_400_000).toISOString().slice(0, 10);
          const open = generateKantorovichSlots(date, duration, bookEngineOfferedSlots(date, steps)).filter(
            (slot) => slot.available
          );
          checked += open.length;
          for (const slot of open) {
            const interval = reservedInterval(slot.startTime, duration);
            expect(slot.isPrimeTime).toBe(timeToMinutes(slot.startTime) >= PRIME_TIME_START);
            expect(interval.start).toBeGreaterThanOrEqual(timeToMinutes('09:00'));
            expect(interval.end).toBeLessThanOrEqual(timeToMinutes('24:00'));
          }
        }
      ),
      RUNS
    );
    expect(checked).toBeGreaterThan(MIN_OUTSIDE_CHECKED);
  });
});

describe('Saturday window', () => {
  it('opens 09:00–24:00 and treats every departure as prime time', () => {
    let checked = 0;
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        bookingStepsArb,
        fc.constantFrom(...ENGINE_DURATIONS),
        (week, steps, duration) => {
          const date = new Date(Date.UTC(2026, 10, 7) + week * 7 * 86_400_000).toISOString().slice(0, 10);
          const slots = generateKantorovichSlots(date, duration, bookEngineOfferedSlots(date, steps));
          checked += slots.length;
          for (const slot of slots) {
            expect(slot).toMatchObject({ isPrimeTime: true, blockPeriod: 'saturday_prime' });
            expect(timeToMinutes(slot.startTime)).toBeGreaterThanOrEqual(timeToMinutes('09:00'));
          }
        }
      ),
      RUNS
    );
    expect(checked).toBeGreaterThan(MIN_OUTSIDE_CHECKED);
  });

  it('offers the 60-minute flight across the full Saturday operating window', () => {
    expect(availableStarts(generateKantorovichSlots(WEEKDAY_DATES.saturday, 60, []))).toEqual([
      '09:00',
      '10:15',
      '11:30',
      '12:45',
      '14:00',
      '15:15',
      '16:30',
      '17:45',
      '19:00',
      '20:15',
      '21:30',
      '22:45',
    ]);
  });

  it('prices every Saturday 90-minute departure at the flat ₪850 tariff', () => {
    const slots = generateKantorovichSlots(WEEKDAY_DATES.saturday, 90, []);
    expect(slots.length).toBeGreaterThan(0);
    expect(new Set(slots.map((slot) => slot.dynamicPriceIls))).toEqual(new Set([850]));
  });
});

describe('Sunday–Thursday operating window', () => {
  it('offers the 60-minute flight on its 75-minute reserved cadence, with a valid end-of-day closer', () => {
    const slots = generateKantorovichSlots(WEEKDAY_DATES.sunday, 60, []);
    expect(availableStarts(slots)).toEqual([
      '09:00',
      '10:15',
      '11:30',
      '12:45',
      '14:00',
      '15:15',
      '16:30',
      '17:45',
      '19:00',
      '20:15',
      '21:30',
      '22:45',
    ]);
    expect(slots.filter((slot) => slot.available && slot.isPrimeTime).map((slot) => slot.startTime)).toEqual([
      '19:00',
      '20:15',
      '21:30',
      '22:45',
    ]);
  });

  it('retains a duration-valid early departure and the close-aligned final departure', () => {
    const slots = generateKantorovichSlots(WEEKDAY_DATES.sunday, 60, []);
    expect(slotAt(slots, '09:00')).toMatchObject({ available: true, totalReservedMinutes: 75 });
    expect(slotAt(slots, '22:45')).toMatchObject({ available: true, reservedEndTime: '24:00' });
  });

  it('marks a departure that collides with a booking as booked', () => {
    const date = WEEKDAY_DATES.monday;
    const slots = generateKantorovichSlots(date, 60, [
      makeBooking({ bookingDate: date, startTime: '10:15', durationMinutes: 60 }),
    ]);
    expect(slotAt(slots, '10:15')).toMatchObject({ available: false, disabledReason: 'booked' });
  });

  it('frees the slot again once its booking is cancelled', () => {
    const date = WEEKDAY_DATES.monday;
    const slots = generateKantorovichSlots(date, 60, [
      makeBooking({ bookingDate: date, startTime: '10:15', durationMinutes: 60, status: 'cancelled' }),
    ]);
    expect(slotAt(slots, '10:15')?.available).toBe(true);
  });

  it('keeps the local scheduler’s explicit sellable-gap escape hatch bounded to a real reservation', () => {
    const date = WEEKDAY_DATES.monday;
    const reservation = makeBooking({
      bookingDate: date,
      startTime: '12:45',
      endTime: '14:05',
      durationMinutes: 80,
    });

    const slots = generateKantorovichSlots(date, 60, [reservation], { minSellableGaps: true });

    expect(slotAt(slots, '14:20')).toMatchObject({ available: true });
    expect(slotAt(slots, '14:35')).not.toMatchObject({ available: true });
  });

  it('permits only a flush sub-45-minute closing tail in that local escape hatch', () => {
    const date = WEEKDAY_DATES.saturday;
    const reservations = [
      makeBooking({ bookingDate: date, startTime: '09:00', endTime: '18:45', durationMinutes: 585 }),
      makeBooking({ bookingDate: date, startTime: '19:00', endTime: '20:30', durationMinutes: 90 }),
      makeBooking({ bookingDate: date, startTime: '20:45', endTime: '21:45', durationMinutes: 60 }),
    ];

    const slots = generateKantorovichSlots(date, 90, reservations, { minSellableGaps: true });

    expect(slotAt(slots, '22:00')).toMatchObject({ available: true, reservedEndTime: '23:45' });
    expect(slotAt(slots, '22:15')).not.toMatchObject({ available: true });
  });

  it('rescues tight bounded windows in minSellableGaps mode while preserving strict zero-waste default mode', () => {
    const date = WEEKDAY_DATES.monday;

    // 105m bounded gap (10:45–12:30): 60m flight reserves 75m (75 + 45 = 120 > 105 -> no second flight can fit).
    const gap105 = [
      makeBooking({ bookingDate: date, startTime: '09:30', durationMinutes: 60 }), // reserves 09:30–10:45
      makeBooking({ bookingDate: date, startTime: '12:30', durationMinutes: 60 }), // reserves 12:30–13:45
    ];
    expect(slotAt(generateKantorovichSlots(date, 60, gap105, { minSellableGaps: true }), '10:45')).toMatchObject({
      available: true,
      reservedEndTime: '12:00',
    });
    expect(slotAt(generateKantorovichSlots(date, 60, gap105, { minSellableGaps: true }), '11:15')).not.toMatchObject({
      available: true,
    });
    expect(slotAt(generateKantorovichSlots(date, 60, gap105), '10:45')).toMatchObject({
      available: false,
      disabledReason: 'orphan_gap',
    });

    // 90m bounded gap (10:45–12:15): rescues both 45m (60m reserved) and 60m (75m reserved).
    const gap90 = [
      makeBooking({ bookingDate: date, startTime: '09:30', durationMinutes: 60 }), // reserves 09:30–10:45
      makeBooking({ bookingDate: date, startTime: '12:15', durationMinutes: 60 }), // reserves 12:15–13:30
    ];
    expect(slotAt(generateKantorovichSlots(date, 45, gap90, { minSellableGaps: true }), '10:45')).toMatchObject({
      available: true,
      reservedEndTime: '11:45',
    });
    expect(slotAt(generateKantorovichSlots(date, 60, gap90, { minSellableGaps: true }), '10:45')).toMatchObject({
      available: true,
      reservedEndTime: '12:00',
    });
    expect(slotAt(generateKantorovichSlots(date, 45, gap90), '10:45')).toMatchObject({
      available: false,
      disabledReason: 'orphan_gap',
    });

    // 120m bounded gap (10:30–12:30): rescues 90m (105m reserved; 105 + 45 = 150 > 120).
    const gap120 = [
      makeBooking({ bookingDate: date, startTime: '09:30', durationMinutes: 45 }), // reserves 09:30–10:30
      makeBooking({ bookingDate: date, startTime: '12:30', durationMinutes: 60 }), // reserves 12:30–13:45
    ];
    expect(slotAt(generateKantorovichSlots(date, 90, gap120, { minSellableGaps: true }), '10:30')).toMatchObject({
      available: true,
      reservedEndTime: '12:15',
    });
    expect(slotAt(generateKantorovichSlots(date, 90, gap120), '10:30')).toMatchObject({
      available: false,
      disabledReason: 'orphan_gap',
    });
  });
});

describe('scheduler known defects', () => {
  const sunday = WEEKDAY_DATES.sunday;

  it('reconnects the package cadence immediately after a completed turnaround', () => {
    const afterEntryFlight = [makeBooking({ bookingDate: sunday, startTime: '10:15', durationMinutes: 30 })];
    expect(slotAt(generateKantorovichSlots(sunday, 30, afterEntryFlight), '11:00')?.available).toBe(true);
    const setup = [...afterEntryFlight, makeBooking({ bookingDate: sunday, startTime: '11:45', durationMinutes: 30 })];
    expect(evaluateDailyEfficiency(sunday, setup).orphanGapMinutes).toBe(0);
  });

  it('never offers a departure that leaves an unsellable prime-time window (UNIT-2)', () => {
    // A 30m discovery flight at 15:45 injects a 16:30 departure; a 90m flight there reserves until 18:15,
    // and the gap to a 19:15 flight is 60 minutes of prime time, which no prime-time block can fill.
    const bookings = [
      makeBooking({ bookingDate: sunday, startTime: '15:45', durationMinutes: 30 }),
      makeBooking({ bookingDate: sunday, startTime: '19:15', durationMinutes: 60 }),
    ];
    const strandingDepartures = ENGINE_DURATIONS.flatMap((duration) =>
      generateKantorovichSlots(sunday, duration, bookings)
        .filter((slot) => slot.available)
        .filter(
          (slot) =>
            evaluateDailyEfficiency(sunday, [
              ...bookings,
              makeBooking({ bookingDate: sunday, startTime: slot.startTime, durationMinutes: duration }),
            ]).orphanGapMinutes > 0
        )
        .map((slot) => `${duration}m at ${slot.startTime}`)
    );
    expect(strandingDepartures).toEqual([]);
  });

  it(
    'never lets an add-on mission that fits maxAvailableMinutes reserve past the next booking (UNIT-3)',
    () => {
      const bookings = [makeBooking({ bookingDate: sunday, startTime: '17:15', durationMinutes: 30 })];
      const timeExtending = FLIGHT_ADDONS.filter((addon) => addon.durationMinutes > 0);
      // One representative add-on selection per achievable extra-minutes total.
      const selectionsByMinutes = new Map<number, string[]>([[0, []]]);
      for (const addon of timeExtending) {
        for (const [minutes, ids] of [...selectionsByMinutes]) {
          const total = minutes + addon.durationMinutes;
          if (!selectionsByMinutes.has(total)) selectionsByMinutes.set(total, [...ids, addon.id]);
        }
      }
      const recreational = SIMULATOR_PACKAGES.filter((pkg) => pkg.category === 'recreational');

      const overruns = recreational.flatMap((pkg) =>
        generateKantorovichSlots(sunday, pkg.durationMinutes, bookings)
          .filter((slot) => slot.available)
          .flatMap((slot) =>
            [...selectionsByMinutes.values()].flatMap((selectedAddonIds) => {
              const manifest = calculateMissionManifest({ pkg, slot, selectedAddonIds, availableAddons: FLIGHT_ADDONS });
              if (manifest.totalDurationMinutes > manifest.maxAvailableMinutes) return [];
              const reserved = reservedInterval(slot.startTime, manifest.totalDurationMinutes);
              const limit = nextHardStop(bookings, sunday, reserved.start);
              return reserved.end > limit
                ? [`${pkg.id} at ${slot.startTime} + ${selectedAddonIds.join('+')} reserves until ${minutesToTime(reserved.end)}`]
                : [];
            })
          )
      );
      expect(overruns).toEqual([]);
    }
  );
});

describe('evaluateDailyEfficiency', () => {
  const engineDay = fc.record({ date: dateArb, steps: bookingStepsArb });

  it('accounts for every minute of the operating window exactly once', () => {
    fc.assert(
      fc.property(engineDay, ({ date, steps }) => {
        const report = evaluateDailyEfficiency(date, bookEngineOfferedSlots(date, steps));
        expect(report.bookedMinutes + report.freeValidMinutes + report.orphanGapMinutes).toBe(report.totalFundMinutes);
        expect(report.pureFlightMinutes + report.turnaroundMinutes).toBe(report.bookedMinutes);
        expect(report.totalFundMinutes).toBe(getDayOperatingConfig(date).totalFundMinutes);
      }),
      RUNS
    );
  });

  it('lays the timeline out contiguously from opening to closing', () => {
    fc.assert(
      fc.property(engineDay, ({ date, steps }) => {
        const config = getDayOperatingConfig(date);
        const blocks = evaluateDailyEfficiency(date, bookEngineOfferedSlots(date, steps)).timelineBlocks;
        expect(blocks.length).toBeGreaterThan(0);
        expect(blocks[0].start).toBe(minutesToTime(config.openMinutes));
        expect(blocks[blocks.length - 1].end).toBe(minutesToTime(config.closeMinutes));
        blocks.slice(1).forEach((block, index) => expect(block.start).toBe(blocks[index].end));
        blocks.forEach((block) => expect(block.minutes).toBe(timeToMinutes(block.end) - timeToMinutes(block.start)));
      }),
      RUNS
    );
  });

  const arbitraryDay = fc.record({
    date: dateArb,
    bookings: fc.array(
      fc.record({
        offset: fc.integer({ min: 0, max: 280 }),
        duration: fc.constantFrom(30, 45, 60, 90, 120),
        totalIls: fc.integer({ min: 0, max: 5_000 }),
        status: fc.constantFrom<BookingStatus>('confirmed', 'pending', 'completed', 'cancelled'),
      }),
      { maxLength: 8 }
    ),
  });

  it('keeps efficiency between 0 and 100 percent for any set of bookings', () => {
    fc.assert(
      fc.property(arbitraryDay, ({ date, bookings }) => {
        const { openMinutes } = getDayOperatingConfig(date);
        const report = evaluateDailyEfficiency(
          date,
          bookings.map((b) =>
            makeBooking({ bookingDate: date, startTime: minutesToTime(openMinutes + b.offset), durationMinutes: b.duration, status: b.status })
          )
        );
        expect(report.efficiencyPercent).toBeGreaterThanOrEqual(0);
        expect(report.efficiencyPercent).toBeLessThanOrEqual(100);
        expect(report.orphanGapMinutes).toBeLessThanOrEqual(report.totalFundMinutes);
      }),
      RUNS
    );
  });

  it('raises a capped gap alert exactly when orphan minutes exist', () => {
    fc.assert(
      fc.property(arbitraryDay, ({ date, bookings }) => {
        const { openMinutes } = getDayOperatingConfig(date);
        const report = evaluateDailyEfficiency(
          date,
          bookings.map((b) =>
            makeBooking({ bookingDate: date, startTime: minutesToTime(openMinutes + b.offset), durationMinutes: b.duration, status: b.status })
          )
        );
        const alertMinutes = report.gapAlerts.reduce((sum, alert) => sum + alert.gapMinutes, 0);
        const alertRevenue = report.gapAlerts.reduce((sum, alert) => sum + alert.lostRevenueIls, 0);
        expect(report.isZeroWasteCompliant).toBe(report.orphanGapMinutes === 0);
        expect(report.gapAlerts.length === 0).toBe(report.orphanGapMinutes === 0);
        expect(alertMinutes).toBe(report.orphanGapMinutes);
        expect(report.potentialLostRevenueIls).toBe(alertRevenue);
        expect(report.gapAlerts.filter((alert) => alert.lostRevenueIls > 450 || alert.lostRevenueIls < 0)).toEqual([]);
      }),
      RUNS
    );
  });

  it('counts revenue only from live bookings on the reported date', () => {
    fc.assert(
      fc.property(arbitraryDay, dateArb, ({ date, bookings }, otherDate) => {
        fc.pre(otherDate !== date);
        const { openMinutes } = getDayOperatingConfig(date);
        const sameDay = bookings.map((b) =>
          makeBooking({
            bookingDate: date,
            startTime: minutesToTime(openMinutes + b.offset),
            durationMinutes: b.duration,
            totalIls: b.totalIls,
            status: b.status,
          })
        );
        const elsewhere = sameDay.map((booking) => ({ ...booking, id: `${booking.id}-x`, bookingDate: otherDate }));
        const report = evaluateDailyEfficiency(date, [...sameDay, ...elsewhere]);
        const expected = sameDay
          .filter((booking) => booking.status !== 'cancelled')
          .reduce((sum, booking) => sum + booking.totalIls, 0);
        expect(report.actualRevenueIls).toBe(expected);
        expect(report.projectedMaxRevenueIls).toBeGreaterThanOrEqual(report.actualRevenueIls);
      }),
      RUNS
    );
  });

  it.each(Object.entries(WEEKDAY_DATES))('reports an empty %s as fully efficient and zero-waste', (_day, date) => {
    const report = evaluateDailyEfficiency(date, []);
    expect(report).toMatchObject({
      efficiencyPercent: 100,
      orphanGapMinutes: 0,
      bookedMinutes: 0,
      freeValidMinutes: report.totalFundMinutes,
      isZeroWasteCompliant: true,
      gapAlerts: [],
    });
  });

  it('flags a 30-minute dead window before a misaligned booking and prices the lost revenue', () => {
    const date = WEEKDAY_DATES.wednesday;
    const booking = makeBooking({ bookingDate: date, startTime: '09:30', durationMinutes: 60 });
    const report = evaluateDailyEfficiency(date, [booking]);
    expect(report).toMatchObject({ orphanGapMinutes: 30, efficiencyPercent: 97, isZeroWasteCompliant: false });
    expect(report.gapAlerts).toEqual([
      expect.objectContaining({
        gapStart: '09:00',
        gapEnd: '09:30',
        gapMinutes: 30,
        lostRevenueIls: 300,
        violatingBookingId: booking.id,
        recommendedShiftTime: '09:00',
      }),
    ]);
  });

  it('treats Sun-Tue 18:00-19:00 60m gap as valid (sellable 45m promo at 18:00 inclusive), not an orphan gap', () => {
    const date = '2026-12-28'; // Monday (promo day)
    const report = evaluateDailyEfficiency(date, [
      makeBooking({ bookingDate: date, startTime: '09:00', durationMinutes: 465, totalIls: 690 }),
      makeBooking({ bookingDate: date, startTime: '19:00', durationMinutes: 60, totalIls: 690 }),
    ]);
    expect(report.gapAlerts.some((g) => g.gapStart === '18:00' && g.gapEnd === '19:00')).toBe(false);
  });

  it('flags Sun–Tue 09:00–10:00 as a 60m orphan gap while treating 10:00–11:00 as valid', () => {
    const date = WEEKDAY_DATES.monday;
    const orphanBeforeTen = evaluateDailyEfficiency(date, [
      makeBooking({ bookingDate: date, startTime: '10:00', durationMinutes: 60 }),
    ]);
    expect(orphanBeforeTen.isZeroWasteCompliant).toBe(false);
    expect(orphanBeforeTen.orphanGapMinutes).toBe(60);
    expect(orphanBeforeTen.gapAlerts).toEqual([
      expect.objectContaining({ gapStart: '09:00', gapEnd: '10:00', gapMinutes: 60 }),
    ]);

    const validTenToEleven = evaluateDailyEfficiency(date, [
      makeBooking({ bookingDate: date, startTime: '09:00', durationMinutes: 45 }), // reserves 09:00–10:00
      makeBooking({ bookingDate: date, startTime: '11:00', durationMinutes: 60 }), // leaves 10:00–11:00 (60m inside promo window)
    ]);
    expect(validTenToEleven.isZeroWasteCompliant).toBe(true);
    expect(validTenToEleven.orphanGapMinutes).toBe(0);
    expect(validTenToEleven.gapAlerts).toEqual([]);
  });

  it('counts only paid non-cancelled bookings in actualRevenueIls while reserving pending-hold minutes', () => {
    const date = '2026-12-06';
    const paid = makeBooking({
      bookingDate: date,
      startTime: '09:00',
      durationMinutes: 60,
      totalIls: 690,
      status: 'confirmed',
      paymentStatus: 'paid',
    });
    const pendingHold = makeBooking({
      bookingDate: date,
      startTime: '10:15',
      durationMinutes: 60,
      totalIls: 850,
      status: 'pending',
      paymentStatus: 'pending',
    });

    const report = evaluateDailyEfficiency(date, [paid, pendingHold]);
    expect(report.actualRevenueIls).toBe(690);
    expect(report.bookedMinutes).toBe(150);
  });

  it('derives duration from endTime when durationMinutes is 0 and flags an unfillable trailing tail', () => {
    const date = WEEKDAY_DATES.wednesday;
    const booking = {
      ...makeBooking({ bookingDate: date, startTime: '22:15', durationMinutes: 60 }),
      durationMinutes: 0,
      endTime: '23:15',
    };
    const report = evaluateDailyEfficiency(date, [booking]);
    expect(report.bookedMinutes).toBe(75);
    expect(report.orphanGapMinutes).toBe(30);
    expect(report.gapAlerts).toContainEqual(
      expect.objectContaining({
        gapStart: '23:30',
        gapEnd: '24:00',
        gapMinutes: 30,
        violatingBookingId: booking.id,
      })
    );
  });
});
