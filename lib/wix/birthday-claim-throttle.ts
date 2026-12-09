import 'server-only';

import { NextResponse } from 'next/server';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  rateLimitHeaders,
  type RateLimitDecision,
  type RateLimitRule,
} from '@/lib/security/rate-limit';

/**
 * Bounds how fast `POST /api/wix/birthday/claim` issues birthday pricing claims: per client address
 * and per normalized email, counted on every valid request before a claim is issued.
 */

const THROTTLED_MESSAGE = 'Too many birthday pricing requests. Please wait and try again.';
const UNAVAILABLE_MESSAGE = 'Birthday pricing is temporarily unavailable.';

const TEN_MINUTES = 10 * 60;
const ONE_HOUR = 60 * 60;

const LIMIT_PER_ADDRESS = 10;
/**
 * Every request without a trusted address shares one bucket, so it gets a looser limit: one such visitor does not shut out the
 * others at once. The per-email rule still bounds every individual identity.
 */
const LIMIT_PER_UNKNOWN_CLIENT = 60;
const LIMIT_PER_EMAIL = 5;

const ADDRESS_SCOPE = 'birthday-claim-ip';
const IDENTITY_SCOPE = 'birthday-claim-identity';

function birthdayClaimThrottleRules(request: Request, email: string): RateLimitRule[] {
  const client = rateLimitClientAddress(request);
  return [
    {
      scope: ADDRESS_SCOPE,
      subject: client,
      limit: shouldUseSharedRateLimit(client) ? LIMIT_PER_UNKNOWN_CLIENT : LIMIT_PER_ADDRESS,
      windowSeconds: TEN_MINUTES,
    },
    // Trimmed and lower-cased, as the claim's identity key and the checkout throttle use it.
    { scope: IDENTITY_SCOPE, subject: normalizeMemberEmail(email), limit: LIMIT_PER_EMAIL, windowSeconds: ONE_HOUR },
  ];
}

/**
 * Counts one claim request against every rule. Returns the refusal to send (429 with the longest
 * wait among the refused rules, or 503 when the limiter fails in an unexpected way), or null to issue.
 */
export async function throttleBirthdayClaim(request: Request, email: string): Promise<NextResponse | null> {
  const rules = birthdayClaimThrottleRules(request, email);
  let decisions: RateLimitDecision[];
  try {
    decisions = await Promise.all(rules.map((rule) => consumeRateLimit(rule)));
  } catch (error) {
    console.error('Birthday claim rate limiter failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: UNAVAILABLE_MESSAGE }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const refused = decisions.filter((decision) => !decision.allowed);
  if (refused.length === 0) return null;
  const retryAfterSeconds = Math.max(...refused.map((decision) => decision.retryAfterSeconds));
  return NextResponse.json({ error: THROTTLED_MESSAGE }, { status: 429, headers: rateLimitHeaders({ allowed: false, retryAfterSeconds }) });
}
