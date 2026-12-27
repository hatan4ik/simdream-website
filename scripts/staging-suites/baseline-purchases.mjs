import { chromium } from 'playwright';
import { openStagingPage, resolveStagingBaseUrl } from './shared.mjs';
import {
  ADDON_COLD,
  ADDON_EU,
  ADDON_MED,
  ADDON_OBS,
  NEXT_SAT,
  NEXT_SUN,
  fillPilot,
  printSuiteSummary,
  runBrowserCase,
  selectCalendarDate,
  submitAndWait,
  waitReady,
} from './browser-helpers.mjs';

async function advanceWizard(page, { hebrew = false, addons = [] } = {}) {
  const addonsBtn = hebrew
    ? page.getByRole('button', { name: 'המשך לשדרוגים ותוספות' })
    : page.getByRole('button', { name: 'Continue to Add-ons' });
  const pilotBtnName = hebrew ? 'המשך לפרטי הקברניט' : 'Continue to Pilot Details';

  if (await addonsBtn.isVisible().catch(() => false)) {
    if (await addonsBtn.isDisabled().catch(() => false)) {
      const slotBtns = page.locator('[data-slots-state="ready"] button:enabled').filter({ hasText: /\d{2}:\d{2}/ });
      if ((await slotBtns.count()) > 0) await slotBtns.first().click();
    }
    await addonsBtn.click();
    for (const label of addons) await page.getByText(label, { exact: true }).click();
    await page.getByRole('button', { name: pilotBtnName }).click();
    return;
  }
  const directPilotBtn = page.getByRole('button', { name: pilotBtnName });
  if (await directPilotBtn.isVisible().catch(() => false)) await directPilotBtn.click();
}

export async function runBaselinePurchasesSuite(browser, { baseUrl } = {}) {
  const BASE_URL = resolveStagingBaseUrl(baseUrl);
  const results = [];
  const runCase = (name, expect, fn, extra = {}) =>
    runBrowserCase(browser, results, name, fn, { baseUrl: BASE_URL, defaultTimeout: 15_000, expect, ...extra });

  // 1. Stale Wix Member session auto-recovery + edge.wixapis.com CSP check
  await runCase(
    '01. Stale Wix member session tokens + Birthday 2000-11-11 (auto-recovers & no CSP error)',
    { type: 'checkout-id' },
    async (page) => {
      await openStagingPage(BASE_URL, page, '/en/book');
      await page.evaluate(() => {
        window.sessionStorage.setItem(
          'simdream_wix_member_tokens',
          JSON.stringify({
            accessToken: { value: 'invalid.stale.member.token', expiresAt: Math.floor(Date.now() / 1000) + 3600 },
            refreshToken: { value: 'invalid-refresh', role: 'member' },
          })
        );
      });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitReady(page);
      await advanceWizard(page);
      await fillPilot(page, { email: 'nat-v1296+c01@gmail.com', birthDate: '2000-11-11' });
      await submitAndWait(page);
    }
  );

  // 2–3. Hebrew Wizard & EN Wizard + 2 add-ons + Birthday
  await runCase('02. /book (Hebrew Wizard) + Nat Nat + 0547773074 + Birthday 2000-11-11', { type: 'checkout-id' }, async (page) => {
    await openStagingPage(BASE_URL, page, '/book');
    await waitReady(page);
    await advanceWizard(page, { hebrew: true });
    await fillPilot(page, { email: 'nat-v1296+c02@gmail.com', birthDate: '2000-11-11' });
    await submitAndWait(page);
  });

  await runCase('03. /en/book + 2 add-ons + Birthday 2000-11-11 (no false coupon alert)', { type: 'checkout-id' }, async (page) => {
    await openStagingPage(BASE_URL, page, '/en/book?package=captains-command-60');
    await waitReady(page);
    await advanceWizard(page, { addons: [ADDON_COLD, ADDON_EU] });
    await fillPilot(page, { email: 'nat-v1296+c03@gmail.com', birthDate: '2000-11-11' });
    await submitAndWait(page);
  });

  // 4–5. Hebrew & EN Express Shop 1-Page + 2 add-ons
  await runCase('04. /book (Hebrew Express Shop 1-Page) + 2 add-ons + Birthday 2000-11-11', { type: 'checkout-id' }, async (page) => {
    await openStagingPage(BASE_URL, page, '/book');
    await waitReady(page);
    await page.getByRole('button', { name: 'חנות מהירה (עמוד אחד)' }).click();
    await page.locator('#storefront-buy-box').waitFor({ state: 'visible', timeout: 10_000 });
    const addBtns = page.getByRole('button', { name: /\+\s*הוספה לטיסה|הוספה להזמנה/ });
    if ((await addBtns.count()) >= 2) {
      await addBtns.nth(0).click();
      await addBtns.nth(1).click();
    }
    await fillPilot(page, { email: 'nat-v1296+c04@gmail.com', birthDate: '2000-11-11' });
    await submitAndWait(page);
  });

  await runCase('05. /en/book (Express Shop 1-Page) + 2 add-ons', { type: 'checkout-id' }, async (page) => {
    await openStagingPage(BASE_URL, page, '/en/book');
    await waitReady(page);
    await page.getByRole('button', { name: 'Express Shop View (1-Page)' }).click();
    await page.locator('#storefront-buy-box').waitFor({ state: 'visible', timeout: 10_000 });
    const addBtns = page.getByRole('button', { name: /Add to Flight/ });
    await addBtns.nth(0).click();
    await addBtns.nth(1).click();
    await fillPilot(page, { email: 'nat-v1296+c05@gmail.com', birthDate: '1990-05-15' });
    await submitAndWait(page);
  });

  // 6–12. Catalog packages matrix
  const catalogCases = [
    { name: '06. /en/book?package=discovery-30 + Cold & Dark (+20m)', pkg: 'discovery-30', addons: [ADDON_COLD], email: 'nat-v1296+c06@gmail.com' },
    { name: '07. /en/book?package=daytime-promo-45', pkg: 'daytime-promo-45', date: NEXT_SUN, email: 'nat-v1296+c07@gmail.com' },
    {
      name: '08. /en/book?package=captains-command-60 (Last slot + 3 add-ons = 160m + 935-char notes)',
      pkg: 'captains-command-60',
      lastSlot: true,
      addons: [ADDON_COLD, ADDON_EU, ADDON_MED],
      notes: 'Approach request '.repeat(55),
      email: 'nat-v1296+c08@gmail.com',
    },
    { name: '09. /en/book?package=ultimate-aviator-90 + 2 add-ons', pkg: 'ultimate-aviator-90', addons: [ADDON_COLD, ADDON_OBS], email: 'nat-v1296+c09@gmail.com' },
    { name: '10. /en/book?package=airline-prep-60-pro', pkg: 'airline-prep-60-pro', email: 'nat-v1296+c10@gmail.com' },
    { name: '11. /en/book?package=airline-assessment-prep (120 PRO)', pkg: 'airline-assessment-prep', email: 'nat-v1296+c11@gmail.com' },
    { name: '12. /en/book?package=fear-of-flying-course (90m)', pkg: 'fear-of-flying-course', email: 'nat-v1296+c12@gmail.com' },
  ];

  for (const c of catalogCases) {
    await runCase(c.name, { type: 'checkout-id' }, async (page) => {
      await openStagingPage(BASE_URL, page, `/en/book?package=${c.pkg}`);
      await waitReady(page);
      if (c.date) await selectCalendarDate(page, c.date).catch(() => null);
      if (c.lastSlot) {
        const slotBtns = page.locator('[data-slots-state="ready"] button').filter({ hasText: /\d{2}:\d{2}/ });
        const count = await slotBtns.count();
        if (count > 0) await slotBtns.nth(count - 1).click();
      }
      await advanceWizard(page, { addons: c.addons ?? [] });
      await fillPilot(page, { email: c.email, birthDate: '1990-05-15', notes: c.notes ?? '' });
      await submitAndWait(page);
    });
  }

  // 13. Weekend Saturday + hatan4ik@gmail.com
  await runCase('13. Saturday + Cold & Dark + exact hatan4ik@gmail.com', { type: 'checkout-id' }, async (page) => {
    await openStagingPage(BASE_URL, page, '/en/book?package=captains-command-60');
    await waitReady(page);
    const sat = page.locator(`[data-calendar-date="${NEXT_SAT}"]`);
    if (await sat.isVisible().catch(() => false)) {
      const satResp = page
        .waitForResponse((r) => new URL(r.url()).pathname === '/api/slots' && r.url().includes(`date=${NEXT_SAT}`), { timeout: 25_000 })
        .catch(() => null);
      await sat.click();
      await satResp;
      await waitReady(page);
    }
    await advanceWizard(page, { addons: [ADDON_COLD] });
    await fillPilot(page, { email: 'hatan4ik@gmail.com', birthDate: '2000-11-11' });
    await submitAndWait(page);
  });

  // 14. Mobile 390x844 Hebrew + Back -> Proceed Retry
  await runCase(
    '14. Mobile 390x844 /book Hebrew + Back -> Retry',
    { type: 'checkout-id' },
    async (page) => {
      await openStagingPage(BASE_URL, page, '/book');
      await waitReady(page);
      await advanceWizard(page, { hebrew: true });
      await fillPilot(page, { email: 'nat-v1296+c14@gmail.com', birthDate: '1990-05-15' });
      await submitAndWait(page);
      if (!page.url().includes('/checkout?checkoutId=')) return;
      await page.goBack({ waitUntil: 'domcontentloaded' });
      await waitReady(page);
      await advanceWizard(page, { hebrew: true });
      await fillPilot(page, { email: 'nat-v1296+c14@gmail.com', birthDate: '1990-05-15' });
      await submitAndWait(page);
    },
    { viewport: { width: 390, height: 844 } }
  );

  // 15. Pre-booking validation guards
  const guardCases = [
    { name: '15a. Guard: Email without TLD ("test@gmail") rejected cleanly before bookings API', pattern: /Enter a valid email address/i, pilot: { email: 'test@gmail' } },
    { name: '15b. Guard: Single-word name ("Nat") rejected cleanly', pattern: /first and last name/i, pilot: { name: 'Nat', email: 'nat-v1296+c15b@gmail.com' } },
    { name: '15c. Guard: Invalid phone ("12345") rejected cleanly', pattern: /phone number with a country code/i, pilot: { phone: '12345', email: 'nat-v1296+c15c@gmail.com' } },
  ];
  for (const g of guardCases) {
    await runCase(g.name, { type: 'guard', pattern: g.pattern }, async (page) => {
      await openStagingPage(BASE_URL, page, '/en/book?package=captains-command-60');
      await waitReady(page);
      await advanceWizard(page);
      await fillPilot(page, { ...g.pilot, birthDate: '1990-05-15' });
      await submitAndWait(page);
    });
  }

  // 16. Gifts & Gift Cards /en/gifts & /gifts
  await runCase('16a. /en/gifts Gift Card checkout', { type: 'checkout-id' }, async (page) => {
    await openStagingPage(BASE_URL, page, '/en/gifts');
    await page.getByPlaceholder('e.g. Aviad Stern').fill('Recipient Nat');
    await page.getByPlaceholder('aviad@example.com').fill('recipient-v1296@example.com');
    await page.getByPlaceholder('e.g. Danielle Cohen').fill('Nat Nat');
    await page.getByPlaceholder('danielle@example.com').fill('nat-v1296+gc@gmail.com');
    await page.getByPlaceholder('+972-54-123-4567').fill('0547773074');
    await page.locator('input[id$="-consent-rules"]:visible').first().check();
    await submitAndWait(page);
  });

  await runCase('16b. /gifts (Hebrew) Gift Card checkout', { type: 'checkout-id' }, async (page) => {
    await openStagingPage(BASE_URL, page, '/gifts');
    const inputs = page.locator('form input:visible');
    await inputs.nth(0).fill('יעד נסיון');
    await inputs.nth(1).fill('recipient-he-v1296@example.com');
    await inputs.nth(2).fill('Nat Nat');
    await inputs.nth(3).fill('nat-v1296+gche@gmail.com');
    await inputs.nth(4).fill('0547773074');
    await page.locator('input[id$="-consent-rules"]:visible').first().check();
    await submitAndWait(page);
  });

  return printSuiteSummary('SUMMARY', results);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const browser = await chromium.launch({ headless: true });
  try {
    process.exitCode = await runBaselinePurchasesSuite(browser);
  } finally {
    await browser.close();
  }
}
