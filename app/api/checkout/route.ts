import { NextResponse } from 'next/server';
import { CheckoutError } from '@/lib/booking/checkout-error';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { validationError, voucherCheckoutSchema } from '@/lib/validation';
import { createWixGiftCardCheckout, isWixConfigured } from '@/lib/wix';
import {
  throttleWixCheckoutStart,
  wixCheckoutThrottledResponse,
} from '@/lib/wix/checkout-start-throttle';

export const runtime = 'nodejs';

/** The largest real checkout (every text field at its limit, non-Latin script) is under 10 KiB. */
const CHECKOUT_MAX_BODY_BYTES = 16 * 1024;

/**
 * Wix Gift Card checkout entry point (`kind: 'voucher'`).
 * Flight bookings are reserved exclusively through Wix Bookings (`/api/wix/bookings/checkout`
 * and browser Cart V2); this route refuses `kind: 'booking'` with HTTP 409.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, { maxBytes: CHECKOUT_MAX_BODY_BYTES, requireJsonContentType: true });
  if (!read.ok) return read.response;

  if (
    read.body !== null &&
    typeof read.body === 'object' &&
    !Array.isArray(read.body) &&
    (read.body as Record<string, unknown>).kind === 'booking'
  ) {
    return NextResponse.json(
      { error: 'Online booking is required for this live calendar. Complete this reservation through checkout.' },
      { status: 409 }
    );
  }

  const parsed = voucherCheckoutSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400 });
  }

  if (!isWixConfigured()) {
    return NextResponse.json(
      { error: 'Online payments are temporarily unavailable. Please contact us to book.' },
      { status: 503 }
    );
  }

  const decision = await throttleWixCheckoutStart(request, 'wix-gift-card-checkout-ip');
  if (!decision.allowed) return wixCheckoutThrottledResponse(decision);

  try {
    const result = await createWixGiftCardCheckout(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Wix gift card checkout initialization failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Unable to start checkout. Please try again.' }, { status: 503 });
  }
}
