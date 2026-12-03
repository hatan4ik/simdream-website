import { NextResponse } from 'next/server';
import { getBearerToken, requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { listWixMemberBookings } from '@/lib/wix/member-bookings';

export async function GET(request: Request) {
  try {
    const authenticated = await requireAuthenticatedUser(request).catch(() => null);
    if (!authenticated) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    if (!authenticated.emailVerified) {
      return NextResponse.json({ error: 'Confirm your email address to access member purchases.' }, { status: 403 });
    }
    const accessToken = getBearerToken(request);
    if (!accessToken) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    return NextResponse.json(await listWixMemberBookings(accessToken), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('My booking lookup failed', error);
    return NextResponse.json({ error: 'Booking data is temporarily unavailable.' }, { status: 503 });
  }
}
