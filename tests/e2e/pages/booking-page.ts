import type { Locator, Page, Response } from '@playwright/test';
import { expect } from '../../support/e2e';
import { displayDatePattern, escapeRegExp, ribbonLabel } from './format';
import { completeBookingExtras, type CompleteExtrasOptions } from '../../support/booking-extras';
import { waitUntilInteractive } from './hydration';

export const PAYMENTS_UNAVAILABLE = 'Online payments are temporarily unavailable. Please contact us to book.';

export interface PilotDetails {
  name: string;
  email: string;
  phone: string;
}

/** Shared /book controls: view switcher, localized calendar, page-level alerts. */
export class BookingPage {
  readonly wizard: WizardView;
  readonly storefront: StorefrontView;

  constructor(readonly page: Page) {
    this.wizard = new WizardView(page);
    this.storefront = new StorefrontView(page);
  }

  async goto(query = ''): Promise<void> {
    await this.page.goto(`/book${query}`);
    await waitUntilInteractive(this.page.getByTestId('booking-mode-guided'));
    // `/book` reports its own availability state (`data-slots-state`: idle → loading → ready or
    // failed). Waiting for network quiet, or for one particular /api/slots response, was
    // nondeterministic under parallel journeys: the page aborts and retries its own fetches
    // (E2E-14), so the response a listener saw was not always the one the page kept.
    await expect(this.page.locator('[data-slots-state]').filter({ visible: true }).first()).toHaveAttribute('data-slots-state', /^(ready|failed)$/, {
      timeout: 30_000,
    });

    // The product defaults to the guided wizard. Existing desktop storefront journeys
    // use this page object as an explicit test fixture, so select the optional desktop
    // view after the default has rendered. Phones never expose Express Shop.
    if ((this.page.viewportSize()?.width ?? 0) >= 640) {
      await this.page.getByTestId('booking-mode-express').click();
      await expect(this.page.locator('#storefront-buy-box')).toBeVisible();
    }
  }

  async openWizard(): Promise<WizardView> {
    await this.page.getByTestId('booking-mode-guided').click();
    await expect(this.wizard.progressStep('DATE & SLOT')).toBeVisible();
    return this.wizard;
  }

  /** A calendar day. Dates remain unique through the October DST boundary (E2E-6). */
  dateButton(isoDate: string): Locator {
    return this.page.getByRole('button', { name: ribbonLabel(isoDate), exact: true });
  }

  /**
   * Selects a ribbon day and waits for its slots, so a journey never acts on
   * the previous day's slot buttons while the new list is loading.
   */
  async selectDate(isoDate: string, how: 'click' | 'tap' = 'click'): Promise<void> {
    await this.revealDate(isoDate);
    // The week-range heading also contains some non-selected dates, so only the day button's
    // pressed state tells us whether there is nothing to do. The target must be
    // revealed first: a later week is not in the DOM until its pager runs.
    if ((await this.dateButton(isoDate).getAttribute('aria-pressed')) === 'true') return;
    const loaded = this.slotsResponse({ date: isoDate });
    await (how === 'tap' ? this.dateButton(isoDate).tap() : this.dateButton(isoDate).click());
    await loaded;
  }

  /**
   * Pages the default week ribbon until it shows `isoDate`. If a test has explicitly opened the
   * month calendar, falls back to that view's month controls instead.
   */
  async revealDate(isoDate: string): Promise<void> {
    const day = this.dateButton(isoDate);
    for (let step = 0; step < 24 && !(await day.isVisible()); step += 1) {
      const shown = await this.page
        .locator('[data-calendar-date]:visible')
        .evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-calendar-date') ?? '').sort());
      const forward = shown.length === 0 || isoDate > shown[shown.length - 1];
      const weekControl = this.page
        .locator(forward ? '[data-calendar-next-week]' : '[data-calendar-previous-week]')
        .filter({ visible: true })
        .first();
      const monthControl = this.page
        .locator(forward ? '[data-calendar-next-month]' : '[data-calendar-previous-month]')
        .filter({ visible: true })
        .first();
      if (await weekControl.count()) {
        await weekControl.click();
      } else {
        await monthControl.click();
      }
    }
    await expect(day).toBeVisible();
  }

  slotsResponse(query: { date?: string; duration?: number }): Promise<Response> {
    return this.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === '/api/slots' &&
        (query.date === undefined || url.searchParams.get('date') === query.date) &&
        (query.duration === undefined || url.searchParams.get('duration') === String(query.duration))
      );
    });
  }

  /** Booking feedback is announced as an alert (Next's empty route announcer is also an alert). */
  alert(text: string | RegExp): Locator {
    return this.page.getByRole('alert').filter({ hasText: text });
  }
}

/** Guided 3-step wizard (2 steps for noise-free packages). */
export class WizardView {
  constructor(readonly page: Page) {}

  progressStep(label: string): Locator {
    return this.page.getByRole('button', { name: new RegExp(`^\\d\\. ${escapeRegExp(label)}$`) });
  }

  progressSteps(): Locator {
    return this.page.getByRole('button', { name: /^\d\. [A-Z& -]+$/ });
  }

  durationPill(minutes: number): Locator {
    return this.page.locator(`[data-booking-duration="${minutes}"]`);
  }

  /** Picks a flight duration and waits for that duration's slots. */
  async chooseDuration(minutes: number): Promise<void> {
    const loaded = this.page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/slots' &&
        new URL(response.url()).searchParams.get('duration') === String(minutes)
    );
    await this.durationPill(minutes).click();
    await loaded;
  }

  slot(startTime: string): Locator {
    return this.page.getByRole('button', { name: new RegExp(`^(Best Match )?${startTime} `) });
  }

  departureHeading(isoDate: string): Locator {
    return this.page.getByRole('heading', { level: 2, name: /Select Departure Time/ }).filter({
      hasText: displayDatePattern(isoDate),
    });
  }

  /** The sticky confirmation bar that carries the step's Continue button. */
  actionBar(): Locator {
    return this.page
      .locator('div.sticky')
      .filter({ has: this.page.getByRole('button', { name: /^Continue to / }) });
  }

  continueToAddons(): Locator {
    return this.page.getByRole('button', { name: 'Continue to Add-ons' });
  }

  continueToPilot(): Locator {
    return this.page.getByRole('button', { name: 'Continue to Pilot Details' });
  }

  /** Add-on cards are clickable panels; clicking the add-on name toggles it. */
  addonCard(name: string): Locator {
    return this.page.getByText(name, { exact: true });
  }

  // Step 3 fields are anchored on stable data-testid hooks (accessible labels are verified separately).
  pilotName(): Locator {
    return this.page.getByTestId('booking-pilot-name');
  }

  pilotEmail(): Locator {
    return this.page.getByTestId('booking-pilot-email');
  }

  pilotPhone(): Locator {
    return this.page.getByTestId('booking-pilot-phone');
  }

  pilotDob(): Locator {
    return this.page.getByTestId('booking-pilot-dob');
  }

  promoInput(): Locator {
    return this.page.getByTestId('booking-promo-input');
  }

  promoApply(): Locator {
    return this.page.getByTestId('booking-promo-apply');
  }

  nextDay(): Locator {
    return this.page.getByTestId('booking-next-day');
  }

  experienceLevel(): Locator {
    return this.page.getByRole('combobox');
  }

  submit(): Locator {
    return this.page.getByTestId('booking-checkout-submit');
  }

  /** Fills the pilot's contact details and, unless `extras` is false, the mandatory birth date and both confirmations. */
  async fillPilot(details: PilotDetails, extras: CompleteExtrasOptions | false = {}): Promise<void> {
    await this.pilotName().fill(details.name);
    await this.pilotEmail().fill(details.email);
    await this.pilotPhone().fill(details.phone);
    if (extras) await completeBookingExtras(this.page, extras);
  }
}

/** Default one-page "Express Shop" storefront with its sticky buy box. */
export class StorefrontView {
  constructor(readonly page: Page) {}

  packageCard(minutes: number): Locator {
    return this.page.locator(`[data-booking-package-card="${minutes}"]`);
  }

  slot(startTime: string): Locator {
    return this.page.getByRole('button', { name: new RegExp(`\\b${startTime}\\b.*(Up to|Booked)`) });
  }

  departureSlotsLabel(isoDate: string): Locator {
    return this.page.getByText(new RegExp(`Departure Slots for ${displayDatePattern(isoDate).source}:`));
  }

  addToFlight(addonName: string): Locator {
    return this.page
      .locator('div')
      .filter({ has: this.page.getByRole('heading', { level: 3, name: addonName, exact: true }) })
      .filter({ has: this.page.getByRole('button', { name: /Add(ed)? to Flight/ }) })
      .last()
      .getByRole('button', { name: /Add(ed)? to Flight/ });
  }

  removeAddon(addonName: string): Locator {
    return this.page.locator('#storefront-buy-box').getByRole('button', { name: `Remove ${addonName}`, exact: true });
  }

  pilotName(): Locator {
    return this.page.getByTestId('booking-pilot-name');
  }

  pilotEmail(): Locator {
    return this.page.getByTestId('booking-pilot-email');
  }

  pilotPhone(): Locator {
    return this.page.getByTestId('booking-pilot-phone');
  }

  pilotDob(): Locator {
    return this.page.getByTestId('booking-pilot-dob');
  }

  promoInput(): Locator {
    return this.page.getByTestId('booking-promo-input');
  }

  promoApply(): Locator {
    return this.page.getByTestId('booking-promo-apply');
  }

  nextDay(): Locator {
    return this.page.getByTestId('booking-next-day');
  }

  experience(label: 'First-Timer' | 'Sim Enthusiast' | 'Student Pilot' | 'Licensed Pilot'): Locator {
    return this.page.getByRole('radio', { name: label });
  }

  submit(): Locator {
    return this.page.getByTestId('booking-checkout-submit');
  }

  /** Fills the pilot's contact details and, unless `extras` is false, the mandatory birth date and both confirmations. */
  async fillPilot(details: PilotDetails, extras: CompleteExtrasOptions | false = {}): Promise<void> {
    await this.pilotName().fill(details.name);
    await this.pilotEmail().fill(details.email);
    await this.pilotPhone().fill(details.phone);
    if (extras) await completeBookingExtras(this.page, extras);
  }
}
