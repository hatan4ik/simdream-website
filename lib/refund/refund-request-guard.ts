import 'server-only';

import { NextResponse } from 'next/server';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { readJsonBody } from '@/lib/http/read-json-body';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import { createFixedWindowLimiter } from '@/lib/security/fixed-window-limiter';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  rateLimitHeaders,
  RateLimitUnavailableError,
  type RateLimitDecision,
  type RateLimitRule,
} from '@/lib/security/rate-limit';
import { rejectCrossOrigin } from '@/lib/security/same-origin';

// The same-origin check is shared with the other public forms (lib/security/same-origin.ts).
export { rejectCrossOrigin };

/**
 * Guards shared by the two refund API routes: same-origin, body size and type, and throttling.
 * Public routes that send email and read the order store need all four.
 */
export const REFUND_MAX_BODY_BYTES = 16 * 1024;

/** How to reach the desk when the form cannot take a request (shown in the 503 body). */
export function refundDeskContact() {
  const { email, phoneInternational, whatsappHref } = FACILITY_INFO.contact;
  return { email, phone: phoneInternational, whatsapp: whatsappHref };
}

/** Reads a small JSON body with streaming UTF-8 byte enforcement, or returns the error response to send. */
export async function readRefundJson(request: Request): Promise<{ body: unknown } | { error: NextResponse }> {
  const read = await readJsonBody(request, { maxBytes: REFUND_MAX_BODY_BYTES, requireJsonContentType: true });
  return read.ok ? { body: read.body } : { error: read.response };
}

// Best-effort limiter used ONLY while the durable one is unavailable (a Wix worker without
// Supabase). It lives in one process, so another instance has its own counters: it slows a script
// down, it does not stop a determined one. Keys are hashed; nothing personal is kept.
const fallbackLimiter = createFixedWindowLimiter({ maxBuckets: 5_000 });
/** Looser shared ceiling when client IP is unknown or unconfigured on shared Worker traffic. */
const SHARED_IP_FALLBACK_LIMIT = 60;

function effectiveRuleForAddress(rule: RateLimitRule): RateLimitRule {
  const isIpRule = rule.scope.endsWith('-ip');
  if (!isIpRule) return rule;
  if (shouldUseSharedRateLimit(rule.subject)) {
    return { ...rule, limit: Math.max(rule.limit, SHARED_IP_FALLBACK_LIMIT) };
  }
  return rule;
}

/** Consumes every rule; the first one over its limit answers 429 with Retry-After. */
export async function throttleRefundRequest(request: Request, rules: RateLimitRule[]): Promise<NextResponse | null> {
  for (const rule of rules) {
    const effective = effectiveRuleForAddress(rule);
    let decision: RateLimitDecision;
    try {
      decision = await consumeRateLimit(effective);
    } catch (error) {
      if (!(error instanceof RateLimitUnavailableError)) throw error;
      const fallbackRule = effective.scope.endsWith('-ip')
        ? { ...effective, limit: Math.max(effective.limit, SHARED_IP_FALLBACK_LIMIT) }
        : effective;
      decision = await fallbackLimiter.consume(fallbackRule);
    }
    if (!decision.allowed) {
      return NextResponse.json({ error: 'Too many requests. Please wait and try again.' }, { status: 429, headers: rateLimitHeaders(decision) });
    }
  }
  return null;
}

/** The client address as the limiter sees it. */
export const refundClientAddress = rateLimitClientAddress;
