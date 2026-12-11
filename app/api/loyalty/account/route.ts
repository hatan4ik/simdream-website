import { NextResponse } from 'next/server';
import { requireVerifiedMember } from '@/lib/auth/request-auth';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { resolveMemberCrewClubSnapshot } from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { listMemberWixLoyaltyCoupons } from '@/lib/wix/loyalty-coupon-convert';
import { extractBearerToken } from '@/lib/wix/loyalty-cron-auth';
import { listMemberLoyaltyGiftCards } from '@/lib/wix/loyalty-gift-card-convert';
import { getMemberWingmanReferralStatus } from '@/lib/wix/loyalty-referral';

export const dynamic = 'force-dynamic';

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * Returns the authenticated member's SimDream Crew Club Flight Points balance,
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

  const auth = await requireVerifiedMember(request, {
    logContext: 'Crew Club account auth failed',
    unavailableError: 'Crew Club account is temporarily unavailable.',
    unverifiedError: 'Confirm your email address to access Crew Club benefits.',
  });
  if (!auth.ok) return auth.response;
  const authenticated = auth.user;

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json({ enabled: false }, { headers: PRIVATE_NO_STORE });
  }

  try {
    const includeParam = new URL(request.url).searchParams.get('include') ?? '';
    const includes = new Set(includeParam.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean));
    const includeReferral = includes.has('referral');
    const includeVouchers = includes.has('vouchers');
    const memberAccessToken = extractBearerToken(request);

    const snapshot = await resolveMemberCrewClubSnapshot(authenticated);
    const [referral, vouchers, giftCards] = await Promise.all([
      includeReferral
        ? getMemberWingmanReferralStatus({
            memberId: authenticated.id,
            contactId: authenticated.contactId,
            snapshot,
          }).catch(() => null)
        : Promise.resolve(null),
      includeVouchers
        ? listMemberWixLoyaltyCoupons({
            accountId: snapshot.accountId,
            memberId: authenticated.id,
            memberAccessToken,
          }).catch(() => [])
        : Promise.resolve([]),
      includeVouchers && authenticated.email
        ? listMemberLoyaltyGiftCards(authenticated.email).catch(() => [])
        : Promise.resolve([]),
    ]);
    const nextGiftCardEligibleAt = null;

    return NextResponse.json(
      {
        enabled: true,
        ...snapshot,
        ...(referral ? { referral } : {}),
        ...(includeVouchers ? { vouchers, giftCards, nextGiftCardEligibleAt } : {}),
      },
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
