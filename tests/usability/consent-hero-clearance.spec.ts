import type { Page } from '@playwright/test';
import { NO_SEEDED_CONSENT } from '../support/consent';
import { expect, expectThemeApplied, LANGUAGES, preferLanguage, preferTheme, type Language, type UiTheme } from '../support/e2e';
import { test } from './support/fixtures';
import { afterNextPaint, expectLanguageRendered, gotoSettled, isolateFromThirdParties } from './support/page';

// A first-time visitor gets the cookie notice, fixed to the bottom of the screen and centred. On
// staging (release 1.36.1, 2026-11-27) it lay on top of all three hero actions at 1280x720 and
// 1366x768, the two most common laptop sizes: "Book a flight" could not be seen or clicked until
// the notice was answered. The notice stays out of flow and nothing reacts to it; instead it is
// one compact row on wide screens and the hero is shorter on short ones, so the actions end above it.
test.use({ storageState: NO_SEEDED_CONSENT, reducedMotion: 'reduce', video: 'off' });

const PANEL = '[data-consent-banner] > div';

interface Clearance {
  panel: { top: number; bottom: number; height: number } | null;
  scrollY: number;
  actions: { href: string | null; top: number; bottom: number; height: number; covered: boolean; reachable: boolean }[];
}

async function readClearance(page: Page): Promise<Clearance> {
  return page.evaluate((panelSelector) => {
    const panel = document.querySelector(panelSelector)?.getBoundingClientRect() ?? null;
    const hero = document.querySelector('h1')?.closest('section');
    const links = [...(hero?.querySelectorAll('a[data-ui-control="button"]') ?? [])];
    return {
      panel: panel ? { top: panel.top, bottom: panel.bottom, height: panel.height } : null,
      scrollY: window.scrollY,
      actions: links.map((link) => {
        const box = link.getBoundingClientRect();
        const covered = Boolean(panel) && box.left < panel!.right && box.right > panel!.left && box.top < panel!.bottom && box.bottom > panel!.top;
        // The visitor must be able to hit the action at its centre and just inside its lower edge.
        const hit = (x: number, y: number) => {
          const top = document.elementFromPoint(x, y);
          return Boolean(top) && link.contains(top);
        };
        const centreX = (box.left + box.right) / 2;
        return {
          href: link.getAttribute('href'),
          top: box.top,
          bottom: box.bottom,
          height: box.height,
          covered,
          reachable: hit(centreX, (box.top + box.bottom) / 2) && hit(centreX, box.bottom - 3),
        };
      }),
    };
  }, PANEL);
}

async function openFirstVisit(page: Page, baseURL: string | undefined, language: Language, theme: UiTheme): Promise<void> {
  await isolateFromThirdParties(page, baseURL);
  await preferTheme(page, theme);
  await preferLanguage(page, language);
  await gotoSettled(page, '/');
  await expectLanguageRendered(page, language);
  await expectThemeApplied(page, theme);
  await expect(page.locator(PANEL)).toBeVisible();
  await afterNextPaint(page);
}

function expectActionsClear(clearance: Clearance, label: string, required: readonly string[] = ['/book', '/about', '/vouchers']): void {
  expect(clearance.panel, `${label}: the notice is showing`).not.toBeNull();
  expect(clearance.scrollY, `${label}: the page is at the top`).toBe(0);
  expect(clearance.actions.map((action) => action.href), label).toEqual(['/book', '/about', '/vouchers']);
  for (const action of clearance.actions.filter((candidate) => required.includes(String(candidate.href)))) {
    const where = `${label} ${action.href} (${Math.round(action.top)} to ${Math.round(action.bottom)}, notice from ${Math.round(clearance.panel?.top ?? 0)})`;
    expect(action.covered, `${where}: under the notice`).toBe(false);
    expect(action.reachable, `${where}: can be hit`).toBe(true);
    expect(action.height, `${where}: keeps its tap height`).toBeGreaterThanOrEqual(44);
  }
}

test.describe('first visit: the cookie notice leaves the hero actions free', () => {
  // 1024x768 is the narrowest and 1440x830 the tallest untrimmed window: just above `short-desktop`.
  for (const [width, height] of [
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 830],
  ]) {
    for (const language of LANGUAGES) {
      test(`${language} at ${width}x${height}`, async ({ page, baseURL }) => {
        await page.setViewportSize({ width, height });
        await openFirstVisit(page, baseURL, language, 'brand');
        expectActionsClear(await readClearance(page), `${language} ${width}x${height}`);
      });
    }
  }

  // On a 390px phone the notice wraps to as much as 257px in the longer languages, and the three
  // actions take two rows. The primary action is free in every language; all three are free where
  // the copy is short enough. The second row in Russian, French, Spanish and German is a known limit.
  const ALL_THREE_ON_A_PHONE: readonly Language[] = ['he', 'en', 'ar'];
  for (const language of LANGUAGES) {
    test(`${language} at 390x844: the booking action is free${ALL_THREE_ON_A_PHONE.includes(language) ? ', and so are the other two' : ''}`, async ({
      page,
      baseURL,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await openFirstVisit(page, baseURL, language, 'brand');
      const required = ALL_THREE_ON_A_PHONE.includes(language) ? undefined : ['/book'];
      expectActionsClear(await readClearance(page), `${language} 390x844`, required);
    });
  }

  for (const [width, height] of [
    [1440, 800],
    [1440, 900],
    [1536, 730],
    [1920, 1080],
  ]) {
    for (const language of ['he', 'en'] as const) {
      test(`${language} at ${width}x${height}`, async ({ page, baseURL }) => {
        await page.setViewportSize({ width, height });
        await openFirstVisit(page, baseURL, language, 'brand');
        expectActionsClear(await readClearance(page), `${language} ${width}x${height}`);
      });
    }
  }

  for (const theme of ['cockpit', 'studio'] as const) {
    for (const language of ['he', 'en'] as const) {
      test(`${theme}, ${language} at 1280x720`, async ({ page, baseURL }) => {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openFirstVisit(page, baseURL, language, theme);
        expectActionsClear(await readClearance(page), `${theme} ${language} 1280x720`);
      });
    }
  }

  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    test(`the notice appearing or going moves nothing in the hero at ${width}x${height}`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height });
      await openFirstVisit(page, baseURL, 'en', 'brand');
      const before = (await readClearance(page)).actions.map((action) => [action.top, action.bottom]);
      await page.locator(`${PANEL} button`).first().click();
      await expect(page.locator(PANEL)).toHaveCount(0);
      await afterNextPaint(page);
      const after = (await readClearance(page)).actions.map((action) => [action.top, action.bottom]);
      expect(after).toEqual(before);
    });
  }
});
