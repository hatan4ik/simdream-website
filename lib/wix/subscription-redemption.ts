import type { SubscriptionPassId } from '@/lib/data/subscription-passes';
import { subscriptionPassIdForWixPlan } from './catalog';

export type WixSubscriptionBookingPackageId = 'pkg-captain-60' | 'pkg-ultimate-90' | 'pkg-pro-60' | 'pkg-pro-90';

const BOOKING_PACKAGE_IDS: readonly WixSubscriptionBookingPackageId[] = ['pkg-captain-60', 'pkg-ultimate-90', 'pkg-pro-60', 'pkg-pro-90'];

const BOOKING_PACKAGE_BY_PASS: Readonly<Record<SubscriptionPassId, WixSubscriptionBookingPackageId>> = {
  'flight-foundations-5x60': 'pkg-captain-60',
  'advanced-captain-5x90': 'pkg-ultimate-90',
  'atpl-concepts-10x60': 'pkg-captain-60',
  'airline-readiness-10x90': 'pkg-ultimate-90',
  'world-tour-80-10x60': 'pkg-captain-60',
  'world-tour-80-10x90': 'pkg-ultimate-90',
  'pro-interview-3x90': 'pkg-pro-90',
  'pro-interview-5x60': 'pkg-pro-60',
};

function bookingPackageFromPlanName(planName: string | undefined): WixSubscriptionBookingPackageId | null {
  if (!planName) return null;
  const clean = planName.toLowerCase().replace(/\s+/g, '');
  const isPro = clean.includes('pro') || clean.includes('interview');
  if (isPro) {
    if (clean.includes('3x90') || clean.includes('3×90')) return 'pkg-pro-90';
    if (clean.includes('5x60') || clean.includes('5×60')) return 'pkg-pro-60';
    return null;
  }
  if (clean.includes('5x60') || clean.includes('5×60') || clean.includes('10x60') || clean.includes('10×60')) {
    return 'pkg-captain-60';
  }
  if (clean.includes('5x90') || clean.includes('5×90') || clean.includes('10x90') || clean.includes('10×90')) {
    return 'pkg-ultimate-90';
  }
  return null;
}

export function wixSubscriptionBookingPackageForPlan(
  planId: string,
  planName?: string
): WixSubscriptionBookingPackageId | null {
  const passId = subscriptionPassIdForWixPlan(planId);
  return passId ? BOOKING_PACKAGE_BY_PASS[passId] : bookingPackageFromPlanName(planName);
}

export function isWixSubscriptionBookingPackageId(packageId: string): packageId is WixSubscriptionBookingPackageId {
  return (BOOKING_PACKAGE_IDS as readonly string[]).includes(packageId);
}
