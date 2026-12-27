import { chromium } from 'playwright';
import { israelTodayYmd, resolveStagingBaseUrl } from './shared.mjs';
import {
  NEXT_FRI,
  clickPrimaryNext,
  fillPilot,
  pickSlot,
  printSuiteSummary,
  runBookingScenario,
  runVoucherScenario,
  selectCalendarDate,
  submitAndWait,
  toggleWizardAddons,
} from './browser-helpers.mjs';

export async function runMultilangAddonsSuite(browser, { baseUrl } = {}) {
  const BASE_URL = resolveStagingBaseUrl(baseUrl);
  const results = [];
  const runCase = (name, path, fn) =>
    runBookingScenario(
      browser,
      results,
      name,
      { baseUrl: BASE_URL, path, defaultTimeout: 15_000, captureHttp: 'all' },
      fn
    );

  // Part 1: ALL 7 languages with multiple add-ons across different time slots
  const langCases = [
    {
      label: 'L1. HE (/book) morning slot + 2 add-ons (cold-dark, xwind-ifr) + Birthday 2000-11-11',
      path: '/book',
      slotOpts: { index: 0 },
      addons: ['addon-cold-dark', 'addon-xwind-ifr'],
      birthDate: '2000-11-11',
      email: 'nat-ml+he@gmail.com',
    },
    {
      label: 'L2. EN (/en/book) 12:00 slot + 3 add-ons (cold-dark, xwind-ifr, classical-eu)',
      path: '/en/book',
      slotOpts: { hour: '12:00', index: 2 },
      addons: ['addon-cold-dark', 'addon-xwind-ifr', 'addon-classical-eu'],
      birthDate: '1990-05-15',
      email: 'nat-ml+en@gmail.com',
    },
    {
      label: 'L3. RU (/ru/book) 18:00 prime slot + 3 add-ons (cold-dark, extreme-airports, night-neon) + Birthday 2000-11-11',
      path: '/ru/book',
      slotOpts: { hour: '18:00', index: 6 },
      addons: ['addon-cold-dark', 'addon-extreme-airports', 'addon-night-neon'],
      birthDate: '2000-11-11',
      email: 'nat-ml+ru@gmail.com',
    },
    {
      label: 'L4. FR (/fr/book) 15:00 slot + 2 add-ons (med-islands, extra-seat)',
      path: '/fr/book',
      slotOpts: { hour: '15:00', index: 4 },
      addons: ['addon-med-islands', 'addon-extra-seat'],
      birthDate: '1990-05-15',
      email: 'nat-ml+fr@gmail.com',
    },
    {
      label: 'L5. AR (/ar/book RTL) 20:00 evening slot + 3 add-ons (alpine-mountains, tropical-ocean, extra-seat)',
      path: '/ar/book',
      slotOpts: { hour: '20:00', index: 8 },
      addons: ['addon-alpine-mountains', 'addon-tropical-ocean', 'addon-extra-seat'],
      birthDate: '1990-05-15',
      email: 'nat-ml+ar@gmail.com',
    },
    {
      label: 'L6. ES (/es/book) last evening slot + 2 add-ons (us-megacities, middle-east-legends)',
      path: '/es/book',
      slotOpts: { fromEnd: true },
      addons: ['addon-us-megacities', 'addon-middle-east-legends'],
      birthDate: '1990-05-15',
      email: 'nat-ml+es@gmail.com',
    },
    {
      label: 'L7. DE (/de/book) today + 2 add-ons (cold-dark, classical-eu) + Birthday 2000-11-11',
      path: '/de/book',
      date: israelTodayYmd(),
      slotOpts: { index: 0 },
      addons: ['addon-cold-dark', 'addon-classical-eu'],
      birthDate: '2000-11-11',
      email: 'nat-ml+de@gmail.com',
    },
  ];

  for (const c of langCases) {
    await runCase(c.label, c.path, async (page) => {
      if (c.date) await selectCalendarDate(page, c.date).catch(() => null);
      const chosenSlot = await pickSlot(page, { ...c.slotOpts, readyScoped: true });
      console.log(`  Slot chosen (${c.path}): ${chosenSlot}`);
      await clickPrimaryNext(page);
      await toggleWizardAddons(page, c.addons, { logSkipped: true });
      await clickPrimaryNext(page);
      await fillPilot(page, { email: c.email, birthDate: c.birthDate });
      await submitAndWait(page);
    });
  }

  // Part 2: Heavy Add-on + Time Stress Tests
  await runCase('S1. EN Captain-60 + 6 add-ons (+180m -> 240m!) on 18:00', '/en/book?package=captains-command-60', async (page) => {
    const chosen = await pickSlot(page, { hour: '18:00', index: 6, readyScoped: true });
    console.log('  Slot:', chosen);
    await clickPrimaryNext(page);
    await toggleWizardAddons(
      page,
      ['addon-cold-dark', 'addon-xwind-ifr', 'addon-extreme-airports', 'addon-classical-eu', 'addon-med-islands', 'addon-us-megacities'],
      { logSkipped: true }
    );
    await clickPrimaryNext(page);
    await fillPilot(page, { email: 'nat-ml+s1@gmail.com' });
    await submitAndWait(page);
  });

  await runCase(
    'S2. EN Captain-60 with 4 URL add-ons -> pick LAST visible slot',
    '/en/book?package=captains-command-60&addons=addon-cold-dark,addon-xwind-ifr,addon-classical-eu,addon-med-islands',
    async (page) => {
      const chosen = await pickSlot(page, { fromEnd: true, readyScoped: true });
      console.log('  Last visible slot with 4 add-ons:', chosen);
      await clickPrimaryNext(page);
      await clickPrimaryNext(page);
      await fillPilot(page, { email: 'nat-ml+s2@gmail.com' });
      await submitAndWait(page);
    }
  );

  await runCase('S3. EN discovery-30 + 3 add-ons (+100m -> 130m) midday slot', '/en/book?package=discovery-30', async (page) => {
    const chosen = await pickSlot(page, { index: 3, readyScoped: true });
    console.log('  Slot:', chosen);
    await clickPrimaryNext(page);
    await toggleWizardAddons(page, ['addon-cold-dark', 'addon-classical-eu', 'addon-med-islands'], { logSkipped: true });
    await clickPrimaryNext(page);
    await fillPilot(page, { email: 'nat-ml+s3@gmail.com' });
    await submitAndWait(page);
  });

  await runCase('S4. Pick slot -> add 3 add-ons -> Back -> change date/slot -> Proceed', '/en/book?package=captains-command-60', async (page) => {
    await pickSlot(page, { index: 1, readyScoped: true });
    await clickPrimaryNext(page);
    await toggleWizardAddons(page, ['addon-cold-dark', 'addon-classical-eu', 'addon-med-islands'], { logSkipped: true });
    await page.getByRole('button', { name: 'Back' }).first().click();
    await selectCalendarDate(page, NEXT_FRI).catch(() => null);
    const chosen = await pickSlot(page, { hour: '19:00', index: 5, readyScoped: true });
    console.log('  New slot after Back:', chosen);
    await clickPrimaryNext(page);
    await clickPrimaryNext(page);
    await fillPilot(page, { email: 'nat-ml+s4@gmail.com' });
    await submitAndWait(page);
  });

  await runCase('S5. DE (/de/book) Express Shop + 4 add-ons + change slot', '/de/book', async (page) => {
    await page.locator('[data-booking-view="storefront"]').click();
    await page.locator('[data-addon-card="addon-cold-dark"]').waitFor({ state: 'visible', timeout: 10_000 });
    for (const id of ['addon-cold-dark', 'addon-classical-eu', 'addon-med-islands', 'addon-extra-seat']) {
      await page.locator(`[data-addon-card="${id}"] button`).first().click();
    }
    const slotBtns = page.locator('button:enabled', {
      has: page.locator('span[dir="ltr"]', { hasText: /^\d{2}:\d{2}$/ }),
    });
    if ((await slotBtns.count()) > 0) await slotBtns.first().click();
    await fillPilot(page, { email: 'nat-ml+s5@gmail.com' });
    await submitAndWait(page);
  });

  await runCase('S6. FR (/fr/book) add 3 add-ons -> remove 1 in OrderSummary -> Proceed', '/fr/book?package=captains-command-60', async (page) => {
    await pickSlot(page, { index: 2, readyScoped: true });
    await clickPrimaryNext(page);
    await toggleWizardAddons(page, ['addon-cold-dark', 'addon-classical-eu', 'addon-extra-seat'], { logSkipped: true });
    await clickPrimaryNext(page);
    const removeBtns = page.locator('[aria-label*="Retirer" i], [aria-label*="Supprimer" i], [aria-label*="Remove" i]');
    const beforeCount = await removeBtns.count();
    if (beforeCount > 0) {
      await removeBtns.first().click();
      await page
        .waitForFunction(
          (prev) => document.querySelectorAll('[aria-label*="Retirer" i], [aria-label*="Supprimer" i], [aria-label*="Remove" i]').length < prev,
          beforeCount,
          { timeout: 5_000 }
        )
        .catch(() => null);
    }
    await fillPilot(page, { email: 'nat-ml+s6@gmail.com', birthDate: '2000-11-11' });
    await submitAndWait(page);
  });

  // Gifts across remaining languages (DE, FR, RU, AR)
  for (const vLang of ['/de/gifts', '/fr/gifts', '/ru/gifts', '/ar/gifts']) {
    await runVoucherScenario(browser, results, `V. Voucher checkout (${vLang})`, {
      baseUrl: BASE_URL,
      path: vLang,
      defaultTimeout: 15_000,
      captureHttp: 'all',
      expect: { type: 'checkout-id' },
      fill: 'form',
      email: 'nat-ml+voucher@gmail.com',
    });
  }

  return printSuiteSummary('FINAL SUMMARY', results);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const browser = await chromium.launch({ headless: true });
  try {
    process.exitCode = await runMultilangAddonsSuite(browser);
  } finally {
    await browser.close();
  }
}
