/**
 * Shared Playwright launch, page-open, calendar, and pacing/slot-retry helpers for
 * `scripts/booking-qa/*`. Playwright is imported dynamically so pure-Node runners
 * like `sweep.mjs` can import `fetchSlotsWithRetry` outside the Docker image.
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { STAGING_ORIGIN as BASE, toHm } from './oracle.mjs';

export async function launchQaBrowser() {
  const { chromium } = await import('/work/node_modules/playwright/index.mjs');
  return chromium.launch();
}

export async function openQaPage(
  browser,
  {
    url,
    viewport = { width: 1280, height: 900 },
    locale,
    timezoneId = 'Asia/Jerusalem',
    timeout = 30_000,
    waitForSlots = false,
    dismissBanner = false,
    bannerPattern = /got it|necessary|reject|essential/i,
    onResponse,
  } = {}
) {
  const context = await browser.newContext({ viewport, timezoneId, ...(locale ? { locale } : {}) });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('simdream_lang', 'en');
    } catch {
      /* storage unavailable */
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(timeout);
  if (onResponse) page.on('response', onResponse);
  if (url) {
    await page.goto(url.startsWith('http') ? url : `${BASE}${url}`, { waitUntil: 'domcontentloaded' });
    if (waitForSlots) {
      await page.locator('[data-slots-state="ready"]').first().waitFor({ state: 'attached', timeout: 40_000 });
    }
    if (dismissBanner) {
      const banner = page.getByRole('button', { name: bannerPattern }).first();
      if (await banner.isVisible().catch(() => false)) await banner.click();
    }
  }
  return { context, page };
}

export async function pickQaCalendarDate(page, date, { maxWeeks = 8, waitMs = 500, awaitSlots = false } = {}) {
  const day = page.locator(`[data-calendar-date="${date}"]:visible`).first();
  for (let w = 0; w < maxWeeks && !(await day.count()); w += 1) {
    await page.locator('[data-calendar-next-week]:visible').first().click();
    await sleep(waitMs);
  }
  if (!awaitSlots) {
    await day.click();
    return day;
  }
  if ((await day.getAttribute('aria-pressed')) !== 'true') {
    const resp = page.waitForResponse(
      (r) => r.url().includes('/api/slots') && r.url().includes(`date=${date}`),
      { timeout: 40_000 }
    );
    await day.click();
    await resp;
  }
  await page.locator('[data-slots-state="ready"]').first().waitFor({ state: 'attached', timeout: 40_000 });
  return day;
}

export async function fillQaPilotDetails(page, contact, birthDate) {
  await page.locator('input[name="pilotName"]:visible').first().fill(contact.name);
  await page.locator('input[name="pilotEmail"]:visible').first().fill(contact.email);
  await page.locator('input[name="pilotPhone"]:visible').first().fill(contact.phone);
  await page.locator('input[name="pilotBirthDate"]:visible').first().fill(birthDate);
  await page.locator('input[id$="-consent-rules"]:visible').first().check();
}

/**
 * Fetches `/api/slots` with bounded retries, honouring `Retry-After` headers.
 * Returns the final entry plus any failure HTTP statuses observed along the way.
 */
export async function fetchSlotsWithRetry(
  url,
  { attempts = 3, initialDelayMs = 0, successDelayMs = 0, onAttempt, previousFailures = [] } = {}
) {
  let entry = { status: 'ERR', at: new Date().toISOString(), attempt: 0, failures: [...previousFailures] };
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (initialDelayMs > 0) await sleep(initialDelayMs);
    let response;
    let body = '';
    try {
      response = await fetch(url);
      body = await response.text();
    } catch {
      entry = { status: 'ERR', at: new Date().toISOString(), attempt, failures: entry.failures };
      if (onAttempt) onAttempt(entry);
      await sleep(20_000);
      continue;
    }
    const status = Number(response.status);
    entry = {
      status,
      at: new Date().toISOString(),
      attempt,
      failures: [...entry.failures, ...(status === 200 ? [] : [status])],
    };
    if (status === 200) {
      const json = JSON.parse(body);
      const raw = Array.isArray(json) ? json : json.slots;
      const open = Array.isArray(raw) ? raw.filter((slot) => slot && slot.available === true) : [];
      entry.starts = open.map((slot) => toHm(slot.startTime)).filter(Boolean);
      entry.ends = open.map((slot) => toHm(slot.endTime)).filter(Boolean);
    }
    if (onAttempt) onAttempt(entry);
    const retryAfter = Number(response.headers.get('retry-after') || 0);
    const waitMs =
      status === 200
        ? successDelayMs
        : Math.max((Number.isFinite(retryAfter) ? retryAfter : 0) * 1000, 30_000 * attempt);
    if (waitMs > 0) await sleep(waitMs);
    if (status === 200) break;
  }
  return entry;
}
