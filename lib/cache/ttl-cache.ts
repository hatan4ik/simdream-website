/**
 * Zero-dependency, Cloudflare `workerd`-safe bounded plain-value TTL cache.
 * Never store `Promise` or `Response` objects here (cross-request I/O sharing fails in `workerd`).
 */
interface TtlCacheOptions {
  maxEntries: number;
  /** Default entry TTL in milliseconds (`Infinity` for non-expiring bounded caches). */
  ttlMs: number;
  /** Optional monotonic epoch reader (e.g. `getManagedWixAppAuthEpoch`): stale-epoch entries are ignored. */
  epoch?: () => number;
}

interface TtlCacheSetOptions {
  ttlMs?: number;
  nowMs?: number;
  /** When provided alongside `options.epoch`, skips storing if the epoch changed while loading. */
  epoch?: number;
}

export interface TtlCache<K, V> {
  get(key: K, nowMs?: number): V | undefined;
  set(key: K, value: V, options?: TtlCacheSetOptions): void;
  delete(key: K): boolean;
  deleteWhere(predicate: (key: K) => boolean): void;
  clear(): void;
  getOrLoad(
    key: K,
    loader: () => Promise<V>,
    options?: { shouldCache?: (value: V) => boolean; ttlMs?: number }
  ): Promise<V>;
}

interface CacheEntry<V> {
  value: V;
  expiresAtMs: number;
  epoch: number;
}

export function createTtlCache<K, V>(options: TtlCacheOptions): TtlCache<K, V> {
  const { maxEntries, ttlMs: defaultTtlMs, epoch: readEpoch } = options;
  const entries = new Map<K, CacheEntry<V>>();

  function get(key: K, nowMs = Date.now()): V | undefined {
    const entry = entries.get(key);
    if (!entry) return undefined;
    const currentEpoch = readEpoch ? readEpoch() : 0;
    if (entry.epoch !== currentEpoch || entry.expiresAtMs <= nowMs) {
      entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  function set(key: K, value: V, setOptions?: TtlCacheSetOptions): void {
    const currentEpoch = readEpoch ? readEpoch() : 0;
    if (setOptions?.epoch !== undefined && readEpoch && setOptions.epoch !== currentEpoch) return;
    const nowMs = setOptions?.nowMs ?? Date.now();
    const ttlMs = setOptions?.ttlMs ?? defaultTtlMs;
    if (entries.has(key)) entries.delete(key);
    if (entries.size >= maxEntries || ttlMs !== Infinity) {
      for (const [k, existing] of entries) {
        if (existing.epoch !== currentEpoch || existing.expiresAtMs <= nowMs) entries.delete(k);
      }
    }
    while (entries.size >= maxEntries) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) break;
      entries.delete(oldest);
    }
    entries.set(key, {
      value,
      expiresAtMs: ttlMs === Infinity ? Infinity : nowMs + ttlMs,
      epoch: currentEpoch,
    });
  }

  async function getOrLoad(
    key: K,
    loader: () => Promise<V>,
    loadOptions?: { shouldCache?: (value: V) => boolean; ttlMs?: number }
  ): Promise<V> {
    const cached = get(key);
    if (cached !== undefined) return cached;
    const startEpoch = readEpoch?.();
    const value = await loader();
    if (!loadOptions?.shouldCache || loadOptions.shouldCache(value)) {
      set(key, value, { ttlMs: loadOptions?.ttlMs, epoch: startEpoch });
    }
    return value;
  }

  return {
    get,
    set,
    delete: (key) => entries.delete(key),
    deleteWhere: (predicate) => {
      for (const key of entries.keys()) {
        if (predicate(key)) entries.delete(key);
      }
    },
    clear: () => entries.clear(),
    getOrLoad,
  };
}
