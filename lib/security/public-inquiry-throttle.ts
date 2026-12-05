import 'server-only';

import { NextResponse } from 'next/server';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  rateLimitHeaders,
  type RateLimitDecision,
} from '@/lib/security/rate-limit';

const NO_STORE = { 'Cache-Control': 'no-store' };

export interface PublicInquiryThrottleConfig {
  scope: string;
  limit: number;
  sharedFallbackLimit: number;
  windowSeconds: number;
  tooManyMessage: string;
  unavailableMessage: string;
  errorLogLabel: string;
}

/** Throttles a public inquiry form using the isolated per-scope fixed-window limiter; fails closed with 503 on unexpected errors. */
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
  } catch {
    console.error(config.errorLogLabel);
    return NextResponse.json({ error: config.unavailableMessage }, { status: 503, headers: NO_STORE });
  }
  if (!decision.allowed) {
    return NextResponse.json(
      { error: config.tooManyMessage },
      { status: 429, headers: rateLimitHeaders(decision) }
    );
  }
  return null;
}
