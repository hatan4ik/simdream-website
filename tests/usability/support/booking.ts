import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { expect, nextIsraelWeekday, type Language } from '../../support/e2e';
import { noDiscountBirthDate } from '../../support/booking-extras';
import {
  PAYMENTS_UNAVAILABLE_MESSAGE,
  checkoutButton,
  fillPilotDetails,
  israelDate,
  openStorefrontView,
  revealCalendarDate,
  stripDayButton,
  waitForSlotsResponse,
  wizardToggle,
} from '../../support/booking-harness';
import { gotoSettled, storefrontSlotButtons, tabTo, zeroSlotHeading } from './page';

export { PAYMENTS_UNAVAILABLE_MESSAGE, checkoutButton, openStorefrontView, stripDayButton, wizardToggle };

interface SlotsResponse {
  slots: Array<{ startTime: string; available: boolean }>;
}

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
  for (let offset = 2; offset <= 12; offset += 1) {
    const date = israelDate(offset);
    const response = await request.get(`/api/slots?date=${date}&duration=${durationMinutes}&includeEfficiency=true`);
    expect(response.status(), `GET /api/slots for ${date}`).toBe(200);
    const body = (await response.json()) as SlotsResponse;
    const openStartTimes = body.slots.filter((slot) => slot.available).map((slot) => slot.startTime);
    if (openStartTimes.length >= minimumOpenSlots) return { date, openStartTimes };
  }
  throw new Error(`No date in the next 12 days has ${minimumOpenSlots} open ${durationMinutes}-minute slots.`);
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
  await expect(zeroSlotHeading(page)).toBeVisible();
}

export async function openWizardStep(page: Page, step: 1 | 2 | 3): Promise<void> {
  const response = await page.goto('/book');
  expect(response?.status(), 'HTTP status of /book').toBe(200);
  await expect(wizardToggle(page)).toBeVisible();
  await wizardToggle(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Choose Flight Date & Operational Slot' })).toBeVisible();
  if (step === 1) return;

  const continueToAddons = page.getByRole('button', { name: 'Continue to Add-ons' });
  await expect(continueToAddons).toBeEnabled({ timeout: 20_000 });
  await continueToAddons.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cockpit Upgrades & Route Add-Ons' })).toBeVisible();
  if (step === 2) return;
  await page.getByRole('button', { name: 'Continue to Pilot Details' }).click();
  await expect(page.getByRole('heading', { name: 'Pilot in Command Details' })).toBeVisible();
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
