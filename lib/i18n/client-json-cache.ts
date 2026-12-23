'use client';

type ClientJsonFetchResult<T> = { ok: true; data: T } | { ok: false; retryable: boolean };

/** Fetches JSON once, optionally bounded by `timeoutMs`. HTTP 4xx errors are marked non-retryable. */
async function fetchClientJsonOnce<T>(url: string, timeoutMs?: number): Promise<ClientJsonFetchResult<T>> {
  try {
    const signal =
      timeoutMs !== undefined && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(timeoutMs)
        : undefined;
    const res = signal ? await fetch(url, { signal }) : await fetch(url);
    if (!res.ok) {
      return { ok: false, retryable: res.status >= 500 };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, retryable: true };
  }
}

/**
 * Deduplicates concurrent client-side JSON fetches by cache key, optionally retrying once on
 * transient 5xx/network failures while returning immediately on HTTP 4xx responses.
 */
export function createClientJsonInflightCache() {
  const inflight = new Map<string, Promise<unknown | null>>();

  return {
    getOrFetch<T>(key: string, url: string, options?: { retry?: boolean; timeoutMs?: number }): Promise<T | null> {
      const pending = inflight.get(key);
      if (pending) return pending as Promise<T | null>;

      const retry = options?.retry ?? false;
      const timeoutMs = options?.timeoutMs;
      const run = async (): Promise<T | null> => {
        const first = await fetchClientJsonOnce<T>(url, timeoutMs);
        if (first.ok) return first.data;
        if (!retry || !first.retryable) return null;
        const second = await fetchClientJsonOnce<T>(url, timeoutMs);
        return second.ok ? second.data : null;
      };

      const task = run().finally(() => {
        inflight.delete(key);
      });
      inflight.set(key, task);
      return task;
    },
    clear(): void {
      inflight.clear();
    },
  };
}
