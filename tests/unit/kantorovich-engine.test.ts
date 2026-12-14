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
const EXHAUSTIVE_CAPACITY_RUNS = { numRuns: EXHAUSTIVE ? 120 : 40 };
const TILING_RUNS = { numRuns: EXHAUSTIVE ? 500 : 100 };
const MIN_CHECKED = EXHAUSTIVE ? 200 : 50;
const MIN_OUTSIDE_CHECKED = EXHAUSTIVE ? 100 : 25;

const availableStarts = (slots: FlightSlot[]) => slots.filter((s) => s.available).map((s) => s.startTime);
const slotAt = (slots: FlightSlot[], startTime: string) => slots.find((s) => s.startTime === startTime);
const slotsFor = (
  date: string,
  duration: number,
  bookings: Parameters<typeof generateKantorovichSlots>[2] = [],
  opts?: Parameters<typeof generateKantorovichSlots>[3]
) => generateKantorovichSlots(date, duration, bookings, opts);
const bk = (
  bookingDate: string,
  startTime: string,
  durationMinutes: number,
  extra: Partial<Parameters<typeof makeBooking>[0]> = {}
) => makeBooking({ bookingDate, startTime, durationMinutes, ...extra });

const SIXTY_MIN_FULL_DAY = ['09:00', '10:15', '11:30', '12:45', '14:00', '15:15', '16:30', '17:45', '19:00', '20:15', '21:30', '22:45'];
const THIRTY_MIN_FULL_DAY = [
  '09:00', '09:45', '10:30', '11:15', '12:00', '12:45', '13:30', '14:15', '15:00', '15:45',
  '16:30', '17:15', '18:00', '18:45', '19:30', '20:15', '21:00', '21:45', '22:30', '23:15',
];

describe('time helpers & reserved minutes', () => {
  it('round-trips every minute of the day and valid HH:mm string', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 24 * 60 }), (m) => { expect(timeToMinutes(minutesToTime(m))).toBe(m); }));
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 59 }), (h, m) => {
        const t = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        expect(minutesToTime(timeToMinutes(t))).toBe(t);
      })
    );
  });

  it.each([[0, '00:00'], [65, '01:05'], [15 * 60 + 15, '15:15'], [24 * 60, '24:00']])(
    'formats %i minutes as %s',
    (m, expected) => expect(minutesToTime(m)).toBe(expected)
  );

  it.each([[30, 45], [45, 60], [60, 75], [90, 105], [120, 150], [240, 255]])(
    'reserves %i minutes for a %i-minute flight',
    (flight, reserved) => expect(getReservedMinutesForFlight(flight)).toBe(reserved)
  );

  it('adds turnaround to non-special lengths and never reserves less than flight + turnaround', () => {
    fc.assert(
      fc.property(fc.integer({ min: 31, max: 600 }).filter((m) => m !== 120 && m !== 240), (m) => {
        expect(getReservedMinutesForFlight(m)).toBe(m + TURNAROUND_MINUTES);
      })
    );
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 600 }), (m) => {
        expect(getReservedMinutesForFlight(m)).toBeGreaterThanOrEqual(m + TURNAROUND_MINUTES);
      })
    );
  });
});

describe('getDayOperatingConfig', () => {
  it.each([
    ['sunday', 0], ['monday', 1], ['tuesday', 2], ['wednesday', 3],
    ['thursday', 4], ['friday', 5], ['saturday', 6],
  ] as const)('opens %s (day %i) 09:00–24:00 (900m)', (day, dayOfWeek) => {
    expect(getDayOperatingConfig(WEEKDAY_DATES[day])).toMatchObject({
      dayOfWeek,
      openMinutes: timeToMinutes('09:00'),
      closeMinutes: timeToMinutes('24:00'),
      totalFundMinutes: 900,
      isFriday: dayOfWeek === 5,
      isSaturday: dayOfWeek === 6,
    });
  });

  it('resolves calendar weekday/fund for any date and handles legacy zeroed month/day', () => {
    fc.assert(
      fc.property(dateWithWeekdayArb, ({ date, weekday }) => {
        const config = getDayOperatingConfig(date);
        expect(config.dayOfWeek).toBe(weekday);
        expect(config.closeMinutes - config.openMinutes).toBe(config.totalFundMinutes);
      })
    );
    expect(getDayOperatingConfig('2026-00-00').dayOfWeek).toBe(getDayOperatingConfig('2026-01-01').dayOfWeek);
  });
});

describe('canTileIntervalZeroWaste', () => {
  const daytimeTileable = (gap: number) => gap === 0 || (gap >= 45 && gap % 15 === 0);
  const primeTileable = (gap: number) => daytimeTileable(gap) && gap !== 60;

  it.each<[string, boolean, (gap: number) => boolean]>([
    ['daytime', false, daytimeTileable],
    ['prime time', true, primeTileable],
  ])('matches exact zero-waste predicate for %s gaps', (_label, isPrime, predicate) => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_500 }), (gap) => {
        expect(canTileIntervalZeroWaste(gap, isPrime)).toBe(predicate(gap));
      }),
      TILING_RUNS
    );
  });

  it.each<[number, boolean, boolean | undefined, string | undefined, boolean]>([
    [60, false, undefined, undefined, true],
    [60, true, undefined, undefined, false],
    [60, false, false, undefined, false],
    [75, false, false, undefined, true],
    [60, false, true, '09:00', false],
    [60, false, true, '09:45', false],
    [60, false, true, '10:00', true],
    [60, false, true, '18:00', true],
    [60, false, true, '18:15', false],
  ])('gap=%im prime=%s promo=%s start=%s -> %s', (gap, isPrime, promo, start, expected) => {
    expect(canTileIntervalZeroWaste(gap, isPrime, promo, start ? timeToMinutes(start) : undefined)).toBe(expected);
  });

  it('keeps joined tileable gaps tileable', () => {
    const tileableGap = fc.integer({ min: 0, max: 40 }).map((u) => u * 15);
    fc.assert(
      fc.property(tileableGap, tileableGap, fc.boolean(), (left, right, isPrime) => {
        fc.pre(canTileIntervalZeroWaste(left, isPrime) && canTileIntervalZeroWaste(right, isPrime));
        expect(canTileIntervalZeroWaste(left + right, isPrime)).toBe(true);
      })
    );
  });
});

describe('getKantorovichPricing', () => {
  const startMinutes = fc.integer({ min: 0, max: 24 * 60 - 1 });

  it.each([[30, 450], [45, 490], [60, 690], [90, 850], [120, 1200]])(
    'charges the documented daytime tariff for a %i-minute flight (₪%i)',
    (duration, price) => {
      expect(getKantorovichPricing(duration, timeToMinutes('10:00'), false)).toMatchObject({
        basePriceIls: price,
        dynamicPriceIls: price,
        isPrimeTime: false,
      });
    }
  );

  it('marks prime time from 18:00 & all Saturday, keeps all tariffs flat, and computes rounded yield', () => {
    fc.assert(
      fc.property(fc.constantFrom(...ENGINE_DURATIONS), startMinutes, fc.boolean(), (duration, start, isSaturday) => {
        const pricing = getKantorovichPricing(duration, start, isSaturday);
        const expectedPrime = isSaturday || start >= PRIME_TIME_START;
        expect(pricing.isPrimeTime).toBe(expectedPrime);
        expect(pricing.dynamicPriceIls).toBe(pricing.basePriceIls);
        if (duration === 90) expect(pricing.basePriceIls).toBe(850);
        expect(pricing).toEqual({
          ...getKantorovichPricing(duration, timeToMinutes('10:00'), false),
          isPrimeTime: expectedPrime,
        });
        expect(pricing.yieldPerMinIls).toBe(Number((pricing.dynamicPriceIls / getReservedMinutesForFlight(duration)).toFixed(2)));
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

  it('offers only in-window, non-overlapping departures with accurate end times and untouched bookings', () => {
    let checkedWindow = 0;
    let checkedOverlap = 0;
    let pairs = 0;
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const config = getDayOperatingConfig(date);
        const bookings = bookEngineOfferedSlots(date, steps);
        const snapshot = structuredClone(bookings);
        const slots = slotsFor(date, duration, bookings);
        expect(bookings).toEqual(snapshot);
        expect(slots.length).toBeGreaterThan(0);

        const live = liveIntervals(bookings, date);
        pairs += (live.length * (live.length - 1)) / 2;
        expect(live.flatMap((a, i) => live.slice(i + 1).filter((b) => overlaps(a, b)))).toEqual([]);

        const reserved = getReservedMinutesForFlight(duration);
        for (const slot of slots) {
          const start = timeToMinutes(slot.startTime);
          expect(slot).toMatchObject({
            id: `slot-${date}-${slot.startTime}`,
            date,
            durationMinutes: duration,
            totalReservedMinutes: reserved,
            endTime: minutesToTime(start + duration),
            reservedEndTime: minutesToTime(start + reserved),
          });
        }

        const open = slots.filter((s) => s.available);
        checkedWindow += open.length;
        checkedOverlap += open.length * live.length;
        expect(open.filter((s) => { const iv = reservedInterval(s.startTime, duration); return iv.start < config.openMinutes || iv.end > config.closeMinutes; })).toEqual([]);
        expect(open.filter((s) => live.some((iv) => overlaps(iv, reservedInterval(s.startTime, duration))))).toEqual([]);
      }),
      RUNS
    );
    expect(checkedWindow).toBeGreaterThan(MIN_CHECKED);
    expect(checkedOverlap).toBeGreaterThan(MIN_CHECKED);
    expect(pairs).toBeGreaterThan(MIN_CHECKED);
  });

  it('reports tight maxAvailableMinutes whose every shorter length fits the window', () => {
    let checked = 0;
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const bookings = bookEngineOfferedSlots(date, steps);
        const open = slotsFor(date, duration, bookings).filter((s) => s.available);
        checked += open.length;
        for (const slot of open) {
          const start = timeToMinutes(slot.startTime);
          const window = nextHardStop(bookings, date, start) - start;
          const max = slot.maxAvailableMinutes ?? 0;
          expect(max).toBeGreaterThanOrEqual(duration);
          for (let m = duration + 1; m <= max; m++) {
            expect(getReservedMinutesForFlight(m), `${m}m in ${window}m`).toBeLessThanOrEqual(window);
          }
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
        const live = bookings.filter((b) => b.status !== 'cancelled');
        const elsewhere = bookEngineOfferedSlots(otherDate, steps);
        expect(slotsFor(date, duration, [...bookings, ...elsewhere])).toEqual(slotsFor(date, duration, live));
      }),
      RUNS
    );
  });

  it('adds orphan capacity only through the UNIT-2 path (a daytime block running past 18:00)', () => {
    let checked = 0;
    fc.assert(
      fc.property(scenario, ({ date, steps, duration }) => {
        const bookings = bookEngineOfferedSlots(date, steps);
        const before = evaluateDailyEfficiency(date, bookings).orphanGapMinutes;
        const open = slotsFor(date, duration, bookings).filter((s) => s.available);
        checked += open.length;
        const stranding = open
          .filter((s) => !(!s.isPrimeTime && reservedInterval(s.startTime, duration).end > PRIME_TIME_START))
          .filter((s) => evaluateDailyEfficiency(date, [...bookings, bk(date, s.startTime, duration)]).orphanGapMinutes > before)
          .map((s) => `${duration}m at ${s.startTime}`);
        expect(stranding).toEqual([]);
      }),
      RUNS
    );
    expect(checked).toBeGreaterThan(MIN_CHECKED);
  });
});

describe('daytime promo (45 minutes)', () => {
  const FIRST_START = 10 * 60;
  const LAST_START = 18 * 60;

  it('departs only 10:00–18:00 inclusive on eligible promo days and lists outside departures as unavailable', () => {
    let outside = 0;
    fc.assert(
      fc.property(dateArb, bookingStepsArb, (date, steps) => {
        if (!is45MinutePromoDay(date)) return;
        const closed = slotsFor(date, 45, bookEngineOfferedSlots(date, steps)).filter((s) => {
          const m = timeToMinutes(s.startTime);
          return m < FIRST_START || m > LAST_START;
        });
        outside += closed.length;
        for (const s of closed) expect(s).toMatchObject({ available: false, disabledReason: 'daytime_only_promo' });
      }),
      RUNS
    );
    expect(outside).toBeGreaterThan(MIN_OUTSIDE_CHECKED);

    const sunSlots = slotsFor(WEEKDAY_DATES.sunday, 45);
    for (const time of ['09:00', '19:00', '20:00', '21:00', '22:00']) {
      expect(slotAt(sunSlots, time)).toMatchObject({ available: false, disabledReason: 'daytime_only_promo' });
    }
  });

  it('offers the promo on its 60m cadence, rejecting 10:00 on an empty day to avoid an unfillable 09:00–10:00 gap', () => {
    const slots = slotsFor(WEEKDAY_DATES.tuesday, 45);
    expect(availableStarts(slots)).toEqual(['11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00']);
    expect(slotAt(slots, '10:00')).toMatchObject({ available: false, disabledReason: 'orphan_gap' });
    expect(slotAt(slots, '16:00')?.smartRecommendation).toBe('daytime_promo_fit');
    expect(slotAt(slots, '13:00')?.totalReservedMinutes).toBe(60);
  });

  it.each(['wednesday', 'thursday', 'friday', 'saturday'] as const)('does not sell the promotion on %s', (day) => {
    const slots = slotsFor(WEEKDAY_DATES[day], 45);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((s) => !s.available && s.disabledReason === 'promo_days_only')).toBe(true);
  });
});

describe('weekday, Friday, and Saturday operating windows', () => {
  it.each<[keyof typeof WEEKDAY_DATES, number, string[]]>([
    ['friday', 30, THIRTY_MIN_FULL_DAY],
    ['friday', 60, SIXTY_MIN_FULL_DAY],
    ['friday', 90, ['09:00', '10:45', '12:30', '14:15', '16:00', '17:45', '19:30', '22:15']],
    ['friday', 120, ['09:00', '11:30', '14:00', '16:30', '19:00', '21:30']],
    ['saturday', 60, SIXTY_MIN_FULL_DAY],
    ['sunday', 60, SIXTY_MIN_FULL_DAY],
  ])('offers exact %s %im departures closing cleanly by 24:00', (day, duration, expected) => {
    expect(availableStarts(slotsFor(WEEKDAY_DATES[day], duration))).toEqual(expected);
  });

  it('preserves Friday duration cadences, Sunday prime-time split, and flat ₪850 Saturday 90m tariff', () => {
    const fri30 = slotsFor(WEEKDAY_DATES.friday, 30);
    expect(slotAt(fri30, '15:45')).toMatchObject({ available: true, reservedEndTime: '16:30', blockPeriod: 'afternoon' });
    for (const d of [45, 60, 90, 120]) expect(slotAt(slotsFor(WEEKDAY_DATES.friday, d), '15:45')).toBeUndefined();
    expect(slotAt(slotsFor(WEEKDAY_DATES.friday, 60), '15:15')).toMatchObject({ available: true, reservedEndTime: '16:30' });

    const sun60 = slotsFor(WEEKDAY_DATES.sunday, 60);
    expect(sun60.filter((s) => s.available && s.isPrimeTime).map((s) => s.startTime)).toEqual(['19:00', '20:15', '21:30', '22:45']);
    expect(slotAt(sun60, '09:00')).toMatchObject({ available: true, totalReservedMinutes: 75 });
    expect(slotAt(sun60, '22:45')).toMatchObject({ available: true, reservedEndTime: '24:00' });

    const sat90 = slotsFor(WEEKDAY_DATES.saturday, 90);
    expect(sat90.length).toBeGreaterThan(0);
    expect(new Set(sat90.map((s) => s.dynamicPriceIls))).toEqual(new Set([850]));
  });

  it.each<[string, number, boolean]>([
    ['Friday', 6, false],
    ['Saturday', 7, true],
  ])('enforces %s operating window and prime-time rules across 100 weeks', (_label, novDay, alwaysPrime) => {
    let checked = 0;
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), bookingStepsArb, fc.constantFrom(...ENGINE_DURATIONS), (week, steps, duration) => {
        const date = new Date(Date.UTC(2026, 10, novDay) + week * 7 * 86_400_000).toISOString().slice(0, 10);
        const slots = slotsFor(date, duration, bookEngineOfferedSlots(date, steps));
        const targets = alwaysPrime ? slots : slots.filter((s) => s.available);
        checked += targets.length;
        for (const s of targets) {
          const iv = reservedInterval(s.startTime, duration);
          expect(iv.start).toBeGreaterThanOrEqual(timeToMinutes('09:00'));
          if (alwaysPrime) {
            expect(s).toMatchObject({ isPrimeTime: true, blockPeriod: 'saturday_prime' });
          } else {
            expect(s.isPrimeTime).toBe(timeToMinutes(s.startTime) >= PRIME_TIME_START);
            expect(iv.end).toBeLessThanOrEqual(timeToMinutes('24:00'));
          }
        }
      }),
      RUNS
    );
    expect(checked).toBeGreaterThan(MIN_OUTSIDE_CHECKED);
  });

  it('marks booked slots unavailable and frees them once cancelled', () => {
    const mon = WEEKDAY_DATES.monday;
    expect(slotAt(slotsFor(mon, 60, [bk(mon, '10:15', 60)]), '10:15')).toMatchObject({ available: false, disabledReason: 'booked' });
    expect(slotAt(slotsFor(mon, 60, [bk(mon, '10:15', 60, { status: 'cancelled' })]), '10:15')?.available).toBe(true);
  });

  it.each([
    {
      name: 'bounded after real reservation',
      date: WEEKDAY_DATES.monday,
      duration: 60,
      bookings: [bk(WEEKDAY_DATES.monday, '12:45', 80, { endTime: '14:05' })],
      openAt: '14:20',
      openEnd: undefined,
      closedAt: '14:35',
      strictOrphanAt: undefined,
    },
    {
      name: 'flush sub-45m closing tail',
      date: WEEKDAY_DATES.saturday,
      duration: 90,
      bookings: [
        bk(WEEKDAY_DATES.saturday, '09:00', 585, { endTime: '18:45' }),
        bk(WEEKDAY_DATES.saturday, '19:00', 90, { endTime: '20:30' }),
        bk(WEEKDAY_DATES.saturday, '20:45', 60, { endTime: '21:45' }),
      ],
      openAt: '22:00',
      openEnd: '23:45',
      closedAt: '22:15',
      strictOrphanAt: undefined,
    },
    {
      name: '105m bounded gap rescues 60m',
      date: WEEKDAY_DATES.monday,
      duration: 60,
      bookings: [bk(WEEKDAY_DATES.monday, '09:30', 60), bk(WEEKDAY_DATES.monday, '12:30', 60)],
      openAt: '10:45',
      openEnd: '12:00',
      closedAt: '11:15',
      strictOrphanAt: '10:45',
    },
    {
      name: '90m bounded gap rescues 45m',
      date: WEEKDAY_DATES.monday,
      duration: 45,
      bookings: [bk(WEEKDAY_DATES.monday, '09:30', 60), bk(WEEKDAY_DATES.monday, '12:15', 60)],
      openAt: '10:45',
      openEnd: '11:45',
      closedAt: undefined,
      strictOrphanAt: '10:45',
    },
    {
      name: '90m bounded gap rescues 60m',
      date: WEEKDAY_DATES.monday,
      duration: 60,
      bookings: [bk(WEEKDAY_DATES.monday, '09:30', 60), bk(WEEKDAY_DATES.monday, '12:15', 60)],
      openAt: '10:45',
      openEnd: '12:00',
      closedAt: undefined,
      strictOrphanAt: undefined,
    },
    {
      name: '120m bounded gap rescues 90m',
      date: WEEKDAY_DATES.monday,
      duration: 90,
      bookings: [bk(WEEKDAY_DATES.monday, '09:30', 45), bk(WEEKDAY_DATES.monday, '12:30', 60)],
      openAt: '10:30',
      openEnd: '12:15',
      closedAt: undefined,
      strictOrphanAt: '10:30',
    },
  ])('minSellableGaps escape hatch: $name', ({ date, duration, bookings, openAt, openEnd, closedAt, strictOrphanAt }) => {
    const rescued = slotsFor(date, duration, bookings, { minSellableGaps: true });
    expect(slotAt(rescued, openAt)).toMatchObject({ available: true, ...(openEnd ? { reservedEndTime: openEnd } : {}) });
    if (closedAt) expect(slotAt(rescued, closedAt)).not.toMatchObject({ available: true });
    if (strictOrphanAt) {
      expect(slotAt(slotsFor(date, duration, bookings), strictOrphanAt)).toMatchObject({
        available: false,
        disabledReason: 'orphan_gap',
      });
    }
  });
});

describe('scheduler known defects (UNIT-2 & UNIT-3)', () => {
  const sunday = WEEKDAY_DATES.sunday;

  it('reconnects the package cadence immediately after a completed turnaround', () => {
    const afterEntry = [bk(sunday, '10:15', 30)];
    expect(slotAt(slotsFor(sunday, 30, afterEntry), '11:00')?.available).toBe(true);
    expect(evaluateDailyEfficiency(sunday, [...afterEntry, bk(sunday, '11:45', 30)]).orphanGapMinutes).toBe(0);
  });

  it('never offers a departure that leaves an unsellable prime-time window (UNIT-2)', () => {
    const bookings = [bk(sunday, '15:45', 30), bk(sunday, '19:15', 60)];
    const stranding = ENGINE_DURATIONS.flatMap((duration) =>
      slotsFor(sunday, duration, bookings)
        .filter((s) => s.available && evaluateDailyEfficiency(sunday, [...bookings, bk(sunday, s.startTime, duration)]).orphanGapMinutes > 0)
        .map((s) => `${duration}m at ${s.startTime}`)
    );
    expect(stranding).toEqual([]);
  });

  it('never lets an add-on mission fitting maxAvailableMinutes reserve past the next booking (UNIT-3)', () => {
    const bookings = [bk(sunday, '17:15', 30)];
    const selectionsByMinutes = new Map<number, string[]>([[0, []]]);
    for (const addon of FLIGHT_ADDONS.filter((a) => a.durationMinutes > 0)) {
      for (const [m, ids] of [...selectionsByMinutes]) {
        if (!selectionsByMinutes.has(m + addon.durationMinutes)) selectionsByMinutes.set(m + addon.durationMinutes, [...ids, addon.id]);
      }
    }
    const overruns = SIMULATOR_PACKAGES.filter((p) => p.category === 'recreational').flatMap((pkg) =>
      slotsFor(sunday, pkg.durationMinutes, bookings)
        .filter((s) => s.available)
        .flatMap((slot) =>
          [...selectionsByMinutes.values()].flatMap((selectedAddonIds) => {
            const manifest = calculateMissionManifest({ pkg, slot, selectedAddonIds, availableAddons: FLIGHT_ADDONS });
            if (manifest.totalDurationMinutes > manifest.maxAvailableMinutes) return [];
            const reserved = reservedInterval(slot.startTime, manifest.totalDurationMinutes);
            return reserved.end > nextHardStop(bookings, sunday, reserved.start)
              ? [`${pkg.id} at ${slot.startTime} + ${selectedAddonIds.join('+')} -> ${minutesToTime(reserved.end)}`]
              : [];
          })
        )
    );
    expect(overruns).toEqual([]);
  });
});

describe('evaluateDailyEfficiency', () => {
  const engineDay = fc.record({ date: dateArb, steps: bookingStepsArb });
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

  it('accounts for every operating minute once on a contiguous open-to-close timeline', () => {
    fc.assert(
      fc.property(engineDay, ({ date, steps }) => {
        const config = getDayOperatingConfig(date);
        const report = evaluateDailyEfficiency(date, bookEngineOfferedSlots(date, steps));
        expect(report.bookedMinutes + report.freeValidMinutes + report.orphanGapMinutes).toBe(report.totalFundMinutes);
        expect(report.pureFlightMinutes + report.turnaroundMinutes).toBe(report.bookedMinutes);
        expect(report.totalFundMinutes).toBe(config.totalFundMinutes);
        const blocks = report.timelineBlocks;
        expect(blocks.length).toBeGreaterThan(0);
        expect(blocks[0].start).toBe(minutesToTime(config.openMinutes));
        expect(blocks.at(-1)!.end).toBe(minutesToTime(config.closeMinutes));
        blocks.slice(1).forEach((b, i) => expect(b.start).toBe(blocks[i].end));
        blocks.forEach((b) => expect(b.minutes).toBe(timeToMinutes(b.end) - timeToMinutes(b.start)));
      }),
      RUNS
    );
  });

  it('bounds efficiency, aligns capped gap alerts with orphan minutes, and scopes revenue to live same-day bookings', () => {
    fc.assert(
      fc.property(arbitraryDay, dateArb, ({ date, bookings }, otherDate) => {
        fc.pre(otherDate !== date);
        const { openMinutes } = getDayOperatingConfig(date);
        const sameDay = bookings.map((b) =>
          bk(date, minutesToTime(openMinutes + b.offset), b.duration, { totalIls: b.totalIls, status: b.status })
        );
        const elsewhere = sameDay.map((b) => ({ ...b, id: `${b.id}-x`, bookingDate: otherDate }));
        const report = evaluateDailyEfficiency(date, [...sameDay, ...elsewhere]);

        expect(report.efficiencyPercent).toBeGreaterThanOrEqual(0);
        expect(report.efficiencyPercent).toBeLessThanOrEqual(100);
        expect(report.orphanGapMinutes).toBeLessThanOrEqual(report.totalFundMinutes);
        expect(report.isZeroWasteCompliant).toBe(report.orphanGapMinutes === 0);
        expect(report.gapAlerts.length === 0).toBe(report.orphanGapMinutes === 0);
        expect(report.gapAlerts.reduce((s, a) => s + a.gapMinutes, 0)).toBe(report.orphanGapMinutes);
        expect(report.potentialLostRevenueIls).toBe(report.gapAlerts.reduce((s, a) => s + a.lostRevenueIls, 0));
        expect(report.gapAlerts.filter((a) => a.lostRevenueIls > 450 || a.lostRevenueIls < 0)).toEqual([]);

        const expectedRevenue = sameDay.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.totalIls, 0);
        expect(report.actualRevenueIls).toBe(expectedRevenue);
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

  it('flags misaligned opening/closing dead windows and respects Sun–Tue 10:00–18:00 promo gap boundaries', () => {
    const wed = WEEKDAY_DATES.wednesday;
    const misaligned = bk(wed, '09:30', 60);
    const wedReport = evaluateDailyEfficiency(wed, [misaligned]);
    expect(wedReport).toMatchObject({ orphanGapMinutes: 30, efficiencyPercent: 97, isZeroWasteCompliant: false });
    expect(wedReport.gapAlerts).toEqual([
      expect.objectContaining({
        gapStart: '09:00',
        gapEnd: '09:30',
        gapMinutes: 30,
        lostRevenueIls: 300,
        violatingBookingId: misaligned.id,
        recommendedShiftTime: '09:00',
      }),
    ]);

    // Sun–Tue 18:00–19:00 60m gap is valid (promo at 18:00 inclusive)
    const monPromo = evaluateDailyEfficiency('2026-12-28', [
      bk('2026-12-28', '09:00', 465, { totalIls: 690 }),
      bk('2026-12-28', '19:00', 60, { totalIls: 690 }),
    ]);
    expect(monPromo.gapAlerts.some((g) => g.gapStart === '18:00' && g.gapEnd === '19:00')).toBe(false);

    // Sun–Tue 09:00–10:00 is orphan (before promo window), 10:00–11:00 is valid (inside promo window)
    const mon = WEEKDAY_DATES.monday;
    const orphanBeforeTen = evaluateDailyEfficiency(mon, [bk(mon, '10:00', 60)]);
    expect(orphanBeforeTen).toMatchObject({ isZeroWasteCompliant: false, orphanGapMinutes: 60 });
    expect(orphanBeforeTen.gapAlerts).toEqual([expect.objectContaining({ gapStart: '09:00', gapEnd: '10:00', gapMinutes: 60 })]);

    const validTenToEleven = evaluateDailyEfficiency(mon, [bk(mon, '09:00', 45), bk(mon, '11:00', 60)]);
    expect(validTenToEleven).toMatchObject({ isZeroWasteCompliant: true, orphanGapMinutes: 0, gapAlerts: [] });

    // Derived duration from endTime when durationMinutes is 0 + unfillable trailing tail
    const derived = { ...bk(wed, '22:15', 60), durationMinutes: 0, endTime: '23:15' };
    const tailReport = evaluateDailyEfficiency(wed, [derived]);
    expect(tailReport).toMatchObject({ bookedMinutes: 75, orphanGapMinutes: 30 });
    expect(tailReport.gapAlerts).toContainEqual(
      expect.objectContaining({ gapStart: '23:30', gapEnd: '24:00', gapMinutes: 30, violatingBookingId: derived.id })
    );
  });

  it('counts only paid non-cancelled bookings in actualRevenueIls while reserving pending-hold minutes', () => {
    const date = '2026-12-06';
    const report = evaluateDailyEfficiency(date, [
      bk(date, '09:00', 60, { totalIls: 690, status: 'confirmed', paymentStatus: 'paid' }),
      bk(date, '10:15', 60, { totalIls: 850, status: 'pending', paymentStatus: 'pending' }),
    ]);
    expect(report).toMatchObject({ actualRevenueIls: 690, bookedMinutes: 150 });
  });
});
