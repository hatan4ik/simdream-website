import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  resetManagedWixAppAuthForTests,
  WixManagedAppAuthError,
} from '@/lib/wix/managed-app-auth';
import { readWixMemberProfile } from '@/lib/wix/member-profile';

const VALID_MEMBER_TOKEN = 'wix-member-token.' + 'x'.repeat(96);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Wix member identity verification', () => {
  it('verifies the caller with Wix and never accepts a browser-supplied profile', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        member: {
          id: 'wix-member-123',
          loginEmail: 'captain@example.test',
          loginEmailVerified: true,
          profile: { firstName: 'Captain', lastName: 'Test' },
        },
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const { getWixMemberIdentity } = await import('@/lib/wix/member-auth');

    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toEqual({
      id: 'wix-member-123',
      email: 'captain@example.test',
      emailVerified: true,
      fullName: 'Captain Test',
      provider: 'wix',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://www.wixapis.com/members/v1/members/my?fieldSet=FULL',
      expect.objectContaining({ headers: { Authorization: VALID_MEMBER_TOKEN } })
    );
  });

  it('rejects an obviously malformed credential without an outbound request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { getWixMemberIdentity } = await import('@/lib/wix/member-auth');

    await expect(getWixMemberIdentity('forged.jwt.token')).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails closed when Wix rejects a signed-looking token with 401 or 403', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);
    const { getWixMemberIdentity } = await import('@/lib/wix/member-auth');

    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toBeNull();
    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('throws WixMemberAuthUnavailableError on transient Wix 5xx, 429, or network timeouts', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'));
    vi.stubGlobal('fetch', fetchMock);
    const { getWixMemberIdentity, WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');

    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).rejects.toBeInstanceOf(WixMemberAuthUnavailableError);
    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).rejects.toBeInstanceOf(WixMemberAuthUnavailableError);
    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).rejects.toBeInstanceOf(WixMemberAuthUnavailableError);
  });

  it('GET /api/my-bookings returns 401 on Wix 401 and 503 (never 401) on Wix 503 or timeout', async () => {
    const { resetInMemoryRateLimitsForTests } = await import('@/lib/security/rate-limit');
    resetInMemoryRateLimitsForTests();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'));
    vi.stubGlobal('fetch', fetchMock);
    const { GET } = await import('@/app/api/my-bookings/route');
    const makeReq = () =>
      new Request('https://simdream.co.il/api/my-bookings', {
        headers: {
          authorization: `Bearer ${VALID_MEMBER_TOKEN}`,
          'x-forwarded-for': '203.0.113.88',
        },
      });

    const unauthorized = await GET(makeReq());
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get('cache-control')).toBe('private, no-store');

    const upstreamDown = await GET(makeReq());
    expect(upstreamDown.status).toBe(503);
    expect(upstreamDown.headers.get('cache-control')).toBe('private, no-store');
    expect(await upstreamDown.json()).toEqual({ error: 'Booking data is temporarily unavailable.' });

    const timedOut = await GET(makeReq());
    expect(timedOut.status).toBe(503);
    expect(timedOut.headers.get('cache-control')).toBe('private, no-store');
    expect(await timedOut.json()).toEqual({ error: 'Booking data is temporarily unavailable.' });
  });

  it('keeps a Google-linked contact fallback email unverified when loginEmail is absent', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        member: {
          _id: 'wix-google-123',
          loginEmailVerified: true,
          profile: { nickname: 'Google Captain' },
          contact: { emails: ['captain@gmail.example'] },
        },
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const { getWixMemberIdentity } = await import('@/lib/wix/member-auth');

    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toEqual({
      id: 'wix-google-123',
      email: 'captain@gmail.example',
      emailVerified: false,
      fullName: 'Google Captain',
      provider: 'wix',
    });
  });

  it('preserves an email-less authenticated Wix member so /api/my-bookings returns 403 emailNotConfirmed instead of 401, and logs only error.name', async () => {
    const { resetInMemoryRateLimitsForTests } = await import('@/lib/security/rate-limit');
    resetInMemoryRateLimitsForTests();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          member: {
            _id: 'wix-no-email-1',
            profile: { nickname: 'Phone Only Pilot' },
          },
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          member: {
            _id: 'wix-no-email-1',
            profile: { nickname: 'Phone Only Pilot' },
          },
        })
      )
      .mockRejectedValueOnce(new TypeError('sensitive-token-leak-details'));
    vi.stubGlobal('fetch', fetchMock);
    const { getWixMemberIdentity } = await import('@/lib/wix/member-auth');

    await expect(getWixMemberIdentity(VALID_MEMBER_TOKEN)).resolves.toEqual({
      id: 'wix-no-email-1',
      email: '',
      emailVerified: false,
      fullName: 'Phone Only Pilot',
      provider: 'wix',
    });

    const { GET } = await import('@/app/api/my-bookings/route');
    const req = () =>
      new Request('https://simdream.co.il/api/my-bookings', {
        headers: {
          authorization: `Bearer ${VALID_MEMBER_TOKEN}`,
          'x-forwarded-for': '203.0.113.89',
        },
      });

    const forbidden = await GET(req());
    expect(forbidden.status).toBe(403);
    expect(forbidden.headers.get('cache-control')).toBe('private, no-store');
    expect(await forbidden.json()).toEqual({
      error: 'Confirm your email address to access member purchases.',
      code: 'emailNotConfirmed',
    });

    const failed = await GET(req());
    expect(failed.status).toBe(503);
    expect(errorSpy).toHaveBeenCalledWith('My booking lookup failed', 'WixMemberAuthUnavailableError');
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('sensitive-token-leak-details');
  });

  it('#16: AuthProvider logout clears sessionStorage on pagehide and on hung remote logout timeout', async () => {
    vi.useFakeTimers();
    const store = new Map<string, string>([
      [
        'simdream_wix_member_tokens',
        JSON.stringify({
          accessToken: { value: 'tok', expiresAt: 9_999_999_999 },
          refreshToken: { value: 'ref', role: 'member' },
        }),
      ],
      ['simdream_wix_member_oauth_data', '{"state":"s1"}'],
    ]);
    const listeners = new Map<string, Set<() => void>>();
    const fakeWindow = {
      location: { href: 'https://simdream.co.il/dashboard', origin: 'https://simdream.co.il', assign: vi.fn() },
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
      addEventListener: (event: string, fn: () => void) => {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event)!.add(fn);
      },
      removeEventListener: (event: string, fn: () => void) => {
        listeners.get(event)?.delete(fn);
      },
      dispatchEvent: vi.fn(),
    };
    vi.stubGlobal('window', fakeWindow);

    const memberClientConfig = await import('@/lib/wix/member-client-config');
    const memberClient = await import('@/lib/wix/member-client');
    vi.spyOn(memberClientConfig, 'isWixBrowserClientConfigured').mockReturnValue(true);
    const clearSpy = vi.spyOn(memberClient, 'clearWixMemberSession');
    const notifySpy = vi.spyOn(memberClient, 'notifyWixMemberSessionChanged').mockImplementation(() => {});
    vi.spyOn(memberClient, 'getWixMemberClient').mockReturnValue({
      auth: {
        loggedIn: () => true,
        setTokens: vi.fn(),
        logout: vi.fn(() => new Promise(() => {})), // Never resolves
      },
    } as never);

    const React = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { AuthProvider, useAuth } = await import('@/lib/auth/auth-context');
    let capturedLogout!: () => void;
    function Probe() {
      capturedLogout = useAuth().logout;
      return null;
    }
    renderToStaticMarkup(React.createElement(AuthProvider, null, React.createElement(Probe)));

    // 1. Navigating away mid-logout fires pagehide and wipes sessionStorage synchronously
    capturedLogout();
    expect(listeners.get('pagehide')?.size).toBe(1);
    for (const fn of listeners.get('pagehide') ?? []) fn();
    expect(store.has('simdream_wix_member_tokens')).toBe(false);
    expect(store.has('simdream_wix_member_oauth_data')).toBe(false);

    // 2. Advancing past the 3s timeout resolves the hung logout and still clears + notifies
    await vi.advanceTimersByTimeAsync(3_100);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(fakeWindow.location.assign).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

// ---------------------------------------------------------------------------
// Wix member profile projection
// ---------------------------------------------------------------------------

describe('Wix member profile projection', () => {
  it('keeps a Google-linked member signed in when Wix supplies email through contact data without marking contact-only email verified', () => {
    expect(
      readWixMemberProfile({
        _id: 'wix-google-member',
        loginEmailVerified: true,
        profile: { nickname: 'Google Captain' },
        contact: { emails: ['captain@gmail.example'], phones: ['+972501234567'] },
        _createdDate: '2026-11-06T10:00:00.000Z',
      })
    ).toEqual({
      id: 'wix-google-member',
      email: 'captain@gmail.example',
      emailVerified: false,
      fullName: 'Google Captain',
      phone: '+972501234567',
      createdAt: '2026-11-06T10:00:00.000Z',
    });
  });

  it('treats a member ID as authenticated identity even when no email is currently returned', () => {
    expect(readWixMemberProfile({ _id: 'wix-member-without-email', profile: { nickname: 'Captain' } })).toEqual({
      id: 'wix-member-without-email',
      email: undefined,
      emailVerified: false,
      fullName: 'Captain',
      phone: undefined,
      createdAt: undefined,
    });
  });

  it('prefers the documented login email and uses the rest of Wix contact data for the display profile', () => {
    expect(
      readWixMemberProfile({
        _id: ' ',
        id: 'wix-member-by-id',
        loginEmail: '  captain@example.test  ',
        loginEmailVerified: false,
        contact: {
          emails: ['backup@example.test'],
          phones: [' ', '+972501234567'],
          firstName: '  Ada ',
          lastName: ' Lovelace  ',
        },
        createdDate: new Date('2026-11-06T11:00:00.000Z'),
      })
    ).toEqual({
      id: 'wix-member-by-id',
      email: 'captain@example.test',
      emailVerified: false,
      fullName: 'Ada Lovelace',
      phone: '+972501234567',
      createdAt: '2026-11-06T11:00:00.000Z',
    });
  });

  it('safely ignores malformed optional contact fields and invalid dates without de-authenticating a member', () => {
    expect(
      readWixMemberProfile({
        _id: 'wix-member-with-unusable-details',
        loginEmail: ' ',
        profile: { nickname: ' ' },
        contact: { emails: [null, 42], phones: 'not-an-array', firstName: ' ', lastName: ' ' },
        _createdDate: new Date('not a date'),
        createdDate: 42,
      })
    ).toEqual({
      id: 'wix-member-with-unusable-details',
      email: undefined,
      emailVerified: false,
      fullName: undefined,
      phone: undefined,
      createdAt: undefined,
    });
  });

  it('rejects payloads that have no immutable Wix member ID', () => {
    expect(readWixMemberProfile({ loginEmail: 'captain@example.test' })).toBeNull();
    expect(readWixMemberProfile(null)).toBeNull();
  });

  it('marks emailVerified true only when loginEmail itself is present and verified', () => {
    expect(
      readWixMemberProfile({
        _id: 'wix-member-login-email',
        loginEmail: 'login@example.test',
        loginEmailVerified: true,
        contact: { emails: ['contact-only@example.test'] },
      })
    ).toMatchObject({
      id: 'wix-member-login-email',
      email: 'login@example.test',
      emailVerified: true,
    });
  });
});

// ---------------------------------------------------------------------------
// Managed Wix App OAuth2 token cache
// ---------------------------------------------------------------------------

describe('managed-app-auth', () => {
  beforeEach(() => {
    resetManagedWixAppAuthForTests();
  });

  it('caches tokens, ignores stale writes after invalidation, and wraps malformed JSON', async () => {
    const creds = { clientId: 'cid', clientSecret: 'csec', instanceId: 'iid' };
    let resolveFirst!: (res: Response) => void;
    const firstPromise = new Promise<Response>((r) => {
      resolveFirst = r;
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'fresh-token', expires_in: 3600 }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response('not-json', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const p1 = getManagedWixAppToken(creds);
    // Invalidate while p1 is still in flight so p1 must not poison the cache when it finishes.
    invalidateManagedWixAppToken();
    const fresh = await getManagedWixAppToken(creds);
    expect(fresh).toBe('fresh-token');

    resolveFirst(new Response(JSON.stringify({ access_token: 'revoked-token', expires_in: 3600 }), { status: 200 }));
    await p1;

    // Cache must still hold the fresh token, not the revoked one.
    expect(await getManagedWixAppToken(creds)).toBe('fresh-token');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Malformed 200 body wraps into WixManagedAppAuthError (502).
    invalidateManagedWixAppToken();
    await expect(getManagedWixAppToken(creds)).rejects.toBeInstanceOf(WixManagedAppAuthError);
  });
});
