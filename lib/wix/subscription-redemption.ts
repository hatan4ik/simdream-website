import type { SubscriptionPassId } from '@/lib/data/subscription-passes';
import { subscriptionPassIdForWixPlan } from './catalog';

export type WixSubscriptionBookingPackageId = 'pkg-captain-60' | 'pkg-ultimate-90' | 'pkg-pro-60' | 'pkg-pro-90';

const BOOKING_PACKAGE_IDS: readonly WixSubscriptionBookingPackageId[] = ['pkg-captain-60', 'pkg-ultimate-90', 'pkg-pro-60', 'pkg-pro-90'];

const BOOKING_PACKAGE_BY_PASS: Readonly<Record<SubscriptionPassId, WixSubscriptionBookingPackageId>> = {
  'flight-foundations-5x60': 'pkg-captain-60',
  'advanced-captain-5x90': 'pkg-ultimate-90',
  'atpl-concepts-10x60': 'pkg-captain-60',
  'airline-readiness-10x90': 'pkg-ultimate-90',
  'pro-interview-3x90': 'pkg-pro-90',
  'pro-interview-5x60': 'pkg-pro-60',
};

/**
 * Public identifiers for the dedicated SimDream-Staging plans. Environment
 * mappings remain the primary configuration path; this lets the member UI and
 * webhook settlement recognize staging plan orders without requiring secrets.
 */
export const STAGING_PASS_ID_BY_WIX_PLAN_ID: Readonly<Record<string, SubscriptionPassId>> = {
  '4aef54a4-c9bb-4355-9e39-087733a83fd2': 'flight-foundations-5x60',
  'd8580735-1450-4a92-a483-9c22b8453d27': 'advanced-captain-5x90',
  '57c42cf1-dbc6-4924-aa3d-a675aa3b7f05': 'atpl-concepts-10x60',
  'b8046da1-4ee0-4859-a54d-a0d66ef92b70': 'airline-readiness-10x90',
  'ab72ed1e-afee-4c33-982a-e0a09aa9c98a': 'pro-interview-3x90',
  'db5603ee-daa2-40be-8e7f-a80ada04d55b': 'pro-interview-5x60',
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
  const passId = subscriptionPassIdForWixPlan(planId) ?? STAGING_PASS_ID_BY_WIX_PLAN_ID[planId];
  return passId ? BOOKING_PACKAGE_BY_PASS[passId] : bookingPackageFromPlanName(planName);
}

export function isWixSubscriptionBookingPackageId(packageId: string): packageId is WixSubscriptionBookingPackageId {
  return (BOOKING_PACKAGE_IDS as readonly string[]).includes(packageId);
}
