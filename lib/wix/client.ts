import { createClient, OAuthStrategy } from '@wix/sdk';
import { redirects } from '@wix/redirects';
import { getWixClientId } from './config';

/**
 * One SDK client per process, as the Wix docs require ("create your client once
 * and reuse it"). It authenticates as an anonymous visitor with the public
 * client id; every Bookings read goes through `fetchWithAuth`, which mints and
 * refreshes the visitor token itself.
 *
 * Bookings is called over REST rather than `@wix/bookings`: that package ships
 * React 18 components as a peer dependency and does not install beside React 19.
 */
export type WixClient = ReturnType<typeof buildClient>;

function buildClient(clientId: string) {
  return createClient({
    modules: { redirects },
    auth: OAuthStrategy({ clientId }),
  });
}

let cached: WixClient | null = null;

export class WixNotConfiguredError extends Error {
  constructor() {
    super('Wix Headless is not configured: set NEXT_PUBLIC_WIX_CLIENT_ID.');
    this.name = 'WixNotConfiguredError';
  }
}

/**
 * Fresh per-request anonymous visitor client for stateful writes (cart creation,
 * customerInfo prefill, redirect sessions) so concurrent buyers on the same
 * Worker isolate never share a Wix visitor context.
 */
export function createWixClient(): WixClient {
  const clientId = getWixClientId();
  if (!clientId) throw new WixNotConfiguredError();
  return buildClient(clientId);
}

export function getWixClient(): WixClient {
  const clientId = getWixClientId();
  if (!clientId) throw new WixNotConfiguredError();
  if (!cached) cached = buildClient(clientId);
  return cached;
}

/** Test seam: drop the cached client so a new client id takes effect. */
export function resetWixClientForTests(): void {
  cached = null;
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

function raceWithSignal<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(
      signal.reason ?? new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    );
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(signal.reason ?? new DOMException('The operation was aborted due to timeout', 'TimeoutError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

/**
 * Ensures the shared anonymous visitor client has a live access token once inside the current
 * request before a `Promise.all` fan-out so cold starts mint 1 token instead of N.
 * Safe when Wix is unconfigured or mocked without `auth.getAuthHeaders`.
 */
export async function warmWixVisitorAuth(timeoutMs?: number): Promise<void> {
  if (!getWixClientId()) return;
  const wixClient = getWixClient() as {
    auth?: {
      getAuthHeaders?: () => Promise<unknown>;
      getTokens?: () => { accessToken?: { value?: string; expiresAt?: number } };
    };
  };
  if (typeof wixClient.auth?.getAuthHeaders !== 'function') return;
  const accessToken = wixClient.auth.getTokens?.()?.accessToken;
  if (accessToken?.value && typeof accessToken.expiresAt === 'number' && accessToken.expiresAt > Date.now() / 1000 + 30) {
    return;
  }
  try {
    const warm = wixClient.auth.getAuthHeaders();
    if (timeoutMs) {
      await raceWithSignal(warm, AbortSignal.timeout(timeoutMs));
    } else {
      await warm;
    }
  } catch (error) {
    if (timeoutMs && isTimeoutError(error)) {
      throw new WixApiError(504, 'https://www.wixapis.com/oauth2/token', `No answer from Wix within ${timeoutMs} ms.`);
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
    const request = wixClient.fetchWithAuth(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });
    response = signal ? await raceWithSignal(request, signal) : await request;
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
