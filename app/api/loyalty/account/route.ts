import { NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { resolveMemberCrewClubSnapshot } from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { getMemberWingmanReferralStatus } from '@/lib/wix/loyalty-referral';
import { WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';

export const dynamic = 'force-dynamic';

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * Returns the authenticated member's SimDream Crew Club Flight Credits balance,
 * rank progression, currency-bonus window, and recent ledger transactions.
 */
export async function GET(request: Request) {
  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-account-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many Crew Club requests. Please wait and try again.' },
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
    console.error('Crew Club account auth failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club account is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }
  if (!authenticated.emailVerified) {
    return NextResponse.json(
      { error: 'Confirm your email address to access Crew Club benefits.' },
      { status: 403, headers: PRIVATE_NO_STORE }
    );
  }

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json({ enabled: false }, { headers: PRIVATE_NO_STORE });
  }

  try {
    const includeReferral = new URL(request.url).searchParams.get('include') === 'referral';
    const snapshot = await resolveMemberCrewClubSnapshot(authenticated);
    const referral = includeReferral
      ? await getMemberWingmanReferralStatus({
          memberId: authenticated.id,
          contactId: authenticated.contactId,
          snapshot,
        }).catch(() => null)
      : null;
    return NextResponse.json(
      { enabled: true, ...snapshot, ...(referral ? { referral } : {}) },
      { headers: PRIVATE_NO_STORE }
    );
  } catch (error) {
    console.error('Crew Club account lookup failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club account is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
