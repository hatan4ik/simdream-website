import { NextResponse } from 'next/server';
import { getBearerToken as extractBearerToken, requireVerifiedMember } from '@/lib/auth/request-auth';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { throttleRequest } from '@/lib/security/throttle';
import { giftCertificateAmount, giftCertificatePackageById } from '@/lib/catalog/gift-voucher-packages';
import { listMemberGiftCertificates } from '@/lib/wix/gift-certificate-fulfillment';
import { resolveMemberCrewClubSnapshot } from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { listMemberWixLoyaltyCoupons } from '@/lib/wix/loyalty-coupon-convert';
import { listMemberLoyaltyGiftCards } from '@/lib/wix/loyalty-gift-card-convert';
import { getMemberWingmanReferralStatus } from '@/lib/wix/loyalty-referral';

export const dynamic = 'force-dynamic';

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

    const snapshot = await resolveMemberCrewClubSnapshot(authenticated);
    const [referral, loyaltyVouchers, giftCards, giftCertificates] = await Promise.all([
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
      includeVouchers
        ? listMemberGiftCertificates({
            contactId: authenticated.contactId,
            email: authenticated.email,
          }).catch(() => [])
        : Promise.resolve([]),
    ]);
    const certificateVouchers = giftCertificates.map((cert) => {
      const pkg = giftCertificatePackageById(cert.packageId);
      return {
        id: cert.id,
        code: cert.code,
        name: pkg ? `Flight Gift Certificate (${pkg.durationMinutes}m)` : 'Flight Gift Certificate',
        amountIls: pkg ? giftCertificateAmount(pkg) : 0,
        scope: 'flight' as const,
        status: cert.status === 'ISSUED' ? ('ACTIVE' as const) : cert.status === 'REDEEMED' ? ('APPLIED' as const) : ('ARCHIVED' as const),
        createdAt: cert.createdAt,
        ...(cert.packageId ? { packageId: cert.packageId } : {}),
      };
    });
    const vouchers = [...certificateVouchers, ...loyaltyVouchers];
    const nextGiftCardEligibleAt = null;

    return NextResponse.json(
      {
        enabled: true,
        ...snapshot,
        ...(referral ? { referral } : {}),
        ...(includeVouchers ? { vouchers, giftCards, giftCertificates, nextGiftCardEligibleAt } : {}),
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
