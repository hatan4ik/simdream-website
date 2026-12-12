import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { birthdayClaimIdentityKeys } from '@/lib/wix/birthday-claim-identity';
import { createWixBirthdayPricingClaim, issuePromotionClaim } from '@/lib/wix/birthday-pricing-claim';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import { verifyWixLoyaltyWebhookRequest } from '@/lib/wix/loyalty-webhooks';
import {
  CAPTAIN_60_ID, CLAIM_FIELD_ID, CLI_TEST_TIMES as T, COLD_DARK_ADDON_ID, DISCOVERY_30_ID,
  JUMPSEAT_ADDON_ID, PILOT_CONTACT, PROMO_45_ID, SITE_ORIGIN, TEST_SECRET, ULTIMATE_90_ID,
  durationForWixServiceId, mkBooking, rasterSlots,
} from './_support/wix-cli-handlers-fixtures';
import {
  PACKAGE_DURATION_MINUTES,
  isOnCapacityPreservingGrid,
} from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/schedule-grid';

type CalculatePriceFn = (ctx: { request: { booking?: Record<string, unknown> } }) => Promise<{ calculatedPrice: number }>;
type ValidationViolationsFn = (ctx: { request: { validationInfo?: Record<string, unknown> } }) => Promise<{
  violations: Array<{ severity: string; target: Record<string, unknown>; description: string }>;
}>;
type OrderEventFn = (event: { data?: { order?: Record<string, unknown> } }) => Promise<void>;

const mocks = vi.hoisted(() => ({
  queryExtendedBookings: vi.fn(),
  listAvailabilityTimeSlots: vi.fn(),
  elevate: vi.fn(<T>(fn: T): T => fn),
  calculatePriceHandler: null as CalculatePriceFn | null,
  validationHandler: null as ValidationViolationsFn | null,
  orderApprovedHandler: null as OrderEventFn | null,
  orderCanceledHandler: null as OrderEventFn | null,
  orderPaymentUpdatedHandler: null as OrderEventFn | null,
}));

const wixEssentialsMock = () => ({ auth: { elevate: mocks.elevate } });
const wixBookingsMock = () => ({
  extendedBookings: { queryExtendedBookings: mocks.queryExtendedBookings },
  availabilityTimeSlots: { listAvailabilityTimeSlots: mocks.listAvailabilityTimeSlots },
});
const wixBookingsSpMock = () => ({
  pricingProvider: {
    provideHandlers: (h: { calculatePrice: CalculatePriceFn }) => { mocks.calculatePriceHandler = h.calculatePrice; },
  },
});
const wixEcomSpMock = () => ({
  validations: {
    Severity: { ERROR: 'ERROR' },
    NameInOther: { OTHER_DEFAULT: 'OTHER_DEFAULT' },
    NameInLineItem: { LINE_ITEM_DEFAULT: 'LINE_ITEM_DEFAULT' },
    provideHandlers: (h: { getValidationViolations: ValidationViolationsFn }) => { mocks.validationHandler = h.getValidationViolations; },
  },
});
const wixEcomMock = () => ({
  orders: {
    onOrderApproved: (fn: OrderEventFn) => (mocks.orderApprovedHandler = fn),
    onOrderCanceled: (fn: OrderEventFn) => (mocks.orderCanceledHandler = fn),
    onOrderPaymentStatusUpdated: (fn: OrderEventFn) => (mocks.orderPaymentUpdatedHandler = fn),
  },
});

beforeAll(async () => {
  const appNm = resolve(process.cwd(), 'wix-apps/sim-dream-birthday-pricing/node_modules');
  const mockAppSdk = (specifier: string, esmRel: string, factory: () => Record<string, unknown>) => {
    vi.doMock(specifier, factory);
    const resolved = resolve(appNm, esmRel);
    if (existsSync(resolved)) vi.doMock(resolved, factory);
  };
  mockAppSdk('@wix/essentials', '@wix/essentials/build/index.js', wixEssentialsMock);
  mockAppSdk('@wix/bookings', '@wix/bookings/build/es/index.mjs', wixBookingsMock);
  mockAppSdk('@wix/bookings/service-plugins', '@wix/bookings/build/es/service-plugins.mjs', wixBookingsSpMock);
  mockAppSdk('@wix/ecom/service-plugins', '@wix/ecom/build/es/service-plugins.mjs', wixEcomSpMock);
  mockAppSdk('@wix/ecom', '@wix/ecom/build/es/index.mjs', wixEcomMock);

  const base = '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend';
  await import(`${base}/service-plugins/birthday-pricing/birthday-pricing.ts`);
  await import(`${base}/service-plugins/coupon-validation/coupon-validation.ts`);
  await import(`${base}/events/order-approved/order-approved.ts`);
  await import(`${base}/events/order-canceled/order-canceled.ts`);
  await import(`${base}/events/order-payment-updated/order-payment-updated.ts`);
});

beforeEach(() => {
  mocks.queryExtendedBookings.mockReset().mockResolvedValue({ extendedBookings: [] });
  mocks.listAvailabilityTimeSlots.mockReset().mockImplementation(async (opts?: { serviceId?: string; fromLocalDate?: string }) => {
    const date = opts?.fromLocalDate?.slice(0, 10) ?? '2026-12-27';
    return rasterSlots(date, durationForWixServiceId(opts?.serviceId));
  });
  mocks.elevate.mockClear();
  vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
  vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
  vi.stubEnv('SIMDREAM_SITE_ORIGIN', SITE_ORIGIN);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Wix CLI Custom App — duration parity, grid edge cases & retired extension cleanup', () => {
  it('keeps PACKAGE_DURATION_MINUTES aligned with SIMULATOR_PACKAGES and removes birthday-discount-trigger', () => {
    expect(Object.keys(PACKAGE_DURATION_MINUTES)).toHaveLength(SIMULATOR_PACKAGES.length);
    for (const pkg of SIMULATOR_PACKAGES) {
      expect(PACKAGE_DURATION_MINUTES[pkg.id]).toBe(pkg.durationMinutes);
    }
    const appRoot = resolve(process.cwd(), 'wix-apps/sim-dream-birthday-pricing');
    expect(readFileSync(resolve(appRoot, 'src/extensions.ts'), 'utf8')).not.toContain('birthday-discount-trigger');
    expect(existsSync(resolve(appRoot, 'src/extensions/backend/service-plugins/birthday-discount-trigger'))).toBe(false);
  });

  it('handles bounded tight gaps (2x45m / 1x60m) and rejects malformed or sub-base endDate intervals', () => {
    const tightPeers = [
      { _id: 'p1', status: 'CONFIRMED', startDate: T.sun0930, endDate: T.sun1030 },
      { _id: 'p2', status: 'CONFIRMED', startDate: T.sun1230, endDate: T.sun1400 },
    ];
    expect(isOnCapacityPreservingGrid({ packageId: 'pkg-promo-45', startDate: T.sun1035, flightDate: '2026-12-27', activeBookings: tightPeers })).toBe(true);
    expect(isOnCapacityPreservingGrid({ packageId: 'pkg-promo-45', startDate: T.sun1135, flightDate: '2026-12-27', activeBookings: tightPeers })).toBe(true);
    expect(isOnCapacityPreservingGrid({ packageId: 'pkg-promo-45', startDate: T.sun1045, flightDate: '2026-12-27', activeBookings: tightPeers })).toBe(true);
    expect(isOnCapacityPreservingGrid({ packageId: 'pkg-captain-60', startDate: T.sun1045, flightDate: '2026-12-27', activeBookings: tightPeers })).toBe(true);
    expect(isOnCapacityPreservingGrid({ packageId: 'pkg-captain-60', startDate: T.sun1035, flightDate: '2026-12-27', activeBookings: tightPeers })).toBe(false);
    // Rejects sub-base duration (30m endDate on 60m package) and non-whole-minute instants
    expect(isOnCapacityPreservingGrid({ packageId: 'pkg-captain-60', startDate: T.sun0900, endDate: T.sun0930, flightDate: '2026-12-27', activeBookings: [] })).toBe(false);
    expect(isOnCapacityPreservingGrid({ packageId: 'pkg-captain-60', startDate: '2026-12-27T07:00:30.000Z', flightDate: '2026-12-27', activeBookings: [] })).toBe(false);
  });
});

describe('Wix CLI handler — birthday-pricing.ts (calculatePrice)', () => {
  it('enforces capacity-preserving schedule grid, native add-on endDate, peer re-anchoring, and CONFIRMED bypass', async () => {
    const calculatePrice = mocks.calculatePriceHandler!;

    await expect(calculatePrice({ request: { booking: mkBooking() } })).resolves.toEqual({ calculatedPrice: 690 });
    expect(mocks.queryExtendedBookings).toHaveBeenCalledTimes(1);

    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1005 } }) } })).rejects.toThrow(/Off-grid departure start time for pkg-captain-60/);
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1000 } }) } })).rejects.toThrow(/Off-grid departure start time for pkg-captain-60/);

    // Native +30m add-on (90m -> 105m step): 10:45-12:15 accepted, 10:15-11:45 rejected
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1045, endDate: T.sun1215 } }) } })).resolves.toEqual({ calculatedPrice: 690 });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1015, endDate: T.sun1145 } }) } })).rejects.toThrow(/Off-grid departure start time/);

    // 45m gap between CONFIRMED + PENDING -> 30m at 10:05 accepted via 5m exception, 60m rejected
    mocks.queryExtendedBookings.mockResolvedValue({
      extendedBookings: [
        { booking: { _id: 'peer-1', status: 'CONFIRMED', startDate: T.sun0900, endDate: T.sun1000 } },
        { booking: { _id: 'peer-2', status: 'PENDING', startDate: T.sun1045, endDate: T.sun1215 } },
      ],
    });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: DISCOVERY_30_ID, startDate: T.sun1005 } }) } })).resolves.toEqual({ calculatedPrice: 450 });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: CAPTAIN_60_ID, startDate: T.sun1005 } }) } })).rejects.toThrow(/Off-grid departure start time/);

    // CONFIRMED bypasses grid and skips both Bookings Reader and Availability Time Slots queries
    mocks.queryExtendedBookings.mockClear();
    mocks.listAvailabilityTimeSlots.mockClear();
    await expect(calculatePrice({ request: { booking: mkBooking({ status: 'CONFIRMED', slot: { startDate: T.sun1930 } }) } })).resolves.toEqual({ calculatedPrice: 690 });
    expect(mocks.queryExtendedBookings).not.toHaveBeenCalled();
    expect(mocks.listAvailabilityTimeSlots).not.toHaveBeenCalled();
  });

  it('enforces live Wix availability for same-day bookings after 09:00, Blocked Time on 60m->90m upgrades, and fail-closed errors', async () => {
    const calculatePrice = mocks.calculatePriceHandler!;
    const identityKeys = await birthdayClaimIdentityKeys(PILOT_CONTACT, TEST_SECRET);
    const upgradeClaim = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID,
      flightDate: '2026-12-27', discountIls: 160, upgradeId: 'offpeak_plus_30m', identityKeys, secret: TEST_SECRET,
    });
    const upgradeBooking = (startDate: string) =>
      mkBooking({ slot: { serviceId: ULTIMATE_90_ID, startDate }, additionalFields: [{ _id: CLAIM_FIELD_ID, value: upgradeClaim }] });

    // 1. Same-day after 09:00: live availability opens at 10:30 with a 11:45-12:30 block -> 10:30-12:00 upgrade blocked, 10:15 departed rejected, 12:30 open 90m accepted
    mocks.listAvailabilityTimeSlots.mockImplementation(async (opts?: { serviceId?: string }) =>
      rasterSlots('2026-12-27', durationForWixServiceId(opts?.serviceId), 10 * 60 + 30, 24 * 60, [[11 * 60 + 45, 12 * 60 + 30]])
    );
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1015 } }) } })).rejects.toThrow(/Off-grid departure/);
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1030 } }) } })).resolves.toEqual({ calculatedPrice: 690 });
    await expect(calculatePrice({ request: { booking: upgradeBooking(T.sun1030) } })).rejects.toThrow(/Off-grid departure/);
    await expect(calculatePrice({ request: { booking: upgradeBooking(T.sun1230) } })).resolves.toEqual({ calculatedPrice: 690 });

    // 2. Blocked Time 11:45-12:30 blocks the extra 30m of 10:45-12:15 (both offpeak_plus_30m and 60m+30m native add-on rejected)
    mocks.listAvailabilityTimeSlots.mockImplementation(async (opts?: { serviceId?: string }) =>
      rasterSlots('2026-12-27', durationForWixServiceId(opts?.serviceId), 9 * 60, 24 * 60, [[11 * 60 + 45, 12 * 60 + 30]])
    );
    await expect(calculatePrice({ request: { booking: upgradeBooking(T.sun1045) } })).rejects.toThrow(/Off-grid departure/);
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1045, endDate: T.sun1215 } }) } })).rejects.toThrow(/Off-grid departure/);
    await expect(calculatePrice({ request: { booking: upgradeBooking(T.sun1230) } })).resolves.toEqual({ calculatedPrice: 690 });

    // 3. Open 90m availability window allows 60m->90m upgrade and native +30m add-on
    mocks.listAvailabilityTimeSlots.mockImplementation(async (opts?: { serviceId?: string }) =>
      rasterSlots('2026-12-27', durationForWixServiceId(opts?.serviceId))
    );
    await expect(calculatePrice({ request: { booking: upgradeBooking(T.sun1045) } })).resolves.toEqual({ calculatedPrice: 690 });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1045, endDate: T.sun1215 } }) } })).resolves.toEqual({ calculatedPrice: 690 });

    // 4. Fail-closed on empty availability (closed day) and API failures
    mocks.listAvailabilityTimeSlots.mockResolvedValueOnce({ timeSlots: [] });
    await expect(calculatePrice({ request: { booking: upgradeBooking(T.sun1045) } })).rejects.toThrow(/Off-grid departure/);
    mocks.listAvailabilityTimeSlots.mockRejectedValueOnce(new Error('Wix availability 503'));
    await expect(calculatePrice({ request: { booking: upgradeBooking(T.sun1045) } })).rejects.toThrow(/Wix availability 503/);
  });

  it('enforces pkg-promo-45 Sun–Tue 10:00–18:00 window for unconfirmed bookings while allowing CONFIRMED', async () => {
    const calculatePrice = mocks.calculatePriceHandler!;
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: PROMO_45_ID, startDate: T.sun1000 } }) } })).resolves.toEqual({ calculatedPrice: 490 });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: PROMO_45_ID, startDate: T.sun1800 } }) } })).resolves.toEqual({ calculatedPrice: 490 });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: PROMO_45_ID, startDate: T.sun0900 } }) } })).rejects.toThrow(/Daytime Special 45m/);
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: PROMO_45_ID, startDate: T.sun1815 } }) } })).rejects.toThrow(/Daytime Special 45m/);
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: PROMO_45_ID, startDate: T.wed1200 } }) } })).rejects.toThrow(/Daytime Special 45m/);
    await expect(calculatePrice({ request: { booking: mkBooking({ status: 'CONFIRMED', slot: { serviceId: PROMO_45_ID, startDate: T.wed1200 } }) } })).resolves.toEqual({ calculatedPrice: 490 });
  });

  it('applies birthday 10%/15% claims with contact binding and rejects mismatched or tampered claims', async () => {
    const calculatePrice = mocks.calculatePriceHandler!;
    const identityKeys = await birthdayClaimIdentityKeys(PILOT_CONTACT, TEST_SECRET);
    const bday10 = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, flightDate: '2026-12-27',
      birthdayMonth: 12, birthdayDay: 25, discountPercent: 10, identityKeys, secret: TEST_SECRET,
    });
    const bday15 = await createWixBirthdayPricingClaim({
      packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, flightDate: '2026-12-27',
      birthdayMonth: 12, birthdayDay: 25, discountPercent: 15, identityKeys, secret: TEST_SECRET,
    });

    await expect(calculatePrice({ request: { booking: mkBooking({ additionalFields: [{ _id: CLAIM_FIELD_ID, value: bday10 }] }) } })).resolves.toEqual({ calculatedPrice: 621 });
    await expect(calculatePrice({ request: { booking: mkBooking({ contactDetails: { email: 'stranger@example.com' }, additionalFields: [{ _id: CLAIM_FIELD_ID, value: bday10 }] }) } })).resolves.toEqual({ calculatedPrice: 690 });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: ULTIMATE_90_ID, startDate: T.sun1045 }, additionalFields: [{ _id: CLAIM_FIELD_ID, value: bday15 }] }) } })).resolves.toEqual({ calculatedPrice: 722 });
    await expect(calculatePrice({ request: { booking: mkBooking({ additionalFields: [{ _id: CLAIM_FIELD_ID, value: 'tampered.token' }] }) } })).rejects.toThrow(/Invalid or expired promotion claim/);
  });

  it('applies loyalty fixed-shekel/upgrades and blocks holdId replay on peer CONFIRMED/PENDING only (reusing 1 query)', async () => {
    const calculatePrice = mocks.calculatePriceHandler!;
    const identityKeys = await birthdayClaimIdentityKeys(PILOT_CONTACT, TEST_SECRET);

    const peakClaim = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID,
      flightDate: '2026-12-27', discountIls: 250, identityKeys, secret: TEST_SECRET,
    });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { startDate: T.sun1900 }, additionalFields: [{ _id: CLAIM_FIELD_ID, value: peakClaim }] }) } })).resolves.toEqual({ calculatedPrice: 483 });

    const offPeakClaim = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-discovery-30', serviceId: DISCOVERY_30_ID,
      flightDate: '2026-12-27', discountIls: 250, identityKeys, secret: TEST_SECRET,
    });
    await expect(calculatePrice({ request: { booking: mkBooking({ slot: { serviceId: DISCOVERY_30_ID, startDate: T.sun1030 }, additionalFields: [{ _id: CLAIM_FIELD_ID, value: offPeakClaim }] }) } })).resolves.toEqual({ calculatedPrice: 225 });

    const jumpseatClaim = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID,
      flightDate: '2026-12-27', discountIls: 90, upgradeId: 'extra_jumpseat', identityKeys, secret: TEST_SECRET,
    });
    await expect(calculatePrice({ request: { booking: mkBooking({ bookedAddOns: [{ id: JUMPSEAT_ADDON_ID }], additionalFields: [{ _id: CLAIM_FIELD_ID, value: jumpseatClaim }] }) } })).resolves.toEqual({ calculatedPrice: 600 });

    const moduleClaim = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID,
      flightDate: '2026-12-27', discountIls: 200, upgradeId: 'offpeak_module', identityKeys, secret: TEST_SECRET,
    });
    await expect(calculatePrice({ request: { booking: mkBooking({ bookedAddOns: [{ id: COLD_DARK_ADDON_ID }], additionalFields: [{ _id: CLAIM_FIELD_ID, value: moduleClaim }] }) } })).resolves.toEqual({ calculatedPrice: 490 });

    const holdClaim = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID,
      flightDate: '2026-12-27', discountIls: 160, holdId: 'hold-replay-99', upgradeId: 'offpeak_plus_30m', identityKeys, secret: TEST_SECRET,
    });
    const expiredPeerClaim = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID,
      flightDate: '2026-12-27', discountIls: 160, holdId: 'hold-replay-99', upgradeId: 'offpeak_plus_30m', identityKeys, secret: TEST_SECRET,
      now: new Date(Date.now() - 3_600_000), ttlSeconds: 60,
    });
    const holdBooking = () => mkBooking({ _id: 'booking-new', slot: { serviceId: ULTIMATE_90_ID, startDate: T.sun1045 }, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdClaim }] });

    // Blocked on CONFIRMED peer (even with expired peer claim) with only 1 queryExtendedBookings call
    mocks.queryExtendedBookings.mockClear().mockResolvedValue({
      extendedBookings: [{ booking: { _id: 'peer-confirmed', status: 'CONFIRMED', startDate: T.sun0900, endDate: T.sun1030, additionalFields: [{ _id: CLAIM_FIELD_ID, value: expiredPeerClaim }] } }],
    });
    await expect(calculatePrice({ request: { booking: holdBooking() } })).resolves.toEqual({ calculatedPrice: 850 });
    expect(mocks.queryExtendedBookings).toHaveBeenCalledTimes(1);

    // Blocked on PENDING peer
    mocks.queryExtendedBookings.mockResolvedValue({
      extendedBookings: [{ booking: { _id: 'peer-pending', status: 'PENDING', startDate: T.sun0900, endDate: T.sun1030, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdClaim }] } }],
    });
    await expect(calculatePrice({ request: { booking: holdBooking() } })).resolves.toEqual({ calculatedPrice: 850 });

    // ALLOWED when peer is CREATED draft, CANCELED, CANCELLED, or DECLINED
    mocks.queryExtendedBookings.mockResolvedValue({
      extendedBookings: [
        { booking: { _id: 'peer-draft', status: 'CREATED', startDate: T.sun0900, endDate: T.sun1030, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdClaim }] } },
        { booking: { _id: 'peer-canceled', status: 'CANCELED', startDate: T.sun0900, endDate: T.sun1030, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdClaim }] } },
        { booking: { _id: 'peer-cancelled', status: 'CANCELLED', startDate: T.sun0900, endDate: T.sun1030, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdClaim }] } },
        { booking: { _id: 'peer-declined', status: 'DECLINED', startDate: T.sun0900, endDate: T.sun1030, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdClaim }] } },
      ],
    });
    await expect(calculatePrice({ request: { booking: holdBooking() } })).resolves.toEqual({ calculatedPrice: 690 });

    // ALLOWED when repricing the same booking ID
    mocks.queryExtendedBookings.mockResolvedValue({
      extendedBookings: [{ booking: { _id: 'booking-new', status: 'PENDING', startDate: T.sun1045, endDate: T.sun1215, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdClaim }] } }],
    });
    await expect(calculatePrice({ request: { booking: holdBooking() } })).resolves.toEqual({ calculatedPrice: 690 });
  });
});

describe('Wix CLI handler — coupon-validation.ts (getValidationViolations)', () => {
  it('blocks Birthday, Loyalty, and pkg-promo-45 stacking with promo coupons while allowing plan-paid & Gift Card checkouts', async () => {
    const getViolations = mocks.validationHandler!;
    const identityKeys = await birthdayClaimIdentityKeys(PILOT_CONTACT, TEST_SECRET);
    const bdayClaim = await createWixBirthdayPricingClaim({
      packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, flightDate: '2026-12-27',
      birthdayMonth: 12, birthdayDay: 25, discountPercent: 10, identityKeys, secret: TEST_SECRET,
    });
    const loyaltyClaim = await issuePromotionClaim({
      promoKind: 'loyalty', packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID,
      flightDate: '2026-12-27', discountIls: 100, identityKeys, secret: TEST_SECRET,
    });
    const lineItem = { _id: 'li-1', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'booking-42' } };

    // Birthday + coupon -> blocked
    mocks.queryExtendedBookings.mockResolvedValueOnce({
      extendedBookings: [{ booking: { _id: 'booking-42', bookedEntity: { slot: { serviceId: CAPTAIN_60_ID } }, additionalFields: [{ _id: CLAIM_FIELD_ID, value: bdayClaim }] } }],
    });
    expect((await getViolations({ request: { validationInfo: { coupon: { code: 'SAVE10' }, lineItems: [lineItem] } } })).violations).toHaveLength(2);

    // Loyalty + coupon -> blocked
    mocks.queryExtendedBookings.mockResolvedValueOnce({
      extendedBookings: [{ booking: { _id: 'booking-42', bookedEntity: { slot: { serviceId: CAPTAIN_60_ID } }, additionalFields: [{ _id: CLAIM_FIELD_ID, value: loyaltyClaim }] } }],
    });
    expect((await getViolations({ request: { validationInfo: { appliedDiscounts: [{ discountType: 'COUPON' }], lineItems: [lineItem] } } })).violations).toHaveLength(2);

    // pkg-promo-45 + coupon -> blocked
    mocks.queryExtendedBookings.mockResolvedValueOnce({
      extendedBookings: [{ booking: { _id: 'booking-42', bookedEntity: { slot: { serviceId: PROMO_45_ID } }, additionalFields: [] } }],
    });
    expect((await getViolations({ request: { validationInfo: { coupon: { code: 'EXTRA10' }, lineItems: [lineItem] } } })).violations).toHaveLength(2);

    // Plan-paid booking (no promo coupon) -> safe, skips query
    mocks.queryExtendedBookings.mockClear();
    const planReq = {
      request: {
        validationInfo: {
          appliedDiscounts: [{ discountType: 'AUTOMATIC' }],
          lineItems: [{ ...lineItem, additionalFields: [{ _id: CLAIM_FIELD_ID, value: bdayClaim }] }],
        },
      },
    };
    await expect(getViolations(planReq)).resolves.toEqual({ violations: [] });
    expect(mocks.queryExtendedBookings).not.toHaveBeenCalled();

    // Gift Card tender without promo coupon -> allowed
    await expect(getViolations({ request: { validationInfo: { giftCard: { code: 'GC-999' }, lineItems: [lineItem] } } })).resolves.toEqual({ violations: [] });
  });
});

describe('Wix CLI handlers — order-approved, order-canceled, order-payment-updated', () => {
  it('forwards HMAC-signed PAID, CANCELED, and FULLY_REFUNDED events, ignores PARTIALLY_REFUNDED, and fails loud on errors', async () => {
    const calls: Array<{ url: string; headers: Headers; body: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), headers: new Headers(init?.headers), body: String(init?.body ?? '') });
        return new Response('{"ok":true}', { status: 200 });
      })
    );

    const baseOrder = {
      id: 'ord-handler-1',
      paymentStatus: 'PAID',
      buyerInfo: { contactId: 'contact-1', memberId: 'member-1' },
      priceSummary: { total: { amount: '690' } },
      lineItems: [{ catalogReference: { catalogItemId: CAPTAIN_60_ID }, quantity: 1, totalPriceAfterTax: { amount: '690' } }],
    };

    await mocks.orderApprovedHandler!({ data: { order: { ...baseOrder, paymentStatus: 'NOT_PAID' } } });
    expect(calls).toHaveLength(0);
    await mocks.orderApprovedHandler!({ data: { order: baseOrder } });
    expect(calls[0].url).toBe(`${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-paid`);
    await expect(
      verifyWixLoyaltyWebhookRequest({ rawBody: calls[0].body, headers: calls[0].headers, webhookConfig: null, claimSecret: TEST_SECRET })
    ).resolves.toMatchObject({ eventType: 'order_paid', orderId: 'ord-handler-1' });

    await mocks.orderCanceledHandler!({ data: { order: baseOrder } });
    expect(calls[1].url).toBe(`${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-reversed`);
    await expect(
      verifyWixLoyaltyWebhookRequest({ rawBody: calls[1].body, headers: calls[1].headers, webhookConfig: null, claimSecret: TEST_SECRET })
    ).resolves.toMatchObject({ eventType: 'order_canceled', orderId: 'ord-handler-1' });

    await mocks.orderPaymentUpdatedHandler!({ data: { order: { ...baseOrder, paymentStatus: 'PARTIALLY_REFUNDED' } } });
    expect(calls).toHaveLength(2);
    await mocks.orderPaymentUpdatedHandler!({ data: { order: { ...baseOrder, paymentStatus: 'FULLY_REFUNDED' } } });
    expect(calls[2].url).toBe(`${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-reversed`);
    await mocks.orderPaymentUpdatedHandler!({ data: { order: { ...baseOrder, paymentStatus: 'PAID' } } });
    expect(calls[3].url).toBe(`${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-paid`);

    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    await expect(mocks.orderCanceledHandler!({ data: { order: baseOrder } })).rejects.toThrow(/WIX_BIRTHDAY_CLAIM_SECRET/);

    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    vi.stubEnv('SIMDREAM_SITE_ORIGIN', '');
    await expect(mocks.orderApprovedHandler!({ data: { order: baseOrder } })).rejects.toThrow(/SIMDREAM_SITE_ORIGIN/);

    vi.stubEnv('SIMDREAM_SITE_ORIGIN', SITE_ORIGIN);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('fail', { status: 502 })));
    await expect(mocks.orderPaymentUpdatedHandler!({ data: { order: baseOrder } })).rejects.toThrow(/HTTP 502/);
  });
});
