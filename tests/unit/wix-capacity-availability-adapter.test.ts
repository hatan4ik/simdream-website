import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const listWixAvailability = vi.hoisted(() => vi.fn());
const listConfirmedWixBookingIntervals = vi.hoisted(() => vi.fn());

vi.mock('@/lib/wix/bookings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/wix/bookings')>();
  return { ...actual, listWixAvailability };
});
vi.mock('@/lib/wix/bookings-reader', () => ({ listConfirmedWixBookingIntervals }));

import {
  computeWixMaxAvailableMinutes,
  getWixCapacityPreservingSlots,
  mergeOpenIntervals,
  resetWixAvailabilityCacheForTests,
} from '@/lib/wix/availability-adapter';
import { WIX_SERVICE_IDS } from '@/lib/wix/catalog';

const DATE = '2026-12-27';

function timeSlot(start: string, end: string) {
  return { localStartDate: `${DATE}T${start}:00`, localEndDate: `${DATE}T${end}:00`, bookable: true };
}

beforeEach(() => {
  listWixAvailability.mockReset();
  listConfirmedWixBookingIntervals.mockReset();
  resetWixAvailabilityCacheForTests();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Wix capacity-preserving adapter', () => {
  it('uses the selected package’s actual service and filters its raw starts with direct Wix booking intervals', async () => {
    listWixAvailability.mockImplementation(async ({ serviceId }: { serviceId: string }) => {
      if (serviceId === WIX_SERVICE_IDS['pkg-captain-60']) {
        return { timeSlots: [timeSlot('12:45', '13:45'), timeSlot('13:00', '14:00')], timeZone: 'Asia/Jerusalem' };
      }
      if (serviceId === WIX_SERVICE_IDS['pkg-discovery-30']) {
        return { timeSlots: [timeSlot('12:15', '12:45'), timeSlot('14:15', '14:45')], timeZone: 'Asia/Jerusalem' };
      }
      return { timeSlots: [], timeZone: 'Asia/Jerusalem' };
    });
    listConfirmedWixBookingIntervals.mockResolvedValue([
      {
        bookingId: 'prior-booking',
        serviceId: WIX_SERVICE_IDS['pkg-captain-60'],
        resourceId: 'simulator-resource',
        startDate: '2026-12-27T09:00:00.000Z',
        endDate: '2026-12-27T10:10:00.000Z',
      },
      {
        bookingId: 'next-booking',
        serviceId: WIX_SERVICE_IDS['pkg-captain-60'],
        resourceId: 'simulator-resource',
        startDate: '2026-12-27T13:55:00.000Z',
        endDate: '2026-12-27T15:00:00.000Z',
      },
    ]);

    const slots = await getWixCapacityPreservingSlots(DATE, 'pkg-captain-60');

    expect(slots.map((candidate) => candidate.startTime)).toEqual(['13:00']);
    expect(listConfirmedWixBookingIntervals).toHaveBeenCalledTimes(1);
    expect(listConfirmedWixBookingIntervals).toHaveBeenCalledWith(DATE, { includePreviousDay: true });
    // Queries only 1 representative sellable service per distinct duration (30/45/60/90/120 = 5), skipping offline 240m corporate CRM.
    expect(listWixAvailability).toHaveBeenCalledTimes(5);
    expect(listWixAvailability).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: WIX_SERVICE_IDS['pkg-captain-60'] })
    );
    expect(listWixAvailability).not.toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: WIX_SERVICE_IDS['pkg-corporate-crm'] })
    );
  });

  it('uses the Fear of Flying service rather than substituting the Captain 60 service', async () => {
    listWixAvailability.mockResolvedValue({ timeSlots: [], timeZone: 'Asia/Jerusalem' });
    listConfirmedWixBookingIntervals.mockResolvedValue([]);

    await getWixCapacityPreservingSlots(DATE, 'pkg-fear-of-flying-90');

    expect(listWixAvailability).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: WIX_SERVICE_IDS['pkg-fear-of-flying-90'] })
    );
  });

  it('carries a confirmed appointment across Israel midnight so the next-day clearance remains protected', async () => {
    listWixAvailability.mockImplementation(async ({ serviceId }: { serviceId: string }) => ({
      timeSlots:
        serviceId === WIX_SERVICE_IDS['pkg-captain-60'] ? [timeSlot('00:35', '01:35')] : [],
      timeZone: 'Asia/Jerusalem',
    }));
    listConfirmedWixBookingIntervals.mockResolvedValue([
      {
        bookingId: 'previous-day-booking',
        serviceId: WIX_SERVICE_IDS['pkg-captain-60'],
        resourceId: 'simulator-resource',
        // 23:30–00:30 Israel time across the winter UTC+2 midnight.
        startDate: '2026-12-26T21:30:00.000Z',
        endDate: '2026-12-26T22:30:00.000Z',
      },
    ]);

    await expect(getWixCapacityPreservingSlots(DATE, 'pkg-captain-60')).resolves.toEqual([]);
    expect(listConfirmedWixBookingIntervals).toHaveBeenCalledTimes(1);
    expect(listConfirmedWixBookingIntervals).toHaveBeenCalledWith(DATE, { includePreviousDay: true });
  });

  it('asks Wix for the selected native duration add-ons while leaving other service candidates unchanged', async () => {
    listWixAvailability.mockResolvedValue({ timeSlots: [], timeZone: 'Asia/Jerusalem' });
    listConfirmedWixBookingIntervals.mockResolvedValue([]);

    await getWixCapacityPreservingSlots(DATE, 'pkg-captain-60', {
      selectedAvailabilityAddOnIds: ['3f25e6d1-1c6b-4f6a-825e-10daf5603a02'],
    });

    expect(listWixAvailability).toHaveBeenCalledWith(
      expect.objectContaining({
        serviceId: WIX_SERVICE_IDS['pkg-captain-60'],
        addOnIds: ['3f25e6d1-1c6b-4f6a-825e-10daf5603a02'],
      })
    );
    for (const call of listWixAvailability.mock.calls) {
      const request = call[0] as { serviceId: string; addOnIds?: string[] };
      if (request.serviceId !== WIX_SERVICE_IDS['pkg-captain-60']) expect(request.addOnIds).toBeUndefined();
    }
  });

  it('uses a provider-signed native Wix interval when grounded in raw Wix base starts and rejects closed days', async () => {
    listWixAvailability.mockImplementation(async ({ serviceId }: { serviceId: string }) => ({
      timeSlots:
        serviceId === WIX_SERVICE_IDS['pkg-captain-60']
          ? [timeSlot('12:20', '13:20'), timeSlot('12:50', '13:50')]
          : [],
      timeZone: 'Asia/Jerusalem',
    }));
    listConfirmedWixBookingIntervals.mockResolvedValue([]);

    const slots = await getWixCapacityPreservingSlots(DATE, 'pkg-captain-60', {
      selectedTimeSlot: timeSlot('12:20', '13:50'),
    });

    expect(slots).toEqual(
      expect.arrayContaining([expect.objectContaining({ startTime: '12:20', endTime: '13:50', durationMinutes: 90 })])
    );

    // Closed day (empty Wix availability) must reject signed slots instead of inventing them.
    listWixAvailability.mockResolvedValue({ timeSlots: [], timeZone: 'Asia/Jerusalem' });
    await expect(
      getWixCapacityPreservingSlots(DATE, 'pkg-captain-60', {
        selectedTimeSlot: timeSlot('12:20', '13:50'),
      })
    ).resolves.toEqual([]);
  });

  it('reuses preloadedSelectedTimeSlots and coalesces/caches public calendar reads when useCache is enabled', async () => {
    listWixAvailability.mockResolvedValue({ timeSlots: [timeSlot('10:00', '11:00')], timeZone: 'Asia/Jerusalem' });
    listConfirmedWixBookingIntervals.mockResolvedValue([]);

    const preloaded = await getWixCapacityPreservingSlots(DATE, 'pkg-captain-60', {
      preloadedSelectedTimeSlots: [timeSlot('10:00', '11:00')],
    });
    expect(preloaded.map((s) => s.startTime)).toEqual(['10:00']);
    // 4 other duration representatives only (target service skipped).
    expect(listWixAvailability).toHaveBeenCalledTimes(4);

    listWixAvailability.mockClear();
    listConfirmedWixBookingIntervals.mockClear();

    const a = await getWixCapacityPreservingSlots(DATE, 'pkg-captain-60', { useCache: true });
    const b = await getWixCapacityPreservingSlots(DATE, 'pkg-captain-60', { useCache: true });
    const c = await getWixCapacityPreservingSlots(DATE, 'pkg-captain-60', { useCache: true });

    expect(a).toEqual(b);
    expect(c).toEqual(a);
    expect(listWixAvailability).toHaveBeenCalledTimes(5);
    expect(listConfirmedWixBookingIntervals).toHaveBeenCalledTimes(1);
  });

  it('reuses preloadedBaseSelectedTimeSlots without re-fetching base service when add-ons are selected', async () => {
    listWixAvailability.mockResolvedValue({
      timeZone: 'Asia/Jerusalem',
      timeSlots: [{ localStartDate: '2026-12-06T09:00:00', localEndDate: '2026-12-06T10:00:00', bookable: true }],
    });
    listConfirmedWixBookingIntervals.mockResolvedValue([]);

    await getWixCapacityPreservingSlots('2026-12-06', 'pkg-captain-60', {
      selectedAvailabilityAddOnIds: ['3f25e6d1-1c6b-4f6a-825e-10daf5603a02'],
      preloadedBaseSelectedTimeSlots: [
        { localStartDate: '2026-12-06T09:00:00', localEndDate: '2026-12-06T10:00:00', bookable: true },
      ],
      preloadedSelectedTimeSlots: [
        { localStartDate: '2026-12-06T09:00:00', localEndDate: '2026-12-06T10:30:00', bookable: true },
      ],
    });

    const calledServiceIds = listWixAvailability.mock.calls.map(([arg]) => arg.serviceId);
    expect(calledServiceIds).not.toContain(WIX_SERVICE_IDS['pkg-captain-60']);
  });

  it('computes exact Wix clearance without 15m close-of-day undercount and clamps to dayClose and open intervals', () => {
    // 2099-05-10 is Sunday (open 09:00-24:00, closeMinutes = 1440).
    expect(
      computeWixMaxAvailableMinutes('2099-05-10', { startMinutes: 22 * 60, endMinutes: 23 * 60, durationMinutes: 60 }, [])
    ).toBe(120);
    // Slot 10:00-11:00 with next booking at 12:15 (735m) -> 735 - 15 - 600 = 120m clearance.
    expect(
      computeWixMaxAvailableMinutes(
        '2099-05-10',
        { startMinutes: 10 * 60, endMinutes: 11 * 60, durationMinutes: 60 },
        [{ startMinutes: 12 * 60 + 15, endMinutes: 13 * 60 + 15 }]
      )
    ).toBe(120);

    // Explicit dayClose clamp
    expect(
      computeWixMaxAvailableMinutes(
        '2027-01-15',
        { startMinutes: 15 * 60, endMinutes: 16 * 60, durationMinutes: 60 },
        [],
        16 * 60 + 30
      )
    ).toBe(90);

    // Mid-day Wix Blocked Time splits contiguous open intervals and clamps clearance to 13:00
    const intervals = mergeOpenIntervals([
      { startMinutes: 10 * 60, endMinutes: 11 * 60 },
      { startMinutes: 11 * 60, endMinutes: 13 * 60 },
      { startMinutes: 15 * 60, endMinutes: 22 * 60 },
    ]);
    expect(intervals).toEqual([
      { startMinutes: 600, endMinutes: 780 },
      { startMinutes: 900, endMinutes: 1320 },
    ]);
    expect(
      computeWixMaxAvailableMinutes(
        '2026-12-27',
        { startMinutes: 11 * 60, endMinutes: 12 * 60, durationMinutes: 60 },
        [],
        22 * 60,
        intervals
      )
    ).toBe(120);
  });

  it('preserves confirmed bookings across Israel autumn DST fall-back (2026-10-25) and spring-forward (2027-03-26)', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-01T00:00:00.000Z') });

    // Fall-back (2026-10-25, clocks repeat 01:00–02:00):
    // 2026-10-24T22:45Z is 01:45 IDT (105m); 2026-10-24T23:30Z is 01:30 IST (90m -> endMinutes < startMinutes).
    // The guard must preserve the true 45m UTC duration (01:45–02:30), blocking 01:45 and 02:30 while allowing 02:45.
    const fallBackDate = '2026-10-25';
    const slotOn = (date: string, start: string, end: string) => ({
      localStartDate: `${date}T${start}:00`,
      localEndDate: `${date}T${end}:00`,
      bookable: true,
    });
    listWixAvailability.mockImplementation(async ({ serviceId }: { serviceId: string }) => ({
      timeSlots:
        serviceId === WIX_SERVICE_IDS['pkg-captain-60']
          ? [slotOn(fallBackDate, '01:45', '02:45'), slotOn(fallBackDate, '02:30', '03:30'), slotOn(fallBackDate, '02:45', '03:45')]
          : [],
      timeZone: 'Asia/Jerusalem',
    }));
    listConfirmedWixBookingIntervals.mockResolvedValue([
      {
        bookingId: 'dst-fallback-booking',
        serviceId: WIX_SERVICE_IDS['pkg-captain-60'],
        resourceId: 'simulator-resource',
        startDate: '2026-10-24T22:45:00.000Z',
        endDate: '2026-10-24T23:30:00.000Z',
      },
    ]);

    const fallBackSlots = await getWixCapacityPreservingSlots(fallBackDate, 'pkg-captain-60');
    expect(fallBackSlots.map((slot) => slot.startTime)).toEqual(['02:45']);
    expect(fallBackSlots[0]?.available).toBe(true);

    // Spring-forward (2027-03-26, 02:00 IST jumps to 03:00 IDT):
    // 2027-03-25T23:30Z is 01:30 IST (90m); 2027-03-26T00:30Z is 03:30 IDT (210m).
    // 03:30 lacks the 15m clearance after 03:30; 03:45 is preserved.
    const springForwardDate = '2027-03-26';
    listWixAvailability.mockImplementation(async ({ serviceId }: { serviceId: string }) => ({
      timeSlots:
        serviceId === WIX_SERVICE_IDS['pkg-captain-60']
          ? [slotOn(springForwardDate, '03:30', '04:30'), slotOn(springForwardDate, '03:45', '04:45')]
          : [],
      timeZone: 'Asia/Jerusalem',
    }));
    listConfirmedWixBookingIntervals.mockResolvedValue([
      {
        bookingId: 'dst-spring-forward-booking',
        serviceId: WIX_SERVICE_IDS['pkg-captain-60'],
        resourceId: 'simulator-resource',
        startDate: '2027-03-25T23:30:00.000Z',
        endDate: '2027-03-26T00:30:00.000Z',
      },
    ]);

    const springSlots = await getWixCapacityPreservingSlots(springForwardDate, 'pkg-captain-60');
    expect(springSlots.map((slot) => slot.startTime)).toEqual(['03:45']);
    expect(springSlots[0]?.available).toBe(true);
  });
});
