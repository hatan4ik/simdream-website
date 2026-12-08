import { NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { resolveMemberCrewClubSnapshot } from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { listMemberWixLoyaltyCoupons } from '@/lib/wix/loyalty-coupon-convert';
import {
  computeNextGiftCardEligibleAt,
  listMemberLoyaltyGiftCards,
} from '@/lib/wix/loyalty-gift-card-convert';
import { getMemberWingmanReferralStatus } from '@/lib/wix/loyalty-referral';
import { WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';

export const dynamic = 'force-dynamic';

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice('Bearer '.length).trim() : '';
  return token || null;
}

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
    const nextGiftCardEligibleAt = includeVouchers
      ? computeNextGiftCardEligibleAt(snapshot.recentTransactions)
      : null;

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
