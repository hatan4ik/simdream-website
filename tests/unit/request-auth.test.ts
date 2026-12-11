import { afterEach, describe, expect, it, vi } from 'vitest';
import { SANDBOX_ENV } from '../support/test-env';
import { apiRequest, bearer, basicAuth } from '../support/http';

async function loadRequestAuth(nodeEnv: 'production' | 'test') {
  vi.resetModules();
  for (const [name, value] of Object.entries({ ...SANDBOX_ENV, NODE_ENV: nodeEnv })) vi.stubEnv(name, value);
  return import('@/lib/auth/request-auth');
}

describe('requireAuthenticatedUser', () => {
  const wixLookup = vi.fn();

  afterEach(() => {
    vi.doUnmock('@/lib/wix/member-auth');
    wixLookup.mockReset();
  });

  it.each([
    ['no Authorization header', {}],
    ['Basic credentials', { authorization: basicAuth('pilot', 'secret') }],
    ['an empty Bearer token', { authorization: 'Bearer    ' }],
    ['a multi-word Bearer token', { authorization: 'Bearer token with spaces' }],
  ])('treats a request with %s as a guest without contacting Wix', async (_label, headers) => {
    vi.doMock('@/lib/wix/member-auth', () => ({ getWixMemberIdentity: wixLookup }));
    const { requireAuthenticatedUser } = await loadRequestAuth('test');
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers }))).resolves.toBeNull();
    expect(wixLookup).not.toHaveBeenCalled();
  });

  it('fails closed when Wix rejects the Bearer token', async () => {
    wixLookup.mockResolvedValue(null);
    vi.doMock('@/lib/wix/member-auth', () => ({ getWixMemberIdentity: wixLookup }));
    const { requireAuthenticatedUser } = await loadRequestAuth('test');
    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: bearer('forged-token') }))).resolves.toBeNull();
    expect(wixLookup).toHaveBeenCalledWith('forged-token');
  });

  it('returns the verified Wix Site Member identity for a valid Bearer token', async () => {
    const token = `OauthNG.JWS.${'a'.repeat(20)}.${'b'.repeat(20)}.${'c'.repeat(20)}`;
    wixLookup.mockResolvedValue({
      id: 'wix-member-1',
      email: 'pilot@simdream.co.il',
      emailVerified: true,
      fullName: 'Capt. Ada',
      provider: 'wix',
    });
    vi.doMock('@/lib/wix/member-auth', () => ({ getWixMemberIdentity: wixLookup }));
    const { requireAuthenticatedUser } = await loadRequestAuth('production');

    await expect(requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: bearer(token) }))).resolves.toEqual({
      id: 'wix-member-1',
      email: 'pilot@simdream.co.il',
      emailVerified: true,
      fullName: 'Capt. Ada',
      provider: 'wix',
    });
    expect(wixLookup).toHaveBeenCalledWith(token);
  });

  it('Round 15 #13: parses RFC 7235 case-insensitive Bearer schemes (lowercase bearer / uppercase BEARER) in getBearerToken and requireAuthenticatedUser', async () => {
    const token = 'lowercase-bearer-token-123';
    wixLookup.mockResolvedValue({
      id: 'wix-member-2',
      email: 'pilot@simdream.co.il',
      emailVerified: true,
      fullName: 'Capt. Ada',
      provider: 'wix',
    });
    vi.doMock('@/lib/wix/member-auth', () => ({ getWixMemberIdentity: wixLookup }));
    const { getBearerToken, requireAuthenticatedUser } = await loadRequestAuth('test');
    const { isAuthorizedLoyaltyCronRequest } = await import('@/lib/wix/loyalty-cron-auth');

    expect(getBearerToken(apiRequest('/api/my-bookings', { headers: { authorization: `bearer ${token}` } }))).toBe(token);
    expect(getBearerToken(apiRequest('/api/my-bookings', { headers: { authorization: `BEARER   ${token}  ` } }))).toBe(token);
    await expect(
      requireAuthenticatedUser(apiRequest('/api/my-bookings', { headers: { authorization: `bearer ${token}` } }))
    ).resolves.toMatchObject({ id: 'wix-member-2', provider: 'wix' });
    expect(wixLookup).toHaveBeenCalledWith(token);
    await expect(
      isAuthorizedLoyaltyCronRequest(
        apiRequest('/api/wix/loyalty/referrals/settle', { headers: { authorization: `bearer ${token}` } }),
        token
      )
    ).resolves.toBe(true);
  });

  it('Audit #19: requireVerifiedMember enforces 401/403/503 with private, no-store headers and returns verified user', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { requireVerifiedMember } = await loadRequestAuth('test');
    const { WixMemberAuthUnavailableError } = await import('@/lib/wix/member-auth');
    const messages = {
      logContext: 'Test auth failed',
      unavailableError: 'Service unavailable.',
      unverifiedError: 'Verify email first.',
    };
    const req = apiRequest('/api/loyalty/account');

    // 401 unauthenticated
    const unauth = await requireVerifiedMember(req, messages, async () => null);
    expect(unauth.ok).toBe(false);
    if (!unauth.ok) {
      expect(unauth.response.status).toBe(401);
      expect(unauth.response.headers.get('cache-control')).toBe('private, no-store');
      expect(await unauth.response.json()).toEqual({ error: 'Authentication required.' });
    }

    // 403 unverified email
    const unverified = await requireVerifiedMember(req, messages, async () => ({
      id: 'm1',
      email: 'pilot@example.com',
      emailVerified: false,
      provider: 'wix',
    }));
    expect(unverified.ok).toBe(false);
    if (!unverified.ok) {
      expect(unverified.response.status).toBe(403);
      expect(unverified.response.headers.get('cache-control')).toBe('private, no-store');
      expect(await unverified.response.json()).toEqual({ error: 'Verify email first.' });
    }

    // 503 WixMemberAuthUnavailableError
    const unavail = await requireVerifiedMember(req, messages, async () => {
      throw new WixMemberAuthUnavailableError('wix down');
    });
    expect(unavail.ok).toBe(false);
    if (!unavail.ok) {
      expect(unavail.response.status).toBe(503);
      expect(await unavail.response.json()).toEqual({ error: 'Member authentication is temporarily unavailable.' });
    }

    // 503 unexpected error logs context
    const unexpected = await requireVerifiedMember(req, messages, async () => {
      throw new Error('boom');
    });
    expect(unexpected.ok).toBe(false);
    if (!unexpected.ok) {
      expect(unexpected.response.status).toBe(503);
      expect(await unexpected.response.json()).toEqual({ error: 'Service unavailable.' });
    }
    expect(errSpy).toHaveBeenCalledTimes(1);

    // 200 verified user
    const verified = await requireVerifiedMember(req, messages, async () => ({
      id: 'm2',
      contactId: 'c2',
      email: 'captain@example.com',
      emailVerified: true,
      provider: 'wix',
    }));
    expect(verified).toEqual({
      ok: true,
      user: { id: 'm2', contactId: 'c2', email: 'captain@example.com', emailVerified: true, provider: 'wix' },
    });
  });
});
