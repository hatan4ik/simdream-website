import { NextResponse } from 'next/server';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { readJsonBody } from '@/lib/http/read-json-body';
import { BOOKING_HORIZON_MESSAGE, isBeyondBookingHorizon } from '@/lib/scheduler/booking-horizon';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import {
  resolveWixBookingCheckout,
  WixBookingUnavailableError,
  wixBookingCheckoutSchema,
} from '@/lib/wix/booking-checkout';
import { throttleRequest } from '@/lib/security/throttle';

/** A package, a departure and up to 20 add-on ids: about 2 KiB at most. */
const WIX_BOOKING_CHECKOUT_MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, { maxBytes: WIX_BOOKING_CHECKOUT_MAX_BODY_BYTES, requireJsonContentType: true });
  // Only an oversized or non-JSON-typed body is refused here: malformed JSON still gets the schema's 400 below.
  if (!read.ok && read.response.status !== 400) return read.response;
  const input = wixBookingCheckoutSchema.safeParse(read.ok ? read.body : null);
  if (!input.success) {
    return NextResponse.json({ error: 'Use a valid package, date, and departure time.' }, { status: 400, headers: PRIVATE_NO_STORE });
  }
  const today = israelToday();
  if (input.data.bookingDate < today) {
    return NextResponse.json({ error: 'Past dates cannot be booked.' }, { status: 400, headers: PRIVATE_NO_STORE });
  }
  if (isBeyondBookingHorizon(input.data.bookingDate, today)) {
    return NextResponse.json({ error: BOOKING_HORIZON_MESSAGE }, { status: 400, headers: PRIVATE_NO_STORE });
  }

  // Counted only for a request the schema accepts, and before any Wix read.
  const limited = await throttleRequest(request, 'wix-booking-checkout-ip', { headers: PRIVATE_NO_STORE });
  if (limited) return limited;

  try {
    const checkout = await resolveWixBookingCheckout(input.data);
    return NextResponse.json(checkout, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    if (error instanceof WixBookingUnavailableError) {
      return NextResponse.json(
        { error: 'That departure is no longer available. Please choose another time.' },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Wix booking checkout lookup failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Online booking is temporarily unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE });
  }
}
