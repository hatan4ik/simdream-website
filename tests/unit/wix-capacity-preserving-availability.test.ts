import { describe, expect, it } from 'vitest';
import type { WixTimeSlot } from '@/lib/wix/bookings';
import {
  filterCapacityPreservingStarts,
  normalizeWixAvailability,
  type WixCapacityInterval,
  type WixNormalizedAvailability,
} from '@/lib/wix/capacity-preserving-availability';

const DATE = '2026-12-27';
const SAT = '2026-12-05';
const MON = '2026-12-14';

const slot = (start: string, end: string, date = DATE): WixTimeSlot => ({
  localStartDate: `${date}T${start}:00`,
  localEndDate: `${date}T${end}:00`,
  bookable: true,
});

const fmt = (minutes: number): string => {
  const n = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
};

/** Generates Wix's raw 5-minute raster of bookable slots between [openMin, lastStartMin] inclusive. */
function fiveMinuteRaster(openMin: number, lastStartMin: number, durationMinutes: number, date = DATE): WixTimeSlot[] {
  const slots: WixTimeSlot[] = [];
  for (let start = openMin; start <= lastStartMin; start += 5) {
    const endDay = start + durationMinutes >= 1440 ? '2026-12-28' : date;
    slots.push({
      localStartDate: `${date}T${fmt(start)}:00`,
      localEndDate: `${endDay}T${fmt(start + durationMinutes)}:00`,
      bookable: true,
    });
  }
  return slots;
}

const occupied = (startMinutes: number, endMinutes: number): WixCapacityInterval => ({ startMinutes, endMinutes });

function startsFor(
  selectedPackageId: string,
  availability: WixNormalizedAvailability[],
  confirmedBookings: WixCapacityInterval[] = [],
  opts: {
    date?: string;
    selectedCandidates?: WixNormalizedAvailability[];
    extendedSelectedAvailability?: WixNormalizedAvailability[];
  } = {}
): string[] {
  return filterCapacityPreservingStarts({
    selectedPackageId,
    date: opts.date ?? DATE,
    availability,
    confirmedBookings,
    ...(opts.selectedCandidates ? { selectedCandidates: opts.selectedCandidates } : {}),
    ...(opts.extendedSelectedAvailability ? { extendedSelectedAvailability: opts.extendedSelectedAvailability } : {}),
  }).map((c) => c.startTime);
}

describe('Wix capacity-preserving availability', () => {
  it('removes a 60m departure that destroys the only real 30m opportunity before it', () => {
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', [slot('12:15', '12:45'), slot('14:15', '14:45')]),
      ...normalizeWixAvailability('pkg-captain-60', [slot('12:45', '13:45'), slot('13:00', '14:00')]),
    ];
    expect(startsFor('pkg-captain-60', availability, [occupied(11 * 60, 12 * 60 + 10), occupied(15 * 60 + 55, 17 * 60)])).toEqual(['13:00']);
  });

  it('uses a 5m boundary only for a real 30/45m session when 15m clearance yields none', () => {
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', [slot('10:05', '10:35'), slot('10:10', '10:40')]),
      ...normalizeWixAvailability('pkg-captain-60', [slot('10:05', '11:05')]),
    ];
    const bookings = [occupied(9 * 60, 10 * 60), occupied(10 * 60 + 45, 12 * 60 + 15)];
    expect(startsFor('pkg-discovery-30', availability, bookings)).toEqual(['10:05']);
    expect(startsFor('pkg-captain-60', availability, bookings)).toEqual([]);
  });

  it('steps an empty day by effective duration + 15m turnaround instead of exposing Wix 5m raster', () => {
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(18 * 60, 23 * 60 + 30, 30, SAT)),
      ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(18 * 60, 23 * 60, 60, SAT)),
      ...normalizeWixAvailability('pkg-ultimate-90', fiveMinuteRaster(18 * 60, 22 * 60 + 30, 90, SAT)),
      ...normalizeWixAvailability('pkg-grand-120', fiveMinuteRaster(18 * 60, 22 * 60, 120, SAT)),
    ];
    expect(startsFor('pkg-discovery-30', availability, [], { date: SAT })).toEqual(['18:00', '18:45', '19:30', '20:15', '21:00', '21:45', '22:30', '23:15']);
    expect(startsFor('pkg-captain-60', availability, [], { date: SAT })).toEqual(['18:00', '19:15', '20:30', '21:45', '23:00']);
    expect(startsFor('pkg-ultimate-90', availability, [], { date: SAT })).toEqual(['18:00', '19:45', '21:30']);
    expect(startsFor('pkg-grand-120', availability, [], { date: SAT })).toEqual(['18:00', '20:15']);
  });

  it('re-anchors duration-stepped departures inside free windows and enforces 45m promo days', () => {
    const bookings = [
      occupied(9 * 60, 10 * 60),
      occupied(10 * 60 + 45, 12 * 60 + 15),
      occupied(16 * 60, 17 * 60 + 30),
      occupied(20 * 60 + 15, 21 * 60 + 15),
    ];
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(9 * 60 + 30, 23 * 60, 30)),
      ...normalizeWixAvailability('pkg-promo-45', fiveMinuteRaster(10 * 60, 22 * 60 + 15, 45)),
      ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(9 * 60 + 30, 22 * 60 + 30, 60)),
      ...normalizeWixAvailability('pkg-ultimate-90', fiveMinuteRaster(9 * 60 + 30, 22 * 60, 90)),
      ...normalizeWixAvailability('pkg-grand-120', fiveMinuteRaster(9 * 60 + 30, 21 * 60 + 30, 120)),
    ];
    expect(startsFor('pkg-discovery-30', availability, bookings)).toEqual(['10:05', '12:30', '13:15', '14:00', '14:45', '17:45', '18:30', '19:15', '21:30', '22:15', '23:00']);
    expect(startsFor('pkg-promo-45', availability, bookings)).toEqual(['12:30', '13:30', '14:30', '17:45']);
    expect(startsFor('pkg-promo-45', availability, bookings, { date: '2026-12-30' })).toEqual([]);
    expect(startsFor('pkg-captain-60', availability, bookings)).toEqual(['12:30', '13:45', '17:45', '19:00', '21:30']);
    expect(startsFor('pkg-ultimate-90', availability, bookings)).toEqual(['12:30', '14:15', '17:45', '21:30']);
    expect(startsFor('pkg-grand-120', availability, bookings)).toEqual(['12:30', '17:45', '21:30']);
  });

  it('validates pricing-provider signed slots against cadence, add-on durations, closed days, and off-grid starts', () => {
    const availability = normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(18 * 60, 23 * 60, 60, SAT));
    const check = (cand: WixTimeSlot, avail = availability) =>
      startsFor('pkg-captain-60', avail, [], { date: SAT, selectedCandidates: normalizeWixAvailability('pkg-captain-60', [cand]) });

    expect(check(slot('19:15', '20:15', SAT))).toEqual(['19:15']);
    expect(check(slot('18:05', '19:05', SAT))).toEqual([]);
    expect(check(slot('19:35', '20:55', SAT))).toEqual(['19:35']);
    expect(check(slot('19:15', '20:15', SAT), [])).toEqual([]);
    for (const bad of [slot('03:00', '04:00', SAT), slot('17:55', '18:55', SAT), slot('18:03', '19:03', SAT)]) {
      expect(check(bad)).toEqual([]);
    }
  });

  it('enforces 15m clearance before trailing bookings, overlapping left boundaries, and late promo add-ons', () => {
    const promoAvail = normalizeWixAvailability('pkg-promo-45', fiveMinuteRaster(10 * 60, 18 * 60, 45));
    const trailing = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-promo-45',
      date: DATE,
      availability: promoAvail,
      confirmedBookings: [occupied(18 * 60 + 45, 19 * 60 + 45)],
    });
    expect(trailing.every((c) => c.endMinutes <= 18 * 60 + 30)).toBe(true);
    expect(trailing.map((c) => c.startTime)).not.toContain('18:00');

    const overlapAvail = normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(9 * 60, 15 * 60, 60));
    const overlap = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: DATE,
      availability: overlapAvail,
      confirmedBookings: [occupied(10 * 60, 12 * 60), occupied(10 * 60 + 30, 11 * 60)],
    });
    expect(overlap.filter((c) => c.startMinutes >= 12 * 60)[0]?.startTime).toBe('12:15');

    const mixedAvail = [...promoAvail, ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(10 * 60, 21 * 60, 60))];
    expect(
      startsFor('pkg-promo-45', mixedAvail, [occupied(16 * 60, 17 * 60 + 45)], {
        selectedCandidates: normalizeWixAvailability('pkg-promo-45', [slot('18:00', '19:30', DATE)]),
      })
    ).toEqual(['18:00']);
  });

  it('ignores unsellable Wednesday promo slots, preserves neighbor gaps with extended availability, and respects non-booking blocks', () => {
    expect(
      startsFor(
        'pkg-captain-60',
        [
          ...normalizeWixAvailability('pkg-promo-45', [slot('12:05', '12:50', '2026-12-30')]),
          ...normalizeWixAvailability('pkg-captain-60', [slot('12:50', '13:50', '2026-12-30')]),
        ],
        [occupied(11 * 60, 12 * 60)],
        { date: '2026-12-30' }
      )
    ).toContain('12:50');

    const base60 = normalizeWixAvailability('pkg-captain-60', [slot('09:00', '10:00'), slot('10:15', '11:15')]);
    const extended90 = normalizeWixAvailability('pkg-captain-60', [slot('09:00', '10:30')]);
    const booking = [occupied(11 * 60 + 30, 12 * 60 + 30)];
    expect(
      filterCapacityPreservingStarts({ selectedPackageId: 'pkg-captain-60', date: DATE, availability: base60, extendedSelectedAvailability: extended90, confirmedBookings: booking })
        .map((s) => `${s.startTime}-${s.endTime}`)
    ).toEqual(['09:00-10:30']);
    expect(
      filterCapacityPreservingStarts({ selectedPackageId: 'pkg-captain-60', date: DATE, availability: base60, confirmedBookings: booking })
        .map((s) => `${s.startTime}-${s.endTime}`)
    ).toEqual(['09:00-10:00', '10:15-11:15']);

    const d = '2027-01-18';
    const baseRaw = ['09:00', '09:05', '09:10', '09:15', '10:45', '11:00', '11:30', '12:00', '12:45'].map((t) =>
      slot(t, fmt(Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) + 60), d)
    );
    expect(
      startsFor('pkg-captain-60', normalizeWixAvailability('pkg-captain-60', baseRaw), [], {
        date: d,
        selectedCandidates: normalizeWixAvailability('pkg-captain-60', [slot('10:45', '12:25', d)]),
      })
    ).toEqual(['10:45']);
  });

  it('maximizes Monday 10:30-12:30 bounded gap (buf=0, buf=15, duration-aligned, and 80m 2x30m gap)', () => {
    const bookings = [occupied(9 * 60 + 30, 10 * 60 + 30), occupied(12 * 60 + 30, 14 * 60)];
    const rasterBuf0 = [
      ...normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(10 * 60 + 30, 12 * 60, 30, MON)),
      ...normalizeWixAvailability('pkg-promo-45', fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 45, 45, MON)),
      ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 30, 60, MON)),
      ...normalizeWixAvailability('pkg-ultimate-90', fiveMinuteRaster(10 * 60 + 30, 11 * 60, 90, MON)),
    ];
    expect(startsFor('pkg-promo-45', rasterBuf0, bookings, { date: MON })).toEqual(['10:35', '11:35']);
    expect(startsFor('pkg-captain-60', rasterBuf0, bookings, { date: MON })).toEqual(['10:45']);
    expect(startsFor('pkg-discovery-30', rasterBuf0, bookings, { date: MON })).toEqual(['10:45', '11:30']);
    expect(startsFor('pkg-ultimate-90', rasterBuf0, bookings, { date: MON })).toEqual(['10:45']);

    const rasterBuf15 = [
      ...normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(10 * 60 + 45, 11 * 60 + 45, 30, MON)),
      ...normalizeWixAvailability('pkg-promo-45', fiveMinuteRaster(10 * 60 + 45, 11 * 60 + 30, 45, MON)),
      ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(10 * 60 + 45, 11 * 60 + 15, 60, MON)),
      ...normalizeWixAvailability('pkg-ultimate-90', fiveMinuteRaster(10 * 60 + 45, 10 * 60 + 45, 90, MON)),
    ];
    expect(startsFor('pkg-captain-60', rasterBuf15, bookings, { date: MON })).toEqual(['10:45']);
    expect(startsFor('pkg-discovery-30', rasterBuf15, bookings, { date: MON })).toEqual(['10:45', '11:30']);
    expect(startsFor('pkg-promo-45', rasterBuf15, bookings, { date: MON })).toEqual(['10:45']);
    expect(startsFor('pkg-ultimate-90', rasterBuf15, bookings, { date: MON })).toEqual(['10:45']);

    const byDuration = [
      ...normalizeWixAvailability('pkg-discovery-30', ['10:30', '11:00', '11:30', '12:00'].map((t, i) => slot(t, ['11:00', '11:30', '12:00', '12:30'][i]!, MON))),
      ...normalizeWixAvailability('pkg-promo-45', [slot('10:45', '11:30', MON), slot('11:30', '12:15', MON)]),
    ];
    expect(startsFor('pkg-promo-45', byDuration, bookings, { date: MON })).toEqual(['10:45']);
    expect(startsFor('pkg-discovery-30', byDuration, bookings, { date: MON })).toEqual(['11:00']);

    const tight80 = normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 20, 30, MON));
    expect(startsFor('pkg-discovery-30', tight80, [occupied(9 * 60 + 30, 10 * 60 + 30), occupied(11 * 60 + 50, 13 * 60)], { date: MON })).toEqual(['10:35', '11:10']);
  });

  it('splits free windows around mid-day Wix Blocked Time and avoids mutual-elimination wipeout', () => {
    const bookingsWithBlock = [occupied(9 * 60 + 30, 10 * 60 + 30), occupied(12 * 60 + 30, 14 * 60)];
    const availWithBlock = [
      ...normalizeWixAvailability('pkg-discovery-30', [...fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 30, 30, MON), ...fiveMinuteRaster(14 * 60, 17 * 60 + 30, 30, MON)]),
      ...normalizeWixAvailability('pkg-promo-45', [...fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 15, 45, MON), ...fiveMinuteRaster(14 * 60, 17 * 60 + 15, 45, MON)]),
      ...normalizeWixAvailability('pkg-captain-60', [...fiveMinuteRaster(10 * 60 + 30, 11 * 60, 60, MON), ...fiveMinuteRaster(14 * 60, 17 * 60, 60, MON)]),
    ];
    expect(startsFor('pkg-promo-45', availWithBlock, bookingsWithBlock, { date: MON })).toEqual(['10:45', '14:15', '15:15', '16:15', '17:15']);
    expect(startsFor('pkg-captain-60', availWithBlock, bookingsWithBlock, { date: MON })).toEqual(['10:45', '14:15', '15:30', '16:45']);

    const standaloneBlock = normalizeWixAvailability('pkg-captain-60', [...fiveMinuteRaster(9 * 60, 11 * 60, 60, MON), ...fiveMinuteRaster(13 * 60, 17 * 60, 60, MON)]);
    expect(startsFor('pkg-captain-60', standaloneBlock, [], { date: MON })).toEqual(['09:00', '10:15', '13:00', '14:15', '15:30', '16:45']);

    const mutualAvail = [
      ...normalizeWixAvailability('pkg-discovery-30', [slot('10:05', '10:35', MON), slot('11:25', '11:55', MON)]),
      ...normalizeWixAvailability('pkg-promo-45', [slot('10:35', '11:20', MON), slot('10:40', '11:25', MON)]),
    ];
    expect(startsFor('pkg-promo-45', mutualAvail, [occupied(9 * 60, 10 * 60), occupied(12 * 60, 13 * 60)], { date: MON })).toEqual(['10:35']);
  });
});
