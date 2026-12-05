import type { Page } from '@playwright/test';
import { expect } from '../../support/e2e';

export const PAID_BOOKING = {
  bookingReference: 'SD-737-QAUXBOARDING2345',
} as const;

/** Opens /book/success with a booking reference and waits until the confirmation renders. */
export async function showPaidBoardingPass(page: Page): Promise<void> {
  await page.goto(`/book/success?ref=${PAID_BOOKING.bookingReference}`);
  await expect(page.locator('#main-content').getByText(PAID_BOOKING.bookingReference)).toBeVisible();
}
