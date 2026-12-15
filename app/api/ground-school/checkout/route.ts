import { NextResponse } from 'next/server';
import { CheckoutError } from '@/lib/wix/cart-v2-server';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleRequest } from '@/lib/security/throttle';
import { groundSchoolCheckoutSchema, validationError } from '@/lib/validation';
import { isWixConfigured } from '@/lib/wix/config';
import { createGroundSchoolWixCheckout } from '@/lib/wix/ground-school';

export const runtime = 'nodejs';

const CHECKOUT_MAX_BODY_BYTES = 16 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * Ground School online tuition registration & payment checkout.
 * Creates a Wix eCommerce Cart V2 for the authoritative ILS Ground School course product,
 * stamps customer contact + consent confirmation, and returns a hosted Wix Checkout URL.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) {
    crossOrigin.headers.set('Cache-Control', 'private, no-store');
    return crossOrigin;
  }

  const read = await readJsonBody(request, { maxBytes: CHECKOUT_MAX_BODY_BYTES, requireJsonContentType: true });
  if (!read.ok) return read.response;

  const parsed = groundSchoolCheckoutSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400, headers: PRIVATE_NO_STORE });
  }

  if (!isWixConfigured()) {
    return NextResponse.json(
      { error: 'Online registration payment is temporarily unavailable. Please submit the inquiry form below.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const limited = await throttleRequest(request, 'ground-school-checkout-ip', {
    headers: PRIVATE_NO_STORE,
  });
  if (limited) return limited;

  try {
    const result = await createGroundSchoolWixCheckout(parsed.data);
    return NextResponse.json(result, { status: 201, headers: PRIVATE_NO_STORE });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json(
        { error: error.message, ...(error.code ? { code: error.code } : {}) },
        { status: error.status, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Ground School checkout initialization failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Unable to open registration checkout right now. Please try again.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
