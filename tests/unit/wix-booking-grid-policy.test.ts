import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getWixCapacityPreservingSlots: vi.fn() }));

vi.mock('@/lib/wix/availability-adapter', () => ({
  getWixCapacityPreservingSlots: mocks.getWixCapacityPreservingSlots,
}));

import { offeredWixDepartureFor } from '@/lib/wix/booking-grid-policy';

beforeEach(() => {
  mocks.getWixCapacityPreservingSlots.mockReset();
});

describe('Wix pricing departure policy', () => {
  it('prices an unconfirmed departure only when the shared capacity-preserving calendar offers it', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([
      { startTime: '12:20', available: true, isPrimeTime: false },
    ]);

    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-27T10:20:00.000Z', 'CREATED')
    ).resolves.toEqual({ flightDate: '2026-12-27', startTime: '12:20', isPrimeTime: false });
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith('2026-12-27', 'pkg-captain-60');
  });

  it('uses the signed Wix slot end time when the unconfirmed booking has native duration add-ons', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([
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
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith('2026-12-27', 'pkg-captain-60', {
      selectedTimeSlot: {
        localStartDate: '2026-12-27T12:20:00',
        localEndDate: '2026-12-27T13:50:00',
        bookable: true,
      },
    });
  });

  it('refuses an unconfirmed draft start that raw Wix capacity does not offer, without a fixed-grid fallback', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([]);

    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-27T10:20:00.000Z', 'CREATED')
    ).resolves.toBeNull();
  });

  it('fails closed when the capacity source cannot be read', async () => {
    mocks.getWixCapacityPreservingSlots.mockRejectedValue(new Error('Booking Reader unavailable'));

    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-27T10:20:00.000Z', 'CREATED')
    ).rejects.toThrow('Booking Reader unavailable');
  });

  it('prices CONFIRMED and PENDING native bookings from their Wix start without querying live availability', async () => {
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([]);

    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-26T17:30:00.000Z', 'CONFIRMED')
    ).resolves.toEqual({ flightDate: '2026-12-26', startTime: '19:30', isPrimeTime: true });
    await expect(
      offeredWixDepartureFor('pkg-captain-60', '2026-12-27T08:15:00.000Z', 'PENDING')
    ).resolves.toEqual({ flightDate: '2026-12-27', startTime: '10:15', isPrimeTime: false });
    expect(mocks.getWixCapacityPreservingSlots).not.toHaveBeenCalled();
  });
});
