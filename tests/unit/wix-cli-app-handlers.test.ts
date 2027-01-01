import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { WIX_BOOKINGS_APP_ID } from '@/lib/wix/cart-v2-shared';
import {
  WIX_GIFT_CARD_PRODUCT_ID,
  WIX_GIFT_CARDS_APP_ID,
  WIX_GIFT_CERTIFICATE_PRODUCT_IDS,
  WIX_STORES_APP_ID,
  wixServiceIdFor,
} from '@/lib/wix/catalog';
import { verifyWixLoyaltyWebhookRequest } from '@/lib/wix/loyalty-webhooks';
import {
  BASE_ORDER, CAPTAIN_60_ID, CLAIM_FIELD_ID, CLI_TEST_TIMES as T, COLD_DARK_ADDON_ID, DISCOVERY_30_ID,
  JUMPSEAT_ADDON_ID, PROMO_45_ID, SITE_ORIGIN, TEST_SECRET, ULTIMATE_90_ID,
  durationForWixServiceId, mkBirthdayClaim, mkBooking, mkBookingRecord, mkLoyaltyClaim, mkPeer, rasterSlots,
} from './_support/wix-cli-handlers-fixtures';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';
import { stubNoopFetch } from './_support/wix-mock-harness';
import { normalizeAvailabilitySlots, splitWindowsByNonBookingBlocks } from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/availability-slots';
import { PACKAGE_DURATION_MINUTES, isOnCapacityPreservingGrid } from '../../wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/schedule-grid';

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
  pricingProvider: { provideHandlers: (h: { calculatePrice: CalculatePriceFn }) => { mocks.calculatePriceHandler = h.calculatePrice; } },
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

const onGrid = (input: Partial<Parameters<typeof isOnCapacityPreservingGrid>[0]> & { startDate: string }) =>
  isOnCapacityPreservingGrid({ packageId: 'pkg-captain-60', flightDate: '2026-12-27', activeBookings: [], ...input });
const priceOf = (booking: Record<string, unknown> = mkBooking()) =>
  mocks.calculatePriceHandler!({ request: { booking } });
const expectPrice = (booking: Record<string, unknown> | undefined, calculatedPrice: number) =>
  expect(priceOf(booking)).resolves.toEqual({ calculatedPrice });
const couponViolations = async (validationInfo: Record<string, unknown>) =>
  (await mocks.validationHandler!({ request: { validationInfo } })).violations;
const mockSlots = (openMin: number, blocked: ReadonlyArray<readonly [number, number]> = []) =>
  mocks.listAvailabilityTimeSlots.mockImplementation(async (opts?: { serviceId?: string }) =>
    rasterSlots('2026-12-27', durationForWixServiceId(opts?.serviceId), openMin, 24 * 60, blocked)
  );

describe('Wix CLI Custom App — duration parity & grid edge cases', () => {
  const tightPeers = [
    { _id: 'p1', status: 'CONFIRMED', startDate: T.sun0930, endDate: T.sun1030 },
    { _id: 'p2', status: 'CONFIRMED', startDate: T.sun1230, endDate: T.sun1400 },
  ];
  const dstPeer = [{ _id: 'dst-peer', status: 'CONFIRMED', startDate: '2026-10-24T22:45:00.000Z', endDate: '2026-10-24T23:30:00.000Z' }];
  const peerMissingEnd = [{ _id: 'peer-no-end', status: 'CONFIRMED', bookedEntity: { slot: { serviceId: CAPTAIN_60_ID, startDate: T.sun1000 } } }];
  const rightSidePeers = [
    { _id: 'left-p', status: 'CONFIRMED', startDate: '2026-12-27T07:00:00.000Z', endDate: '2026-12-27T08:05:00.000Z' },
    { _id: 'right-p', status: 'CONFIRMED', startDate: '2026-12-27T10:00:00.000Z', endDate: '2026-12-27T11:00:00.000Z' },
  ];

  it.each([
    [{ packageId: 'pkg-promo-45', startDate: T.sun1035, activeBookings: tightPeers }, true],
    [{ packageId: 'pkg-promo-45', startDate: T.sun1135, activeBookings: tightPeers }, true],
    [{ packageId: 'pkg-promo-45', startDate: T.sun1045, activeBookings: tightPeers }, true],
    [{ startDate: T.sun1045, activeBookings: tightPeers }, true],
    [{ startDate: T.sun1035, activeBookings: tightPeers }, false],
    [{ startDate: T.sun0900, endDate: T.sun0930 }, false],
    [{ startDate: '2026-12-27T07:00:30.000Z' }, false],
    [{ startDate: '2026-10-25T08:00:00.000Z', flightDate: '2026-10-25', activeBookings: dstPeer }, true],
    [{ startDate: T.sun1015, activeBookings: peerMissingEnd }, false],
    [{ startDate: '2026-12-27T09:15:00.000Z', activeBookings: peerMissingEnd }, true],
    [{ startDate: '2026-12-27T08:20:00.000Z', activeBookings: rightSidePeers }, true],
    [{ startDate: '2026-12-27T08:25:00.000Z', activeBookings: rightSidePeers }, false],
    // Weekday operating-hours parity (Sun–Thu 10:00–22:00, Fri 09:00–17:00, Sat 19:00–23:00 IST=UTC+2)
    [{ flightDate: '2026-12-27', startDate: '2026-12-27T07:45:00.000Z' }, false],
    [{ flightDate: '2026-12-27', startDate: '2026-12-27T08:00:00.000Z' }, true],
    [{ flightDate: '2026-12-27', startDate: '2026-12-27T18:00:00.000Z' }, true],
    [{ flightDate: '2026-12-27', startDate: '2026-12-27T19:15:00.000Z' }, false],
    [{ flightDate: '2026-12-25', startDate: '2026-12-25T06:45:00.000Z' }, false],
    [{ flightDate: '2026-12-25', startDate: '2026-12-25T07:00:00.000Z' }, true],
    [{ flightDate: '2026-12-25', startDate: '2026-12-25T13:15:00.000Z' }, true],
    [{ flightDate: '2026-12-25', startDate: '2026-12-25T14:15:00.000Z' }, false],
    [{ flightDate: '2026-12-26', startDate: '2026-12-26T16:45:00.000Z' }, false],
    [{ flightDate: '2026-12-26', startDate: '2026-12-26T17:00:00.000Z' }, true],
    [{ flightDate: '2026-12-26', startDate: '2026-12-26T19:30:00.000Z' }, true],
    [{ flightDate: '2026-12-26', startDate: '2026-12-26T20:15:00.000Z' }, false],
  ] as const)('isOnCapacityPreservingGrid(%j) -> %s', (opts, expected) => {
    expect(onGrid(opts)).toBe(expected);
  });

  it('keeps PACKAGE_DURATION_MINUTES aligned with SIMULATOR_PACKAGES and handles non-booking splits & operatingClose clipping', () => {
    expect(Object.keys(PACKAGE_DURATION_MINUTES)).toHaveLength(SIMULATOR_PACKAGES.length);
    for (const pkg of SIMULATOR_PACKAGES) expect(PACKAGE_DURATION_MINUTES[pkg.id]).toBe(pkg.durationMinutes);

    const fullWindow = [{ startMinutes: 540, endMinutes: 900, leftBooking: { startMinutes: 480, endMinutes: 530 }, rightBooking: { startMinutes: 910, endMinutes: 970 } }];
    expect(splitWindowsByNonBookingBlocks(fullWindow, [])).toEqual(fullWindow);
    expect(splitWindowsByNonBookingBlocks(fullWindow, [{ startMinutes: 540, endMinutes: 660 }, { startMinutes: 680, endMinutes: 900 }])).toEqual(fullWindow);
    expect(splitWindowsByNonBookingBlocks(fullWindow, [{ startMinutes: 540, endMinutes: 660 }, { startMinutes: 700, endMinutes: 900 }])).toEqual([
      { startMinutes: 540, endMinutes: 660, leftBooking: { startMinutes: 480, endMinutes: 530 }, rightBooking: undefined },
      { startMinutes: 700, endMinutes: 900, leftBooking: undefined, rightBooking: { startMinutes: 910, endMinutes: 970 } },
    ]);
    expect(splitWindowsByNonBookingBlocks([{ startMinutes: 1000, endMinutes: 1200 }], [{ startMinutes: 540, endMinutes: 660 }])).toEqual([{ startMinutes: 1000, endMinutes: 1200 }]);

    // Gap #10: Sun PROMO_45_PACKAGE_ID + Fri/Sat availableTimeSlots clipping at operatingClose (17:00 / 23:00)
    const sunPromoSlots = rasterSlots('2026-12-27', 45, 9 * 60, 22 * 60).timeSlots;
    expect(onGrid({ packageId: 'pkg-promo-45', flightDate: '2026-12-27', startDate: T.sun1800, availableTimeSlots: sunPromoSlots })).toBe(true);
    expect(onGrid({ packageId: 'pkg-promo-45', flightDate: '2026-12-27', startDate: T.sun0900, availableTimeSlots: sunPromoSlots })).toBe(false);
    expect(onGrid({ packageId: 'pkg-promo-45', flightDate: '2026-12-27', startDate: T.sun1815, availableTimeSlots: sunPromoSlots })).toBe(false);

    const friSlots = rasterSlots('2026-12-25', 60, 9 * 60, 19 * 60).timeSlots;
    expect(onGrid({ packageId: 'pkg-captain-60', flightDate: '2026-12-25', startDate: '2026-12-25T13:15:00.000Z', availableTimeSlots: friSlots })).toBe(true); // Fri 15:15–16:15 IST (on 75m grid)
    expect(onGrid({ packageId: 'pkg-captain-60', flightDate: '2026-12-25', startDate: '2026-12-25T14:15:00.000Z', availableTimeSlots: friSlots })).toBe(false); // Fri 16:15–17:15 IST clipped

    const satSlots = rasterSlots('2026-12-26', 60, 19 * 60, 24 * 60).timeSlots;
    expect(onGrid({ packageId: 'pkg-captain-60', flightDate: '2026-12-26', startDate: '2026-12-26T19:30:00.000Z', availableTimeSlots: satSlots })).toBe(true); // Sat 21:30–22:30 IST (on 75m grid)
    expect(onGrid({ packageId: 'pkg-captain-60', flightDate: '2026-12-26', startDate: '2026-12-26T20:15:00.000Z', availableTimeSlots: satSlots })).toBe(false); // Sat 22:15–23:15 IST clipped

    // normalizeAvailabilitySlots drops bookable:false, invalid hour/min, cross-day start; keeps cross-midnight end within close
    expect(
      normalizeAvailabilitySlots('2026-12-20', [
        { localStartDate: '2026-12-20T10:00:00', localEndDate: '2026-12-20T11:00:00', bookable: false },
        { localStartDate: '2026-12-20T25:00:00', localEndDate: '2026-12-20T26:00:00', bookable: true },
        { localStartDate: '2026-12-20T10:70:00', localEndDate: '2026-12-20T11:00:00', bookable: true },
        { localStartDate: '2026-12-21T10:00:00', localEndDate: '2026-12-21T11:00:00', bookable: true },
        { localStartDate: '2026-12-20T23:15:00', localEndDate: '2026-12-21T00:15:00', bookable: true },
      ], 10 * 60, 25 * 60)
    ).toEqual([{ startMinutes: 23 * 60 + 15, endMinutes: 24 * 60 + 15 }]);
  });
});

describe('Wix CLI handler — birthday-pricing.ts (calculatePrice)', () => {
  it('enforces schedule grid, native add-on endDate, peer re-anchoring, CONFIRMED/PENDING re-pricing, and promo-45 window', async () => {
    await expectPrice(undefined, 690);
    expect(mocks.queryExtendedBookings).toHaveBeenCalledTimes(1);

    for (const slot of [{ startDate: T.sun1005 }, { startDate: T.sun1015 }, { startDate: T.sun1045, endDate: T.sun1215 }]) {
      await expect(priceOf(mkBooking({ slot }))).rejects.toThrow(/Off-grid departure start time/);
    }
    await expectPrice(mkBooking({ slot: { startDate: T.sun1000, endDate: T.sun1130 } }), 690);

    mocks.queryExtendedBookings.mockResolvedValue({
      extendedBookings: [mkPeer('peer-1', 'CONFIRMED', T.sun0900, T.sun1000), mkPeer('peer-2', 'PENDING', T.sun1045, T.sun1215)],
    });
    await expectPrice(mkBooking({ slot: { serviceId: DISCOVERY_30_ID, startDate: T.sun1005 } }), 450);
    await expect(priceOf(mkBooking({ slot: { serviceId: CAPTAIN_60_ID, startDate: T.sun1005 } }))).rejects.toThrow(/Off-grid departure start time/);

    mocks.queryExtendedBookings.mockClear();
    mocks.listAvailabilityTimeSlots.mockClear();
    await expectPrice(mkBooking({ status: 'CONFIRMED', slot: { startDate: T.sun1930 } }), 690);
    expect(mocks.queryExtendedBookings).not.toHaveBeenCalled();
    expect(mocks.listAvailabilityTimeSlots).not.toHaveBeenCalled();

    // PENDING re-pricing skips live availability while still enforcing holdId replay
    const holdClaim = await mkLoyaltyClaim({ packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, discountIls: 200, holdId: 'hold-pending-1', upgradeId: 'offpeak_plus_30m' });
    mockSlots(10 * 60, [[10 * 60 + 45, 12 * 60 + 15]]);
    mocks.queryExtendedBookings.mockClear();
    mocks.listAvailabilityTimeSlots.mockClear();
    await expectPrice(mkBooking({ _id: 'pending-plain', status: 'PENDING', slot: { serviceId: ULTIMATE_90_ID, startDate: T.sun1000 } }), 890);
    expect(mocks.listAvailabilityTimeSlots).not.toHaveBeenCalled();
    expect(mocks.queryExtendedBookings).not.toHaveBeenCalled();

    const pendingWithHold = mkBooking({ _id: 'booking-pending-self', status: 'PENDING', slot: { serviceId: ULTIMATE_90_ID, startDate: T.sun1000 }, claim: holdClaim });
    mocks.queryExtendedBookings.mockResolvedValue({ extendedBookings: [mkPeer('booking-pending-self', 'PENDING', T.sun1000, T.sun1130, holdClaim)] });
    await expectPrice(pendingWithHold, 690);
    expect(mocks.listAvailabilityTimeSlots).not.toHaveBeenCalled();
    expect(mocks.queryExtendedBookings).toHaveBeenCalledTimes(1);

    mocks.queryExtendedBookings.mockResolvedValue({
      extendedBookings: [mkPeer('booking-pending-self', 'PENDING', T.sun1000, T.sun1130, holdClaim), mkPeer('peer-confirmed-hold', 'CONFIRMED', T.sun1230, T.sun1400, holdClaim)],
    });
    await expectPrice(pendingWithHold, 890);
    expect(mocks.listAvailabilityTimeSlots).not.toHaveBeenCalled();

    // pkg-promo-45 Sun–Tue 10:00–18:00 window + 18:00 extended add-on ending 19:15
    mocks.queryExtendedBookings.mockReset().mockResolvedValue({ extendedBookings: [] });
    mockSlots(9 * 60);
    for (const [startDate, status] of [[T.sun1000], [T.sun1800], [T.wed1200, 'CONFIRMED'], [T.wed1200, 'PENDING']] as const) {
      await expectPrice(mkBooking({ ...(status ? { status } : {}), slot: { serviceId: PROMO_45_ID, startDate } }), 490);
    }
    for (const startDate of [T.sun0900, T.sun1815, T.wed1200]) {
      await expect(priceOf(mkBooking({ slot: { serviceId: PROMO_45_ID, startDate } }))).rejects.toThrow(/Daytime Special 45m/);
    }
    const fullDaySlots = rasterSlots('2026-12-27', 45).timeSlots;
    const peer1745 = [{ _id: 'p-1745', status: 'CONFIRMED', startDate: T.sun1630, endDate: T.sun1745 }];
    expect(onGrid({ packageId: 'pkg-promo-45', startDate: T.sun1800, endDate: T.sun1915, activeBookings: peer1745, availableTimeSlots: fullDaySlots })).toBe(true);
    expect(onGrid({ packageId: 'pkg-promo-45', startDate: T.sun1815, endDate: T.sun1930, activeBookings: peer1745, availableTimeSlots: fullDaySlots })).toBe(false);
    const blocked1845 = rasterSlots('2026-12-27', 45, 9 * 60, 24 * 60, [[18 * 60 + 45, 19 * 60 + 30]]).timeSlots;
    expect(onGrid({ packageId: 'pkg-promo-45', startDate: T.sun1800, endDate: T.sun1915, activeBookings: peer1745, availableTimeSlots: blocked1845 })).toBe(false);
    mocks.queryExtendedBookings.mockResolvedValueOnce({ extendedBookings: [mkPeer('p-1745', 'CONFIRMED', T.sun1630, T.sun1745)] });
    await expectPrice(mkBooking({ slot: { serviceId: PROMO_45_ID, startDate: T.sun1800, endDate: T.sun1915 } }), 490);
  });

  it('paginates Bookings & Availability queries and fails closed on overflow, missing cursor, blocked time, or upstream 503', async () => {
    mocks.queryExtendedBookings
      .mockResolvedValueOnce({ extendedBookings: [], pagingMetadata: { hasNext: true, cursors: { next: 'cur-2' } } })
      .mockResolvedValueOnce({ extendedBookings: [], pagingMetadata: { hasNext: false } });
    await expectPrice(undefined, 690);
    const firstFilter = JSON.stringify(mocks.queryExtendedBookings.mock.calls[0]?.[0]?.filter);
    expect(firstFilter).toContain('"booking.status":{"$in":["CONFIRMED","PENDING"]}');
    expect(firstFilter).not.toContain('"$ne"');
    expect(mocks.queryExtendedBookings.mock.calls[1]?.[0]).toEqual({ cursorPaging: { limit: 100, cursor: 'cur-2' } });

    mocks.queryExtendedBookings.mockReset()
      .mockResolvedValueOnce({ extendedBookings: [], pagingMetadata: { hasNext: true, cursors: { next: 'cur-2' } } })
      .mockResolvedValueOnce({ extendedBookings: [], pagingMetadata: { hasNext: true, cursors: { next: 'cur-3' } } });
    await expect(priceOf()).rejects.toThrow(/exceeded 2-page limit/);

    mocks.queryExtendedBookings.mockReset().mockResolvedValueOnce({ extendedBookings: [], pagingMetadata: { hasNext: true } });
    await expect(priceOf()).rejects.toThrow(/without a cursor/);

    // Availability cursor pagination (2 pages OK, missing cursor & >5 pages fail closed)
    mocks.queryExtendedBookings.mockReset().mockResolvedValue({ extendedBookings: [] });
    const fullDay = rasterSlots('2026-12-27', 60).timeSlots;
    const mid = Math.floor(fullDay.length / 2);
    mocks.listAvailabilityTimeSlots.mockReset()
      .mockResolvedValueOnce({ timeSlots: fullDay.slice(0, mid), cursorPagingMetadata: { hasNext: true, cursors: { next: 'ts-cur-2' } } })
      .mockResolvedValueOnce({ timeSlots: fullDay.slice(mid), cursorPagingMetadata: { hasNext: false } });
    await expectPrice(undefined, 690);
    expect(mocks.listAvailabilityTimeSlots.mock.calls[1]?.[0]).toEqual({ cursorPaging: { limit: 1000, cursor: 'ts-cur-2' } });

    mocks.listAvailabilityTimeSlots.mockReset().mockResolvedValueOnce({ timeSlots: [], cursorPagingMetadata: { hasNext: true } });
    await expect(priceOf()).rejects.toThrow(/without a cursor/);
    mocks.listAvailabilityTimeSlots.mockReset().mockResolvedValue({ timeSlots: [], cursorPagingMetadata: { hasNext: true, cursors: { next: 'ts-loop' } } });
    await expect(priceOf()).rejects.toThrow(/exceeded 5-page limit/);
    expect(mocks.listAvailabilityTimeSlots).toHaveBeenCalledTimes(5);

    // Live availability after 10:00 + Blocked Time on 60m->90m upgrades
    const upgradeClaim = await mkLoyaltyClaim({ packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, discountIls: 200, upgradeId: 'offpeak_plus_30m' });
    const upgradeBooking = (startDate: string) => mkBooking({ slot: { serviceId: ULTIMATE_90_ID, startDate }, claim: upgradeClaim });

    mockSlots(10 * 60 + 30, [[11 * 60 + 45, 12 * 60 + 30]]);
    await expect(priceOf(mkBooking({ slot: { startDate: T.sun1015 } }))).rejects.toThrow(/Off-grid departure/);
    await expectPrice(mkBooking({ slot: { startDate: T.sun1030 } }), 690);
    await expect(priceOf(upgradeBooking(T.sun1030))).rejects.toThrow(/Off-grid departure/);
    await expectPrice(upgradeBooking(T.sun1230), 690);

    mockSlots(10 * 60, [[11 * 60, 11 * 60 + 45]]);
    await expect(priceOf(upgradeBooking(T.sun1000))).rejects.toThrow(/Off-grid departure/);
    await expect(priceOf(mkBooking({ slot: { startDate: T.sun1000, endDate: T.sun1130 } }))).rejects.toThrow(/Off-grid departure/);
    await expectPrice(upgradeBooking(T.sun1145), 690);

    mockSlots(10 * 60);
    await expectPrice(upgradeBooking(T.sun1000), 690);
    await expectPrice(mkBooking({ slot: { startDate: T.sun1000, endDate: T.sun1130 } }), 690);

    mocks.listAvailabilityTimeSlots.mockResolvedValueOnce({ timeSlots: [] });
    await expect(priceOf(upgradeBooking(T.sun1000))).rejects.toThrow(/Off-grid departure/);
    mocks.listAvailabilityTimeSlots.mockRejectedValueOnce(new Error('Wix availability 503'));
    await expect(priceOf(upgradeBooking(T.sun1000))).rejects.toThrow(/Wix availability 503/);
  });

  it('aborts and rejects cleanly when day queries exceed the 8s DAY_QUERY_DEADLINE_MS budget', async () => {
    const controller = new AbortController();
    const seenTimeouts: number[] = [];
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
      seenTimeouts.push(ms);
      return controller.signal;
    });
    const baseNow = Date.parse('2026-12-27T08:00:00.000Z');
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(baseNow);
    try {
      // Branch 1: in-flight SDK call hangs until AbortSignal.timeout fires
      mocks.queryExtendedBookings.mockReset().mockImplementation(() => new Promise(() => undefined));
      mocks.listAvailabilityTimeSlots.mockReset().mockImplementation(() => new Promise(() => undefined));
      const pending = priceOf();
      controller.abort();
      await expect(pending).rejects.toThrow(/exceeded 8000ms deadline/);
      expect(seenTimeouts).toEqual([8_000, 8_000]);

      // Branch 2: page 1 exceeds deadline before page 2 starts
      timeoutSpy.mockImplementation(() => new AbortController().signal);
      mocks.queryExtendedBookings.mockReset().mockImplementationOnce(async () => {
        nowSpy.mockReturnValue(baseNow + 8_001);
        return { extendedBookings: [], pagingMetadata: { hasNext: true, cursors: { next: 'cur-2' } } };
      });
      mocks.listAvailabilityTimeSlots.mockReset().mockResolvedValue(rasterSlots('2026-12-27', 60));
      await expect(priceOf()).rejects.toThrow(/Wix extended bookings exceeded 8000ms deadline/);
      expect(mocks.queryExtendedBookings).toHaveBeenCalledTimes(1);
    } finally {
      timeoutSpy.mockRestore();
      nowSpy.mockRestore();
    }
  });

  it('applies birthday/loyalty claims, blocks holdId replay, allows expired CONFIRMED/PENDING claims (#1), and validates malformed inputs (#6)', async () => {
    const bday10 = await mkBirthdayClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountPercent: 10 });
    const bday15 = await mkBirthdayClaim({ packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, discountPercent: 15 });
    const peakClaim = await mkLoyaltyClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountIls: 250 });
    const timedClaim = await mkLoyaltyClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, startTime: '10:00', discountIls: 200 });
    const offPeakClaim = await mkLoyaltyClaim({ packageId: 'pkg-discovery-30', serviceId: DISCOVERY_30_ID, discountIls: 250 });
    const jumpseatClaim = await mkLoyaltyClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountIls: 90, upgradeId: 'extra_jumpseat' });
    const moduleClaim = await mkLoyaltyClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountIls: 200, upgradeId: 'offpeak_module' });

    for (const [booking, expectedPrice] of [
      [mkBooking({ claim: bday10 }), 621],
      [mkBooking({ contactDetails: { email: 'stranger@example.com' }, claim: bday10 }), 690],
      [mkBooking({ slot: { serviceId: ULTIMATE_90_ID, startDate: T.sun1000 }, claim: bday15 }), 756],
      [mkBooking({ slot: { startDate: T.sun1845 }, claim: peakClaim }), 483],
      [mkBooking({ slot: { startDate: T.sun1000 }, claim: timedClaim }), 490],
      [mkBooking({ slot: { startDate: T.sun1845 }, claim: timedClaim }), 690],
      [mkBooking({ slot: { serviceId: DISCOVERY_30_ID, startDate: T.sun1000 }, claim: offPeakClaim }), 225],
      [mkBooking({ bookedAddOns: [{ id: JUMPSEAT_ADDON_ID }], claim: jumpseatClaim }), 600],
      [mkBooking({ bookedAddOns: [{ id: COLD_DARK_ADDON_ID }], claim: moduleClaim }), 490],
      [mkBooking({ slot: { serviceId: DISCOVERY_30_ID, startDate: T.sun1000 }, claim: await mkBirthdayClaim({ packageId: 'pkg-discovery-30', serviceId: DISCOVERY_30_ID, discountPercent: 15 }) }), 450],
      [mkBooking({ slot: { serviceId: PROMO_45_ID, startDate: T.sun1000 }, claim: await mkBirthdayClaim({ packageId: 'pkg-promo-45', serviceId: PROMO_45_ID, discountPercent: 15 }) }), 490],
      [mkBooking({ claim: await mkBirthdayClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountPercent: 15 }) }), 621],
    ] as const) await expectPrice(booking, expectedPrice);

    // holdId replay blocked on peer CONFIRMED/PENDING only
    const holdBase = { packageId: 'pkg-ultimate-90', serviceId: ULTIMATE_90_ID, discountIls: 200, holdId: 'hold-replay-99', upgradeId: 'offpeak_plus_30m' as const };
    const holdClaim = await mkLoyaltyClaim(holdBase);
    const past = { now: new Date(Date.now() - 3_600_000), ttlSeconds: 60 };
    const expiredPeerClaim = await mkLoyaltyClaim({ ...holdBase, ...past });
    const holdBooking = () => mkBooking({ _id: 'booking-new', slot: { serviceId: ULTIMATE_90_ID, startDate: T.sun1000 }, claim: holdClaim });

    mocks.queryExtendedBookings.mockClear().mockResolvedValue({ extendedBookings: [mkPeer('peer-confirmed', 'CONFIRMED', T.sun1230, T.sun1400, expiredPeerClaim)] });
    await expectPrice(holdBooking(), 890);
    expect(mocks.queryExtendedBookings).toHaveBeenCalledTimes(1);

    for (const [peers, expected] of [
      [[mkPeer('peer-pending', 'PENDING', T.sun1230, T.sun1400, holdClaim)], 890],
      [['CREATED', 'CANCELED', 'CANCELLED', 'DECLINED'].map((s, i) => mkPeer(`peer-${i}`, s, T.sun1230, T.sun1400, holdClaim)), 690],
      [[mkPeer('booking-new', 'PENDING', T.sun1000, T.sun1130, holdClaim)], 690],
    ] as const) {
      mocks.queryExtendedBookings.mockResolvedValue({ extendedBookings: peers });
      await expectPrice(holdBooking(), expected);
    }

    // Expired claims allowed on CONFIRMED/PENDING, rejected on CREATED (#1)
    mocks.queryExtendedBookings.mockResolvedValue({ extendedBookings: [] });
    const expiredBday = await mkBirthdayClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountPercent: 10, ...past });
    const expiredLoyalty = await mkLoyaltyClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountIls: 200, ...past });
    for (const status of ['CONFIRMED', 'PENDING'] as const) {
      await expectPrice(mkBooking({ status, claim: expiredBday }), 621);
      await expectPrice(mkBooking({ status, claim: expiredLoyalty }), 490);
    }

    // Invalid slot / tampered / expired / mismatched claims
    for (const [booking, errRe] of [
      [mkBooking({ slot: { serviceId: 'unknown-service-id' } }), /Unsupported SimDream service/],
      [mkBooking({ slot: { serviceId: undefined } }), /Unsupported SimDream service: unknown/],
      [mkBooking({ slot: { startDate: 'not-a-date' } }), /Invalid booking startDate/],
      [mkBooking({ slot: { startDate: undefined } }), /Invalid booking startDate/],
      [mkBooking({ claim: 'tampered.token' }), /Invalid or expired promotion claim/],
      [mkBooking({ status: 'CREATED', claim: expiredBday }), /Invalid or expired promotion claim/],
      [mkBooking({ status: 'CREATED', claim: expiredLoyalty }), /Invalid or expired promotion claim/],
      [mkBooking({ claim: bday15 }), /Invalid or expired promotion claim/],
      [mkBooking({ claim: await mkBirthdayClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountPercent: 10, flightDate: '2026-12-28' }) }), /Invalid or expired promotion claim/],
      [mkBooking({ claim: await mkBirthdayClaim({ packageId: 'pkg-ultimate-90', serviceId: CAPTAIN_60_ID, discountPercent: 10 }) }), /Invalid or expired promotion claim/],
    ] as const) await expect(priceOf(booking)).rejects.toThrow(errRe);

    // Unset claimFieldId fails closed to full price (#6); unset secret throws
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', '');
    await expectPrice(mkBooking({ claim: bday10 }), 690);
    await expectPrice(mkBooking({ claim: moduleClaim }), 690);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    await expect(priceOf(mkBooking({ claim: bday10 }))).rejects.toThrow(/Birthday claim secret is not configured/);
  });
});

describe('Wix CLI handler — coupon-validation.ts (getValidationViolations)', () => {
  it('blocks Birthday/Loyalty/promo-45/Gift Cert/Gift Card stacking, fails closed on missing config/503 (#2), and chunks >50 bookings', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const bdayClaim = await mkBirthdayClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountPercent: 10 });
    const loyaltyClaim = await mkLoyaltyClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountIls: 100 });
    const lineItem = { _id: 'li-1', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'booking-42' } };
    const pricingPlanItem = { _id: 'li-plan', catalogReference: { appId: '1522827f-c56c-a5c9-2ac9-00f9e6ae12d3', catalogItemId: 'plan-5x60' } };
    const giftCertItem = { _id: 'li-gc-cert', catalogReference: { appId: WIX_STORES_APP_ID, catalogItemId: WIX_GIFT_CERTIFICATE_PRODUCT_IDS['pkg-captain-60'] } };
    const giftCardItem = { _id: 'li-gc-card', catalogReference: { appId: WIX_GIFT_CARDS_APP_ID, catalogItemId: WIX_GIFT_CARD_PRODUCT_ID } };

    for (const [record, info] of [
      [mkBookingRecord('booking-42', CAPTAIN_60_ID, bdayClaim), { coupon: { code: 'SAVE10' }, lineItems: [lineItem] }],
      [mkBookingRecord('booking-42', CAPTAIN_60_ID, loyaltyClaim), { appliedDiscounts: [{ discountType: 'COUPON' }], lineItems: [lineItem] }],
      [mkBookingRecord('booking-42', PROMO_45_ID), { coupon: { code: 'EXTRA10' }, lineItems: [lineItem] }],
    ] as const) {
      mocks.queryExtendedBookings.mockResolvedValueOnce({ extendedBookings: [record] });
      expect(await couponViolations(info)).toHaveLength(2);
    }

    mocks.queryExtendedBookings.mockClear();
    for (const allowedInfo of [
      { appliedDiscounts: [{ discountType: 'AUTOMATIC' }], lineItems: [{ ...lineItem, additionalFields: [{ _id: CLAIM_FIELD_ID, value: bdayClaim }] }] },
      { giftCard: { code: 'GC-999' }, lineItems: [lineItem] },
      { coupon: { code: 'TRACK-VOUCHER' }, lineItems: [pricingPlanItem] },
      { lineItems: [giftCertItem] },
    ]) expect(await couponViolations(allowedInfo)).toEqual([]);

    for (const blockedInline of [
      { appliedDiscounts: [{ discountType: 'COUPON' }], lineItems: [{ _id: 'li-a', additionalFields: [{ _id: CLAIM_FIELD_ID, value: bdayClaim }] }] },
      { appliedDiscounts: [{ discountType: 'LOYALTY' }], lineItems: [{ _id: 'li-b', bookingAdditionalFields: { [CLAIM_FIELD_ID]: { value: loyaltyClaim } } }] },
      { appliedDiscounts: [{ loyalty: { couponId: 'lc-1' } }], lineItems: [{ _id: 'li-c', customFields: { [CLAIM_FIELD_ID]: bdayClaim } }] },
      { coupons: [{ code: 'SAVE15' }], lineItems: [{ _id: 'li-d', catalogReference: { options: { customFields: [{ fieldId: CLAIM_FIELD_ID, value: bdayClaim }] } } }] },
      { lineItems: [{ _id: 'li-e', appliedDiscounts: [{ coupon: 'LINE-COUPON' }], catalogReference: { options: { bookingAdditionalFields: { [CLAIM_FIELD_ID]: loyaltyClaim } } } }] },
      { coupons: ['RAW-CODE'], lineItems: [{ _id: 'li-f', catalogReference: { options: { [CLAIM_FIELD_ID]: bdayClaim } } }] },
      { coupons: ['SAVE15'], lineItems: [{ _id: 'li-g', catalogReference: { options: { booking: { additionalFields: [{ _id: CLAIM_FIELD_ID, value: bdayClaim }] } } } }] },
      { coupon: { code: 'SAVE15' }, lineItems: [giftCertItem] },
      { coupon: { code: 'SAVE15' }, lineItems: [giftCardItem] },
    ]) expect(await couponViolations(blockedInline)).toHaveLength(2);
    expect(mocks.queryExtendedBookings).not.toHaveBeenCalled();

    // Plain booking OK; missing booking & upstream 503 fail closed
    mocks.queryExtendedBookings.mockResolvedValueOnce({ extendedBookings: [mkBookingRecord('booking-42', CAPTAIN_60_ID)] });
    expect(await couponViolations({ coupon: { code: 'SAVE10' }, lineItems: [lineItem] })).toEqual([]);
    const secondLineItem = { _id: 'li-2', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'booking-missing' } };
    mocks.queryExtendedBookings.mockResolvedValueOnce({ extendedBookings: [mkBookingRecord('booking-42', CAPTAIN_60_ID)] });
    expect(await couponViolations({ coupon: { code: 'SAVE10' }, lineItems: [lineItem, secondLineItem] })).toMatchObject([
      { severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } } },
      { severity: 'ERROR', target: { lineItem: { name: 'LINE_ITEM_DEFAULT', _id: 'li-2' } } },
    ]);
    mocks.queryExtendedBookings.mockRejectedValueOnce(new Error('Wix Bookings 503'));
    expect(await couponViolations({ coupon: { code: 'SAVE10' }, lineItems: [lineItem] })).toMatchObject([{ severity: 'ERROR', target: { other: { name: 'OTHER_DEFAULT' } } }]);

    // Missing/rotated secret & unset claimFieldId (#2)
    const bookingItem = { _id: 'li-bk', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'booking-99' } };
    for (const secret of ['', 'rotated-secret-different-from-issuer-at-least-32-bytes']) {
      vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', secret);
      expect(await couponViolations({ coupon: { code: 'SAVE10' }, lineItems: [{ _id: 'li-s', additionalFields: [{ _id: CLAIM_FIELD_ID, value: bdayClaim }] }] })).toHaveLength(2);
      mocks.queryExtendedBookings.mockResolvedValueOnce({ extendedBookings: [mkBookingRecord('booking-99', CAPTAIN_60_ID, secret ? loyaltyClaim : bdayClaim)] });
      expect(await couponViolations({ coupon: { code: 'SAVE10' }, lineItems: [bookingItem] })).toHaveLength(2);
    }
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    mocks.queryExtendedBookings.mockResolvedValueOnce({ extendedBookings: [mkBookingRecord('booking-99', CAPTAIN_60_ID)] });
    expect(await couponViolations({ coupon: { code: 'SAVE10' }, lineItems: [bookingItem] })).toEqual([]);

    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', '');
    mocks.queryExtendedBookings.mockClear();
    expect(await couponViolations({ coupon: { code: 'SAVE10' }, lineItems: [bookingItem] })).toHaveLength(2);
    expect(mocks.queryExtendedBookings).not.toHaveBeenCalled();
    expect(await couponViolations({ coupon: { code: 'TRACK-VOUCHER' }, lineItems: [pricingPlanItem] })).toEqual([]);

    // >50 booking-ID batch chunking (55 -> 50 + 5)
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_FIELD_ID', CLAIM_FIELD_ID);
    const fiftyFive = Array.from({ length: 55 }, (_, i) => ({ _id: `li-${i + 1}`, catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: `bk-batch-${i + 1}` } }));
    mocks.queryExtendedBookings.mockReset().mockImplementation(async (arg: { filter: { 'booking._id': { $in: string[] } } }) => ({
      extendedBookings: arg.filter['booking._id'].$in.map((id) => mkBookingRecord(id, CAPTAIN_60_ID)),
    }));
    expect(await couponViolations({ coupon: { code: 'SAVE10' }, lineItems: fiftyFive })).toEqual([]);
    expect(mocks.queryExtendedBookings).toHaveBeenCalledTimes(2);
    expect(mocks.queryExtendedBookings.mock.calls[0]?.[0]?.filter['booking._id'].$in).toHaveLength(50);
    expect(mocks.queryExtendedBookings.mock.calls[1]?.[0]?.filter['booking._id'].$in).toHaveLength(5);

    // Duplicate loyalty holdId across 2 bookings in one cart MUST be blocked even with ZERO promo coupons applied
    const holdA = await mkLoyaltyClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountIls: 200, holdId: 'hold-cart-dup-1' });
    const holdB = await mkLoyaltyClaim({ packageId: 'pkg-captain-60', serviceId: CAPTAIN_60_ID, discountIls: 200, holdId: 'hold-cart-dup-2' });
    const bkItem1 = { _id: 'li-dup-1', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bk-dup-1' } };
    const bkItem2 = { _id: 'li-dup-2', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bk-dup-2' } };

    // Inline duplicate holdId (no coupon, 0 bookings queries)
    mocks.queryExtendedBookings.mockClear();
    expect(
      await couponViolations({
        lineItems: [
          { ...bkItem1, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdA }] },
          { ...bkItem2, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdA }] },
        ],
      })
    ).toHaveLength(2);
    expect(mocks.queryExtendedBookings).not.toHaveBeenCalled();

    // Booking-level duplicate holdId via queryExtendedBookings (no coupon) -> blocked
    mocks.queryExtendedBookings.mockResolvedValueOnce({
      extendedBookings: [mkBookingRecord('bk-dup-1', CAPTAIN_60_ID, holdA), mkBookingRecord('bk-dup-2', CAPTAIN_60_ID, holdA)],
    });
    expect(await couponViolations({ lineItems: [bkItem1, bkItem2] })).toHaveLength(2);

    // Distinct holdIds on 2 bookings (no coupon) -> allowed
    mocks.queryExtendedBookings.mockResolvedValueOnce({
      extendedBookings: [mkBookingRecord('bk-dup-1', CAPTAIN_60_ID, holdA), mkBookingRecord('bk-dup-2', CAPTAIN_60_ID, holdB)],
    });
    expect(await couponViolations({ lineItems: [bkItem1, bkItem2] })).toEqual([]);

    // #17c / #804: multi-booking duplicate-hold check MUST fail closed when secret is missing or signature is invalid (inline & booking-level)
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    expect(
      await couponViolations({
        lineItems: [
          { ...bkItem1, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdA }] },
          { ...bkItem2, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdB }] },
        ],
      })
    ).toHaveLength(2);
    mocks.queryExtendedBookings.mockResolvedValueOnce({
      extendedBookings: [mkBookingRecord('bk-dup-1', CAPTAIN_60_ID, holdA), mkBookingRecord('bk-dup-2', CAPTAIN_60_ID, holdB)],
    });
    expect(await couponViolations({ lineItems: [bkItem1, bkItem2] })).toHaveLength(2);

    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    expect(
      await couponViolations({
        lineItems: [
          { ...bkItem1, additionalFields: [{ _id: CLAIM_FIELD_ID, value: holdA }] },
          { ...bkItem2, additionalFields: [{ _id: CLAIM_FIELD_ID, value: 'tampered.invalid.token' }] },
        ],
      })
    ).toHaveLength(2);

    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it.each([
    [ULTIMATE_90_ID, [{ discountType: 'COUPON', coupon: { code: 'BRAVO15' } }], false],
    [CAPTAIN_60_ID, [{ discountType: 'COUPON', coupon: { code: 'BRAVO15' } }], true],
    ['unmapped-service-id', [{ discountType: 'COUPON', coupon: { code: 'BRAVO15' } }], true],
    ['', [{ discountType: 'COUPON', coupon: { code: 'BRAVO15' } }], true],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'COUPON', coupon: { code: 'SAVE15' } }], true],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'COUPON', coupon: { id: 'nameless-id' } }], true],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'COUPON', coupon: { code: 'CREW-FLT123' } }], false],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'LOYALTY', loyalty: { id: 'loy-1' } }], false],
    [wixServiceIdFor('pkg-corporate-crm')!, [{ discountType: 'COUPON', coupon: { code: 'CREW-FLT123' } }], true],
    [wixServiceIdFor('pkg-corporate-crm')!, [{ discountType: 'COUPON', coupon: { code: 'SDGC-60-CORP1234' } }], false],
    [wixServiceIdFor('pkg-corporate-crm')!, [{ discountType: 'LOYALTY', loyalty: { id: 'loy-1' } }], true],
    [wixServiceIdFor('pkg-pro-60')!, [{ discountType: 'COUPON', coupon: { code: 'SDGC-60-PRO12345' } }], false],
  ] as const)('enforces coupon scope isolation (%s %j -> blocked=%s)', async (svcId, appliedDiscounts, blocked) => {
    mocks.queryExtendedBookings.mockResolvedValueOnce({ extendedBookings: [mkBookingRecord('bk-scope', svcId)] });
    const v = await couponViolations({
      lineItems: [{ id: 'li-scope', catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: 'bk-scope' } }],
      appliedDiscounts: [...appliedDiscounts],
    });
    expect(v.length > 0).toBe(blocked);
  });
});

describe('Wix CLI handlers — order-approved, order-canceled, order-payment-updated', () => {
  it('forwards HMAC-signed PAID/CANCELED/FULLY_REFUNDED events, ignores non-final events, and fails loud on config/network errors', async () => {
    const fetchStub = stubFetchRoutes([], () => new Response('{"ok":true}', { status: 200 }));

    await mocks.orderApprovedHandler!({ data: { order: { ...BASE_ORDER, paymentStatus: 'NOT_PAID' } } });
    expect(fetchStub.calls).toHaveLength(0);
    await mocks.orderApprovedHandler!({ data: { order: BASE_ORDER } });
    await mocks.orderCanceledHandler!({ data: { order: BASE_ORDER } });
    await mocks.orderPaymentUpdatedHandler!({ data: { order: { ...BASE_ORDER, paymentStatus: 'PARTIALLY_REFUNDED' } } });
    expect(fetchStub.calls).toHaveLength(2);
    await mocks.orderPaymentUpdatedHandler!({ data: { order: { ...BASE_ORDER, status: 'CANCELED', paymentStatus: 'PARTIALLY_REFUNDED' } } });
    expect(fetchStub.calls).toHaveLength(3);
    await mocks.orderPaymentUpdatedHandler!({ data: { order: { ...BASE_ORDER, paymentStatus: 'FULLY_REFUNDED' } } });
    await mocks.orderPaymentUpdatedHandler!({ data: { order: { ...BASE_ORDER, paymentStatus: 'PAID' } } });

    expect(fetchStub.calls.map((c) => c.url)).toEqual([
      `${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-paid`,
      `${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-reversed`,
      `${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-reversed`,
      `${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-reversed`,
      `${SITE_ORIGIN}/api/wix/loyalty/webhooks/order-paid`,
    ]);
    for (const [idx, eventType] of [[0, 'order_paid'], [1, 'order_canceled']] as const) {
      const call = fetchStub.calls[idx]!;
      await expect(verifyWixLoyaltyWebhookRequest({ rawBody: String(call.init?.body ?? ''), headers: new Headers(call.init?.headers), webhookConfig: null, claimSecret: TEST_SECRET }))
        .resolves.toMatchObject({ eventType, orderId: 'ord-handler-1' });
    }

    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', '');
    await expect(mocks.orderCanceledHandler!({ data: { order: BASE_ORDER } })).rejects.toThrow(/WIX_BIRTHDAY_CLAIM_SECRET/);
    vi.stubEnv('WIX_BIRTHDAY_CLAIM_SECRET', TEST_SECRET);
    vi.stubEnv('SIMDREAM_SITE_ORIGIN', '');
    await expect(mocks.orderApprovedHandler!({ data: { order: BASE_ORDER } })).rejects.toThrow(/SIMDREAM_SITE_ORIGIN/);

    vi.stubEnv('SIMDREAM_SITE_ORIGIN', SITE_ORIGIN);
    stubFetchSequence([new Response('fail', { status: 502 })]);
    await expect(mocks.orderPaymentUpdatedHandler!({ data: { order: BASE_ORDER } })).rejects.toThrow(/HTTP 502/);

    const spyFetch = stubNoopFetch();
    for (const badOrigin of ['http://simdream.co.il', 'not-a-valid-url', 'https://user:pass@simdream.co.il', 'https://simdream.co.il/api', 'https://simdream.co.il?x=1', 'https://simdream.co.il#frag']) {
      vi.stubEnv('SIMDREAM_SITE_ORIGIN', badOrigin);
      await expect(mocks.orderApprovedHandler!({ data: { order: BASE_ORDER } }), badOrigin).rejects.toThrow(/SIMDREAM_SITE_ORIGIN must be a valid https:\/\/ origin/);
    }
    vi.stubEnv('SIMDREAM_SITE_ORIGIN', SITE_ORIGIN);
    await mocks.orderCanceledHandler!({ data: {} });
    expect(spyFetch).not.toHaveBeenCalled();

    const timeoutErr = new DOMException('request timed out', 'TimeoutError');
    stubFetchSequence([timeoutErr, 'raw-net-error']);
    await expect(mocks.orderApprovedHandler!({ data: { order: BASE_ORDER } })).rejects.toMatchObject({
      message: expect.stringContaining('order_paid forward failed (TimeoutError: request timed out)'), cause: timeoutErr,
    });
    await expect(mocks.orderCanceledHandler!({ data: { order: BASE_ORDER } })).rejects.toMatchObject({
      message: expect.stringContaining('order_canceled forward failed (raw-net-error)'), cause: 'raw-net-error',
    });
  });
});
