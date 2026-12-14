import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  resetManagedWixAppAuthForTests,
  WixManagedAppAuthError,
} from '@/lib/wix/managed-app-auth';
import { readWixMemberProfile } from '@/lib/wix/member-profile';
import { createWixMockRouter, jsonResponse } from './_support/wix-mock-harness';

const VALID_MEMBER_TOKEN = 'wix-member-token.' + 'x'.repeat(96);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Wix member identity verification', () => {
  it('verifies the caller with Wix, rejects malformed tokens without fetching, and handles Google/email-less members', async () => {
    const wix = createWixMockRouter({
      membersMy: { member: { id: 'wix-member-123', loginEmail: 'captain@example.test', loginEmailVerified: true, profile: { firstName: 'Captain', lastName: 'Test' } } },
    });
    const { getWixMemberIdentity } = await import('@/lib/wix/member-auth');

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
    const { getWixMemberIdentity, WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    const { resetInMemoryRateLimitsForTests } = await import('@/lib/security/rate-limit');
    const { GET } = await import('@/app/api/my-bookings/route');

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
    const unauth = await GET(makeReq('203.0.113.88'));
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('cache-control')).toBe('private, no-store');

    for (const handle of [() => new Response(null, { status: 503 }), () => { throw new DOMException('timeout', 'TimeoutError'); }]) {
      createWixMockRouter({ membersMy: handle });
      const res = await GET(makeReq('203.0.113.88'));
      expect(res.status).toBe(503);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(await res.json()).toEqual({ error: 'Booking data is temporarily unavailable.' });
    }

    // Email-less authenticated member -> 403 emailNotConfirmed; TypeError -> 503 logging only error.name
    createWixMockRouter({ membersMy: { member: { _id: 'wix-no-email-1', profile: { nickname: 'Phone Only Pilot' } } } });
    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toEqual({ id: 'wix-no-email-1', email: '', emailVerified: false, fullName: 'Phone Only Pilot', provider: 'wix' });

    const forbidden = await GET(makeReq('203.0.113.89'));
    expect(forbidden.status).toBe(403);
    expect(forbidden.headers.get('cache-control')).toBe('private, no-store');
    expect(await forbidden.json()).toEqual({ error: 'Confirm your email address to access member purchases.', code: 'emailNotConfirmed' });

    createWixMockRouter({ membersMy: () => { throw new TypeError('sensitive-token-leak-details'); } });
    expect((await GET(makeReq('203.0.113.89'))).status).toBe(503);
    expect(errorSpy).toHaveBeenCalledWith('My booking lookup failed', 'WixMemberAuthUnavailableError');
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('sensitive-token-leak-details');
  });

  it('#16: AuthProvider logout clears sessionStorage on pagehide and on hung remote logout timeout', async () => {
    vi.useFakeTimers();
    const store = new Map<string, string>([
      ['simdream_wix_member_tokens', JSON.stringify({ accessToken: { value: 'tok', expiresAt: 9_999_999_999 }, refreshToken: { value: 'ref', role: 'member' } })],
      ['simdream_wix_member_oauth_data', '{"state":"s1"}'],
    ]);
    const listeners = new Map<string, Set<() => void>>();
    const fakeWindow = {
      location: { href: 'https://simdream.co.il/dashboard', origin: 'https://simdream.co.il', assign: vi.fn() },
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v); },
        removeItem: (k: string) => { store.delete(k); },
      },
      addEventListener: (e: string, fn: () => void) => { (listeners.get(e) ?? listeners.set(e, new Set()).get(e)!).add(fn); },
      removeEventListener: (e: string, fn: () => void) => { listeners.get(e)?.delete(fn); },
      dispatchEvent: vi.fn(),
    };
    vi.stubGlobal('window', fakeWindow);

    const memberClientConfig = await import('@/lib/wix/member-client-config');
    const memberClient = await import('@/lib/wix/member-client');
    vi.spyOn(memberClientConfig, 'isWixBrowserClientConfigured').mockReturnValue(true);
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession');
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({ auth: { loggedIn: () => true, setTokens: vi.fn(), logout: vi.fn(() => new Promise(() => {})) } } as never);

    const React = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { AuthProvider, useAuth } = await import('@/lib/auth/auth-context');
    let capturedLogout!: () => void;
    function Probe() { capturedLogout = useAuth().logout; return null; }
    renderToStaticMarkup(React.createElement(AuthProvider, null, React.createElement(Probe)));

    capturedLogout();
    expect(listeners.get('pagehide')?.size).toBe(1);
    for (const fn of listeners.get('pagehide') ?? []) fn();
    expect(store.has('simdream_wix_member_tokens')).toBe(false);
    expect(store.has('simdream_wix_member_oauth_data')).toBe(false);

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
