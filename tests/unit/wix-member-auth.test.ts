import { afterEach, describe, expect, it, vi } from 'vitest';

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
});
