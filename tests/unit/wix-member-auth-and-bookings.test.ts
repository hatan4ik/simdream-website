import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as myBookingsGet } from '@/app/api/my-bookings/route';
import { AuthProvider, useAuth } from '@/lib/auth/auth-context';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { wixServiceIdFor } from '@/lib/wix/catalog';
import {
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  resetManagedWixAppAuthForTests,
  WixManagedAppAuthError,
} from '@/lib/wix/managed-app-auth';
import { getWixMemberIdentity, WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';
import { listWixMemberBookings } from '@/lib/wix/member-bookings';
import {
  completeWixMemberCallback,
  resetWixMemberCallbackForTests,
  safeWixCallbackReturnPath,
  type WixMemberCallbackClient,
  type WixMemberCallbackDeps,
} from '@/lib/wix/member-callback-return';
import * as memberClient from '@/lib/wix/member-client';
import * as memberClientConfig from '@/lib/wix/member-client-config';
import { readWixMemberProfile } from '@/lib/wix/member-profile';
import { createWixMockRouter, jsonResponse, makeExtendedBooking, makeFakeBrowser, MANAGED_WIX_TEST_ENV } from './_support/wix-mock-harness';

const VALID_MEMBER_TOKEN = 'wix-member-token.' + 'x'.repeat(96);
const NOW_DEC = new Date('2026-12-04T00:00:00Z');

function stubReaderEnv() {
  vi.stubEnv('WIX_BOOKINGS_READ_API_KEY', 'wix-read-key-test');
  vi.stubEnv('WIX_SITE_ID', '317b0c6d-6608-499a-bb3c-b1c37650e460');
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('Wix member identity verification', () => {
  it('verifies the caller with Wix, rejects malformed tokens without fetching, and handles Google/email-less members', async () => {
    const wix = createWixMockRouter({
      membersMy: { member: { id: 'wix-member-123', loginEmail: 'captain@example.test', loginEmailVerified: true, profile: { firstName: 'Captain', lastName: 'Test' } } },
    });

    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toEqual({
      id: 'wix-member-123', email: 'captain@example.test', emailVerified: true, fullName: 'Captain Test', provider: 'wix',
    });
    expect(wix.calls[0]?.url).toBe('https://www.wixapis.com/members/v1/members/my?fieldSet=FULL');
    expect(wix.calls[0]?.headers.authorization).toBe(VALID_MEMBER_TOKEN);

    const noopFetch = vi.fn();
    vi.stubGlobal('fetch', noopFetch);
    await expect(getWixMemberIdentity('forged.jwt.token')).resolves.toBeNull();
    expect(noopFetch).not.toHaveBeenCalled();

    createWixMockRouter({
      membersMy: { member: { _id: 'wix-google-123', loginEmailVerified: true, profile: { nickname: 'Google Captain' }, contact: { emails: ['captain@gmail.example'] } } },
    });
    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toEqual({
      id: 'wix-google-123', email: 'captain@gmail.example', emailVerified: false, fullName: 'Google Captain', provider: 'wix',
    });
  });

  it('fails closed on 401/403, throws WixMemberAuthUnavailableError on 503/429/timeout, and maps GET /api/my-bookings statuses without leaking details', async () => {
    for (const status of [401, 403]) {
      createWixMockRouter({ membersMy: new Response(null, { status }) });
      await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toBeNull();
    }
    for (const handle of [
      () => new Response(null, { status: 503 }),
      () => new Response(null, { status: 429 }),
      () => { throw new DOMException('timeout', 'TimeoutError'); },
    ]) {
      createWixMockRouter({ membersMy: handle });
      await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).rejects.toBeInstanceOf(WixMemberAuthUnavailableError);
    }

    resetInMemoryRateLimitsForTests();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const makeReq = (ip: string) => new Request('https://simdream.co.il/api/my-bookings', { headers: { authorization: `Bearer ${VALID_MEMBER_TOKEN}`, 'x-forwarded-for': ip } });

    createWixMockRouter({ membersMy: new Response(null, { status: 401 }) });
    const unauth = await myBookingsGet(makeReq('203.0.113.88'));
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('cache-control')).toBe('private, no-store');

    for (const handle of [() => new Response(null, { status: 503 }), () => { throw new DOMException('timeout', 'TimeoutError'); }]) {
      createWixMockRouter({ membersMy: handle });
      const res = await myBookingsGet(makeReq('203.0.113.88'));
      expect(res.status).toBe(503);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(await res.json()).toEqual({ error: 'Booking data is temporarily unavailable.' });
    }

    // Email-less authenticated member -> 403 emailNotConfirmed; TypeError -> 503 logging only error.name
    createWixMockRouter({ membersMy: { member: { _id: 'wix-no-email-1', profile: { nickname: 'Phone Only Pilot' } } } });
    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toEqual({ id: 'wix-no-email-1', email: '', emailVerified: false, fullName: 'Phone Only Pilot', provider: 'wix' });

    const forbidden = await myBookingsGet(makeReq('203.0.113.89'));
    expect(forbidden.status).toBe(403);
    expect(forbidden.headers.get('cache-control')).toBe('private, no-store');
    expect(await forbidden.json()).toEqual({ error: 'Confirm your email address to access member purchases.', code: 'emailNotConfirmed' });

    createWixMockRouter({ membersMy: () => { throw new TypeError('sensitive-token-leak-details'); } });
    expect((await myBookingsGet(makeReq('203.0.113.89'))).status).toBe(503);
    expect(errorSpy).toHaveBeenCalledWith('My booking lookup failed', 'WixMemberAuthUnavailableError');
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('sensitive-token-leak-details');
  });

  it('#16: AuthProvider logout clears sessionStorage on pagehide and on hung remote logout timeout', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { store, listeners, window: fakeWindow } = makeFakeBrowser({
      simdream_wix_member_tokens: JSON.stringify({ accessToken: { value: 'tok', expiresAt: 9_999_999_999 }, refreshToken: { value: 'ref', role: 'member' } }),
      simdream_wix_member_oauth_data: '{"state":"s1"}',
    });
    vi.stubGlobal('window', fakeWindow);

    vi.spyOn(memberClientConfig, 'isWixBrowserClientConfigured').mockReturnValue(true);
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession');
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    let markLogoutCalled!: () => void;
    const logoutCalled = new Promise<void>((resolve) => { markLogoutCalled = resolve; });
    const logoutMock = vi.fn(() => {
      markLogoutCalled();
      return new Promise(() => {});
    });
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({ auth: { loggedIn: () => true, setTokens: vi.fn(), logout: logoutMock } } as never);

    let capturedLogout!: () => void;
    function Probe() { capturedLogout = useAuth().logout; return null; }
    renderToStaticMarkup(React.createElement(AuthProvider, null, React.createElement(Probe)));

    capturedLogout();
    expect(listeners.get('pagehide')?.size).toBe(1);
    for (const fn of listeners.get('pagehide') ?? []) fn();
    expect(store.has('simdream_wix_member_tokens')).toBe(false);
    expect(store.has('simdream_wix_member_oauth_data')).toBe(false);

    // Wait for dynamic import('@/lib/wix/member-client') inside AuthProvider.logout to invoke
    // client.auth.logout() — the 3s timeout is armed synchronously right beside it in Promise.race.
    await logoutCalled;
    expect(logoutMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3_100);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(fakeWindow.location.assign).not.toHaveBeenCalled();
  });
});

describe('Wix member profile projection', () => {
  it.each([
    [
      'Google-linked contact fallback email stays unverified',
      { _id: 'wix-google-member', loginEmailVerified: true, profile: { nickname: 'Google Captain' }, contact: { emails: ['captain@gmail.example'], phones: ['+972501234567'] }, _createdDate: '2026-11-06T10:00:00.000Z' },
      { id: 'wix-google-member', email: 'captain@gmail.example', emailVerified: false, fullName: 'Google Captain', phone: '+972501234567', createdAt: '2026-11-06T10:00:00.000Z' },
    ],
    [
      'member ID without email stays authenticated',
      { _id: 'wix-member-without-email', profile: { nickname: 'Captain' } },
      { id: 'wix-member-without-email', email: undefined, emailVerified: false, fullName: 'Captain', phone: undefined, createdAt: undefined },
    ],
    [
      'prefers loginEmail and uses contact data for display profile',
      { _id: ' ', id: 'wix-member-by-id', loginEmail: '  captain@example.test  ', loginEmailVerified: false, contact: { emails: ['backup@example.test'], phones: [' ', '+972501234567'], firstName: '  Ada ', lastName: ' Lovelace  ' }, createdDate: new Date('2026-11-06T11:00:00.000Z') },
      { id: 'wix-member-by-id', email: 'captain@example.test', emailVerified: false, fullName: 'Ada Lovelace', phone: '+972501234567', createdAt: '2026-11-06T11:00:00.000Z' },
    ],
    [
      'ignores malformed optional fields and invalid dates',
      { _id: 'wix-member-with-unusable-details', loginEmail: ' ', profile: { nickname: ' ' }, contact: { emails: [null, 42], phones: 'not-an-array', firstName: ' ', lastName: ' ' }, _createdDate: new Date('not a date'), createdDate: 42 },
      { id: 'wix-member-with-unusable-details', email: undefined, emailVerified: false, fullName: undefined, phone: undefined, createdAt: undefined },
    ],
    [
      'marks emailVerified true only when loginEmail is present and verified',
      { _id: 'wix-member-login-email', loginEmail: 'login@example.test', loginEmailVerified: true, contact: { emails: ['contact-only@example.test'] } },
      { id: 'wix-member-login-email', email: 'login@example.test', emailVerified: true, fullName: undefined, phone: undefined, createdAt: undefined },
    ],
    ['rejects payload without member ID', { loginEmail: 'captain@example.test' }, null],
    ['rejects null payload', null, null],
  ])('%s', (_label, input, expected) => {
    expect(readWixMemberProfile(input)).toEqual(expected);
  });

  it('extracts contactId in readWixMemberProfile when present and omits it when absent', () => {
    expect(readWixMemberProfile({ _id: 'member-1', contactId: 'contact-99', loginEmail: 'hatan4ik@gmail.com', loginEmailVerified: true }))
      .toMatchObject({ id: 'member-1', contactId: 'contact-99', email: 'hatan4ik@gmail.com', emailVerified: true });
    expect(readWixMemberProfile({ _id: 'member-2', loginEmail: 'pilot@example.com', loginEmailVerified: true })).not.toHaveProperty('contactId');
  });
});

describe('managed-app-auth', () => {
  beforeEach(resetManagedWixAppAuthForTests);

  it('caches tokens, ignores stale writes after invalidation, and wraps malformed JSON', async () => {
    const creds = { clientId: 'cid', clientSecret: 'csec', instanceId: 'iid' };
    let resolveFirst!: (res: Response) => void;
    const firstPromise = new Promise<Response>((r) => { resolveFirst = r; });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce(jsonResponse({ access_token: 'fresh-token', expires_in: 3600 }))
      .mockResolvedValueOnce(new Response('not-json', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const p1 = getManagedWixAppToken(creds);
    invalidateManagedWixAppToken();
    expect(await getManagedWixAppToken(creds)).toBe('fresh-token');

    resolveFirst(jsonResponse({ access_token: 'revoked-token', expires_in: 3600 }));
    await p1;
    expect(await getManagedWixAppToken(creds)).toBe('fresh-token');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    invalidateManagedWixAppToken();
    await expect(getManagedWixAppToken(creds)).rejects.toBeInstanceOf(WixManagedAppAuthError);
  });
});

describe('Wix member appointment projection & /api/my-bookings throttling', () => {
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

    const bookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, new Date('2026-11-10T12:00:00Z'));
    expect(bookings).toEqual([
      expect.objectContaining({
        id: 'calendar-event-123', source: 'wix', bookingReference: 'SD-CALENDAR', pilotName: 'Sim Dream member',
        packageTitle: 'Captain’s Command 60', bookingDate: '2026-11-12', startTime: '10:00', endTime: '11:00',
        durationMinutes: 60, status: 'confirmed', paymentStatus: 'pending', paymentMethod: 'desk', totalIls: 0,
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
    const captain60ServiceId = wixServiceIdFor('pkg-captain-60')!;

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

    createWixMockRouter({
      extendedBookings: [
        makeExtendedBooking({ id: 'booking-cancelled-old', status: 'CANCELED', startDate: '2026-12-10T10:00:00.000Z', endDate: '2026-12-10T11:00:00.000Z', contactDetails: { contactId: 'c-1', email: 'hatan4ik@gmail.com' } }),
        makeExtendedBooking({ id: 'booking-confirmed-rebook', status: 'CONFIRMED', startDate: '2026-12-10T10:00:00.000Z', endDate: '2026-12-10T11:00:00.000Z', contactDetails: { contactId: 'c-1', email: 'hatan4ik@gmail.com' } }),
      ],
      fallback: () => jsonResponse({ events: [] }),
    });
    const rebooked = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, { id: 'm-1', contactId: 'c-1', email: 'hatan4ik@gmail.com', emailVerified: true });
    expect(rebooked.map((b) => [b.id, b.status])).toEqual([['booking-cancelled-old', 'cancelled'], ['booking-confirmed-rebook', 'confirmed']]);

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

    const mk = (id: string, status: string, h: string) =>
      makeExtendedBooking({ id, status, startDate: `2026-12-12T${h}:00:00.000Z`, endDate: `2026-12-12T${String(Number(h) + 1).padStart(2, '0')}:00:00.000Z`, contactDetails: { email: 'pilot@example.com' } });
    createWixMockRouter({
      extendedBookings: [mk('b-pending', 'PENDING', '09'), mk('b-waitlist', 'WAITING_LIST', '11'), mk('b-created', 'CREATED', '13'), mk('b-unknown', 'MYSTERY_STATE', '15'), mk('b-confirmed', 'CONFIRMED', '17')],
      fallback: () => jsonResponse({ events: [] }),
    });
    const filtered = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, { id: 'm-1', email: 'pilot@example.com', emailVerified: true });
    expect(filtered.map((b) => [b.id, b.status])).toEqual([['b-pending', 'pending'], ['b-confirmed', 'confirmed']]);
  });

  it('GET /api/my-bookings throttles burst requests and sets private, no-store on errors', async () => {
    resetInMemoryRateLimitsForTests();
    const headers = { 'x-forwarded-for': '203.0.113.55' };

    const first = await myBookingsGet(new Request('https://simdream.co.il/api/my-bookings', { headers }));
    expect(first.status).toBe(401);
    expect(first.headers.get('cache-control')).toBe('private, no-store');

    for (let i = 1; i < 30; i += 1) expect((await myBookingsGet(new Request('https://simdream.co.il/api/my-bookings', { headers }))).status).toBe(401);
    const throttled = await myBookingsGet(new Request('https://simdream.co.il/api/my-bookings', { headers }));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('no-store');
  });

  it('degrades gracefully on reader auth warm-up or partial filter failure, skips reader for unverified members, and fails closed 503 on double outage', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const calEvent = {
      id: 'cal-fallback-1', scheduleName: 'Captain 60', status: 'CONFIRMED',
      start: { localDate: '2026-12-15T10:00:00', utcDate: '2026-12-15T08:00:00Z' },
      end: { localDate: '2026-12-15T11:00:00', utcDate: '2026-12-15T09:00:00Z' },
    };

    // (a) warmBookingsReaderAuth() throws (managed-app OAuth 500) while Calendar V3 succeeds
    resetManagedWixAppAuthForTests();
    for (const [k, v] of Object.entries(MANAGED_WIX_TEST_ENV)) vi.stubEnv(k, v);
    let calSeq = 0;
    createWixMockRouter({
      oauthToken: jsonResponse({ error: 'oauth down' }, 500),
      fallback: () => jsonResponse({ events: [[calEvent], [], []][calSeq++] ?? [] }),
    });
    const afterWarmupFail = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, {
      id: 'm-1', contactId: 'c-1', email: 'pilot@example.com', emailVerified: true,
    });
    expect(afterWarmupFail.map((b) => b.id)).toEqual(['cal-fallback-1']);
    expect(warnSpy).toHaveBeenCalledWith('Wix member bookings reader auth warm-up failed', 'WixBookingsReaderError');

    // (b) One Bookings Reader filter fails in Promise.allSettled while another succeeds
    vi.unstubAllEnvs();
    stubReaderEnv();
    let readerCall = 0;
    createWixMockRouter({
      extendedBookings: () =>
        readerCall++ === 0
          ? jsonResponse({ error: 'filter timeout' }, 500)
          : { extendedBookings: [makeExtendedBooking({ id: 'booking-partial-ok', startDate: '2026-12-16T10:00:00.000Z', endDate: '2026-12-16T11:00:00.000Z', contactDetails: { contactId: 'c-1', email: 'pilot@example.com' } })] },
      fallback: () => jsonResponse({ error: 'calendar down' }, 500),
    });
    const partial = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, {
      id: 'm-1', contactId: 'c-1', email: 'pilot@example.com', emailVerified: true,
    });
    expect(partial.map((b) => b.id)).toEqual(['booking-partial-ok']);
    expect(warnSpy).toHaveBeenCalledWith('Wix member bookings reader filter failed', expect.any(String));

    // (c) Calendar V3 HTTP 500 AND Bookings Reader failing/unconfigured -> GET /api/my-bookings returns 503 + private, no-store
    vi.unstubAllEnvs();
    resetInMemoryRateLimitsForTests();
    createWixMockRouter({
      membersMy: { member: { id: 'm-outage', loginEmail: 'pilot@example.com', loginEmailVerified: true } },
      fallback: () => jsonResponse({ error: 'calendar down' }, 500),
    });
    const doubleOutage = await myBookingsGet(
      new Request('https://simdream.co.il/api/my-bookings', {
        headers: { authorization: `Bearer ${VALID_MEMBER_TOKEN}`, 'x-forwarded-for': '203.0.113.91' },
      })
    );
    expect(doubleOutage.status).toBe(503);
    expect(doubleOutage.headers.get('cache-control')).toBe('private, no-store');
    expect(await doubleOutage.json()).toEqual({ error: 'Booking data is temporarily unavailable.' });
    expect(errSpy).toHaveBeenCalledWith('My booking lookup failed', 'Error');

    // (d) Unverified member skips Bookings Reader even when reader credentials are configured
    stubReaderEnv();
    let calSeq2 = 0;
    const unverifiedWix = createWixMockRouter({
      extendedBookings: () => { throw new Error('reader must not be called for unverified member'); },
      fallback: () => jsonResponse({ events: [[calEvent], [], []][calSeq2++] ?? [] }),
    });
    const unverifiedBookings = await listWixMemberBookings(VALID_MEMBER_TOKEN, NOW_DEC, {
      id: 'm-unv', contactId: 'c-unv', email: 'unv@example.com', emailVerified: false,
    });
    expect(unverifiedBookings.map((b) => b.id)).toEqual(['cal-fallback-1']);
    expect(unverifiedWix.callsFor('/extended-bookings/query')).toHaveLength(0);
  });
});

describe('Wix member OAuth callback & open-redirect defense', () => {
  const ORIGIN = 'https://simdream.co.il';
  const STORAGE_KEY = 'simdream_wix_member_oauth_state';

  function createFakeCallbackClient(overrides: Partial<WixMemberCallbackClient['auth']> = {}) {
    const tokens = {
      accessToken: { value: 'member-access-token', expiresAt: 9_999_999_999 },
      refreshToken: { value: 'member-refresh-token', role: 'member' },
    };
    const auth = {
      parseFromUrl: vi.fn().mockReturnValue({ code: 'oauth-code-1', state: 'oauth-state-1' }),
      getMemberTokens: vi.fn().mockResolvedValue(tokens),
      setTokens: vi.fn(),
      sessions: { syncToWixPages: vi.fn().mockResolvedValue(undefined) },
      ...overrides,
    };
    return { client: { auth } as unknown as WixMemberCallbackClient, auth, tokens };
  }

  beforeEach(resetWixMemberCallbackForTests);
  afterEach(resetWixMemberCallbackForTests);

  it.each([
    '//evil.com', '//evil.com/phish', '/\\evil.com', '\\\\evil.com', 'https://evil.com/x',
    'http://simdream.co.il/book', 'javascript:alert(1)', '   ', null, undefined, 42,
  ])('safeWixCallbackReturnPath rejects hostile/invalid %j -> /dashboard', (input) => {
    expect(safeWixCallbackReturnPath(input, ORIGIN)).toBe('/dashboard');
  });

  it('preserves valid same-origin paths, completes happy path, sanitizes hostile originalUri, and deduplicates StrictMode calls', async () => {
    expect(safeWixCallbackReturnPath('/book?package=60#top', ORIGIN)).toBe('/book?package=60#top');
    expect(safeWixCallbackReturnPath(`${ORIGIN}/book?package=60#top`, ORIGIN)).toBe('/book?package=60#top');
    expect(safeWixCallbackReturnPath('/dashboard', ORIGIN)).toBe('/dashboard');

    const { sessionStorage: storage } = makeFakeBrowser({
      [STORAGE_KEY]: JSON.stringify({ state: 'oauth-state-1', codeVerifier: 'verifier-1', originalUri: `${ORIGIN}/book?package=60#top` }),
    });
    const { client, auth, tokens } = createFakeCallbackClient();
    const refreshWixMemberSession = vi.fn().mockResolvedValue({ id: 'member-1', email: 'pilot@simdream.co.il' });
    const destination = await completeWixMemberCallback({ getClient: async () => client, storage, storageKey: STORAGE_KEY, origin: ORIGIN, refreshWixMemberSession });
    expect(destination).toBe('/book?package=60#top');
    expect(auth.getMemberTokens).toHaveBeenCalledWith('oauth-code-1', 'oauth-state-1', expect.objectContaining({ state: 'oauth-state-1' }));
    expect(auth.setTokens).toHaveBeenCalledWith(tokens);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(refreshWixMemberSession).toHaveBeenCalledTimes(1);
    expect(auth.sessions.syncToWixPages).toHaveBeenCalledWith({ force: true });

    resetWixMemberCallbackForTests();
    const hostile = makeFakeBrowser({ [STORAGE_KEY]: JSON.stringify({ originalUri: 'https://evil.example/steal' }) });
    const c2 = createFakeCallbackClient();
    expect(await completeWixMemberCallback({
      getClient: async () => c2.client, storage: hostile.sessionStorage, storageKey: STORAGE_KEY, origin: ORIGIN,
      refreshWixMemberSession: vi.fn().mockResolvedValue({ id: 'member-1' }),
    })).toBe('/dashboard');

    resetWixMemberCallbackForTests();
    const dedupBrowser = makeFakeBrowser({ [STORAGE_KEY]: JSON.stringify({ originalUri: '/dashboard' }) });
    let resolveTokens!: (value: unknown) => void;
    const c3 = createFakeCallbackClient({ getMemberTokens: vi.fn().mockImplementation(() => new Promise((r) => { resolveTokens = r; })) });
    const refresh3 = vi.fn().mockResolvedValue({ id: 'member-1' });
    const deps: WixMemberCallbackDeps = { getClient: async () => c3.client, storage: dedupBrowser.sessionStorage, storageKey: STORAGE_KEY, origin: ORIGIN, refreshWixMemberSession: refresh3 };
    const [first, second] = [completeWixMemberCallback(deps), completeWixMemberCallback(deps)];
    expect(first).toBe(second);
    await Promise.resolve();
    resolveTokens(c3.tokens);
    expect(await Promise.all([first, second])).toEqual(['/dashboard', '/dashboard']);
    expect(c3.auth.getMemberTokens).toHaveBeenCalledTimes(1);
    expect(refresh3).toHaveBeenCalledTimes(1);
  });

  it.each<{
    label: string;
    initial: Record<string, string>;
    authOverrides?: Partial<WixMemberCallbackClient['auth']>;
    refreshResult?: unknown;
    expectedError: string | typeof SyntaxError;
    expectTokensCalled: boolean;
    expectSetTokensCalled: boolean;
    expectStorageKept?: boolean;
    expectClearCalled?: boolean;
  }>([
    { label: 'missing OAuth state', initial: {}, expectedError: 'No Wix member login state was found.', expectTokensCalled: false, expectSetTokensCalled: false },
    { label: 'corrupt JSON in sessionStorage', initial: { [STORAGE_KEY]: '{not-valid-json' }, expectedError: SyntaxError, expectTokensCalled: false, expectSetTokensCalled: false },
    {
      label: 'parseFromUrl reports OAuth error',
      initial: { [STORAGE_KEY]: JSON.stringify({ originalUri: '/dashboard' }) },
      authOverrides: { parseFromUrl: vi.fn().mockReturnValue({ code: '', state: '', error: 'access_denied', errorDescription: 'User cancelled login' }) },
      expectedError: 'User cancelled login', expectTokensCalled: false, expectSetTokensCalled: false, expectStorageKept: true,
    },
    {
      label: 'getMemberTokens rejects',
      initial: { [STORAGE_KEY]: JSON.stringify({ originalUri: '/dashboard' }) },
      authOverrides: { getMemberTokens: vi.fn().mockRejectedValue(new Error('invalid_grant')) },
      expectedError: 'invalid_grant', expectTokensCalled: true, expectSetTokensCalled: false, expectStorageKept: true,
    },
    {
      label: 'refreshWixMemberSession returns null',
      initial: { [STORAGE_KEY]: JSON.stringify({ originalUri: '/book' }) },
      refreshResult: null,
      expectedError: 'Wix member profile could not be loaded.', expectTokensCalled: true, expectSetTokensCalled: true, expectClearCalled: true,
    },
  ])('completeWixMemberCallback fails cleanly on $label', async ({
    initial, authOverrides, refreshResult, expectedError, expectTokensCalled, expectSetTokensCalled, expectStorageKept, expectClearCalled,
  }) => {
    const { sessionStorage: storage } = makeFakeBrowser(initial);
    const { client, auth } = createFakeCallbackClient(authOverrides);
    const clearWixMemberSession = vi.fn();
    await expect(completeWixMemberCallback({
      getClient: async () => client, storage, storageKey: STORAGE_KEY, origin: ORIGIN,
      refreshWixMemberSession: vi.fn().mockResolvedValue(refreshResult === undefined ? { id: 'member-1' } : refreshResult),
      ...(expectClearCalled ? { clearWixMemberSession } : {}),
    })).rejects.toThrow(expectedError);
    if (expectTokensCalled) expect(auth.getMemberTokens).toHaveBeenCalledTimes(1);
    else expect(auth.getMemberTokens).not.toHaveBeenCalled();
    if (expectSetTokensCalled) expect(auth.setTokens).toHaveBeenCalledTimes(1);
    else expect(auth.setTokens).not.toHaveBeenCalled();
    if (expectStorageKept) expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
    if (expectClearCalled) {
      expect(clearWixMemberSession).toHaveBeenCalledTimes(1);
      expect(auth.sessions.syncToWixPages).not.toHaveBeenCalled();
    }
  });
});

describe('lib/wix/member-client-config browser session helpers', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/wix/member-client');
    vi.resetModules();
  });

  it('handles unconfigured defaults, malformed sessionStorage JSON, and configured bearer/header/clear calls', async () => {
    // Without window or with malformed/non-member sessionStorage JSON, hasStoredWixMemberSession fails closed to false
    expect(memberClientConfig.hasStoredWixMemberSession()).toBe(false);
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      sessionStorage: { getItem: (k: string) => store.get(k) ?? null },
    });
    expect(memberClientConfig.hasStoredWixMemberSession()).toBe(false);
    store.set(memberClientConfig.WIX_MEMBER_TOKENS_KEY, '{bad-json');
    expect(memberClientConfig.hasStoredWixMemberSession()).toBe(false);
    store.set(memberClientConfig.WIX_MEMBER_TOKENS_KEY, JSON.stringify({ refreshToken: { role: 'visitor', value: 'v1' } }));
    expect(memberClientConfig.hasStoredWixMemberSession()).toBe(false);
    store.set(memberClientConfig.WIX_MEMBER_TOKENS_KEY, JSON.stringify({ refreshToken: { role: 'MEMBER', value: 'ref-1' } }));
    expect(memberClientConfig.hasStoredWixMemberSession()).toBe(true);

    // Unconfigured browser client: bearer token is null, auth headers empty, clear is a safe no-op
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', '');
    vi.stubEnv('NEXT_PUBLIC_SANDBOX_RUNTIME', 'local');
    const unconfigured = await import('@/lib/wix/member-client-config');
    expect(unconfigured.getWixBrowserClientId()).toBeUndefined();
    expect(await unconfigured.getWixMemberBearerToken()).toBeNull();
    expect(await unconfigured.getWixMemberAuthHeaders()).toEqual({});
    await expect(unconfigured.clearUnauthorizedWixSession()).resolves.toBeUndefined();

    // Configured browser client: delegates to lazy member-client helpers
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'wix-browser-cid');
    const getWixMemberAccessToken = vi.fn().mockResolvedValueOnce('tok-live-123').mockResolvedValueOnce(null);
    const clearWixMemberSession = vi.fn();
    const notifyWixMemberSessionChanged = vi.fn();
    vi.doMock('@/lib/wix/member-client', () => ({
      getWixMemberAccessToken,
      clearWixMemberSession,
      notifyWixMemberSessionChanged,
    }));
    const configured = await import('@/lib/wix/member-client-config');
    expect(configured.getWixBrowserClientId()).toBe('wix-browser-cid');
    expect(await configured.getWixMemberAuthHeaders()).toEqual({ Authorization: 'Bearer tok-live-123' });
    expect(await configured.getWixMemberAuthHeaders()).toEqual({});
    await configured.clearUnauthorizedWixSession();
    expect(clearWixMemberSession).toHaveBeenCalledTimes(1);
    expect(notifyWixMemberSessionChanged).toHaveBeenCalledTimes(1);
  });
});
