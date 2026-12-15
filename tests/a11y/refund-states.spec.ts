import type { Page } from '@playwright/test';
import { expect, expectThemeApplied, preferLanguage, preferTheme } from '../support/e2e';
import { test } from '../usability/support/fixtures';
import { afterNextPaint, gotoSettled, isolateFromThirdParties } from '../usability/support/page';
import { scanThemesInPlace } from './support/axe-baseline';
import { refundScanKey } from './support/scan-keys';

// The unlisted /refund page is not in PUBLIC_ROUTES (it is not a public route), so its states are
// scanned here: every step of the form, the inline errors, the confirmation and the "nothing was
// sent" ending, in all three themes, plus the first step in Hebrew (right to left).
test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 180_000 });

const future = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(Date.now() + 10 * 86_400_000));

async function fillOrderStep(page: Page) {
  await page.getByTestId('refund-order-ref').fill('WIX-77231');
  await page.getByTestId('refund-paid-ils').fill('690');
  await page.getByTestId('refund-email').fill('dana@example.com');
  await page.getByTestId('refund-name').fill('Dana Pilot');
  await page.getByTestId('refund-phone').fill('+972501234567');
  await page.getByTestId('refund-session-date').fill(future());
}

async function toReasonStep(page: Page) {
  await fillOrderStep(page);
  await page.getByTestId('refund-next').click();
  await expect(page.getByRole('heading', { level: 2, name: 'What happened?' })).toBeVisible();
  await expect(page.locator('[data-refund-verification]')).toBeVisible();
}

async function toReviewStep(page: Page) {
  await toReasonStep(page);
  await page.getByRole('radio', { name: /My plans changed/ }).check();
  await page.getByTestId('refund-next').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Review and send' })).toBeVisible();
}

/** `scanThemesInPlace` ends on `studio`; cycle once back to `cockpit` before scanning the next state. */
async function resetToCockpit(page: Page) {
  await page.locator('[data-ui-theme-switcher="compact"]').filter({ visible: true }).first().click();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expectThemeApplied(page, 'cockpit');
  await afterNextPaint(page);
}

test.describe('refund form states (cockpit, brand, studio)', () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await isolateFromThirdParties(page, baseURL);
    await preferTheme(page, 'cockpit');
  });

  test('the 5 linear /refund states have no new serious or critical WCAG A/AA violations across all themes', async ({
    page,
  }, testInfo) => {
    // 1. order step
    await gotoSettled(page, '/refund');
    await expect(page.getByTestId('refund-order-ref')).toBeVisible();
    await scanThemesInPlace(page, testInfo, (theme) => refundScanKey('order step', theme));

    // 2. order step with errors
    await resetToCockpit(page);
    await page.getByTestId('refund-next').click();
    await expect(page.getByRole('alert').filter({ hasText: 'Please check the highlighted fields.' })).toBeVisible();
    await scanThemesInPlace(page, testInfo, (theme) => refundScanKey('order step with errors', theme));

    // 3. reason step
    await resetToCockpit(page);
    await toReasonStep(page);
    await page.getByRole('radio', { name: /My plans changed/ }).check();
    await expect(page.locator('[data-refund-panel]')).toHaveAttribute('data-refund-outcome', 'full_refund_possible');
    await scanThemesInPlace(page, testInfo, (theme) => refundScanKey('reason step', theme));

    // 4. review step with errors
    await resetToCockpit(page);
    await page.getByTestId('refund-next').click();
    await expect(page.getByRole('heading', { level: 2, name: 'Review and send' })).toBeVisible();
    await page.getByTestId('refund-submit').click();
    await expect(page.getByText('Please confirm to continue.').first()).toBeVisible();
    await scanThemesInPlace(page, testInfo, (theme) => refundScanKey('review step with errors', theme));

    // 5. request received
    await resetToCockpit(page);
    await page.locator('[data-refund-form] input[type="checkbox"]').nth(0).check();
    await page.locator('[data-refund-form] input[type="checkbox"]').nth(1).check();
    await page.getByTestId('refund-submit').click();
    await expect(page.locator('[data-refund-success]')).toBeVisible();
    await scanThemesInPlace(page, testInfo, (theme) => refundScanKey('request received', theme));
  });

  test('the order step (he) has no new serious or critical WCAG A/AA violations across all themes', async ({
    page,
  }, testInfo) => {
    await preferLanguage(page, 'he');
    await gotoSettled(page, '/refund');
    await expect(page.getByTestId('refund-order-ref')).toBeVisible();
    await scanThemesInPlace(page, testInfo, (theme) => refundScanKey('order step (he)', theme));
  });

  test('the unavailable state has no new serious or critical WCAG A/AA violations across all themes', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/refund-requests', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Nothing was sent.' }) })
        : route.fallback()
    );
    await gotoSettled(page, '/refund');
    await toReviewStep(page);
    await page.locator('[data-refund-form] input[type="checkbox"]').nth(0).check();
    await page.locator('[data-refund-form] input[type="checkbox"]').nth(1).check();
    await page.getByTestId('refund-submit').click();
    await expect(page.locator('[data-refund-unavailable]')).toBeVisible();
    await scanThemesInPlace(page, testInfo, (theme) => refundScanKey('unavailable', theme));
  });
});
