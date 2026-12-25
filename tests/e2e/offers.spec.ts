import {
  BIRTHDAY_DISCOUNT_PERCENT,
  applyBirthdayDiscount,
  getBirthdayEligiblePackages,
} from '@/lib/discounts/birthday';
import { localizePackagesWithBundle } from '@/lib/i18n/locale-bundle';
import { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } from '@/lib/i18n/translations';
import { OFFERS_NAV_LABEL } from '@/lib/offers/nav-label';
import { OFFERS_COPY } from '@/lib/offers/offers-copy';
import {
  getConsumerTrackSavingPercent,
  getDaytimePromotion,
  getGiftCardRange,
  getProTrackSavingRange,
} from '@/lib/offers/offers-data';
import { LANGUAGES, directionOf, preferLanguage } from '../support/e2e';
import { expect, test } from './fixtures';
import { follow, waitUntilInteractive, waitUntilPageHydrated } from './pages/hydration';

const ils = (amount: number) => `₪${amount.toLocaleString('en-US')}`;

test.describe('Offers & Benefits page', () => {
  test('opens from the header menu and carries the page direction across languages', async ({ page, chrome }, testInfo) => {
    const langs = testInfo.project.name === 'chromium' ? LANGUAGES : (['he', 'en'] as const);
    for (const language of langs) {
      await preferLanguage(page, language);
      await page.goto('/');
      await waitUntilPageHydrated(page);
      await expect(page.locator('html')).toHaveAttribute('lang', language);

      await follow(await chrome.primaryLink(OFFERS_NAV_LABEL[language]), '/offers');

      await expect(page).toHaveURL('/offers');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(OFFERS_COPY[language].heroTitle);
      await expect(page.locator('html')).toHaveAttribute('dir', directionOf(language));
    }
  });

  test('anchors #birthday, stays silent when live checkout enforces the discount, derives every offer card from registries, and evaluates eligible/ineligible/invalid birthday dates without storing PII', async ({
    page,
  }) => {
    await preferLanguage(page, 'en');
    await page.route('**/api/offers/capabilities', (route) => route.fulfill({ json: { birthdayDiscountEnforceable: true } }));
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

    // Pure calendar edge math is property-tested in tests/unit/birthday-discount.test.ts; verify real UI wiring here.
    await waitUntilInteractive(page.locator('[data-birthday-input="birth"]'));
    await expect(page.locator('[data-offers-birthday-unavailable]')).toHaveCount(0);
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
    const localized = localizePackagesWithBundle({
      t: translations.en,
      promo45: PROMO_45_TRANSLATIONS.en,
      missionAddons: MISSION_ADDONS_TRANSLATIONS.en,
    });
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

    // Never promise a birthday discount the live checkout cannot apply (reuse loaded /offers page).
    await page.unroute('**/api/offers/capabilities');
    await page.route('**/api/offers/capabilities', (route) => route.fulfill({ json: { birthdayDiscountEnforceable: false } }));
    await page.reload();
    await expect(page.locator('[data-offers-birthday-unavailable]')).toContainText(OFFERS_COPY.en.birthdayUnavailable);
  });

  test('/crew-club#earn interactive calculator computes 2× (1,780 pts), excludes 45m (0 pts), locks tracks at 1×, and shows 3 bonus cards', async ({
    page,
  }) => {
    await preferLanguage(page, 'en');
    await page.goto('/crew-club#earn');
    await waitUntilPageHydrated(page);

    const calc = page.locator('[data-crew-earn-calculator]');
    await expect(calc).toBeVisible();
    await expect(calc.locator('[data-crew-calc-points]')).toContainText('690 pts');

    await calc.locator('[data-crew-calc-option="ultimate90"]').click();
    await expect(calc.locator('[data-crew-calc-points]')).toContainText('890 pts');

    await calc.locator('[data-crew-calc-2x-toggle]').click();
    await expect(calc.locator('[data-crew-calc-points]')).toContainText('1,780 pts');
    await expect(calc.locator('[data-crew-calc-checkout-ils]')).toContainText('₪178');

    await calc.locator('[data-crew-calc-option="daytime45"]').click();
    await expect(calc.locator('[data-crew-calc-points]')).toContainText('0 pts');
    await expect(calc.locator('[data-crew-calc-2x-toggle]')).toBeDisabled();
    await expect(calc.locator('[data-crew-calc-note]')).toBeVisible();

    await calc.locator('[data-crew-calc-option="track5x60"]').click();
    await expect(calc.locator('[data-crew-calc-points]')).toContainText('2,750 pts');
    await expect(calc.locator('[data-crew-calc-2x-toggle]')).toBeDisabled();

    await expect(page.locator('[data-crew-triggers-grid] [data-crew-trigger]')).toHaveCount(3);
    await expect(page.locator('[data-crew-rank-voucher-unlock="captain"]')).toContainText('3,500');

    await calc.locator('a[data-button-variant="primary"]').click();
    await expect(page).toHaveURL(/\/subscriptions#flight-foundations-5x60$/);
    await expect(page.locator('#flight-foundations-5x60')).toBeInViewport();
  });
});
