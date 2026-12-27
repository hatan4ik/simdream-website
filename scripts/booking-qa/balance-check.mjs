// Read-only: asks the site's own "check balance" drawer on /gifts about each gift card. Codes never printed.
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { launchQaBrowser, openQaPage } from './browser.mjs';
const rd = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim() : null);
const only = process.argv[2] ? process.argv[2].split(',') : null;
const cards = [
  ['30k card', rd('/secrets/giftcard-30k.txt')],
  ['35k card', rd('/secrets/giftcard-35k.txt')],
  ['35k card B', rd('/secrets/giftcard-35k-b.txt')],
].filter(([l]) => !only || only.some((k) => l.includes(k)));
const browser = await launchQaBrowser();
const out = [];
for (const [label, code] of cards) {
  if (!code) { out.push({ label, result: 'no code on file' }); continue; }
  const { context: ctx, page } = await openQaPage(browser, { url: '/en/gifts', locale: 'en-US', timeout: 60_000 });
  try {
    await page.locator('[data-voucher-balance-drawer]').waitFor({ timeout: 90000 });
    const input = page.locator('#voucher-balance-code');
    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    for (let a = 0; a < 4 && !(await input.isVisible()); a++) {
      await page.locator('[data-voucher-balance-drawer] button').first().click();
      await input.waitFor({ timeout: 6000 }).catch(() => {});
    }
    await page.locator('#voucher-balance-code').fill(code);
    await page.locator('[data-voucher-balance-drawer] form button[type="submit"]').click();
    const hit = page.locator('[data-verified-voucher-kind], [data-voucher-balance-drawer] [role="alert"]').first();
    await hit.waitFor({ timeout: 40000 });
    const kind = await hit.getAttribute('data-verified-voucher-kind');
    let text = (await hit.innerText()).replace(/\s+/g, ' ').trim();
    text = text.split(code).join('***');
    out.push({ label, kind: kind || 'error', text });
    await hit.screenshot({ path: `/out/shots/balance-${label.replace(/\W+/g, '-')}.png` });
  } catch (e) {
    out.push({ label, result: 'failed: ' + String(e.message).split(code).join('***').slice(0, 160), title: await page.title().catch(() => '?') });
  }
  await ctx.close();
  await sleep(25000);
}
await browser.close();
mkdirSync('/out/raw', { recursive: true });
writeFileSync(`/out/raw/balance-check-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
