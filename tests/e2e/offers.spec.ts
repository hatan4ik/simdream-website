import {
  BIRTHDAY_DISCOUNT_PERCENT,
  applyBirthdayDiscount,
  getBirthdayEligiblePackages,
} from '@/lib/discounts/birthday';
import { getLocalizedPackages } from '@/lib/i18n/translations';
import { OFFERS_NAV_LABEL } from '@/lib/offers/nav-label';
import { OFFERS_COPY } from '@/lib/offers/offers-copy';
import {
  getConsumerTrackSavingPercent,
  getDaytimePromotion,
  getGiftCardRange,
  getProTrackSavingRange,
} from '@/lib/offers/offers-data';
import { LANGUAGES, RTL_LANGUAGES, preferLanguage } from '../support/e2e';
import { expect, test } from './fixtures';
import { follow, waitUntilInteractive, waitUntilPageHydrated } from './pages/hydration';

const ils = (amount: number) => `₪${amount.toLocaleString('en-US')}`;

test.describe('Offers & Benefits page', () => {
  for (const language of LANGUAGES) {
    test(`opens from the header menu and carries the page direction (${language})`, async ({ page, chrome }, testInfo) => {
      test.skip(
        testInfo.project.name !== 'chromium' && language !== 'he' && language !== 'en',
        'Full 7-language matrix runs on Chromium; cross-browser engines run he/en smoke.'
      );
      await preferLanguage(page, language);
      await page.goto('/');
      await waitUntilPageHydrated(page);
      await expect(page.locator('html')).toHaveAttribute('lang', language);

      await follow(await chrome.primaryLink(OFFERS_NAV_LABEL[language]), '/offers');

      await expect(page).toHaveURL('/offers');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(OFFERS_COPY[language].heroTitle);
      await expect(page.locator('html')).toHaveAttribute('dir', RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr');
    });
  }

  test('anchors #birthday, derives every offer card from registries, and evaluates eligible/ineligible/invalid birthday dates without storing PII', async ({
    page,
  }) => {
    await preferLanguage(page, 'en');
    await page.goto('/offers#birthday');

    const section = page.locator('#birthday');
    await expect(section).toBeVisible();
    await expect(section.getByRole('heading', { level: 2 })).toContainText(`${BIRTHDAY_DISCOUNT_PERCENT}%`);
    await expect(section.locator('ol li')).toHaveCount(3);
    await expect(page.locator('[data-offers-cta]').getByRole('link', { name: OFFERS_COPY.en.ctaButton })).toHaveAttribute('href', '/book');

    const promo = getDaytimePromotion();
    const pro = getProTrackSavingRange();
    const gifts = getGiftCardRange();
    await expect(page.locator('[data-offer-card="daytime"]')).toContainText(ils(promo.priceIls));
    await expect(page.locator('[data-offer-card="daytime"] a')).toHaveAttribute('href', `/book?package=${promo.slug}`);
    await expect(page.locator('[data-offer-card="tracks"]')).toContainText(`${getConsumerTrackSavingPercent()}%`);
    await expect(page.locator('[data-offer-card="tracks"] a')).toHaveAttribute('href', '/subscriptions');
    await expect(page.locator('[data-offer-card="pro-tracks"]')).toContainText(`${pro.minPercent}% to ${pro.maxPercent}%`);
    await expect(page.locator('[data-offer-card="pro-tracks"] a')).toHaveAttribute('href', '/pro#pro-tracks');
    await expect(page.locator('[data-offer-card="vouchers"]')).toContainText(`${ils(gifts.minIls)} to ${ils(gifts.maxIls)}`);
    await expect(page.locator('[data-offer-card="vouchers"] a')).toHaveAttribute('href', '/gifts');

    // Pure calendar edge math is property-tested in tests/unit/birthday/evaluate.test.ts; verify real UI wiring here.
    await waitUntilInteractive(page.locator('[data-birthday-input="birth"]'));
    await expect(page.locator('[data-birthday-input="flight"]')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
    await expect(page.locator('[data-birthday-result]')).toContainText(OFFERS_COPY.en.calcPrompt);

    const nonGetRequests: string[] = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET') nonGetRequests.push(`${request.method()} ${request.url()}`);
    });
    const check = async (birth: string, flight: string) => {
      await page.locator('[data-birthday-input="birth"]').fill(birth);
      await page.locator('[data-birthday-input="flight"]').fill(flight);
    };

    await check('1990-11-15', '2026-11-20');
    await expect(page.locator('[data-birthday-verdict="eligible"]')).toContainText(`${BIRTHDAY_DISCOUNT_PERCENT}% applies`);
    const rows = page.locator('[data-birthday-prices] li');
    const eligible = getBirthdayEligiblePackages();
    await expect(rows).toHaveCount(eligible.length);
    const localized = getLocalizedPackages('en');
    for (const entry of eligible) {
      const price = applyBirthdayDiscount(entry.priceIls, entry.discountPercent);
      const title = localized.find((pkg) => pkg.id === entry.id)!.title;
      const row = rows.filter({ hasText: title });
      await expect(row).toContainText(ils(price.subtotalIls));
      await expect(row).toContainText(ils(price.totalIls));
    }
    await expect(page.locator('[data-birthday-result]')).toContainText('1 November 2026');
    expect(nonGetRequests).toEqual([]);
    const stored = await page.evaluate(() => JSON.stringify({ ...window.localStorage, ...window.sessionStorage }));
    expect(stored).not.toContain('1990');

    await check('1990-10-28', '2026-11-12');
    await expect(page.locator('[data-birthday-verdict="not-eligible"]')).toContainText('Not for this date');
    await expect(page.locator('[data-birthday-verdict="not-eligible"]')).toContainText('11 November 2026');

    await check('2024-01-01', '2026-11-20');
    await expect(page.locator('[data-birthday-verdict="invalid"]')).toContainText('at least 10 years old');
    await expect(page.locator('[data-birthday-prices]')).toHaveCount(0);
  });

  test.describe('checkout capability', () => {
    test('stays silent while the live checkout can apply the discount', async ({ page }) => {
      await preferLanguage(page, 'en');
      await page.route('**/api/offers/capabilities', (route) => route.fulfill({ json: { birthdayDiscountEnforceable: true } }));
      await page.goto('/offers');
      await expect(page.locator('#birthday')).toBeVisible();
      await expect(page.locator('[data-offers-birthday-unavailable]')).toHaveCount(0);
    });

    test('never promises a discount the live checkout cannot apply', async ({ page }) => {
      await preferLanguage(page, 'en');
      await page.route('**/api/offers/capabilities', (route) => route.fulfill({ json: { birthdayDiscountEnforceable: false } }));
      await page.goto('/offers');
      await expect(page.locator('[data-offers-birthday-unavailable]')).toContainText(OFFERS_COPY.en.birthdayUnavailable);
    });
  });
});
