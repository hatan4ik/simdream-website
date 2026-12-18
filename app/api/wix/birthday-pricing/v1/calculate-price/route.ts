import { NextResponse } from 'next/server';
import { readTextBody } from '@/lib/http/read-json-body';
import { verifiedWixBirthdayPricingBooking } from '@/lib/wix/birthday-pricing-provider-auth';
import {
  calculateWixBookingPrice,
  getWixBirthdayPricingProviderConfig,
} from '@/lib/wix/birthday-pricing-server';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';

// Wix's external Bookings Pricing provider sends an RS256-signed JWT in a
// text/plain POST body to exactly `{DEPLOYMENT-URI}/v1/calculate-price`.
export const dynamic = 'force-dynamic';

/** A signed Wix pricing JWT is a few KiB; refuse oversized bodies before buffering into Worker memory. */
const PRICING_JWT_MAX_BODY_BYTES = 64 * 1024;

export async function POST(request: Request) {
  const read = await readTextBody(request, { maxBytes: PRICING_JWT_MAX_BODY_BYTES });
  if (!read.ok) return read.response;

  const config = getWixBirthdayPricingProviderConfig();
  if (!config) {
    return NextResponse.json({ error: 'Pricing provider is not configured.' }, { status: 503, headers: PRIVATE_NO_STORE });
  }

  const booking = await verifiedWixBirthdayPricingBooking(read.text, config);
  if (!booking) {
    return NextResponse.json({ error: 'Invalid Wix pricing-provider request.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }

  try {
    const decision = await calculateWixBookingPrice(booking, { config });
    if (!decision.ok) {
      return NextResponse.json({ error: 'Wix booking could not be priced.' }, { status: 400, headers: PRIVATE_NO_STORE });
    }
    return NextResponse.json({ calculatedPrice: decision.calculatedPrice }, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Wix birthday pricing calculation failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Pricing provider is temporarily unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE });
  }
}
