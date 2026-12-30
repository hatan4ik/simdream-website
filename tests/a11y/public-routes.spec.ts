import { devices, type Page } from '@playwright/test';
import { expect, preferLanguage, preferTheme, test } from '../support/e2e';
import { expectLanguageRendered, gotoSettled, isolateFromThirdParties, showPaidBoardingPass } from '../usability/support/page';
import { expectAxeBaseline, scanThemesInPlace } from './support/axe-baseline';
import {
  MOBILE_SCAN_ROUTES,
  PUBLIC_SCAN_LANGUAGES,
  REFLOW_SCAN_ROUTES,
  SECONDARY_SCAN_STATES,
  mobileScanKey,
  publicScanKey,
  secondaryScanKey,
  type SecondaryScanState,
} from './support/scan-keys';

// Reduced motion keeps decorative animation still, so every scan sees the same page.
test.use({ reducedMotion: 'reduce', video: 'off' });
// Full-page axe runs are CPU-heavy; allow for a loaded CI machine.
test.describe.configure({ timeout: 120_000 });

/**
 * Clean Studio layers on the SimDream Day (`brand`) daylight tokens (AGENTS.md §1), so scanning
 * the five core conversion funnel routes in Studio plus all 14 public routes in `brand` and
 * `cockpit` (and all three themes on Arabic RTL routes) catches every token regression without
 * redundant full-site Studio passes.
 */
const STUDIO_CORE_ROUTES: ReadonlySet<string> = new Set(['/', '/experiences', '/book', '/pro', '/offers']);

for (const { language, routes } of PUBLIC_SCAN_LANGUAGES) {
  test.describe(`public routes (${language})`, () => {
    for (const route of routes) {
      const includeStudio = language === 'ar' || STUDIO_CORE_ROUTES.has(route);
      const themesLabel = includeStudio ? 'cockpit, brand, studio' : 'cockpit, brand';

      test(`${route} has no new serious or critical WCAG A/AA violations (${themesLabel})`, async ({ page, baseURL }, testInfo) => {
        await isolateFromThirdParties(page, baseURL);
        await preferTheme(page, 'cockpit');
        await preferLanguage(page, language);
        await gotoSettled(page, route);
        await expect(page.locator('main').first()).toBeVisible();
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();

        // Guard the scan key: the scan must really run in the theme and language it is filed under.
        await expectLanguageRendered(page, language);
        await scanThemesInPlace(page, testInfo, (theme) => publicScanKey(route, theme, language), includeStudio);
      });
    }
  });
}

// Browser type is fixed per project, so only the Pixel 7 viewport and input traits are applied.
const { defaultBrowserType: _browserType, ...pixel7 } = devices['Pixel 7'];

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

test.describe('WCAG 1.4.10 reflow (320px narrow viewport)', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const route of REFLOW_SCAN_ROUTES) {
    test(`${route} reflows at 320px without horizontal overflow`, async ({ page, baseURL }) => {
      await isolateFromThirdParties(page, baseURL);
      await preferLanguage(page, 'he');
      await gotoSettled(page, route);
      await expect(page.locator('main').first()).toBeVisible();
      const overflowPx = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflowPx, `${route} horizontal overflow at 320px`).toBeLessThanOrEqual(2);
    });
  }
});

const OPEN_SECONDARY_STATE: Record<SecondaryScanState, (page: Page) => Promise<void>> = {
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

test.describe('secondary pages (cockpit, brand, studio)', () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await isolateFromThirdParties(page, baseURL);
    await preferTheme(page, 'cockpit');
  });

  for (const state of SECONDARY_SCAN_STATES) {
    test(`the ${state} has no new serious or critical WCAG A/AA violations across all themes`, async ({ page }, testInfo) => {
      await OPEN_SECONDARY_STATE[state](page);
      await scanThemesInPlace(page, testInfo, (theme) => secondaryScanKey(state, theme));
    });
  }
});
