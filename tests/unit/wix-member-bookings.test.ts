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
});
