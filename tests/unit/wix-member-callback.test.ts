import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  completeWixMemberCallback,
  resetWixMemberCallbackForTests,
  safeWixCallbackReturnPath,
  type WixMemberCallbackClient,
  type WixMemberCallbackDeps,
} from '@/lib/wix/member-callback-return';

const ORIGIN = 'https://simdream.co.il';
const STORAGE_KEY = 'simdream_wix_member_oauth_state';

function createFakeStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

function createFakeClient(overrides: Partial<WixMemberCallbackClient['auth']> = {}) {
  const tokens = {
    accessToken: { value: 'member-access-token', expiresAt: 9_999_999_999 },
    refreshToken: { value: 'member-refresh-token', role: 'member' },
  };
  const auth = {
    parseFromUrl: vi.fn().mockReturnValue({ code: 'oauth-code-1', state: 'oauth-state-1' }),
    getMemberTokens: vi.fn().mockResolvedValue(tokens),
    setTokens: vi.fn(),
    sessions: {
      syncToWixPages: vi.fn().mockResolvedValue(undefined),
    },
    ...overrides,
  };
  return { client: { auth } as unknown as WixMemberCallbackClient, auth, tokens };
}

beforeEach(() => {
  resetWixMemberCallbackForTests();
});

afterEach(() => {
  resetWixMemberCallbackForTests();
  vi.restoreAllMocks();
});

describe('safeWixCallbackReturnPath (open-redirect defense)', () => {
  it.each([
    ['//evil.com', '/dashboard'],
    ['//evil.com/phish', '/dashboard'],
    ['/\\evil.com', '/dashboard'],
    ['\\\\evil.com', '/dashboard'],
    ['https://evil.com/x', '/dashboard'],
    ['http://simdream.co.il/book', '/dashboard'],
    ['javascript:alert(1)', '/dashboard'],
    ['   ', '/dashboard'],
    [null, '/dashboard'],
    [undefined, '/dashboard'],
    [42, '/dashboard'],
  ])('rejects hostile or invalid return path %j -> %s', (input, expected) => {
    expect(safeWixCallbackReturnPath(input, ORIGIN)).toBe(expected);
  });

  it('preserves valid same-origin paths, query strings, and hashes', () => {
    expect(safeWixCallbackReturnPath('/book?package=60#top', ORIGIN)).toBe('/book?package=60#top');
    expect(safeWixCallbackReturnPath(`${ORIGIN}/book?package=60#top`, ORIGIN)).toBe('/book?package=60#top');
    expect(safeWixCallbackReturnPath('/dashboard', ORIGIN)).toBe('/dashboard');
  });
});

describe('completeWixMemberCallback (OAuth callback flow)', () => {
  it('completes the happy path: exchanges code, saves tokens, clears OAuth storage, syncs session, and returns safe path', async () => {
    const storage = createFakeStorage({
      [STORAGE_KEY]: JSON.stringify({
        state: 'oauth-state-1',
        codeVerifier: 'verifier-1',
        originalUri: `${ORIGIN}/book?package=60#top`,
      }),
    });
    const { client, auth, tokens } = createFakeClient();
    const refreshWixMemberSession = vi.fn().mockResolvedValue({ id: 'member-1', email: 'pilot@simdream.co.il' });

    const destination = await completeWixMemberCallback({
      getClient: async () => client,
      storage,
      storageKey: STORAGE_KEY,
      origin: ORIGIN,
      refreshWixMemberSession,
    });

    expect(destination).toBe('/book?package=60#top');
    expect(auth.getMemberTokens).toHaveBeenCalledWith('oauth-code-1', 'oauth-state-1', expect.objectContaining({ state: 'oauth-state-1' }));
    expect(auth.setTokens).toHaveBeenCalledWith(tokens);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(refreshWixMemberSession).toHaveBeenCalledTimes(1);
    expect(auth.sessions.syncToWixPages).toHaveBeenCalledWith({ force: true });
  });

  it('sanitizes a hostile originalUri stored in OAuth state down to /dashboard', async () => {
    const storage = createFakeStorage({
      [STORAGE_KEY]: JSON.stringify({ originalUri: 'https://evil.example/steal' }),
    });
    const { client } = createFakeClient();

    const destination = await completeWixMemberCallback({
      getClient: async () => client,
      storage,
      storageKey: STORAGE_KEY,
      origin: ORIGIN,
      refreshWixMemberSession: vi.fn().mockResolvedValue({ id: 'member-1' }),
    });

    expect(destination).toBe('/dashboard');
  });

  it('fails when OAuth state is missing from sessionStorage', async () => {
    const storage = createFakeStorage();
    const { client, auth } = createFakeClient();

    await expect(
      completeWixMemberCallback({
        getClient: async () => client,
        storage,
        storageKey: STORAGE_KEY,
        origin: ORIGIN,
        refreshWixMemberSession: vi.fn(),
      })
    ).rejects.toThrow('No Wix member login state was found.');
    expect(auth.getMemberTokens).not.toHaveBeenCalled();
  });

  it('fails when sessionStorage contains corrupt JSON', async () => {
    const storage = createFakeStorage({ [STORAGE_KEY]: '{not-valid-json' });
    const { client, auth } = createFakeClient();

    await expect(
      completeWixMemberCallback({
        getClient: async () => client,
        storage,
        storageKey: STORAGE_KEY,
        origin: ORIGIN,
        refreshWixMemberSession: vi.fn(),
      })
    ).rejects.toThrow(SyntaxError);
    expect(auth.getMemberTokens).not.toHaveBeenCalled();
  });

  it('fails when parseFromUrl reports an OAuth error', async () => {
    const storage = createFakeStorage({ [STORAGE_KEY]: JSON.stringify({ originalUri: '/dashboard' }) });
    const { client, auth } = createFakeClient({
      parseFromUrl: vi.fn().mockReturnValue({
        code: '',
        state: '',
        error: 'access_denied',
        errorDescription: 'User cancelled login',
      }),
    });

    await expect(
      completeWixMemberCallback({
        getClient: async () => client,
        storage,
        storageKey: STORAGE_KEY,
        origin: ORIGIN,
        refreshWixMemberSession: vi.fn(),
      })
    ).rejects.toThrow('User cancelled login');
    expect(auth.getMemberTokens).not.toHaveBeenCalled();
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('fails when getMemberTokens rejects without removing stored state or setting tokens', async () => {
    const storage = createFakeStorage({ [STORAGE_KEY]: JSON.stringify({ originalUri: '/dashboard' }) });
    const { client, auth } = createFakeClient({
      getMemberTokens: vi.fn().mockRejectedValue(new Error('invalid_grant')),
    });

    await expect(
      completeWixMemberCallback({
        getClient: async () => client,
        storage,
        storageKey: STORAGE_KEY,
        origin: ORIGIN,
        refreshWixMemberSession: vi.fn(),
      })
    ).rejects.toThrow('invalid_grant');
    expect(auth.setTokens).not.toHaveBeenCalled();
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('clears the stored Wix session when refreshWixMemberSession returns null', async () => {
    const storage = createFakeStorage({ [STORAGE_KEY]: JSON.stringify({ originalUri: '/book' }) });
    const { client, auth } = createFakeClient();
    const clearWixMemberSession = vi.fn();

    await expect(
      completeWixMemberCallback({
        getClient: async () => client,
        storage,
        storageKey: STORAGE_KEY,
        origin: ORIGIN,
        refreshWixMemberSession: vi.fn().mockResolvedValue(null),
        clearWixMemberSession,
      })
    ).rejects.toThrow('Wix member profile could not be loaded.');
    expect(auth.setTokens).toHaveBeenCalledTimes(1);
    expect(clearWixMemberSession).toHaveBeenCalledTimes(1);
    expect(auth.sessions.syncToWixPages).not.toHaveBeenCalled();
  });

  it('deduplicates React StrictMode double-invocations so the one-time OAuth code is redeemed only once', async () => {
    const storage = createFakeStorage({ [STORAGE_KEY]: JSON.stringify({ originalUri: '/dashboard' }) });
    let resolveTokens!: (value: unknown) => void;
    const { client, auth, tokens } = createFakeClient({
      getMemberTokens: vi.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveTokens = resolve;
          })
      ),
    });
    const refreshWixMemberSession = vi.fn().mockResolvedValue({ id: 'member-1' });
    const deps: WixMemberCallbackDeps = {
      getClient: async () => client,
      storage,
      storageKey: STORAGE_KEY,
      origin: ORIGIN,
      refreshWixMemberSession,
    };

    const first = completeWixMemberCallback(deps);
    const second = completeWixMemberCallback(deps);
    expect(first).toBe(second);

    // Let getClient resolve before settling tokens.
    await Promise.resolve();
    resolveTokens(tokens);

    const [dest1, dest2] = await Promise.all([first, second]);
    expect(dest1).toBe('/dashboard');
    expect(dest2).toBe('/dashboard');
    expect(auth.getMemberTokens).toHaveBeenCalledTimes(1);
    expect(refreshWixMemberSession).toHaveBeenCalledTimes(1);
  });
});
