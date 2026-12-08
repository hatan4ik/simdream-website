'use client';

import { createClient, OAuthStrategy, type TokenStorage, type Tokens } from '@wix/sdk';
import { redirects } from '@wix/redirects';
import { members } from '@wix/members';
import { orders } from '@wix/pricing-plans';
import {
  getWixBrowserClientId,
  isWixBrowserClientConfigured,
  WIX_MEMBER_OAUTH_DATA_KEY,
  WIX_MEMBER_SESSION_CHANGED_EVENT,
  WIX_MEMBER_TOKENS_KEY,
} from './member-client-config';

export { isWixBrowserClientConfigured, WIX_MEMBER_OAUTH_DATA_KEY, WIX_MEMBER_SESSION_CHANGED_EVENT };

const MEMBER_TOKENS_KEY = WIX_MEMBER_TOKENS_KEY;
const MEMBER_OAUTH_DATA_KEY = WIX_MEMBER_OAUTH_DATA_KEY;

const EMPTY_TOKENS: Tokens = {
  accessToken: { value: '', expiresAt: 0 },
  refreshToken: { value: '', role: 'none' },
};

function isTokens(value: unknown): value is Tokens {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as {
    accessToken?: { value?: unknown; expiresAt?: unknown };
    refreshToken?: { value?: unknown; role?: unknown };
  };
  return (
    typeof candidate.accessToken?.value === 'string' &&
    typeof candidate.accessToken?.expiresAt === 'number' &&
    typeof candidate.refreshToken?.value === 'string' &&
    typeof candidate.refreshToken?.role === 'string'
  );
}

const sessionTokenStorage: TokenStorage = {
  getTokens(): Tokens {
    try {
      const raw = window.sessionStorage.getItem(MEMBER_TOKENS_KEY);
      if (!raw) return EMPTY_TOKENS;
      const parsed: unknown = JSON.parse(raw);
      return isTokens(parsed) ? parsed : EMPTY_TOKENS;
    } catch {
      return EMPTY_TOKENS;
    }
  },
  setTokens(tokens: Tokens): void {
    try {
      if (!tokens.accessToken.value || !tokens.refreshToken.value) {
        window.sessionStorage.removeItem(MEMBER_TOKENS_KEY);
        return;
      }
      window.sessionStorage.setItem(MEMBER_TOKENS_KEY, JSON.stringify(tokens));
    } catch {
      // Storage unavailable (private mode / quota); keep tokens in memory only.
    }
  },
};

export type WixMemberClient = ReturnType<typeof createWixMemberClient>;

function createWixMemberClient() {
  const clientId = getWixBrowserClientId();
  if (!clientId) {
    throw new Error('Wix member access is not configured for this environment.');
  }
  return createClient({
    modules: { redirects, members, orders },
    auth: OAuthStrategy({ clientId, tokenStorage: sessionTokenStorage }),
  });
}

let cachedClient: WixMemberClient | null = null;

/** Browser-only client. It holds a member session in tab-scoped storage. */
export function getWixMemberClient(): WixMemberClient {
  if (!cachedClient) cachedClient = createWixMemberClient();
  return cachedClient;
}

const TOKEN_EXPIRY_BUFFER_SECONDS = 30;
let inFlightRefresh: Promise<string | null> | null = null;
let sessionGeneration = 0;

export function clearWixMemberSession(): void {
  sessionGeneration += 1;
  inFlightRefresh = null;
  try {
    window.sessionStorage.removeItem(MEMBER_TOKENS_KEY);
    window.sessionStorage.removeItem(MEMBER_OAUTH_DATA_KEY);
  } catch {
    // Ignore restricted browser storage.
  }
  cachedClient?.auth.setTokens(EMPTY_TOKENS);
}

const AUTH_REJECTION_PATTERN = /\b(invalid_grant|invalid_token|unauthorized|unauthenticated|expired|revoked)\b/i;

function errorHttpStatus(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null) return undefined;
  const candidate = err as { details?: { httpStatus?: unknown }; status?: unknown; statusCode?: unknown };
  const raw = candidate.details?.httpStatus ?? candidate.status ?? candidate.statusCode;
  return typeof raw === 'number' ? raw : undefined;
}

function isWixRefreshAuthRejection(err: unknown): boolean {
  const status = errorHttpStatus(err);
  if (status === 401 || status === 403) return true;
  if (status !== undefined && (status === 429 || status >= 500)) return false;
  const parts: string[] = [];
  if (err instanceof Error && err.message) parts.push(err.message);
  else if (typeof err === 'string') parts.push(err);
  if (typeof err === 'object' && err !== null) {
    const rec = err as {
      error?: unknown;
      code?: unknown;
      message?: unknown;
      details?: { applicationError?: { code?: unknown; description?: unknown } };
    };
    for (const field of [rec.error, rec.code, rec.message, rec.details?.applicationError?.code, rec.details?.applicationError?.description]) {
      if (typeof field === 'string' && field) parts.push(field);
    }
  }
  return parts.some((part) => AUTH_REJECTION_PATTERN.test(part));
}

/** Clears the stored Wix session when Wix itself rejects it with 401 or 403. Returns true when cleared. */
export function clearIfWixSessionRejected(err: unknown): boolean {
  const status = errorHttpStatus(err);
  if (status === 401 || status === 403) {
    clearWixMemberSession();
    return true;
  }
  return false;
}

/**
 * Gives the app's own same-origin API routes the short-lived Wix member access
 * token. Routes must verify it with Wix before using any member identity; an
 * email or member id from the browser is never accepted as authentication.
 */
export async function getWixMemberAccessToken(): Promise<string | null> {
  const client = getWixMemberClient();
  const tokens = client.auth.getTokens();
  if (typeof tokens.refreshToken?.role !== 'string' || tokens.refreshToken.role.toLowerCase() !== 'member') {
    return null;
  }
  const token = tokens.accessToken;
  // The Wix SDK represents `expiresAt` as Unix seconds, not JavaScript milliseconds.
  if (token.value && token.expiresAt > Math.floor(Date.now() / 1_000) + TOKEN_EXPIRY_BUFFER_SECONDS) {
    return token.value;
  }
  if (!tokens.refreshToken.value) return null;

  if (inFlightRefresh) return inFlightRefresh;
  const startedGeneration = sessionGeneration;
  const runRefresh = async (): Promise<string | null> => {
    try {
      const refreshed = await client.auth.renewToken(tokens.refreshToken);
      if (sessionGeneration !== startedGeneration) return null;
      client.auth.setTokens(refreshed);
      return refreshed.accessToken.value || null;
    } catch (error) {
      if (sessionGeneration === startedGeneration && isWixRefreshAuthRejection(error)) {
        clearWixMemberSession();
      }
      return null;
    }
  };
  const refreshPromise = runRefresh().finally(() => {
    if (inFlightRefresh === refreshPromise) inFlightRefresh = null;
  });
  inFlightRefresh = refreshPromise;
  return refreshPromise;
}

/** Lets the shared React auth state refresh after the OAuth callback or logout. */
export function notifyWixMemberSessionChanged(): void {
  window.dispatchEvent(new Event(WIX_MEMBER_SESSION_CHANGED_EVENT));
}
