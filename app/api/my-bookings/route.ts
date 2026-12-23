import { NextResponse } from 'next/server';
import { getBearerToken, requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { throttleRequest } from '@/lib/security/throttle';
import { listWixMemberBookings } from '@/lib/wix/member-bookings';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const limited = await throttleRequest(request, 'wix-my-bookings-ip', {
    tooManyMessage: 'Too many booking lookups. Please wait and try again.',
  });
  if (limited) return limited;

  try {
    const authenticated = await requireAuthenticatedUser(request);
    if (!authenticated) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
    }
    if (!authenticated.emailVerified || !authenticated.email) {
      return NextResponse.json(
        { error: 'Confirm your email address to access member purchases.', code: 'emailNotConfirmed' },
        { status: 403, headers: PRIVATE_NO_STORE }
      );
    }
    const accessToken = getBearerToken(request);
    if (!accessToken) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
    }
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
