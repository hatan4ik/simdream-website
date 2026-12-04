import 'server-only';

import { NextResponse } from 'next/server';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import { createFixedWindowLimiter } from '@/lib/security/fixed-window-limiter';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  rateLimitHeaders,
  RateLimitUnavailableError,
  type RateLimitDecision,
} from '@/lib/security/rate-limit';

const NO_STORE = { 'Cache-Control': 'no-store' };
const FALLBACK_MAX_BUCKETS = 5_000;
const fallbackLimiter = createFixedWindowLimiter({ maxBuckets: FALLBACK_MAX_BUCKETS });

export interface PublicInquiryThrottleConfig {
  scope: string;
  limit: number;
  sharedFallbackLimit: number;
  windowSeconds: number;
  tooManyMessage: string;
  unavailableMessage: string;
  errorLogLabel: string;
}

/**
 * Throttles a public inquiry form. Uses the durable rate limiter when configured,
 * falls back to a bounded in-process fixed-window limiter on `RateLimitUnavailableError`
 * (e.g. Wix Managed Hosting without Supabase), and fails closed with 503 on unexpected errors.
 */
export async function throttlePublicInquiry(
  request: Request,
  config: PublicInquiryThrottleConfig
): Promise<NextResponse | null> {
  const subject = rateLimitClientAddress(request);
  const rule = {
    scope: config.scope,
    subject,
    limit: shouldUseSharedRateLimit(subject) ? config.sharedFallbackLimit : config.limit,
    windowSeconds: config.windowSeconds,
  };
  let decision: RateLimitDecision;
  try {
    decision = await consumeRateLimit(rule);
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) {
      decision = await fallbackLimiter.consume({
        ...rule,
        limit: Math.max(rule.limit, config.sharedFallbackLimit),
      });
    } else {
      console.error(config.errorLogLabel);
      return NextResponse.json({ error: config.unavailableMessage }, { status: 503, headers: NO_STORE });
    }
  }
  if (!decision.allowed) {
    return NextResponse.json(
      { error: config.tooManyMessage },
      { status: 429, headers: rateLimitHeaders(decision) }
    );
  }
  return null;
}
