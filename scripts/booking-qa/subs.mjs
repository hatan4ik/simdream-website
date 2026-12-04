// Real subscription flow, step by step. usage: subs.mjs <passId> <explore|promo> [giftFile]  (neither pays)
// explore: stops at the first hosted page and reports. pay: contact + gift card only; nothing is entered unless it is the owner's contact or a gift card.
import { chromium } from '/work/node_modules/playwright/index.mjs';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
const BASE = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const [passId, mode = 'explore', giftFile] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CONTACT = JSON.parse(readFileSync('/secrets/contact.json', 'utf8'));
const GIFT = giftFile && existsSync(`/secrets/${giftFile}`) ? readFileSync(`/secrets/${giftFile}`, 'utf8').trim() : null;
const mask = (t) => { let o = t; for (const v of [GIFT, CONTACT.email, CONTACT.phone, CONTACT.name]) if (v) o = o.split(v).join('***'); return o; };
const steps = [];
const note = (s, extra = {}) => { steps.push({ at: new Date().toISOString().slice(11, 19), s, ...extra }); console.log(JSON.stringify({ s, ...extra })); };
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Jerusalem' });
await context.addInitScript(() => { try { localStorage.setItem('simdream_lang', 'en'); } catch {} });
const page = await context.newPage(); page.setDefaultTimeout(30000);
const api = [];
page.on('response', async (r) => { if (r.url().includes('/api/subscriptions/checkout')) { let b = ''; try { b = await r.text(); } catch {} api.push({ status: r.status(), keys: (() => { try { return Object.keys(JSON.parse(b)); } catch { return []; } })(), host: (() => { try { return new URL(JSON.parse(b).checkoutUrl).host; } catch { return null; } })() }); } });
page.on('framenavigated', (f) => { if (f === page.mainFrame()) { const u = new URL(f.url()); note('navigated', { host: u.host, path: u.pathname.slice(0, 90), qkeys: [...u.searchParams.keys()].slice(0, 8) }); } });
const blocked = async () => /just a moment|verify you are human|checking your request/i.test(await page.title() + ' ' + (await page.locator('body').innerText().catch(() => '')).slice(0, 400));
const snap = async (n) => { await page.screenshot({ path: `/out/shots/sub-${passId}-${n}.png`, fullPage: true }); writeFileSync(`/out/shots/sub-${passId}-${n}.txt`, mask(await page.locator('body').innerText().catch(() => ''))); };
try {
  const pro = passId.startsWith('pro-');
  await page.goto(`${BASE}/en/${pro ? 'pro' : 'subscriptions'}`, { waitUntil: 'domcontentloaded' }); await sleep(7000);
  const consent = page.getByRole('button', { name: /got it/i }).first();
  if (await consent.isVisible().catch(() => false)) await consent.click();
  if (await blocked()) { note('blocked on site page'); throw new Error('challenge'); }
  let btn = page.locator(`#${passId} [data-action="buy-subscription"], [id="${passId}"] [data-action="buy-subscription"]`).first();
  if (!(await btn.count())) btn = page.locator('[data-action="buy-subscription"]').nth(0);
  await btn.scrollIntoViewIfNeeded();
  note('site page', { url: page.url().replace(BASE, ''), buttonText: (await btn.innerText()).replace(/\s+/g, ' ').trim().slice(0, 80), card: (await btn.evaluate((b) => { let n = b; for (let i = 0; i < 8 && n; i++, n = n.parentElement) if (n.id || /₪/.test(n.innerText || '')) return (n.innerText || '').replace(/\s+/g, ' ').slice(0, 160); return ''; })) });
  await snap('0-site');
  await btn.click();
  await page.waitForURL((u) => !u.href.startsWith(`${BASE}/en/${pro ? 'pro' : 'subscriptions'}`) || u.hash === '', { timeout: 45000 }).catch(() => {});
  await sleep(8000);
  note('after click', { api, host: new URL(page.url()).host, path: new URL(page.url()).pathname.slice(0, 80) });
  if (await blocked()) { note('CHALLENGE page', { title: await page.title() }); await snap('1-challenge'); throw new Error('challenge'); }
  for (let k = 0; k < 20 && (await page.locator('body').innerText().catch(() => '')).trim().length < 80; k++) await sleep(3000);
  await sleep(4000);
  await snap('1-hosted');
  const fields = await page.locator('input:visible, select:visible, textarea:visible').evaluateAll((els) => els.map((e) => [e.tagName.toLowerCase(), e.getAttribute('type') || '', e.getAttribute('name') || '', (e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').slice(0, 40), e.getAttribute('data-hook') || ''].join('|')));
  const buttons = await page.locator('button:visible, a[role=button]:visible').evaluateAll((els) => els.map((e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean));
  note('checkout structure', { url: new URL(page.url()).pathname, fields, buttons });
  const body = mask(await page.locator('body').innerText());
  note('hosted page', { first: body.replace(/\s+/g, ' ').slice(0, 500), loginWords: /log ?in|sign ?in|sign up|התחבר|הרשמ|כניסה/i.test(body) });
  if (mode === 'explore') throw new Error('explore only');
  if (mode === 'promo') {
    // Only the promo-code box that is visible before any sign-in; no login, no payment.
    await page.getByRole('button', { name: /enter a promo code/i }).first().click(); await sleep(2500);
    const f2 = await page.locator('input:visible').evaluateAll((els) => els.map((e) => [e.getAttribute('type') || '', e.getAttribute('name') || '', (e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').slice(0, 40)].join('|')));
    const b2 = await page.locator('button:visible').evaluateAll((els) => els.map((e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 30)).filter(Boolean));
    note('promo box', { fields: f2, buttons: b2 });
    if (!GIFT) throw new Error('no gift card file');
    await page.locator('input:visible').first().fill(GIFT); await sleep(500);
    await page.getByRole('button', { name: /^apply$/i }).first().click().catch(async () => { await page.keyboard.press('Enter'); });
    await sleep(8000);
    await snap('2-after-promo');
    const t = mask(await page.locator('body').innerText());
    note('after gift card in promo box', { text: t.replace(/\s+/g, ' ').slice(0, 700), loginStillRequired: /log in to your account/i.test(t) });
    throw new Error('promo done');
  }
  // --- pay mode: fill the single owner contact, then a gift card only
  // (the exact selectors are decided from the explore run)
  throw new Error('pay mode not wired yet');
} catch (e) { note('stopped', { why: String(e.message).split('\n')[0], url: (() => { try { return new URL(page.url()).host + new URL(page.url()).pathname; } catch { return '?'; } })() }); }
writeFileSync(`/out/raw/sub-${passId}-${mode}.json`, JSON.stringify(steps, null, 1));
await browser.close();
