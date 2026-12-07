import React from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ServerIsraelTodayProvider } from '@/components/booking/ServerIsraelToday';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { buildLocalizedPageMetadata } from '@/lib/seo/request-locale';
import { isWixBirthdayPricingProviderEnabled } from '@/lib/wix/birthday-pricing-config';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedPageMetadata('book');
}

/**
 * Supplies Israel's date and Wix birthday pricing capability for the first HTML so `/book` paints
 * its calendar and birthday banner state before any script loads. `connection()` makes the reading
 * per request: a prerender must never freeze a build-time date or flag here.
 * Live departures are not read here; the browser fetches `/api/slots`, uncached, after hydration.
 */
export default async function BookLayout({ children }: { children: React.ReactNode }) {
  await connection();
  return (
    <ServerIsraelTodayProvider
      value={israelToday()}
      birthdayDiscountEnabled={isWixBirthdayPricingProviderEnabled()}
      loyaltyEnabled={isWixBirthdayPricingProviderEnabled() && isWixLoyaltyFlagEnabled()}
    >
      {children}
    </ServerIsraelTodayProvider>
  );
}
