import 'server-only';

import { z } from 'zod';
import { UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';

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
let inFlightToken: { cacheKey: string; promise: Promise<string> } | null = null;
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

/** Test seam: clears both the cached OAuth token and any in-flight token promise. */
export function resetManagedWixAppAuthForTests(): void {
  cachedAppToken = null;
  inFlightToken = null;
  authEpoch += 1;
}

/**
 * Mints and caches a Wix Managed App OAuth2 `client_credentials` token with
 * in-flight deduplication so parallel cold-start reads share one token request.
 */
export async function getManagedWixAppToken(
  creds: ManagedWixAppCredentials,
  forceRefresh = false
): Promise<string> {
  const cacheKey = `${creds.clientId}\0${creds.instanceId}\0${creds.clientSecret}`;
  if (!forceRefresh && cachedAppToken && cachedAppToken.cacheKey === cacheKey && Date.now() < cachedAppToken.expiresAtMs) {
    return cachedAppToken.accessToken;
  }
  if (!forceRefresh && inFlightToken && inFlightToken.cacheKey === cacheKey) {
    return inFlightToken.promise;
  }

  const requestPromise = (async () => {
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
      throw new WixManagedAppAuthError(`Wix OAuth token endpoint returned HTTP ${response.status}.`, response.status);
    }
    const parsed = oauthTokenResponseSchema.parse(await response.json());
    const ttlMs = Math.max(0, (parsed.expires_in ?? 3600) * 1000 - OAUTH_REFRESH_MARGIN_MS);
    cachedAppToken = { cacheKey, accessToken: parsed.access_token, expiresAtMs: Date.now() + ttlMs };
    return parsed.access_token;
  })();

  inFlightToken = { cacheKey, promise: requestPromise };
  try {
    return await requestPromise;
  } finally {
    if (inFlightToken?.promise === requestPromise) {
      inFlightToken = null;
    }
  }
}
