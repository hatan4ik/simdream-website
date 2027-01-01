import 'server-only';

import { NextResponse } from 'next/server';
import { NO_STORE } from '@/lib/http/read-json-body';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  rateLimitHeaders,
  type RateLimitDecision,
  type RateLimitRule,
} from '@/lib/security/rate-limit';

const ONE_MINUTE = 60;
const TEN_MINUTES = 10 * 60;
const ONE_HOUR = 60 * 60;
const DEFAULT_THROTTLED_MESSAGE = 'Too many checkout attempts. Please wait and try again.';

interface ScopeLimitSpec {
  perAddress: number;
  shared: number;
  windowSeconds: number;
  burst?: { perAddress: number; shared: number; windowSeconds: number };
}

/** Authoritative per-scope IP rate-limit ceilings (`perAddress` vs `shared` fallback for `unknown-client`). */
const SCOPE_LIMITS: Record<string, ScopeLimitSpec> = {
  'wix-booking-checkout-ip': { perAddress: 30, shared: 240, windowSeconds: TEN_MINUTES },
  'subscription-checkout-ip': { perAddress: 10, shared: 60, windowSeconds: TEN_MINUTES },
  'wix-gift-card-checkout-ip': { perAddress: 30, shared: 240, windowSeconds: TEN_MINUTES },
  'wix-voucher-verify-ip': { perAddress: 20, shared: 120, windowSeconds: TEN_MINUTES },
  'gift-cert-redeem-ip': { perAddress: 20, shared: 120, windowSeconds: TEN_MINUTES },
  'wix-slots-read-ip': {
    perAddress: 120,
    shared: 600,
    windowSeconds: TEN_MINUTES,
    burst: { perAddress: 25, shared: 120, windowSeconds: ONE_MINUTE },
  },
  'wix-my-bookings-ip': { perAddress: 30, shared: 240, windowSeconds: TEN_MINUTES },
  'wix-loyalty-account-ip': { perAddress: 30, shared: 240, windowSeconds: TEN_MINUTES },
  'wix-loyalty-convert-ip': { perAddress: 10, shared: 60, windowSeconds: TEN_MINUTES },
  'wix-loyalty-claim-ip': { perAddress: 10, shared: 60, windowSeconds: TEN_MINUTES },
  'wix-loyalty-claim-social-ip': { perAddress: 12, shared: 60, windowSeconds: TEN_MINUTES },
  'wix-loyalty-reconcile-ip': { perAddress: 15, shared: 120, windowSeconds: TEN_MINUTES },
  'wix-loyalty-referral-claim-ip': { perAddress: 10, shared: 40, windowSeconds: TEN_MINUTES },
  'wix-loyalty-referral-settle-ip': { perAddress: 15, shared: 120, windowSeconds: TEN_MINUTES },
  'wix-loyalty-sweep-ip': { perAddress: 15, shared: 120, windowSeconds: TEN_MINUTES },
  'wix-loyalty-health-ip': { perAddress: 15, shared: 120, windowSeconds: TEN_MINUTES },
  'wix-loyalty-guest-benefits-ip': { perAddress: 12, shared: 90, windowSeconds: TEN_MINUTES },
  'birthday-claim-ip': { perAddress: 10, shared: 60, windowSeconds: TEN_MINUTES },
  'contact-inquiry-ip': { perAddress: 5, shared: 30, windowSeconds: ONE_HOUR },
  'media-release-submit-ip': { perAddress: 6, shared: 40, windowSeconds: ONE_HOUR },
  'workshop-inquiry-ip': { perAddress: 5, shared: 30, windowSeconds: ONE_HOUR },
  'ground-school-inquiry-ip': { perAddress: 5, shared: 30, windowSeconds: ONE_HOUR },
  'ground-school-checkout-ip': { perAddress: 10, shared: 60, windowSeconds: TEN_MINUTES },
  'refund-submit-ip': { perAddress: 8, shared: 60, windowSeconds: ONE_HOUR },
  'refund-lookup-ip': { perAddress: 20, shared: 100, windowSeconds: ONE_HOUR },
  'refund-lookup-order': { perAddress: 10, shared: 10, windowSeconds: ONE_HOUR },
  'reviews-ip': { perAddress: 60, shared: 300, windowSeconds: ONE_MINUTE },
  'packages-read-ip': { perAddress: 120, shared: 600, windowSeconds: ONE_MINUTE },
  'blog-read-ip': { perAddress: 120, shared: 600, windowSeconds: ONE_MINUTE },
};

export type ThrottleScope =
  | 'wix-booking-checkout-ip'
  | 'subscription-checkout-ip'
  | 'wix-gift-card-checkout-ip'
  | 'wix-voucher-verify-ip'
  | 'gift-cert-redeem-ip'
  | 'wix-slots-read-ip'
  | 'wix-my-bookings-ip'
  | 'wix-loyalty-account-ip'
  | 'wix-loyalty-convert-ip'
  | 'wix-loyalty-claim-ip'
  | 'wix-loyalty-claim-social-ip'
  | 'wix-loyalty-reconcile-ip'
  | 'wix-loyalty-referral-claim-ip'
  | 'wix-loyalty-referral-settle-ip'
  | 'wix-loyalty-sweep-ip'
  | 'wix-loyalty-health-ip'
  | 'wix-loyalty-guest-benefits-ip'
  | 'birthday-claim-ip'
  | 'contact-inquiry-ip'
  | 'media-release-submit-ip'
  | 'workshop-inquiry-ip'
  | 'ground-school-inquiry-ip'
  | 'ground-school-checkout-ip'
  | 'refund-submit-ip'
  | 'refund-lookup-ip'
  | 'refund-lookup-order'
  | 'reviews-ip'
  | 'packages-read-ip'
  | 'blog-read-ip';

/** Builds a single subject-keyed rate-limit rule from `SCOPE_LIMITS` (e.g. per-order lookup cap). */
export function scopeRule(scope: ThrottleScope, subject: string): RateLimitRule {
  const spec = SCOPE_LIMITS[scope]!;
  return { scope, subject, limit: spec.perAddress, windowSeconds: spec.windowSeconds };
}

function rulesForScope(request: Pick<Request, 'headers'>, scope: ThrottleScope): RateLimitRule[] {
  const spec = SCOPE_LIMITS[scope]!;
  const client = rateLimitClientAddress(request);
  const shared = shouldUseSharedRateLimit(client);
  const rules: RateLimitRule[] = [
    { scope, subject: client, limit: shared ? spec.shared : spec.perAddress, windowSeconds: spec.windowSeconds },
  ];
  if (spec.burst) {
    rules.push({
      scope: `${scope}-burst`,
      subject: client,
      limit: shared ? spec.burst.shared : spec.burst.perAddress,
      windowSeconds: spec.burst.windowSeconds,
    });
  }
  return rules;
}

/** Evaluates a configured IP scope (and any short-window burst cap) and returns the combined decision. */
export async function checkRateLimitScope(request: Pick<Request, 'headers'>, scope: ThrottleScope): Promise<RateLimitDecision> {
  const rules = rulesForScope(request, scope);
  if (rules.length === 1) return consumeRateLimit(rules[0]!);
  const decisions = await Promise.all(rules.map((rule) => consumeRateLimit(rule)));
  const refused = decisions.filter((d) => !d.allowed);
  if (refused.length === 0) return decisions[0]!;
  return { allowed: false, retryAfterSeconds: Math.max(...refused.map((d) => d.retryAfterSeconds)) };
}

interface ThrottleResponseOptions {
  tooManyMessage?: string;
  unavailableMessage?: string;
  errorLogLabel?: string;
  headers?: Record<string, string>;
  /** When true, stops at the first refused rule instead of consuming all rules in parallel. */
  sequential?: boolean;
}

/** Consumes one or more rules and returns a 429/503 `NextResponse`, or `null` when allowed. */
export async function throttleRules(
  rules: readonly RateLimitRule[],
  options: ThrottleResponseOptions = {}
): Promise<NextResponse | null> {
  const tooManyMessage = options.tooManyMessage ?? DEFAULT_THROTTLED_MESSAGE;
  const unavailableMessage = options.unavailableMessage ?? 'This service is temporarily unavailable. Please try again shortly.';
  const errorHeaders = { ...NO_STORE, ...(options.headers ?? {}) };

  if (options.sequential) {
    for (const rule of rules) {
      let decision: RateLimitDecision;
      try {
        decision = await consumeRateLimit(rule);
      } catch {
        console.error(options.errorLogLabel ?? 'Rate limiter failed.');
        return NextResponse.json({ error: unavailableMessage }, { status: 503, headers: errorHeaders });
      }
      if (!decision.allowed) {
        return NextResponse.json(
          { error: tooManyMessage },
          { status: 429, headers: { ...rateLimitHeaders(decision), ...errorHeaders } }
        );
      }
    }
    return null;
  }

  let decisions: RateLimitDecision[];
  try {
    decisions = await Promise.all(rules.map((rule) => consumeRateLimit(rule)));
  } catch {
    console.error(options.errorLogLabel ?? 'Rate limiter failed.');
    return NextResponse.json({ error: unavailableMessage }, { status: 503, headers: errorHeaders });
  }
  const refused = decisions.filter((d) => !d.allowed);
  if (refused.length === 0) return null;
  const retryAfterSeconds = Math.max(...refused.map((d) => d.retryAfterSeconds));
  return NextResponse.json(
    { error: tooManyMessage },
    { status: 429, headers: { ...rateLimitHeaders({ allowed: false, retryAfterSeconds }), ...errorHeaders } }
  );
}

/** Throttles a request against a configured IP scope (plus optional extra identity/email rules). */
export function throttleRequest(
  request: Request,
  scope: ThrottleScope,
  options: ThrottleResponseOptions & { extraRules?: RateLimitRule[] } = {}
): Promise<NextResponse | null> {
  const rules = [...rulesForScope(request, scope), ...(options.extraRules ?? [])];
  return throttleRules(rules, options);
}
