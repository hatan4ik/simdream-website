import type { Page, Request, Route } from '@playwright/test';
import type { FlightSlot } from '../../types';
import { evaluateDailyEfficiency, generateKantorovichSlots } from '../../lib/scheduler/kantorovich-engine';

const DURATIONS = [30, 45, 60, 90, 120] as const;

export const isSlotsApi = (url: URL) => url.pathname === '/api/slots';
export const isCheckoutApi = (url: URL) => url.pathname === '/api/checkout';

export function requestedDate(request: Request): string {
  return new URL(request.url()).searchParams.get('date') ?? '';
}

/** Realistic `/api/slots` payload built by the real scheduler over an empty calendar. */
export function slotsPayload(requestUrl: string, transform: (slots: FlightSlot[]) => FlightSlot[] = (slots) => slots) {
  const url = new URL(requestUrl);
  const date = url.searchParams.get('date') ?? '';
  const duration = Number(url.searchParams.get('duration') ?? 60);
  const durationAvailability = Object.fromEntries(
    DURATIONS.map((candidate) => {
      const open = generateKantorovichSlots(date, candidate, []).filter((slot) => slot.available);
      return [
        candidate,
        { availableCount: open.length, minPriceIls: open.length ? Math.min(...open.map((slot) => slot.dynamicPriceIls)) : 0 },
      ];
    })
  );
  return {
    slots: transform(generateKantorovichSlots(date, duration, [])),
    efficiency: evaluateDailyEfficiency(date, []),
    durationAvailability,
  };
}

export function fulfillOpenSlots(route: Route): Promise<void> {
  return route.fulfill({ json: slotsPayload(route.request().url()) });
}

export function openStartTimes(requestUrl: string): string[] {
  return slotsPayload(requestUrl)
    .slots.filter((slot) => slot.available)
    .map((slot) => slot.startTime);
}

export interface Gate {
  promise: Promise<void>;
  open: () => void;
}

/** A latch for holding an intercepted request until the test releases it. */
export function gate(): Gate {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

/** Augments live `/api/slots` responses with `wixBookingsAuthoritative: true`. */
export async function mockWixAuthoritativeSlots(page: Page): Promise<void> {
  await page.route(isSlotsApi, async (route) => {
    const response = await route.fetch();
    const payload = (await response.json()) as Record<string, unknown>;
    await route.fulfill({ response, json: { ...payload, wixBookingsAuthoritative: true } });
  });
}

export interface WixCheckoutCartMockOptions {
  date: string;
  basePriceIls?: number;
  couponCode?: string;
  couponDiscountIls?: number;
  giftCardSuffix?: string;
  giftCardAmountIls?: number;
}

/**
 * Mocks the full Wix visitor checkout flow (`/api/slots` authoritative, `/api/wix/bookings/checkout`,
 * `/oauth2/token`, `/_api/service-availability/v2/time-slots/get`, `/bookings/v2/bookings`, and `/ecom/v2/carts**`)
 * so Playwright tests can verify coupon + gift-card stacking without hitting Wix servers.
 */
export async function mockWixCheckoutCartFlow(page: Page, options: WixCheckoutCartMockOptions): Promise<void> {
  const {
    date,
    basePriceIls = 690,
    couponCode = 'OFF-100',
    couponDiscountIls = 100,
    giftCardSuffix = 'K98D',
    giftCardAmountIls = 200,
  } = options;

  await mockWixAuthoritativeSlots(page);
  await page.route('**/api/wix/bookings/checkout', (route) =>
    route.fulfill({
      json: {
        slotAvailability: {
          serviceId: 'svc-60',
          scheduleId: 'sched-60',
          localStartDate: `${date}T10:00:00`,
          localEndDate: `${date}T11:00:00`,
          bookable: true,
        },
        timeZone: 'Asia/Jerusalem',
        location: { id: 'loc-1', locationType: 'BUSINESS' },
        paymentOptions: { online: true, inPerson: false },
      },
    })
  );
  await page.route('**/oauth2/token', (route) =>
    route.fulfill({ json: { access_token: 'visitor-tok', expires_in: 3600, refresh_token: 'ref-tok' } })
  );
  await page.route('**/_api/service-availability/v2/time-slots/get', (route) =>
    route.fulfill({ json: { timeSlot: { bookable: true, scheduleId: 'sched-60' } } })
  );
  await page.route('**/bookings/v2/bookings', (route) =>
    route.fulfill({ json: { booking: { id: 'booking-cg-1' } } })
  );

  let couponApplied = false;
  let giftCardApplied = false;
  await page.route('**/ecom/v2/carts**', async (route) => {
    const url = route.request().url();
    if (url.endsWith('/add-coupon')) {
      couponApplied = true;
      await route.fulfill({ json: { cart: { coupons: [{ id: 'coupon-off-100', code: couponCode }] } } });
      return;
    }
    if (url.endsWith('/add-gift-card')) {
      giftCardApplied = true;
      await route.fulfill({
        json: { cart: { paymentInfo: { giftCards: [{ id: 'gc-1', obfuscatedCode: `****${giftCardSuffix}` }] } } },
      });
      return;
    }
    if (url.endsWith('/calculate')) {
      const discount = couponApplied ? couponDiscountIls : 0;
      const preGcTotal = basePriceIls - discount;
      await route.fulfill({
        json: {
          summary: {
            violations: [],
            priceSummary: { discount: { amount: String(discount) }, total: { amount: String(preGcTotal) } },
            ...(giftCardApplied
              ? {
                  paymentSummary: {
                    giftCards: [{ giftCardId: 'gc-1', redeemAmount: { amount: String(giftCardAmountIls) } }],
                    totalAfterGiftCards: { amount: String(Math.max(0, preGcTotal - giftCardAmountIls)) },
                  },
                }
              : {}),
          },
        },
      });
      return;
    }
    await route.fulfill({ json: { cart: { id: 'cart-cg-1' } } });
  });
}
