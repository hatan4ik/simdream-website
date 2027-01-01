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
import { stubFetchRoutes } from './_support/fetch-stub';
import { createWixBrowserClientMock, jsonResponse } from './_support/wix-mock-harness';

const assign = vi.fn();
const setItem = vi.fn();
let fetchMock: ReturnType<typeof stubFetchRoutes>['spy'];

beforeEach(() => {
  fetchMock = stubFetchRoutes([]).spy;
  vi.stubGlobal('window', {
    location: { assign, origin: 'https://simdream.test', href: 'https://simdream.test/book?subscription=wix' },
    sessionStorage: { setItem },
  });
});

afterEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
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
  it('hands a signed-out visitor to shared sign-in, and redeems an active covering plan via Wix Bookings checkout', async () => {
    const signedOut = memberClient();
    signedOut.auth.loggedIn = () => false;
    wix.client = signedOut;
    await startWixSubscriptionCheckout(SUBSCRIPTION_INPUT);
    expect(signIn).toHaveBeenCalledWith('https://simdream.test/book?subscription=wix');
    expect(signedOut.auth.generateOAuthData).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();

    const client = memberClient();
    wix.client = client;
    fetchMock.mockImplementation(async () => jsonResponse(OPEN_SLOT));
    await startWixSubscriptionCheckout(SUBSCRIPTION_INPUT);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({ packageId: 'pkg-captain-60', bookingDate: '2026-11-09', startTime: '10:00' });
    expect(wix.createWixRedirectSession).toHaveBeenCalledWith(client, {
      bookingsCheckout: { slotAvailability: OPEN_SLOT.slotAvailability, timezone: 'Asia/Jerusalem' },
      callbacks: { postFlowUrl: 'https://simdream.test/en/subscriptions#flight-deck' },
      preferences: { additionalQueryParameters: { lang: 'en' } },
    });
    expect(assign).toHaveBeenCalledWith('https://wix.test/checkout');
  });

  it.each<[string, () => void, string, boolean]>([
    ['no covering/active plan', () => { wix.listWixMemberOrders.mockResolvedValueOnce({ orders: [{ status: 'CANCELED', planId: COVERING_PLAN }, { status: 'ACTIVE', planId: 'unknown' }] }); }, 'no plan', false],
    ['empty member orders', () => { wix.listWixMemberOrders.mockResolvedValueOnce({}); }, 'no plan', false],
    ['taken slot (409)', () => { fetchMock.mockResolvedValueOnce(jsonResponse({}, 409)); }, 'gone', true],
    ['slot fetch 500', () => { fetchMock.mockResolvedValueOnce(jsonResponse({}, 500)); }, 'failed', true],
    ['incomplete slot payload', () => { fetchMock.mockResolvedValueOnce(jsonResponse({ slotAvailability: { serviceId: 'svc' } })); }, 'failed', true],
    ['missing redirect URL (with Jerusalem tz fallback)', () => {
      wix.createWixRedirectSession.mockResolvedValueOnce({ redirectSession: {} });
      fetchMock.mockResolvedValueOnce(jsonResponse({ slotAvailability: OPEN_SLOT.slotAvailability }));
    }, 'failed', true],
    ['non-auth listWixMemberOrders error', () => { wix.listWixMemberOrders.mockRejectedValueOnce(new Error('network boom')); }, 'network boom', false],
    ['non-auth createWixRedirectSession error', () => {
      wix.createWixRedirectSession.mockRejectedValueOnce(new Error('redirect down'));
      fetchMock.mockResolvedValueOnce(jsonResponse(OPEN_SLOT));
    }, 'redirect down', true],
  ])('fails with expected error on %s', async (label, setup, errMsg, expectFetch) => {
    const client = memberClient();
    wix.client = client;
    setup();
    await expect(startWixSubscriptionCheckout(SUBSCRIPTION_INPUT)).rejects.toThrow(errMsg);
    expect(assign).not.toHaveBeenCalled();
    if (!expectFetch) expect(fetchMock).not.toHaveBeenCalled();
    if (label.includes('Jerusalem')) {
      expect(wix.createWixRedirectSession).toHaveBeenCalledWith(client, expect.objectContaining({ bookingsCheckout: expect.objectContaining({ timezone: 'Asia/Jerusalem' }) }));
    }
  });

  it.each<[string, number, 'orders' | 'redirect']>([
    ['401 from listWixMemberOrders', 401, 'orders'],
    ['403 from createWixRedirectSession', 403, 'redirect'],
  ])('#17: clears rejected member session and re-launches signIn on %s', async (_label, httpStatus, stage) => {
    const authError = { details: { httpStatus } };
    wix.client = memberClient();
    if (stage === 'orders') {
      wix.listWixMemberOrders.mockRejectedValueOnce(authError);
    } else {
      wix.createWixRedirectSession.mockRejectedValueOnce(authError);
      fetchMock.mockResolvedValueOnce(jsonResponse(OPEN_SLOT));
    }
    await startWixSubscriptionCheckout(SUBSCRIPTION_INPUT);
    expect(wix.clearIfWixSessionRejected).toHaveBeenCalledWith(authError);
    expect(wix.notifyWixMemberSessionChanged).toHaveBeenCalledTimes(1);
    expect(signIn).toHaveBeenCalledWith('https://simdream.test/book?subscription=wix');
    if (stage === 'orders') expect(fetchMock).not.toHaveBeenCalled();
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
    fetchMock.mockResolvedValueOnce(jsonResponse(CANDIDATE));
    wix.prepareWixBookingCheckout.mockResolvedValue({ cartId: 'cart-1', price: { totalIls: 500 } });
    await expect(prepareWixCheckoutDraft(PREPARE_INPUT)).resolves.toEqual(DRAFT);
    expect(wix.prepareWixBookingCheckout).toHaveBeenCalledWith(wix.client, {
      ...CANDIDATE, pilotName: 'Ada', pilotEmail: 'ada@example.com', pilotPhone: '+972501234567', notes: 'window seat',
    });

    wix.prepareWixBookingCheckout.mockClear();
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'No slot' }, 409));
    await expect(prepareWixCheckoutDraft(PREPARE_INPUT)).rejects.toThrow('No slot');
    fetchMock.mockResolvedValueOnce(jsonResponse({ slotAvailability: {}, timeZone: 'x' }));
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
    for (const [fn, code, responses, errRe] of [
      [real.applyWixCoupon, '   ', [], /Enter a coupon code/i],
      [real.applyWixGiftCard, '   ', [], /Enter a Gift Card code/i],
      [real.applyWixCoupon, 'SAVE10', [jsonResponse({ message: 'boom' }, 500)], /could not apply this coupon/i],
      [real.applyWixCoupon, 'SAVE10', [{ cart: { coupons: [] } }], /could not apply this coupon/i],
      [real.applyWixGiftCard, 'GC-CODE-1', [jsonResponse({ message: 'boom' }, 500)], /could not apply this Gift Card/i],
      [real.applyWixGiftCard, 'GC-CODE-1', [{ cart: { paymentInfo: { giftCards: [{ id: 'gc-1' }] } } }], /could not apply this Gift Card/i],
    ] as const) {
      await expect(fn(createWixBrowserClientMock([...responses]).client, 'cart-1', code)).rejects.toThrow(errRe);
    }

    const res428 = await real.applyWixCoupon(
      createWixBrowserClientMock([jsonResponse({ message: 'Operating hours closed' }, 428)]).client,
      'cart-1',
      'SDGC-60-TEST2345'
    ).catch((err) => err);
    expect(res428).toMatchObject({ name: 'WixBookingCheckoutClientError', status: 428 });
    expect(res428.message).toContain('Operating hours closed');
  });
});
