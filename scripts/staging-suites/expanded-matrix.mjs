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
  runBookingScenario,
  runVoucherScenario,
  selectCalendarDate,
  submitAndWait,
  toggleStorefrontAddons,
  toggleWizardAddons,
} from './browser-helpers.mjs';

export async function runExpandedMatrixSuite(browser, { baseUrl } = {}) {
  const BASE_URL = resolveStagingBaseUrl(baseUrl);
  const results = [];
  const MOBILE = { width: 390, height: 844 };

  const runCase = (name, path, opts, fn) =>
    runBookingScenario(
      browser,
      results,
      name,
      {
        baseUrl: BASE_URL,
        path,
        viewport: opts?.viewport,
        defaultTimeout: 18_000,
        expect: { type: 'checkout' },
        showStack: true,
      },
      fn
    );

  const selectDate = (page, dateStr) => selectCalendarDate(page, dateStr, { waitForLtrSlot: true });
  const pickClearSlot = (page, opts) => pickSlot(page, { ...opts, checkClearance: true, readyScoped: true });
  const toggleAddons = (page, ids) => toggleWizardAddons(page, ids, { checkClearance: true, prefix: 'wizard-addon-', waitAttached: true });
  const fillClearPilot = (page, opts) => fillPilot(page, { ...opts, checkClearance: true });
  const submit = (page) => submitAndWait(page, { timeoutMs: 35_000, settleMs: 700 });

  const runVoucherCase = (name, path, { viewport, email } = {}) =>
    runVoucherScenario(browser, results, name, {
      baseUrl: BASE_URL,
      path,
      viewport,
      email,
      expect: { type: 'checkout' },
      showStack: true,
      submitOpts: { timeoutMs: 35_000, settleMs: 700 },
    });

  // MOBILE MULTI-LANGUAGE + RTL + MULTI-ADDON + BACK/SLOT CHANGE (390x844)
  await runCase('M1. Mobile AR RTL (/ar/book) + 3 add-ons + evening slot', '/ar/book', { viewport: MOBILE }, async (page) => {
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { hourRegex: /\b(18|19|20|21):/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'xwind-ifr', 'extra-seat']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-m1@gmail.com' });
    await submit(page);
  });

  await runCase('M2. Mobile DE (/de/book) + morning slot + 3 add-ons + Birthday 2000-11-11', '/de/book', { viewport: MOBILE }, async (page) => {
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { hourRegex: /\b(09|10|11):/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'classical-eu', 'med-islands']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-m2@gmail.com', birthDate: '2000-11-11' });
    await submit(page);
  });

  await runCase('M3. Mobile RU (/ru/book) + Back + change slot + 3 add-ons', '/ru/book', { viewport: MOBILE }, async (page) => {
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

  await runCase('M4. Mobile FR (/fr/book) + late evening slot + 2 add-ons', '/fr/book', { viewport: MOBILE }, async (page) => {
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { fromEnd: true });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['alpine-mountains', 'night-neon']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-m4@gmail.com' });
    await submit(page);
  });

  // EXPRESS SHOP ACROSS LANGUAGES + MULTI-ADDON + REMOVE + CHANGE SLOT
  await runCase('E1. Express Shop AR RTL (/ar/book) + 4 add-ons -> remove 1 -> switch slot', '/ar/book', {}, async (page) => {
    await page.locator('[data-booking-view="storefront"]').click();
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { index: 0 });
    await toggleStorefrontAddons(page, ['cold-dark', 'xwind-ifr', 'classical-eu', 'extra-seat']);
    await removeStorefrontAddonAt(page, 1);
    await pickClearSlot(page, { hourRegex: /\b1[5-8]:/ });
    await fillClearPilot(page, { email: 'nat-e1@gmail.com' });
    await submit(page);
  });

  await runCase('E2. Express Shop RU (/ru/book) + 5 add-ons + midday slot', '/ru/book', {}, async (page) => {
    await page.locator('[data-booking-view="storefront"]').click();
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { hourRegex: /\b1[2-4]:/ });
    await toggleStorefrontAddons(page, ['cold-dark', 'xwind-ifr', 'classical-eu', 'med-islands', 'extra-seat']);
    await fillClearPilot(page, { email: 'nat-e2@gmail.com' });
    await submit(page);
  });

  await runCase('E3. Express Shop ES (/es/book) + 18:00 prime + 3 add-ons -> remove 1', '/es/book', {}, async (page) => {
    await page.locator('[data-booking-view="storefront"]').click();
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { hourRegex: /\b18:/ });
    await toggleStorefrontAddons(page, ['cold-dark', 'extreme-airports', 'us-megacities']);
    await removeStorefrontAddonAt(page, 0);
    await fillClearPilot(page, { email: 'nat-e3@gmail.com' });
    await submit(page);
  });

  await runCase('E4. Express Shop HE (/book) + last slot + 3 add-ons + Birthday 2000-11-11', '/book', {}, async (page) => {
    await page.locator('[data-booking-view="storefront"]').click();
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { index: 0 });
    await toggleStorefrontAddons(page, ['cold-dark', 'xwind-ifr', 'extra-seat']);
    await pickClearSlot(page, { fromEnd: true });
    await fillClearPilot(page, { email: 'nat-e4@gmail.com', birthDate: '2000-11-11' });
    await submit(page);
  });

  // DIFFERENT HOURS & PACKAGES & FRIDAY
  await runCase('T1. Friday earliest morning slot + 4 add-ons (+120m -> 180m)', '/en/book', {}, async (page) => {
    await selectDate(page, NEXT_FRI);
    await pickClearSlot(page, { index: 0 });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'classical-eu', 'med-islands', 'alpine-mountains']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-t1@gmail.com' });
    await submit(page);
  });

  await runCase('T2. EN discovery-30 morning slot + 4 add-ons', '/en/book?package=discovery-30', {}, async (page) => {
    await selectDate(page, DAY_PLUS_2);
    await pickClearSlot(page, { hourRegex: /\b(09|10|11):/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'xwind-ifr', 'classical-eu', 'extra-seat']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-t2@gmail.com' });
    await submit(page);
  });

  await runCase('T3. EN ultimate-aviator-90 midday slot + 3 add-ons', '/en/book?package=ultimate-aviator-90', {}, async (page) => {
    await selectDate(page, DAY_PLUS_1);
    await pickClearSlot(page, { hourRegex: /\b1[2-5]:/ });
    await clickPrimaryNext(page);
    await toggleAddons(page, ['cold-dark', 'classical-eu', 'extra-seat']);
    await clickPrimaryNext(page);
    await fillClearPilot(page, { email: 'nat-t3@gmail.com' });
    await submit(page);
  });

  await runCase('T4. ES (/es/book) late evening slot + 2 add-ons', '/es/book', {}, async (page) => {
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
