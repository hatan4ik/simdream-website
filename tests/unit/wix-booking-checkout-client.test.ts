import { describe, expect, it, vi } from 'vitest';
import {
  WixBookingCheckoutClientError,
  applyWixCoupon,
  applyWixGiftCard,
  createWixCartForBooking,
  getWixBookingCheckoutUrl,
  normalizeWixBookingPhone,
  prepareWixBookingCheckout,
  removeWixCoupon,
  removeWixGiftCard,
  wixLocalDateTimeToIso,
  type WixNativeCheckoutCandidate,
} from '@/lib/wix/booking-checkout-client';
import { WIX_ADDON_PRODUCT_IDS, WIX_STORES_APP_ID } from '@/lib/wix/catalog';
import { createWixBrowserClientMock, jsonResponse, type WixMockCall } from './_support/wix-mock-harness';

const CANDIDATE: WixNativeCheckoutCandidate = {
  slotAvailability: {
    serviceId: 'service-id',
    scheduleId: 'schedule-id',
    localStartDate: '2026-11-09T10:00:00',
    localEndDate: '2026-11-09T11:00:00',
    bookable: true,
  },
  timeZone: 'Asia/Jerusalem',
  location: { id: 'location-id', locationType: 'BUSINESS' },
  paymentOptions: { online: true, inPerson: false },
};

const BASE_INPUT = { ...CANDIDATE, pilotName: 'Avi Cohen', pilotEmail: 'avi@example.com', pilotPhone: '0501234567' };

const calculation = (discount: string, total: string, violations: unknown[] = []) =>
  jsonResponse({ summary: { violations, priceSummary: { discount: { amount: discount }, total: { amount: total } } } });

const giftCardCalculation = (total: string, redeemed: string, totalAfterGiftCards: string) =>
  jsonResponse({
    summary: {
      violations: [],
      priceSummary: { discount: { amount: '0' }, total: { amount: total } },
      paymentSummary: {
        giftCards: [{ giftCardId: 'gift-card-id', redeemAmount: { amount: redeemed } }],
        totalAfterGiftCards: { amount: totalAfterGiftCards },
      },
    },
  });

function checkoutMock(overrides: Partial<Record<'timeSlot' | 'booking' | 'cartCreate' | 'cartPatch' | 'checkout' | 'calculate' | 'checkoutUrl', (call: WixMockCall) => Response | Record<string, unknown>>> = {}) {
  return createWixBrowserClientMock((call) => {
    const p = call.pathname;
    if (p.endsWith('/time-slots/get')) return overrides.timeSlot ? overrides.timeSlot(call) : { timeSlot: { ...CANDIDATE.slotAvailability } };
    if (p.endsWith('/bookings')) return overrides.booking ? overrides.booking(call) : { booking: { id: 'booking-1' } };
    if (p.endsWith('/carts')) return overrides.cartCreate ? overrides.cartCreate(call) : { cart: { id: 'cart-1' } };
    if (p.endsWith('/carts/cart-1')) return overrides.cartPatch ? overrides.cartPatch(call) : { cart: { id: 'cart-1' } };
    if (p.endsWith('/checkouts/cart-1')) return overrides.checkout ? overrides.checkout(call) : { checkout: { id: 'cart-1' } };
    if (p.endsWith('/carts/cart-1/calculate')) return overrides.calculate ? overrides.calculate(call) : calculation('0', '890.00');
    if (p.endsWith('/get-checkout-url')) return overrides.checkoutUrl ? overrides.checkoutUrl(call) : { checkoutUrl: 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com/checkout' };
    throw new Error(`Unexpected URL ${call.url}`);
  });
}

describe('Wix native booking checkout client', () => {
  it('uses one visitor cart to calculate a native coupon before opening hosted checkout', async () => {
    const mock = createWixBrowserClientMock([
      {
        timeSlot: {
          bookable: true,
          scheduleId: 'schedule-id',
          availableResources: [{ resources: [{ id: 'simulator-resource' }] }, { resources: [{ id: 'staff-resource', name: 'Captain SimDream' }] }],
        },
      },
      { booking: { id: 'booking-id' } },
      { cart: { id: 'cart-id' } },
      { cart: { id: 'cart-id' } },
      calculation('0', '690'),
      { cart: { coupons: [{ id: 'coupon-id', code: 'WIX-TEST' }] } },
      calculation('0', '0'),
      { checkoutUrl: 'https://checkout.wix.com/pay/session' },
    ]);

    const draft = await prepareWixBookingCheckout(mock.client, {
      ...CANDIDATE,
      pilotName: 'Avi Pilot',
      pilotEmail: 'pilot@example.test',
      pilotPhone: '054-777-3074',
      notes: 'Flight plan request',
      birthdayPricingClaim: { fieldId: 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11', token: 'signed-claim' },
    });
    await applyWixCoupon(mock.client, draft.cartId, 'WIX-TEST', draft.price.totalIls);
    await expect(getWixBookingCheckoutUrl(mock.client, draft.cartId)).resolves.toEqual({ checkoutUrl: 'https://checkout.wix.com/pay/session' });
    const langMock = createWixBrowserClientMock([
      { checkoutUrl: 'https://checkout.wix.com/checkout?checkoutId=cart-lang' },
      { checkoutUrl: 'https://checkout.wix.com/checkout?checkoutId=cart-lang&lang=ru' },
    ]);
    await expect(getWixBookingCheckoutUrl(langMock.client, 'cart-lang', 'en')).resolves.toEqual({
      checkoutUrl: 'https://checkout.wix.com/checkout?checkoutId=cart-lang&lang=en',
    });
    // Never overwrites an explicit lang parameter already returned by Wix
    await expect(getWixBookingCheckoutUrl(langMock.client, 'cart-lang', 'en')).resolves.toEqual({
      checkoutUrl: 'https://checkout.wix.com/checkout?checkoutId=cart-lang&lang=ru',
    });

    expect(mock.calls).toHaveLength(8);
    expect(mock.calls[0]).toMatchObject({
      url: 'https://www.wixapis.com/_api/service-availability/v2/time-slots/get',
      body: { serviceId: 'service-id', localStartDate: '2026-11-09T10:00:00', location: { id: 'location-id', locationType: 'BUSINESS' } },
    });
    expect(mock.calls[1]).toMatchObject({
      url: 'https://www.wixapis.com/bookings/v2/bookings',
      body: {
        booking: {
          selectedPaymentOption: 'ONLINE',
          contactDetails: { firstName: 'Avi', lastName: 'Pilot', email: 'pilot@example.test', phone: '+972547773074' },
          additionalFields: [{ id: 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11', value: 'signed-claim', valueType: 'SHORT_TEXT' }],
          bookedEntity: { slot: { scheduleId: 'schedule-id', startDate: '2026-11-09T08:00:00.000Z', endDate: '2026-11-09T09:00:00.000Z', location: { id: 'location-id', locationType: 'OWNER_BUSINESS' } } },
        },
      },
    });
    expect((mock.calls[1].body as Record<string, unknown>).formSubmission).toBeUndefined();
    expect(mock.calls[2]).toMatchObject({
      url: 'https://www.wixapis.com/ecom/v2/carts',
      body: { catalogItems: [{ catalogReference: { appId: '13d21c63-b5ec-5912-8397-c3a5ddb27a97', catalogItemId: 'booking-id' } }] },
    });
    expect(mock.calls[3]).toMatchObject({
      url: 'https://www.wixapis.com/ecom/v2/carts/cart-id',
      method: 'PATCH',
      body: {
        cart: {
          id: 'cart-id',
          customerInfo: { firstName: 'Avi', lastName: 'Pilot', email: 'pilot@example.test', phone: '+972547773074' },
          paymentInfo: { billingContact: { firstName: 'Avi', lastName: 'Pilot', phone: '+972547773074' } },
        },
      },
    });
    expect(mock.calls[4]?.url).toBe('https://www.wixapis.com/ecom/v2/carts/cart-id/calculate');
    expect(mock.calls[5]).toMatchObject({ url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/add-coupon', body: { coupon: { code: 'WIX-TEST' } } });
    expect(mock.calls[6]?.url).toBe('https://www.wixapis.com/ecom/v2/carts/cart-id/calculate');
    expect(mock.calls[7]?.url).toBe('https://www.wixapis.com/ecom/v2/carts/cart-id/get-checkout-url');
  });

  it('does not open payment when Wix refuses the customer-details handoff to the cart', async () => {
    const mock = createWixBrowserClientMock(
      [
        { timeSlot: { bookable: true, scheduleId: 'schedule-id' } },
        { booking: { id: 'booking-id' } },
        { cart: { id: 'cart-id' } },
        jsonResponse({ message: 'Missing Write Carts V2 PII permission' }, 403),
      ],
      'payment must not be opened after a failed customer-details handoff'
    );

    await expect(
      prepareWixBookingCheckout(mock.client, { ...CANDIDATE, pilotName: 'Avi Pilot', pilotEmail: 'pilot@example.test', pilotPhone: '+972547773074' })
    ).rejects.toThrow('securely prepare your checkout');

    expect(mock.calls.map((c) => c.url)).toEqual([
      'https://www.wixapis.com/_api/service-availability/v2/time-slots/get',
      'https://www.wixapis.com/bookings/v2/bookings',
      'https://www.wixapis.com/ecom/v2/carts',
      'https://www.wixapis.com/ecom/v2/carts/cart-id',
    ]);
  });

  it('applies/removes coupons and gift cards with Wix-calculated totals and derived line-item discounts', async () => {
    const cpn = createWixBrowserClientMock([
      { cart: { coupons: [{ id: 'coupon-id', code: 'KANTOQA100-20261105' }] } },
      calculation('0', '690'),
      { cart: {} },
      calculation('0', '690'),
      { cart: { coupons: [{ id: 'coupon-id', code: 'KANTOQA100-20261105' }] } },
      calculation('0', '0'),
    ]);
    await expect(applyWixCoupon(cpn.client, 'cart-id', 'KANTOQA100-20261105')).resolves.toEqual({ couponId: 'coupon-id', price: { discountIls: 0, totalIls: 690 } });
    await expect(removeWixCoupon(cpn.client, 'cart-id', 'coupon-id')).resolves.toEqual({ discountIls: 0, totalIls: 690 });
    await expect(applyWixCoupon(cpn.client, 'cart-id', 'KANTOQA100-20261105', 690)).resolves.toEqual({ couponId: 'coupon-id', price: { discountIls: 690, totalIls: 0 } });
    expect(cpn.calls.slice(0, 4).map((c) => ({ url: c.url, body: c.body }))).toEqual([
      { url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/add-coupon', body: { coupon: { code: 'KANTOQA100-20261105' } } },
      { url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/calculate', body: { refreshCart: true } },
      { url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/remove-coupon', body: { couponId: 'coupon-id' } },
      { url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/calculate', body: { refreshCart: true } },
    ]);

    const gc = createWixBrowserClientMock([
      { cart: { paymentInfo: { giftCards: [{ id: 'gift-card-id', obfuscatedCode: 'GC-••••-1234' }] } } },
      giftCardCalculation('690', '500', '190'),
      { cart: {} },
      calculation('0', '690'),
    ]);
    await expect(applyWixGiftCard(gc.client, 'cart-id', 'GC-1234-5678-9012')).resolves.toEqual({
      giftCardId: 'gift-card-id',
      obfuscatedCode: 'GC-••••-1234',
      price: { discountIls: 0, giftCardAppliedIls: 500, totalIls: 190 },
    });
    await expect(removeWixGiftCard(gc.client, 'cart-id', 'gift-card-id')).resolves.toEqual({ discountIls: 0, totalIls: 690 });
    expect(gc.calls.map((c) => ({ url: c.url, body: c.body }))).toEqual([
      { url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/add-gift-card', body: { giftCard: { code: 'GC-1234-5678-9012' } } },
      { url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/calculate', body: { refreshCart: true } },
      { url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/remove-gift-card', body: { giftCardId: 'gift-card-id' } },
      { url: 'https://www.wixapis.com/ecom/v2/carts/cart-id/calculate', body: { refreshCart: true } },
    ]);
  });

  it.each([
    ['2026-07-15T10:00:00', 'Asia/Jerusalem', '2026-07-15T07:00:00.000Z'],
    ['2026-11-09T10:00:00', 'Asia/Jerusalem', '2026-11-09T08:00:00.000Z'],
    ['2026-03-27T01:30:00', 'Asia/Jerusalem', '2026-03-26T23:30:00.000Z'],
    ['2026-03-27T03:30:00', 'Asia/Jerusalem', '2026-03-27T00:30:00.000Z'],
    ['2026-03-27T10:00:00', 'Asia/Jerusalem', '2026-03-27T07:00:00.000Z'],
    ['2026-10-25T00:30:00', 'Asia/Jerusalem', '2026-10-24T21:30:00.000Z'],
    ['2026-10-25T02:30:00', 'Asia/Jerusalem', '2026-10-25T00:30:00.000Z'],
    ['2026-10-25T10:00:00', 'Asia/Jerusalem', '2026-10-25T08:00:00.000Z'],
    ['2026-07-15T10:00:00', 'America/New_York', '2026-07-15T14:00:00.000Z'],
    ['2026-11-09T10:00:00', 'America/New_York', '2026-11-09T15:00:00.000Z'],
    ['2026-07-15T10:00:00', 'Europe/London', '2026-07-15T09:00:00.000Z'],
  ])('converts %s (%s) -> %s and normalizes local Israeli phone', (local, tz, expected) => {
    expect(wixLocalDateTimeToIso(local, tz)).toBe(expected);
    expect(normalizeWixBookingPhone('054 777 3074')).toBe('+972547773074');
  });

  it("stops before creating a booking when revalidated slot is unavailable or email lacks a TLD", async () => {
    const unavail = createWixBrowserClientMock([{ timeSlot: { bookable: false } }]);
    await expect(prepareWixBookingCheckout(unavail.client, BASE_INPUT)).rejects.toThrow('no longer available');

    const badEmail = createWixBrowserClientMock((call) => {
      if (call.pathname.endsWith('/time-slots/get')) return { timeSlot: { ...CANDIDATE.slotAvailability } };
      throw new Error(`Unexpected Wix request after invalid email: ${call.url}`);
    });
    await expect(prepareWixBookingCheckout(badEmail.client, { ...BASE_INPUT, pilotEmail: 'test@gmail' })).rejects.toThrow('Enter a valid email address');
    expect(badEmail.calls.map((c) => c.url)).toEqual(['https://www.wixapis.com/_api/service-availability/v2/time-slots/get']);
  });

  it('includes Wix Stores line items for selected addonIds and prefills shipping/billing on cart + checkout', async () => {
    const cartOnly = createWixBrowserClientMock([{ cart: { id: 'cart-with-addons' } }]);
    await expect(createWixCartForBooking(cartOnly.client, 'booking-123', ['addon-cold-dark', 'addon-unknown', 'addon-extra-seat'])).resolves.toBe('cart-with-addons');
    expect(cartOnly.calls.map((c) => c.body)).toEqual([
      {
        cart: { source: { channelType: 'WEB' } },
        catalogItems: [
          { quantity: 1, catalogReference: { appId: '13d21c63-b5ec-5912-8397-c3a5ddb27a97', catalogItemId: 'booking-123' } },
          { quantity: 1, catalogReference: { appId: WIX_STORES_APP_ID, catalogItemId: WIX_ADDON_PRODUCT_IDS['addon-cold-dark'] } },
          { quantity: 1, catalogReference: { appId: WIX_STORES_APP_ID, catalogItemId: WIX_ADDON_PRODUCT_IDS['addon-extra-seat'] } },
        ],
      },
    ]);

    const prep = createWixBrowserClientMock([
      { timeSlot: { bookable: true, scheduleId: 'schedule-id' } },
      { booking: { id: 'booking-456' } },
      { cart: { id: 'cart-456' } },
      { cart: { id: 'cart-456' } },
      { checkout: { id: 'cart-456' } },
      calculation('0', '940'),
    ]);
    await expect(
      prepareWixBookingCheckout(prep.client, { ...CANDIDATE, pilotName: 'Avi Pilot', pilotEmail: 'pilot@example.test', pilotPhone: '+972547773074', addonIds: ['addon-cold-dark'] })
    ).resolves.toEqual({ cartId: 'cart-456', price: { discountIls: 0, totalIls: 940 } });

    const addr = { country: 'IL', subdivision: '', postalCode: '' };
    const contact = { firstName: 'Avi', lastName: 'Pilot', phone: '+972547773074' };
    expect(prep.calls[2]).toMatchObject({
      url: 'https://www.wixapis.com/ecom/v2/carts',
      body: {
        catalogItems: [
          { quantity: 1, catalogReference: { appId: '13d21c63-b5ec-5912-8397-c3a5ddb27a97', catalogItemId: 'booking-456' } },
          { quantity: 1, catalogReference: { appId: WIX_STORES_APP_ID, catalogItemId: WIX_ADDON_PRODUCT_IDS['addon-cold-dark'] } },
        ],
      },
    });
    expect(prep.calls[3]).toMatchObject({
      url: 'https://www.wixapis.com/ecom/v2/carts/cart-456',
      body: { cart: { id: 'cart-456', customerInfo: { ...contact, email: 'pilot@example.test' }, deliveryInfo: { address: addr }, paymentInfo: { billingContact: contact, billingAddress: addr } } },
    });
    expect(prep.calls[4]).toMatchObject({
      url: 'https://www.wixapis.com/ecom/v1/checkouts/cart-456',
      body: { checkout: { billingInfo: { address: addr, contactDetails: contact }, shippingInfo: { shippingDestination: { address: addr, contactDetails: contact } } } },
    });
  });

  it.each([
    {
      label: 'applicationError JSON',
      reply: () => jsonResponse({ message: 'Catalog item was not found', details: { applicationError: { code: 'ITEM_NOT_FOUND_IN_CATALOG', description: 'Product cold-dark-v1 does not exist in Wix Stores' } } }, 400),
      expected: 'We could not create a checkout cart (400): ITEM_NOT_FOUND_IN_CATALOG — Catalog item was not found — Product cold-dark-v1 does not exist in Wix Stores',
      expectedStatus: 400,
    },
    {
      label: 'pricing provider 428',
      reply: () => jsonResponse({ message: 'Failed contacting the pricing provider for price calculation', details: { applicationError: { code: 'ERROR_CONTACTING_PRICING_PROVIDER' } } }, 428),
      expected: 'We could not create a checkout cart (428): ERROR_CONTACTING_PRICING_PROVIDER — Failed contacting the pricing provider for price calculation',
      expectedStatus: 428,
    },
    { label: 'empty 502', reply: () => new Response(null, { status: 502 }), expected: 'We could not create a checkout cart. Please try again.', expectedStatus: 502 },
    { label: 'HTML 502', reply: () => new Response('<html>Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }), expected: 'We could not create a checkout cart. Please try again.', expectedStatus: 502 },
  ])('formats createWixCartForBooking error cleanly for $label', async ({ reply, expected, expectedStatus }) => {
    const mock = createWixBrowserClientMock([reply()]);
    const caught = await createWixCartForBooking(mock.client, 'booking-123', ['addon-cold-dark']).catch((err: unknown) => err);
    expect(caught).toBeInstanceOf(WixBookingCheckoutClientError);
    expect((caught as WixBookingCheckoutClientError).status).toBe(expectedStatus);
    expect((caught as Error).message).toBe(expected);
  });

  it('allows DELIVERY/MISSING_DELIVERY_METHOD violations, warns on shipping prefill 500, and rejects non-delivery violations', async () => {
    const deliveryViolation = [{ scope: 'DELIVERY', code: 'MISSING_DELIVERY_METHOD', description: 'The cart is missing a delivery method.', severity: 'ERROR' }];
    const okMock = checkoutMock({ calculate: () => calculation('0', '890.00', deliveryViolation) });
    expect(await prepareWixBookingCheckout(okMock.client, { ...BASE_INPUT, addonIds: ['addon-cold-dark'] })).toEqual({ cartId: 'cart-1', price: { discountIls: 0, totalIls: 890 } });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const prefillFailMock = checkoutMock({
      checkout: () => jsonResponse({ message: 'unavailable' }, 500),
      calculate: () => calculation('0', '890.00', [{ scope: 'DELIVERY', code: 'MISSING_DELIVERY_METHOD' }]),
    });
    expect(await prepareWixBookingCheckout(prefillFailMock.client, { ...BASE_INPUT, addonIds: ['addon-cold-dark'] })).toEqual({ cartId: 'cart-1', price: { discountIls: 0, totalIls: 890 } });
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('[wix:checkout-prefill] Non-fatal shipping contactDetails prefill error'), 500);
    warnSpy.mockRestore();

    const slotViolationMock = checkoutMock({ calculate: () => calculation('0', '890.00', [{ scope: 'BOOKING', code: 'SLOT_NOT_AVAILABLE' }]) });
    await expect(prepareWixBookingCheckout(slotViolationMock.client, BASE_INPUT)).rejects.toThrow(
      'We could not validate this checkout (BOOKING/SLOT_NOT_AVAILABLE). Please choose another option or time.'
    );
  });

  it('forwards valid pilotBirthDate into Wix _user_fields.form_field while omitting invalid dates', async () => {
    const validMock = checkoutMock();
    await prepareWixBookingCheckout(validMock.client, { ...BASE_INPUT, pilotPhone: '054-765-4321', pilotBirthDate: '1990-05-15' });
    const invalidMock = checkoutMock();
    await prepareWixBookingCheckout(invalidMock.client, { ...BASE_INPUT, pilotPhone: '054-765-4321', pilotBirthDate: '2025-02-29' });

    const addr = { country: 'IL', subdivision: '', postalCode: '' };
    const validPatches = validMock.bodiesFor<{ cart: Record<string, unknown> }>('/carts/cart-1', 'PATCH');
    expect(validPatches).toHaveLength(2);
    expect(validPatches[0]).toMatchObject({ cart: { deliveryInfo: { address: addr }, paymentInfo: { billingAddress: addr } } });
    expect(validPatches[0]?.cart.extendedFields).toBeUndefined();
    expect(validPatches[1]).toEqual({ cart: { id: 'cart-1', extendedFields: { namespaces: { _user_fields: { form_field: '1990-05-15' } } } } });
    const invalidPatches = invalidMock.bodiesFor<{ cart: Record<string, unknown> }>('/carts/cart-1', 'PATCH');
    expect(invalidPatches).toHaveLength(1);
    expect(invalidPatches[0]?.cart.extendedFields).toBeUndefined();
  });

  it('surfaces Wix error status, code, and message (or clean HTTP status) from wixPost failures', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fmtMock = checkoutMock({
      booking: () => jsonResponse({ message: 'Validation failed: must match format "email"', details: { applicationError: { code: 'FORMAT_ERROR', description: 'email must match email format' } } }, 400),
    });
    await expect(prepareWixBookingCheckout(fmtMock.client, BASE_INPUT)).rejects.toThrow(
      'We could not open checkout (400): FORMAT_ERROR — Validation failed: must match format "email" — email must match email format'
    );
    expect(errorSpy).toHaveBeenCalledWith('Wix checkout request failed', expect.objectContaining({ url: 'https://www.wixapis.com/bookings/v2/bookings', status: 400 }));

    const htmlMock = checkoutMock({ booking: () => new Response('<html>Bad Gateway</html>', { status: 502 }) });
    await expect(prepareWixBookingCheckout(htmlMock.client, BASE_INPUT)).rejects.toThrow('We could not open checkout (502). Please try again.');

    const emptyMock = checkoutMock({ timeSlot: () => jsonResponse({ message: '', details: {} }, 403) });
    await expect(prepareWixBookingCheckout(emptyMock.client, BASE_INPUT)).rejects.toMatchObject({ message: 'We could not open checkout (403). Please try again.', status: 403 });
    errorSpy.mockRestore();
  });
});

describe('Wix native booking checkout with native add-ons', () => {
  const COLD_DARK_WIX_ID = '3f25e6d1-1c6b-4f6a-825e-10daf5603a02';
  const MISSION_GROUP_ID = 'eda87110-b97d-4381-95af-0f703a463a3f';
  const EXTENDED_SLOT = { ...CANDIDATE.slotAvailability, localEndDate: '2026-11-09T11:20:00' };

  it('revalidates extended slot, books native add-ons without double-adding Stores product, and omits fields when absent', async () => {
    const m1 = checkoutMock();
    await prepareWixBookingCheckout(m1.client, {
      ...BASE_INPUT,
      slotAvailability: EXTENDED_SLOT,
      addonIds: ['addon-cold-dark', 'addon-extra-seat'],
      bookedAddOns: [{ id: COLD_DARK_WIX_ID, groupId: MISSION_GROUP_ID }],
      availabilityAddOnIds: [COLD_DARK_WIX_ID],
      nativeAddonIds: ['addon-cold-dark'],
    });
    expect(m1.bodiesFor('/time-slots/get')[0]).toMatchObject({ localEndDate: '2026-11-09T11:20:00', customerChoices: { addOnIds: [COLD_DARK_WIX_ID] } });
    const booking = m1.bodiesFor<{ booking: { bookedAddOns: unknown; bookedEntity: { slot: { endDate: string } } } }>('/bookings')[0]!.booking;
    expect(booking.bookedAddOns).toEqual([{ id: COLD_DARK_WIX_ID, groupId: MISSION_GROUP_ID }]);
    expect(booking.bookedEntity.slot.endDate).toBe('2026-11-09T09:20:00.000Z');
    const cartItems = m1.bodiesFor<{ catalogItems: Array<{ catalogReference: { catalogItemId: string } }> }>('/ecom/v2/carts')[0]!.catalogItems;
    expect(cartItems.map((i) => i.catalogReference.catalogItemId)).toEqual(['booking-1', WIX_ADDON_PRODUCT_IDS['addon-extra-seat']]);

    const m2 = checkoutMock();
    await prepareWixBookingCheckout(m2.client, BASE_INPUT);
    expect(m2.bodiesFor('/time-slots/get')[0]?.customerChoices).toBeUndefined();
    expect((m2.bodiesFor<{ booking: Record<string, unknown> }>('/bookings')[0])?.booking.bookedAddOns).toBeUndefined();

    // Native CBT Therapist quantity add-on on Fear of Flying: booked natively, no Stores cart line item, no shipping checkout PATCH
    const cbtMock = checkoutMock({ calculate: () => calculation('0', '1040.00') });
    await expect(
      prepareWixBookingCheckout(cbtMock.client, {
        ...BASE_INPUT,
        addonIds: ['addon-cbt-therapist'],
        bookedAddOns: [{ id: '7f8391cd-bc98-400d-8862-032ec13f9fdb', groupId: '9d2c8058-cdd2-46b0-8f77-556e33a92eed', quantity: 1 }],
        availabilityAddOnIds: [],
        nativeAddonIds: ['addon-cbt-therapist'],
      })
    ).resolves.toEqual({ cartId: 'cart-1', price: { discountIls: 0, totalIls: 1040 } });
    expect(cbtMock.bodiesFor('/time-slots/get')[0]?.customerChoices).toBeUndefined();
    expect(cbtMock.bodiesFor<{ booking: { bookedAddOns: unknown } }>('/bookings')[0]!.booking.bookedAddOns).toEqual([
      { id: '7f8391cd-bc98-400d-8862-032ec13f9fdb', groupId: '9d2c8058-cdd2-46b0-8f77-556e33a92eed', quantity: 1 },
    ]);
    expect(
      cbtMock.bodiesFor<{ catalogItems: Array<{ catalogReference: { catalogItemId: string } }> }>('/ecom/v2/carts')[0]!
        .catalogItems.map((i) => i.catalogReference.catalogItemId)
    ).toEqual(['booking-1']);
    expect(cbtMock.calls.some((c) => c.pathname.includes('/ecom/v1/checkouts/'))).toBe(false);
  });

  it('drops ghost Gift Card credit to 0 when a full-value coupon covers the cart after a Gift Card', async () => {
    const mock = createWixBrowserClientMock([
      { cart: { coupons: [{ id: 'cpn-100', code: '100-OFF' }] } },
      {
        summary: {
          priceSummary: { discount: { amount: '690' }, total: { amount: '0' } },
          paymentSummary: { giftCards: [{ redeemAmount: { amount: '0' } }], totalAfterGiftCards: { amount: '0' } },
        },
      },
    ]);
    const result = await applyWixCoupon(mock.client, 'cart-1', '100-OFF', 690);
    expect(result.price).toEqual({ discountIls: 690, totalIls: 0, giftCardAppliedIls: 0 });
  });

  it('#2: rolls back rejected coupon and gift card from Cart V2 when calculateWixCart fails without double-removing zero-balance gift cards', async () => {
    const cpnFail = createWixBrowserClientMock([
      { cart: { coupons: [{ id: 'cpn-poison', code: 'STACK-FAIL' }] } },
      calculation('0', '690', [{ scope: 'OTHER', code: 'STACKING', severity: 'ERROR' }]),
      { cart: {} },
      calculation('0', '690'),
    ]);
    await expect(applyWixCoupon(cpnFail.client, 'cart-1', 'STACK-FAIL', 690)).rejects.toThrow(/could not validate this checkout/i);
    expect(cpnFail.calls.map((c) => c.pathname)).toEqual([
      '/ecom/v2/carts/cart-1/add-coupon',
      '/ecom/v2/carts/cart-1/calculate',
      '/ecom/v2/carts/cart-1/remove-coupon',
      '/ecom/v2/carts/cart-1/calculate',
    ]);
    expect(cpnFail.calls[2]?.body).toEqual({ couponId: 'cpn-poison' });

    const gcCalcFail = createWixBrowserClientMock([
      { cart: { paymentInfo: { giftCards: [{ id: 'gc-poison', obfuscatedCode: 'GC-••••-9999' }] } } },
      jsonResponse({ message: 'calculate boom' }, 500),
      { cart: {} },
      calculation('0', '690'),
    ]);
    await expect(applyWixGiftCard(gcCalcFail.client, 'cart-1', 'GC-9999')).rejects.toThrow();
    expect(gcCalcFail.calls.map((c) => c.pathname)).toEqual([
      '/ecom/v2/carts/cart-1/add-gift-card',
      '/ecom/v2/carts/cart-1/calculate',
      '/ecom/v2/carts/cart-1/remove-gift-card',
      '/ecom/v2/carts/cart-1/calculate',
    ]);
    expect(gcCalcFail.calls[2]?.body).toEqual({ giftCardId: 'gc-poison' });

    // Zero-balance Gift Card removes exactly once (no double removal)
    const gcZero = createWixBrowserClientMock([
      { cart: { paymentInfo: { giftCards: [{ id: 'gc-empty', obfuscatedCode: 'GC-••••-0000' }] } } },
      giftCardCalculation('690', '0', '690'),
      { cart: {} },
      calculation('0', '690'),
    ]);
    await expect(applyWixGiftCard(gcZero.client, 'cart-1', 'GC-0000')).rejects.toThrow(/no available balance/i);
    expect(gcZero.calls.filter((c) => c.pathname.endsWith('/remove-gift-card'))).toHaveLength(1);
  });

  it('uses the newly added Gift Card (.at(-1)) so rolling back a failing Card B never removes existing Card A', async () => {
    const gcStackFail = createWixBrowserClientMock([
      {
        cart: {
          paymentInfo: {
            giftCards: [
              { id: 'gc-card-a', obfuscatedCode: 'GC-••••-1111' },
              { id: 'gc-card-b', obfuscatedCode: 'GC-••••-2222' },
            ],
          },
        },
      },
      jsonResponse({ message: 'calculate boom' }, 500),
      { cart: { paymentInfo: { giftCards: [{ id: 'gc-card-a', obfuscatedCode: 'GC-••••-1111' }] } } },
      giftCardCalculation('690', '200', '490'),
    ]);
    await expect(applyWixGiftCard(gcStackFail.client, 'cart-1', 'GC-2222')).rejects.toThrow();
    expect(gcStackFail.calls[2]?.body).toEqual({ giftCardId: 'gc-card-b' });
    expect(gcStackFail.calls.filter((c) => c.pathname.endsWith('/remove-gift-card'))).toHaveLength(1);

    const gcStackOk = createWixBrowserClientMock([
      {
        cart: {
          paymentInfo: {
            giftCards: [
              { id: 'gc-card-a', obfuscatedCode: 'GC-••••-1111' },
              { id: 'gc-card-b', obfuscatedCode: 'GC-••••-2222' },
            ],
          },
        },
      },
      giftCardCalculation('690', '500', '190'),
    ]);
    await expect(applyWixGiftCard(gcStackOk.client, 'cart-1', 'GC-2222')).resolves.toEqual({
      giftCardId: 'gc-card-b',
      obfuscatedCode: 'GC-••••-2222',
      price: { discountIls: 0, giftCardAppliedIls: 500, totalIls: 190 },
    });
  });
});
