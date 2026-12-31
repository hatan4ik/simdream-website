import { NextResponse } from 'next/server';
import { handleWixCheckoutPost, NO_STORE, PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { voucherCheckoutSchema } from '@/lib/validation';
import { isWixConfigured } from '@/lib/wix/config';
import { CheckoutError } from '@/lib/wix/cart-v2-server';
import { createWixGiftCardCheckout } from '@/lib/wix/gift-cards';

export const runtime = 'nodejs';

/**
 * Wix Gift Card checkout entry point (`kind: 'voucher'`).
 * Flight bookings are reserved exclusively through Wix Bookings (`/api/wix/bookings/checkout`
 * and browser Cart V2); this route refuses `kind: 'booking'` with HTTP 409.
 */
export function POST(request: Request) {
  return handleWixCheckoutPost(request, {
    scope: 'wix-gift-card-checkout-ip',
    throttleAfterValidation: true,
    throttleHeaders: NO_STORE,
    schema: voucherCheckoutSchema,
    isConfigured: isWixConfigured,
    unavailableMessage: 'Online payments are temporarily unavailable. Please contact us to book.',
    failureLogLabel: 'Wix gift card checkout initialization failed',
    failureMessage: 'Unable to start checkout. Please try again.',
    rejectBody: (body) =>
      body !== null &&
      typeof body === 'object' &&
      !Array.isArray(body) &&
      (body as Record<string, unknown>).kind === 'booking'
        ? NextResponse.json(
            { error: 'Online booking is required for this live calendar. Complete this reservation through checkout.' },
            { status: 409, headers: PRIVATE_NO_STORE }
          )
        : null,
    mapError: (error) =>
      error instanceof CheckoutError
        ? NextResponse.json(
            { error: error.message, ...(error.code ? { code: error.code } : {}) },
            { status: error.status, headers: PRIVATE_NO_STORE }
          )
        : null,
    execute: createWixGiftCardCheckout,
  });
}
