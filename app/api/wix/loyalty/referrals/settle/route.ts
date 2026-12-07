import { NextResponse } from 'next/server';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { getWixLoyaltyCronSecret, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { settleEligibleWingmanReferrals } from '@/lib/wix/loyalty-referral';

export const dynamic = 'force-dynamic';

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization')?.trim();
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() || null;
}

/**
 * Constant-time string comparison via SHA-256 digests and XOR accumulation so
 * secret length and prefix mismatches cannot leak via response timing.
 */
async function constantTimeSecretEqual(candidate: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(candidate)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const bytesA = new Uint8Array(digestA);
  const bytesB = new Uint8Array(digestB);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i]! ^ bytesB[i]!;
  }
  return diff === 0;
}

/**
 * Scheduled job endpoint settling eligible paid Wingman referrals >= 24h after completion
 * by minting an idempotent ₪100 Wix Gift Card for each qualifying referrer.
 * Authenticated exclusively via `WIX_LOYALTY_CRON_SECRET` Bearer token.
 */
export async function POST(request: Request) {
  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-referral-settle-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many Wingman settlement requests. Please wait and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(throttle.retryAfterSeconds),
          ...PRIVATE_NO_STORE,
        },
      }
    );
  }

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json(
      { error: 'Wingman referral settlement is not enabled.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const cronSecret = getWixLoyaltyCronSecret();
  if (!cronSecret) {
    return NextResponse.json(
      { error: 'Wingman referral settlement is not configured.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const bearer = extractBearerToken(request);
  const authorized = Boolean(bearer && (await constantTimeSecretEqual(bearer, cronSecret)));
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }

  try {
    const result = await settleEligibleWingmanReferrals();
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Wingman referral settlement failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Wingman referral settlement is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
