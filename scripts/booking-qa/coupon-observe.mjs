// Observe only, nothing submitted (the birthday case uses one of the 5 birthday claims per e-mail per hour): coupon on a birthday price (booking page) and coupon under its minimum (30 min flight).
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fillQaPilotDetails, launchQaBrowser, openQaPage, pickQaCalendarDate } from './browser.mjs';
const CONTACT = JSON.parse(readFileSync('/secrets/contact.json', 'utf8')); // the one real test contact, never a made-up address
const DATE = process.argv[2]; // usage: coupon-observe.mjs <YYYY-MM-DD, an open weekday>
if (!/^\d{4}-\d\d-\d\d$/.test(DATE || '')) throw new Error('usage: coupon-observe.mjs <YYYY-MM-DD>');
const browser = await launchQaBrowser();
const run = async (label, url, date, birth) => {
  const { context, page } = await openQaPage(browser, { url, waitForSlots: true, dismissBanner: true });
  await pickQaCalendarDate(page, date, { awaitSlots: true });
  const btns = page.locator('[data-slots-state="ready"] button:enabled:has(span[dir="ltr"])');
  await btns.nth(1).click();
  for (let k = 0; k < 3 && !(await page.locator('input[name="pilotName"]:visible').count()); k++) { await page.getByRole('button', { name: /^Continue/ }).first().click(); await sleep(900); }
  await fillQaPilotDetails(page, CONTACT, birth);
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
