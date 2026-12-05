import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getManagedWixAppToken,
  invalidateManagedWixAppToken,
  resetManagedWixAppAuthForTests,
  WixManagedAppAuthError,
} from '@/lib/wix/managed-app-auth';

describe('managed-app-auth', () => {
  beforeEach(() => {
    resetManagedWixAppAuthForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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
