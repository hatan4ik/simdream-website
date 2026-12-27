import { NextResponse } from 'next/server';
import { handleWixCheckoutPost, PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { CheckoutError } from '@/lib/wix/cart-v2-server';
import { groundSchoolCheckoutSchema } from '@/lib/validation';
import { isWixConfigured } from '@/lib/wix/config';
import { createGroundSchoolWixCheckout } from '@/lib/wix/ground-school';

export const runtime = 'nodejs';

/**
 * Ground School online tuition registration & payment checkout.
 * Creates a Wix eCommerce Cart V2 for the authoritative ILS Ground School course product,
 * stamps customer contact + consent confirmation, and returns a hosted Wix Checkout URL.
 */
export function POST(request: Request) {
  return handleWixCheckoutPost(request, {
    scope: 'ground-school-checkout-ip',
    throttleAfterValidation: true,
    schema: groundSchoolCheckoutSchema,
    isConfigured: isWixConfigured,
    unavailableMessage: 'Online registration payment is temporarily unavailable. Please submit the inquiry form below.',
    failureLogLabel: 'Ground School checkout initialization failed',
    failureMessage: 'Unable to open registration checkout right now. Please try again.',
    mapError: (error) =>
      error instanceof CheckoutError
        ? NextResponse.json(
            { error: error.message, ...(error.code ? { code: error.code } : {}) },
            { status: error.status, headers: PRIVATE_NO_STORE }
          )
        : null,
    execute: createGroundSchoolWixCheckout,
  });
}
