import { describe, expect, it } from 'vitest';
import {
  isWixSubscriptionBookingPackageId,
  wixSubscriptionBookingPackageForPlan,
} from '@/lib/wix/subscription-redemption';

describe('Wix subscription redemption mapping', () => {
  it('maps each staging plan to exactly the Bookings service duration it funds', () => {
    expect(wixSubscriptionBookingPackageForPlan('4aef54a4-c9bb-4355-9e39-087733a83fd2')).toBe('pkg-captain-60');
    expect(wixSubscriptionBookingPackageForPlan('57c42cf1-dbc6-4924-aa3d-a675aa3b7f05')).toBe('pkg-captain-60');
    expect(wixSubscriptionBookingPackageForPlan('d8580735-1450-4a92-a483-9c22b8453d27')).toBe('pkg-ultimate-90');
    expect(wixSubscriptionBookingPackageForPlan('b8046da1-4ee0-4859-a54d-a0d66ef92b70')).toBe('pkg-ultimate-90');
  });

  it('does not treat unknown plans or non-subscription packages as redeemable', () => {
    expect(wixSubscriptionBookingPackageForPlan('not-a-wix-plan')).toBeNull();
    expect(isWixSubscriptionBookingPackageId('pkg-captain-60')).toBe(true);
    expect(isWixSubscriptionBookingPackageId('pkg-discovery-30')).toBe(false);
  });

  it('resolves staging PRO plan UUIDs and falls back to lane-aware plan name matching', () => {
    expect(wixSubscriptionBookingPackageForPlan('ab72ed1e-afee-4c33-982a-e0a09aa9c98a')).toBe('pkg-pro-90');
    expect(wixSubscriptionBookingPackageForPlan('db5603ee-daa2-40be-8e7f-a80ada04d55b')).toBe('pkg-pro-60');
    expect(wixSubscriptionBookingPackageForPlan('unknown-id', 'Airline Interview Prep 3x90 PRO')).toBe('pkg-pro-90');
    expect(wixSubscriptionBookingPackageForPlan('unknown-id', 'Airline Interview Prep 5x60 PRO')).toBe('pkg-pro-60');
    expect(wixSubscriptionBookingPackageForPlan('unknown-id', 'Flight Foundations 5x60')).toBe('pkg-captain-60');
    expect(wixSubscriptionBookingPackageForPlan('unknown-id', 'Advanced Captain 5x90')).toBe('pkg-ultimate-90');
  });
});
