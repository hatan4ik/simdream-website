import {
  CONSUMER_SUBSCRIPTION_PASSES,
  getSubscriptionPassFinancials,
  PRO_SUBSCRIPTION_PASSES,
  SUBSCRIPTION_SECTION_COPY,
} from '@/lib/data/subscription-passes';
import { SUBSCRIPTION_PAGE_COPY } from '@/lib/data/subscription-page-copy';
import { LANGUAGES, preferLanguage } from '../support/e2e';
import { expect, test } from './fixtures';

test.describe('flight subscriptions', () => {
  test('renders the four consumer tracks only and carries the selected track safely to Dispatch', async ({ page }) => {
    await preferLanguage(page, 'en');
    await page.goto('/experiences?category=subscriptions');

    await expect(page.getByRole('heading', { level: 2, name: SUBSCRIPTION_SECTION_COPY.en.title })).toBeVisible();
    await expect(page.locator('[data-subscription-pass]')).toHaveCount(4);

    for (const pass of CONSUMER_SUBSCRIPTION_PASSES) {
      const card = page.locator(`[data-subscription-pass="${pass.id}"]`);
      await expect(card.getByRole('heading', { level: 3, name: pass.copy.en.title })).toBeVisible();
      await expect(card).toContainText(`${pass.sessions} × ${pass.sessionMinutes}`);
      await expect(card.getByRole('button', { name: SUBSCRIPTION_SECTION_COPY.en.requestEnrollment })).toBeVisible();
      await expect(card.getByRole('link', { name: SUBSCRIPTION_SECTION_COPY.en.consultDispatch })).toHaveAttribute(
        'href',
        `/contact?subject=subscription&plan=${pass.id}`
      );
    }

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
      const financials = getSubscriptionPassFinancials(track);
      await expect(card.getByRole('heading', { level: 3, name: track.copy.en.title })).toBeVisible();
      await expect(card.locator('[data-pro-track-savings]')).toContainText(`(${financials.savingsPercent}%)`);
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

    // Unchecked mandatory consent must block checkout before any API request fires.
    const buyBtn = page.locator(
      '[data-pro-tracks] [data-subscription-pass="pro-interview-3x90"] [data-action="buy-subscription"]'
    );
    await buyBtn.click();
    await expect(page.locator('[data-pro-tracks] [data-consent-block] [data-consent-error]')).toBeVisible();
    expect(captured.length).toBe(0);

    await page.locator('[data-pro-tracks] [data-consent-block] input[type="checkbox"]').check();
    await buyBtn.click();
    await expect.poll(() => captured.length).toBe(1);
    expect(captured[0]).toMatchObject({
      status: 200,
      body: { planId: 'pro-interview-3x90' },
    });
    expect(captured[0]?.body.checkoutUrl).toBeTruthy();
    // Non-HTTPS `#pro-tracks` is safely rejected by `isHttpsCheckoutUrl` and falls back to Contact;
    // wait for that navigation to finish before navigating to `/subscriptions` so Playwright never races.
    await page.waitForURL(/\/en\/contact\?subject=subscription&plan=pro-interview-3x90/);

    await page.goto('/subscriptions');
    for (const track of PRO_SUBSCRIPTION_PASSES) {
      await expect(page.locator(`[data-subscription-pass="${track.id}"]`)).toHaveCount(0);
    }
  });
});

test.describe('dedicated flight subscription portal', () => {
  test('renders its subscription language across locales', async ({ page }, testInfo) => {
    const langs = testInfo.project.name === 'chromium' ? LANGUAGES : (['he', 'en'] as const);
    for (const language of langs) {
      await preferLanguage(page, language);
      await page.goto('/subscriptions');

      const copy = SUBSCRIPTION_PAGE_COPY[language] ?? SUBSCRIPTION_PAGE_COPY.en;
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.getByRole('heading', { level: 1, name: copy.heroTitle })).toBeVisible();
      await expect(page.getByText(copy.faqEyebrow, { exact: true })).toBeVisible();
      await expect(page.locator('[data-subscription-pass]')).toHaveCount(4);
    }
  });
});
