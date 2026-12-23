import { translations, type Language } from '@/lib/i18n/translations';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { completeBookingExtras } from '../support/booking-extras';
import { preferLanguage } from '../support/e2e';
import { mockWixCheckoutCartFlow } from '../support/playwright-routes';
import { expect, recordRequests, test } from './fixtures';
import { waitUntilInteractive } from './pages/hydration';
import {
  clickCalendarDateAndWait,
  findMultiAddonDay,
  openLocalizedBook,
  slotButtonByTime,
} from './pages/multilang-booking';
import { assertClearOfStickyChrome } from './pages/sticky-clearance';

const LANGUAGES: ReadonlyArray<{
  lang: Language;
  dir: 'ltr' | 'rtl';
  slotPosition: 'first' | 'middle' | 'last';
  addons: readonly string[];
}> = [
  { lang: 'he', dir: 'rtl', slotPosition: 'first', addons: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extra-seat'] },
  { lang: 'en', dir: 'ltr', slotPosition: 'middle', addons: ['addon-cold-dark', 'addon-classical-eu', 'addon-extra-seat'] },
  { lang: 'ru', dir: 'ltr', slotPosition: 'last', addons: ['addon-cold-dark', 'addon-night-neon', 'addon-extra-seat'] },
  { lang: 'fr', dir: 'ltr', slotPosition: 'first', addons: ['addon-med-islands', 'addon-extra-seat'] },
  { lang: 'ar', dir: 'rtl', slotPosition: 'middle', addons: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extra-seat'] },
  { lang: 'es', dir: 'ltr', slotPosition: 'last', addons: ['addon-night-neon', 'addon-middle-east-legends'] },
  { lang: 'de', dir: 'ltr', slotPosition: 'first', addons: ['addon-cold-dark', 'addon-classical-eu', 'addon-extra-seat'] },
];

function pickTime(startTimes: readonly string[], position: 'first' | 'middle' | 'last'): string {
  if (position === 'last') return startTimes[startTimes.length - 1]!;
  if (position === 'middle') return startTimes[Math.floor(startTimes.length / 2)]!;
  return startTimes[0]!;
}

test.describe('multilingual multi-addon booking matrix (CI guard)', () => {
  for (const scenario of LANGUAGES) {
    test(`completes guided wizard with ${scenario.addons.length} add-ons (${scenario.lang.toUpperCase()} / ${scenario.slotPosition} slot)`, async ({
      page,
      schedule,
    }, testInfo) => {
      test.skip(
        testInfo.project.name !== 'chromium' && scenario.lang !== 'he' && scenario.lang !== 'en',
        'Full 7-language matrix runs on chromium; other engines run RTL (he) + LTR (en) smoke.'
      );
      const { date, startTimes } = await findMultiAddonDay(schedule, 120);
      const chosenTime = pickTime(startTimes, scenario.slotPosition);
      const checkoutRequests = recordRequests(page, '/api/checkout');

      await openLocalizedBook(page, scenario.lang);
      await expect(page.locator('html')).toHaveAttribute('lang', scenario.lang);
      await expect(page.locator(`[dir="${scenario.dir}"]`).first()).toBeVisible();

      await page.locator('[data-booking-view="wizard"]').filter({ visible: true }).first().click();
      await clickCalendarDateAndWait(page, date);
      const slotBtn = slotButtonByTime(page, chosenTime);
      await assertClearOfStickyChrome(slotBtn, `slot-${scenario.lang}-${chosenTime}`);
      await slotBtn.click();

      await page.getByRole('button', { name: translations[scenario.lang].booking.continueToAddons }).click();

      for (const addonId of scenario.addons) {
        const cb = page.locator(`input[id$="-${addonId}"]`).first();
        await assertClearOfStickyChrome(cb, `${scenario.lang}-${addonId}`);
        await cb.check();
      }

      const upgradedDuration = scenario.addons.filter((id) => id !== 'addon-extra-seat').length >= 2 ? 120 : 90;
      const upgradedStarts = (await schedule.day(date, upgradedDuration)).slots
        .filter((slot) => slot.available && (slot.maxAvailableMinutes ?? 0) >= upgradedDuration)
        .map((slot) => slot.startTime);

      if (upgradedStarts.length > 1) {
        await page.getByRole('button', { name: translations[scenario.lang].booking.back }).click();
        const alternateTime = upgradedStarts.find((t) => t !== chosenTime) ?? upgradedStarts[0]!;
        const altBtn = slotButtonByTime(page, alternateTime);
        await altBtn.click();
        await page.getByRole('button', { name: translations[scenario.lang].booking.continueToAddons }).click();
        for (const addonId of scenario.addons) {
          await expect(page.locator(`input[id$="-${addonId}"]`).first()).toBeChecked();
        }
      }

      await page.getByRole('button', { name: translations[scenario.lang].booking.continueToPilot }).click();

      await page.locator('input[id$="-pilot-name"]:visible').first().fill('Nat Nat');
      await page.locator('input[type="email"]:visible').first().fill(`nat.${scenario.lang}@example.com`);
      await page.locator('input[type="tel"]:visible').first().fill('+972547773074');
      await completeBookingExtras(page);

      const submitBtn = page.locator('button[type="submit"][data-ui-control="button"]:visible').last();
      await submitBtn.click();

      await expect(
        page.getByRole('alert').filter({ hasText: translations[scenario.lang].booking.wixBookingAuthorityRequired }).first()
      ).toBeVisible();
      expect(checkoutRequests).toHaveLength(0);
    });
  }

  for (const lang of ['de', 'ar', 'es'] as const) {
    test(`Express Shop keeps selected slot across multi-addon add, remove & slot switch (${lang.toUpperCase()})`, async ({
      page,
      schedule,
      isMobile,
    }, testInfo) => {
      test.skip(isMobile || (page.viewportSize()?.width ?? 0) < 640, 'Express Shop is desktop-only.');
      test.skip(
        testInfo.project.name !== 'chromium' && lang !== 'ar',
        'Full Express Shop language sweep runs on chromium; other engines run RTL (ar) smoke.'
      );
      const { date, startTimes } = await findMultiAddonDay(schedule, 150);
      const checkoutRequests = recordRequests(page, '/api/checkout');

      await openLocalizedBook(page, lang);
      await page.locator('[data-booking-view="storefront"]').click();
      await expect(page.locator('#storefront-buy-box')).toBeVisible();
      await clickCalendarDateAndWait(page, date);

      const firstSlot = slotButtonByTime(page, startTimes[0]!);
      await firstSlot.click();

      const chosen = ['addon-cold-dark', 'addon-classical-eu', 'addon-extra-seat'] as const;
      for (const addonId of chosen) {
        const card = page.locator(`[data-addon-card="${addonId}"]`);
        await card.scrollIntoViewIfNeeded();
        await card.locator('button').last().click();
      }
      await expect(page.locator('#storefront-buy-box button[data-remove-addon]')).toHaveCount(3);
      await expect(page.locator('[data-addon-card="addon-xwind-ifr"] button').last()).toBeDisabled();

      await page.locator('#storefront-buy-box button[data-remove-addon]').first().click();
      await expect(page.locator('#storefront-buy-box button[data-remove-addon]')).toHaveCount(2);
      const upgraded90Starts = (await schedule.day(date, 90)).slots
        .filter((slot) => slot.available && (slot.maxAvailableMinutes ?? 0) >= 90)
        .map((slot) => slot.startTime);
      if (upgraded90Starts.length > 1) {
        await slotButtonByTime(page, upgraded90Starts[upgraded90Starts.length - 1]!).click();
      }

      await assertClearOfStickyChrome(page.locator('#storefront-pilot-name'), `storefront-${lang}-pilot-name`);
      await page.locator('#storefront-pilot-name').fill('Nat Nat');
      await page.locator('#storefront-pilot-email').fill(`nat.${lang}.shop@example.com`);
      await assertClearOfStickyChrome(page.locator('#storefront-pilot-phone'), `storefront-${lang}-pilot-phone`);
      await page.locator('#storefront-pilot-phone').fill('+972547773074');
      await completeBookingExtras(page);

      await page.locator('#storefront-buy-box button[type="submit"]').click();

      await expect(
        page.getByRole('alert').filter({ hasText: translations[lang].booking.wixBookingAuthorityRequired }).first()
      ).toBeVisible();
      expect(checkoutRequests).toHaveLength(0);
    });
  }

  test('localized gift voucher checkouts submit with the active page language across all 7 locales', async ({ page }, testInfo) => {
    const locales =
      testInfo.project.name === 'chromium'
        ? LANGUAGES
        : LANGUAGES.filter(({ lang }) => lang === 'he' || lang === 'en');
    for (const { lang } of locales) {
      await preferLanguage(page, lang);
      const path = localizeInternalHref('/gifts', lang);
      await page.goto(path);
      await expect(page.locator('html')).not.toHaveAttribute('data-language-pending', /.*/);
      const nameInputs = page.locator('input[type="text"]:visible');
      // A routed-locale or Hebrew page shows the server HTML at once, and the form hydrates after the layout:
      // text typed into a control React does not own yet is reset when it takes over (seen in CI as an empty first field).
      await waitUntilInteractive(nameInputs.first());
      await nameInputs.nth(0).fill('Aviad Tester');
      await nameInputs.nth(1).fill('Nat Nat');
      const emailInputs = page.locator('input[type="email"]:visible');
      if ((await emailInputs.count()) > 1) {
        await emailInputs.first().fill(`recipient.${lang}.voucher@example.com`);
      }
      await emailInputs.last().fill(`nat.${lang}.voucher@example.com`);
      await page.locator('input[type="tel"]:visible').first().fill('+972547773074');

      const boxes = page.locator('[data-consent-agreement] input[type="checkbox"]:visible');
      for (let i = 0; i < (await boxes.count()); i += 1) {
        const box = boxes.nth(i);
        await assertClearOfStickyChrome(box, `voucher-${lang}-consent-${i}`);
        await box.check();
        await expect(box).toBeChecked();
      }

      await expect(nameInputs.nth(0)).toHaveValue('Aviad Tester');
      await expect(nameInputs.nth(1)).toHaveValue('Nat Nat');
      const submitBtn = page.locator('form button[type="submit"]:visible').last();
      await expect(submitBtn).toBeEnabled();
      const checkoutResp = page.waitForResponse((response) => response.url().endsWith('/api/checkout'));
      await submitBtn.click();
      const response = await checkoutResp;
      expect(response.status(), `POST /api/checkout for ${path}`).toBe(503);
    }
  });

  test('allows applying both a Coupon (OFF-100) and a Gift Card (8AQMJWNT1V5RK98D) on the same Wix cart without hiding the second option', async ({
    page,
    schedule,
  }) => {
    const { date, startTimes } = await findMultiAddonDay(schedule, 120);
    await mockWixCheckoutCartFlow(page, { date });

    await openLocalizedBook(page, 'en');
    await clickCalendarDateAndWait(page, date);
    await slotButtonByTime(page, startTimes[0]!).click();
    await page.getByRole('button', { name: translations.en.booking.continueToAddons }).click();
    await page.getByRole('button', { name: translations.en.booking.continueToPilot }).click();

    await page.locator('input[id$="-pilot-name"]:visible').first().fill('Nat Nat');
    await page.locator('input[type="email"]:visible').first().fill('nat.cg@example.com');
    await page.locator('input[type="tel"]:visible').first().fill('+972547773074');
    await completeBookingExtras(page);

    const selector = page.locator('[data-booking-code-type-selector]').first();
    await expect(selector).toBeVisible();
    const codeInput = page.locator('input[dir="ltr"][class*="uppercase"]:visible').last();

    // 1. Apply Coupon OFF-100
    await codeInput.fill('OFF-100');
    await page.getByRole('button', { name: translations.en.booking.applyCode }).click();
    await expect(page.locator('[data-applied-code-kind="coupon"]')).toContainText('OFF-100');

    // 2. Verify the Gift Card option did NOT disappear and is now selected for the second code
    await expect(selector).toBeVisible();
    await expect(selector.locator('button').nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(codeInput).toBeVisible();

    // 3. Apply Gift Card 8AQMJWNT1V5RK98D on top of OFF-100
    await codeInput.fill('8AQMJWNT1V5RK98D');
    await page.getByRole('button', { name: translations.en.booking.applyCode }).click();
    await expect(page.locator('[data-applied-code-kind="coupon"]')).toContainText('OFF-100');
    await expect(page.locator('[data-applied-code-kind="gift-card"]')).toContainText('****K98D');
  });
});
