import type { OauthData, Tokens } from '@wix/sdk';

export interface WixMemberCallbackClient {
  auth: {
    parseFromUrl(): {
      code: string;
      state: string;
      error?: string;
      errorDescription?: string;
    };
    getMemberTokens(code: string, state: string, oAuthData: OauthData): Promise<Tokens>;
    setTokens(tokens: Tokens): void;
    sessions: {
      syncToWixPages(options: { force: boolean }): Promise<unknown>;
    };
  };
}

export interface WixMemberCallbackDeps {
  getClient: () => Promise<WixMemberCallbackClient>;
  storage: Pick<Storage, 'getItem' | 'removeItem'>;
  storageKey: string;
  origin: string;
  refreshWixMemberSession: () => Promise<unknown>;
  clearWixMemberSession?: () => void | Promise<void>;
}

/**
 * Validates the OAuth return path against the current origin so open-redirect payloads
 * (protocol-relative URLs, backslashes, foreign origins, javascript: URIs) always fall
 * back safely to `/dashboard`.
 */
export function safeWixCallbackReturnPath(value: unknown, currentOrigin: string): string {
  if (typeof value !== 'string') return '/dashboard';
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('\\')) return '/dashboard';
  try {
    const target = new URL(trimmed, currentOrigin);
    if (target.origin !== currentOrigin) return '/dashboard';
    const path = `${target.pathname}${target.search}${target.hash}`;
    if (!path.startsWith('/') || path.startsWith('//')) return '/dashboard';
    return path;
  } catch {
    return '/dashboard';
  }
}

// Guard against React StrictMode double-effect consuming the one-time OAuth code/state twice.
let activeCallbackCompletion: Promise<string> | null = null;

export function resetWixMemberCallbackForTests(): void {
  activeCallbackCompletion = null;
}

async function runWixMemberCallback(deps: WixMemberCallbackDeps): Promise<string> {
  const client = await deps.getClient();
  const raw = deps.storage.getItem(deps.storageKey);
  if (!raw) throw new Error('No Wix member login state was found.');
  const oAuthData = JSON.parse(raw) as OauthData;
  const returned = client.auth.parseFromUrl();
  if (returned.error) throw new Error(returned.errorDescription || returned.error);
  const tokens = await client.auth.getMemberTokens(returned.code, returned.state, oAuthData);
  client.auth.setTokens(tokens);
  deps.storage.removeItem(deps.storageKey);
  // Do not return to the app until the authenticated Wix profile has
  // reached the shared AuthProvider. This prevents an otherwise-successful
  // OAuth completion from appearing as a guest session outside checkout.
  const member = await deps.refreshWixMemberSession();
  if (!member) {
    await deps.clearWixMemberSession?.();
    throw new Error('Wix member profile could not be loaded.');
  }
  // Pre-warm Wix-hosted checkout cookies without blocking navigation.
  void client.auth.sessions.syncToWixPages({ force: true }).catch(() => undefined);
  return safeWixCallbackReturnPath(oAuthData.originalUri, deps.origin);
}

/**
 * Completes the Wix Member OAuth redirect once per in-flight attempt so StrictMode
 * double-invocations share the same Promise instead of redeeming the code twice.
 */
export function completeWixMemberCallback(deps: WixMemberCallbackDeps): Promise<string> {
  if (activeCallbackCompletion) return activeCallbackCompletion;
  const promise = runWixMemberCallback(deps).finally(() => {
    if (activeCallbackCompletion === promise) activeCallbackCompletion = null;
  });
  activeCallbackCompletion = promise;
  return promise;
}
