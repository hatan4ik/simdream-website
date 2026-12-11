import { devices } from '@playwright/test';
import { expect } from '../support/e2e';
import { test } from '../usability/support/fixtures';
import { gotoSettled, isolateFromThirdParties } from '../usability/support/page';
import { expectAxeBaseline } from './support/axe-baseline';
import { MOBILE_SCAN_ROUTES, mobileScanKey } from './support/scan-keys';

// Browser type is fixed per project, so only the Pixel 7 viewport and input traits are applied.
const { defaultBrowserType: _browserType, ...pixel7 } = devices['Pixel 7'];

// Static scans: video adds encoding cost without adding signal; the axe JSON is attached instead.
test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 120_000 });

test.describe('mobile viewport (Pixel 7)', () => {
  test.use(pixel7);

  for (const route of MOBILE_SCAN_ROUTES) {
    test(`${route} has no new serious or critical WCAG A/AA violations`, async ({ page, baseURL }, testInfo) => {
      await isolateFromThirdParties(page, baseURL);
      await gotoSettled(page, route);
      await expect(page.locator('main').first()).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      expect(page.viewportSize()?.width).toBe(412);

      await expectAxeBaseline(page, testInfo, mobileScanKey(route));
    });
  }
});
