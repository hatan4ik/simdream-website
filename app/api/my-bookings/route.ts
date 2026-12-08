import { NextResponse } from 'next/server';
import { getBearerToken, requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { throttleWixCheckoutStart, wixCheckoutThrottledResponse } from '@/lib/wix/checkout-start-throttle';
import { listWixMemberBookings } from '@/lib/wix/member-bookings';

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const throttle = await throttleWixCheckoutStart(request, 'wix-my-bookings-ip');
  if (!throttle.allowed) {
    return wixCheckoutThrottledResponse(throttle, 'Too many booking lookups. Please wait and try again.');
  }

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
