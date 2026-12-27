import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { addDaysToYmd } from '../../lib/utils';
import { completeBookingExtras, type CompleteExtrasOptions } from './booking-extras';

/** Shared anchor inside the week preceding Israel's October 2026 DST fallback. */
export const DST_WEEK_ANCHOR = new Date('2026-10-20T12:00:00+03:00');
export const NEW_YORK_TZ = 'America/New_York';

/** Error returned by production checkout while card payments are disabled. */
export const PAYMENTS_UNAVAILABLE_MESSAGE = 'Online payments are temporarily unavailable. Please contact us to book.';

export interface PilotDetails {
  name: string;
  email: string;
  phone: string;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const noonUtc = (isoDate: string) => new Date(`${isoDate}T12:00:00Z`);

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const addDays = addDaysToYmd;

/** Calendar date (YYYY-MM-DD) in Israel time, shifted by `offsetDays`. */
export function israelDate(offsetDays = 0, from = new Date()): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(from);
  return offsetDays === 0 ? today : addDaysToYmd(today, offsetDays);
}

export function weekdayOf(isoDate: string): number {
  return noonUtc(isoDate).getUTCDay();
}

/** First date strictly after `isoDate` that falls on `weekday` (0 = Sunday). */
export function nextWeekdayAfter(isoDate: string, weekday: number): string {
  const offset = (weekday - weekdayOf(isoDate) + 7) % 7 || 7;
  return addDaysToYmd(isoDate, offset);
}

/** Accessible name of a calendar ribbon button, e.g. "Sat 31 Oct". */
export function ribbonLabel(isoDate: string): string {
  const date = noonUtc(isoDate);
  return `${DAY_NAMES[date.getUTCDay()]} ${date.getUTCDate()} ${MONTH_NAMES[date.getUTCMonth()]}`;
}

/** Matches lib/utils formatDate output (en-GB), e.g. "Sat, 31 Oct 2026". */
export function displayDatePattern(isoDate: string): RegExp {
  const date = noonUtc(isoDate);
  return new RegExp(
    `${DAY_NAMES[date.getUTCDay()]},?\\s+${date.getUTCDate()}\\s+${MONTH_NAMES[date.getUTCMonth()]}\\s+${date.getUTCFullYear()}`
  );
}

/** Matches a shekel amount as rendered by formatCurrency (he-IL), e.g. "‏1,250 ‏₪". */
export function ilsPattern(amount: number): RegExp {
  return new RegExp(`(?<![\\d,])${escapeRegExp(amount.toLocaleString('en-US'))}[^\\d]{0,4}₪`);
}

/** Adds minutes to an HH:mm time, matching the scheduler's arithmetic. */
export function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(':').map(Number);
  const total = hours * 60 + mins + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export const stripDayButton = (page: Page, isoDate: string): Locator => page.locator(`[data-calendar-date="${isoDate}"]`);
export const wizardToggle = (page: Page): Locator => page.getByTestId('booking-mode-guided');
export const checkoutButton = (page: Page): Locator => page.getByTestId('booking-checkout-submit');

/** Selects the optional desktop-only Express Shop after the guided default has hydrated. */
export async function openStorefrontView(page: Page): Promise<void> {
  const storefront = page.getByTestId('booking-mode-express');
  await expect(storefront).toBeVisible();
  await storefront.click();
  await expect(page.locator('#storefront-buy-box')).toBeVisible();
}

/**
 * Pages the week ribbon (or month calendar fallback) until `isoDate` is rendered and visible.
 * Supports either an explicit locator (e.g. role-based ribbon label) or `[data-calendar-date]`.
 */
export async function revealCalendarDate(
  page: Page,
  isoDate: string,
  options: { locator?: Locator; maxSteps?: number; graceMs?: number } = {}
): Promise<Locator> {
  const { maxSteps = 24, graceMs = 0 } = options;
  const target = options.locator ?? stripDayButton(page, isoDate);
  if (graceMs > 0) await page.locator('[data-calendar-date]').first().waitFor({ state: 'attached' });
  const rendered: string[] = [];

  for (let step = 0; step < maxSteps; step += 1) {
    const visible =
      graceMs > 0
        ? await target
            .first()
            .waitFor({ state: 'attached', timeout: graceMs })
            .then(() => true, () => false)
        : await target.isVisible();
    if (visible) return target;

    const shown = await page
      .locator('[data-calendar-date]:visible')
      .evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-calendar-date') ?? '').filter(Boolean).sort());
    rendered.push(`${shown[0]}..${shown[shown.length - 1]} (${shown.length})`);
    const forward = shown.length === 0 || isoDate > shown[shown.length - 1]!;
    const weekControl = page
      .locator(forward ? '[data-calendar-next-week]' : '[data-calendar-previous-week]')
      .filter({ visible: true })
      .first();
    const monthControl = page
      .locator(forward ? '[data-calendar-next-month]' : '[data-calendar-previous-month]')
      .filter({ visible: true })
      .first();
    if (await weekControl.count()) await weekControl.click();
    else await monthControl.click();
  }

  await expect(target, `calendar should render ${isoDate}; showed ${rendered.join(' → ')}`).toBeVisible();
  return target;
}

export function waitForSlotsResponse(
  page: Page,
  query: { date?: string; duration?: number } = {}
): Promise<Response> {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === '/api/slots' &&
      (query.date === undefined || url.searchParams.get('date') === query.date) &&
      (query.duration === undefined || url.searchParams.get('duration') === String(query.duration))
    );
  });
}

const DEFAULT_PILOT: PilotDetails = {
  name: 'Resilience Pilot',
  email: 'resilience.pilot@example.test',
  phone: '+972501234567',
};

/** Fills the pilot's contact details and, unless `extras` is false, the mandatory birth date and checkout confirmation. */
export async function fillPilotDetails(
  page: Page,
  details: PilotDetails = DEFAULT_PILOT,
  extras: CompleteExtrasOptions | false = {}
): Promise<void> {
  await page.getByTestId('booking-pilot-name').fill(details.name);
  await page.getByTestId('booking-pilot-email').fill(details.email);
  await page.getByTestId('booking-pilot-phone').fill(details.phone);
  if (extras) await completeBookingExtras(page, extras);
}

/** Shared step-3 / buy-box form controls for both Guided Wizard and Express Shop views. */
export class BookingFormControls {
  constructor(readonly page: Page) {}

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

  submit(): Locator {
    return checkoutButton(this.page);
  }

  async fillPilot(details: PilotDetails, extras: CompleteExtrasOptions | false = {}): Promise<void> {
    await fillPilotDetails(this.page, details, extras);
  }
}
