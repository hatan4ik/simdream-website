import type { Locator, Page } from '@playwright/test';
import type { Language } from '@/lib/i18n/translations';
import { localizeInternalHref } from '@/lib/i18n/locale-routing';
import { expect } from '../fixtures';
import { israelDate, revealCalendarDate, waitForSlotsResponse } from '../../support/booking-harness';
import { preferLanguage } from '../../support/e2e';
import type { ScheduleApi } from './schedule-api';

/** Same ribbon window as `ScheduleApi.findOpenSlot`: not tomorrow (preselected), nothing past the week strip. */
const FIRST_DAY_OFFSET = 2;
const LAST_DAY_OFFSET = 12;

export async function findMultiAddonDay(
  schedule: ScheduleApi,
  minWindowMinutes = 120
): Promise<{ date: string; startTimes: string[] }> {
  // Two time-adding add-ons upgrade the 60m flight to the 120m tier, and the calendar then switches to the 120m grid
  // (lib/scheduler/mission-upgrade-promo.ts). A day whose 120m grid is full (for example a demo-seeded Tuesday with a
  // 165m hole that is not on the 150m cadence) disables those add-ons by design, so the day must offer both grids.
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

export async function openLocalizedBook(page: Page, lang: Language, query = ''): Promise<void> {
  await preferLanguage(page, lang);
  const path = localizeInternalHref(`/book${query}`, lang);
  await page.goto(path);
  await expect(page.locator('[data-slots-state]').filter({ visible: true }).first()).toHaveAttribute(
    'data-slots-state',
    /^(ready|failed)$/,
    { timeout: 30_000 }
  );
}

export async function clickCalendarDateAndWait(page: Page, isoDate: string): Promise<void> {
  const dateBtn = await revealCalendarDate(page, isoDate, {
    locator: page.locator(`[data-calendar-date="${isoDate}"]:visible`).first(),
    maxSteps: 12,
  });
  if ((await dateBtn.getAttribute('aria-pressed')) === 'true') return;
  const loaded = waitForSlotsResponse(page, { date: isoDate });
  await dateBtn.click();
  expect((await loaded).status()).toBe(200);
}

export function slotButtonByTime(page: Page, startTime: string): Locator {
  return page
    .locator('[data-slots-state="ready"] button:not([data-booking-package-card])', { has: page.locator(`[dir="ltr"]:text-is("${startTime}")`) })
    .first();
}
