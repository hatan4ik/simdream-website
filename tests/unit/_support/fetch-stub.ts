import { vi } from 'vitest';

export type FetchHandler = (url: string, init?: RequestInit) => Response | Promise<Response>;
type FetchMatcher = string | RegExp | ((url: string, init?: RequestInit) => boolean);

export interface FetchStubHandle {
  spy: ReturnType<typeof vi.fn<typeof fetch>>;
  calls: Array<{ url: string; init?: RequestInit }>;
  restore: () => void;
}

/**
 * Installs a typed global `fetch` stub matching the first predicate, URL substring, or RegExp,
 * or delegating to `fallback` (default: 404 Response). Returns `{ spy, calls, restore }`.
 */
export function stubFetchRoutes(
  routes: ReadonlyArray<readonly [FetchMatcher, Response | FetchHandler]>,
  fallback?: FetchHandler
): FetchStubHandle {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const spy = vi.fn<typeof fetch>((input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push({ url, init });
    for (const [matcher, handler] of routes) {
      const matched =
        typeof matcher === 'string'
          ? url.includes(matcher)
          : matcher instanceof RegExp
            ? matcher.test(url)
            : matcher(url, init);
      if (matched) {
        return Promise.resolve(typeof handler === 'function' ? handler(url, init) : handler.clone());
      }
    }
    return fallback ? Promise.resolve(fallback(url, init)) : Promise.resolve(new Response('not found', { status: 404 }));
  });
  vi.stubGlobal('fetch', spy);
  return { spy, calls, restore: () => vi.unstubAllGlobals() };
}

/** Installs a global `fetch` stub that yields responses, errors, or dynamic handlers in order. */
export function stubFetchSequence(
  outcomes: ReadonlyArray<Response | Error | string | FetchHandler>
): FetchStubHandle {
  let index = 0;
  return stubFetchRoutes([], async (url, init) => {
    const next = outcomes[Math.min(index++, outcomes.length - 1)];
    if (typeof next === 'function') return await next(url, init);
    if (next instanceof Response) return next;
    throw next;
  });
}
