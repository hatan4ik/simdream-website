import { afterEach, describe, expect, it, vi } from 'vitest';

const VALID_MEMBER_TOKEN = 'wix-member-token.' + 'x'.repeat(96);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Wix member appointment projection', () => {
  it('uses the signed-in member endpoint and exposes timing without fabricating payment data', async () => {
    const event = {
      id: 'calendar-event-123',
      scheduleName: 'Captain’s Command 60',
      status: 'CONFIRMED',
      start: { localDate: '2026-11-12T10:00:00', utcDate: '2026-11-12T08:00:00Z' },
      end: { localDate: '2026-11-12T11:00:00', utcDate: '2026-11-12T09:00:00Z' },
    };
    const farFutureEvent = {
      id: 'calendar-event-day366',
      scheduleName: 'Ultimate Aviator 90',
      status: 'CONFIRMED',
      start: { localDate: '2027-11-10T14:00:00.000', utcDate: '2027-11-10T12:00:00Z' },
      end: { localDate: '2027-11-10T15:30:00.000', utcDate: '2027-11-10T13:30:00Z' },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ events: [event] }))
      .mockResolvedValueOnce(Response.json({ events: [event] }))
      .mockResolvedValueOnce(Response.json({ events: [farFutureEvent] }));
    vi.stubGlobal('fetch', fetchMock);
    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');

    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-11-10T12:00:00Z'));

    expect(bookings).toEqual([
      expect.objectContaining({
        id: 'calendar-event-123',
        source: 'wix',
        bookingReference: 'SD-CALENDAR',
        pilotName: 'Sim Dream member',
        packageTitle: 'Captain’s Command 60',
        bookingDate: '2026-11-12',
        startTime: '10:00',
        endTime: '11:00',
        durationMinutes: 60,
        status: 'confirmed',
        paymentStatus: 'pending',
        paymentMethod: 'desk',
        totalIls: 0,
      }),
      expect.objectContaining({
        id: 'calendar-event-day366',
        bookingDate: '2027-11-10',
        startTime: '14:00',
        endTime: '15:30',
        durationMinutes: 90,
      }),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [url, options] of fetchMock.mock.calls) {
      expect(String(url)).toContain('/calendar/v3/events/memberId/me?');
      expect(options).toMatchObject({ headers: { Authorization: VALID_MEMBER_TOKEN } });
    }
  });

  it('skips malformed events and safely projects a cancelled event without a title', async () => {
    const event = {
      id: 'calendar-event-cancelled',
      status: 'CANCELLED',
      start: { localDate: '2026-11-12T10:00:00' },
      end: { localDate: '2026-11-12T10:30:00' },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ events: [{ id: 'missing-start' }, event] }))
      .mockResolvedValueOnce(Response.json({ events: [event] }))
      .mockResolvedValueOnce(Response.json({ events: [] }));
    vi.stubGlobal('fetch', fetchMock);
    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');

    await expect(listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-11-10T12:00:00Z'))).resolves.toEqual([
      expect.objectContaining({
        id: 'calendar-event-cancelled',
        packageTitle: 'Sim Dream flight session',
        status: 'cancelled',
        durationMinutes: 30,
      }),
    ]);
  });

  it('merges Wix Bookings Reader V2 bookings for verified members when Calendar V3 is empty, skipping CREATED drafts and unowned records', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');

    const { wixServiceIdFor } = await import('@/lib/wix/catalog');
    const captain60ServiceId = wixServiceIdFor('pkg-captain-60')!;
    const confirmedBooking = {
      booking: {
        id: 'booking-confirmed-60',
        status: 'CONFIRMED',
        startDate: '2026-12-10T10:00:00.000Z',
        endDate: '2026-12-10T11:00:00.000Z',
        createdDate: '2026-12-04T03:00:00.000Z',
        contactDetails: { contactId: 'contact-1', email: 'hatan4ik@gmail.com' },
        bookedEntity: {
          title: 'Captain’s Command 60',
          slot: { serviceId: captain60ServiceId },
        },
      },
    };
    const unpaidDraft = {
      booking: {
        id: 'booking-draft-created',
        status: 'CREATED',
        startDate: '2026-12-11T10:00:00.000Z',
        endDate: '2026-12-11T11:00:00.000Z',
        contactDetails: { contactId: 'contact-1', email: 'hatan4ik@gmail.com' },
      },
    };
    const foreignBooking = {
      booking: {
        id: 'booking-other-user',
        status: 'CONFIRMED',
        startDate: '2026-12-12T10:00:00.000Z',
        endDate: '2026-12-12T11:00:00.000Z',
        contactDetails: { contactId: 'contact-other', email: 'other@example.com' },
      },
    };
    const matchingCalendarDuplicate = {
      id: 'calendar-dup-event',
      scheduleName: 'Duplicate Calendar Event',
      status: 'CONFIRMED',
      start: { localDate: '2026-12-10T12:00:00', utcDate: '2026-12-10T10:00:00Z' },
      end: { localDate: '2026-12-10T13:00:00', utcDate: '2026-12-10T11:00:00Z' },
    };

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/bookings-reader/v2/extended-bookings/query')) {
        return Promise.resolve(
          Response.json({ extendedBookings: [confirmedBooking, unpaidDraft, foreignBooking] })
        );
      }
      return Promise.resolve(Response.json({ events: [matchingCalendarDuplicate] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-12-04T00:00:00Z'), {
      id: 'member-1',
      contactId: 'contact-1',
      email: 'hatan4ik@gmail.com',
      emailVerified: true,
    });

    expect(bookings).toHaveLength(1);
    expect(bookings[0]).toMatchObject({
      id: 'booking-confirmed-60',
      source: 'wix',
      bookingReference: 'SD-BOOKING-',
      pilotName: 'Sim Dream member',
      packageId: 'pkg-captain-60',
      bookingDate: '2026-12-10',
      startTime: '12:00',
      endTime: '13:00',
      durationMinutes: 60,
      status: 'confirmed',
    });
    vi.unstubAllEnvs();
  });

  it('extracts contactId in readWixMemberProfile when present and omits it when absent', async () => {
    const { readWixMemberProfile } = await import('@/lib/wix/member-profile');
    expect(
      readWixMemberProfile({
        _id: 'member-1',
        contactId: 'contact-99',
        loginEmail: 'hatan4ik@gmail.com',
        loginEmailVerified: true,
      })
    ).toMatchObject({ id: 'member-1', contactId: 'contact-99', email: 'hatan4ik@gmail.com', emailVerified: true });

    const withoutContact = readWixMemberProfile({
      _id: 'member-2',
      loginEmail: 'pilot@example.com',
      loginEmailVerified: true,
    });
    expect(withoutContact).not.toHaveProperty('contactId');
  });

  it('keeps a confirmed rebooking on the same slot even when an earlier cancelled booking precedes it', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');

    const cancelledOld = {
      booking: {
        id: 'booking-cancelled-old',
        status: 'CANCELED',
        startDate: '2026-12-10T10:00:00.000Z',
        endDate: '2026-12-10T11:00:00.000Z',
        contactDetails: { contactId: 'c-1', email: 'hatan4ik@gmail.com' },
      },
    };
    const confirmedRebook = {
      booking: {
        id: 'booking-confirmed-rebook',
        status: 'CONFIRMED',
        startDate: '2026-12-10T10:00:00.000Z',
        endDate: '2026-12-10T11:00:00.000Z',
        contactDetails: { contactId: 'c-1', email: 'hatan4ik@gmail.com' },
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        if (String(input).includes('/bookings-reader/v2/extended-bookings/query')) {
          return Promise.resolve(Response.json({ extendedBookings: [cancelledOld, confirmedRebook] }));
        }
        return Promise.resolve(Response.json({ events: [] }));
      })
    );

    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-12-04T00:00:00Z'), {
      id: 'm-1',
      contactId: 'c-1',
      email: 'hatan4ik@gmail.com',
      emailVerified: true,
    });

    expect(bookings.map((b) => [b.id, b.status])).toEqual([
      ['booking-cancelled-old', 'cancelled'],
      ['booking-confirmed-rebook', 'confirmed'],
    ]);
    vi.unstubAllEnvs();
  });

  it('excludes CREATED drafts in Wix Bookings Reader filter and follows cursor pagination past page 1', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');

    const page1Booking = {
      booking: {
        id: 'booking-page-1',
        status: 'CONFIRMED',
        startDate: '2026-12-10T10:00:00.000Z',
        endDate: '2026-12-10T11:00:00.000Z',
        contactDetails: { email: 'repeat@example.com' },
      },
    };
    const page2Booking = {
      booking: {
        id: 'booking-page-2',
        status: 'CONFIRMED',
        startDate: '2026-12-11T10:00:00.000Z',
        endDate: '2026-12-11T11:00:00.000Z',
        contactDetails: { email: 'repeat@example.com' },
      },
    };

    const requestBodies: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes('/bookings-reader/v2/extended-bookings/query')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as {
            query?: { filter?: unknown; cursorPaging?: { cursor?: string } };
          };
          requestBodies.push(body);
          if (body.query?.cursorPaging?.cursor === 'cursor-page-2') {
            return Promise.resolve(
              Response.json({ extendedBookings: [page2Booking], pagingMetadata: { hasNext: false } })
            );
          }
          return Promise.resolve(
            Response.json({
              extendedBookings: [page1Booking],
              pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } },
            })
          );
        }
        return Promise.resolve(Response.json({ events: [] }));
      })
    );

    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-12-04T00:00:00Z'), {
      id: 'm-repeat',
      email: 'repeat@example.com',
      emailVerified: true,
    });

    expect(bookings.map((b) => b.id)).toEqual(['booking-page-1', 'booking-page-2']);
    const firstQuery = requestBodies[0] as { query?: { filter?: { $and?: unknown[] } } };
    expect(firstQuery.query?.filter?.$and).toContainEqual({ 'booking.status': { $ne: 'CREATED' } });
    vi.unstubAllEnvs();
  });

  it('maps PENDING bookings to pending and excludes WAITING_LIST and unknown statuses', async () => {
    vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
    vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');

    const makeBooking = (id: string, status: string, hour: string) => ({
      booking: {
        id,
        status,
        startDate: `2026-12-12T${hour}:00:00.000Z`,
        endDate: `2026-12-12T${String(Number(hour) + 1).padStart(2, '0')}:00:00.000Z`,
        contactDetails: { email: 'pilot@example.com' },
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        if (String(input).includes('/bookings-reader/v2/extended-bookings/query')) {
          return Promise.resolve(
            Response.json({
              extendedBookings: [
                makeBooking('b-pending', 'PENDING', '09'),
                makeBooking('b-waitlist', 'WAITING_LIST', '11'),
                makeBooking('b-created', 'CREATED', '13'),
                makeBooking('b-unknown', 'MYSTERY_STATE', '15'),
                makeBooking('b-confirmed', 'CONFIRMED', '17'),
              ],
            })
          );
        }
        return Promise.resolve(Response.json({ events: [] }));
      })
    );

    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-12-04T00:00:00Z'), {
      id: 'm-1',
      email: 'pilot@example.com',
      emailVerified: true,
    });
    expect(bookings.map((b) => [b.id, b.status])).toEqual([
      ['b-pending', 'pending'],
      ['b-confirmed', 'confirmed'],
    ]);
    vi.unstubAllEnvs();
  });

  it('GET /api/my-bookings throttles burst requests and sets private, no-store on errors', async () => {
    const { resetInMemoryRateLimitsForTests } = await import('@/lib/security/rate-limit');
    resetInMemoryRateLimitsForTests();
    const { GET } = await import('@/app/api/my-bookings/route');
    const headers = { 'x-forwarded-for': '203.0.113.55' };

    const first = await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }));
    expect(first.status).toBe(401);
    expect(first.headers.get('cache-control')).toBe('private, no-store');

    for (let i = 1; i < 30; i += 1) {
      expect((await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }))).status).toBe(401);
    }
    const throttled = await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('no-store');
  });
});
