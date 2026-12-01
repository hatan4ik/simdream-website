import { NextResponse } from 'next/server';
import { CheckoutError } from '@/lib/booking/checkout-service';
import { startBookingCheckout, startVoucherCheckout } from '@/lib/booking/checkout-runtime';
import { throttleCheckout } from '@/lib/booking/checkout-throttle';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { isPaymentsConfiguredNow, requirePaymentsEnabled } from '@/lib/stripe';
import { checkoutRequestSchema, validationError } from '@/lib/validation';
import {
  createWixGiftCardCheckout,
  isWixAvailabilityAdapterEnabled,
  isWixConfigured,
  scheduleWixCheckoutShadow,
} from '@/lib/wix';
import {
  throttleWixCheckoutStart,
  wixCheckoutThrottledResponse,
} from '@/lib/wix/checkout-start-throttle';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';

export const runtime = 'nodejs';

/** The largest real checkout (every text field at its limit, non-Latin script) is under 10 KiB. */
const CHECKOUT_MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  // Refused before the throttle, like any body that fails validation: it spends no allowance.
  const read = await readJsonBody(request, { maxBytes: CHECKOUT_MAX_BODY_BYTES, requireJsonContentType: true });
  if (!read.ok) return read.response;

  const parsed = checkoutRequestSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400 });
  }

  // When the public calendar is intersected with Wix Bookings, only Wix may
  // create the appointment. A local Stripe/Supabase reservation would otherwise
  // occupy a different calendar and re-open the same simulator time in Wix.
  if (parsed.data.kind === 'booking' && isWixAvailabilityAdapterEnabled()) {
    return NextResponse.json(
      { error: 'Wix Bookings is the active calendar authority. Complete this reservation in Wix checkout.' },
      { status: 409 }
    );
  }

  // When running on the Wix Headless platform (where Stripe is not configured),
  // gift voucher purchases route directly to the native Wix Gift Cards cart & checkout.
  const isWixGiftCardCheckout = parsed.data.kind === 'voucher' && !isPaymentsConfiguredNow() && isWixConfigured();

  // A fully funded voucher is an already-paid tender. All card transactions
  // require Stripe plus webhook configuration before any pending record is made.
  const requiresCardPayment =
    !isWixGiftCardCheckout &&
    (parsed.data.kind === 'voucher' ||
      (parsed.data.kind === 'booking' && !parsed.data.voucherCode));
  if (requiresCardPayment) {
    const paymentsDisabled = requirePaymentsEnabled();
    if (paymentsDisabled) return paymentsDisabled;
  }

  // Every checkout (local card/voucher or Wix Gift Card) is throttled before creating upstream state.
  // Wix Gift Cards uses the in-process fallback throttle so Wix Managed Hosting stays bounded without Supabase.
  if (isWixGiftCardCheckout) {
    const decision = await throttleWixCheckoutStart(request, 'wix-gift-card-checkout-ip');
    if (!decision.allowed) return wixCheckoutThrottledResponse(decision);
  } else {
    const throttled = await throttleCheckout(request, parsed.data);
    if (throttled) return throttled;
  }

  try {
    const result =
      parsed.data.kind === 'booking'
        ? await startBookingCheckout(request, parsed.data)
        : isWixGiftCardCheckout
          ? await createWixGiftCardCheckout(parsed.data)
          : await startVoucherCheckout(request, parsed.data);

    // This is a diagnostic-only, feature-flagged Wix visitor read. Next's
    // `after()` keeps it outside the customer response, and it receives no
    // customer identity, payment, voucher, or booking-record data.
    if (parsed.data.kind === 'booking') {
      const pkg = SIMULATOR_PACKAGES.find((item) => item.id === parsed.data.packageId);
      if (pkg) {
        scheduleWixCheckoutShadow({
          packageId: pkg.id,
          bookingDate: parsed.data.bookingDate,
          startTime: parsed.data.startTime,
          durationMinutes: pkg.durationMinutes,
        });
      }
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof CheckoutError) {
      // A refusal for too many unpaid holds is about this customer's state: never cache it.
      const headers = error.status === 429 ? { 'Cache-Control': 'no-store' } : undefined;
      return NextResponse.json({ error: error.message }, { status: error.status, headers });
    }
    console.error('Checkout initialization failed', error);
    return NextResponse.json({ error: 'Unable to start checkout. Please try again.' }, { status: 503 });
  }
}
