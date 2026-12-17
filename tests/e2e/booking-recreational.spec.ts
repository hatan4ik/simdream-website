import type { Page } from '@playwright/test';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { CALENDAR_LOCALES } from '@/lib/i18n/calendar-presentation';
import { translations } from '@/lib/i18n/translations';
import { maxBookableDate } from '@/lib/scheduler/booking-horizon';
import { NO_SEEDED_CONSENT } from '../support/consent';
import { gate } from '../support/playwright-routes';
import { validityOf } from './pages/forms';
import { type BookingPage, type PilotDetails } from './pages/booking-page';
import { addDays, addMinutes, displayDatePattern, ilsPattern, israelDate, nextWeekdayAfter, ribbonLabel } from '../support/booking-harness';
import { activate, follow } from './pages/hydration';
import type { ScheduleApi } from './pages/schedule-api';
import { expect, recordRequests, test } from './fixtures';

const CAPTAIN_60_PRICE = 690;
const PROMO_90_PRICE = 850;
const PRO_60_PRICE_ILS = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-pro-60')!.priceIls;
const WIX_REQUIRED_MESSAGE = translations.en.booking.wixBookingAuthorityRequired;
const XWIND = { name: 'X-Wind / Live METAR / IFR Instrument Conditions', minutes: 30, price: 250 } as const;
const ADDON_SECTIONS = [
  'Curated flight bundles',
  'Customize flight plan — world trio routes & cockpit modules',
] as const;

const PILOT: PilotDetails = {
  name: 'Noa Journey-Tester',
  email: 'noa.journey@example.com',
  phone: '+972-54-555-0101',
};

test.describe('recreational booking, guided 3-step wizard', () => {
  test('books a 60-minute flight with an add-on, validates the manifest and explains that payment is unavailable', async ({
    page,
    booking,
    schedule,
  }) => {
    // A slot whose free window also fits the upgraded 90-minute (+30 min) mission.
    const { date, slot } = await schedule.findOpenSlot({ duration: 60, minWindowMinutes: 60 + XWIND.minutes });
    const basePrice = slot.dynamicPriceIls || CAPTAIN_60_PRICE;
    const total = PROMO_90_PRICE;
    const endWithoutAddon = addMinutes(slot.startTime, 60);
    const endWithAddon = addMinutes(slot.startTime, 60 + XWIND.minutes);
    const checkoutRequests = recordRequests(page, '/api/checkout');

    await booking.goto('?package=discovery-30', { view: 'wizard' });
    const wizard = await booking.openWizard();
    await expect(wizard.progressSteps()).toHaveText(['1. DATE & SLOT', '2. ADD-ONS', '3. PILOT & PAY']);

    // Step 1: date, package and slot.
    await booking.selectDate(date);
    await expect(wizard.departureHeading(date)).toBeVisible();
    await wizard.chooseDuration(60);
    await expect(wizard.durationPill(60)).toHaveAttribute('aria-pressed', 'true');
    await wizard.slot(slot.startTime).click();
    await expect(wizard.actionBar()).toContainText(`${slot.startTime}–${endWithoutAddon}`);
    await expect(wizard.actionBar()).toContainText(ilsPattern(basePrice));
    await wizard.continueToAddons().click();

    // Step 2: adding X-Wind/IFR bumps the 60m flight to the 90m promotional tier (₪850).
    await expect(page.getByRole('heading', { level: 1, name: 'Cockpit Upgrades & Route Add-Ons' })).toBeVisible();
    await expect(wizard.actionBar()).toContainText(`60 min • ${slot.startTime}–${endWithoutAddon}`);
    await wizard.addonCard(XWIND.name).click();
    await expect(page.getByText('✓ Added to Flight (+30 min)')).toBeVisible();
    await expect(wizard.actionBar()).toContainText('90 min');
    await expect(wizard.actionBar()).toContainText('90m Promo Upgrade');
    await expect(wizard.actionBar()).toContainText(`${slot.startTime}–${endWithAddon}`);
    await expect(wizard.actionBar()).toContainText(ilsPattern(total));
    await wizard.continueToPilot().click();

    // Step 3: the summary carries the add-on and the promotional 90m total.
    await expect(page.getByRole('heading', { level: 1, name: 'Pilot in Command Details' })).toBeVisible();
    await expect(page.getByText(`+ ${XWIND.name}`)).toBeVisible();
    await expect(page.getByText(`90 min (${slot.startTime}–${endWithAddon})`)).toBeVisible();
    await expect(page.getByText(displayDatePattern(date)).first()).toBeVisible();
    await expect(wizard.submit()).toHaveText(ilsPattern(total));

    // Missing fields are blocked in the browser.
    await wizard.submit().click();
    expect(await validityOf(wizard.pilotName())).toMatchObject({ valueMissing: true, valid: false });

    // An invalid email is blocked in the browser.
    await wizard.fillPilot({ ...PILOT, email: 'noa.journey-at-example.com' });
    await wizard.submit().click();
    expect(await validityOf(wizard.pilotEmail())).toMatchObject({ typeMismatch: true, valid: false });

    // A complete manifest explains that Wix checkout is required when Wix is not active, without calling local checkout.
    await wizard.pilotEmail().fill(PILOT.email);
    await wizard.submit().click();

    await expect(booking.alert(WIX_REQUIRED_MESSAGE)).toBeVisible();
    await expect(wizard.submit()).toBeEnabled();
    await expect(wizard.submit()).toHaveText(ilsPattern(total));

    // Nothing the customer entered is lost.
    await expect(wizard.pilotName()).toHaveValue(PILOT.name);
    await expect(wizard.pilotEmail()).toHaveValue(PILOT.email);
    await expect(wizard.pilotPhone()).toHaveValue(PILOT.phone);
    await expect(page.getByText(`+ ${XWIND.name}`)).toBeVisible();
    expect(checkoutRequests).toHaveLength(0);
  });

  test('removes an add-on and restores the base duration and price', async ({ page, booking, schedule }) => {
    const { date } = await schedule.findOpenSlot({ duration: 60, minWindowMinutes: 60 + XWIND.minutes });
    const [day60, day90] = await Promise.all([schedule.day(date, 60), schedule.day(date, 90)]);
    const day90OpenStarts = new Set(day90.slots.filter((s) => s.available).map((s) => s.startTime));
    // Prefer an open 60m start that is NOT on the 90m grid to verify Option A auto-snap + restore.
    const slot =
      day60.slots.find((s) => s.available && !day90OpenStarts.has(s.startTime)) ??
      day60.slots.find((s) => s.available && (s.maxAvailableMinutes ?? 60) >= 90)!;
    const basePrice = slot.dynamicPriceIls || CAPTAIN_60_PRICE;

    const wizard = await booking.openWizardAtStep(2, { date, slotTime: slot.startTime });

    await wizard.addonCard(XWIND.name).click();
    await expect(wizard.actionBar()).toContainText('90 min');
    await expect(wizard.actionBar()).toContainText('90m Promo Upgrade');
    if (!day90OpenStarts.has(slot.startTime)) {
      await expect(page.locator('[data-slot-adjustment-banner="true"]')).toContainText(slot.startTime);
    }
    await wizard.addonCard(XWIND.name).click();

    await expect(page.getByText('✓ Added to Flight (+30 min)')).toHaveCount(0);
    await expect(page.locator('[data-slot-adjustment-banner="true"]')).toHaveCount(0);
    await expect(wizard.actionBar()).toContainText(`60 min • ${slot.startTime}–${addMinutes(slot.startTime, 60)}`);
    await expect(wizard.actionBar()).toContainText(ilsPattern(basePrice));
  });

  test('refuses voucher verification offline without discounting the order', async ({
    page,
    booking,
    schedule,
  }) => {
    const { date, slot } = await schedule.findOpenSlot({ duration: 60 });
    const basePrice = slot.dynamicPriceIls || CAPTAIN_60_PRICE;
    const wizard = await booking.openWizardAtStep(3, { date, slotTime: slot.startTime });
    const code = wizard.promoInput();
    const apply = wizard.promoApply();

    await code.fill('SD-VOUCH-ZZZZZZZZZZZZZZZZZZ');
    await activate(apply);
    await expect(page.getByText(WIX_REQUIRED_MESSAGE, { exact: true })).toBeVisible();
    await expect(page.getByText('discount applied', { exact: false })).toHaveCount(0);
    await expect(wizard.submit()).toHaveText(ilsPattern(basePrice));
  });
});

test.describe('recreational booking, one-page storefront', () => {
  test('blocks empty manifest submission, adds an add-on in the buy box, and keeps the order when payment is unavailable', async ({
    page,
    booking,
    schedule,
  }) => {
    const { date, slot } = await schedule.findOpenSlot({ duration: 60, minWindowMinutes: 60 + XWIND.minutes });
    const total = PROMO_90_PRICE;
    const store = booking.storefront;
    const checkoutRequests = recordRequests(page, '/api/checkout');

    await booking.goto();
    await expect(store.submit()).toBeEnabled();
    await store.submit().click();
    expect(await validityOf(store.pilotName())).toMatchObject({ valueMissing: true });
    expect(await validityOf(store.pilotEmail())).toMatchObject({ valueMissing: true });
    expect(await validityOf(store.pilotPhone())).toMatchObject({ valueMissing: true });
    // A later in-page round trip guarantees any request from the click was already observed.
    await page.evaluate(() => fetch('/api/packages').then((response) => response.status));
    expect(checkoutRequests).toHaveLength(0);

    await booking.selectDate(date);
    await expect(store.departureSlotsLabel(date)).toBeVisible();
    await store.slot(slot.startTime).click();
    await store.addToFlight(XWIND.name).click();

    await expect(store.removeAddon(XWIND.name)).toBeVisible();
    await expect(page.getByText(`${slot.startTime} – ${addMinutes(slot.startTime, 90)} IST`)).toBeVisible();
    await expect(store.submit()).toHaveText(ilsPattern(total));

    await store.fillPilot(PILOT);
    await store.submit().click();

    // The buy box reports the problem next to the button the customer pressed.
    const inlineFeedback = page.locator('form').getByRole('alert').filter({ hasText: WIX_REQUIRED_MESSAGE });
    await expect(inlineFeedback).toBeVisible();
    await expect(store.pilotName()).toHaveValue(PILOT.name);
    await expect(store.pilotEmail()).toHaveValue(PILOT.email);
    await expect(store.pilotPhone()).toHaveValue(PILOT.phone);
    await expect(store.removeAddon(XWIND.name)).toBeVisible();
  });

  test('shows mission combos and keeps an applied combo visible above the marketplace', async ({ booking }) => {
    await booking.goto('?package=captains-command-60');

    for (const heading of ADDON_SECTIONS) {
      await expect(booking.page.getByRole('heading', { name: heading })).toBeVisible();
    }
    await booking.page.getByRole('button', { name: /^Apply Combo/, disabled: false }).first().click();

    await expect(booking.page.locator('[data-selected-addons]')).toBeVisible();
    await expect(booking.page.locator('[data-selected-addon]')).toHaveCount(2);
    await expect(booking.page.locator('[data-addon-card][data-addon-selected="true"]')).toHaveCount(2);
    await expect(booking.page.locator('[data-addon-card][data-addon-deemphasized="true"]')).not.toHaveCount(0);
  });
});

async function expectNoUpsells(booking: BookingPage): Promise<void> {
  for (const heading of ADDON_SECTIONS) {
    await expect(booking.page.getByRole('heading', { name: heading })).toHaveCount(0);
  }
  await expect(booking.page.getByRole('button', { name: /^(Add to Flight|Apply Combo)/ })).toHaveCount(0);
}

async function expectTwoStepWizard(booking: BookingPage, schedule: ScheduleApi, duration: number): Promise<void> {
  const { date, slot } = await schedule.findOpenSlot({ duration });
  const wizard = await booking.openWizard();
  await expect(wizard.progressSteps()).toHaveText(['1. DATE & SLOT', '2. PILOT & PAY']);

  await booking.selectDate(date);
  await wizard.slot(slot.startTime).click();
  await expect(wizard.continueToAddons()).toHaveCount(0);
  await wizard.continueToPilot().click();

  await expect(booking.page.getByRole('heading', { level: 1, name: 'Pilot in Command Details' })).toBeVisible();
  await expect(booking.page.getByRole('heading', { name: 'Cockpit Upgrades & Route Add-Ons' })).toHaveCount(0);
}

test.describe('noise-free 2-step flows (PRO & Fear of Flying)', () => {
  test('opens 90 PRO from /pro in a noise-free 2-step flow without consumer promos', async ({ page, booking }) => {
    await page.goto('/pro');
    await follow(page.getByRole('link', { name: /^Book Airline Interview Prep 90 PRO/ }), /\/book\?package=airline-prep-90-pro$/);

    const wizard = await booking.openWizard();
    await expect(wizard.progressSteps()).toHaveText(['1. DATE & SLOT', '2. PILOT & PAY']);
    await expect(wizard.durationPill(90)).toHaveAttribute('aria-pressed', 'true');
    await expectNoUpsells(booking);

    for (const minutes of [60, 90, 120]) {
      await expect(wizard.durationPill(minutes)).toContainText('Airline Interview Prep');
      await expect(wizard.durationPill(minutes)).not.toContainText('World Trio');
    }
    await expect(wizard.durationPill(30)).toHaveCount(0);
    await expect(wizard.durationPill(45)).toHaveCount(0);

    // Documented deep-link alias (E2E-3) resolves the same 90 PRO booking flow.
    await booking.goto('?package=airline-interview-prep-90-pro');
    await expect(page.getByRole('heading', { level: 1, name: 'Airline Interview Prep 90 PRO' })).toBeVisible();
    await expect(page.getByText('Focused airline assessment scheduling')).toBeVisible();
  });

  test('resolves 60 PRO at registry price and runs the 2-step flow', async ({ page, booking, schedule }) => {
    const { date, slot } = await schedule.findOpenSlot({ duration: 60 });

    const wizard = await booking.openWizardAtStep(3, {
      query: '?package=airline-prep-60-pro',
      date,
      slotTime: slot.startTime,
      noiseFree: true,
    });

    await expect(page.getByRole('heading', { level: 3, name: 'Airline Interview Prep 60 PRO' })).toBeVisible();
    await expect(wizard.submit()).toHaveText(ilsPattern(PRO_60_PRICE_ILS));
    await expect(wizard.progressSteps()).toHaveText(['1. DATE & SLOT', '2. PILOT & PAY']);

    await wizard.fillPilot({
      name: 'Capt. Avi Screening',
      email: 'avi.screening@example.com',
      phone: '+972-54-555-0199',
    });
    await wizard.submit().click();
    await expect(booking.alert(WIX_REQUIRED_MESSAGE).first()).toBeVisible();
  });

  test('runs Fear of Flying in a calm, add-on-free 2-step flow', async ({ page, booking, schedule }) => {
    await booking.goto('?package=fear-of-flying-course');
    await expect(page.getByRole('heading', { level: 1, name: 'Fear of Flying Overcoming Course' })).toBeVisible();
    await expect(page.getByText('Calm, private fear-of-flying scheduling')).toBeVisible();
    await expectNoUpsells(booking);
    await expectTwoStepWizard(booking, schedule, 60);
  });

  test('upgrades /fear-of-flying with CBT Therapist toggle (₪690 -> ₪1,040) and preserves calm 2-step /book flow', async ({
    page,
    chrome,
    booking,
    schedule,
  }) => {
    // Hebrew render check via real language switcher
    await page.goto('/fear-of-flying');
    await chrome.switchLanguage('he');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('להבין את המטוס');
    await expect(page.getByText('מדרג החשיפה המבוקר')).toBeVisible();
    await expect(page.getByTestId('fof-session-total')).toHaveText('₪690');
    await expect(page.getByTestId('fof-cbt-toggle')).toBeVisible();

    // English CBT toggle -> ₪1,040 breakdown -> /en/book?package=fear-of-flying-course&addons=addon-cbt-therapist
    await page.goto('/en/fear-of-flying');
    await expect(page.getByRole('heading', { name: 'Aviation facts, CBT tools, and controlled cockpit exposure' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Five gentle levels — you choose where to start and stop' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bring Your Own CBT Therapist' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '3-Session Progressive Exposure Track' })).toBeVisible();

    const fofTotal = page.getByTestId('fof-session-total');
    const fofCta = page.getByTestId('fof-book-cta');
    const fofToggle = page.getByTestId('fof-cbt-toggle');
    await expect(fofTotal).toHaveText('₪690');
    await expect(fofCta).toHaveAttribute('href', /^(\/en)?\/book\?package=fear-of-flying-course$/);

    await activate(fofToggle);
    await expect(fofTotal).toHaveText('₪1,040');
    await expect(page.getByTestId('fof-cbt-breakdown')).toContainText('₪690 + ₪350 = ₪1,040');
    await expect(fofCta).toHaveAttribute('href', /^(\/en)?\/book\?package=fear-of-flying-course&addons=addon-cbt-therapist$/);

    await follow(fofCta, /(\/en)?\/book\?package=fear-of-flying-course&addons=addon-cbt-therapist$/);

    const { date, slot } = await schedule.findOpenSlot({ duration: 60 });
    const wizard = await booking.openWizard();
    await expect(wizard.progressSteps()).toHaveText(['1. DATE & SLOT', '2. PILOT & PAY']);
    await expect(page.getByTestId('booking-cbt-toggle')).toHaveAttribute('data-cbt-selected', 'true');

    await booking.selectDate(date);
    await wizard.slot(slot.startTime).click();
    await expect(wizard.actionBar()).toContainText(ilsPattern(1040));
    await expect(wizard.continueToAddons()).toHaveCount(0);
    await wizard.continueToPilot().click();

    await expect(page.getByRole('heading', { level: 1, name: 'Pilot in Command Details' })).toBeVisible();
    await expect(page.getByText('+ Licensed CBT Therapist Co-Lead')).toBeVisible();
    await expect(wizard.submit()).toHaveText(ilsPattern(1040));
  });
});

function collectHydrationErrors(page: Page): string[] {
  const errors: string[] = [];
  const record = (text: string) => {
    if (/hydrat|Minified React error|did not match/i.test(text)) errors.push(text);
  };
  page.on('console', (message) => {
    if (message.type() === 'error') record(message.text());
  });
  page.on('pageerror', (error) => record(error.message));
  return errors;
}

test.describe('booking first paint & SSR hydration', () => {
  const STEP_HEADING = translations.he.booking.step2Title;
  const PLACEHOLDER = translations.he.booking.initializing;
  const EMPTY_DAY = 'אין שעות פנויות למשך טיסה זה בתאריך שנבחר.';

  test('serves the booking frame dated per request without cache or empty-day flash', async ({ request }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Engine-agnostic HTTP SSR check runs on Chromium.');
    const tomorrowBefore = israelDate(1);
    const response = await request.get('/book');
    const tomorrowAfter = israelDate(1);
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('no-store');

    const html = await response.text();
    expect(html).toMatch(new RegExp(`<h1[^>]*>${STEP_HEADING}</h1>`));
    expect(html).toMatch(new RegExp(`data-calendar-date="(${tomorrowBefore}|${tomorrowAfter})" aria-pressed="true"`));
    expect(html).toContain('data-booking-duration="60"');
    const mainStart = html.indexOf('<main');
    const mainEnd = html.indexOf('</main>', mainStart);
    expect(mainStart).toBeGreaterThan(-1);
    const mainHtml = html.slice(mainStart, mainEnd);
    expect(mainHtml).not.toContain(PLACEHOLDER);
    expect(mainHtml).not.toContain(EMPTY_DAY);
  });

  test.describe('before any script runs', () => {
    test.use({ javaScriptEnabled: false, storageState: NO_SEEDED_CONSENT });

    test('renders the step heading, Israel date and loading grid without JS', async ({ page }) => {
      await page.goto('/book');
      await expect(page.getByRole('heading', { level: 1, name: STEP_HEADING })).toBeVisible();
      await expect(page.locator(`[data-calendar-date="${israelDate(1)}"][aria-pressed="true"]`).filter({ visible: true }).first()).toBeVisible();
      await expect(page.locator('[data-booking-duration="60"]').filter({ visible: true }).first()).toBeVisible();
      await expect(page.locator('.animate-pulse').filter({ visible: true }).first()).toBeVisible();
    });
  });

  test('hydrates routed locales without hydration mismatches and reports no "0 slots" while loading', async ({ page }) => {
    const slotsGate = gate();
    await page.route('**/api/slots?**', async (route) => {
      await slotsGate.promise;
      await route.continue();
    });

    const hydrationErrors = collectHydrationErrors(page);
    await page.goto('/en/book');
    const state = page.locator('[data-slots-state]').filter({ visible: true }).first();
    await expect(state).toHaveAttribute('data-slots-state', 'loading', { timeout: 30_000 });
    await expect(page.getByTestId('booking-mode-guided')).toBeVisible();
    await expect(page.getByText(/\b0 slots (available|open)/)).toHaveCount(0);

    slotsGate.open();
    await expect(state).toHaveAttribute('data-slots-state', 'ready', { timeout: 30_000 });
    const tomorrow = israelDate(1);
    const selectedDay = page.locator(`[data-calendar-date="${tomorrow}"][aria-pressed="true"]`).filter({ visible: true }).first();
    await expect(selectedDay).toBeVisible();
    const browserWeekday = await page.evaluate(
      ([calendarLocale, isoDate]) =>
        new Intl.DateTimeFormat(calendarLocale, { timeZone: 'UTC', weekday: 'short' }).format(new Date(`${isoDate}T12:00:00Z`)),
      [CALENDAR_LOCALES.en, tomorrow]
    );
    await expect(selectedDay.locator('span').first()).toHaveText(browserWeekday);
    expect(hydrationErrors).toEqual([]);
  });
});

test.describe('booking success page', () => {
  const CONFIRMED_TITLE = 'Your Flight Is Confirmed';
  const CONFIRMED_BADGE = 'FLIGHT CLEARANCE GRANTED';

  test('renders confirmation details with an optional reference and cleanly without one', async ({ page }) => {
    await page.goto('/book/success?ref=WIX-BOOK-1042');
    await expect(page.getByRole('heading', { level: 1, name: CONFIRMED_TITLE })).toBeVisible();
    await expect(page.getByText(CONFIRMED_BADGE)).toBeVisible();
    await expect(page.getByText('WIX-BOOK-1042', { exact: true })).toBeVisible();
    await expect(page.locator('#main-content').getByRole('link', { name: 'Book a Flight' })).toBeVisible();
    await expect(page.locator('#main-content').getByRole('link', { name: 'Pilot Logbook & Bookings' })).toBeVisible();

    await page.goto('/book/success');
    await expect(page.getByRole('heading', { level: 1, name: CONFIRMED_TITLE })).toBeVisible();
    await expect(page.getByText(CONFIRMED_BADGE)).toBeVisible();
  });
});

// Flights can be booked up to one year ahead, and "Today" always brings the visitor back.
// Both booking interfaces share the pagers, so the same journey runs against each.
const horizonDay = (page: Page, isoDate: string) => page.locator(`[data-calendar-date="${isoDate}"]`);
const selectedHorizonDay = (page: Page, isoDate: string) =>
  page.locator(`[data-calendar-date="${isoDate}"][aria-pressed="true"]`);

for (const view of ['storefront', 'wizard'] as const) {
  test.describe(`one-year booking horizon (${view})`, () => {
    test.beforeEach(async ({ page, booking }, testInfo) => {
      test.skip(
        view === 'storefront' && testInfo.project.name !== 'chromium' && testInfo.project.name !== 'webkit',
        'Storefront horizon check runs on Chromium and WebKit; wizard runs cross-browser.'
      );
      const width = page.viewportSize()?.width ?? 0;
      test.skip(view === 'storefront' && width < 640, 'Express Shop is a desktop view');
      await booking.goto('', { view });
      if (view === 'wizard' && width >= 640) await booking.openWizard();
    });

    test('month and week calendars stop one year ahead and Today jumps back', async ({ page }) => {
      const today = israelDate();
      const last = maxBookableDate(today);
      const next = page.locator('[data-calendar-next-month]');
      const previous = page.locator('[data-calendar-previous-month]');
      await page.getByRole('button', { name: 'Month', exact: true }).click();

      // The default selection is tomorrow, so Today is on offer straight away.
      await page.locator('[data-calendar-today]').click();
      await expect(selectedHorizonDay(page, today)).toBeVisible();
      await expect(page.locator('[data-calendar-today]')).toHaveCount(0);
      await expect(previous).toBeDisabled();

      let months = 0;
      while ((await next.isEnabled()) && months < 14) {
        await next.click();
        months += 1;
      }
      expect(months, 'the calendar pages exactly twelve months ahead').toBe(12);
      await expect(page.locator('[data-calendar-horizon-note]')).toBeVisible();
      await expect(horizonDay(page, last)).toBeEnabled();
      await expect(horizonDay(page, addDays(last, 1))).toBeDisabled();

      await horizonDay(page, last).click();
      await expect(selectedHorizonDay(page, last)).toBeVisible();

      // Switch to Week view while positioned at the horizon: next-week is disabled too.
      await page.getByRole('button', { name: 'Week', exact: true }).click();
      await expect(page.locator('[data-calendar-next-week]')).toBeDisabled();
      await expect(page.locator('[data-calendar-horizon-note]')).toBeVisible();
      const afterLast = horizonDay(page, addDays(last, 1));
      if (await afterLast.count()) await expect(afterLast).toBeDisabled();

      // Far from today, one tap returns to today's date in Week view and resets Month bounds too.
      await page.locator('[data-calendar-today]').click();
      await expect(selectedHorizonDay(page, today)).toBeVisible();
      await expect(page.locator('[data-calendar-today]')).toHaveCount(0);
      await expect(page.locator('[data-calendar-next-week]')).toBeEnabled();

      await page.getByRole('button', { name: 'Month', exact: true }).click();
      await expect(selectedHorizonDay(page, today)).toBeVisible();
      await expect(previous).toBeDisabled();
      await expect(next).toBeEnabled();
    });
  });
}

const PROMO_45 = '?package=daytime-promo-45';
const nextSaturday = () => nextWeekdayAfter(israelDate(), 6);
const RECREATIONAL_TITLES: Record<number, string> = {
  60: "Captain's Command Flight",
  90: "Captains' Challenge & Multi-Trio Odyssey",
};
const tryButton = (minutes: number) => new RegExp(`^Try ${minutes}m \\(`);

test.describe('zero-slot recovery (AGENTS.md section 4), storefront', () => {
  test('keeps the 45m promo selected on Saturday, advances with "Check Next Day", and switches to an open longer duration (E2E-13)', async ({
    page, booking, schedule,
  }) => {
    const saturday = nextSaturday();
    const { durationAvailability } = await schedule.day(saturday, 45);
    const open = [60, 90].filter((m) => durationAvailability[m].availableCount > 0);
    const soldOut = [60, 90].filter((m) => durationAvailability[m].availableCount === 0);
    expect(open.length, `Saturday ${saturday} needs at least one bookable longer flight`).toBeGreaterThan(0);

    const store = booking.storefront;
    await booking.goto(PROMO_45);
    await booking.selectDate(saturday);

    await expect(store.departureSlotsLabel(saturday)).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: new RegExp(`^No open runway slots for Daytime Special Flight on ${displayDatePattern(saturday).source}$`) })).toBeVisible();
    await expect(store.packageCard(45)).toContainText('No open slots today');
    await expect(store.packageCard(45)).toContainText('Selected');

    for (const minutes of open) await expect(page.getByRole('button', { name: tryButton(minutes) })).toBeVisible();
    for (const minutes of soldOut) await expect(page.getByRole('button', { name: tryButton(minutes) })).toHaveCount(0);

    await store.nextDay().click();
    await expect(store.departureSlotsLabel(addDays(saturday, 1))).toBeVisible();
    await expect(store.packageCard(45)).toContainText('Selected');

    await booking.selectDate(saturday);
    const targetMinutes = open[0]!;
    await page.getByRole('button', { name: tryButton(targetMinutes) }).click();
    await expect(page.getByRole('heading', { level: 1, name: RECREATIONAL_TITLES[targetMinutes] })).toBeVisible();
    await expect(store.departureSlotsLabel(saturday)).toBeVisible();
  });

  test.describe('for a visitor browsing from New York', () => {
    test.use({ timezoneId: 'America/New_York' });

    test('still advances to the next day with "Check Next Day" (E2E-5)', async ({ booking }) => {
      const saturday = nextSaturday();
      await booking.goto(PROMO_45);
      await booking.selectDate(saturday);
      await expect(booking.storefront.departureSlotsLabel(saturday)).toBeVisible();
      await booking.storefront.nextDay().click();
      await expect(booking.storefront.departureSlotsLabel(addDays(saturday, 1))).toBeVisible();
    });
  });
});

test.describe('zero-slot recovery (AGENTS.md section 4), guided wizard', () => {
  test('shows a 0-slot status & badge (E2E-4), advances with "Check Next Day", and switches to 60m from recovery (E2E-13)', async ({
    page, booking,
  }) => {
    const saturday = nextSaturday();
    await booking.goto(PROMO_45, { view: 'wizard' });
    const wizard = await booking.openWizard();
    await booking.selectDate(saturday);

    await expect(wizard.departureHeading(saturday)).toBeVisible();
    await expect(page.getByText('0 slots available', { exact: true })).toBeVisible();
    await expect(page.getByText('No open times for this mission on the selected date.')).toBeVisible();
    await expect(wizard.durationPill(45)).toBeVisible();
    await expect(wizard.durationPill(45)).toHaveAttribute('aria-pressed', 'true');
    await expect(wizard.durationPill(45)).toContainText('0 slots today');
    await expect(page.locator('[data-wizard-try-duration="60"]')).toBeVisible();
    await expect(page.locator('[data-wizard-try-duration="30"]')).toBeVisible();
    await expect(page.locator('[data-wizard-try-duration="45"]')).toHaveCount(0);

    await wizard.nextDay().click();
    await expect(wizard.departureHeading(addDays(saturday, 1))).toBeVisible();

    await booking.selectDate(saturday);
    await page.locator('[data-wizard-try-duration="60"]').click();
    await expect(wizard.durationPill(60)).toHaveAttribute('aria-pressed', 'true');
    await expect(wizard.departureHeading(saturday)).toBeVisible();
  });
});

test.describe('localized calendar views', () => {
  const TUESDAY_BEFORE_DST_END = new Date('2026-10-20T12:00:00+03:00');

  test('defaults to the seven-day week in both storefront and wizard and keeps the month available across DST (E2E-6)', async ({
    page, booking,
  }) => {
    await page.clock.setFixedTime(TUESDAY_BEFORE_DST_END);
    await booking.goto();

    const month = page.getByRole('button', { name: 'Month', exact: true });
    const week = page.getByRole('button', { name: 'Week', exact: true });
    await expect(week).toHaveAttribute('aria-pressed', 'true');
    await expect(month).toHaveAttribute('aria-pressed', 'false');

    const expected = Array.from({ length: 7 }, (_, offset) => ribbonLabel(addDays('2026-10-18', offset)));
    const ribbon = page.getByRole('button', { name: /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d{1,2} [A-Z][a-z]{2}$/ });
    await expect(ribbon).toHaveText(expected.map((label) => new RegExp(`^${label.replace(/ /g, '\\s*')}$`)));

    await month.click();
    await expect(month).toHaveAttribute('aria-pressed', 'true');
    await expect(week).toHaveAttribute('aria-pressed', 'false');

    await booking.openWizard();
    await expect(page.getByRole('button', { name: 'Week', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Month', exact: true })).toHaveAttribute('aria-pressed', 'false');
  });
});
