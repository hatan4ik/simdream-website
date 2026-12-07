import { NextResponse } from 'next/server';
import { isBirthdayDiscountEnforceableOnActivePath } from '@/lib/discounts/birthday';
import { isWixAvailabilityAdapterEnabled } from '@/lib/wix/config';
import { isWixBirthdayPricingProviderEnabled } from '@/lib/wix/birthday-pricing-server';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';

// The answer follows a runtime environment flag, so it is never prerendered at build time.
export const dynamic = 'force-dynamic';

/**
 * Tells public pages whether the live checkout can enforce the birthday discount
 * and Crew Club Flight Credits redemption, so the UI never advertises what it cannot honour.
 */
export async function GET() {
  const wixAuthoritative = isWixAvailabilityAdapterEnabled();
  const wixBirthdayPricingProviderEnabled = wixAuthoritative && isWixBirthdayPricingProviderEnabled();
  const wixLoyaltyEnabled = wixBirthdayPricingProviderEnabled && isWixLoyaltyFlagEnabled();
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
      wixLoyaltyEnabled,
    },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30' } }
  );
}
