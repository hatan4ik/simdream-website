import type { Locator, Page, Response } from '@playwright/test';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import type { Language } from '@/lib/i18n/translations';
import {
  BookingFormControls,
  PAYMENTS_UNAVAILABLE_MESSAGE,
  displayDatePattern,
  escapeRegExp,
  israelDate,
  openStorefrontView,
  revealCalendarDate,
  ribbonLabel,
  waitForSlotsResponse,
  type PilotDetails,
} from '../../support/booking-harness';
import { expect, preferLanguage } from '../../support/e2e';
import { waitUntilInteractive } from './hydration';
import type { ScheduleApi } from './schedule-api';

/** Same ribbon window as `ScheduleApi.findOpenSlot`: not tomorrow (preselected), nothing past the week strip. */
const FIRST_DAY_OFFSET = 2;
const LAST_DAY_OFFSET = 12;

/** Finds a day inside the date ribbon offering both a 60m slot (`>= minWindowMinutes`) and a 120m slot. */
export async function findMultiAddonDay(
  schedule: ScheduleApi,
  minWindowMinutes = 120
): Promise<{ date: string; startTimes: string[] }> {
  for (let offset = FIRST_DAY_OFFSET; offset <= LAST_DAY_OFFSET; offset++) {
    const date = israelDate(offset);
    const startTimes = (await schedule.day(date, 60)).slots
      .filter((slot) => slot.available && (slot.maxAvailableMinutes ?? 0) >= minWindowMinutes)
      .map((slot) => slot.startTime);
    if (startTimes.length === 0) continue;
    const upgraded = (await schedule.day(date, 120)).slots.filter((slot) => slot.available);
    if (upgraded.length > 0) return { date, startTimes };
  }
  throw new Error(`No day inside the date ribbon offers both a 60m slot with a ${minWindowMinutes}m window and a 120m slot.`);
}

export const PAYMENTS_UNAVAILABLE = PAYMENTS_UNAVAILABLE_MESSAGE;
export type { PilotDetails };

export interface OpenWizardOptions {
  query?: string;
  date?: string;
  duration?: number;
  slotTime?: string;
  noiseFree?: boolean;
  skipGoto?: boolean;
}

/** Shared /book controls: view switcher, localized calendar, page-level alerts. */
export class BookingPage {
  readonly wizard: WizardView;
  readonly storefront: StorefrontView;

  constructor(readonly page: Page) {
    this.wizard = new WizardView(page);
    this.storefront = new StorefrontView(page);
  }

  async goto(query = '', options: { view?: 'wizard' | 'storefront' } = {}): Promise<void> {
    await this.page.goto(`/book${query}`);
    await waitUntilInteractive(this.page.getByTestId('booking-mode-guided'));
    await expect(this.page.locator('[data-slots-state]').filter({ visible: true }).first()).toHaveAttribute(
      'data-slots-state',
      /^(ready|failed)$/,
      { timeout: 30_000 }
    );
    if ((options.view ?? 'storefront') === 'storefront' && (this.page.viewportSize()?.width ?? 0) >= 640) {
      await openStorefrontView(this.page);
    }
  }

  async openWizard(): Promise<WizardView> {
    if ((this.page.viewportSize()?.width ?? 0) >= 640) {
      const guided = this.page.getByTestId('booking-mode-guided');
      if ((await guided.getAttribute('aria-pressed')) !== 'true') {
        await guided.click();
      }
    }
    await expect(this.wizard.progressStep('DATE & TIME')).toBeVisible();
    return this.wizard;
  }

  /** Navigates to `/book`, opens the Guided Wizard, optionally selects date/duration/slot, and advances to `step`. */
  async openWizardAtStep(step: 1 | 2 | 3, opts: OpenWizardOptions = {}): Promise<WizardView> {
    if (!opts.skipGoto) await this.goto(opts.query ?? '', { view: 'wizard' });
    const wizard = await this.openWizard();
    if (opts.date) await this.selectDate(opts.date);
    if (opts.duration !== undefined) await wizard.chooseDuration(opts.duration);
    if (opts.slotTime) await wizard.slot(opts.slotTime).click();
    if (step >= 2 && !opts.noiseFree) await wizard.continueToAddons().click();
    if (step === 3) await wizard.continueToPilot().click();
    return wizard;
  }

  dateButton(isoDate: string): Locator {
    return this.page.getByRole('button', { name: ribbonLabel(isoDate), exact: true });
  }

  async selectDate(isoDate: string, how: 'click' | 'tap' = 'click'): Promise<void> {
    await this.revealDate(isoDate);
    if ((await this.dateButton(isoDate).getAttribute('aria-pressed')) === 'true') return;
    const loaded = this.slotsResponse({ date: isoDate });
    await (how === 'tap' ? this.dateButton(isoDate).tap() : this.dateButton(isoDate).click());
    await loaded;
  }

  async revealDate(isoDate: string): Promise<void> {
    await revealCalendarDate(this.page, isoDate, { locator: this.dateButton(isoDate) });
  }

  slotsResponse(query: { date?: string; duration?: number }): Promise<Response> {
    return waitForSlotsResponse(this.page, query);
  }

  async openLocalized(lang: Language, query = ''): Promise<void> {
    await preferLanguage(this.page, lang);
    await this.page.goto(localizeInternalHref(`/book${query}`, lang));
    await expect(this.page.locator('[data-slots-state]').filter({ visible: true }).first()).toHaveAttribute(
      'data-slots-state',
      /^(ready|failed)$/,
      { timeout: 30_000 }
    );
  }

  async selectCalendarDateAndWait(isoDate: string): Promise<void> {
    const dateBtn = await revealCalendarDate(this.page, isoDate, {
      locator: this.page.locator(`[data-calendar-date="${isoDate}"]:visible`).first(),
      maxSteps: 12,
    });
    if ((await dateBtn.getAttribute('aria-pressed')) === 'true') return;
    const loaded = waitForSlotsResponse(this.page, { date: isoDate });
    await dateBtn.click();
    expect((await loaded).status()).toBe(200);
  }

  slotButtonByTime(startTime: string): Locator {
    return this.page
      .locator('[data-slots-state="ready"] button:not([data-booking-package-card])', {
        has: this.page.locator(`[dir="ltr"]:text-is("${startTime}")`),
      })
      .first();
  }

  alert(text: string | RegExp): Locator {
    return this.page.getByRole('alert').filter({ hasText: text });
  }
}

class WizardView extends BookingFormControls {
  progressStep(label: string): Locator {
    return this.page.getByRole('button', { name: new RegExp(`^\\d\\. ${escapeRegExp(label)}$`) });
  }

  progressSteps(): Locator {
    return this.page.getByRole('button', { name: /^\d\. [A-Z& -]+$/ });
  }

  durationPill(minutes: number): Locator {
    return this.page.locator(`[data-booking-duration="${minutes}"]`);
  }

  async chooseDuration(minutes: number): Promise<void> {
    const loaded = waitForSlotsResponse(this.page, { duration: minutes });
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

  addonCard(name: string): Locator {
    return this.page.getByText(name, { exact: true });
  }
}

class StorefrontView extends BookingFormControls {
  packageCard(minutes: number): Locator {
    return this.page.locator(`[data-booking-package-card="${minutes}"]`);
  }

  slot(startTime: string): Locator {
    return this.page
      .locator('[data-slots-state="ready"] button:not([data-booking-package-card])')
      .filter({ has: this.page.locator(`[dir="ltr"]:text-is("${startTime}")`) });
  }

  departureSlotsLabel(isoDate: string): Locator {
    return this.page.getByText(new RegExp(`Departure Times for ${displayDatePattern(isoDate).source}:`));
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
}
