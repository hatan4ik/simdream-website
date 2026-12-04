import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatBlockingCheckoutViolations, hasBlockingCheckoutViolations } from '@/lib/wix/booking-cart-create';
import { resolveWixBookingCheckout, WixBookingUnavailableError } from '@/lib/wix/booking-checkout';

const mocks = vi.hoisted(() => ({
  isWixConfigured: vi.fn(() => true),
  listWixServices: vi.fn(),
  listWixAvailability: vi.fn(),
  listWixBookableSlotsForDuration: vi.fn(),
  getWixCapacityPreservingSlots: vi.fn(),
}));

vi.mock('@/lib/wix/config', () => ({
  isWixConfigured: mocks.isWixConfigured,
  WIX_TIME_ZONE: 'Asia/Jerusalem',
}));

vi.mock('@/lib/wix/bookings', () => ({
  listWixServices: mocks.listWixServices,
  listWixAvailability: mocks.listWixAvailability,
  wixResourceTypeIdsForService: () => ['res-1'],
}));

vi.mock('@/lib/wix/availability-adapter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/wix/availability-adapter')>();
  return {
    ...actual,
    listWixBookableSlotsForDuration: mocks.listWixBookableSlotsForDuration,
    getWixCapacityPreservingSlots: mocks.getWixCapacityPreservingSlots,
  };
});

describe('Cart V2 violation formatting', () => {
  it('ignores DELIVERY/MISSING_DELIVERY_METHOD and formats real blocking violations', () => {
    const onlyDelivery = [{ scope: 'DELIVERY', code: 'MISSING_DELIVERY_METHOD', description: 'No shipping needed' }];
    expect(hasBlockingCheckoutViolations(onlyDelivery)).toBe(false);
    expect(formatBlockingCheckoutViolations(onlyDelivery)).toBeNull();

    const mixed = [
      ...onlyDelivery,
      { scope: 'LINE_ITEM', code: 'OUT_OF_STOCK', description: 'Add-on is currently unavailable' },
    ];
    expect(hasBlockingCheckoutViolations(mixed)).toBe(true);
    expect(formatBlockingCheckoutViolations(mixed)).toBe('LINE_ITEM/OUT_OF_STOCK: Add-on is currently unavailable');
  });
});

const SERVICE_ID = '4d52163a-1985-48cb-bf8c-92535e56e76a';
const COLD_DARK_WIX_ID = '3f25e6d1-1c6b-4f6a-825e-10daf5603a02';
const MISSION_GROUP_ID = 'eda87110-b97d-4381-95af-0f703a463a3f';

const BASE_SLOTS = [
  { localStartDate: '2099-05-10T09:00:00', localEndDate: '2099-05-10T10:00:00', bookable: true },
  { localStartDate: '2099-05-10T10:15:00', localEndDate: '2099-05-10T11:15:00', bookable: true },
  { localStartDate: '2099-05-10T11:30:00', localEndDate: '2099-05-10T12:30:00', bookable: true },
];

/** Wix answers the base query with 60-minute slots and the add-on query with the longer ones. */
function mockWixAvailability(extendedSlots: Array<Record<string, unknown>>) {
  mocks.listWixAvailability.mockImplementation(async (window: { addOnIds?: string[] }) => ({
    timeZone: 'Asia/Jerusalem',
    timeSlots: window.addOnIds?.length ? extendedSlots : BASE_SLOTS,
  }));
}

describe('resolveWixBookingCheckout with add-on duration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listWixServices.mockResolvedValue([
      {
        id: SERVICE_ID,
        locations: [{ id: 'loc-1', type: 'BUSINESS' }],
        payment: { options: { online: true, inPerson: false } },
      },
    ]);
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([
      { startTime: '09:00', available: true, maxAvailableMinutes: 120 },
    ]);
  });

  it('asks Wix for the slot with the add-ons and returns the extended slot to book', async () => {
    mockWixAvailability([
      { localStartDate: '2099-05-10T09:00:00', localEndDate: '2099-05-10T10:30:00', bookable: true },
    ]);

    const result = await resolveWixBookingCheckout({
      packageId: 'pkg-captain-60',
      bookingDate: '2099-05-10',
      startTime: '09:00',
      addonIds: ['addon-cold-dark'], // 60 + 30 = 90 minutes
    });

    expect(mocks.listWixAvailability).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: SERVICE_ID, addOnIds: [COLD_DARK_WIX_ID] })
    );
    expect(result.slotAvailability.localEndDate).toBe('2099-05-10T10:30:00');
    expect(result.bookedAddOns).toEqual([{ id: COLD_DARK_WIX_ID, groupId: MISSION_GROUP_ID }]);
    expect(result.availabilityAddOnIds).toEqual([COLD_DARK_WIX_ID]);
    expect(result.nativeAddonIds).toEqual(['addon-cold-dark']);
    expect(mocks.listWixBookableSlotsForDuration).not.toHaveBeenCalled();
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith('2099-05-10', 'pkg-captain-60', {
      selectedAvailabilityAddOnIds: [COLD_DARK_WIX_ID],
      preloadedBaseSelectedTimeSlots: BASE_SLOTS,
      preloadedSelectedTimeSlots: [
        { localStartDate: '2099-05-10T09:00:00', localEndDate: '2099-05-10T10:30:00', bookable: true },
      ],
    });
  });

  it('#12: validates additive native add-on minutes (25m / 40m on 60m) instead of promo tier duration', async () => {
    mockWixAvailability([
      { localStartDate: '2099-05-10T09:00:00', localEndDate: '2099-05-10T10:40:00', bookable: true },
    ]);
    const classicalResult = await resolveWixBookingCheckout({
      packageId: 'pkg-captain-60',
      bookingDate: '2099-05-10',
      startTime: '09:00',
      addonIds: ['addon-classical-eu'], // 60 + 40 = 100 minutes
    });
    expect(classicalResult.slotAvailability.localEndDate).toBe('2099-05-10T10:40:00');

    mockWixAvailability([
      { localStartDate: '2099-05-10T09:00:00', localEndDate: '2099-05-10T10:25:00', bookable: true },
    ]);
    const extremeResult = await resolveWixBookingCheckout({
      packageId: 'pkg-captain-60',
      bookingDate: '2099-05-10',
      startTime: '09:00',
      addonIds: ['addon-extreme-airports'], // 60 + 25 = 85 minutes
    });
    expect(extremeResult.slotAvailability.localEndDate).toBe('2099-05-10T10:25:00');
  });

  it('rejects when Wix has no slot with the add-on duration at that departure', async () => {
    // 09:00 is free for 60m, but not for 90m: the 90m slot only starts at 10:00.
    mockWixAvailability([
      { localStartDate: '2099-05-10T10:00:00', localEndDate: '2099-05-10T11:30:00', bookable: true },
    ]);

    await expect(
      resolveWixBookingCheckout({
        packageId: 'pkg-captain-60',
        bookingDate: '2099-05-10',
        startTime: '09:00',
        addonIds: ['addon-cold-dark'],
      })
    ).rejects.toThrow(WixBookingUnavailableError);
  });

  it('fails closed when the minutes Wix adds differ from the SimDream registry', async () => {
    // The registry says Cold & Dark adds 30 minutes (90m total); this Wix slot is 40 minutes longer (100m).
    mockWixAvailability([
      { localStartDate: '2099-05-10T09:00:00', localEndDate: '2099-05-10T10:40:00', bookable: true },
    ]);

    const outcome = resolveWixBookingCheckout({
      packageId: 'pkg-captain-60',
      bookingDate: '2099-05-10',
      startTime: '09:00',
      addonIds: ['addon-cold-dark'],
    });
    await expect(outcome).rejects.toThrow(/add-on duration/i);
    await expect(outcome).rejects.not.toBeInstanceOf(WixBookingUnavailableError);
  });

  it('books the plain service slot, and no add-ons, when none were chosen', async () => {
    mockWixAvailability([]);

    const result = await resolveWixBookingCheckout({
      packageId: 'pkg-captain-60',
      bookingDate: '2099-05-10',
      startTime: '09:00',
    });

    expect(result.slotAvailability.localEndDate).toBe('2099-05-10T10:00:00');
    expect(result.bookedAddOns).toEqual([]);
    expect(result.availabilityAddOnIds).toEqual([]);
    expect(result.nativeAddonIds).toEqual([]);
    expect(mocks.listWixAvailability).toHaveBeenCalledTimes(1);
  });

  it('books a quantity add-on without lengthening the slot', async () => {
    mockWixAvailability([]);

    const result = await resolveWixBookingCheckout({
      packageId: 'pkg-captain-60',
      bookingDate: '2099-05-10',
      startTime: '09:00',
      addonIds: ['addon-extra-seat'],
    });

    expect(result.slotAvailability.localEndDate).toBe('2099-05-10T10:00:00');
    expect(result.bookedAddOns).toEqual([
      { id: 'fc135398-ed27-49e0-9505-3b7efa7f2502', groupId: '98af09e5-e535-4f3d-b67e-9480627e43c7', quantity: 1 },
    ]);
    expect(result.availabilityAddOnIds).toEqual([]);
  });

  it('uses the upgraded Wix interval for capacity validation when subscription checkout preflights an add-on', async () => {
    mockWixAvailability([]);
    mocks.listWixBookableSlotsForDuration.mockResolvedValue([
      { localStartDate: '2099-05-10T09:00:00', localEndDate: '2099-05-10T10:30:00', bookable: true },
    ]);
    mocks.getWixCapacityPreservingSlots.mockImplementation(
      async (_date, _packageId, options?: { selectedTimeSlot?: unknown }) =>
        options?.selectedTimeSlot
          ? [{ startTime: '09:00', available: true, maxAvailableMinutes: 90 }]
          : [{ startTime: '09:00', available: true, maxAvailableMinutes: 60 }]
    );

    await expect(
      resolveWixBookingCheckout(
        {
          packageId: 'pkg-captain-60',
          bookingDate: '2099-05-10',
          startTime: '09:00',
          addonIds: ['addon-cold-dark'],
        },
        { nativeAddOns: false }
      )
    ).resolves.toMatchObject({
      slotAvailability: { localEndDate: '2099-05-10T10:00:00' },
    });
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith('2099-05-10', 'pkg-captain-60', {
      selectedTimeSlot: expect.objectContaining({ localEndDate: '2099-05-10T10:30:00' }),
      preloadedSelectedTimeSlots: BASE_SLOTS,
    });
  });

  it('rejects a raw Wix slot that is absent from the shared capacity-preserving calendar', async () => {
    mockWixAvailability([]);
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([
      { startTime: '10:15', available: true, maxAvailableMinutes: 60 },
    ]);

    await expect(
      resolveWixBookingCheckout({
        packageId: 'pkg-captain-60',
        bookingDate: '2099-05-10',
        startTime: '09:00',
      })
    ).rejects.toThrow(WixBookingUnavailableError);
  });

  it('keeps the preflight-only behaviour for a subscription redemption (nativeAddOns: false)', async () => {
    mocks.listWixAvailability.mockResolvedValue({ timeZone: 'Asia/Jerusalem', timeSlots: BASE_SLOTS });
    mocks.listWixBookableSlotsForDuration.mockResolvedValue([
      { localStartDate: '2099-05-10T09:00:00', localEndDate: '2099-05-10T10:30:00', bookable: true },
    ]);

    const result = await resolveWixBookingCheckout(
      { packageId: 'pkg-captain-60', bookingDate: '2099-05-10', startTime: '09:00', addonIds: ['addon-cold-dark'] },
      { nativeAddOns: false }
    );

    expect(mocks.listWixBookableSlotsForDuration).toHaveBeenCalledWith('2099-05-10', 90);
    expect(result.slotAvailability.localEndDate).toBe('2099-05-10T10:00:00');
    expect(result.bookedAddOns).toEqual([]);
  });

  it('still rejects a subscription redemption the extended tier cannot hold', async () => {
    mocks.listWixAvailability.mockResolvedValue({ timeZone: 'Asia/Jerusalem', timeSlots: BASE_SLOTS });
    mocks.listWixBookableSlotsForDuration.mockResolvedValue([
      { localStartDate: '2099-05-10T10:00:00', localEndDate: '2099-05-10T11:30:00', bookable: true },
    ]);

    await expect(
      resolveWixBookingCheckout(
        { packageId: 'pkg-captain-60', bookingDate: '2099-05-10', startTime: '09:00', addonIds: ['addon-cold-dark'] },
        { nativeAddOns: false }
      )
    ).rejects.toThrow(WixBookingUnavailableError);
  });
});

const ULTIMATE_90_SERVICE_ID = '97b47c8c-c7a5-4c3c-9596-8e5cf77e9e77';

describe('resolveWixBookingCheckout enforces the upgraded tier own grid (Option A)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listWixServices.mockResolvedValue([
      {
        id: SERVICE_ID,
        locations: [{ id: 'loc-1', type: 'BUSINESS' }],
        payment: { options: { online: true, inPerson: false } },
      },
      {
        id: ULTIMATE_90_SERVICE_ID,
        locations: [{ id: 'loc-1', type: 'BUSINESS' }],
        payment: { options: { online: true, inPerson: false } },
      },
    ]);
  });

  function buildFiveMinSlots(date: string, durationMinutes: number, startFrom = 9 * 60, lastStart = 22 * 60) {
    const out: Array<Record<string, unknown>> = [];
    for (let m = startFrom; m <= lastStart; m += 5) {
      const sh = String(Math.floor(m / 60)).padStart(2, '0');
      const sm = String(m % 60).padStart(2, '0');
      const emTotal = m + durationMinutes;
      const eh = String(Math.floor(emTotal / 60)).padStart(2, '0');
      const em = String(emTotal % 60).padStart(2, '0');
      out.push({ localStartDate: `${date}T${sh}:${sm}:00`, localEndDate: `${date}T${eh}:${em}:00`, bookable: true });
    }
    return out;
  }

  it('accepts a raw 90m Wix departure and applies the shared policy rather than a synthetic duration grid', async () => {
    const date = '2099-05-10';
    const slots90 = buildFiveMinSlots(date, 90, 9 * 60, 22 * 60 + 15);
    mocks.listWixAvailability.mockResolvedValue({
      timeZone: 'Asia/Jerusalem',
      timeSlots: slots90,
    });

    mocks.getWixCapacityPreservingSlots.mockResolvedValue([
      { startTime: '11:30', available: true, maxAvailableMinutes: 90 },
    ]);

    const resolved = await resolveWixBookingCheckout({
      packageId: 'pkg-ultimate-90',
      bookingDate: date,
      startTime: '11:30',
    });

    expect(resolved.slotAvailability.localStartDate).toBe(`${date}T11:30:00`);
    expect(resolved.slotAvailability.localEndDate).toBe(`${date}T13:00:00`);
    expect(mocks.getWixCapacityPreservingSlots).toHaveBeenCalledWith(date, 'pkg-ultimate-90', {
      preloadedSelectedTimeSlots: slots90,
    });
  });

  it('rejects a 90m grid departure when Wix does not offer the 90m slot at that time', async () => {
    const date = '2099-05-10';
    const slots90 = buildFiveMinSlots(date, 90, 9 * 60, 22 * 60 + 15).filter(
      (slot) => slot.localStartDate !== `${date}T10:45:00`
    );
    mocks.listWixAvailability.mockResolvedValue({
      timeZone: 'Asia/Jerusalem',
      timeSlots: slots90,
    });
    mocks.getWixCapacityPreservingSlots.mockResolvedValue([
      { startTime: '10:45', available: true, maxAvailableMinutes: 90 },
    ]);

    await expect(
      resolveWixBookingCheckout({
        packageId: 'pkg-ultimate-90',
        bookingDate: date,
        startTime: '10:45',
      })
    ).rejects.toThrow(WixBookingUnavailableError);
  });
});
