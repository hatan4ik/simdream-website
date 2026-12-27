import { getProBaseDiscount } from '@/lib/catalog/discount-pitch';
import {
  CONSUMER_SUBSCRIPTION_PASSES,
  PRO_SUBSCRIPTION_PASSES,
  SUBSCRIPTION_SECTION_COPY,
} from '@/lib/data/subscription-passes';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { LANGUAGES, preferLanguage } from '../support/e2e';
import { expect, test } from './fixtures';

test.describe('flight subscriptions', () => {
  test('renders the consumer tracks + 80-Day World Tour showcase and carries the selected track safely to Dispatch', async ({ page }) => {
    await preferLanguage(page, 'en');
    await page.goto('/experiences?category=subscriptions');

    await expect(page.getByRole('heading', { level: 2, name: SUBSCRIPTION_SECTION_COPY.en.title })).toBeVisible();
    await expect(page.locator('[data-subscription-pass]')).toHaveCount(6);

    for (const pass of CONSUMER_SUBSCRIPTION_PASSES.filter((p) => p.trackTheme !== 'world_tour')) {
      const card = page.locator(`[data-subscription-pass="${pass.id}"]`);
      await expect(card.getByRole('heading', { level: 3, name: pass.copy.en.title })).toBeVisible();
      await expect(card).toContainText(`${pass.sessions} × ${pass.sessionMinutes}`);
      await expect(card.getByRole('button', { name: SUBSCRIPTION_SECTION_COPY.en.requestEnrollment })).toBeVisible();
      await expect(card.getByRole('link', { name: SUBSCRIPTION_SECTION_COPY.en.consultDispatch })).toHaveAttribute(
        'href',
        `/contact?subject=subscription&plan=${pass.id}`
      );
    }

    // Verify Around the World in 80 Days Hemisphere switcher & Fundraising CTA
    const tourSection = page.locator('[data-world-tour-80]');
    await expect(tourSection).toBeVisible();
    await expect(tourSection.locator('[data-world-tour-legs="northern"]')).toBeVisible();
    await tourSection.locator('[data-world-tour-hemisphere="southern"]').click();
    await expect(tourSection.locator('[data-world-tour-legs="southern"]')).toBeVisible();
    await expect(tourSection.locator('[data-world-tour-fundraising]')).toBeVisible();

    // Verify in-page category filtering (World Tour -> Recreational quick-jump -> Subscriptions) without redundant cold reloads.
    // HTTP 301 redirects for /world-tour and /:lang/world-tour are verified directly in tests/e2e/navigation.spec.ts.
    await page.locator('[data-experiences-category="world-tour"]').click();
    await expect(page).toHaveURL(/\/experiences\?category=world-tour$/);
    await expect(page.locator('[data-world-tour-80]')).toBeVisible();
    await expect(page.locator('[data-subscription-pass]')).toHaveCount(2);

    await page.locator('[data-experiences-category="recreational"]').click();
    await expect(page.locator('[data-experiences-category-bar]')).toBeVisible();
    await expect(page.locator('[data-experiences-quick-jump]')).toHaveCount(0);
    await expect(page.locator('[data-experiences-category="recreational"]')).toHaveAttribute('aria-pressed', 'true');
    // Captain's Logbook (#world-routes) leads immediately below the discovery bar on Recreational Flights.
    const logbookBeforePackages = await page.evaluate(() => {
      const logbook = document.querySelector('#world-routes');
      const packagesGrid = document.querySelector('[data-experiences-packages-grid]');
      return Boolean(
        logbook && packagesGrid && (logbook.compareDocumentPosition(packagesGrid) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
    });
    expect(logbookBeforePackages).toBe(true);
    await expect(page.locator('[data-world-route]')).toHaveCount(6);
    await expect(page.locator('[data-world-routes-toggle]')).toHaveAttribute('aria-expanded', 'false');
    await page.locator('[data-world-routes-toggle]').click();
    await expect(page.locator('[data-world-routes-toggle]')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-world-route]')).toHaveCount(39);
    await expect(page.locator('[data-world-tour-80]')).toBeVisible();
    await page.locator('[data-experiences-category="subscriptions"]').click();

    await page.locator('[data-subscription-pass="airline-readiness-10x90"]').getByRole('link', {
      name: SUBSCRIPTION_SECTION_COPY.en.consultDispatch,
    }).click();
    await expect(page).toHaveURL(/\/contact\?subject=subscription&plan=airline-readiness-10x90$/);
    await expect(page.locator('textarea')).toContainText(
      CONSUMER_SUBSCRIPTION_PASSES.find((subscription) => subscription.id === 'airline-readiness-10x90')!.copy.en.title
    );
  });
});

test.describe('PRO tracks live on /pro only', () => {
  test('shows the two Airline Interview Prep tracks with registry-derived savings, posts same-origin checkout without 403, and omits them from /subscriptions', async ({
    page,
  }) => {
    await preferLanguage(page, 'en');
    await page.goto('/pro');

    const section = page.locator('[data-pro-tracks]');
    await expect(section.locator('[data-subscription-pass]')).toHaveCount(PRO_SUBSCRIPTION_PASSES.length);
    for (const track of PRO_SUBSCRIPTION_PASSES) {
      const card = section.locator(`[data-subscription-pass="${track.id}"]`);
      const baseDiscount = getProBaseDiscount(track.sessions * track.sessionMinutes, track.priceIls);
      await expect(card.getByRole('heading', { level: 3, name: track.copy.en.title })).toBeVisible();
      await expect(card.locator('[data-pro-track-savings]')).toContainText(`(${baseDiscount.savingsPercent}%)`);
      await expect(card.getByRole('button', { name: 'Start this PRO track' })).toBeVisible();
    }

    // Execute the real server route to verify same-origin POST handling, capture the
    // real response, and keep the browser on-origin so offline E2E never navigates away.
    const captured: Array<{ status: number; body: { planId?: string; checkoutUrl?: string } }> = [];
    await page.route('**/api/subscriptions/checkout', async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { planId?: string; checkoutUrl?: string };
      captured.push({ status: response.status(), body });
      await route.fulfill({
        status: response.status(),
        contentType: 'application/json',
        body: JSON.stringify({ ...body, checkoutUrl: '#pro-tracks' }),
      });
    });

    // Marketing page stays clutter-free: consent lives inside the pre-checkout modal, not inline.
    await expect(page.locator('[data-pro-tracks] [data-consent-block]')).toHaveCount(0);

    // Clicking Start opens the native pre-checkout confirmation modal with an unchecked consent checkbox.
    const buyBtn = page.locator(
      '[data-pro-tracks] [data-subscription-pass="pro-interview-3x90"] [data-action="buy-subscription"]'
    );
    await buyBtn.click();
    const modal = page.locator('[data-track-checkout-modal="pro-interview-3x90"]');
    await expect(modal).toBeVisible();

    const confirmBtn = modal.locator('[data-action="confirm-track-checkout"]');
    await confirmBtn.click();
    await expect(modal.locator('[data-consent-block] [data-consent-error]')).toBeVisible();
    expect(captured.length).toBe(0);

    await modal.locator('[data-consent-block] input[type="checkbox"]').check();
    await confirmBtn.click();
    await expect.poll(() => captured.length).toBe(1);
    expect(captured[0]).toMatchObject({
      status: 200,
      body: { planId: 'pro-interview-3x90' },
    });
    expect(captured[0]?.body.checkoutUrl).toBeTruthy();
    // Non-HTTPS `#pro-tracks` is safely rejected by `isHttpsCheckoutUrl` and falls back to Contact.
    await page.waitForURL(/\/en\/contact\?subject=subscription&plan=pro-interview-3x90/);
  });
});

test.describe('dedicated flight subscription portal', () => {
  test('renders its subscription language across locales and keeps PRO tracks off /subscriptions', async ({ page }, testInfo) => {
    const langs = testInfo.project.name === 'chromium' ? LANGUAGES : (['he', 'en'] as const);
    for (const language of langs) {
      await preferLanguage(page, language);
      await page.goto('/subscriptions');

      const copy = SUBSCRIPTION_PAGE_COPY[language] ?? SUBSCRIPTION_PAGE_COPY.en;
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.getByRole('heading', { level: 1, name: copy.heroTitle })).toBeVisible();
      await expect(page.getByText(copy.faqEyebrow, { exact: true })).toBeVisible();
      await expect(page.locator('[data-subscription-pass]')).toHaveCount(6);
      if (language === 'en') {
        await expect(page.locator('[data-consumer-scope-notice]')).toBeVisible();
        await expect(page.locator('[data-consumer-pro-redirect]')).toHaveAttribute('href', /\/pro#pro-tracks$/);
        await expect(page.locator('[data-consent-block]')).toHaveCount(0);
        for (const track of PRO_SUBSCRIPTION_PASSES) {
          await expect(page.locator(`[data-subscription-pass="${track.id}"]`)).toHaveCount(0);
        }
      }
    }
  });
});
