import { NextResponse } from 'next/server';
import { getBearerToken, requireVerifiedMember } from '@/lib/auth/request-auth';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { throttleRequest } from '@/lib/security/throttle';
import { listWixMemberBookings } from '@/lib/wix/member-bookings';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const limited = await throttleRequest(request, 'wix-my-bookings-ip', {
    tooManyMessage: 'Too many booking lookups. Please wait and try again.',
    headers: PRIVATE_NO_STORE,
  });
  if (limited) return limited;

  const accessToken = getBearerToken(request);
  if (!accessToken) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }

  const auth = await requireVerifiedMember(request, {
    logContext: 'My booking lookup auth failed',
    unavailableError: 'Booking data is temporarily unavailable.',
    unverifiedError: 'Confirm your email address to access member purchases.',
    unverifiedCode: 'emailNotConfirmed',
  });
  if (!auth.ok) return auth.response;
  const authenticated = auth.user;

  if (!authenticated.email) {
    return NextResponse.json(
      { error: 'Confirm your email address to access member purchases.', code: 'emailNotConfirmed' },
      { status: 403, headers: PRIVATE_NO_STORE }
    );
  }

  try {
    return NextResponse.json(await listWixMemberBookings(accessToken, new Date(), authenticated), {
      headers: PRIVATE_NO_STORE,
    });
  } catch (error) {
    console.error('My booking lookup failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Booking data is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
