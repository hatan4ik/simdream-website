import { NextResponse } from 'next/server';
import { isBirthdayDiscountEnforceableOnActivePath } from '@/lib/discounts/birthday';
import { isWixAvailabilityAdapterEnabled } from '@/lib/wix/config';
import { isWixBirthdayPricingProviderEnabled } from '@/lib/wix/birthday-pricing-server';

// The answer follows a runtime environment flag, so it is never prerendered at build time.
export const dynamic = 'force-dynamic';

/**
 * Tells the public Offers page whether the live checkout can apply the birthday discount, so the page
 * never advertises one it cannot honour. Public and read-only: it exposes one boolean.
 */
export async function GET() {
  const wixAuthoritative = isWixAvailabilityAdapterEnabled();
  const wixBirthdayPricingProviderEnabled = wixAuthoritative && isWixBirthdayPricingProviderEnabled();
  // Pure Wix checkout: birthday discounts are enforceable only when Wix availability and the
  // Wix Birthday Pricing provider are both active (POST /api/checkout refuses kind: 'booking').
  const birthdayDiscountEnforceable =
    wixAuthoritative &&
    isBirthdayDiscountEnforceableOnActivePath({
      wixAuthoritative,
      wixPathCanEnforce: wixBirthdayPricingProviderEnabled,
    });
  return NextResponse.json(
    {
      birthdayDiscountEnforceable,
      wixBirthdayPricingProviderEnabled,
    },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30' } }
  );
}
