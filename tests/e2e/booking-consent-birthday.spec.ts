import type { Locator, Page } from '@playwright/test';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { translations } from '@/lib/i18n/translations';
import { BIRTHDAY_CHECKOUT_COPY } from '@/lib/discounts/birthday/copy';
import { CHECKOUT_EXTRAS_COPY } from '@/lib/booking/client/extras-copy';
import { CONSENT_COPY } from '@/lib/legal';
import { noDiscountBirthDate, sameMonthBirthDate } from '../support/booking-extras';
import { mockWixAuthoritativeSlots } from '../support/playwright-routes';
import { expect, recordRequests, test } from './fixtures';
import type { BookingPage } from './pages/booking-page';
import { ilsPattern } from '../support/booking-harness';
import type { ScheduleApi } from './pages/schedule-api';

/**
 * The mandatory checkout extras in BOTH views: the guided steps (every viewport) and the desktop Express Shop.
 * The consent, refund-rule and birthday copy come from the modules that own them, never retyped here.
 */
const CONSENT = CONSENT_COPY.en;
const BIRTHDAY = BIRTHDAY_CHECKOUT_COPY.en;
const PILOT = { name: 'Noa Consent-Tester', email: 'noa.consent@example.com', phone: '+972-54-555-0102' };
const PRO_90_PRICE_ILS = SIMULATOR_PACKAGES.find((pkg) => pkg.id === 'pkg-pro-90')!.priceIls;
const halfUp10 = (subtotal: number) => Math.floor((subtotal * 10 + 50) / 100);

interface PilotStep {
  date: string;
  slot: { startTime: string; dynamicPriceIls: number };
  view: 'wizard' | 'storefront';
}

async function openPilotStep(
  booking: BookingPage,
  schedule: ScheduleApi,
  view: PilotStep['view'],
  options: { query?: string; duration?: number; noiseFree?: boolean; weekdays?: readonly number[] } = {}
): Promise<PilotStep> {
  const { query = '?package=captains-command-60', duration = 60, noiseFree = false, weekdays } = options;
  const { date, slot } = await schedule.findOpenSlot({ duration, weekdays });
  if (view === 'wizard') {
    await booking.openWizardAtStep(3, { query, date, slotTime: slot.startTime, noiseFree });
    await expect(booking.page.getByRole('heading', { level: 1, name: 'Pilot in Command Details' })).toBeVisible();
  } else {
    await booking.goto(query);
    await booking.selectDate(date);
    await booking.storefront.slot(slot.startTime).click();
    await expect(booking.page.locator('#storefront-buy-box')).toBeVisible();
  }
  return { date, slot, view };
}

const views = (booking: BookingPage, view: PilotStep['view']) => (view === 'wizard' ? booking.wizard : booking.storefront);
const switchToStorefront = async (booking: BookingPage) => {
  await booking.page.getByTestId('booking-mode-express').click();
  await expect(booking.page.locator('#storefront-buy-box')).toBeVisible();
};
const birthDate = (page: Page) => page.locator('[data-birthday-field] input[type="date"]').filter({ visible: true });
const agreement = (page: Page) => page.locator('[data-consent-agreement="rules"] input[type="checkbox"]').filter({ visible: true });
/** The control's distance from the top of its form: unaffected by scrolling, changed by anything that grows above it. */
const offsetInForm = (locator: Locator) =>
  locator.evaluate((element) => element.getBoundingClientRect().top - (element.closest('form') as HTMLElement).getBoundingClientRect().top);
const tap = (locator: Locator, mobile: boolean) => (mobile ? locator.tap() : locator.click());

test.describe('mandatory consent and birthday (wizard + storefront)', () => {
  test('requires pilot date of birth and unchecked checkout confirmation, focusing and announcing each before payment', async ({
    page,
    booking,
    schedule,
    isMobile,
  }) => {
    await openPilotStep(booking, schedule, 'wizard');
    const checkoutRequests = recordRequests(page, '/api/checkout');

    const activeViews: readonly PilotStep['view'][] = isMobile ? ['wizard'] : ['wizard', 'storefront'];
    for (const view of activeViews) {
      if (view === 'storefront') {
        await switchToStorefront(booking);
        await birthDate(page).fill('');
        await agreement(page).uncheck();
      }
      const ui = views(booking, view);

      // 1. Missing pilot DOB (with consent ticked) focuses DOB and announces BIRTHDAY.required.
      await ui.fillPilot(PILOT, false);
      await expect(page.locator('[data-consent-agreement] input[type="checkbox"]').filter({ visible: true })).toHaveCount(1);
      await expect(page.locator('[data-consent-agreement="media"]')).toHaveCount(0);
      await expect(agreement(page)).not.toBeChecked();
      await agreement(page).check();

      await tap(ui.submit(), isMobile);
      await expect(birthDate(page)).toBeFocused();
      await expect(page.getByRole('alert').filter({ hasText: BIRTHDAY.required })).toHaveCount(1);
      await expect(page.locator('[data-birthday-error-region]')).toHaveText(BIRTHDAY.required);
      await expect(birthDate(page)).toHaveAttribute('aria-invalid', 'true');
      await expect(birthDate(page)).toHaveAttribute('aria-required', 'true');
      await expect(birthDate(page)).toHaveAttribute('autocomplete', 'bday');
      await expect(birthDate(page)).toHaveAttribute('dir', 'ltr');
      await expect(birthDate(page)).toHaveAttribute('min', /^\d{4}-\d{2}-\d{2}$/);
      await expect(birthDate(page)).toHaveAttribute('max', /^\d{4}-\d{2}-\d{2}$/);
      expect(checkoutRequests).toHaveLength(0);

      // 2. With DOB filled and consent unchecked, submit focuses consent checkbox and announces CONSENT.rules.error.
      await agreement(page).uncheck();
      await birthDate(page).fill(noDiscountBirthDate());
      await tap(ui.submit(), isMobile);

      await expect(page.getByRole('alert').filter({ hasText: CONSENT.rules.error })).toHaveCount(1);
      await expect(page.locator('[data-consent-agreement="rules"] [data-consent-error]')).toHaveText(CONSENT.rules.error);
      await expect(agreement(page)).toBeFocused();
      await expect(agreement(page)).toHaveAttribute('aria-invalid', 'true');
      await expect(agreement(page)).toHaveAccessibleName(CONSENT.rules.ariaLabel);
      await expect(agreement(page)).toHaveAccessibleDescription(new RegExp(CONSENT.rules.error.slice(0, 20)));
      expect(checkoutRequests).toHaveLength(0);

      // 3. With both DOB and unified confirmation provided, client validation passes to Wix checkout authority.
      await agreement(page).check();
      await tap(ui.submit(), isMobile);
      await expect(
        page.getByRole('alert').filter({ hasText: translations.en.booking.wixBookingAuthorityRequired }).first()
      ).toBeVisible();
      expect(checkoutRequests).toHaveLength(0);
    }
  });

  test('shows the congratulations and takes the birthday discount off the total, in the summary and on the button, for a birthday in the flight month', async ({
    page,
    booking,
    schedule,
    isMobile,
  }) => {
    const { date, slot } = await openPilotStep(booking, schedule, 'wizard');
    const price = slot.dynamicPriceIls;

    const activeViews: readonly PilotStep['view'][] = isMobile ? ['wizard'] : ['wizard', 'storefront'];
    for (const view of activeViews) {
      if (view === 'storefront') await switchToStorefront(booking);
      const ui = views(booking, view);
      await expect(ui.submit()).toHaveText(ilsPattern(price));
      await expect(page.locator('[data-birthday-banner]')).toHaveCount(0);
      const offsetBefore = await offsetInForm(birthDate(page));

      await birthDate(page).fill(sameMonthBirthDate(date));

      await expect(page.locator('[data-birthday-banner]')).toBeVisible();
      await expect(page.locator('[data-birthday-banner]')).toContainText(BIRTHDAY.bannerTitle);
      await expect(page.locator('[data-birthday-discount-line]')).toHaveText(new RegExp(`Birthday discount \\(10%\\)\\D*-\\D*${halfUp10(price)}\\D*`));
      await expect(ui.submit()).toHaveText(ilsPattern(price - halfUp10(price)));
      // The field the visitor is typing in never moves when the banner appears below it.
      expect(await offsetInForm(birthDate(page))).toBeCloseTo(offsetBefore, 0);
      await expect(page.locator('[data-birthday-status-region]')).toHaveAttribute('aria-live', 'polite');

      // A date that does not qualify takes it away again.
      await birthDate(page).fill(noDiscountBirthDate());
      await expect(page.locator('[data-birthday-banner]')).toHaveCount(0);
      await expect(page.locator('[data-birthday-discount-line]')).toHaveCount(0);
      await expect(page.getByText(BIRTHDAY.notEligible)).toBeVisible();
      await expect(ui.submit()).toHaveText(ilsPattern(price));
    }
  });

  test('shows no banner and no reduction on a package that cannot carry the offer (PRO training)', async ({
    page,
    booking,
    schedule,
    isMobile,
  }) => {
    const { date } = await openPilotStep(booking, schedule, 'wizard', {
      query: '?package=airline-interview-prep-90-pro',
      duration: 90,
      noiseFree: true,
    });

    await birthDate(page).fill(sameMonthBirthDate(date));

    const activeViews: readonly PilotStep['view'][] = isMobile ? ['wizard'] : ['wizard', 'storefront'];
    for (const view of activeViews) {
      if (view === 'storefront') await switchToStorefront(booking);
      await expect(page.getByText('The birthday discount does not apply to this booking.')).toBeVisible();
      await expect(page.locator('[data-birthday-banner]')).toHaveCount(0);
      await expect(page.locator('[data-birthday-discount-line]')).toHaveCount(0);
      await expect(views(booking, view).submit()).toHaveText(ilsPattern(PRO_90_PRICE_ILS));
    }
  });

  test('promises no price reduction while Wix Bookings is the checkout authority', async ({
    page,
    booking,
    schedule,
    isMobile,
  }) => {
    await mockWixAuthoritativeSlots(page);
    const { date } = await openPilotStep(booking, schedule, 'wizard');
    await expect(birthDate(page)).toBeVisible();
    await expect(page.locator('[data-birthday-field]')).toHaveAttribute('data-birthday-mode', 'wix');
    // The honest notice is there from the start, so nothing appears or disappears with the date.
    await expect(page.getByText(/cannot be applied automatically in this checkout/)).toBeVisible();

    await birthDate(page).fill(sameMonthBirthDate(date));

    const activeViews: readonly PilotStep['view'][] = isMobile ? ['wizard'] : ['wizard', 'storefront'];
    for (const view of activeViews) {
      if (view === 'storefront') await switchToStorefront(booking);
      await expect(page.locator('[data-birthday-banner]')).toHaveCount(0);
      await expect(page.locator('[data-birthday-discount-line]')).toHaveCount(0);
      await expect(page.getByText(/cannot be applied automatically in this checkout/)).toBeVisible();
    }
  });
});

test.describe('the unified checkout consent in checkout', () => {
  test('links rules, cancellation & refund policy and privacy policy in a new tab while keeping the booking draft (no media-release bundling)', async ({
    page,
    booking,
    schedule,
  }) => {
    await openPilotStep(booking, schedule, 'wizard');
    const ui = booking.wizard;
    await ui.fillPilot(PILOT, false);

    // Exactly one mandatory confirmation checkbox; optional Chapter 15 media release is separate & unchecked.
    await expect(page.locator('[data-consent-agreement]')).toHaveCount(1);
    await expect(page.locator('[data-consent-agreement="media"]')).toHaveCount(0);
    const optionalMedia = page.locator('[data-consent-optional="media-release"]');
    await expect(optionalMedia).toBeVisible();
    const optionalMediaCheckbox = optionalMedia.locator('input[type="checkbox"]');
    await expect(optionalMediaCheckbox).not.toBeChecked();
    await expect(optionalMediaCheckbox).toHaveAttribute('aria-required', 'false');
    await optionalMedia.locator('[data-media-release-toggle]').click();
    await expect(optionalMedia.locator('[data-media-release-fulltext]')).toBeVisible();
    await expect(optionalMedia.locator('[data-media-release-link]')).toHaveAttribute('href', '/rules#media-release');
    const rules = page.locator('[data-consent-agreement="rules"]');
    const rulesDetails = rules.locator('details');
    await expect(rulesDetails).not.toHaveAttribute('open');
    await rulesDetails.locator('summary').click();
    await expect(rulesDetails).toHaveAttribute('open');
    await expect(rules).toContainText(CONSENT.rules.summary);

    // All three links open in a new tab in order; the draft stays where it is; media release is not bundled.
    for (const [key, href] of [
      ['rules', '/rules'],
      ['refunds', '/rules#changes'],
      ['privacy', '/privacy-policy'],
    ] as const) {
      const link = rules.locator(`[data-consent-link="${key}"]`);
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/);
    }
    await expect(rules.locator('[data-consent-link="media"]')).toHaveCount(0);
    const [popup] = await Promise.all([page.waitForEvent('popup'), rules.locator('[data-consent-link="refunds"]').click()]);
    await popup.waitForLoadState('domcontentloaded');
    expect(new URL(popup.url()).pathname).toBe('/rules');
    await popup.close();
    await expect(ui.pilotName()).toHaveValue(PILOT.name);
    await expect(ui.pilotEmail()).toHaveValue(PILOT.email);
  });
});

test.describe('a Wix flight-track redemption (/book?subscription=wix)', () => {
  test('still requires the checkout confirmation and the birth date, and says the date is not stored', async ({
    page,
    booking,
    schedule,
    isMobile,
  }) => {
    await openPilotStep(booking, schedule, 'wizard', { query: '?package=captains-command-60&subscription=wix', noiseFree: true });
    const checkoutRequests = recordRequests(page, '/api/checkout');
    await expect(page.locator('[data-birthday-field]')).toHaveAttribute('data-birthday-mode', 'subscription');
    await expect(page.locator('[data-birthday-field]')).toContainText(CHECKOUT_EXTRAS_COPY.en.birthdayNotStored);

    // A redemption's button carries the Wix call to action, not the payment label.
    await tap(page.locator('form button[type="submit"]').filter({ visible: true }), isMobile);

    await expect(birthDate(page)).toBeFocused();
    await expect(page.getByRole('alert').filter({ hasText: BIRTHDAY.required })).toHaveCount(1);
    await expect(page.locator('[data-consent-agreement="rules"] [data-consent-error]')).toHaveText(CONSENT.rules.error);
    await expect(page.locator('[data-consent-agreement="media"]')).toHaveCount(0);
    // A redemption goes to Wix, never to the local checkout, and never earns the birthday discount.
    expect(checkoutRequests).toHaveLength(0);
    await birthDate(page).fill(sameMonthBirthDate((await schedule.findOpenSlot({ duration: 60 })).date));
    await expect(page.locator('[data-birthday-banner]')).toHaveCount(0);
    await expect(page.locator('[data-birthday-discount-line]')).toHaveCount(0);
  });
});
