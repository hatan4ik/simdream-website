import { NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { getMemberWingmanReferralStatus } from '@/lib/wix/loyalty-referral';
import { WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';

export const dynamic = 'force-dynamic';

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * Returns the authenticated member's Wingman referral unlock status, signed referral code
 * (only when the member has >= 1 qualifying flight or earned credits, for §30A compliance),
 * and current-year rewarded referral count.
 */
export async function GET(request: Request) {
  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-account-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many Crew Club referral requests. Please wait and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(throttle.retryAfterSeconds),
          ...PRIVATE_NO_STORE,
        },
      }
    );
  }

  let authenticated;
  try {
    authenticated = await requireAuthenticatedUser(request);
  } catch (error) {
    if (error instanceof WixMemberAuthUnavailableError) {
      return NextResponse.json(
        { error: 'Member authentication is temporarily unavailable.' },
        { status: 503, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Wingman referral auth failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Wingman referral status is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }
  if (!authenticated.emailVerified) {
    return NextResponse.json(
      { error: 'Confirm your email address to access Crew Club referrals.' },
      { status: 403, headers: PRIVATE_NO_STORE }
    );
  }

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json({ enabled: false }, { headers: PRIVATE_NO_STORE });
  }

  try {
    const status = await getMemberWingmanReferralStatus({
      memberId: authenticated.id,
      contactId: authenticated.contactId,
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
