import { describe, expect, it } from 'vitest';
import type { WixTimeSlot } from '@/lib/wix/bookings';
import {
  filterCapacityPreservingStarts,
  normalizeWixAvailability,
  type WixCapacityInterval,
} from '@/lib/wix/capacity-preserving-availability';

const DATE = '2026-12-27';

function slot(start: string, end: string, date = DATE): WixTimeSlot {
  return {
    localStartDate: `${date}T${start}:00`,
    localEndDate: `${date}T${end}:00`,
    bookable: true,
  };
}

function fmt(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`;
}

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

function occupied(start: number, end: number): WixCapacityInterval {
  return { startMinutes: start, endMinutes: end };
}

describe('Wix capacity-preserving availability', () => {
  it('removes a 60-minute departure that destroys the only real 30-minute opportunity before it', () => {
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', [slot('12:15', '12:45'), slot('14:15', '14:45')]),
      ...normalizeWixAvailability('pkg-captain-60', [slot('12:45', '13:45'), slot('13:00', '14:00')]),
    ];

    const offered = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: DATE,
      availability,
      // True booking intervals, not availability holes. The free window is
      // 12:10–15:55, matching the owner's live-calendar exercise.
      confirmedBookings: [occupied(11 * 60, 12 * 60 + 10), occupied(15 * 60 + 55, 17 * 60)],
    });

    expect(offered.map((candidate) => candidate.startTime)).toEqual(['13:00']);
  });

  it('uses a five-minute boundary only for a real 30- or 45-minute session when 15m clearance yields none', () => {
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', [slot('10:05', '10:35'), slot('10:10', '10:40')]),
      ...normalizeWixAvailability('pkg-captain-60', [slot('10:05', '11:05')]),
    ];
    const confirmedBookings = [occupied(9 * 60, 10 * 60), occupied(10 * 60 + 45, 12 * 60 + 15)];

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-discovery-30',
        date: DATE,
        availability,
        confirmedBookings,
      }).map((candidate) => candidate.startTime)
    ).toEqual(['10:05']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: DATE,
        availability,
        confirmedBookings,
      })
    ).toEqual([]);
  });

  it('steps an empty day by effective duration plus 15-minute turnaround instead of exposing Wix’s 5-minute raster', () => {
    // Saturday 18:00–24:00 (matching Dec 5 live Wix hours)
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(18 * 60, 23 * 60 + 30, 30, '2026-12-05')),
      ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(18 * 60, 23 * 60, 60, '2026-12-05')),
      ...normalizeWixAvailability('pkg-ultimate-90', fiveMinuteRaster(18 * 60, 22 * 60 + 30, 90, '2026-12-05')),
      ...normalizeWixAvailability('pkg-grand-120', fiveMinuteRaster(18 * 60, 22 * 60, 120, '2026-12-05')),
    ];

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-discovery-30',
        date: '2026-12-05',
        availability,
        confirmedBookings: [],
      }).map((c) => c.startTime)
    ).toEqual(['18:00', '18:45', '19:30', '20:15', '21:00', '21:45', '22:30', '23:15']);

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: '2026-12-05',
        availability,
        confirmedBookings: [],
      }).map((c) => c.startTime)
    ).toEqual(['18:00', '19:15', '20:30', '21:45', '23:00']);

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-ultimate-90',
        date: '2026-12-05',
        availability,
        confirmedBookings: [],
      }).map((c) => c.startTime)
    ).toEqual(['18:00', '19:45', '21:30']);

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-grand-120',
        date: '2026-12-05',
        availability,
        confirmedBookings: [],
      }).map((c) => c.startTime)
    ).toEqual(['18:00', '20:15']);
  });

  it('re-anchors duration-stepped departures inside each free window between confirmed bookings and enforces the 45m promo window', () => {
    const confirmedBookings = [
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

    expect(
      filterCapacityPreservingStarts({ selectedPackageId: 'pkg-discovery-30', date: DATE, availability, confirmedBookings }).map((c) => c.startTime)
    ).toEqual(['10:05', '12:30', '13:15', '14:00', '14:45', '17:45', '18:30', '19:15', '21:30', '22:15', '23:00']);

    expect(
      filterCapacityPreservingStarts({ selectedPackageId: 'pkg-promo-45', date: DATE, availability, confirmedBookings }).map((c) => c.startTime)
    ).toEqual(['12:30', '13:30', '14:30', '17:45']);

    // Wednesday is outside the Sun–Tue Discounted Promotion days even if Wix lists slots.
    expect(
      filterCapacityPreservingStarts({ selectedPackageId: 'pkg-promo-45', date: '2026-12-30', availability, confirmedBookings })
    ).toEqual([]);

    expect(
      filterCapacityPreservingStarts({ selectedPackageId: 'pkg-captain-60', date: DATE, availability, confirmedBookings }).map((c) => c.startTime)
    ).toEqual(['12:30', '13:45', '17:45', '19:00', '21:30']);

    expect(
      filterCapacityPreservingStarts({ selectedPackageId: 'pkg-ultimate-90', date: DATE, availability, confirmedBookings }).map((c) => c.startTime)
    ).toEqual(['12:30', '14:15', '17:45', '21:30']);

    expect(
      filterCapacityPreservingStarts({ selectedPackageId: 'pkg-grand-120', date: DATE, availability, confirmedBookings }).map((c) => c.startTime)
    ).toEqual(['12:30', '17:45', '21:30']);
  });

  it('validates pricing-provider signed slots against the exact same duration-stepped cadence, including add-on durations', () => {
    const availability = normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(18 * 60, 23 * 60, 60, '2026-12-05'));

    // Base 60m: 19:15 is on the 18:00 + 75m cadence; 18:05 is an off-cadence 5-minute start.
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: '2026-12-05',
        availability,
        selectedCandidates: normalizeWixAvailability('pkg-captain-60', [slot('19:15', '20:15', '2026-12-05')]),
        confirmedBookings: [],
      }).map((c) => c.startTime)
    ).toEqual(['19:15']);

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: '2026-12-05',
        availability,
        selectedCandidates: normalizeWixAvailability('pkg-captain-60', [slot('18:05', '19:05', '2026-12-05')]),
        confirmedBookings: [],
      })
    ).toEqual([]);

    // Native +20m add-on (80m effective -> 95m step): 18:00 and 19:35 are offered; 19:15 is not.
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: '2026-12-05',
        availability,
        selectedCandidates: normalizeWixAvailability('pkg-captain-60', [slot('19:35', '20:55', '2026-12-05')]),
        confirmedBookings: [],
      }).map((c) => c.startTime)
    ).toEqual(['19:35']);

    // Closed day (no raw Wix departures): signed slots are never invented.
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: '2026-12-05',
        availability: [],
        selectedCandidates: normalizeWixAvailability('pkg-captain-60', [slot('19:15', '20:15', '2026-12-05')]),
        confirmedBookings: [],
      })
    ).toEqual([]);

    // Before-open (03:00, 17:55) and off-grid (18:03) signed starts are rejected.
    for (const bad of [
      slot('03:00', '04:00', '2026-12-05'),
      slot('17:55', '18:55', '2026-12-05'),
      slot('18:03', '19:03', '2026-12-05'),
    ]) {
      expect(
        filterCapacityPreservingStarts({
          selectedPackageId: 'pkg-captain-60',
          date: '2026-12-05',
          availability,
          selectedCandidates: normalizeWixAvailability('pkg-captain-60', [bad]),
          confirmedBookings: [],
        })
      ).toEqual([]);
    }
  });

  it('enforces 15-minute clearance before a trailing confirmed booking starting at or after dayClose', () => {
    // pkg-promo-45 ends its promo window at 18:00–18:45 (dayClose = 18:45), while a confirmed booking starts at 18:45.
    const availability = normalizeWixAvailability('pkg-promo-45', fiveMinuteRaster(10 * 60, 18 * 60, 45));
    const offered = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-promo-45',
      date: DATE,
      availability,
      confirmedBookings: [occupied(18 * 60 + 45, 19 * 60 + 45)],
    });

    // Every offered departure must finish by 18:30 (15m turnaround before 18:45).
    expect(offered.every((c) => c.endMinutes <= 18 * 60 + 30)).toBe(true);
    expect(offered.map((c) => c.startTime)).not.toContain('18:00');
  });

  it('preserves the later-ending booking as left boundary when two confirmed bookings overlap', () => {
    const availability = normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(9 * 60, 15 * 60, 60));
    const offered = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: DATE,
      availability,
      // Overlapping confirmed bookings: the second ends earlier (11:00) than the first (12:00).
      confirmedBookings: [occupied(10 * 60, 12 * 60), occupied(10 * 60 + 30, 11 * 60)],
    });

    // After 12:00, earliest start with 15m clearance must be 12:15, never 12:00.
    const afternoon = offered.filter((c) => c.startMinutes >= 12 * 60);
    expect(afternoon[0]?.startTime).toBe('12:15');
  });

  it('validates late-afternoon pkg-promo-45 duration-addon starts ending past 18:45 against overall dayClose', () => {
    const availability = [
      ...normalizeWixAvailability('pkg-promo-45', fiveMinuteRaster(10 * 60, 18 * 60, 45)),
      ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(10 * 60, 21 * 60, 60)),
    ];
    // After a 16:00–17:45 confirmed booking, 18:00 is the on-cadence start; extended by a 45m
    // duration add-on it finishes at 19:30, past promo's 18:45 base cap but inside dayClose (22:00).
    const accepted = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-promo-45',
      date: DATE,
      availability,
      selectedCandidates: normalizeWixAvailability('pkg-promo-45', [slot('18:00', '19:30', DATE)]),
      confirmedBookings: [occupied(16 * 60, 17 * 60 + 45)],
    });

    expect(accepted.map((c) => c.startTime)).toEqual(['18:00']);
  });

  it('does not let unsellable Wednesday pkg-promo-45 slots falsely reject adjacent 60m departures', () => {
    // 2026-12-30 is a Wednesday (pkg-promo-45 cannot be sold).
    const offered = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: '2026-12-30',
      confirmedBookings: [{ startMinutes: 11 * 60, endMinutes: 12 * 60 }],
      availability: [
        {
          packageId: 'pkg-promo-45',
          startTime: '12:05',
          endTime: '12:50',
          startMinutes: 725,
          endMinutes: 770,
          durationMinutes: 45,
          timeSlot: { localStartDate: '2026-12-30T12:05:00', localEndDate: '2026-12-30T12:50:00', bookable: true },
        },
        {
          packageId: 'pkg-captain-60',
          startTime: '12:50',
          endTime: '13:50',
          startMinutes: 770,
          endMinutes: 830,
          durationMinutes: 60,
          timeSlot: { localStartDate: '2026-12-30T12:50:00', localEndDate: '2026-12-30T13:50:00', bookable: true },
        },
      ],
    });
    expect(offered.map((s) => s.startTime)).toContain('12:50');
  });

  it('keeps plain 60m neighbor-gap availability intact when extendedSelectedAvailability is supplied', () => {
    const base60 = normalizeWixAvailability('pkg-captain-60', [
      { localStartDate: '2026-12-27T09:00:00', localEndDate: '2026-12-27T10:00:00', bookable: true },
      { localStartDate: '2026-12-27T10:15:00', localEndDate: '2026-12-27T11:15:00', bookable: true },
    ]);
    const extended90 = normalizeWixAvailability('pkg-captain-60', [
      { localStartDate: '2026-12-27T09:00:00', localEndDate: '2026-12-27T10:30:00', bookable: true },
    ]);
    const extendedSlots = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: '2026-12-27',
      availability: base60,
      extendedSelectedAvailability: extended90,
      confirmedBookings: [{ startMinutes: 11 * 60 + 30, endMinutes: 12 * 60 + 30 }],
    });
    expect(extendedSlots.map((s) => `${s.startTime}-${s.endTime}`)).toEqual(['09:00-10:30']);

    const baseSlots = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date: '2026-12-27',
      availability: base60,
      confirmedBookings: [{ startMinutes: 11 * 60 + 30, endMinutes: 12 * 60 + 30 }],
    });
    expect(baseSlots.map((s) => `${s.startTime}-${s.endTime}`)).toEqual(['09:00-10:00', '10:15-11:15']);
  });

  it('does not cross Wix non-booking blocks when projecting pricing-provider add-on intervals', () => {
    const date = '2027-01-18';
    const mk = (s: string, e: string) => ({
      localStartDate: `${date}T${s}:00`,
      localEndDate: `${date}T${e}:00`,
      bookable: true,
    });
    const baseRaw = [
      mk('09:00', '10:00'),
      mk('09:05', '10:05'),
      mk('09:10', '10:10'),
      mk('09:15', '10:15'),
      mk('10:45', '11:45'),
      mk('11:00', '12:00'),
      mk('11:30', '12:30'),
      mk('12:00', '13:00'),
      mk('12:45', '13:45'),
    ];
    const availability = normalizeWixAvailability('pkg-captain-60', baseRaw);
    const signed = normalizeWixAvailability('pkg-captain-60', [mk('10:45', '12:25')]);

    const accepted = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-captain-60',
      date,
      availability,
      selectedCandidates: signed,
      confirmedBookings: [],
    });
    expect(accepted).toHaveLength(1);
    expect(accepted[0].startTime).toBe('10:45');
  });

  it('maximizes Monday 10:30–12:30 bounded gap (2x45m with 15m turnaround, clean 60m on buf=0 and buf=15)', () => {
    const monday = '2026-12-14';
    const confirmedBookings = [occupied(9 * 60 + 30, 10 * 60 + 30), occupied(12 * 60 + 30, 14 * 60)];

    // Raw 5-minute Wix raster with buf=0 (Wix emits slots right up to the booking edges 10:30 and 12:30).
    const rasterBuf0 = [
      ...normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(10 * 60 + 30, 12 * 60, 30, monday)),
      ...normalizeWixAvailability('pkg-promo-45', fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 45, 45, monday)),
      ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 30, 60, monday)),
      ...normalizeWixAvailability('pkg-ultimate-90', fiveMinuteRaster(10 * 60 + 30, 11 * 60, 90, monday)),
    ];

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-promo-45',
        date: monday,
        availability: rasterBuf0,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:35', '11:35']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: monday,
        availability: rasterBuf0,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:45']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-discovery-30',
        date: monday,
        availability: rasterBuf0,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:45', '11:30']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-ultimate-90',
        date: monday,
        availability: rasterBuf0,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:45']);

    // Raw 5-minute Wix raster with timeBetweenSessions=15 (Wix itself omits slots within 15m of bookings).
    const rasterBuf15 = [
      ...normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(10 * 60 + 45, 11 * 60 + 45, 30, monday)),
      ...normalizeWixAvailability('pkg-promo-45', fiveMinuteRaster(10 * 60 + 45, 11 * 60 + 30, 45, monday)),
      ...normalizeWixAvailability('pkg-captain-60', fiveMinuteRaster(10 * 60 + 45, 11 * 60 + 15, 60, monday)),
      ...normalizeWixAvailability('pkg-ultimate-90', fiveMinuteRaster(10 * 60 + 45, 10 * 60 + 45, 90, monday)),
    ];

    // 60m must stay at 10:45 and never be falsely pushed to 10:50 by preservesAdjacentCapacity.
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: monday,
        availability: rasterBuf15,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:45']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-discovery-30',
        date: monday,
        availability: rasterBuf15,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:45', '11:30']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-promo-45',
        date: monday,
        availability: rasterBuf15,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:45']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-ultimate-90',
        date: monday,
        availability: rasterBuf15,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:45']);
  });

  it('does not wipe out duration-aligned Wix 30m/45m intervals in a bounded 10:30–12:30 gap', () => {
    const monday = '2026-12-14';
    const confirmedBookings = [occupied(9 * 60 + 30, 10 * 60 + 30), occupied(12 * 60 + 30, 14 * 60)];
    const byDuration = [
      ...normalizeWixAvailability('pkg-discovery-30', [
        slot('10:30', '11:00', monday),
        slot('11:00', '11:30', monday),
        slot('11:30', '12:00', monday),
        slot('12:00', '12:30', monday),
      ]),
      ...normalizeWixAvailability('pkg-promo-45', [slot('10:45', '11:30', monday), slot('11:30', '12:15', monday)]),
    ];

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-promo-45',
        date: monday,
        availability: byDuration,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:45']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-discovery-30',
        date: monday,
        availability: byDuration,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['11:00']);
  });

  it('uses 5-minute internal step for 2x30m inside a tight 80-minute bounded gap (10:30–11:50)', () => {
    const monday = '2026-12-14';
    const confirmedBookings = [occupied(9 * 60 + 30, 10 * 60 + 30), occupied(11 * 60 + 50, 13 * 60)];
    const availability = normalizeWixAvailability('pkg-discovery-30', fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 20, 30, monday));

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-discovery-30',
        date: monday,
        availability,
        confirmedBookings,
      }).map((c) => c.startTime)
    ).toEqual(['10:35', '11:10']);
  });

  it('splits free windows around mid-day Wix Blocked Time to avoid phantom fillers and re-anchor cleanly', () => {
    const monday = '2026-12-14';
    // 09:30–10:30 confirmed, 10:30–12:00 open, 12:00–12:30 Wix Blocked Time, 12:30–14:00 confirmed, 14:00–18:00 open.
    const bookingsWithBlock = [occupied(9 * 60 + 30, 10 * 60 + 30), occupied(12 * 60 + 30, 14 * 60)];
    const availWithBlock = [
      ...normalizeWixAvailability('pkg-discovery-30', [
        ...fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 30, 30, monday),
        ...fiveMinuteRaster(14 * 60, 17 * 60 + 30, 30, monday),
      ]),
      ...normalizeWixAvailability('pkg-promo-45', [
        ...fiveMinuteRaster(10 * 60 + 30, 11 * 60 + 15, 45, monday),
        ...fiveMinuteRaster(14 * 60, 17 * 60 + 15, 45, monday),
      ]),
      ...normalizeWixAvailability('pkg-captain-60', [
        ...fiveMinuteRaster(10 * 60 + 30, 11 * 60, 60, monday),
        ...fiveMinuteRaster(14 * 60, 17 * 60, 60, monday),
      ]),
    ];

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-promo-45',
        date: monday,
        availability: availWithBlock,
        confirmedBookings: bookingsWithBlock,
      }).map((c) => c.startTime)
    ).toEqual(['10:45', '14:15', '15:15', '16:15', '17:15']);

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: monday,
        availability: availWithBlock,
        confirmedBookings: bookingsWithBlock,
      }).map((c) => c.startTime)
    ).toEqual(['10:45', '14:15', '15:30', '16:45']);

    // Standalone mid-day Wix Blocked Time (12:00–13:00) with no confirmed bookings re-anchors cleanly at 13:00.
    const standaloneBlock = normalizeWixAvailability('pkg-captain-60', [
      ...fiveMinuteRaster(9 * 60, 11 * 60, 60, monday),
      ...fiveMinuteRaster(13 * 60, 17 * 60, 60, monday),
    ]);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        date: monday,
        availability: standaloneBlock,
        confirmedBookings: [],
      }).map((c) => c.startTime)
    ).toEqual(['09:00', '10:15', '13:00', '14:15', '15:30', '16:45']);
  });

  it('never wipes out a window when two candidates mutually eliminate each other on opposite adjacency sides', () => {
    const monday = '2026-12-14';
    // Confirmed 09:00–10:00 and 12:00–13:00. Fillers at 10:05–10:35 (before) and 11:25–11:55 (after).
    // Candidate A (10:35–11:20) preserves after (11:25–11:55) but touches before (10:35 vs 10:35).
    // Candidate B (10:40–11:25) preserves before (10:05–10:35) but touches after (11:25 vs 11:25).
    // Mutual rejection falls back to baseEligible instead of returning [].
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', [slot('10:05', '10:35', monday), slot('11:25', '11:55', monday)]),
      ...normalizeWixAvailability('pkg-promo-45', [slot('10:35', '11:20', monday), slot('10:40', '11:25', monday)]),
    ];
    const offered = filterCapacityPreservingStarts({
      selectedPackageId: 'pkg-promo-45',
      date: monday,
      availability,
      confirmedBookings: [occupied(9 * 60, 10 * 60), occupied(12 * 60, 13 * 60)],
    });
    expect(offered.map((c) => c.startTime)).toEqual(['10:35']);
  });
});
