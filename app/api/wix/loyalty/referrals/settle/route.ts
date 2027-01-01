import { NextResponse } from 'next/server';
import { resolveRequestPublicSiteOrigin } from '@/lib/config/public-site-origin';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { throttleRequest } from '@/lib/security/throttle';
import { getWixLoyaltyCronSecret, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { isAuthorizedLoyaltyCronRequest } from '@/lib/auth/request-auth';
import { settleEligibleWingmanReferrals } from '@/lib/wix/loyalty-referral';

export const dynamic = 'force-dynamic';

/**
 * Scheduled job endpoint settling eligible paid Wingman referrals >= 24h after completion
 * by minting an idempotent ₪100 Wix Gift Card for each qualifying referrer.
 * Authenticated exclusively via `WIX_LOYALTY_CRON_SECRET` Bearer token.
 */
export async function POST(request: Request) {
  const cronSecret = getWixLoyaltyCronSecret();
  const authorized = cronSecret ? await isAuthorizedLoyaltyCronRequest(request, cronSecret) : false;
  if (!authorized) {
    const limited = await throttleRequest(request, 'wix-loyalty-referral-settle-ip', {
      tooManyMessage: 'Too many Wingman settlement requests. Please wait and try again.',
      headers: PRIVATE_NO_STORE,
    });
    if (limited) return limited;
  }

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json(
      { error: 'Wingman referral settlement is not enabled.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!cronSecret) {
    return NextResponse.json(
      { error: 'Wingman referral settlement is not configured.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }

  try {
    const result = await settleEligibleWingmanReferrals({ siteOrigin: resolveRequestPublicSiteOrigin(request) });
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Wingman referral settlement failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Wingman referral settlement is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
