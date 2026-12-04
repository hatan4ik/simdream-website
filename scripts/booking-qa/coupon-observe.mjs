// Observe only, nothing submitted (the birthday case uses one of the 5 birthday claims per e-mail per hour): coupon on a birthday price (booking page) and coupon under its minimum (30 min flight).
import { chromium } from '/work/node_modules/playwright/index.mjs';
import { readFileSync } from 'node:fs';
const CONTACT = JSON.parse(readFileSync('/secrets/contact.json', 'utf8')); // the one real test contact, never a made-up address
const DATE = process.argv[2]; // usage: coupon-observe.mjs <YYYY-MM-DD, an open weekday>
if (!/^\d{4}-\d\d-\d\d$/.test(DATE || '')) throw new Error('usage: coupon-observe.mjs <YYYY-MM-DD>');
const BASE = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const run = async (label, url, date, birth) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Jerusalem' });
  await context.addInitScript(() => { try { localStorage.setItem('simdream_lang', 'en'); } catch {} });
  const page = await context.newPage(); page.setDefaultTimeout(30000);
  await page.goto(`${BASE}${url}`);
  await page.locator('[data-slots-state="ready"]').first().waitFor({ state: 'attached', timeout: 40000 });
  const banner = page.getByRole('button', { name: /got it|necessary|reject|essential/i }).first();
  if (await banner.isVisible().catch(() => false)) await banner.click();
  const day = page.locator(`[data-calendar-date="${date}"]:visible`).first();
  for (let w = 0; w < 8 && !(await day.count()); w++) { await page.locator('[data-calendar-next-week]:visible').first().click(); await sleep(500); }
  await day.click(); await sleep(7000);
  const btns = page.locator('[data-slots-state="ready"] button:enabled:has(span[dir="ltr"])');
  await btns.nth(1).click();
  for (let k = 0; k < 3 && !(await page.locator('input[name="pilotName"]:visible').count()); k++) { await page.getByRole('button', { name: /^Continue/ }).first().click(); await sleep(900); }
  await page.locator('input[name="pilotName"]:visible').first().fill(CONTACT.name);
  await page.locator('input[name="pilotEmail"]:visible').first().fill(CONTACT.email);
  await page.locator('input[name="pilotPhone"]:visible').first().fill(CONTACT.phone);
  await page.locator('input[name="pilotBirthDate"]:visible').first().fill(birth);
  for (const c of ['rules', 'media']) await page.locator(`input[id$="-consent-${c}"]:visible`).first().check();
  await sleep(2500);
  const total = (await page.locator('body').innerText()).match(/Proceed to Secure Checkout \([^)]*\)/)?.[0];
  const selector = page.locator('[data-booking-code-type-selector]').first();
  const tab = selector.locator('button').nth(0);
  const disabled = await tab.isDisabled();
  if (!disabled) await tab.click();
  const input = page.locator('input[dir="ltr"][class*="uppercase"]:visible').last();
  const inputEnabled = await input.isEnabled().catch(() => false);
  let msg = null;
  if (inputEnabled) {
    await input.fill('100-OFF');
    await input.locator('..').locator('button').last().click();
    await sleep(15000);
  }
  msg = (await page.locator('[role="alert"], [data-voucher-error], [class*="red"], [class*="rose"]').allTextContents()).map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  console.log(label, JSON.stringify({ total, couponTabDisabled: disabled, codeInputEnabled: inputEnabled, messages: msg, birthdayNote: text.match(/[^.]{0,80}(combin|stack|birthday)[^.]{0,80}coupon[^.]{0,60}/i)?.[0] || null, applied: await page.locator('[data-applied-code-kind]').count() }));
  await page.screenshot({ path: `/out/shots/coupon-${label}.png`, fullPage: true });
  await context.close();
};
await run('birthday90', '/en/book?package=ultimate-aviator-90', DATE, `2000-${DATE.slice(5, 7)}-05`);
await sleep(15000);
await run('plain30', '/en/book?package=discovery-30', DATE, '2000-06-19');
await browser.close();
