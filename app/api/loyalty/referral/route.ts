import { NextResponse } from 'next/server';
import { requireVerifiedMember } from '@/lib/auth/request-auth';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { throttleRequest } from '@/lib/security/throttle';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { getMemberWingmanReferralStatus } from '@/lib/wix/loyalty-referral';

export const dynamic = 'force-dynamic';

/**
 * Returns the authenticated member's Wingman referral unlock status, signed referral code
 * (only when the member has >= 1 qualifying flight or earned credits, for §30A compliance),
 * and current-year rewarded referral count.
 */
export async function GET(request: Request) {
  const limited = await throttleRequest(request, 'wix-loyalty-account-ip', {
    tooManyMessage: 'Too many Crew Club referral requests. Please wait and try again.',
    headers: PRIVATE_NO_STORE,
  });
  if (limited) return limited;

  const auth = await requireVerifiedMember(request, {
    logContext: 'Wingman referral auth failed',
    unavailableError: 'Wingman referral status is temporarily unavailable.',
    unverifiedError: 'Confirm your email address to access Crew Club referrals.',
  });
  if (!auth.ok) return auth.response;
  const authenticated = auth.user;

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json({ enabled: false }, { headers: PRIVATE_NO_STORE });
  }

  try {
    const status = await getMemberWingmanReferralStatus({
      memberId: authenticated.id,
      contactId: authenticated.contactId,
      email: authenticated.email,
    });
    return NextResponse.json({ enabled: true, ...status }, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Wingman referral status lookup failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Wingman referral status is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
