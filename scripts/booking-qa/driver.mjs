import { chromium } from '/work/node_modules/playwright/index.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { PKG, israelMinutes } from './oracle.mjs';
const BASE = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const [planFile, ...flags] = process.argv.slice(2);
const PEEK = flags.includes('--peek'); // stop before submit: nothing is created
const O = '/out';
// a plan is looked up in the round folder first, then in the repo's plans/ (copy an example and set dates)
const plan = JSON.parse(readFileSync(existsSync(`${O}/${planFile}`) ? `${O}/${planFile}` : `/qa/plans/${planFile}`));
const load = () => existsSync(`${O}/ledger.json`) ? JSON.parse(readFileSync(`${O}/ledger.json`)) : [];
const record = e => { const l = load(); l.push(e); writeFileSync(`${O}/ledger.json`, JSON.stringify(l, null, 1)); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const toHm = (v) => {
  const m = typeof v === 'string' ? /^(\d{2}):(\d{2})$/.exec(v) : null;
  if (!m) return null;
  const hh = Number(m[1]), mm = Number(m[2]);
  return hh <= 24 && mm <= 59 ? `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` : null;
};
const toDate = (v) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  return m ? `${Number(m[1])}-${String(Number(m[2])).padStart(2, '0')}-${String(Number(m[3])).padStart(2, '0')}` : null;
};
const ALLOWED_PKGS = Object.keys(PKG);

const GIFT = existsSync('/secrets/giftcard-30k.txt') ? readFileSync('/secrets/giftcard-30k.txt', 'utf8').trim() : null;
const GIFT2 = existsSync('/secrets/giftcard-35k.txt') ? readFileSync('/secrets/giftcard-35k.txt', 'utf8').trim() : GIFT;
const GIFT3 = existsSync('/secrets/giftcard-35k-b.txt') ? readFileSync('/secrets/giftcard-35k-b.txt', 'utf8').trim() : GIFT;
const CONTACT = JSON.parse(readFileSync('/secrets/contact.json', 'utf8'));
async function priceFacts(page) {
  return page.evaluate(() => {
    const vis = (el) => el.getClientRects().length > 0;
    const line = [...document.querySelectorAll('[data-birthday-discount-line]')].filter(vis).map((e) => e.innerText.replace(/\s+/g, ' '));
    const status = [...document.querySelectorAll('[data-birthday-status-region]')].filter(vis).concat([...document.querySelectorAll('[data-birthday-status-region]')]).slice(0, 1).map((e) => `${e.getAttribute('data-birthday-status-region')}: ${e.innerText.replace(/\s+/g, ' ').slice(0, 160)}`);
    const L = document.body.innerText.split('\n').map((x) => x.trim()).filter(Boolean);
    const money = L.map((x, i) => (/₪/.test(x) ? `${(L[i - 1] || '').slice(0, 50)} = ${x.slice(0, 60)}` : null)).filter(Boolean);
    return { line, status, money: money.slice(-14) };
  });
}
// read slots back after a booking: 7 s pacing, honours Retry-After
async function snapshot(item, wait = true) {
  if (wait) await sleep(60000); // slot responses are cached
  const safeDate = toDate(item.date);
  if (!safeDate) return;
  const d = new Date(`${safeDate}T12:00:00Z`).getUTCDay();
  const requested = ['pkg-discovery-30', ...(d <= 2 ? ['pkg-promo-45'] : []), 'pkg-captain-60', 'pkg-ultimate-90', 'pkg-grand-120', ...(item.snapExtra || [])];
  const pk = requested.map((candidate) => ALLOWED_PKGS.find((allowed) => allowed === candidate)).filter(Boolean);
  const out = { bookedAt: new Date().toISOString() };
  for (const pkg of pk) {
    for (let a = 1; a <= 3; a++) {
      await sleep(7000);
      const r = await fetch(`${BASE}/api/slots?date=${safeDate}&packageId=${pkg}`);
      const status = Number(r.status);
      const entry = { status, at: new Date().toISOString(), failures: out[`${safeDate}|${pkg}`]?.failures || [] };
      if (status === 200) {
        const j = await r.json();
        const raw = Array.isArray(j) ? j : j.slots;
        const l = Array.isArray(raw) ? raw.filter((x) => x && x.available === true) : [];
        entry.starts = l.map((x) => toHm(x.startTime)).filter(Boolean);
        entry.ends = l.map((x) => toHm(x.endTime)).filter(Boolean);
      } else {
        entry.failures.push(status);
        const retryAfter = Number(r.headers.get('retry-after') || 0);
        await sleep(Math.max((Number.isFinite(retryAfter) ? retryAfter : 0) * 1000, 30000 * a));
      }
      out[`${safeDate}|${pkg}`] = entry;
      if (status === 200) break;
    }
  }
  writeFileSync(`${O}/snapshots/${Number(item.n)}-${safeDate}.json`, JSON.stringify(out));
}
const SVC = { '4d52163a': ['pkg-captain-60', 60], '97b47c8c': ['pkg-ultimate-90', 90], e5ba4fbc: ['pkg-grand-120', 120], '8a4722fd': ['pkg-discovery-30', 30] };
const localMin = israelMinutes;
const hm2 = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
// Poll /api/slots after confirmation: first moment the booking is reflected (own list drops the start; 30-min list drops overlapping starts).
async function stalePoll(item, res) {
  const safeDate = toDate(item.date);
  if (!safeDate) return;
  const [pkg, dur] = SVC[res.sent.service];
  const bs = localMin(res.sent.start), be = localMin(res.sent.end), startTxt = hm2(bs);
  const urls = { own: `${BASE}/api/slots?date=${safeDate}&packageId=${pkg}&duration=${dur}&includeEfficiency=true`, thirty: `${BASE}/api/slots?date=${safeDate}&packageId=pkg-discovery-30` };
  const out = [];
  for (const off of [5, 20, 40, 70, 100]) {
    const wait = res.confirmedAtMs + off * 1000 - Date.now(); if (wait > 0) await sleep(wait);
    const row = { target: off, actual: Math.round((Date.now() - res.confirmedAtMs) / 1000) };
    for (const [k, u] of Object.entries(urls)) {
      const r = await fetch(u);
      const status = Number(r.status);
      const ageHeader = r.headers.get('age');
      row[k + 'Status'] = status;
      row[k + 'Age'] = ageHeader !== null && /^\d+$/.test(ageHeader) ? Number(ageHeader) : null;
      if (status === 200) {
        const j = await r.json();
        const raw = Array.isArray(j) ? j : j.slots;
        const list = (Array.isArray(raw) ? raw : []).filter((x) => x && x.available === true).map((x) => toHm(x.startTime)).filter(Boolean);
        row[k + 'Shows'] = k === 'own' ? !list.includes(startTxt) : !list.some((t) => { const m = +t.slice(0, 2) * 60 + +t.slice(3); return m < be && m + 30 > bs; });
      }
    }
    out.push(row); await sleep(1500);
  }
  res.stale = out; writeFileSync(`${O}/snapshots/stale-${Number(item.n)}.json`, JSON.stringify(out));
}
async function order(browser, item) {
  const res = { addons: [], ...item, startedAt: new Date().toISOString(), status: 'failed', http: [] };
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Jerusalem' });
  await context.addInitScript(() => { try { localStorage.setItem('simdream_lang', 'en'); } catch {} });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('response', async r => {
    const u = r.url(); const s = r.status();
    if (s >= 400 && /wixapis|\/api\//.test(u)) { let b=''; try { b=(await r.text()).slice(0,300); } catch {} res.http.push({ s, u: u.split('?')[0], b }); }
    if (s < 300 && r.request().method() === 'POST' && /bookings/i.test(u)) {
      try { const j = await r.json(); if (j?.booking?.id) res.bookingId = j.booking.id; } catch {}
    }
  });
  page.on('request', r => {
    if (r.method() !== 'POST' || !/\/bookings\/v2\/bookings$/.test(r.url().split('?')[0])) return;
    try { const j = r.postDataJSON(); const sl = j.booking.bookedEntity.slot; res.hasContactDetails = Boolean(j.booking.contactDetails);
      res.sent = { service: sl.serviceId.slice(0, 8), start: sl.startDate, end: sl.endDate, bookedAddOns: (j.booking.bookedAddOns || []).map(a => a.id.slice(0, 8)), hasForm: Boolean(j.formSubmission), message: j.formSubmission?.add_your_message || null, additionalFields: (j.booking.additionalFields || []).length };
    } catch {}
  });
  page.on('request', r => {
    if (!['POST', 'PATCH'].includes(r.method()) || !/ecom|checkout|cart/i.test(r.url())) return;
    const body = r.postData() || '';
    const m = body.match(/"(?:buyerNote|customerNote|note)"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (m) (res.notesSent ||= []).push({ path: new URL(r.url()).pathname, note: m[1] });
  });
  let step = 'open';
  try {
    const q = res.addons.length ? `&addons=${res.addons.join(',')}` : '';
    if (item.adventure || item.expLink) {
      await page.goto(`${BASE}/en/experiences#world-routes`, { waitUntil: 'domcontentloaded' });
      await sleep(5000);
      const consent = page.getByRole('button', { name: /got it/i }).first();
      if (await consent.isVisible().catch(() => false)) await consent.click();
      const link = page.locator(item.adventure ? `a[href*="adventure=${item.adventure}"][href*="/book"]` : `a[href*="${item.expLink}"][href*="/book"]`).first();
      res.cardTexts = (await page.locator('body').innerText()).split('\n').filter((x) => /bookable|on request|from a \d+-minute|min session/i.test(x)).slice(0, 6);
      res.cardOfLink = await link.evaluate((a) => { let n = a; for (let i = 0; i < 6 && n; i++, n = n.parentElement) if (n.innerText && /Bookable/i.test(n.innerText)) return n.innerText.replace(/\s+/g, ' ').slice(0, 420); return null; });
      res.adventureHref = await link.getAttribute('href');
      res.adventureLinkText = (await link.innerText()).trim();
      await link.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${O}/shots/${item.n}-experiences.png` });
      await link.click();
      await page.waitForURL(/\/book\?/, { timeout: 40000 });
      res.landedUrl = page.url().replace(BASE, '');
    } else await page.goto(`${BASE}/en/book?package=${item.slug}${q}`, { waitUntil: 'domcontentloaded' });
    const ready = () => page.locator('[data-slots-state="ready"]').first().waitFor({ state: 'attached', timeout: 40000 });
    await ready();
    const banner = page.getByRole('button', { name: /necessary|reject|essential/i }).first();
    if (await banner.isVisible().catch(()=>false)) await banner.click();
    if (item.express) { await page.getByRole('button', { name: /Express Shop/ }).first().click(); await sleep(6000); await ready(); }
    step = 'date';
    const day = page.locator(`[data-calendar-date="${item.date}"]:visible`).first();
    for (let w = 0; w < 12 && !(await day.count()); w++) {
      await page.locator('[data-calendar-next-week]:visible').first().click(); await sleep(400);
    }
    if ((await day.getAttribute('aria-pressed')) !== 'true') {
      const resp = page.waitForResponse(r => r.url().includes('/api/slots') && r.url().includes(`date=${item.date}`), { timeout: 40000 });
      await day.click(); await resp;
    }
    await ready(); await sleep(1500);
    step = 'slot';
    const btns = page.locator('[data-slots-state="ready"] button:enabled:has(span[dir="ltr"])');
    const open = [];
    for (let i = 0; i < await btns.count(); i++) {
      const t = (await btns.nth(i).locator('span[dir="ltr"]').first().innerText()).trim();
      if (/^\d\d:\d\d$/.test(t)) open.push({ i, t });
    }
    res.uiOpen = open.map(o => o.t);
    if (!open.length) throw new Error('no open starts in the page');
    const pick = item.at.startsWith('>=') ? open.find(o => o.t >= item.at.slice(2)) : open.find(o => o.t === item.at);
    if (!pick) throw new Error(`start ${item.at} not offered`);
    res.startTime = pick.t;
    await btns.nth(pick.i).click();
    if (item.express) {
      step = 'express-addon';
      await sleep(1500);
      for (const label of item.express) { await page.getByRole('button', { name: new RegExp(label) }).first().click(); await sleep(9000); }
    }
    if (item.click) {
      step = 'click-addon';
      await page.getByRole('button', { name: /^Continue/ }).first().click(); await sleep(1500);
      for (const label of item.click) { await page.getByText(new RegExp(label)).first().click(); await sleep(9000); }
      await page.screenshot({ path: `${O}/shots/${item.n}-addons.png`, fullPage: true });
      writeFileSync(`${O}/shots/${item.n}-addons.txt`, await page.locator('body').innerText());
    }
    step = 'steps';
    const name = page.locator('input[name="pilotName"]:visible').first();
    for (let k = 0; k < 3 && !(await name.count()); k++) {
      const next = page.getByRole('button', { name: /^Continue/ }).first();
      await next.waitFor(); await next.click(); await sleep(900);
    }
    await name.fill(CONTACT.name);
    await page.locator('input[name="pilotEmail"]:visible').first().fill(CONTACT.email);
    await page.locator('input[name="pilotPhone"]:visible').first().fill(CONTACT.phone);
    await page.locator('input[name="pilotBirthDate"]:visible').first().fill(item.birth || '2000-06-19');
    for (const c of ['rules','media']) await page.locator(`input[id$="-consent-${c}"]:visible`).first().check();
    step = 'preview';
    await sleep(2500);
    res.preview = await priceFacts(page);
    await page.screenshot({ path: `${O}/shots/${item.n}-preview.png`, fullPage: true });
    writeFileSync(`${O}/shots/${item.n}-preview.txt`, await page.locator('body').innerText());
    if (PEEK) { res.status = 'peek'; await context.close(); return res; }
    if (item.send && !item.hostedCoupon) {
      step = 'coupon';
      const selector = page.locator('[data-booking-code-type-selector]').first();
      await selector.waitFor();
      res.couponTabDisabled = await selector.locator('button').nth(0).isDisabled().catch(() => null);
      res.giftTabDisabled = await selector.locator('button').nth(1).isDisabled().catch(() => null);
      const apply = async (tab, code, kind) => {
        const t = selector.locator('button').nth(tab);
        if (!(await t.isDisabled())) await t.click();
        const input = page.locator('input[dir="ltr"][class*="uppercase"]:visible').last();
        await input.fill(code);
        await input.locator('..').locator('button').last().click();
        await page.locator(`[data-applied-code-kind="${kind}"]`).first().waitFor({ timeout: 40000 });
      };
      if (item.coupon !== false) await apply(0, '100-OFF', 'coupon');
      if (item.gift) { step = 'giftcard'; if (!GIFT) throw new Error('no gift card file in the secrets folder'); await apply(1, item.gift === 3 ? GIFT3 : item.gift === 2 ? GIFT2 : GIFT, 'gift-card'); }
      await sleep(1000);
    }
    await page.screenshot({ path: `${O}/shots/${item.n}-form.png`, fullPage: true });
    step = 'submit';
    await page.locator('button[type="submit"][data-ui-control="button"]:visible').last().click();
    await page.waitForURL(/\/checkout\?checkoutId=/, { timeout: 60000 });
    res.checkoutId = new URL(page.url()).searchParams.get('checkoutId');
    step = 'hosted';
    const send = page.getByRole('button', { name: 'שליחת ההזמנה' }).first();
    const cont = page.getByRole('button', { name: 'המשך' }).first();
    if (!item.send && !item.hostedCoupon) await page.getByText(/^(סך הכל|סה״כ|סה"כ)$/).first().waitFor({ timeout: 60000 });
    for (let k = 0; k < 8 && item.send && !item.hostedCoupon; k++) {
      await send.or(cont).first().waitFor({ timeout: 60000 });
      if (await send.isVisible().catch(()=>false)) break;
      await cont.click(); await sleep(3000);
    }
    if (item.hostedCoupon) {
      step = 'hosted-coupon';
      const link = page.getByText('יש לך קוד קופון?').first();
      await link.waitFor({ timeout: 60000 });
      await sleep(3000);
      await page.screenshot({ path: `${O}/shots/${item.n}-checkout-before-coupon.png`, fullPage: true });
      writeFileSync(`${O}/shots/${item.n}-checkout-before-coupon.txt`, await page.locator('body').innerText());
      await link.click();
      const input = page.locator('input[type="text"]:visible, input:not([type]):visible').last();
      await input.fill('100-OFF');
      await page.getByRole('button', { name: 'להוספה' }).first().click();
      await sleep(8000);
      await page.screenshot({ path: `${O}/shots/${item.n}-checkout-after-coupon.png`, fullPage: true });
      writeFileSync(`${O}/shots/${item.n}-checkout-after-coupon.txt`, await page.locator('body').innerText());
      await sleep(5000);
      step = 'hosted';
      await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(8000);
      for (let k = 0; k < 8; k++) {
        await send.or(cont).first().waitFor({ timeout: 60000 });
        if (await send.isVisible().catch(()=>false)) break;
        await cont.click(); await sleep(3000);
      }
    }
    await sleep(3000);
    await page.screenshot({ path: `${O}/shots/${item.n}-checkout.png`, fullPage: true });
    const text = await page.locator('body').innerText();
    writeFileSync(`${O}/shots/${item.n}-checkout.txt`, text);
    res.checkoutLines = text.replace(/[\u200e\u200f\u00a0]/g, ' ').split('\n').map(x => x.trim()).filter(Boolean).filter((x, i, a) => /₪|סה|סכום|מע/.test(x) || /₪/.test(a[i + 1] || '')).slice(0, 40);
    if (!item.send) { res.status = 'not-submitted'; }
    else {
      // Only submit a zero total: the line after the grand-total label must read 0.00
      const flat = text.replace(/[\u200e\u200f\u00a0]/g, ' ').replace(/\s+/g, ' ');
      const totals = [...flat.matchAll(/(?<!ביניים )(?:סה["״]כ|סך הכל|סכום כולל)(?! ביניים)[^0-9\-]{0,20}([\d,]+\.\d\d)/g)].map(m => m[1]);
      res.totals = totals;
      if (!totals.length || totals.some(t => Number(t.replace(/,/g,'')) !== 0)) throw new Error(`total not verified as zero: ${JSON.stringify(totals)}`);
      step = 'send';
      await send.click();
      res.sentClicked = true;
      await page.waitForURL(/thank-you/, { timeout: 90000 });
      res.thankYouUrl = page.url().split('?')[0];
      await sleep(3000);
      res.thankYouText = (await page.locator('body').innerText()).replace(/\s+/g,' ').slice(0, 600);
      await page.screenshot({ path: `${O}/shots/${item.n}-thanks.png` });
      res.status = 'booked';
      res.confirmedAtMs = Date.now();
    }
  } catch (err) {
    res.failedStep = step; res.error = String(err.message || err).split('\n')[0];
    res.alerts = (await page.locator('[role="alert"]').allTextContents().catch(()=>[])).map(s=>s.trim()).filter(Boolean).slice(0,4);
    await page.screenshot({ path: `${O}/shots/${item.n}-fail.png`, fullPage: true }).catch(()=>{});
  }
  await context.close();
  return res;
}

const browser = await chromium.launch();
let last = 0, bad = 0;
for (const item of plan) {
  if (load().some(e => e.n === item.n && ['booked', 'not-submitted'].includes(e.status))) continue;
  if (load().some(e => e.n === item.n && e.sentClicked)) { console.log(item.n, 'already clicked send; skipping'); continue; }
  if (item.send && load().filter(e => e.sentClicked).length >= 20) { console.log('STOP: 20 booking cap'); break; }
  const wait = (item.gap || 30) * 1000 - (Date.now() - last); if (last && wait > 0) await sleep(wait);
  const res = await order(browser, item);
  if (!PEEK) record(res);
  if (res.status === 'booked' && item.stale) { await stalePoll(item, res); writeFileSync(`${O}/ledger.json`, JSON.stringify(load().map((e) => e.n === res.n && e.startedAt === res.startedAt ? res : e), null, 1)); }
  if (res.status === 'booked') await snapshot(item, !item.stale);
  last = Date.now();
  console.log(JSON.stringify({ n: res.n, date: res.date, case: res.case, start: res.startTime, status: res.status, step: res.failedStep, error: res.error, alerts: res.alerts?.join(' | ').slice(0, 200), http: res.http.map(h => `${h.s} ${h.u.split('/').slice(-2).join('/')}`), preview: res.preview, checkout: res.checkoutLines, totals: res.totals }));
  if (PEEK) console.log(JSON.stringify(res.uiOpen));
  bad = res.http.some(h => h.s === 429) ? bad + 1 : res.status === 'failed' ? bad + 1 : 0;
  if (!PEEK && bad >= 2 && !flags.includes("--keep")) { console.log('STOP: two failures/429 in a row'); break; }
}
await browser.close();
