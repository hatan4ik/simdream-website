import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const wix = vi.hoisted(() => ({
  client: {} as Record<string, unknown>,
  clearIfWixSessionRejected: vi.fn(),
  notifyWixMemberSessionChanged: vi.fn(),
  listWixMemberOrders: vi.fn(),
  createWixRedirectSession: vi.fn(),
  applyWixCoupon: vi.fn(),
  removeWixCoupon: vi.fn(),
  applyWixGiftCard: vi.fn(),
  removeWixGiftCard: vi.fn(),
  prepareWixBookingCheckout: vi.fn(),
  getWixBookingCheckoutUrl: vi.fn(),
}));

vi.mock('@/lib/wix/member-client', () => ({
  getWixMemberClient: () => wix.client,
  clearIfWixSessionRejected: wix.clearIfWixSessionRejected,
  notifyWixMemberSessionChanged: wix.notifyWixMemberSessionChanged,
  listWixMemberOrders: wix.listWixMemberOrders,
  createWixRedirectSession: wix.createWixRedirectSession,
}));
vi.mock('@/lib/wix/booking-checkout-client', () => ({
  applyWixCoupon: wix.applyWixCoupon,
  removeWixCoupon: wix.removeWixCoupon,
  applyWixGiftCard: wix.applyWixGiftCard,
  removeWixGiftCard: wix.removeWixGiftCard,
  prepareWixBookingCheckout: wix.prepareWixBookingCheckout,
  getWixBookingCheckoutUrl: wix.getWixBookingCheckoutUrl,
}));

import {
  applyCouponToDraft,
  applyGiftCardToDraft,
  getWixCheckoutUrl,
  prepareWixCheckoutDraft,
  removeAppliedCodeFromDraft,
  startWixSubscriptionCheckout,
  type WixCheckoutDraftState,
} from '@/lib/booking/client';
import { createWixBrowserClientMock, jsonResponse } from './_support/wix-mock-harness';

const assign = vi.fn();
const setItem = vi.fn();
const fetchMock = vi.fn();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('window', {
    location: { assign, origin: 'https://simdream.test', href: 'https://simdream.test/book?subscription=wix' },
    sessionStorage: { setItem },
  });
});

afterEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  wix.client = {};
});

const signIn = vi.fn(async (returnPath: string) => {
  void returnPath;
});
const SUBSCRIPTION_INPUT = {
  packageId: 'pkg-captain-60',
  bookingDate: '2026-11-09',
  startTime: '10:00',
  language: 'en' as const,
  copy: { noEligiblePlan: 'no plan', unavailable: 'gone', checkoutFailed: 'failed' },
  signIn,
};
const COVERING_PLAN = '4aef54a4-c9bb-4355-9e39-087733a83fd2'; // staging plan that covers pkg-captain-60

function memberClient(overrides: Record<string, unknown> = {}) {
  wix.listWixMemberOrders.mockImplementation(async () => ({ orders: [{ status: 'ACTIVE', planId: COVERING_PLAN }] }));
  wix.createWixRedirectSession.mockImplementation(async () => ({
    redirectSession: { fullUrl: 'https://wix.test/checkout' },
  }));
  return {
    auth: {
      loggedIn: () => true,
      generateOAuthData: vi.fn(() => ({ state: 's' })),
      getAuthUrl: vi.fn(async () => ({ authUrl: 'https://wix.test/auth' })),
    },
    ...overrides,
  };
}

const OPEN_SLOT = {
  timeZone: 'Asia/Jerusalem',
  slotAvailability: { serviceId: 'svc', localStartDate: '2026-11-09T10:00:00', localEndDate: '2026-11-09T11:00:00' },
};

describe('startWixSubscriptionCheckout', () => {
  it('hands a signed-out visitor to the shared member sign-in and stores nothing itself', async () => {
    const client = memberClient();
    client.auth.loggedIn = () => false;
    wix.client = client;
    signIn.mockClear();
    await startWixSubscriptionCheckout(SUBSCRIPTION_INPUT);

    expect(signIn).toHaveBeenCalledWith('https://simdream.test/book?subscription=wix');
    // The PKCE state is owned by the shared launcher in the auth context, never by this module.
    expect(client.auth.generateOAuthData).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('redeems an included session through the Wix-hosted Bookings checkout', async () => {
    const client = memberClient();
    wix.client = client;
    fetchMock.mockImplementation(async () => json(OPEN_SLOT));
    await startWixSubscriptionCheckout(SUBSCRIPTION_INPUT);

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      packageId: 'pkg-captain-60',
      bookingDate: '2026-11-09',
      startTime: '10:00',
    });
    expect(wix.createWixRedirectSession).toHaveBeenCalledWith(client, {
      bookingsCheckout: { slotAvailability: OPEN_SLOT.slotAvailability, timezone: 'Asia/Jerusalem' },
      callbacks: { postFlowUrl: 'https://simdream.test/en/subscriptions#flight-deck' },
      preferences: { additionalQueryParameters: { lang: 'en' } },
    });
    expect(assign).toHaveBeenCalledWith('https://wix.test/checkout');
  });

  it('refuses when no active plan covers the package or the order is not active', async () => {
    wix.client = memberClient();
    wix.listWixMemberOrders.mockResolvedValueOnce({
      orders: [{ status: 'CANCELED', planId: COVERING_PLAN }, { status: 'ACTIVE', planId: 'unknown' }],
    });
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow('no plan');
    wix.listWixMemberOrders.mockResolvedValueOnce({});
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow('no plan');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps a taken slot (409), other failures and an incomplete slot to their messages', async () => {
    wix.client = memberClient();
    fetchMock.mockResolvedValueOnce(json({}, 409));
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow('gone');
    fetchMock.mockResolvedValueOnce(json({}, 500));
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow('failed');
    fetchMock.mockResolvedValueOnce(json({ slotAvailability: { serviceId: 'svc' } }));
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow('failed');
    expect(assign).not.toHaveBeenCalled();
  });

  it('falls back to the Jerusalem zone and fails when Wix returns no checkout URL', async () => {
    const client = memberClient();
    wix.createWixRedirectSession.mockResolvedValueOnce({ redirectSession: {} });
    wix.client = client;
    fetchMock.mockImplementation(async () => json({ slotAvailability: OPEN_SLOT.slotAvailability }));
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow('failed');
    expect(wix.createWixRedirectSession).toHaveBeenCalledWith(
      client,
      expect.objectContaining({ bookingsCheckout: expect.objectContaining({ timezone: 'Asia/Jerusalem' }) })
    );
    expect(assign).not.toHaveBeenCalled();
  });

  it('#17: clears a rejected 401/403 member session and re-launches signIn, while rethrowing non-auth errors', async () => {
    const authError = { details: { httpStatus: 401 } };
    wix.client = memberClient();
    wix.listWixMemberOrders.mockRejectedValueOnce(authError);
    signIn.mockClear();

    await startWixSubscriptionCheckout(SUBSCRIPTION_INPUT);

    expect(wix.clearIfWixSessionRejected).toHaveBeenCalledWith(authError);
    expect(wix.notifyWixMemberSessionChanged).toHaveBeenCalledTimes(1);
    expect(signIn).toHaveBeenCalledWith('https://simdream.test/book?subscription=wix');
    expect(fetchMock).not.toHaveBeenCalled();

    // Non-auth error from listWixMemberOrders rethrows unchanged.
    wix.client = memberClient();
    wix.listWixMemberOrders.mockRejectedValueOnce(new Error('network boom'));
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow('network boom');

    // 403 from createWixRedirectSession clears session and re-launches signIn.
    const forbiddenError = { details: { httpStatus: 403 } };
    wix.client = memberClient();
    wix.createWixRedirectSession.mockRejectedValueOnce(forbiddenError);
    fetchMock.mockResolvedValueOnce(json(OPEN_SLOT));
    signIn.mockClear();
    await startWixSubscriptionCheckout(SUBSCRIPTION_INPUT);
    expect(signIn).toHaveBeenCalledWith('https://simdream.test/book?subscription=wix');

    // Non-auth error from createWixRedirectSession rethrows unchanged.
    wix.client = memberClient();
    wix.createWixRedirectSession.mockRejectedValueOnce(new Error('redirect down'));
    fetchMock.mockResolvedValueOnce(json(OPEN_SLOT));
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow('redirect down');
  });
});

const DRAFT: WixCheckoutDraftState = { inputKey: 'k', cartId: 'cart-1', totalIls: 500 };
const draftWith = (overrides: Partial<WixCheckoutDraftState> = {}): WixCheckoutDraftState => ({ ...DRAFT, ...overrides });
const COUPON_FIELDS = { couponId: 'c1', couponCode: 'OFF-100', couponDiscountIls: 100 };
const GIFT_CARD_FIELDS = { giftCardId: 'g1', giftCardObfuscatedCode: '****K98D', giftCardCreditIls: 400 };

describe('Wix checkout cart operations', () => {
  const PREPARE_INPUT = {
    inputKey: 'k',
    packageId: 'pkg-captain-60',
    bookingDate: '2026-11-09',
    startTime: '10:00',
    pilotName: 'Ada',
    pilotEmail: 'ada@example.com',
    pilotPhone: '+972501234567',
    notes: 'window seat',
    paymentStartFailed: 'start failed',
  };
  const CANDIDATE = {
    slotAvailability: { serviceId: 'svc' },
    timeZone: 'Asia/Jerusalem',
    location: { id: 'loc' },
    paymentOptions: { online: true },
  };

  it('prepares a cart from the live Wix slot and fails on 409 or incomplete slot', async () => {
    fetchMock.mockResolvedValueOnce(json(CANDIDATE));
    wix.prepareWixBookingCheckout.mockResolvedValue({ cartId: 'cart-1', price: { totalIls: 500 } });
    await expect(prepareWixCheckoutDraft(PREPARE_INPUT)).resolves.toEqual(DRAFT);
    expect(wix.prepareWixBookingCheckout).toHaveBeenCalledWith(wix.client, {
      ...CANDIDATE, pilotName: 'Ada', pilotEmail: 'ada@example.com', pilotPhone: '+972501234567', notes: 'window seat',
    });

    wix.prepareWixBookingCheckout.mockClear();
    fetchMock.mockResolvedValueOnce(json({ error: 'No slot' }, 409));
    await expect(prepareWixCheckoutDraft(PREPARE_INPUT)).rejects.toThrow('No slot');
    fetchMock.mockResolvedValueOnce(json({ slotAvailability: {}, timeZone: 'x' }));
    await expect(prepareWixCheckoutDraft(PREPARE_INPUT)).rejects.toThrow('start failed');
    expect(wix.prepareWixBookingCheckout).not.toHaveBeenCalled();
  });

  it.each<{
    name: string;
    start: WixCheckoutDraftState;
    code: string;
    expectedBaseIls: number;
    couponRes: Record<string, unknown>;
    removeRes?: Record<string, unknown>;
    expected: Record<string, unknown>;
  }>([
    {
      name: 'plain coupon on base cart',
      start: DRAFT,
      code: 'SAVE50',
      expectedBaseIls: 500,
      couponRes: { couponId: 'c1', price: { discountIls: 50, totalIls: 450 } },
      expected: {
        kind: 'applied', discountIls: 50, totalIls: 450, percentageOff: undefined,
        draft: draftWith({ codeKind: 'coupon', couponId: 'c1', couponCode: 'SAVE50', couponDiscountIls: 50, couponPercentageOff: undefined, totalIls: 450 }),
      },
    },
    {
      name: 'zero-discount coupon removed and total restored',
      start: DRAFT,
      code: 'NOPE',
      expectedBaseIls: 500,
      couponRes: { couponId: 'c1', price: { discountIls: 0, totalIls: 500 } },
      removeRes: { totalIls: 520 },
      expected: { kind: 'not-eligible', draft: draftWith({ totalIls: 520 }) },
    },
    {
      name: 'coupon stacked on existing gift card without dropping gift card',
      start: draftWith({ totalIls: 200, ...GIFT_CARD_FIELDS }),
      code: 'OFF-100',
      expectedBaseIls: 600,
      couponRes: { couponId: 'c1', price: { discountIls: 100, giftCardAppliedIls: 400, totalIls: 100 } },
      expected: {
        kind: 'applied', discountIls: 100, totalIls: 100, percentageOff: undefined,
        draft: draftWith({ codeKind: 'coupon', ...COUPON_FIELDS, couponPercentageOff: undefined, ...GIFT_CARD_FIELDS, totalIls: 100 }),
      },
    },
    {
      name: '100% coupon zeros remaining gift card credit',
      start: draftWith({ ...GIFT_CARD_FIELDS, giftCardCreditIls: 500, totalIls: 190 }),
      code: '100-OFF',
      expectedBaseIls: 690,
      couponRes: { couponId: 'c100', percentageOff: 100, price: { discountIls: 690, totalIls: 0 } },
      expected: { kind: 'applied', discountIls: 690, percentageOff: 100, totalIls: 0, draft: expect.objectContaining({ giftCardCreditIls: 0, totalIls: 0 }) },
    },
  ])('applyCouponToDraft: $name', async ({ start, code, expectedBaseIls, couponRes, removeRes, expected }) => {
    wix.applyWixCoupon.mockResolvedValue(couponRes);
    if (removeRes) wix.removeWixCoupon.mockResolvedValue(removeRes);
    const result = await applyCouponToDraft(start, code);
    expect(wix.applyWixCoupon).toHaveBeenCalledWith(wix.client, 'cart-1', code, expectedBaseIls);
    if (removeRes) expect(wix.removeWixCoupon).toHaveBeenCalledWith(wix.client, 'cart-1', 'c1');
    expect(result).toEqual(expected);
  });

  it('applies gift cards without leaking bearer codes and handles zero reported credit', async () => {
    wix.applyWixGiftCard.mockResolvedValueOnce({
      giftCardId: 'g1', obfuscatedCode: '****1234', price: { totalIls: 100, giftCardAppliedIls: 400, discountIls: 100 },
    });
    const stacked = await applyGiftCardToDraft(draftWith(COUPON_FIELDS), '8AQMJWNT1V5RK98D');
    expect(wix.applyWixGiftCard).toHaveBeenCalledWith(wix.client, 'cart-1', '8AQMJWNT1V5RK98D');
    expect(stacked.appliedCreditIls).toBe(400);
    expect(stacked.draft).toMatchObject({
      codeKind: 'gift-card', ...COUPON_FIELDS, giftCardId: 'g1', giftCardObfuscatedCode: '****1234', giftCardCreditIls: 400, totalIls: 100,
    });
    expect(JSON.stringify(stacked)).not.toContain('8AQMJWNT1V5RK98D');

    wix.applyWixGiftCard.mockResolvedValueOnce({ giftCardId: 'g1', obfuscatedCode: '****', price: { totalIls: 500, discountIls: 0 } });
    expect((await applyGiftCardToDraft(DRAFT, 'c')).appliedCreditIls).toBe(0);
  });

  it.each<{
    name: string;
    start: WixCheckoutDraftState;
    kind?: 'coupon' | 'gift-card';
    removeKind: 'coupon' | 'gift-card';
    totalIls: number;
    expected: Record<string, unknown>;
  }>([
    {
      name: 'gift card alone',
      start: draftWith({ codeKind: 'gift-card', giftCardId: 'g1', giftCardObfuscatedCode: '****' }),
      removeKind: 'gift-card', totalIls: 500,
      expected: { ...DRAFT, totalIls: 500, codeKind: undefined, giftCardId: undefined, giftCardObfuscatedCode: undefined, giftCardCreditIls: undefined },
    },
    {
      name: 'gift card while keeping coupon',
      start: draftWith({ codeKind: 'gift-card', ...COUPON_FIELDS, ...GIFT_CARD_FIELDS }),
      kind: 'gift-card', removeKind: 'gift-card', totalIls: 400,
      expected: { codeKind: 'coupon', ...COUPON_FIELDS, giftCardId: undefined, totalIls: 400 },
    },
    {
      name: 'coupon alone',
      start: draftWith({ codeKind: 'coupon', ...COUPON_FIELDS }),
      removeKind: 'coupon', totalIls: 500,
      expected: { codeKind: undefined, couponId: undefined, totalIls: 500 },
    },
    {
      name: 'coupon while keeping gift card',
      start: draftWith({ codeKind: 'coupon', ...COUPON_FIELDS, ...GIFT_CARD_FIELDS }),
      kind: 'coupon', removeKind: 'coupon', totalIls: 500,
      expected: { codeKind: 'gift-card', couponId: undefined, couponCode: undefined, couponDiscountIls: undefined, ...GIFT_CARD_FIELDS, totalIls: 500 },
    },
  ])('removeAppliedCodeFromDraft: $name', async ({ start, kind, removeKind, totalIls, expected }) => {
    const spy = removeKind === 'gift-card' ? wix.removeWixGiftCard : wix.removeWixCoupon;
    spy.mockResolvedValue({ totalIls });
    const cleared = await removeAppliedCodeFromDraft(start, kind);
    expect(spy).toHaveBeenCalledWith(wix.client, 'cart-1', removeKind === 'gift-card' ? 'g1' : 'c1');
    expect(cleared).toMatchObject(expected);
  });

  it('returns the Wix-hosted payment URL of the draft cart', async () => {
    wix.getWixBookingCheckoutUrl.mockResolvedValue({ checkoutUrl: 'https://pay.wix.test/c' });
    await expect(getWixCheckoutUrl(DRAFT)).resolves.toBe('https://pay.wix.test/c');
    expect(wix.getWixBookingCheckoutUrl).toHaveBeenCalledWith(wix.client, 'cart-1');
  });
});

describe('lib/wix/booking-checkout-client fail-closed guards', () => {
  const VALID_SLOT = {
    serviceId: 'svc-60',
    scheduleId: 'sched-1',
    localStartDate: '2026-11-09T10:00:00',
    localEndDate: '2026-11-09T11:00:00',
    bookable: true,
  };
  const BASE_INPUT = {
    slotAvailability: VALID_SLOT,
    timeZone: 'Asia/Jerusalem',
    location: { id: 'loc-1', locationType: 'BUSINESS' as const },
    paymentOptions: { online: true, inPerson: false },
    pilotName: 'Ada Lovelace',
    pilotEmail: 'ada@example.com',
    pilotPhone: '+972501234567',
  };

  it('rolls back a zero-balance Gift Card via removeWixGiftCard and rejects with balance error', async () => {
    const real = await vi.importActual<typeof import('@/lib/wix/booking-checkout-client')>('@/lib/wix/booking-checkout-client');
    const calcSummary = { summary: { priceSummary: { total: { amount: '690' }, subtotal: { amount: '690' }, discount: { amount: '0' } } } };
    const mock = createWixBrowserClientMock([
      { cart: { paymentInfo: { giftCards: [{ id: 'gc-zero', obfuscatedCode: '****0000' }] } } },
      calcSummary,
      { cart: {} },
      calcSummary,
    ]);

    await expect(real.applyWixGiftCard(mock.client, 'cart-1', 'ZERO-BAL-CODE')).rejects.toThrow(
      /no available balance for this booking/i
    );
    expect(mock.callsFor('/remove-gift-card', 'POST')).toHaveLength(1);
    expect(mock.bodiesFor('/remove-gift-card', 'POST')[0]).toEqual({ giftCardId: 'gc-zero' });
  });

  it('rejects insecure (http://, javascript:) and unparseable checkout URLs plus missing URLs', async () => {
    const real = await vi.importActual<typeof import('@/lib/wix/booking-checkout-client')>('@/lib/wix/booking-checkout-client');
    for (const checkoutUrl of ['http://pay.wix.test/checkout', 'javascript:alert(1)', 'not a valid url']) {
      const mock = createWixBrowserClientMock([{ checkoutUrl }]);
      await expect(real.getWixBookingCheckoutUrl(mock.client, 'cart-1'), checkoutUrl).rejects.toThrow(
        /secure checkout page/i
      );
    }
    const missing = createWixBrowserClientMock([{}]);
    await expect(real.getWixBookingCheckoutUrl(missing.client, 'cart-1')).rejects.toThrow(/could not open the checkout page/i);
  });

  it('handles incomplete slots, OFFLINE in-person fallback, and unconfigured paymentOptions', async () => {
    const real = await vi.importActual<typeof import('@/lib/wix/booking-checkout-client')>('@/lib/wix/booking-checkout-client');
    const noCalls = createWixBrowserClientMock([]);
    await expect(
      real.prepareWixBookingCheckout(noCalls.client, { ...BASE_INPUT, slotAvailability: { serviceId: 'svc-60' } })
    ).rejects.toThrow(/could not confirm this departure/i);
    expect(noCalls.calls).toHaveLength(0);

    const offlineMock = createWixBrowserClientMock([
      { timeSlot: VALID_SLOT },
      { booking: { id: 'bk-offline-1' } },
      { cart: { id: 'cart-offline-1' } },
      { cart: { id: 'cart-offline-1' } },
      { summary: { priceSummary: { total: { amount: '690' }, subtotal: { amount: '690' }, discount: { amount: '0' } } } },
    ]);
    const draft = await real.prepareWixBookingCheckout(offlineMock.client, {
      ...BASE_INPUT,
      paymentOptions: { online: false, inPerson: true },
    });
    expect(draft.cartId).toBe('cart-offline-1');
    expect(offlineMock.bodiesFor<{ booking: { selectedPaymentOption: string } }>('/bookings/v2/bookings')[0]?.booking.selectedPaymentOption).toBe('OFFLINE');

    const unconfiguredMock = createWixBrowserClientMock([{ timeSlot: VALID_SLOT }]);
    await expect(
      real.prepareWixBookingCheckout(unconfiguredMock.client, {
        ...BASE_INPUT,
        paymentOptions: { online: false, inPerson: false },
      })
    ).rejects.toThrow(/not currently configured for online checkout/i);
  });

  it('maps blank, network, and missing-ID errors for applyWixCoupon and applyWixGiftCard', async () => {
    const real = await vi.importActual<typeof import('@/lib/wix/booking-checkout-client')>('@/lib/wix/booking-checkout-client');
    const idle = createWixBrowserClientMock([]);
    await expect(real.applyWixCoupon(idle.client, 'cart-1', '   ')).rejects.toThrow(/Enter a coupon code/i);
    await expect(real.applyWixGiftCard(idle.client, 'cart-1', '   ')).rejects.toThrow(/Enter a Gift Card code/i);

    const couponNetFail = createWixBrowserClientMock([jsonResponse({ message: 'boom' }, 500)]);
    await expect(real.applyWixCoupon(couponNetFail.client, 'cart-1', 'SAVE10')).rejects.toThrow(/could not apply this coupon/i);
    const couponNoId = createWixBrowserClientMock([{ cart: { coupons: [] } }]);
    await expect(real.applyWixCoupon(couponNoId.client, 'cart-1', 'SAVE10')).rejects.toThrow(/could not apply this coupon/i);

    const gcNetFail = createWixBrowserClientMock([jsonResponse({ message: 'boom' }, 500)]);
    await expect(real.applyWixGiftCard(gcNetFail.client, 'cart-1', 'GC-CODE-1')).rejects.toThrow(/could not apply this Gift Card/i);
    const gcMissingFields = createWixBrowserClientMock([{ cart: { paymentInfo: { giftCards: [{ id: 'gc-1' }] } } }]);
    await expect(real.applyWixGiftCard(gcMissingFields.client, 'cart-1', 'GC-CODE-1')).rejects.toThrow(/could not apply this Gift Card/i);
  });
});
