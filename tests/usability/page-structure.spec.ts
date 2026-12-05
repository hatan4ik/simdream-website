import { expect, PUBLIC_ROUTES } from '../support/e2e';
import { openWizardStep } from './support/booking';
import { test } from './support/fixtures';
import { gotoSettled, isolateFromThirdParties, pageHeading } from './support/page';

test.use({ reducedMotion: 'reduce', video: 'off' });
test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page, baseURL }) => {
  await isolateFromThirdParties(page, baseURL);
});

/** Returns only entries whose value is shared by more than one route. */
function duplicates(routesByValue: Map<string, string[]>): Record<string, string[]> {
  return Object.fromEntries([...routesByValue].filter(([, routes]) => routes.length > 1));
}

test.describe('page metadata and heading structure', () => {
  test('gives every public route a unique title, a unique meta description and exactly one h1', async ({ page }) => {
    const titlesByValue = new Map<string, string[]>();
    const descriptionsByValue = new Map<string, string[]>();

    for (const route of PUBLIC_ROUTES) {
      await gotoSettled(page, route);

      const title = (await page.title()).trim();
      expect(title, `${route} must define a document title`).not.toBe('');
      titlesByValue.set(title, [...(titlesByValue.get(title) ?? []), route]);

      const description = ((await page.locator('meta[name="description"]').getAttribute('content')) ?? '').trim();
      expect(description, `${route} must define a meta description`).not.toBe('');
      descriptionsByValue.set(description, [...(descriptionsByValue.get(description) ?? []), route]);

      await expect(pageHeading(page), `${route} must render exactly one h1`).toHaveCount(1);
    }

    expect(duplicates(titlesByValue), 'duplicate document titles across public routes').toEqual({});
    expect(duplicates(descriptionsByValue), 'duplicate meta descriptions across public routes').toEqual({});
  });

  test('serves a site icon instead of a 404 for the browser tab', async ({ page, request }) => {
    await gotoSettled(page, '/');
    // Browsers fall back to /favicon.ico when the document declares no icon.
    const iconLinks = page.locator('link[rel~="icon"]');
    const declared = (await iconLinks.count()) > 0 ? await iconLinks.first().getAttribute('href') : null;

    const icon = await request.get(declared ?? '/favicon.ico');
    expect(icon.status()).toBe(200);
    expect(icon.headers()['content-type']).toMatch(/^image\//);
  });

  for (const step of [1, 2, 3] as const) {
    test(`guided booking wizard step ${step} renders exactly one h1`, async ({ page }) => {
      await openWizardStep(page, step);

      await expect(pageHeading(page)).toHaveCount(1, { timeout: 2_000 });
    });
  }
});
