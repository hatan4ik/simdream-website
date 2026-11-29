import { beforeEach, describe, expect, it, vi } from 'vitest';

const listWixAvailability = vi.hoisted(() => vi.fn());
const listConfirmedWixBookingIntervals = vi.hoisted(() => vi.fn());

vi.mock('@/lib/wix/bookings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/wix/bookings')>();
  return { ...actual, listWixAvailability };
});
vi.mock('@/lib/wix/bookings-reader', () => ({ listConfirmedWixBookingIntervals }));

import { getWixCapacityPreservingSlots } from '@/lib/wix/availability-adapter';
import { WIX_SERVICE_IDS } from '@/lib/wix/catalog';

const DATE = '2026-12-27';

function timeSlot(start: string, end: string) {
  return { localStartDate: `${DATE}T${start}:00`, localEndDate: `${DATE}T${end}:00`, bookable: true };
}

beforeEach(() => {
  listWixAvailability.mockReset();
  listConfirmedWixBookingIntervals.mockReset();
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
    expect(listConfirmedWixBookingIntervals).toHaveBeenCalledWith(DATE);
    expect(listWixAvailability).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: WIX_SERVICE_IDS['pkg-captain-60'] })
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
    listConfirmedWixBookingIntervals.mockImplementation(async (requestedDate: string) =>
      requestedDate === '2026-12-26'
        ? [
            {
              bookingId: 'previous-day-booking',
              serviceId: WIX_SERVICE_IDS['pkg-captain-60'],
              resourceId: 'simulator-resource',
              // 23:30–00:30 Israel time across the winter UTC+2 midnight.
              startDate: '2026-12-26T21:30:00.000Z',
              endDate: '2026-12-26T22:30:00.000Z',
            },
          ]
        : []
    );

    await expect(getWixCapacityPreservingSlots(DATE, 'pkg-captain-60')).resolves.toEqual([]);
    expect(listConfirmedWixBookingIntervals).toHaveBeenCalledWith('2026-12-26');
    expect(listConfirmedWixBookingIntervals).toHaveBeenCalledWith(DATE);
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

  it('uses a provider-signed native Wix interval as the selected candidate while retaining raw Wix sessions as fillers', async () => {
    listWixAvailability.mockResolvedValue({ timeSlots: [], timeZone: 'Asia/Jerusalem' });
    listConfirmedWixBookingIntervals.mockResolvedValue([]);

    const slots = await getWixCapacityPreservingSlots(DATE, 'pkg-captain-60', {
      selectedTimeSlot: timeSlot('12:20', '13:50'),
    });

    expect(slots).toEqual(
      expect.arrayContaining([expect.objectContaining({ startTime: '12:20', endTime: '13:50', durationMinutes: 90 })])
    );
  });
});
