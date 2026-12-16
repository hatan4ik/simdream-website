import { cancelResponseBody } from '@/lib/http/timeouts';
import type { WixFetchWithAuth } from './cart-v2-shared';
import { getWixClientId } from './config';

/**
 * Lightweight server-side anonymous-visitor Wix REST client.
 *
 * Mints visitor OAuth2 tokens directly against `POST https://www.wixapis.com/oauth2/token`
 * (`{ grantType: 'anonymous', clientId }`) with a plain-value per-isolate cache and `authEpoch`
 * stale-write protection (zero `@wix/sdk` bundle weight and zero cross-request `fetch()` Promise
 * sharing, matching Cloudflare Workers `workerd` I/O isolation rules).
 */
export interface WixClient {
  fetchWithAuth: WixFetchWithAuth;
}

const WIX_OAUTH_TOKEN_URL = 'https://www.wixapis.com/oauth2/token';
const TOKEN_REFRESH_MARGIN_MS = 60_000;
const DEFAULT_TOKEN_TTL_SECONDS = 3_600;

interface CachedVisitorToken {
  clientId: string;
  accessToken: string;
  expiresAtMs: number;
}

let cachedClient: { clientId: string; client: WixClient } | null = null;
let sharedVisitorToken: CachedVisitorToken | null = null;
let authEpoch = 0;

export class WixNotConfiguredError extends Error {
  constructor() {
    super('Wix Headless is not configured: set NEXT_PUBLIC_WIX_CLIENT_ID.');
    this.name = 'WixNotConfiguredError';
  }
}

export class WixApiError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
    readonly body: string
  ) {
    super(`Wix API ${status} for ${url}: ${body.slice(0, 300)}`);
    this.name = 'WixApiError';
  }
}

export interface WixPostOptions {
  /** A deadline for the whole request. Pass it for idempotent reads only (lib/http/timeouts.ts). */
  timeoutMs?: number;
  /** Request-scoped client for stateful visitor mutations; defaults to the shared read client. */
  client?: WixClient;
}

function isTimeoutError(error: unknown): boolean {
  return (error instanceof DOMException || error instanceof Error) && error.name === 'TimeoutError';
}

function isTokenFresh(token: CachedVisitorToken | null, clientId: string): token is CachedVisitorToken {
  return token !== null && token.clientId === clientId && Date.now() < token.expiresAtMs;
}

async function mintAnonymousVisitorToken(clientId: string, signal?: AbortSignal): Promise<CachedVisitorToken> {
  const response = await fetch(WIX_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grantType: 'anonymous', clientId }),
    ...(signal ? { signal } : {}),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new WixApiError(response.status, WIX_OAUTH_TOKEN_URL, body);
  }
  const payload = (await response.json().catch(() => null)) as {
    access_token?: unknown;
    expires_in?: unknown;
  } | null;
  const accessToken =
    typeof payload?.access_token === 'string' && payload.access_token.trim() ? payload.access_token.trim() : '';
  if (!accessToken) {
    throw new WixApiError(502, WIX_OAUTH_TOKEN_URL, 'Wix OAuth token endpoint returned a malformed response.');
  }
  const expiresInSeconds =
    typeof payload?.expires_in === 'number' && Number.isFinite(payload.expires_in) && payload.expires_in > 0
      ? payload.expires_in
      : DEFAULT_TOKEN_TTL_SECONDS;
  const ttlMs = Math.max(0, expiresInSeconds * 1_000 - TOKEN_REFRESH_MARGIN_MS);
  return { clientId, accessToken, expiresAtMs: Date.now() + ttlMs };
}

async function getSharedVisitorToken(
  clientId: string,
  signal?: AbortSignal,
  forceRefresh = false
): Promise<{ token: string; fromCache: boolean }> {
  if (!forceRefresh && isTokenFresh(sharedVisitorToken, clientId)) {
    return { token: sharedVisitorToken.accessToken, fromCache: true };
  }
  const startEpoch = authEpoch;
  const minted = await mintAnonymousVisitorToken(clientId, signal);
  if (authEpoch === startEpoch) {
    sharedVisitorToken = minted;
  }
  return { token: minted.accessToken, fromCache: false };
}

function buildClient(clientId: string, shared: boolean): WixClient {
  let localToken: CachedVisitorToken | null = null;

  const resolveToken = async (
    signal?: AbortSignal,
    forceRefresh = false
  ): Promise<{ token: string; fromCache: boolean }> => {
    if (shared) {
      return getSharedVisitorToken(clientId, signal, forceRefresh);
    }
    if (!forceRefresh && isTokenFresh(localToken, clientId)) {
      return { token: localToken.accessToken, fromCache: true };
    }
    localToken = await mintAnonymousVisitorToken(clientId, signal);
    return { token: localToken.accessToken, fromCache: false };
  };

  const invalidateToken = () => {
    if (shared) {
      sharedVisitorToken = null;
      authEpoch += 1;
    } else {
      localToken = null;
    }
  };

  return {
    async fetchWithAuth(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const signal = init?.signal ?? undefined;
      const { token, fromCache } = await resolveToken(signal);
      const headers = new Headers(init?.headers);
      headers.set('Authorization', token);
      const response = await fetch(input, { ...init, headers });
      if (response.status === 401 && fromCache) {
        await cancelResponseBody(response);
        invalidateToken();
        const fresh = await resolveToken(signal, true);
        const retryHeaders = new Headers(init?.headers);
        retryHeaders.set('Authorization', fresh.token);
        return fetch(input, { ...init, headers: retryHeaders });
      }
      return response;
    },
  };
}

/**
 * Fresh per-request anonymous visitor client for stateful writes (cart creation,
 * customerInfo prefill, redirect sessions) so concurrent buyers on the same
 * Worker isolate never share a Wix visitor context.
 */
export function createWixClient(clientIdOverride?: string): WixClient {
  const clientId = clientIdOverride?.trim() || getWixClientId();
  if (!clientId) throw new WixNotConfiguredError();
  return buildClient(clientId, false);
}

export function getWixClient(): WixClient {
  const clientId = getWixClientId();
  if (!clientId) throw new WixNotConfiguredError();
  if (!cachedClient || cachedClient.clientId !== clientId) {
    cachedClient = { clientId, client: buildClient(clientId, true) };
  }
  return cachedClient.client;
}

/** Test seam: drop the cached client and anonymous visitor token so a new client id takes effect. */
export function resetWixClientForTests(): void {
  cachedClient = null;
  sharedVisitorToken = null;
  authEpoch += 1;
}

/**
 * Ensures the shared anonymous visitor cache has a live access token once inside the current
 * request before a `Promise.all` fan-out so cold starts mint 1 token instead of N.
 * Safe when Wix is unconfigured.
 */
export async function warmWixVisitorAuth(timeoutMs?: number): Promise<void> {
  const clientId = getWixClientId();
  if (!clientId) return;
  if (isTokenFresh(sharedVisitorToken, clientId)) return;
  try {
    await getSharedVisitorToken(clientId, timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined);
  } catch (error) {
    if (timeoutMs && isTimeoutError(error)) {
      throw new WixApiError(504, WIX_OAUTH_TOKEN_URL, `No answer from Wix within ${timeoutMs} ms.`);
    }
    // Best-effort warm-up: let downstream `wixPost` calls surface real auth or network errors.
  }
}

/**
 * POST a JSON body to a Wix REST endpoint as the visitor and return the parsed JSON. With `timeoutMs`
 * a request that does not answer in time (including OAuth visitor token minting) fails as a 504
 * `WixApiError`, like any other upstream failure.
 */
export async function wixPost<T = unknown>(url: string, body: unknown, options: WixPostOptions = {}): Promise<T> {
  const wixClient = options.client ?? getWixClient();
  let response: Response;
  try {
    const signal = options.timeoutMs ? AbortSignal.timeout(options.timeoutMs) : undefined;
    response = await wixClient.fetchWithAuth(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (options.timeoutMs && isTimeoutError(error)) {
      throw new WixApiError(504, url, `No answer from Wix within ${options.timeoutMs} ms.`);
    }
    throw error;
  }
  if (!response.ok) {
    throw new WixApiError(response.status, url, await response.text());
  }
  return (await response.json()) as T;
}
