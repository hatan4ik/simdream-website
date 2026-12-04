// Read-only: on an empty day, are the time-adding add-ons selectable?
// usage: addons.mjs <empty Wed/Thu date> <empty Sun-Tue date for the 45-min promotion>
import { chromium } from '/work/node_modules/playwright/index.mjs';
import { writeFileSync } from 'node:fs';
const BASE = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const [ANY, PROMO] = process.argv.slice(2);
if (!ANY || !PROMO) throw new Error('usage: addons.mjs <YYYY-MM-DD> <YYYY-MM-DD Sun-Tue>');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const open = async (slug) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Jerusalem' });
  await context.addInitScript(() => { try { localStorage.setItem('simdream_lang', 'en'); } catch {} });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const http = [];
  page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400) http.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${BASE}/en/book?package=${slug}`);
  await page.locator('[data-slots-state="ready"]').first().waitFor({ state: 'attached', timeout: 40000 });
  const banner = page.getByRole('button', { name: /got it|necessary|reject|essential/i }).first();
  if (await banner.isVisible().catch(() => false)) await banner.click();
  return { context, page, http };
};
const pickDay = async (page, date) => {
  const day = page.locator(`[data-calendar-date="${date}"]:visible`).first();
  for (let w = 0; w < 8 && !(await day.count()); w++) { await page.locator('[data-calendar-next-week]:visible').first().click(); await sleep(500); }
  await day.click(); await sleep(7000);
  await page.locator('[data-slots-state="ready"]').first().waitFor({ state: 'attached', timeout: 40000 });
};
const facts = async (page) => {
  const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  return {
    needs: [...new Set(text.match(/(Needs \+?\d+ ?min[^.)]*\)?|Exceeds [^.]{0,40}window)/g) || [])],
    disabled: await page.locator('input[type=checkbox]:disabled:not([id*="consent"])').count(),
    enabled: await page.locator('input[type=checkbox]:enabled:not([id*="consent"])').count(),
    zeroOpen: (text.match(/0 slots open( today)?/g) || []).length,
  };
};
for (const [slug, date] of [['discovery-30', ANY], ['daytime-promo-45', PROMO], ['captains-command-60', ANY], ['ultimate-aviator-90', ANY], ['grand-odyssey-120', ANY]]) {
  const { context, page, http } = await open(slug);
  try {
    await pickDay(page, date);
    const btn = page.locator('[data-slots-state="ready"] button:enabled:has(span[dir="ltr"])').nth(2);
    const t = await btn.locator('span[dir="ltr"]').first().innerText();
    await btn.click();
    await page.getByRole('button', { name: /^Continue/ }).first().click(); await sleep(2500);
    const f = await facts(page);
    await page.screenshot({ path: `/out/shots/addons-${slug}.png`, fullPage: true });
    writeFileSync(`/out/shots/addons-${slug}.txt`, await page.locator('body').innerText());
    console.log(slug, date, t, JSON.stringify(f), JSON.stringify(http));
  } catch (e) { console.log(slug, 'ERR', String(e.message).split('\n')[0]); await page.screenshot({ path: `/out/shots/addons-${slug}-err.png`, fullPage: true }); }
  await context.close();
  await sleep(15000);
}
for (const date of [ANY, PROMO]) {
  const { context, page, http } = await open('captains-command-60');
  await page.getByRole('button', { name: /Express Shop/ }).first().click(); await sleep(6000);
  await pickDay(page, date);
  const add = page.getByRole('button', { name: /Add to Flight|Apply Combo/ });
  let dis = 0; for (let i = 0; i < await add.count(); i++) if (await add.nth(i).isDisabled()) dis++;
  const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  console.log('express', date, 'add/combo buttons', await add.count(), 'disabled', dis, 'needs', JSON.stringify(text.match(/Needs \+?\d+ ?min[^.)]*|Exceeds [^.]{0,30}window/g)), 'counts', JSON.stringify(text.match(/\d+ slots? open|No open slots today|0 slots open/g)), JSON.stringify(http));
  await page.screenshot({ path: `/out/shots/express-${date}.png`, fullPage: true });
  await context.close(); await sleep(12000);
}
await browser.close();
