import { NextResponse } from 'next/server';
import { getBearerToken as extractBearerToken, requireVerifiedMember } from '@/lib/auth/request-auth';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { throttleRequest } from '@/lib/security/throttle';
import {
  listMemberGiftCertificates,
  toMemberGiftCertificateVouchers,
} from '@/lib/wix/gift-certificate-fulfillment';
import { resolveMemberCrewClubSnapshot } from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { listMemberWixLoyaltyCoupons } from '@/lib/wix/loyalty-coupon-convert';
import { listMemberLoyaltyGiftCards } from '@/lib/wix/loyalty-gift-card-convert';
import { getMemberWingmanReferralStatus } from '@/lib/wix/loyalty-referral';

export const dynamic = 'force-dynamic';

const logAndFallback = <T>(label: string, fallback: T) => (error: unknown): T => {
  console.warn(label, error instanceof Error ? error.name : 'unknown');
  return fallback;
};

/**
 * Returns the authenticated member's SimDream Crew Club Flight Points balance,
 * rank progression, currency-bonus window, and recent ledger transactions.
 */
export async function GET(request: Request) {
  const limited = await throttleRequest(request, 'wix-loyalty-account-ip', {
    tooManyMessage: 'Too many Crew Club requests. Please wait and try again.',
    headers: PRIVATE_NO_STORE,
  });
  if (limited) return limited;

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

    const [snapshot, giftCards, giftCertificates] = await Promise.all([
      resolveMemberCrewClubSnapshot(authenticated),
      includeVouchers && authenticated.email
        ? listMemberLoyaltyGiftCards(authenticated.email).catch(logAndFallback('Crew Club gift cards lookup failed', []))
        : Promise.resolve([]),
      includeVouchers
        ? listMemberGiftCertificates({
            contactId: authenticated.contactId,
            email: authenticated.email,
          }).catch(logAndFallback('Crew Club gift certificates lookup failed', []))
        : Promise.resolve([]),
    ]);
    const [referral, loyaltyVouchers] = await Promise.all([
      includeReferral
        ? getMemberWingmanReferralStatus({
            memberId: authenticated.id,
            contactId: authenticated.contactId,
            email: authenticated.email,
            snapshot,
          }).catch(logAndFallback('Crew Club referral lookup failed', null))
        : Promise.resolve(null),
      includeVouchers
        ? listMemberWixLoyaltyCoupons({
            accountId: snapshot.accountId,
            memberId: authenticated.id,
            memberAccessToken,
          }).catch(logAndFallback('Crew Club vouchers lookup failed', []))
        : Promise.resolve([]),
    ]);
    const vouchers = [...toMemberGiftCertificateVouchers(giftCertificates), ...loyaltyVouchers];

    return NextResponse.json(
      {
        enabled: true,
        ...snapshot,
        ...(referral ? { referral } : {}),
        ...(includeVouchers ? { vouchers, giftCards, giftCertificates } : {}),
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
