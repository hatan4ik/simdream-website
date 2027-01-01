import { NextResponse } from 'next/server';
import { isAuthorizedLoyaltyCronRequest } from '@/lib/auth/request-auth';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { throttleRequest } from '@/lib/security/throttle';
import { getWixLoyaltyCronSecret, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { runLoyaltyEmailRetrySweep } from '@/lib/wix/loyalty-sweep';

export const dynamic = 'force-dynamic';

/**
 * Cron-authenticated retry sweep for recent `PromoAndReferralLedger` Gift Card & Wingman
 * reward rows whose email delivery previously failed (`emailFailedAt:*`).
 */
export async function POST(request: Request) {
  const cronSecret = getWixLoyaltyCronSecret();
  const authorized = cronSecret ? await isAuthorizedLoyaltyCronRequest(request, cronSecret) : false;
  if (!authorized) {
    const limited = await throttleRequest(request, 'wix-loyalty-sweep-ip', {
      tooManyMessage: 'Too many Crew Club sweep requests. Please wait and try again.',
      headers: PRIVATE_NO_STORE,
    });
    if (limited) return limited;
  }

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json(
      { error: 'Crew Club email retry sweep is not enabled.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!cronSecret) {
    return NextResponse.json(
      { error: 'Crew Club email retry sweep is not configured.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }

  try {
    const result = await runLoyaltyEmailRetrySweep();
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Crew Club email retry sweep failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club email retry sweep is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
