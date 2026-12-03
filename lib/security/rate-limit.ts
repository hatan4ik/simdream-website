import 'server-only';

import { resolveClientAddress } from '@/lib/security/client-address';
import { createFixedWindowLimiter } from '@/lib/security/fixed-window-limiter';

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
 * Bounded per-isolate fixed-window limiter for Wix Managed Hosting Workers, dev, and tests.
 * shortcut: per-isolate in-memory buckets (10k max), upgrade to a shared edge KV/DO store if traffic scales across many concurrent Worker isolates.
 */
const inMemoryLimiter = createFixedWindowLimiter({ maxBuckets: 10_000 });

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

/** Resolves a request address only for rate limiting, from the configured edge header or 'unknown-client'. */
export function rateLimitClientAddress(request: Request): string {
  return resolveClientAddress(request.headers);
}

/** Atomically consumes one rate-limit attempt in the bounded per-isolate fixed-window limiter. */
export async function consumeRateLimit(rule: RateLimitRule): Promise<RateLimitDecision> {
  if (!validRule(rule)) throw new RateLimitUnavailableError();
  if (isBrowserTestSandbox()) return { allowed: true, retryAfterSeconds: 1 };
  return inMemoryLimiter.consume(rule);
}

/** Reads a budget without spending it: `allowed` is false once the open window has no attempt left. */
export async function peekRateLimit(rule: RateLimitRule, now = Date.now()): Promise<RateLimitDecision> {
  if (!validRule(rule)) throw new RateLimitUnavailableError();
  if (isBrowserTestSandbox()) return { allowed: true, retryAfterSeconds: 1 };
  return inMemoryLimiter.peek(rule, now);
}

export function rateLimitHeaders(decision: RateLimitDecision): HeadersInit {
  return { 'Retry-After': String(decision.retryAfterSeconds), 'Cache-Control': 'no-store' };
}

/** Test seam. Runtime code never clears rate-limit buckets. */
export function resetInMemoryRateLimitsForTests(): void {
  inMemoryLimiter.clear();
}
