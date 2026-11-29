import { afterEach, describe, expect, it, vi } from 'vitest';

const BOOKING_READER_URL = 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query';
const SITE_ID = '317b0c6d-6608-499a-bb3c-b1c37650e460';
const API_KEY = 'wix-bookings-read-test-key';
const CAPTAIN_SERVICE_ID = '4d52163a-1985-48cb-bf8c-92535e56e76a';

function confirmedBooking(overrides: Record<string, unknown> = {}) {
  return {
    booking: {
      id: 'booking-confirmed-1',
      status: 'CONFIRMED',
      startDate: '2026-07-15T07:05:00.000Z',
      endDate: '2026-07-15T08:05:00.000Z',
      contactDetails: {
        firstName: 'Must',
        lastName: 'Not Escape',
        email: 'private@example.test',
        phone: '+972555555555',
      },
      bookedEntity: {
        slot: {
          serviceId: CAPTAIN_SERVICE_ID,
          resource: { id: 'simulator-resource-1', name: 'Boeing 737', email: 'private-resource@example.test' },
        },
      },
      ...overrides,
    },
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Wix Bookings Reader capacity projection', () => {
  it('uses Israel summer-day UTC bounds, follows the cursor, and projects only confirmed mapped intervals without contact data', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', API_KEY);
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          extendedBookings: [
            confirmedBooking(),
            confirmedBooking({ id: 'booking-created', status: 'CREATED' }),
            confirmedBooking({ id: 'booking-unknown-service', bookedEntity: { slot: { serviceId: 'unknown-service' } } }),
          ],
          pagingMetadata: { cursors: { next: 'next-page' } },
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          extendedBookings: [confirmedBooking({ id: 'booking-canceled', status: 'CANCELED' })],
          pagingMetadata: { cursors: {} },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await expect(listConfirmedWixBookingIntervals('2026-07-15')).resolves.toEqual([
      {
        bookingId: 'booking-confirmed-1',
        serviceId: CAPTAIN_SERVICE_ID,
        resourceId: 'simulator-resource-1',
        startDate: '2026-07-15T07:05:00.000Z',
        endDate: '2026-07-15T08:05:00.000Z',
      },
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      BOOKING_READER_URL,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: API_KEY,
          'wix-site-id': SITE_ID,
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          query: {
            filter: {
              'booking.startDate': { $gte: '2026-07-14T21:00:00.000Z', $lt: '2026-07-15T21:00:00.000Z' },
            },
            cursorPaging: { limit: 100 },
          },
        }),
      })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      BOOKING_READER_URL,
      expect.objectContaining({
        body: JSON.stringify({ query: { cursorPaging: { limit: 100, cursor: 'next-page' } } }),
      })
    );
  });

  it('uses Israel winter-day UTC bounds', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', API_KEY);
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ extendedBookings: [], pagingMetadata: { cursors: {} } }));
    vi.stubGlobal('fetch', fetchMock);
    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await expect(listConfirmedWixBookingIntervals('2026-12-27')).resolves.toEqual([]);

    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      query: {
        filter: {
          'booking.startDate': { $gte: '2026-12-26T22:00:00.000Z', $lt: '2026-12-27T22:00:00.000Z' },
        },
        cursorPaging: { limit: 100 },
      },
    });
  });

  it('fails closed before sending a request when the dedicated server-only reader key is unavailable', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await expect(listConfirmedWixBookingIntervals('2026-12-27')).rejects.toThrow('WIX_BOOKINGS_READ_API_KEY');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
