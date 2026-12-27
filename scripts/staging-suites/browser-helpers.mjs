/**
 * Shared Playwright booking, add-on, sticky-chrome, and case-runner helpers
 * used across all staging purchase verification suites.
 */
import { STAGING_ORIGIN, addDaysYmd, attachStaticAssetCache, createStaticAssetCache, israelTodayYmd, nextWeekdayYmd, openStagingPage, sleep } from './shared.mjs';

const sharedStaticAssetCache = createStaticAssetCache();

export const NEXT_SUN = nextWeekdayYmd(0);
export const NEXT_FRI = nextWeekdayYmd(5);
export const NEXT_SAT = nextWeekdayYmd(6);
export const DAY_PLUS_1 = addDaysYmd(israelTodayYmd(), 1);
export const DAY_PLUS_2 = addDaysYmd(israelTodayYmd(), 2);

export const ADDON_COLD = 'Boeing 737 Cold & Dark Cockpit Startup';
export const ADDON_EU = 'Classical EU Hubs Trio — London Heathrow (EGLL), Paris CDG (LFPG) & Amsterdam (EHAM)';
export const ADDON_MED = 'Mediterranean Islands & Riviera Trio — Corfu (LGKR), Skiathos (LGSK) & Nice (LFMN)';
export const ADDON_OBS = 'Extra Cockpit Jumpseat Passenger';

const KNOWN_WIX_ISRAEL_ALERT = 'בסניף ישראל לא מקבלים תשלומים אונליין';

export function birthdayMatchingMonthYmd(bookingDateYmd) {
  return `2000-${bookingDateYmd.slice(5, 7)}-11`;
}

export async function assertClearOfStickyChrome(locator, label) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`No boundingBox for ${label}`);
  const headerBottom = await locator.evaluate(() => {
    const h = document.querySelector('header[data-site-chrome]');
    return h ? h.getBoundingClientRect().bottom : 0;
  });
  const stickyBottomTop = await locator.evaluate(() => {
    const stickies = [...document.querySelectorAll('.sticky')].filter((el) => {
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.position === 'sticky' && parseFloat(s.bottom) >= 0 && el.getBoundingClientRect().top > window.innerHeight * 0.5;
    });
    return stickies.length ? Math.min(...stickies.map((el) => el.getBoundingClientRect().top)) : window.innerHeight;
  });
  const bannerTop = await locator.evaluate(() => {
    const b = document.querySelector('[role="region"][aria-label*="cookie" i], [data-consent-banner]');
    return b ? b.getBoundingClientRect().top : window.innerHeight;
  });
  const limitTop = Math.min(stickyBottomTop, bannerTop);
  if (box.y + box.height <= headerBottom) {
    throw new Error(`${label} obscured under header (boxBottom=${box.y + box.height} <= headerBottom=${headerBottom})`);
  }
  if (box.y >= limitTop) {
    const info = await locator.evaluate(() =>
      [...document.querySelectorAll('.sticky')]
        .filter((e) => getComputedStyle(e).display !== 'none')
        .map((e) => ({ cls: e.className.slice(0, 60), rect: e.getBoundingClientRect() }))
    );
    throw new Error(
      `${label} obscured behind bottom sticky bar (boxTop=${box.y} >= limitTop=${limitTop}, stickies=${JSON.stringify(info)})`
    );
  }
}

export async function waitReady(page, { waitForSlot = true } = {}) {
  await page
    .locator('[data-slots-state="ready"], [data-slots-state="failed"]')
    .first()
    .waitFor({ state: 'attached', timeout: 25_000 });
  if (waitForSlot) {
    const slotBtns = page.locator('[data-slots-state="ready"] button:enabled').filter({ hasText: /\d{2}:\d{2}/ });
    await slotBtns.first().waitFor({ state: 'visible', timeout: 20_000 }).catch(() => null);
  }
}

export async function selectCalendarDate(page, dateStr, { waitForLtrSlot = false } = {}) {
  for (let w = 0; w < 5; w += 1) {
    const btn = page.locator(`[data-calendar-date="${dateStr}"]`);
    if ((await btn.count()) > 0 && (await btn.first().isVisible().catch(() => false))) {
      await btn.first().scrollIntoViewIfNeeded();
      if ((await btn.first().getAttribute('aria-pressed')) !== 'true') {
        const respPromise = page
          .waitForResponse(
            (r) => new URL(r.url()).pathname === '/api/slots' && r.url().includes(`date=${dateStr}`),
            { timeout: 25_000 }
          )
          .catch(() => null);
        await btn.first().click();
        await respPromise;
      }
      await waitReady(page, { waitForSlot: !waitForLtrSlot });
      if (waitForLtrSlot) {
        await page
          .locator('[data-slots-state="ready"] button', {
            has: page.locator('span[dir="ltr"]', { hasText: /^\d{2}:\d{2}$/ }),
          })
          .first()
          .waitFor({ state: 'visible', timeout: 15_000 })
          .catch(() => null);
      }
      return;
    }
    const nextWeek = page.locator('[data-calendar-next-week="true"]:visible').first();
    if (await nextWeek.count()) await nextWeek.click();
    await sleep(500);
  }
  throw new Error(`Date not found in calendar: ${dateStr}`);
}

export async function pickSlot(
  page,
  { hour, hourRegex, index, fromEnd, checkClearance = false, label, readyScoped = false } = {}
) {
  const slotBtns = page.locator(readyScoped ? '[data-slots-state="ready"] button:enabled' : 'button:enabled', {
    has: page.locator('span[dir="ltr"]', { hasText: /^\d{2}:\d{2}$/ }),
  });
  await slotBtns.first().waitFor({ state: 'visible', timeout: 20_000 });
  const count = await slotBtns.count();
  if (count === 0) throw new Error('Zero enabled slot buttons');

  const regex = hourRegex ?? (hour ? new RegExp(`\\b${hour}\\b`) : null);
  let target = null;
  if (regex) {
    const filtered = slotBtns.filter({ hasText: regex });
    if ((await filtered.count()) > 0) target = filtered.first();
  }
  if (!target) {
    const idx = fromEnd ? Math.max(0, count - 1) : Math.min(index ?? 0, count - 1);
    target = slotBtns.nth(idx);
  }
  await target.scrollIntoViewIfNeeded();
  if (checkClearance) await assertClearOfStickyChrome(target, label || 'slot-button');
  await target.click();
  return (await target.innerText()).replace(/\s+/g, ' ').trim();
}

export async function clickPrimaryNext(page) {
  const btns = page.locator('button[data-ui-control="button"][data-button-variant="primary"]:visible');
  await btns.last().click();
}

export async function clickWizardBack(page) {
  const btn = page.locator('button[data-ui-control="button"][data-button-variant="secondary"]:visible').first();
  await btn.click();
}

function normalizeAddonId(id) {
  return id.startsWith('addon-') ? id : `addon-${id}`;
}

export async function toggleWizardAddons(
  page,
  addonIds,
  { checkClearance = false, prefix = '', waitAttached = false, logSkipped = false } = {}
) {
  const toggled = [];
  const skipped = [];
  for (const id of addonIds) {
    const fullId = normalizeAddonId(id);
    const cb = page.locator(`input[id$="-addon-${fullId}"]`);
    if (waitAttached) {
      await cb.waitFor({ state: 'attached', timeout: 10_000 });
    } else if ((await cb.count()) === 0) {
      throw new Error(`Addon checkbox not found: ${id}`);
    }
    await cb.scrollIntoViewIfNeeded();
    if (checkClearance) await assertClearOfStickyChrome(cb, `${prefix}${id}`);
    if (await cb.isDisabled()) {
      skipped.push(id);
      continue;
    }
    await cb.check();
    toggled.push(id);
  }
  if (logSkipped && skipped.length) {
    console.log('  Disabled (exceeds slot window):', JSON.stringify(skipped));
  }
  return toggled;
}

export async function toggleStorefrontAddons(page, addonIds) {
  const added = [];
  for (const id of addonIds) {
    const card = page.locator(`[data-addon-card="${normalizeAddonId(id)}"]`);
    await card.scrollIntoViewIfNeeded();
    const btn = card.locator('button').last();
    if (!(await btn.isDisabled())) {
      await btn.click();
      added.push(id);
    }
  }
  return added;
}

export async function removeStorefrontAddonAt(page, idx = 0) {
  const removeBtns = page.locator('#storefront-buy-box button[aria-label^="Remove "]');
  if ((await removeBtns.count()) > idx) {
    const btn = removeBtns.nth(idx);
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
  }
}

export async function fillPilot(page, { name = 'Nat Nat', email, phone = '0547773074', birthDate = '1990-05-15', notes = '', checkClearance = false, prefix = '', consentOnly = false }) {
  const nameInput = page.locator('input[autocomplete="name"]:visible, input[id$="-pilot-name"]:visible, input[type="text"]:visible').first();
  const emailInput = page.locator('input[type="email"]:visible').first();
  const phoneInput = page.locator('input[type="tel"]:visible').first();

  await nameInput.scrollIntoViewIfNeeded();
  if (checkClearance) await assertClearOfStickyChrome(nameInput, `${prefix}pilot-name`);
  await nameInput.fill(name);

  await emailInput.scrollIntoViewIfNeeded();
  await emailInput.fill(email);

  await phoneInput.scrollIntoViewIfNeeded();
  await phoneInput.fill(phone);

  const dob = page.locator('input[type="date"]:visible').first();
  if (await dob.count()) {
    await dob.scrollIntoViewIfNeeded();
    await dob.fill(birthDate);
  }
  if (notes) {
    const notesEl = page.locator('textarea').first();
    if (await notesEl.count()) await notesEl.fill(notes);
  }

  const cbSelector = consentOnly ? '[data-consent-agreement] input[type="checkbox"]:visible, input[type="checkbox"][aria-required="true"]:visible' : 'input[type="checkbox"]:visible';
  const cbs = page.locator(cbSelector);
  for (let i = 0; i < (await cbs.count()); i += 1) {
    const cb = cbs.nth(i);
    await cb.scrollIntoViewIfNeeded();
    if (checkClearance) await assertClearOfStickyChrome(cb, `${prefix}consent-${i}`);
    if (!(await cb.isChecked())) await cb.check();
  }
}

export async function submitAndWait(page, { timeoutMs = 25_000, settleMs = 1000 } = {}) {
  const startUrl = page.url();
  const submitBtn = page.locator('button[type="submit"][data-ui-control="button"]:visible').last();
  await submitBtn.scrollIntoViewIfNeeded();
  await submitBtn.click();
  await Promise.race([
    page.waitForURL((u) => u.toString() !== startUrl, { timeout: timeoutMs }).catch(() => null),
    page.locator('[role="alert"]').filter({ hasText: /\S+/ }).first().waitFor({ state: 'visible', timeout: timeoutMs }).catch(() => null),
  ]);
  await sleep(settleMs);
}

/** Runs a `/book` staging scenario inside `runBrowserCase` so every case gets `openStagingPage` 429 retries. */
export function runBookingScenario(browser, results, name, { path, baseUrl, viewport, defaultTimeout, expect, captureHttp, showStack }, fn) {
  return runBrowserCase(browser, results, name, async (page, ctx) => { await waitReady(page, { waitForSlot: false }); await fn(page, ctx); }, { baseUrl, path, viewport, defaultTimeout, expect, captureHttp, showStack });
}

/** Runs a `/gifts` voucher checkout scenario inside `runBrowserCase` with `openStagingPage` 429 retries. */
export function runVoucherScenario(
  browser,
  results,
  name,
  { path, baseUrl, viewport, defaultTimeout = 18_000, expect = { type: 'checkout' }, captureHttp = 'api', showStack = false, fill = 'indexed', email = 'nat-voucher@gmail.com', submitOpts }
) {
  return runBrowserCase(
    browser,
    results,
    name,
    async (page) => {
      if (fill === 'form') {
        const inputs = page.locator('form input:visible');
        await inputs.first().waitFor({ state: 'visible', timeout: 15_000 });
        for (const [idx, value] of ['Recipient Test', 'recipient-v@example.com', 'Nat Nat', email, '0547773074'].entries()) {
          await inputs.nth(idx).fill(value);
        }
        await page.locator('input[id$="-consent-rules"]:visible').first().check();
      } else {
        const textInputs = page.locator('input[type="text"]:visible');
        await textInputs.first().waitFor({ state: 'visible', timeout: 15_000 });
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
      }
      await submitAndWait(page, submitOpts);
    },
    { baseUrl, path, viewport, defaultTimeout, expect, captureHttp, showStack }
  );
}

export async function runBrowserCase(
  browser,
  results,
  name,
  fn,
  {
    baseUrl = STAGING_ORIGIN,
    path,
    viewport = { width: 1280, height: 900 },
    defaultTimeout = 18_000,
    expect = { type: 'checkout-id' },
    captureHttp = 'api',
    showStack = false,
  } = {}
) {
  const origin = new URL(baseUrl).origin;
  const context = await browser.newContext({ viewport });
  await attachStaticAssetCache(context, origin, sharedStaticAssetCache);
  const page = await context.newPage();
  page.setDefaultTimeout(defaultTimeout);
  const open = (nextPath, opts) => openStagingPage(origin, page, nextPath, opts);
  const httpFailures = [];
  const consoleErrors = [];
  const cspErrors = [];

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    (/Content Security Policy/i.test(text) ? cspErrors : consoleErrors).push(text);
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

  if (captureHttp !== 'none') {
    page.on('response', async (res) => {
      if (res.status() < 400) return;
      const url = res.url();
      if (captureHttp === 'api' && !url.includes('wixapis') && !url.includes('/api/')) return;
      let body = '';
      try {
        body = (await res.text()).slice(0, 400);
      } catch {}
      httpFailures.push({ method: res.request().method(), status: res.status(), url, body });
    });
  }

  let exception = null;
  try {
    if (path) await open(path);
    await fn(page, { open });
  } catch (err) {
    exception = showStack ? String(err?.stack || err) : String(err?.message || err);
  }

  const finalUrl = page.url();
  const rawAlerts = (await page.locator('[role="alert"]').allTextContents().catch(() => []))
    .map((s) => s.trim())
    .filter(Boolean);
  const alerts = rawAlerts.filter((a) => !a.includes(KNOWN_WIX_ISRAEL_ALERT));

  let ok = false;
  if (expect.type === 'checkout-id') {
    ok = !exception && cspErrors.length === 0 && finalUrl.includes('/checkout?checkoutId=');
  } else if (expect.type === 'checkout') {
    ok = !exception && cspErrors.length === 0 && finalUrl.includes('/checkout');
  } else if (expect.type === 'guard') {
    ok = !exception && !finalUrl.includes('/checkout') && alerts.some((a) => expect.pattern.test(a));
  } else {
    ok = !exception && cspErrors.length === 0;
  }

  const entry = { name, status: ok ? 'PASS' : 'FAIL', finalUrl, alerts, cspErrors, consoleErrors, httpFailures, exception };
  results.push(entry);
  console.log(`\n[${entry.status}] ${name}`);
  console.log('  URL:', finalUrl);
  if (alerts.length) console.log('  Alerts:', JSON.stringify(alerts));
  if (cspErrors.length) console.log('  CSP Errors:', JSON.stringify(cspErrors));
  if (httpFailures.length && !ok) console.log('  HTTP >=400:', JSON.stringify(httpFailures));
  if (consoleErrors.length && !ok) console.log('  Console:', JSON.stringify(consoleErrors.slice(0, 4)));
  if (exception) console.log('  Exception:', exception);
  await context.close();
}

export function printSuiteSummary(title, results) {
  const passed = results.filter((r) => r.status === 'PASS').length;
  console.log(`\n==================== ${title}: ${passed}/${results.length} PASSED ====================`);
  for (const r of results) {
    const suffix = r.exception ? ` | ${r.exception}` : '';
    console.log(`${r.status} | ${r.name} | ${r.finalUrl}${suffix}`);
  }
  return passed === results.length ? 0 : 1;
}
