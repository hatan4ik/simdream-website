import type { RateLimitDecision, RateLimitRule } from '@/lib/security/rate-limit';

/**
 * Bounded, in-process fixed-window counter used as the Worker fallback when no durable
 * rate-limit store is configured (Wix Managed Hosting).
 *
 * Counts per process (each Worker isolate keeps its own map) and never exceeds `maxBuckets`:
 * when full, closed windows are evicted first, then the oldest bucket. Subjects are SHA-256
 * hashed before storage so raw IP addresses or emails never sit in memory.
 */
export interface FixedWindowLimiter {
  consume(rule: RateLimitRule, at?: number): Promise<RateLimitDecision>;
  /** Reads the current window without incrementing it or allocating a new bucket. */
  peek(rule: RateLimitRule, at?: number): Promise<RateLimitDecision>;
  /** The number of subjects currently tracked. */
  size(): number;
  clear(): void;
}

interface Bucket {
  count: number;
  expiresAt: number;
}

async function bucketKey(rule: RateLimitRule): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${rule.scope}\u0000${rule.subject}`));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function createFixedWindowLimiter(options: { maxBuckets: number; now?: () => number }): FixedWindowLimiter {
  const { maxBuckets, now = () => Date.now() } = options;
  const buckets = new Map<string, Bucket>();

  function makeRoom(at: number): void {
    for (const [key, bucket] of buckets) {
      if (bucket.expiresAt <= at) buckets.delete(key);
    }
    // Map iteration follows insertion order, so the first key is the oldest bucket.
    while (buckets.size >= maxBuckets) {
      const oldest = buckets.keys().next().value;
      if (oldest === undefined) break;
      buckets.delete(oldest);
    }
  }

  return {
    async consume(rule, at = now()) {
      const key = await bucketKey(rule);
      const windowMs = rule.windowSeconds * 1_000;
      const expiresAt = Math.floor(at / windowMs) * windowMs + windowMs;
      let bucket = buckets.get(key);
      if (!bucket || bucket.expiresAt !== expiresAt) {
        // A new window starts a new bucket at the end of the eviction order.
        buckets.delete(key);
        if (buckets.size >= maxBuckets) makeRoom(at);
        bucket = { count: 0, expiresAt };
        buckets.set(key, bucket);
      }
      bucket.count += 1;
      return { allowed: bucket.count <= rule.limit, retryAfterSeconds: Math.max(1, Math.ceil((expiresAt - at) / 1_000)) };
    },
    async peek(rule, at = now()) {
      const key = await bucketKey(rule);
      const windowMs = rule.windowSeconds * 1_000;
      const expiresAt = Math.floor(at / windowMs) * windowMs + windowMs;
      const bucket = buckets.get(key);
      const attempts = bucket?.expiresAt === expiresAt ? bucket.count : 0;
      return { allowed: attempts < rule.limit, retryAfterSeconds: Math.max(1, Math.ceil((expiresAt - at) / 1_000)) };
    },
    size: () => buckets.size,
    clear: () => buckets.clear(),
  };
}
