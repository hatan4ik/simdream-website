import 'server-only';

import { NextResponse } from 'next/server';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  rateLimitHeaders,
  type RateLimitDecision,
  type RateLimitRule,
} from '@/lib/security/rate-limit';

/**
 * Bounds how fast one client can start a Wix checkout or fan-out read. These routes are unauthenticated
 * and each fans out to Wix, so the resolved client address (or 'unknown-client' when unconfigured in
 * production) bounds bursts per Worker isolate.
 */

const THROTTLED_MESSAGE = 'Too many checkout attempts. Please wait and try again.';
const ONE_MINUTE = 60;
const TEN_MINUTES = 10 * 60;

/** `perAddress` for a resolved client address; `shared` for `unknown-client`. */
const LIMITS = {
  // A visitor re-resolves the departure whenever the slot or the add-ons change, so this one is roomy.
  'wix-booking-checkout-ip': { perAddress: 30, shared: 240 },
  'subscription-checkout-ip': { perAddress: 10, shared: 60 },
  'wix-gift-card-checkout-ip': { perAddress: 10, shared: 60 },
  'wix-voucher-verify-ip': { perAddress: 20, shared: 120 },
  'wix-slots-read-ip': { perAddress: 120, shared: 600 },
  'wix-my-bookings-ip': { perAddress: 30, shared: 240 },
  'wix-loyalty-account-ip': { perAddress: 30, shared: 240 },
  'wix-loyalty-convert-ip': { perAddress: 10, shared: 60 },
  'wix-loyalty-claim-ip': { perAddress: 10, shared: 60 },
  'wix-loyalty-reconcile-ip': { perAddress: 15, shared: 120 },
  'wix-loyalty-referral-claim-ip': { perAddress: 10, shared: 40 },
  'wix-loyalty-referral-settle-ip': { perAddress: 15, shared: 120 },
  'wix-loyalty-health-ip': { perAddress: 15, shared: 120 },
  'wix-loyalty-guest-benefits-ip': { perAddress: 12, shared: 90 },
} as const;

/** Short-window burst ceiling on high-fanout read routes (each uncached /api/slots read fans out 6-7× to Wix). */
const BURST_LIMITS: Partial<Record<WixCheckoutStartScope, { perAddress: number; shared: number; windowSeconds: number }>> = {
  'wix-slots-read-ip': { perAddress: 25, shared: 120, windowSeconds: ONE_MINUTE },
};

export type WixCheckoutStartScope = keyof typeof LIMITS;

export function wixCheckoutStartRule(request: Request, scope: WixCheckoutStartScope): RateLimitRule {
  const client = rateLimitClientAddress(request);
  const limit = shouldUseSharedRateLimit(client) ? LIMITS[scope].shared : LIMITS[scope].perAddress;
  return { scope, subject: client, limit, windowSeconds: TEN_MINUTES };
}

/** Counts one checkout start (and any configured short-window burst cap). */
export async function throttleWixCheckoutStart(request: Request, scope: WixCheckoutStartScope): Promise<RateLimitDecision> {
  const rule = wixCheckoutStartRule(request, scope);
  const burst = BURST_LIMITS[scope];
  if (!burst) return consumeRateLimit(rule);
  const burstLimit = shouldUseSharedRateLimit(rule.subject) ? burst.shared : burst.perAddress;
  const [windowDecision, burstDecision] = await Promise.all([
    consumeRateLimit(rule),
    consumeRateLimit({
      scope: `${scope}-burst`,
      subject: rule.subject,
      limit: burstLimit,
      windowSeconds: burst.windowSeconds,
    }),
  ]);
  if (!burstDecision.allowed && !windowDecision.allowed) {
    return { allowed: false, retryAfterSeconds: Math.max(windowDecision.retryAfterSeconds, burstDecision.retryAfterSeconds) };
  }
  return !burstDecision.allowed ? burstDecision : windowDecision;
}

/** Counts one attempt against an arbitrary non-IP subject (e.g. a normalized voucher code). */
export async function throttleWixSubject(
  scope: string,
  subject: string,
  limit: number,
  windowSeconds = TEN_MINUTES
): Promise<RateLimitDecision> {
  return consumeRateLimit({ scope, subject, limit, windowSeconds });
}

/** The 429 a refused checkout start or code verification gets. */
export function wixCheckoutThrottledResponse(
  decision: RateLimitDecision,
  message = THROTTLED_MESSAGE
): NextResponse {
  return NextResponse.json({ error: message }, { status: 429, headers: rateLimitHeaders(decision) });
}
