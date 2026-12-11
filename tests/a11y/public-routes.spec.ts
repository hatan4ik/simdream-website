import { expect, expectThemeApplied, preferLanguage, preferTheme } from '../support/e2e';
import { test } from '../usability/support/fixtures';
import { afterNextPaint, expectLanguageRendered, gotoSettled, isolateFromThirdParties } from '../usability/support/page';
import { expectAxeBaseline } from './support/axe-baseline';
import { publicScanKey, PUBLIC_SCAN_LANGUAGES } from './support/scan-keys';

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
        await expectThemeApplied(page, 'cockpit');
        await expectAxeBaseline(page, testInfo, publicScanKey(route, 'cockpit', language));

        const switchTheme = async (target: 'brand' | 'studio') => {
          await page.locator('[data-ui-theme-switcher="compact"]').filter({ visible: true }).first().click();
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          await expectThemeApplied(page, target);
          await afterNextPaint(page);
        };

        await switchTheme('brand');
        await expectAxeBaseline(page, testInfo, publicScanKey(route, 'brand', language));

        if (includeStudio) {
          await switchTheme('studio');
          await expectAxeBaseline(page, testInfo, publicScanKey(route, 'studio', language));
        }
      });
    }
  });
}
