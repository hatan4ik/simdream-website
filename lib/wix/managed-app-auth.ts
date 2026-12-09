import 'server-only';

import { z } from 'zod';
import { cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';

const OAUTH_TOKEN_URL = 'https://www.wixapis.com/oauth2/token';
const OAUTH_REFRESH_MARGIN_MS = 60_000;

const oauthTokenResponseSchema = z
  .object({
    access_token: z.string().min(1),
    expires_in: z.number().positive().optional(),
  })
  .loose();

export interface ManagedWixAppCredentials {
  clientId: string;
  clientSecret: string;
  instanceId: string;
}

export class WixManagedAppAuthError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'WixManagedAppAuthError';
  }
}

let cachedAppToken: { cacheKey: string; accessToken: string; expiresAtMs: number } | null = null;
let authEpoch = 0;

/** Monotonic counter bumped whenever auth state is reset or invalidated (used by read-only caches). */
export function getManagedWixAppAuthEpoch(): number {
  return authEpoch;
}

/** Reads Wix Managed Hosting's injected site-app OAuth2 credentials, or null when absent. */
export function getManagedWixAppCredentials(): ManagedWixAppCredentials | null {
  const clientId = process.env.WIX_CLIENT_ID?.trim();
  const clientSecret = process.env.WIX_CLIENT_SECRET?.trim();
  const instanceId = process.env.WIX_CLIENT_INSTANCE_ID?.trim();
  return clientId && clientSecret && instanceId ? { clientId, clientSecret, instanceId } : null;
}

/** Clears the cached token (e.g. before a single 401 retry). */
export function invalidateManagedWixAppToken(): void {
  cachedAppToken = null;
  authEpoch += 1;
}

/** Test seam: clears the cached OAuth token. */
export function resetManagedWixAppAuthForTests(): void {
  cachedAppToken = null;
  authEpoch += 1;
}

/**
 * Mints and caches a Wix Managed App OAuth2 `client_credentials` token in plain-value cache
 * (no cross-request fetch Promise sharing, which is unsafe in Cloudflare Workers `workerd`).
 */
export async function getManagedWixAppToken(
  creds: ManagedWixAppCredentials,
  forceRefresh = false
): Promise<string> {
  const cacheKey = `${creds.clientId}\0${creds.instanceId}\0${creds.clientSecret}`;
  if (!forceRefresh && cachedAppToken && cachedAppToken.cacheKey === cacheKey && Date.now() < cachedAppToken.expiresAtMs) {
    return cachedAppToken.accessToken;
  }

  const startEpoch = authEpoch;
  let response: Response;
  try {
    response = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        instance_id: creds.instanceId,
      }),
      signal: AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new WixManagedAppAuthError('Wix OAuth token endpoint did not respond before its read deadline.', 504);
    }
    throw error;
  }
  if (!response.ok) {
    await cancelResponseBody(response);
    throw new WixManagedAppAuthError(`Wix OAuth token endpoint returned HTTP ${response.status}.`, response.status);
  }
  let parsed: z.infer<typeof oauthTokenResponseSchema>;
  try {
    parsed = oauthTokenResponseSchema.parse(await response.json());
  } catch {
    throw new WixManagedAppAuthError('Wix OAuth token endpoint returned a malformed response.', 502);
  }
  const ttlMs = Math.max(0, (parsed.expires_in ?? 3600) * 1000 - OAUTH_REFRESH_MARGIN_MS);
  // Only populate cache if no invalidation occurred while this request was in flight.
  if (authEpoch === startEpoch) {
    cachedAppToken = { cacheKey, accessToken: parsed.access_token, expiresAtMs: Date.now() + ttlMs };
  }
  return parsed.access_token;
}

/** Normalizes a raw or prefixed Bearer token for `Authorization` headers. */
export function formatBearerHeader(token: string): string {
  const trimmed = token.trim();
  return /^Bearer\s+/i.test(trimmed) ? trimmed : `Bearer ${trimmed}`;
}

export interface FetchManagedWixApiOptions {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** When true, attaches `AbortSignal.timeout(UPSTREAM_READ_TIMEOUT_MS)` (8s). */
  readOnly?: boolean;
  /** Optional explicit timeout in ms (overrides `readOnly` default). */
  timeoutMs?: number;
  /** Optional extra headers merged with Authorization / Content-Type. */
  headers?: Record<string, string>;
  /** Custom error factory for missing credentials, auth failure, timeout (504), or transport failure (502). */
  onError?: (status: number, message: string) => Error;
}

/**
 * Shared Wix Managed App API transport: resolves OAuth2 credentials, injects token,
 * applies read timeouts, translates timeouts into 504, and retries once on HTTP 401.
 */
export async function fetchManagedWixApi(
  url: string,
  options: FetchManagedWixApiOptions,
  forceRefresh = false
): Promise<Response> {
  const makeError =
    options.onError ?? ((status: number, message: string) => new WixManagedAppAuthError(message, status));
  const creds = getManagedWixAppCredentials();
  if (!creds) throw makeError(503, 'Wix managed app credentials are required.');

  let token: string;
  try {
    token = await getManagedWixAppToken(creds, forceRefresh);
  } catch (error) {
    throw makeError(
      error instanceof WixManagedAppAuthError && error.status ? error.status : 503,
      'Wix authentication failed.'
    );
  }

  const effectiveTimeoutMs = options.timeoutMs ?? (options.readOnly ? UPSTREAM_READ_TIMEOUT_MS : undefined);
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method,
      headers: {
        Authorization: token,
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      ...(effectiveTimeoutMs !== undefined ? { signal: AbortSignal.timeout(effectiveTimeoutMs) } : {}),
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    throw makeError(timedOut ? 504 : 502, timedOut ? 'Wix upstream read timed out.' : 'Wix upstream request failed.');
  }

  if (response.status === 401 && !forceRefresh) {
    await cancelResponseBody(response);
    invalidateManagedWixAppToken();
    return fetchManagedWixApi(url, options, true);
  }
  return response;
}
