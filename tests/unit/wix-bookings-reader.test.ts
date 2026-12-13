import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listWixAvailability } from '@/lib/wix/bookings';
import * as wixClient from '@/lib/wix/client';

const BOOKING_READER_URL = 'https://www.wixapis.com/_api/bookings-reader/v2/extended-bookings/query';
const OAUTH_TOKEN_URL = 'https://www.wixapis.com/oauth2/token';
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

afterEach(async () => {
  const { resetWixBookingsReaderAuthForTests } = await import('@/lib/wix/bookings-reader');
  resetWixBookingsReaderAuthForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Wix Bookings Reader capacity projection', () => {
  it('uses Israel summer-day UTC bounds via $and, follows the cursor, and projects confirmed and pending mapped intervals without contact data', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', API_KEY);
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          extendedBookings: [
            confirmedBooking(),
            confirmedBooking({
              id: 'booking-pending-1',
              status: 'PENDING',
              startDate: '2026-07-15T09:00:00.000Z',
              endDate: '2026-07-15T10:00:00.000Z',
            }),
            confirmedBooking({ id: 'booking-created', status: 'CREATED' }),
            confirmedBooking({ id: 'booking-declined', status: 'DECLINED' }),
            confirmedBooking({ id: 'booking-waitlist', status: 'WAITING_LIST' }),
            confirmedBooking({ id: 'booking-unknown-service', bookedEntity: { slot: { serviceId: 'unknown-service' } } }),
            { booking: { id: 'booking-no-slot', status: 'CONFIRMED' } },
          ],
          pagingMetadata: { hasNext: true, cursors: { next: 'next-page' } },
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          extendedBookings: [confirmedBooking({ id: 'booking-canceled', status: 'CANCELED' })],
          pagingMetadata: { hasNext: false, cursors: { next: 'ignored-trailing-cursor' } },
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
      {
        bookingId: 'booking-pending-1',
        serviceId: CAPTAIN_SERVICE_ID,
        resourceId: 'simulator-resource-1',
        startDate: '2026-07-15T09:00:00.000Z',
        endDate: '2026-07-15T10:00:00.000Z',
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
              $and: [
                { 'booking.startDate': { $gte: '2026-07-14T21:00:00.000Z' } },
                { 'booking.startDate': { $lt: '2026-07-15T21:00:00.000Z' } },
                { 'booking.status': { $ne: 'CREATED' } },
              ],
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

  it('uses Israel winter-day UTC bounds via $and', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', API_KEY);
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ extendedBookings: [], pagingMetadata: { hasNext: false, cursors: {} } }));
    vi.stubGlobal('fetch', fetchMock);
    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await expect(listConfirmedWixBookingIntervals('2026-12-27')).resolves.toEqual([]);

    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      query: {
        filter: {
          $and: [
            { 'booking.startDate': { $gte: '2026-12-26T22:00:00.000Z' } },
            { 'booking.startDate': { $lt: '2026-12-27T22:00:00.000Z' } },
            { 'booking.status': { $ne: 'CREATED' } },
          ],
        },
        cursorPaging: { limit: 100 },
      },
    });
  });

  it('mints and caches a Wix managed-app OAuth2 token when WIX_BOOKINGS_READ_API_KEY is absent, refreshing once on 401', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ access_token: 'oauth-token-1', expires_in: 14400 }))
      .mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }))
      .mockResolvedValueOnce(Response.json({ access_token: 'oauth-token-2', expires_in: 14400 }))
      .mockResolvedValueOnce(Response.json({ extendedBookings: [confirmedBooking()], pagingMetadata: { hasNext: false, cursors: {} } }))
      .mockResolvedValueOnce(Response.json({ extendedBookings: [], pagingMetadata: { hasNext: false, cursors: {} } }));
    vi.stubGlobal('fetch', fetchMock);

    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await expect(listConfirmedWixBookingIntervals('2026-07-15')).resolves.toHaveLength(1);
    // Second call reuses the cached oauth-token-2 without hitting /oauth2/token again.
    await expect(listConfirmedWixBookingIntervals('2026-07-16')).resolves.toEqual([]);

    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      OAUTH_TOKEN_URL,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          grant_type: 'client_credentials',
          client_id: 'managed-client-id',
          client_secret: 'managed-client-secret',
          instance_id: 'managed-instance-id',
        }),
      })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      BOOKING_READER_URL,
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'oauth-token-2' }),
      })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      5,
      BOOKING_READER_URL,
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'oauth-token-2' }),
      })
    );
  });

  it('fails closed with 502 when hasNext is true without a next cursor', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', API_KEY);
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const fetchMock = vi.fn().mockResolvedValueOnce(
      Response.json({
        extendedBookings: [confirmedBooking()],
        pagingMetadata: { hasNext: true, cursors: {} },
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const { listConfirmedWixBookingIntervals, WixBookingsReaderError } = await import('@/lib/wix/bookings-reader');

    const error: unknown = await listConfirmedWixBookingIntervals('2026-07-15').catch((err: unknown) => err);
    expect(error).toBeInstanceOf(WixBookingsReaderError);
    expect((error as InstanceType<typeof WixBookingsReaderError>).status).toBe(502);
  });

  it('caches the managed-app OAuth token across subsequent capacity reads', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    vi.stubEnv('WIX_CLIENT_ID', 'managed-client-id');
    vi.stubEnv('WIX_CLIENT_SECRET', 'managed-client-secret');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', 'managed-instance-id');

    let oauthCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === OAUTH_TOKEN_URL) {
        oauthCalls += 1;
        return Response.json({ access_token: 'shared-oauth-token', expires_in: 14400 });
      }
      return Response.json({ extendedBookings: [], pagingMetadata: { hasNext: false, cursors: {} } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await listConfirmedWixBookingIntervals('2026-07-15');
    await listConfirmedWixBookingIntervals('2026-07-16');

    expect(oauthCalls).toBe(1);
  });

  it('fails closed before sending a request when neither reader key nor managed Wix app credentials are available', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    vi.stubEnv('WIX_CLIENT_ID', '');
    vi.stubEnv('WIX_CLIENT_SECRET', '');
    vi.stubEnv('WIX_CLIENT_INSTANCE_ID', '');
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await expect(listConfirmedWixBookingIntervals('2026-12-27')).rejects.toThrow('WIX_BOOKINGS_READ_API_KEY');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('merges previous-day and target-day bookings into one 48-hour range query when includePreviousDay is true', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'reader-key');
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    let sentBody: unknown;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        sentBody = JSON.parse(String(init?.body));
        return Response.json({ extendedBookings: [], pagingMetadata: { hasNext: false } });
      })
    );
    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await expect(listConfirmedWixBookingIntervals('2026-12-27', { includePreviousDay: true })).resolves.toEqual([]);
    expect(sentBody).toEqual({
      query: {
        filter: {
          $and: [
            { 'booking.startDate': { $gte: '2026-12-25T22:00:00.000Z' } },
            { 'booking.startDate': { $lt: '2026-12-27T22:00:00.000Z' } },
            { 'booking.status': { $ne: 'CREATED' } },
          ],
        },
        cursorPaging: { limit: 100 },
      },
    });
  });

  it('throws WixBookingsReaderError(502) on non-JSON or malformed upstream payloads', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'test-key');
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const {
      WixBookingsReaderError,
      listConfirmedWixBookingIntervals,
      queryWixExtendedBookings,
    } = await import('@/lib/wix/bookings-reader');

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('<html>Bad Gateway</html>', { status: 200 })));
    let caught: unknown;
    try {
      await listConfirmedWixBookingIntervals('2026-12-27');
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(WixBookingsReaderError);
    expect((caught as InstanceType<typeof WixBookingsReaderError>).status).toBe(502);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('not-json', { status: 200 })));
    await expect(queryWixExtendedBookings({})).rejects.toMatchObject({ status: 502 });
  });

  it('passes withEcomOrder: true on every cursor page when requested and omits it by default', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', API_KEY);
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const sentBodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        sentBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        if (sentBodies.length === 1) {
          return Response.json({
            extendedBookings: [{ booking: { id: 'b-1' }, order: { bookingPrice: { amount: '690' } } }],
            pagingMetadata: { hasNext: true, cursors: { next: 'cur-2' } },
          });
        }
        return Response.json({
          extendedBookings: [{ booking: { id: 'b-2' }, order: { bookingPrice: { amount: '540' } } }],
          pagingMetadata: { hasNext: false },
        });
      })
    );
    const { queryWixExtendedBookings } = await import('@/lib/wix/bookings-reader');
    const result = await queryWixExtendedBookings({ 'booking.id': { $in: ['b-1', 'b-2'] } }, 50, 2, { withEcomOrder: true });
    expect(result.extendedBookings).toHaveLength(2);
    expect(sentBodies[0]).toEqual({
      query: { filter: { 'booking.id': { $in: ['b-1', 'b-2'] } }, cursorPaging: { limit: 50 } },
      withEcomOrder: true,
    });
    expect(sentBodies[1]).toEqual({
      query: { cursorPaging: { limit: 50, cursor: 'cur-2' } },
      withEcomOrder: true,
    });
  });
});

// ---------------------------------------------------------------------------
// Wix availability pagination
// ---------------------------------------------------------------------------

describe('Wix availability pagination', () => {
  const TIME_SLOTS_URL = 'https://www.wixapis.com/_api/service-availability/v2/time-slots';
  const serviceId = 'd4a11b86-541e-44ed-ba41-8d11aac60004';
  let wixPost: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    wixPost = vi.spyOn(wixClient, 'wixPost');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('follows every documented cursor page before returning a shadow comparison input', async () => {
    wixPost
      .mockResolvedValueOnce({
        timeSlots: [{ serviceId, localStartDate: '2026-11-11T10:00:00', localEndDate: '2026-11-11T11:00:00' }],
        timeZone: 'Asia/Jerusalem',
        cursorPagingMetadata: { hasNext: true, cursors: { next: 'next-page' } },
      })
      .mockResolvedValueOnce({
        timeSlots: [{ serviceId, localStartDate: '2026-11-11T11:00:00', localEndDate: '2026-11-11T12:00:00' }],
        timeZone: 'Asia/Jerusalem',
        cursorPagingMetadata: { hasNext: false },
      });

    const result = await listWixAvailability({
      serviceId,
      fromLocalDate: '2026-11-11T00:00:00',
      toLocalDate: '2026-11-12T00:00:00',
    });

    expect(result.timeSlots).toHaveLength(2);
    expect(wixPost).toHaveBeenCalledTimes(2);
    expect(wixPost).toHaveBeenNthCalledWith(
      1,
      TIME_SLOTS_URL,
      expect.objectContaining({ cursorPaging: { limit: 1000 } }),
      { timeoutMs: 8_000 }
    );
    expect(wixPost).toHaveBeenNthCalledWith(
      2,
      TIME_SLOTS_URL,
      expect.objectContaining({ cursorPaging: { limit: 1000, cursor: 'next-page' } }),
      { timeoutMs: 8_000 }
    );
  });

  it('fails closed instead of returning a partial result when Wix omits a required next cursor', async () => {
    wixPost.mockResolvedValue({
      timeSlots: [{ serviceId, localStartDate: '2026-11-11T10:00:00', localEndDate: '2026-11-11T11:00:00' }],
      cursorPagingMetadata: { hasNext: true },
    });

    await expect(
      listWixAvailability({
        serviceId,
        fromLocalDate: '2026-11-11T00:00:00',
        toLocalDate: '2026-11-12T00:00:00',
      })
    ).rejects.toMatchObject({ status: 502 });
  });

  it('asks Wix for every page with a read deadline', async () => {
    wixPost.mockResolvedValue({ timeSlots: [], cursorPagingMetadata: { hasNext: false } });

    await listWixAvailability({ serviceId, fromLocalDate: '2026-11-11T00:00:00', toLocalDate: '2026-11-12T00:00:00' });

    expect(wixPost).toHaveBeenCalledWith(TIME_SLOTS_URL, expect.anything(), { timeoutMs: 8_000 });
  });

  it('stops following cursor pages once the whole query has taken longer than its deadline', async () => {
    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    wixPost.mockImplementation(async () => {
      now += 9_000; // each page is slow but inside its own 8 s read deadline's grace; three of them overrun 20 s
      return {
        timeSlots: [{ serviceId, localStartDate: '2026-11-11T10:00:00', localEndDate: '2026-11-11T11:00:00' }],
        cursorPagingMetadata: { hasNext: true, cursors: { next: 'more' } },
      };
    });

    await expect(
      listWixAvailability({ serviceId, fromLocalDate: '2026-11-11T00:00:00', toLocalDate: '2026-11-12T00:00:00' })
    ).rejects.toMatchObject({ status: 504 });
    expect(wixPost.mock.calls.length).toBeLessThan(20);
  });
});
