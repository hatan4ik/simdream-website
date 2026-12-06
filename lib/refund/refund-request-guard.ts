import 'server-only';

import { NextResponse } from 'next/server';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { readJsonBody } from '@/lib/http/read-json-body';
import { shouldUseSharedRateLimit, UNKNOWN_CLIENT } from '@/lib/security/client-address';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  rateLimitHeaders,
  type RateLimitRule,
} from '@/lib/security/rate-limit';
import { rejectCrossOrigin } from '@/lib/security/same-origin';

// The same-origin check is shared with the other public forms (lib/security/same-origin.ts).
export { rejectCrossOrigin };

/**
 * Guards shared by the refund API route: same-origin, body size and type, and throttling.
 * Public routes that send email need all three.
 */
export const REFUND_MAX_BODY_BYTES = 16 * 1024;
const NO_STORE = { 'Cache-Control': 'no-store' };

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

/** Looser shared ceiling when client IP is unknown or unconfigured on shared Worker traffic. */
const SHARED_IP_FALLBACK_LIMIT = 60;

function effectiveRuleForAddress(rule: RateLimitRule): RateLimitRule {
  if (!rule.scope.endsWith('-ip')) return rule;
  if (shouldUseSharedRateLimit(rule.subject)) {
    return { ...rule, subject: UNKNOWN_CLIENT, limit: Math.max(rule.limit, SHARED_IP_FALLBACK_LIMIT) };
  }
  return rule;
}

/** Consumes every rule; the first one over its limit answers 429 with Retry-After, and limiter errors fail closed with 503. */
export async function throttleRefundRequest(rules: RateLimitRule[]): Promise<NextResponse | null> {
  for (const rule of rules) {
    let decision;
    try {
      decision = await consumeRateLimit(effectiveRuleForAddress(rule));
    } catch {
      console.error('Refund request rate limiter failed.');
      return NextResponse.json(
        { error: 'Refund requests are temporarily unavailable. Please try again shortly.' },
        { status: 503, headers: NO_STORE }
      );
    }
    if (!decision.allowed) {
      return NextResponse.json({ error: 'Too many requests. Please wait and try again.' }, { status: 429, headers: rateLimitHeaders(decision) });
    }
  }
  return null;
}

/** The client address as the limiter sees it. */
export const refundClientAddress = rateLimitClientAddress;
