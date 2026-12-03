import type { Page } from '@playwright/test';
import { expect, expectThemeApplied, preferTheme } from '../support/e2e';
import { showPaidBoardingPass } from '../usability/support/boarding-pass';
import { test } from '../usability/support/fixtures';
import { gotoSettled, isolateFromThirdParties } from '../usability/support/page';
import { expectAxeBaseline } from './support/axe-baseline';
import { SCAN_THEMES, SECONDARY_SCAN_STATES, secondaryScanKey, type SecondaryScanState } from './support/scan-keys';

const OPEN_STATE: Record<SecondaryScanState, (page: Page) => Promise<void>> = {
  'boarding pass (paid)': async (page) => {
    await showPaidBoardingPass(page);
  },
  'member dashboard (anonymous)': async (page) => {
    await gotoSettled(page, '/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in to your Flight Deck' })).toBeVisible();
  },
  'not found page': async (page) => {
    const response = await page.goto('/definitely-missing');
    expect(response?.status()).toBe(404);
    await expect(page.locator('[data-not-found] h1')).toBeVisible();
  },
};

test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 120_000 });

for (const theme of SCAN_THEMES) {
  test.describe(`secondary pages in the ${theme} theme`, () => {
    test.beforeEach(async ({ page, baseURL }) => {
      await isolateFromThirdParties(page, baseURL);
      await preferTheme(page, theme);
    });

    for (const state of SECONDARY_SCAN_STATES) {
      test(`the ${state} has no new serious or critical WCAG A/AA violations`, async ({ page }, testInfo) => {
        await OPEN_STATE[state](page);
        await expectThemeApplied(page, theme);

        await expectAxeBaseline(page, testInfo, secondaryScanKey(state, theme));
      });
    }
  });
}
