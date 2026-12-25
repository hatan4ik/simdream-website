import type { Page } from '@playwright/test';
import { expect, test } from '../support/e2e';
import { measureHorizontalOverflow } from './support/geometry';
import { afterNextPaint, freezeCssMotion, gotoSettled, isolateFromThirdParties } from './support/page';

test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page, baseURL }) => {
  await isolateFromThirdParties(page, baseURL);
});

async function enableTouchViewport(page: Page, width: number, height: number, scale = 2): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: scale,
    mobile: true,
  });
  await page.setViewportSize({ width, height });
  await afterNextPaint(page);
}

test('tablet portrait & landscape reach every core section in 2 taps via the 2-column touch menu with zero overflow', async ({
  page,
}) => {
  for (const [label, width, height] of [
    ['iPad Portrait', 768, 1024],
    ['iPad Landscape', 1024, 768],
  ] as const) {
    await enableTouchViewport(page, width, height);
    await gotoSettled(page, '/en');
    await freezeCssMotion(page);

    expect(await measureHorizontalOverflow(page), `${label} /en`).toEqual({
      documentWidth: width,
      viewportWidth: width,
      offenders: [],
    });

    const trigger = page.locator('[data-mobile-menu-trigger]');
    await expect(trigger, `${label} menu trigger visible`).toBeVisible();
    await trigger.click();

    const drawer = page.locator('[data-mobile-navigation]');
    await expect(drawer, `${label} drawer visible`).toBeVisible();

    // Every primary customer journey destination is directly reachable from the 2-column tablet menu.
    for (const href of ['/en/experiences', '/en/gifts', '/en/fear-of-flying', '/en/ground-school', '/en/pro']) {
      await expect(drawer.locator(`a[href="${href}"]`).first(), `${label} link ${href}`).toBeVisible();
    }

    // Verify 2-column layout on tablet (first two destination links sit side-by-side on the same row).
    const firstRowDiff = await drawer.evaluate((el) => {
      const grid = el.querySelector('div.grid');
      if (!grid) return 999;
      const items = [...grid.querySelectorAll('a')];
      if (items.length < 2) return 999;
      return Math.abs(items[0].getBoundingClientRect().top - items[1].getBoundingClientRect().top);
    });
    expect(firstRowDiff, `${label} drawer renders 2-column grid`).toBeLessThanOrEqual(4);

    // Tap directly into Fear of Flying and verify clean landing with zero overflow.
    await drawer.locator('a[href="/en/fear-of-flying"]').first().click();
    await expect(page).toHaveURL(/\/en\/fear-of-flying$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await measureHorizontalOverflow(page), `${label} /en/fear-of-flying`).toEqual({
      documentWidth: width,
      viewportWidth: width,
      offenders: [],
    });
  }
});

test('tablet touch screens keep all form inputs >= 16px (no Safari auto-zoom) and key controls >= 44px', async ({
  page,
}) => {
  await enableTouchViewport(page, 768, 1024);

  // 1. No < 16px form inputs across /gifts, /workshops, and /book.
  for (const route of ['/en/gifts', '/en/workshops', '/en/book']) {
    await gotoSettled(page, route);
    await freezeCssMotion(page);
    await afterNextPaint(page);

    const zoomOffenders = await page.evaluate(() => {
      const inputs = [
        ...document.querySelectorAll<HTMLElement>(
          'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"]), textarea, select'
        ),
      ];
      return inputs
        .filter((el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
        .map((el) => ({
          name: el.getAttribute('name') ?? el.id ?? el.tagName.toLowerCase(),
          fontSize: parseFloat(getComputedStyle(el).fontSize),
        }))
        .filter((entry) => entry.fontSize < 15.9);
    });
    expect(zoomOffenders, `${route} iPad inputs >= 16px`).toEqual([]);
    if (route === '/en/book') {
      // 2. Package (i) info buttons & guest sign-in link on /book meet >= 44px touch target floor.
      const bookInfoBox = await page.locator('[data-package-info]').first().boundingBox();
      expect(bookInfoBox?.width ?? 0, '/book package info width >= 44').toBeGreaterThanOrEqual(43.5);
      expect(bookInfoBox?.height ?? 0, '/book package info height >= 44').toBeGreaterThanOrEqual(43.5);

      const signInLinkBox = await page.getByRole('link', { name: /Sign in to save bookings/i }).first().boundingBox();
      expect(signInLinkBox?.height ?? 0, '/book sign-in link height >= 44').toBeGreaterThanOrEqual(43.5);
    }
  }

  // 3. Home spotlight carousel dots meet >= 44x44px on touch tablets.
  await gotoSettled(page, '/en');
  await afterNextPaint(page);
  const dotBox = await page.locator('[data-spotlight-dot]').first().boundingBox();
  expect(dotBox?.width ?? 0, 'home spotlight dot width >= 44').toBeGreaterThanOrEqual(43.5);
  expect(dotBox?.height ?? 0, 'home spotlight dot height >= 44').toBeGreaterThanOrEqual(43.5);

  // 4. /pro technical disclosure summary & recreational link meet >= 44px height on touch tablets.
  await gotoSettled(page, '/en/pro');
  await afterNextPaint(page);
  const summaryBox = await page.locator('details summary').first().boundingBox();
  expect(summaryBox?.height ?? 0, '/pro summary height >= 44').toBeGreaterThanOrEqual(43.5);
});

test('/gifts exposes above-the-fold hero jump CTA and sticky mobile/tablet purchase bar', async ({ page }) => {
  for (const [label, route, width, height] of [
    ['iPhone 15 EN', '/en/gifts', 390, 844],
    ['iPhone 15 HE RTL', '/he/gifts', 390, 844],
    ['iPad Portrait EN', '/en/gifts', 768, 1024],
  ] as const) {
    await enableTouchViewport(page, width, height);
    await gotoSettled(page, route);
    await freezeCssMotion(page);
    await afterNextPaint(page);

    const heroJump = page.getByTestId('gift-hero-jump-cta');
    await expect(heroJump, `${label} hero jump CTA visible`).toBeVisible();
    const heroBox = await heroJump.boundingBox();
    expect(heroBox?.y ?? 9999, `${label} hero jump CTA above fold`).toBeLessThan(height);

    const stickyBar = page.getByTestId('gift-sticky-bar');
    await expect(stickyBar, `${label} sticky bar visible`).toBeVisible();
    if (route === '/he/gifts') {
      const paddingBottom = await stickyBar.evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
      expect(paddingBottom, `${label} sticky bar uses single p-3 inset`).toBeLessThanOrEqual(16);
    }

    // Tapping the hero CTA scrolls directly to Step 2 (#gift-details) with zero overflow.
    await heroJump.click();
    await expect(page.locator('#gift-details')).toBeInViewport();
    await expect(page.getByTestId('gift-checkout-submit')).toBeVisible();
    expect(await measureHorizontalOverflow(page), `${label} ${route}`).toEqual({
      documentWidth: width,
      viewportWidth: width,
      offenders: [],
    });
  }
});

test('theme-bootstrap.js synchronizes meta[name="theme-color"] pre-paint across all themes and cockpit tones', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoSettled(page, '/en');

  for (const [theme, tone, expectedColor] of [
    ['brand', 'classic', '#f8fafc'],
    ['studio', 'classic', '#ffffff'],
    ['cockpit', 'classic', '#070b14'],
    ['cockpit', 'cobalt', '#0C1A33'],
    ['cockpit', 'squadron', '#102547'],
  ] as const) {
    await page.evaluate(
      ([t, ct]) => {
        localStorage.setItem('simdream_ui_theme', t);
        localStorage.setItem('simdream_cockpit_tone', ct);
      },
      [theme, tone]
    );
    await page.reload({ waitUntil: 'domcontentloaded' });
    const metaThemeColor = await page.locator('meta[name="theme-color"]').getAttribute('content');
    expect(metaThemeColor, `${theme}/${tone} pre-paint theme-color`).toBe(expectedColor);
  }
});
