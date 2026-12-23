import { NextResponse } from 'next/server';
// First among the birthday modules so this route shares the birthday server chunk
// instead of duplicating zod in the Wix worker (tests/unit/worker-bundle-rules.test.ts).
import { getWixBirthdayPricingProviderConfig } from '@/lib/wix/birthday-pricing-server';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { readTextBody } from '@/lib/http/read-json-body';
import { evaluateBirthdayCouponViolationsWithBookings } from '@/lib/wix/birthday-coupon-validation';
import { verifiedWixEcomValidationRequest } from '@/lib/wix/birthday-pricing-provider-auth';

// Wix's external eCommerce Validations service plugin sends an RS256-signed JWT
// in a text/plain POST body to `{DEPLOYMENT-URI}/v1/get-violations`.
export const dynamic = 'force-dynamic';

/** A signed Wix eCom validation JWT is a few KiB; refuse oversized bodies before buffering. */
const VALIDATIONS_JWT_MAX_BODY_BYTES = 64 * 1024;

export async function POST(request: Request) {
  const read = await readTextBody(request, { maxBytes: VALIDATIONS_JWT_MAX_BODY_BYTES });
  if (!read.ok) return read.response;

  const config = getWixBirthdayPricingProviderConfig();
  if (!config) {
    return NextResponse.json(
      { error: 'Validation provider is not configured.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const validationRequest = await verifiedWixEcomValidationRequest(read.text, config);
  if (!validationRequest) {
    return NextResponse.json(
      { error: 'Invalid Wix validation-provider request.' },
      { status: 401, headers: PRIVATE_NO_STORE }
    );
  }

  try {
    const result = await evaluateBirthdayCouponViolationsWithBookings(validationRequest, config);
    return NextResponse.json(result, {
      status: 200,
      headers: PRIVATE_NO_STORE,
    });
  } catch (error) {
    console.error('Wix eCommerce validation evaluation failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Validation provider is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
