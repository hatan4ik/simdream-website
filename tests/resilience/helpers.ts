import type { Page, Route } from '@playwright/test';
import {
  PAYMENTS_UNAVAILABLE_MESSAGE as PAYMENTS_DISABLED_MESSAGE,
  addDays,
  checkoutButton,
  fillPilotDetails,
  openStorefrontView,
} from '../support/booking-harness';
import { blockThirdPartyRequests, expect, preferLanguage } from '../support/e2e';
import {
  fulfillOpenSlots,
  gate,
  isCheckoutApi,
  isSlotsApi,
  openStartTimes,
  requestedDate,
  slotsPayload,
} from '../support/playwright-routes';

export {
  PAYMENTS_DISABLED_MESSAGE,
  addDays,
  checkoutButton,
  fillPilotDetails,
  fulfillOpenSlots,
  gate,
  isCheckoutApi,
  isSlotsApi,
  openStartTimes,
  requestedDate,
  slotsPayload,
};

export const SOLD_OUT_HEADING = /No open runway slots/;
/** Raw browser network errors (Chromium, Firefox, WebKit) that customers should never see verbatim. */
export const RAW_NETWORK_ERROR = /Failed to fetch|NetworkError|Load failed/;

/** English UI, no third-party traffic, and `/api/slots` answered by `slots`. */
export async function openBookingPage(
  page: Page,
  baseURL: string | undefined,
  slots: (route: Route) => Promise<void> = fulfillOpenSlots,
  options: { view?: 'storefront' | 'wizard' } = {}
): Promise<void> {
  if (!baseURL) throw new Error('baseURL is required');
  await blockThirdPartyRequests(page, baseURL);
  await preferLanguage(page, 'en');
  await page.route(isSlotsApi, slots);
  await page.goto('/book');
  if (options.view === 'wizard') {
    await expect(page.getByRole('heading', { level: 1, name: 'Choose Flight Date & Operational Slot' })).toBeVisible();
    return;
  }
  await openStorefrontView(page);
}

export function slotButton(page: Page, startTime: string) {
  return page.getByRole('button', { name: new RegExp(`^${startTime}\\b`) });
}

export async function expectDepartureSelected(page: Page): Promise<void> {
  await expect(page.locator('[data-storefront-status="ready"]')).toBeVisible();
}

export async function settleFrames(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  );
}
