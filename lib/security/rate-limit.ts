import 'server-only';

import { resolveClientAddress, shouldUseSharedRateLimit, UNKNOWN_CLIENT } from '@/lib/security/client-address';
import { createFixedWindowLimiter, type FixedWindowLimiter } from '@/lib/security/fixed-window-limiter';

export interface RateLimitRule {
  /** Stable, internal identifier for one independently limited operation. */
  scope: string;
  /** A privacy-preserving subject, such as a client address or a voucher code. */
  subject: string;
  /** Maximum accepted attempts in one fixed window. */
  limit: number;
  /** Fixed window size in seconds. */
  windowSeconds: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export class RateLimitUnavailableError extends Error {
  constructor() {
    super('Rate-limit persistence is unavailable.');
    this.name = 'RateLimitUnavailableError';
  }
}

/**
 * Isolated per-scope, bounded per-isolate fixed-window limiters for Wix Managed Hosting Workers, dev, and tests.
 * Isolating maps per scope prevents high-cardinality public read bursts (e.g. /api/slots) from evicting
 * security-critical voucher, refund, or birthday-claim counters.
 * shortcut: per-isolate in-memory buckets (2k per scope, 64 scopes max), upgrade to a shared edge KV/DO store if traffic scales across many concurrent Worker isolates.
 */
const MAX_SCOPES = 64;
const MAX_BUCKETS_PER_SCOPE = 2_000;
const limitersByScope = new Map<string, FixedWindowLimiter>();

function limiterForScope(scope: string): FixedWindowLimiter {
  let limiter = limitersByScope.get(scope);
  if (limiter) return limiter;
  if (limitersByScope.size >= MAX_SCOPES) {
    const oldest = limitersByScope.keys().next().value;
    if (oldest !== undefined) limitersByScope.delete(oldest);
  }
  limiter = createFixedWindowLimiter({ maxBuckets: MAX_BUCKETS_PER_SCOPE });
  limitersByScope.set(scope, limiter);
  return limiter;
}

/**
 * Browser suites issue hundreds of deliberately hostile requests in parallel.
 * Vitest exercises throttling directly; this triple opt-in isolates browser tests.
 */
function isBrowserTestSandbox(): boolean {
  return (
    process.env.SIMDREAM_TEST_RATE_LIMIT_BYPASS === 'true' &&
    process.env.ALLOW_IN_MEMORY_STORE === 'true' &&
    process.env.NEXT_DIST_DIR === '.next-test'
  );
}

function validRule(rule: RateLimitRule): boolean {
  return (
    rule.scope.length > 0 &&
    rule.scope.length <= 80 &&
    rule.subject.length > 0 &&
    rule.subject.length <= 512 &&
    Number.isInteger(rule.limit) &&
    rule.limit > 0 &&
    Number.isInteger(rule.windowSeconds) &&
    rule.windowSeconds > 0 &&
    rule.windowSeconds <= 86_400
  );
}

/**
 * Resolves a request address for rate limiting from the configured trusted edge header.
 * When production has no trusted IP header configured, collapses every request to 'unknown-client'
 * so rotating a spoofed x-forwarded-for header cannot create fresh buckets at the wider shared cap.
 */
export function rateLimitClientAddress(request: Request): string {
  const address = resolveClientAddress(request.headers);
  return shouldUseSharedRateLimit(address) ? UNKNOWN_CLIENT : address;
}

/** Atomically consumes one rate-limit attempt in the scope's bounded per-isolate fixed-window limiter. */
export async function consumeRateLimit(rule: RateLimitRule): Promise<RateLimitDecision> {
  if (!validRule(rule)) throw new RateLimitUnavailableError();
  if (isBrowserTestSandbox()) return { allowed: true, retryAfterSeconds: 1 };
  return limiterForScope(rule.scope).consume(rule);
}

export function rateLimitHeaders(decision: RateLimitDecision): HeadersInit {
  return { 'Retry-After': String(decision.retryAfterSeconds), 'Cache-Control': 'no-store' };
}

/** Test seam. Runtime code never clears rate-limit buckets. */
export function resetInMemoryRateLimitsForTests(): void {
  limitersByScope.clear();
}
