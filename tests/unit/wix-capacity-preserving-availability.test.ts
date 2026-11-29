import { describe, expect, it } from 'vitest';
import type { WixTimeSlot } from '@/lib/wix/bookings';
import {
  filterCapacityPreservingStarts,
  normalizeWixAvailability,
  type WixCapacityInterval,
} from '@/lib/wix/capacity-preserving-availability';

const DATE = '2026-12-27';

function slot(start: string, end: string): WixTimeSlot {
  return {
    localStartDate: `${DATE}T${start}:00`,
    localEndDate: `${DATE}T${end}:00`,
    bookable: true,
  };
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
      availability,
      // True booking intervals, not availability holes. The free window is
      // 12:10–15:55, matching the owner's live-calendar exercise.
      confirmedBookings: [occupied(11 * 60, 12 * 60 + 10), occupied(15 * 60 + 55, 17 * 60)],
    });

    expect(offered.map((candidate) => candidate.startTime)).toEqual(['13:00']);
  });

  it('uses a five-minute boundary only for a real 30- or 45-minute session', () => {
    const availability = [
      ...normalizeWixAvailability('pkg-discovery-30', [slot('10:05', '10:35')]),
      ...normalizeWixAvailability('pkg-captain-60', [slot('10:05', '11:05')]),
    ];
    const confirmedBookings = [occupied(9 * 60, 10 * 60)];

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-discovery-30',
        availability,
        confirmedBookings,
      }).map((candidate) => candidate.startTime)
    ).toEqual(['10:05']);
    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        availability,
        confirmedBookings,
      })
    ).toEqual([]);
  });

  it('keeps every raw Wix departure on a day with no confirmed booking', () => {
    const availability = normalizeWixAvailability('pkg-captain-60', [slot('12:15', '13:15'), slot('12:45', '13:45')]);

    expect(
      filterCapacityPreservingStarts({
        selectedPackageId: 'pkg-captain-60',
        availability,
        confirmedBookings: [],
      }).map((candidate) => candidate.startTime)
    ).toEqual(['12:15', '12:45']);
  });
});
