import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWixMockRouter, jsonResponse, makeExtendedBooking } from './_support/wix-mock-harness';

const VALID_MEMBER_TOKEN = 'wix-member-token.' + 'x'.repeat(96);
const NOW_DEC = new Date('2026-12-04T00:00:00Z');

function stubReaderEnv() {
  vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
  vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('Wix member appointment projection', () => {
  it('uses the signed-in member endpoint, spans 366 days, and safely handles malformed/cancelled events', async () => {
    const event = {
      id: 'calendar-event-123',
      scheduleName: 'Captain’s Command 60',
      status: 'CONFIRMED',
      start: { localDate: '2026-11-12T10:00:00', utcDate: '2026-11-12T08:00:00Z' },
      end: { localDate: '2026-11-12T11:00:00', utcDate: '2026-11-12T09:00:00Z' },
    };
    const farFuture = {
      id: 'calendar-event-day366',
      scheduleName: 'Ultimate Aviator 90',
      status: 'CONFIRMED',
      start: { localDate: '2027-11-10T14:00:00.000', utcDate: '2027-11-10T12:00:00Z' },
      end: { localDate: '2027-11-10T15:30:00.000', utcDate: '2027-11-10T13:30:00Z' },
    };
    let seq = 0;
    const wix = createWixMockRouter({
      fallback: () => jsonResponse({ events: [[event], [event], [farFuture]][seq++] ?? [] }),
    });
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
      expect.objectContaining({ id: 'calendar-event-day366', bookingDate: '2027-11-10', startTime: '14:00', endTime: '15:30', durationMinutes: 90 }),
    ]);
    expect(wix.calls).toHaveLength(3);
    for (const c of wix.calls) {
      expect(c.url).toContain('/calendar/v3/events/memberId/me?');
      expect(c.headers.authorization).toBe(VALID_MEMBER_TOKEN);
    }

    const cancelled = { id: 'calendar-event-cancelled', status: 'CANCELLED', start: { localDate: '2026-11-12T10:00:00' }, end: { localDate: '2026-11-12T10:30:00' } };
    let seq2 = 0;
    createWixMockRouter({ fallback: () => jsonResponse({ events: [[{ id: 'missing-start' }, cancelled], [cancelled], []][seq2++] ?? [] }) });
    await expect(listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-11-10T12:00:00Z'))).resolves.toEqual([
      expect.objectContaining({ id: 'calendar-event-cancelled', packageTitle: 'Sim Dream flight session', status: 'cancelled', durationMinutes: 30 }),
    ]);
  });

  it('merges Bookings Reader V2 records, skips CREATED drafts/unowned records, keeps rebookings, paginates cursors, and filters statuses', async () => {
    stubReaderEnv();
    const { wixServiceIdFor } = await import('@/lib/wix/catalog');
    const { listWixMemberBookings } = await import('@/lib/wix/member-bookings');
    const captain60ServiceId = wixServiceIdFor('pkg-captain-60')!;

    // 1. Merges Reader V2 with Calendar V3 dedup + skips CREATED & foreign records
    createWixMockRouter({
      extendedBookings: [
        makeExtendedBooking({ id: 'booking-confirmed-60', serviceId: captain60ServiceId, startDate: '2026-12-10T10:00:00.000Z', endDate: '2026-12-10T11:00:00.000Z', createdDate: '2026-12-04T03:00:00.000Z', contactDetails: { contactId: 'contact-1', email: 'hatan4ik@gmail.com' } }),
        makeExtendedBooking({ id: 'booking-draft-created', status: 'CREATED', startDate: '2026-12-11T10:00:00.000Z', endDate: '2026-12-11T11:00:00.000Z', contactDetails: { contactId: 'contact-1', email: 'hatan4ik@gmail.com' } }),
        makeExtendedBooking({ id: 'booking-other-user', startDate: '2026-12-12T10:00:00.000Z', endDate: '2026-12-12T11:00:00.000Z', contactDetails: { contactId: 'contact-other', email: 'other@example.com' } }),
      ],
      fallback: () => jsonResponse({ events: [{ id: 'calendar-dup-event', scheduleName: 'Dup', status: 'CONFIRMED', start: { localDate: '2026-12-10T12:00:00', utcDate: '2026-12-10T10:00:00Z' }, end: { localDate: '2026-12-10T13:00:00', utcDate: '2026-12-10T11:00:00Z' } }] }),
    });
    const merged = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, { id: 'member-1', contactId: 'contact-1', email: 'hatan4ik@gmail.com', emailVerified: true });
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ id: 'booking-confirmed-60', source: 'wix', bookingReference: 'SD-BOOKING-', packageId: 'pkg-captain-60', bookingDate: '2026-12-10', startTime: '12:00', endTime: '13:00', durationMinutes: 60, status: 'confirmed' });

    // 2. Keeps confirmed rebooking on the same slot after an earlier cancelled booking
    createWixMockRouter({
      extendedBookings: [
        makeExtendedBooking({ id: 'booking-cancelled-old', status: 'CANCELED', startDate: '2026-12-10T10:00:00.000Z', endDate: '2026-12-10T11:00:00.000Z', contactDetails: { contactId: 'c-1', email: 'hatan4ik@gmail.com' } }),
        makeExtendedBooking({ id: 'booking-confirmed-rebook', status: 'CONFIRMED', startDate: '2026-12-10T10:00:00.000Z', endDate: '2026-12-10T11:00:00.000Z', contactDetails: { contactId: 'c-1', email: 'hatan4ik@gmail.com' } }),
      ],
      fallback: () => jsonResponse({ events: [] }),
    });
    const rebooked = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, { id: 'm-1', contactId: 'c-1', email: 'hatan4ik@gmail.com', emailVerified: true });
    expect(rebooked.map((b) => [b.id, b.status])).toEqual([['booking-cancelled-old', 'cancelled'], ['booking-confirmed-rebook', 'confirmed']]);

    // 3. Excludes CREATED in query filter and follows cursor pagination past page 1
    const pagedWix = createWixMockRouter({
      extendedBookings: (c) => {
        const cursor = (c.body as { query?: { cursorPaging?: { cursor?: string } } })?.query?.cursorPaging?.cursor;
        return cursor === 'cursor-page-2'
          ? { extendedBookings: [makeExtendedBooking({ id: 'booking-page-2', startDate: '2026-12-11T10:00:00.000Z', endDate: '2026-12-11T11:00:00.000Z', contactDetails: { email: 'repeat@example.com' } })], pagingMetadata: { hasNext: false } }
          : { extendedBookings: [makeExtendedBooking({ id: 'booking-page-1', startDate: '2026-12-10T10:00:00.000Z', endDate: '2026-12-10T11:00:00.000Z', contactDetails: { email: 'repeat@example.com' } })], pagingMetadata: { hasNext: true, cursors: { next: 'cursor-page-2' } } };
      },
      fallback: () => jsonResponse({ events: [] }),
    });
    const paged = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, { id: 'm-repeat', email: 'repeat@example.com', emailVerified: true });
    expect(paged.map((b) => b.id)).toEqual(['booking-page-1', 'booking-page-2']);
    const firstFilter = (pagedWix.callsFor('/extended-bookings/query')[0]?.body as { query?: { filter?: { $and?: unknown[] } } })?.query?.filter?.$and;
    expect(firstFilter).toContainEqual({ 'booking.status': { $ne: 'CREATED' } });

    // 4. Maps PENDING -> pending, CONFIRMED -> confirmed, and excludes WAITING_LIST/CREATED/unknown
    const mk = (id: string, status: string, h: string) =>
      makeExtendedBooking({ id, status, startDate: `2026-12-12T${h}:00:00.000Z`, endDate: `2026-12-12T${String(Number(h) + 1).padStart(2, '0')}:00:00.000Z`, contactDetails: { email: 'pilot@example.com' } });
    createWixMockRouter({
      extendedBookings: [mk('b-pending', 'PENDING', '09'), mk('b-waitlist', 'WAITING_LIST', '11'), mk('b-created', 'CREATED', '13'), mk('b-unknown', 'MYSTERY_STATE', '15'), mk('b-confirmed', 'CONFIRMED', '17')],
      fallback: () => jsonResponse({ events: [] }),
    });
    const filtered = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, { id: 'm-1', email: 'pilot@example.com', emailVerified: true });
    expect(filtered.map((b) => [b.id, b.status])).toEqual([['b-pending', 'pending'], ['b-confirmed', 'confirmed']]);
  });

  it('extracts contactId in readWixMemberProfile when present and omits it when absent', async () => {
    const { readWixMemberProfile } = await import('@/lib/wix/member-profile');
    expect(readWixMemberProfile({ _id: 'member-1', contactId: 'contact-99', loginEmail: 'hatan4ik@gmail.com', loginEmailVerified: true }))
      .toMatchObject({ id: 'member-1', contactId: 'contact-99', email: 'hatan4ik@gmail.com', emailVerified: true });
    expect(readWixMemberProfile({ _id: 'member-2', loginEmail: 'pilot@example.com', loginEmailVerified: true })).not.toHaveProperty('contactId');
  });

  it('GET /api/my-bookings throttles burst requests and sets private, no-store on errors', async () => {
    const { resetInMemoryRateLimitsForTests } = await import('@/lib/security/rate-limit');
    resetInMemoryRateLimitsForTests();
    const { GET } = await import('@/app/api/my-bookings/route');
    const headers = { 'x-forwarded-for': '203.0.113.55' };

    const first = await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }));
    expect(first.status).toBe(401);
    expect(first.headers.get('cache-control')).toBe('private, no-store');

    for (let i = 1; i < 30; i += 1) expect((await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }))).status).toBe(401);
    const throttled = await GET(new Request('https://simdream.co.il/api/my-bookings', { headers }));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('no-store');
  });
});
