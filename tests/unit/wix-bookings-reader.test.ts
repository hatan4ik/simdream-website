import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listWixAvailability } from '@/lib/wix/bookings';
import * as wixClient from '@/lib/wix/client';
import {
  createWixMockRouter,
  jsonResponse,
  makeExtendedBooking,
  stubManagedWixEnv,
} from './_support/wix-mock-harness';

const SITE_ID = '317b0c6d-6608-499a-bb3c-b1c37650e460';
const API_KEY = 'wix-bookings-read-test-key';
const CAPTAIN_SERVICE_ID = '4d52163a-1985-48cb-bf8c-92535e56e76a';

const confirmedBooking = (overrides: Parameters<typeof makeExtendedBooking>[0] = {}) =>
  makeExtendedBooking({
    id: 'booking-confirmed-1',
    serviceId: CAPTAIN_SERVICE_ID,
    startDate: '2026-07-15T07:05:00.000Z',
    endDate: '2026-07-15T08:05:00.000Z',
    contactDetails: { firstName: 'Must', lastName: 'Not Escape', email: 'private@example.test', phone: '+972555555555' },
    resource: { id: 'simulator-resource-1', name: 'Boeing 737', email: 'private-resource@example.test' },
    ...overrides,
  });

const stubReaderKey = () => {
  vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', API_KEY);
  vi.stubEnv('WIX_SITE_ID', SITE_ID);
};

afterEach(async () => {
  const { resetWixBookingsReaderAuthForTests } = await import('@/lib/wix/bookings-reader');
  resetWixBookingsReaderAuthForTests();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Wix Bookings Reader capacity projection', () => {
  it('uses Israel summer-day UTC bounds via $and, follows cursor, and projects confirmed/pending intervals without contact data', async () => {
    stubReaderKey();
    let page = 0;
    const wix = createWixMockRouter({
      extendedBookings: () =>
        ++page === 1
          ? {
              extendedBookings: [
                confirmedBooking(),
                confirmedBooking({ id: 'booking-pending-1', status: 'PENDING', startDate: '2026-07-15T09:00:00.000Z', endDate: '2026-07-15T10:00:00.000Z' }),
                confirmedBooking({ id: 'booking-created', status: 'CREATED' }),
                confirmedBooking({ id: 'booking-declined', status: 'DECLINED' }),
                confirmedBooking({ id: 'booking-waitlist', status: 'WAITING_LIST' }),
                confirmedBooking({ id: 'booking-unknown-service', serviceId: 'unknown-service' }),
                { booking: { id: 'booking-no-slot', status: 'CONFIRMED' } },
              ],
              pagingMetadata: { hasNext: true, cursors: { next: 'next-page' } },
            }
          : { extendedBookings: [confirmedBooking({ id: 'booking-canceled', status: 'CANCELED' })], pagingMetadata: { hasNext: false, cursors: { next: 'ignored-trailing-cursor' } } },
    });

    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');
    await expect(listConfirmedWixBookingIntervals('2026-07-15')).resolves.toEqual([
      { bookingId: 'booking-confirmed-1', serviceId: CAPTAIN_SERVICE_ID, resourceId: 'simulator-resource-1', startDate: '2026-07-15T07:05:00.000Z', endDate: '2026-07-15T08:05:00.000Z' },
      { bookingId: 'booking-pending-1', serviceId: CAPTAIN_SERVICE_ID, resourceId: 'simulator-resource-1', startDate: '2026-07-15T09:00:00.000Z', endDate: '2026-07-15T10:00:00.000Z' },
    ]);

    expect(wix.calls).toHaveLength(2);
    expect(wix.calls[0]?.headers).toMatchObject({ authorization: API_KEY, 'wix-site-id': SITE_ID, 'content-type': 'application/json' });
    expect(wix.bodiesFor('/extended-bookings/query')).toEqual([
      { query: { filter: { $and: [{ 'booking.startDate': { $gte: '2026-07-14T21:00:00.000Z' } }, { 'booking.startDate': { $lt: '2026-07-15T21:00:00.000Z' } }, { 'booking.status': { $ne: 'CREATED' } }] }, cursorPaging: { limit: 100 } } },
      { query: { cursorPaging: { limit: 100, cursor: 'next-page' } } },
    ]);
  });

  it.each([
    { label: 'winter-day 24h UTC bounds', includePreviousDay: false, gte: '2026-12-26T22:00:00.000Z' },
    { label: 'previous-day 48h UTC bounds', includePreviousDay: true, gte: '2026-12-25T22:00:00.000Z' },
  ])('builds Israel $label via $and', async ({ includePreviousDay, gte }) => {
    stubReaderKey();
    const wix = createWixMockRouter({ extendedBookings: { extendedBookings: [], pagingMetadata: { hasNext: false, cursors: {} } } });
    const { listConfirmedWixBookingIntervals } = await import('@/lib/wix/bookings-reader');

    await expect(listConfirmedWixBookingIntervals('2026-12-27', includePreviousDay ? { includePreviousDay: true } : undefined)).resolves.toEqual([]);
    expect(wix.bodiesFor('/extended-bookings/query')[0]).toEqual({
      query: { filter: { $and: [{ 'booking.startDate': { $gte: gte } }, { 'booking.startDate': { $lt: '2026-12-27T22:00:00.000Z' } }, { 'booking.status': { $ne: 'CREATED' } }] }, cursorPaging: { limit: 100 } },
    });
  });

  it('mints/caches managed-app OAuth2 token when API key is absent, refreshes once on 401, and fails closed without creds', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', '');
    stubManagedWixEnv();
    let tokSeq = 0;
    let bkSeq = 0;
    const wix = createWixMockRouter({
      oauthToken: () => ({ access_token: `oauth-token-${++tokSeq}`, expires_in: 14400 }),
      extendedBookings: () => {
        bkSeq += 1;
        if (bkSeq === 1) return new Response('Unauthorized', { status: 401 });
        return { extendedBookings: bkSeq === 2 ? [confirmedBooking()] : [], pagingMetadata: { hasNext: false, cursors: {} } };
      },
    });

    const { listConfirmedWixBookingIntervals, resetWixBookingsReaderAuthForTests } = await import('@/lib/wix/bookings-reader');
    await expect(listConfirmedWixBookingIntervals('2026-07-15')).resolves.toHaveLength(1);
    await expect(listConfirmedWixBookingIntervals('2026-07-16')).resolves.toEqual([]);
    expect(wix.calls).toHaveLength(5);
    expect(wix.bodiesFor('/oauth2/token')[0]).toEqual({
      grant_type: 'client_credentials', client_id: 'managed-client-id', client_secret: 'managed-client-secret', instance_id: 'managed-instance-id',
    });
    expect(wix.callsFor('/extended-bookings/query').slice(1).map((c) => c.headers.authorization)).toEqual(['oauth-token-2', 'oauth-token-2']);

    resetWixBookingsReaderAuthForTests();
    for (const k of ['WIX_BOOKINGS_READ_API_KEY', 'WIX_CLIENT_ID', 'WIX_CLIENT_SECRET', 'WIX_CLIENT_INSTANCE_ID']) vi.stubEnv(k, '');
    vi.stubEnv('WIX_SITE_ID', SITE_ID);
    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    await expect(listConfirmedWixBookingIntervals('2026-12-27')).rejects.toThrow('WIX_BOOKINGS_READ_API_KEY');
    expect(noopFetch).not.toHaveBeenCalled();
  });

  it('throws WixBookingsReaderError(502) on missing next cursor or non-JSON upstream payloads', async () => {
    stubReaderKey();
    const { listConfirmedWixBookingIntervals, queryWixExtendedBookings, WixBookingsReaderError } = await import('@/lib/wix/bookings-reader');

    createWixMockRouter({ extendedBookings: { extendedBookings: [confirmedBooking()], pagingMetadata: { hasNext: true, cursors: {} } } });
    await expect(listConfirmedWixBookingIntervals('2026-07-15')).rejects.toSatisfy((e: unknown) => e instanceof WixBookingsReaderError && e.status === 502);

    createWixMockRouter({ extendedBookings: new Response('<html>Bad Gateway</html>', { status: 200 }) });
    await expect(listConfirmedWixBookingIntervals('2026-12-27')).rejects.toSatisfy((e: unknown) => e instanceof WixBookingsReaderError && e.status === 502);

    createWixMockRouter({ extendedBookings: new Response('not-json', { status: 200 }) });
    await expect(queryWixExtendedBookings({})).rejects.toMatchObject({ status: 502 });
  });

  it('passes withEcomOrder: true on every cursor page when requested', async () => {
    stubReaderKey();
    let page = 0;
    const wix = createWixMockRouter({
      extendedBookings: () =>
        ++page === 1
          ? { extendedBookings: [{ booking: { id: 'b-1' }, order: { bookingPrice: { amount: '690' } } }], pagingMetadata: { hasNext: true, cursors: { next: 'cur-2' } } }
          : { extendedBookings: [{ booking: { id: 'b-2' }, order: { bookingPrice: { amount: '540' } } }], pagingMetadata: { hasNext: false } },
    });
    const { queryWixExtendedBookings } = await import('@/lib/wix/bookings-reader');
    const result = await queryWixExtendedBookings({ 'booking.id': { $in: ['b-1', 'b-2'] } }, 50, 2, { withEcomOrder: true });
    expect(result.extendedBookings).toHaveLength(2);
    expect(wix.bodiesFor('/extended-bookings/query')).toEqual([
      { query: { filter: { 'booking.id': { $in: ['b-1', 'b-2'] } }, cursorPaging: { limit: 50 } }, withEcomOrder: true },
      { query: { cursorPaging: { limit: 50, cursor: 'cur-2' } }, withEcomOrder: true },
    ]);
  });
});

describe('Wix availability pagination', () => {
  const TIME_SLOTS_URL = 'https://www.wixapis.com/_api/service-availability/v2/time-slots';
  const serviceId = 'd4a11b86-541e-44ed-ba41-8d11aac60004';
  const query = { serviceId, fromLocalDate: '2026-11-11T00:00:00', toLocalDate: '2026-11-12T00:00:00' };
  let wixPost: ReturnType<typeof vi.spyOn>;

  beforeEach(() => { wixPost = vi.spyOn(wixClient, 'wixPost'); });

  it('follows cursor pages with read deadline, fails closed on missing cursor (502), and stops on total deadline overrun (504)', async () => {
    wixPost
      .mockResolvedValueOnce({ timeSlots: [{ serviceId, localStartDate: '2026-11-11T10:00:00', localEndDate: '2026-11-11T11:00:00' }], timeZone: 'Asia/Jerusalem', cursorPagingMetadata: { hasNext: true, cursors: { next: 'next-page' } } })
      .mockResolvedValueOnce({ timeSlots: [{ serviceId, localStartDate: '2026-11-11T11:00:00', localEndDate: '2026-11-11T12:00:00' }], timeZone: 'Asia/Jerusalem', cursorPagingMetadata: { hasNext: false } });

    expect((await listWixAvailability(query)).timeSlots).toHaveLength(2);
    expect(wixPost).toHaveBeenNthCalledWith(1, TIME_SLOTS_URL, expect.objectContaining({ cursorPaging: { limit: 1000 } }), { timeoutMs: 8_000 });
    expect(wixPost).toHaveBeenNthCalledWith(2, TIME_SLOTS_URL, expect.objectContaining({ cursorPaging: { limit: 1000, cursor: 'next-page' } }), { timeoutMs: 8_000 });

    wixPost.mockResolvedValue({ timeSlots: [{ serviceId, localStartDate: '2026-11-11T10:00:00', localEndDate: '2026-11-11T11:00:00' }], cursorPagingMetadata: { hasNext: true } });
    await expect(listWixAvailability(query)).rejects.toMatchObject({ status: 502 });

    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    wixPost.mockReset().mockImplementation(async () => {
      now += 9_000;
      return { timeSlots: [{ serviceId, localStartDate: '2026-11-11T10:00:00', localEndDate: '2026-11-11T11:00:00' }], cursorPagingMetadata: { hasNext: true, cursors: { next: 'more' } } };
    });
    await expect(listWixAvailability(query)).rejects.toMatchObject({ status: 504 });
    expect(wixPost.mock.calls.length).toBeLessThan(20);
  });
});
