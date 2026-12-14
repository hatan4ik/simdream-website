import { translations } from '@/lib/i18n/translations';
import { expect, preferTheme } from '../support/e2e';
import { test } from '../usability/support/fixtures';
import {
  checkoutButton,
  fillStorefrontManifest,
  findBookableDate,
  openStorefrontOn,
  openWizardStep,
  showZeroSlotState,
  storefrontVoucher,
} from '../usability/support/booking';
import { isolateFromThirdParties } from '../usability/support/page';
import { scanThemesInPlace } from './support/axe-baseline';
import { bookingScanKey } from './support/scan-keys';

test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 120_000 });

test.describe('booking states (cockpit, brand, studio)', () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await isolateFromThirdParties(page, baseURL);
    await preferTheme(page, 'cockpit');
  });

  test('the add-on step has no new serious or critical WCAG A/AA violations across all themes', async ({ page }, testInfo) => {
    await openWizardStep(page, 2);
    await expect(page.getByRole('checkbox').first()).toBeVisible();

    await scanThemesInPlace(page, testInfo, (theme) => bookingScanKey('add-on step', theme));
  });

  test('the manifest with validation errors shown has no new serious or critical WCAG A/AA violations across all themes', async ({
    page,
    request,
  }, testInfo) => {
    const { date } = await findBookableDate(request);
    await openStorefrontOn(page, date);
    await fillStorefrontManifest(page);
    const voucher = storefrontVoucher(page);
    await voucher.input.fill('SD-VOUCH-NOTAREALCODE0000');
    await voucher.apply.click();
    await expect(page.getByText(translations.en.booking.wixBookingAuthorityRequired).first()).toBeVisible();
    await checkoutButton(page).click();
    await expect(page.getByRole('alert').filter({ hasText: translations.en.booking.wixBookingAuthorityRequired }).first()).toBeVisible();

    await scanThemesInPlace(page, testInfo, (theme) => bookingScanKey('manifest with errors', theme));
  });

  test('the zero-slot recovery state has no new serious or critical WCAG A/AA violations across all themes', async ({ page }, testInfo) => {
    await showZeroSlotState(page);
    await expect(page.getByTestId('booking-next-day')).toBeVisible();

    await scanThemesInPlace(page, testInfo, (theme) => bookingScanKey('zero-slot state', theme));
  });

  test('the guided wizard pilot manifest (step 3) has no new serious or critical WCAG A/AA violations across all themes', async ({
    page,
  }, testInfo) => {
    await openWizardStep(page, 3);
    await expect(page.getByTestId('booking-pilot-name')).toBeVisible();
    await expect(checkoutButton(page)).toBeVisible();

    await scanThemesInPlace(page, testInfo, (theme) => bookingScanKey('wizard manifest step', theme));
  });
});
