import { expect, PUBLIC_ROUTES } from '../support/e2e';
import { test } from './support/fixtures';
import { findUndersizedTargets, measureHorizontalOverflow } from './support/geometry';
import { afterNextPaint, freezeCssMotion, gotoSettled, isolateFromThirdParties } from './support/page';

// Measurements of static layout: video adds encoding cost without adding signal.
test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page, baseURL }) => {
  await isolateFromThirdParties(page, baseURL);
});

/** The mobile navbar cluster (theme, language, Book, menu) needs about 454px, so narrower phones clip it. */
// 1024px covers small laptops, where the header once overflowed beside the inline links.
const WIDTHS = [320, 375, 768, 1024, 1280] as const;
const PHONE_TOUCH_VIEWPORT = { width: 390, height: 844 } as const;

for (const route of PUBLIC_ROUTES) {
  test(`${route} fits every viewport without horizontal overflow and keeps 24x24px phone touch targets`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: WIDTHS[WIDTHS.length - 1], height: 800 });
    await gotoSettled(page, route);
    await freezeCssMotion(page);

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await afterNextPaint(page);

      const report = await measureHorizontalOverflow(page);
      expect(report, `${route} at ${width}px`).toEqual({ documentWidth: width, viewportWidth: width, offenders: [] });
    }

    // Enable mobile coarse-pointer emulation on the same page load so `@media (pointer: coarse)`
    // applies when verifying WCAG 2.5.8 phone touch targets, matching a real touch phone.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: PHONE_TOUCH_VIEWPORT.width,
      height: PHONE_TOUCH_VIEWPORT.height,
      deviceScaleFactor: 2.625,
      mobile: true,
    });
    await afterNextPaint(page);

    expect(await findUndersizedTargets(page), `${route} touch targets at ${PHONE_TOUCH_VIEWPORT.width}px`).toEqual([]);
  });
}
