import { NextResponse } from 'next/server';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { getWixLoyaltyCronSecret, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { isAuthorizedLoyaltyCronRequest } from '@/lib/wix/loyalty-cron-auth';
import { settleEligibleWingmanReferrals } from '@/lib/wix/loyalty-referral';

export const dynamic = 'force-dynamic';

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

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

  const authorized = await isAuthorizedLoyaltyCronRequest(request, cronSecret);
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
