/**
 * Live Wix Staging End-to-End Purchase, Add-on, Multi-Language, Coupon (`100-OFF`) &
 * Gift Card (`8AQMJWNT1V5RK98D`) Verification Suite.
 *
 * Runs inside Docker (`mcr.microsoft.com/playwright:v1.65.2-noble`) via:
 *   npm run test:staging:docker
 *
 * Or filtered to a specific suite:
 *   npm run test:staging:docker -- --suite=coupons-giftcards
 *   npm run test:staging:docker -- --suite=loyalty
 *   npm run test:staging:docker -- --suite=baseline
 *   npm run test:staging:docker -- --suite=multilang
 *   npm run test:staging:docker -- --suite=expanded
 *
 * Target host defaults to Wix staging (`https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`)
 * and refuses any other host, so automated test carts only ever touch staging.
 */
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { addDaysYmd, israelTodayYmd, resolveStagingBaseUrl } from './staging-suites/shared.mjs';
import {
  birthdayMatchingMonthYmd,
  clickPrimaryNext,
  fillPilot,
  pickSlot,
  printSuiteSummary,
  runBrowserCase,
  submitAndWait,
  toggleWizardAddons,
  waitReady,
} from './staging-suites/browser-helpers.mjs';

const BASE_URL = resolveStagingBaseUrl();
const COUPON_PRIMARY = '100-OFF';
const COUPON_SECONDARY = '15-OFF';
const GIFT_CARD_CODE = '8AQMJWNT1V5RK98D';

async function applyCodeOnForm(page, { tabIndex, code, appliedKind }) {
  const selector = page.locator('[data-booking-code-type-selector]').first();
  await selector.waitFor({ state: 'visible', timeout: 10_000 });
  const tab = selector.locator('button').nth(tabIndex);
  if (!(await tab.isDisabled())) await tab.click();

  const input = page.locator('input[dir="ltr"][class*="uppercase"]:visible').last();
  const applyBtn = input.locator('..').locator('button').last();
  await input.fill(code);
  await applyBtn.click();
  await page.locator(`[data-applied-code-kind="${appliedKind}"]`).first().waitFor({ state: 'visible', timeout: 25_000 });
}

const applyCouponOnForm = (page, code = COUPON_PRIMARY) =>
  applyCodeOnForm(page, { tabIndex: 0, code, appliedKind: 'coupon' });
const applyGiftCardOnForm = (page, code = GIFT_CARD_CODE) =>
  applyCodeOnForm(page, { tabIndex: 1, code, appliedKind: 'gift-card' });

async function runCouponAndGiftCardSuite(browser) {
  console.log('\n================================================================================');
  console.log('SUITE 0: COUPON (100-OFF / 15-OFF) + GIFT CARD (8AQMJWNT1V5RK98D) COMBINABILITY MATRIX');
  console.log('================================================================================');

  const results = [];
  const runCase = (name, fn, { expectCheckout = true } = {}) =>
    runBrowserCase(browser, results, name, fn, {
      defaultTimeout: 20_000,
      expect: expectCheckout ? { type: 'checkout-id' } : { type: 'none' },
      captureHttp: 'none',
    });

  // CG1: Guided Wizard — Apply Coupon 100-OFF FIRST, verify Gift Card stays visible, then apply Gift Card
  await runCase(
    'CG1. Guided Wizard (/en/book): Apply Coupon (100-OFF = 100% off service) -> Gift Card option stays visible -> Apply Gift Card (8AQMJWNT1V5RK98D) -> Checkout',
    async (page) => {
      await page.goto(`${BASE_URL}/en/book?package=captains-command-60`, { waitUntil: 'domcontentloaded' });
      await waitReady(page);
      await pickSlot(page, { index: 1 });
      await clickPrimaryNext(page);
      await toggleWizardAddons(page, ['addon-cold-dark', 'addon-classical-eu']);
      await clickPrimaryNext(page);
      await fillPilot(page, { email: 'nat-cg1@gmail.com', birthDate: '1990-05-15', consentOnly: true });

      await applyCouponOnForm(page, COUPON_PRIMARY);
      if (!(await page.locator('[data-booking-code-type-selector]').first().isVisible())) {
        throw new Error('Code type selector disappeared after applying Coupon 100-OFF!');
      }

      await applyGiftCardOnForm(page, GIFT_CARD_CODE);
      const couponBadgeText = await page.locator('[data-applied-code-kind="coupon"]').innerText();
      const giftCardBadge = await page.locator('[data-applied-code-kind="gift-card"]').isVisible();
      if (!couponBadgeText.includes('100-OFF') || !giftCardBadge) {
        throw new Error(`Expected both 100-OFF (${couponBadgeText}) and gift-card (${giftCardBadge}) badges to be visible`);
      }
      await submitAndWait(page);
    }
  );

  // CG2: Guided Wizard — Apply Gift Card FIRST, verify Coupon stays visible, then apply Coupon 15-OFF
  await runCase(
    'CG2. Guided Wizard (/book HE): Apply Gift Card (8AQMJWNT1V5RK98D) -> Coupon option stays visible -> Apply Coupon (15-OFF = 15% off) -> Checkout',
    async (page) => {
      await page.goto(`${BASE_URL}/book?package=captains-command-60`, { waitUntil: 'domcontentloaded' });
      await waitReady(page);
      await pickSlot(page, { index: 2 });
      await clickPrimaryNext(page);
      await toggleWizardAddons(page, ['addon-xwind-ifr']);
      await clickPrimaryNext(page);
      await fillPilot(page, { email: 'nat-cg2@gmail.com', birthDate: '1990-05-15', consentOnly: true });

      await applyGiftCardOnForm(page, GIFT_CARD_CODE);
      if (!(await page.locator('[data-booking-code-type-selector]').first().isVisible())) {
        throw new Error('Code type selector disappeared after applying Gift Card!');
      }

      await applyCouponOnForm(page, COUPON_SECONDARY);
      const couponBadge = await page.locator('[data-applied-code-kind="coupon"]').isVisible();
      const giftCardBadge = await page.locator('[data-applied-code-kind="gift-card"]').isVisible();
      if (!couponBadge || !giftCardBadge) {
        throw new Error(`Expected both coupon (${couponBadge}) and gift-card (${giftCardBadge}) badges to be visible`);
      }
      await submitAndWait(page);
    }
  );

  // CG3: Express Shop (1-Page) — Apply Coupon (100-OFF) + Gift Card together
  await runCase(
    'CG3. Express Shop (/en/book): Apply Coupon (100-OFF = 100% off service) + Gift Card (8AQMJWNT1V5RK98D) -> Checkout',
    async (page) => {
      await page.goto(`${BASE_URL}/en/book?package=captains-command-60`, { waitUntil: 'domcontentloaded' });
      await waitReady(page);
      await page.locator('[data-booking-view="storefront"]').click();
      await pickSlot(page, { index: 3 });
      const addonCard = page.locator('[data-addon-card="addon-cold-dark"]');
      await addonCard.scrollIntoViewIfNeeded();
      await addonCard.locator('button').last().click();
      await fillPilot(page, { email: 'nat-cg3@gmail.com', birthDate: '1990-05-15', consentOnly: true });

      await applyCouponOnForm(page, COUPON_PRIMARY);
      await applyGiftCardOnForm(page, GIFT_CARD_CODE);
      const couponBadge = await page.locator('[data-applied-code-kind="coupon"]').isVisible();
      const giftCardBadge = await page.locator('[data-applied-code-kind="gift-card"]').isVisible();
      if (!couponBadge || !giftCardBadge) {
        throw new Error(`Express Shop: expected both coupon (${couponBadge}) and gift-card (${giftCardBadge}) badges`);
      }
      await submitAndWait(page);
    }
  );

  // CG4: Birthday 15% + Gift Card (Coupon tab blocked, Gift Card applies cleanly)
  await runCase(
    'CG4. Birthday 15% + Gift Card (8AQMJWNT1V5RK98D): Coupon blocked while Gift Card applies on top of Birthday 15%',
    async (page) => {
      const tomorrow = addDaysYmd(israelTodayYmd(), 1);
      await page.goto(`${BASE_URL}/en/book?package=captains-command-60`, { waitUntil: 'domcontentloaded' });
      await waitReady(page);
      await pickSlot(page, { index: 4 });
      await clickPrimaryNext(page);
      await clickPrimaryNext(page);
      await fillPilot(page, { email: 'nat-cg4@gmail.com', birthDate: birthdayMatchingMonthYmd(tomorrow), consentOnly: true });

      const couponTab = page.locator('[data-booking-code-type-selector] button').nth(0);
      const ariaDisabled = await couponTab.getAttribute('aria-disabled');
      if (ariaDisabled !== 'true') {
        throw new Error(`Expected Coupon tab to have aria-disabled="true" when Birthday 15% applies, got ${ariaDisabled}`);
      }
      await applyGiftCardOnForm(page, GIFT_CARD_CODE);
      await submitAndWait(page);
    }
  );

  // CG5: /gifts Bottom Balance & Code Verification Drawer
  await runCase(
    'CG5. /gifts Bottom Verification Drawer: Verify Gift Card (8AQMJWNT1V5RK98D), Coupon (100-OFF = 100% OFF), and Coupon (15-OFF = 15% OFF)',
    async (page) => {
      await page.goto(`${BASE_URL}/en/gifts?check=1`, { waitUntil: 'domcontentloaded' });
      const drawer = page.locator('[data-voucher-balance-drawer]');
      await drawer.scrollIntoViewIfNeeded();
      await page.waitForTimeout(800);
      const input = drawer.locator('#voucher-balance-code');
      if (!(await input.isVisible())) {
        await drawer.locator('button[aria-expanded]').click();
        await input.waitFor({ state: 'visible', timeout: 10_000 });
      }

      await input.fill(GIFT_CARD_CODE);
      await drawer.locator('button[type="submit"]').click();
      await drawer.locator('[data-verified-voucher-kind="wix-gift-card"]').waitFor({ state: 'visible', timeout: 25_000 });

      await input.fill(COUPON_PRIMARY);
      await drawer.locator('button[type="submit"]').click();
      const couponResult = drawer.locator('[data-verified-voucher-kind="wix-coupon"]');
      await couponResult.waitFor({ state: 'visible', timeout: 25_000 });
      const text100 = await couponResult.innerText();
      if (!text100.includes('100-OFF') || !text100.includes('100% OFF')) {
        throw new Error(`Expected 100-OFF to report 100% OFF on /gifts, got: ${text100}`);
      }

      await input.fill(COUPON_SECONDARY);
      await drawer.locator('button[type="submit"]').click();
      await page.waitForTimeout(1000);
      await couponResult.waitFor({ state: 'visible', timeout: 25_000 });
      const text15 = await couponResult.innerText();
      if (!text15.includes('15-OFF') || !text15.includes('15% OFF')) {
        throw new Error(`Expected 15-OFF to report 15% OFF on /gifts, got: ${text15}`);
      }
    },
    { expectCheckout: false }
  );

  return printSuiteSummary('COUPON + GIFT CARD SUMMARY', results);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: { suite: { type: 'string', default: 'all' } },
    strict: true,
  });
  const suiteArg = values.suite;
  let failures = 0;

  const browser = await chromium.launch({ headless: true });
  try {
    if (suiteArg === 'all' || suiteArg === 'coupons-giftcards') {
      failures += await runCouponAndGiftCardSuite(browser);
    }
    if (suiteArg === 'all' || suiteArg === 'loyalty') {
      const { runLoyaltyStagingSuite } = await import('./staging-suites/loyalty.mjs');
      const summary = await runLoyaltyStagingSuite(browser, { baseUrl: BASE_URL });
      if (summary.failed > 0) failures += 1;
    }
    if (suiteArg === 'all' || suiteArg === 'baseline') {
      const { runBaselinePurchasesSuite } = await import('./staging-suites/baseline-purchases.mjs');
      failures += await runBaselinePurchasesSuite(browser, { baseUrl: BASE_URL });
    }
    if (suiteArg === 'all' || suiteArg === 'multilang') {
      const { runMultilangAddonsSuite } = await import('./staging-suites/multilang-addons-times.mjs');
      failures += await runMultilangAddonsSuite(browser, { baseUrl: BASE_URL });
    }
    if (suiteArg === 'all' || suiteArg === 'expanded') {
      const { runExpandedMatrixSuite } = await import('./staging-suites/expanded-matrix.mjs');
      failures += await runExpandedMatrixSuite(browser, { baseUrl: BASE_URL });
    }
  } finally {
    await browser.close();
  }

  process.exit(failures > 0 ? 1 : 0);
}
