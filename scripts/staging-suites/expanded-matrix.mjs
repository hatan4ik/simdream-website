import { chromium } from 'playwright';
import { resolveStagingBaseUrl } from './shared.mjs';
import {
  DAY_PLUS_1,
  DAY_PLUS_2,
  NEXT_FRI,
  clickPrimaryNext,
  clickWizardBack,
  fillPilot,
  pickSlot,
  printSuiteSummary,
  removeStorefrontAddonAt,
  runBrowserCase,
  selectCalendarDate,
  submitAndWait,
  toggleStorefrontAddons,
  toggleWizardAddons,
  waitReady,
} from './browser-helpers.mjs';

export async function runExpandedMatrixSuite(browser, { baseUrl } = {}) {
  const BASE_URL = resolveStagingBaseUrl(baseUrl);
  const results = [];
  const MOBILE = { width: 390, height: 844 };

  const runCase = (name, opts, fn) =>
    runBrowserCase(browser, results, name, fn, {
      viewport: opts?.viewport,
      defaultTimeout: 18_000,
      expect: { type: 'checkout' },
      showStack: true,
    });

  const selectDate = (page, dateStr) => selectCalendarDate(page, dateStr, { waitForLtrSlot: true });
  const pickClearSlot = (page, opts) => pickSlot(page, { ...opts, checkClearance: true, readyScoped: true });
  const toggleAddons = (page, ids) => toggleWizardAddons(page, ids, { checkClearance: true, prefix: 'wizard-addon-', waitAttached: true });
  const fillClearPilot = (page, opts) => fillPilot(page, { ...opts, checkClearance: true });
  const submit = (page) => submitAndWait(page, { timeoutMs: 35_000, settleMs: 700 });

  const runVoucherCase = (name, path, { viewport, email } = {}) =>
    runCase(name, { viewport }, async (page) => {
      await page.goto(`${BASE_URL}${path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1800);
      const textInputs = page.locator('input[type="text"]:visible');
      for (let i = 0; i < (await textInputs.count()); i += 1) {
        await textInputs.nth(i).fill(i === 0 ? 'Aviad Tester' : 'Nat Nat');
      }
      await page.locator('input[type="email"]:visible').last().fill(email);
      await page.locator('input[type="tel"]:visible').first().fill('0547773074');
      const cbs = page.locator('input[type="checkbox"]:visible');
      for (let i = 0; i < (await cbs.count()); i += 1) {
        const cb = cbs.nth(i);
        await cb.scrollIntoViewIfNeeded();
        if (!(await cb.isChecked())) await cb.check();
      }
      await submit(page);
    });

  // MOBILE MULTI-LANGUAGE + RTL + MULTI-ADDON + BACK/SLOT CHANGE (390x844)
  await runCase('M1. Mobile AR RTL (/ar/book) + 3 add-ons + evening slot', { viewport: MOBILE }, async (page) => {
    await page.goto(`${BASE_URL}/ar/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { hourRegex: /\b(18|19|20|21):/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'xwind-ifr', 'extra-seat']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-m1@gmail.com' });
    await submit(page);
  });

  await runCase('M2. Mobile DE (/de/book) + morning slot + 3 add-ons + Birthday 2000-11-11', { viewport: MOBILE }, async (page) => {
    await page.goto(`${BASE_URL}/de/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { hourRegex: /\b(09|10|11):/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'classical-eu', 'med-islands']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-m2@gmail.com', birthDate: '2000-11-11' });
    await submit(page);
  });

  await runCase('M3. Mobile RU (/ru/book) + Back + change slot + 3 add-ons', { viewport: MOBILE }, async (page) => {
    await page.goto(`${BASE_URL}/ru/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { index: 0 });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'xwind-ifr']);
    await clickWizardBack(page);
    await pickClearSlot(page, { fromEnd: true });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['extra-seat']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-m3@gmail.com' });
    await submit(page);
  });

  await runCase('M4. Mobile FR (/fr/book) + late evening slot + 2 add-ons', { viewport: MOBILE }, async (page) => {
    await page.goto(`${BASE_URL}/fr/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { fromEnd: true });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['alpine-mountains', 'night-neon']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-m4@gmail.com' });
    await submit(page);
  });

  // EXPRESS SHOP ACROSS LANGUAGES + MULTI-ADDON + REMOVE + CHANGE SLOT
  await runCase('E1. Express Shop AR RTL (/ar/book) + 4 add-ons -> remove 1 -> switch slot', {}, async (page) => {
    await page.goto(`${BASE_URL}/ar/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await page.locator('[data-booking-view="storefront"]').click();
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { index: 0 });
    await toggleStorefrontAddons(page, ['cold-dark', 'xwind-ifr', 'classical-eu', 'extra-seat']);
    await removeStorefrontAddonAt(page, 1);
    await pickClearSlot(page, { hourRegex: /\b1[5-8]:/ });
    await fillClearPilot(page, { email: 'nat-e1@gmail.com' });
    await submit(page);
  });

  await runCase('E2. Express Shop RU (/ru/book) + 5 add-ons + midday slot', {}, async (page) => {
    await page.goto(`${BASE_URL}/ru/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await page.locator('[data-booking-view="storefront"]').click();
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { hourRegex: /\b1[2-4]:/ });
    await toggleStorefrontAddons(page, ['cold-dark', 'xwind-ifr', 'classical-eu', 'med-islands', 'extra-seat']);
    await fillClearPilot(page, { email: 'nat-e2@gmail.com' });
    await submit(page);
  });

  await runCase('E3. Express Shop ES (/es/book) + 18:00 prime + 3 add-ons -> remove 1', {}, async (page) => {
    await page.goto(`${BASE_URL}/es/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await page.locator('[data-booking-view="storefront"]').click();
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { hourRegex: /\b18:/ });
    await toggleStorefrontAddons(page, ['cold-dark', 'extreme-airports', 'us-megacities']);
    await removeStorefrontAddonAt(page, 0);
    await fillClearPilot(page, { email: 'nat-e3@gmail.com' });
    await submit(page);
  });

  await runCase('E4. Express Shop HE (/book) + last slot + 3 add-ons + Birthday 2000-11-11', {}, async (page) => {
    await page.goto(`${BASE_URL}/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await page.locator('[data-booking-view="storefront"]').click();
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { index: 0 });
    await toggleStorefrontAddons(page, ['cold-dark', 'xwind-ifr', 'extra-seat']);
    await pickClearSlot(page, { fromEnd: true });
    await fillClearPilot(page, { email: 'nat-e4@gmail.com', birthDate: '2000-11-11' });
    await submit(page);
  });

  // DIFFERENT HOURS & PACKAGES & FRIDAY
  await runCase('T1. Friday earliest morning slot + 4 add-ons (+120m -> 180m)', {}, async (page) => {
    await page.goto(`${BASE_URL}/en/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await selectDate(page, NEXT_FRI);
    await pickClearSlot(page, { index: 0 });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'classical-eu', 'med-islands', 'alpine-mountains']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-t1@gmail.com' });
    await submit(page);
  });

  await runCase('T2. EN discovery-30 morning slot + 4 add-ons', {}, async (page) => {
    await page.goto(`${BASE_URL}/en/book?package=discovery-30`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { hourRegex: /\b(09|10|11):/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'xwind-ifr', 'classical-eu', 'extra-seat']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-t2@gmail.com' });
    await submit(page);
  });

  await runCase('T3. EN ultimate-aviator-90 midday slot + 3 add-ons', {}, async (page) => {
    await page.goto(`${BASE_URL}/en/book?package=ultimate-aviator-90`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { hourRegex: /\b1[2-5]:/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'classical-eu', 'extra-seat']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-t3@gmail.com' });
    await submit(page);
  });

  await runCase('T4. ES (/es/book) late evening slot + 2 add-ons', {}, async (page) => {
    await page.goto(`${BASE_URL}/es/book`, { waitUntil: 'domcontentloaded' });
    await waitReady(page, { waitForSlot: false });
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { hourRegex: /\b(20|21):/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['night-neon', 'middle-east-legends']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-t4@gmail.com' });
    await submit(page);
  });

  // REMAINING VOUCHER LOCALES + MOBILE VOUCHER
  await runVoucherCase('V1. Gift /en/gifts Desktop', '/en/gifts', { email: 'nat-v1@gmail.com' });
  await runVoucherCase('V2. Gift /gifts Mobile HE RTL', '/gifts', { viewport: MOBILE, email: 'nat-v2@gmail.com' });
  await runVoucherCase('V3. Gift /es/gifts Desktop', '/es/gifts', { email: 'nat-v3@gmail.com' });

  return printSuiteSummary('EXPANDED MATRIX SUMMARY', results);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const browser = await chromium.launch({ headless: true });
  try {
    process.exitCode = await runExpandedMatrixSuite(browser);
  } finally {
    await browser.close();
  }
}
