import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { BookingPage } from '../../e2e/pages/booking-page';
import { ScheduleApi } from '../../e2e/pages/schedule-api';
import { expect, nextIsraelWeekday, type Language } from '../../support/e2e';
import { noDiscountBirthDate } from '../../support/booking-extras';
import {
  PAYMENTS_UNAVAILABLE_MESSAGE,
  checkoutButton,
  fillPilotDetails,
  openStorefrontView,
  revealCalendarDate,
  stripDayButton,
  waitForSlotsResponse,
  wizardToggle,
} from '../../support/booking-harness';
import { gotoSettled, storefrontSlotButtons, tabTo, zeroSlotHeading } from './page';

export { PAYMENTS_UNAVAILABLE_MESSAGE, checkoutButton, openStorefrontView, stripDayButton, wizardToggle };

const WIZARD_STEP_HEADING: Record<1 | 2 | 3, string> = {
  1: 'Choose Flight Date & Time',
  2: 'Cockpit Upgrades & Route Add-Ons',
  3: 'Pilot in Command Details',
};

/** Ensures an ISO date is visible without coupling browser checks to a displayed language. */
export function ensureStorefrontDateVisible(page: Page, isoDate: string): Promise<Locator> {
  return revealCalendarDate(page, isoDate, { maxSteps: 8, graceMs: 3_000 });
}

/** Finds a date inside the 14-day strip with at least `minimumOpenSlots` open slots for the duration. */
export async function findBookableDate(
  request: APIRequestContext,
  durationMinutes = 60,
  minimumOpenSlots = 2
): Promise<{ date: string; openStartTimes: string[] }> {
  const { date, openStartTimes } = await new ScheduleApi(request).findOpenSlot({
    duration: durationMinutes,
    minOpenSlots: minimumOpenSlots,
  });
  return { date, openStartTimes };
}

export async function openStorefrontOn(page: Page, date: string, _language: Language = 'en'): Promise<void> {
  await gotoSettled(page, '/book');
  await openStorefrontView(page);
  const dateButton = await ensureStorefrontDateVisible(page, date);
  await selectStorefrontDate(page, date, () => dateButton.click());
}

export async function selectStorefrontDate(page: Page, date: string, choose: () => Promise<void>): Promise<void> {
  const slotsLoaded = waitForSlotsResponse(page, { date });
  await choose();
  expect((await slotsLoaded).status()).toBe(200);
  await expect(storefrontSlotButtons(page).first()).toBeVisible();
}

export async function showZeroSlotState(page: Page): Promise<void> {
  await gotoSettled(page, '/book');
  await openStorefrontView(page);
  await page.locator('[data-booking-package-card="45"]').click();
  const saturdayButton = await ensureStorefrontDateVisible(page, nextIsraelWeekday(6));
  await saturdayButton.click();
  await expect(zeroSlotHeading(page).or(page.locator('[data-promo-ineligible="true"]'))).toBeVisible();
}

export async function openWizardStep(page: Page, step: 1 | 2 | 3, opts: { skipGoto?: boolean } = {}): Promise<void> {
  await new BookingPage(page).openWizardAtStep(step, opts);
  await expect(page.getByRole('heading', { name: WIZARD_STEP_HEADING[step] })).toBeVisible();
}

export function storefrontVoucher(page: Page): { input: Locator; apply: Locator } {
  return {
    input: page.getByTestId('booking-promo-input'),
    apply: page.getByTestId('booking-promo-apply'),
  };
}

export async function fillStorefrontManifest(page: Page): Promise<void> {
  await fillPilotDetails(page, {
    name: 'Dana Keyboard',
    email: 'dana.keyboard@example.com',
    phone: '054-555-0101',
  });
}

export async function completeExtrasByKeyboard(page: Page): Promise<void> {
  await tabTo(page, page.getByTestId('booking-pilot-dob'));
  const [year, month, day] = noDiscountBirthDate().split('-');
  await page.keyboard.type(`${month}${day}${year}`);
  const boxes = page.locator('[data-consent-agreement] input[type="checkbox"]').filter({ visible: true });
  const count = await boxes.count();
  expect(count, 'visible checkout consent checkbox count').toBe(1);
  for (let index = 0; index < count; index += 1) {
    const box = boxes.nth(index);
    await tabTo(page, box);
    await page.keyboard.press('Space');
    await expect(box).toBeChecked();
  }
}
