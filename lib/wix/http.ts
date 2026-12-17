// Shared with Node/tsx CLI scripts (e.g. `scripts/check-wix-blog-languages.ts`); must not import `'server-only'`.

interface FetchWixRestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  cache?: RequestCache;
}

/**
 * Thin server-side Wix REST transport: serializes JSON bodies with `Content-Type`,
 * attaches `AbortSignal.timeout` when requested, and preserves caller headers/cache semantics.
 */
export function fetchWixRest(url: string | URL, options: FetchWixRestOptions = {}): Promise<Response> {
  const { method, headers, body, timeoutMs, cache } = options;
  const hasBody = body !== undefined;
  const resolvedHeaders: Record<string, string> = {
    ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    ...(headers ?? {}),
  };
  return fetch(url, {
    ...(method ? { method } : {}),
    ...(Object.keys(resolvedHeaders).length > 0 ? { headers: resolvedHeaders } : {}),
    ...(hasBody ? { body: JSON.stringify(body) } : {}),
    ...(cache ? { cache } : {}),
    ...(timeoutMs !== undefined ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
  });
}

/** Returns true when a `fetch` / `AbortSignal.timeout()` error is a read timeout. */
export function isWixTimeoutError(error: unknown): boolean {
  return (error instanceof DOMException || error instanceof Error) && error.name === 'TimeoutError';
}
