// SimDream booking-fit simulator. Run from the repo root:
//   npx tsx scripts/booking-qa/booking-fit-sim.ts <bookings_weekday_by_service.csv> [reps]
// The CSV (weekday,service,bookings; Hebrew service names as exported) is the owner's history and stays out of the repo.
// shortcut: reservedOf(120) is 150 as in lib/scheduler/kantorovich-engine.ts:17,37 (Wix service reservation buffer; departure stepping uses effectiveDuration + 15 = 135 per docs/wix/cutover-runbook.md); it only moves the fill metric.
// Uses the real staging policy (lib/wix/capacity-preserving-availability.ts) to decide which
// departures a visitor is offered; everything else (demand, time-of-day taste) is a stated assumption.
import { readFileSync } from 'node:fs';
import {
  filterCapacityPreservingStarts,
  normalizeWixAvailability,
  type WixNormalizedAvailability,
  type WixCapacityInterval,
} from '../../lib/wix/capacity-preserving-availability';
import { SIMULATOR_PACKAGES } from '../../lib/catalog/flight-catalog';

const [CSV, REPS_ARG] = process.argv.slice(2);
if (!CSV) throw new Error('usage: booking-fit-sim.ts <bookings_weekday_by_service.csv> [reps]');
const REPS = Number(REPS_ARG ?? 30);
const OPEN = 9 * 60;
const CLOSE = 24 * 60;
// any Sun..Sat week works: only the weekday matters to the policy
const DATES = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']; // Sun..Sat

type Pkg = { id: string; dur: number; price: number; share?: number };
// duration and price come from the catalog, never retyped
const fromCatalog = (id: string): Pkg => {
  const p = SIMULATOR_PACKAGES.find((x) => x.id === id);
  if (!p) throw new Error(`unknown package ${id}`);
  return { id, dur: p.durationMinutes, price: p.priceIls };
};
const PK: Record<string, Pkg> = {
  d30: fromCatalog('pkg-discovery-30'),
  p45: fromCatalog('pkg-promo-45'),
  c60: fromCatalog('pkg-captain-60'),
  u90: fromCatalog('pkg-ultimate-90'),
  g120: fromCatalog('pkg-grand-120'),
  pro90: fromCatalog('pkg-pro-90'),
};
const reservedOf = (d: number) => ({ 30: 45, 45: 60, 60: 75, 90: 105, 120: 150 } as Record<number, number>)[d] ?? d + 15;

// ---------- demand model from the CSVs ----------
function loadCsv(path: string) {
  const [h, ...lines] = readFileSync(path, 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
  const cols = h.split(',');
  return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v])));
}
const wk = loadCsv(CSV);
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const svcKey = (s: string): string =>
  s === 'טעימה' || s === '30 דקות' ? 'd30'
  : s === '45 דקות' ? 'p45'
  : s === 'אתגר הקברניטים' || s === '90 דקות' ? 'u90'
  : s === '120 דקות' ? 'g120'
  : s.startsWith('Other') ? 'pro90'
  : 'c60'; // קברניט לשעה, 60 דקות, יש לי פחד טיסה
const tot: Record<string, number> = {};
const perWdNonPromo = Array(7).fill(0);
for (const r of wk) {
  const k = svcKey(r.service);
  const n = Number(r.bookings);
  tot[k] = (tot[k] ?? 0) + n;
  if (k !== 'p45') perWdNonPromo[WD.indexOf(r.weekday)] += n;
}
const WEEKS = 184 / 7;
const nonPromoTotal = Object.entries(tot).filter(([k]) => k !== 'p45').reduce((a, [, v]) => a + v, 0);
const mixNonPromo = Object.fromEntries(Object.entries(tot).filter(([k]) => k !== 'p45').map(([k, v]) => [k, v / nonPromoTotal]));
// expected requests per FLIGHT weekday: non-promo follows the observed weekday weights; promo 45 is Sun-Tue only.
const promoWeekly = tot.p45 / WEEKS;
const nonPromoWeekly = nonPromoTotal / WEEKS;
const BASE_PER_DAY = perWdNonPromo.map((v, w) => (v / perWdNonPromo.reduce((a, b) => a + b, 0)) * nonPromoWeekly + (w <= 2 ? promoWeekly / 3 : 0));
const MIX_BY_DAY = BASE_PER_DAY.map((_, w) => {
  const promo = w <= 2 ? promoWeekly / 3 : 0;
  const np = BASE_PER_DAY[w] - promo;
  const m: Record<string, number> = {};
  for (const [k, s] of Object.entries(mixNonPromo)) m[k] = (np * s) / BASE_PER_DAY[w];
  if (promo) m.p45 = promo / BASE_PER_DAY[w];
  return m;
});

// ---------- time-of-day taste (ASSUMPTION, not in the CSVs) ----------
const H = (v: number[]) => v; // weights for start hours 9..23
const TASTE: Record<string, number[]> = {
  weekday: H([2, 3, 3, 3, 3, 4, 6, 9, 11, 12, 10, 7, 4, 2, 1]),
  friday: H([8, 10, 10, 9, 8, 6, 3, 2, 2, 3, 3, 2, 1, 1, 1]),
  saturday: H([2, 3, 4, 4, 3, 2, 2, 3, 6, 9, 11, 11, 8, 4, 2]),
};
const tasteFor = (w: number) => (w === 5 ? TASTE.friday : w === 6 ? TASTE.saturday : TASTE.weekday);
const PRIME: [number, number] = [17 * 60, 22 * 60];

// ---------- RNG ----------
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gamma(r: () => number, k: number): number {
  // Marsaglia-Tsang, k >= 1
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number, v: number;
    do {
      const u1 = r(), u2 = r();
      x = Math.sqrt(-2 * Math.log(u1 || 1e-12)) * Math.cos(2 * Math.PI * u2);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = r();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u || 1e-12) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
function poisson(r: () => number, lam: number): number {
  const L = Math.exp(-lam);
  let k = 0, p = 1;
  do { k++; p *= r(); } while (p > L);
  return k - 1;
}
const pick = <T,>(r: () => number, entries: [T, number][]): T => {
  const s = entries.reduce((a, [, w]) => a + w, 0);
  let x = r() * s;
  for (const [v, w] of entries) { if ((x -= w) <= 0) return v; }
  return entries[entries.length - 1][0];
};

type Req = { key: string; pref: number };
const DISPERSION_K = 2.85; // from the CSV: var 14.2 vs mean 5.09 (Poisson would be var = mean)
function makeDay(w: number, scale: number, seed: number): Req[] {
  const r = rng(seed);
  const mu = BASE_PER_DAY[w] * scale;
  const lam = gamma(r, DISPERSION_K) * (mu / DISPERSION_K);
  const n = poisson(r, lam);
  const taste = tasteFor(w);
  const out: Req[] = [];
  for (let i = 0; i < n; i++) {
    const key = pick(r, Object.entries(MIX_BY_DAY[w]) as [string, number][]);
    const hour = pick(r, taste.map((x, j) => [9 + j, x] as [number, number]));
    const pref = Math.round((hour * 60 + r() * 60) / 5) * 5;
    out.push({ key, pref });
  }
  // random arrival order is already random: requests are drawn independently
  return out;
}

// ---------- availability ----------
function slotsFor(pkg: Pkg, w: number): WixNormalizedAvailability[] {
  const raw: Parameters<typeof normalizeWixAvailability>[1][number][] = [];
  const fmt = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00`;
  for (let s = OPEN; s + pkg.dur <= CLOSE; s += 5) {
    const endDay = s + pkg.dur >= 1440 ? DATES[w].replace(/\d\d$/, (d) => String(Number(d) + 1).padStart(2, '0')) : DATES[w];
    raw.push({ localStartDate: `${DATES[w]}T${fmt(s)}`, localEndDate: `${s + pkg.dur >= 1440 ? endDay : DATES[w]}T${s + pkg.dur >= 1440 ? '00:00:00' : fmt(s + pkg.dur)}`, bookable: true });
  }
  return normalizeWixAvailability(pkg.id, raw);
}
const RAW: WixNormalizedAvailability[][] = DATES.map((_, w) => Object.values(PK).flatMap((p) => slotsFor(p, w)));

const shortDur = (d: number) => d <= 45;
function clearance(a: WixCapacityInterval, b: WixCapacityInterval) {
  const da = a.endMinutes - a.startMinutes, db = b.endMinutes - b.startMinutes;
  return shortDur(da) || shortDur(db) ? 5 : 15;
}
function fits(bks: WixCapacityInterval[], s: number, d: number): boolean {
  const c = { startMinutes: s, endMinutes: s + d };
  if (s < OPEN || s + d > CLOSE) return false;
  for (const b of bks) {
    const after = c.startMinutes - b.endMinutes >= clearance(b, c); // candidate starts after b with turnaround
    const before = b.startMinutes - c.endMinutes >= clearance(c, b); // candidate ends before b with turnaround
    if (!after && !before) return false;
  }
  return true;
}
const promoOk = (key: string, w: number, s: number) => key !== 'p45' || (w <= 2 && s >= 600 && s <= 1080);

// ---------- policies ----------
type Policy = 'raster' | 'today' | 'today+guard' | 'today+upsell' | 'today+yield';
function offered(policy: Policy, key: string, w: number, bks: WixCapacityInterval[]): number[] {
  const p = PK[key];
  if (policy === 'raster') {
    const out: number[] = [];
    for (let s = OPEN; s + p.dur <= CLOSE; s += 5) if (promoOk(key, w, s) && fits(bks, s, p.dur)) out.push(s);
    return out;
  }
  const res = filterCapacityPreservingStarts({
    selectedPackageId: p.id,
    date: DATES[w],
    availability: RAW[w],
    confirmedBookings: bks,
  }).map((x) => x.startMinutes);
  if (policy.includes('guard') && shortDur(p.dur)) {
    const occ = bks.reduce((a, b) => a + Math.max(0, Math.min(b.endMinutes, PRIME[1]) - Math.max(b.startMinutes, PRIME[0])), 0) / (PRIME[1] - PRIME[0]);
    if (occ >= 0.5) return res.filter((s) => s < PRIME[0] || s >= PRIME[1]);
  }
  return res;
}
const TOL = Number(process.env.TOL ?? 90);
const UP_P = 0.15;
type DayResult = { n: number; sold: number; rev: number; minutes: number; reserved: number; lost: number; lostRev: number; upgrades: number; primeMin: number };

function runDay(policy: Policy, w: number, reqs: Req[], seed: number): DayResult {
  const r = rng(seed ^ 0x9e3779b9);
  const bks: WixCapacityInterval[] = [];
  const res: DayResult = { n: reqs.length, sold: 0, rev: 0, minutes: 0, reserved: 0, lost: 0, lostRev: 0, upgrades: 0, primeMin: 0 };
  for (const q of reqs) {
    let key = q.key;
    if (policy === 'today+yield' && ['p45', 'u90', 'g120'].includes(key)) {
      // saturated day: the three lowest-yield products (per reserved minute) steer to the 60-minute flight, half accept
      const occ = bks.reduce((a, b) => a + (b.endMinutes - b.startMinutes) + 15, 0) / (CLOSE - OPEN);
      if (occ >= 0.5) { if (r() < 0.5) key = 'c60'; else { res.lost++; res.lostRev += PK[key].price; continue; } }
    }
    const list = offered(policy, key, w, bks);
    let best = -1, bd = 1e9;
    for (const s of list) { const d = Math.abs(s - q.pref); if (d < bd) { bd = d; best = s; } }
    if (best < 0 || bd > TOL) { res.lost++; res.lostRev += PK[key].price; continue; }
    if (policy.includes('upsell') && key === 'c60' && r() < UP_P) {
      if (offered(policy, 'u90', w, bks).includes(best)) { key = 'u90'; res.upgrades++; }
    }
    const p = PK[key];
    bks.push({ startMinutes: best, endMinutes: best + p.dur });
    res.sold++; res.rev += p.price; res.minutes += p.dur; res.reserved += reservedOf(p.dur);
    res.primeMin += Math.max(0, Math.min(best + p.dur, PRIME[1]) - Math.max(best, PRIME[0]));
  }
  const sorted = [...bks].sort((a, b) => a.startMinutes - b.startMinutes);
  for (let i = 1; i < sorted.length; i++) {
    const need = clearance(sorted[i - 1], sorted[i]);
    if (sorted[i].startMinutes - sorted[i - 1].endMinutes < need) throw new Error(`invariant broken: ${policy} weekday ${w} gap < ${need}`);
  }
  return res;
}
// offline heuristic benchmark: best of several fixed orderings, each request placed at the feasible start nearest its taste
function benchDay(w: number, reqs: Req[]): DayResult {
  const orders: ((a: Req, b: Req) => number)[] = [
    (a, b) => PK[b.key].price - PK[a.key].price,
    (a, b) => PK[b.key].price / reservedOf(PK[b.key].dur) - PK[a.key].price / reservedOf(PK[a.key].dur),
    (a, b) => PK[a.key].dur - PK[b.key].dur,
    (a, b) => a.pref - b.pref,
  ];
  let bestRes: DayResult | null = null;
  for (const cmp of orders) {
    const bks: WixCapacityInterval[] = [];
    const res: DayResult = { n: reqs.length, sold: 0, rev: 0, minutes: 0, reserved: 0, lost: 0, lostRev: 0, upgrades: 0, primeMin: 0 };
    for (const q of [...reqs].sort(cmp)) {
      const p = PK[q.key];
      let best = -1, bd = 1e9;
      for (let s = Math.max(OPEN, q.pref - TOL); s <= q.pref + TOL && s + p.dur <= CLOSE; s += 5) {
        if (!promoOk(q.key, w, s) || !fits(bks, s, p.dur)) continue;
        const d = Math.abs(s - q.pref); if (d < bd) { bd = d; best = s; }
      }
      if (best < 0) { res.lost++; res.lostRev += p.price; continue; }
      bks.push({ startMinutes: best, endMinutes: best + p.dur });
      res.sold++; res.rev += p.price; res.minutes += p.dur; res.reserved += reservedOf(p.dur);
    }
    if (!bestRes || res.rev > bestRes.rev) bestRes = res;
  }
  return bestRes!;
}

// ---------- experiment ----------
const SCALES = (process.env.SCALES ?? '1,2,3,5').split(',').map(Number);
const POLICIES = (process.env.POLICIES ?? 'raster,today,today+guard,today+upsell,today+yield,bench').split(',') as (Policy | 'bench')[];
const acc = (a: DayResult, b: DayResult) => { for (const k of Object.keys(a) as (keyof DayResult)[]) a[k] += b[k]; };
const zero = (): DayResult => ({ n: 0, sold: 0, rev: 0, minutes: 0, reserved: 0, lost: 0, lostRev: 0, upgrades: 0, primeMin: 0 });

const out = { assumptions: { TOL, REPS, dispersionK: DISPERSION_K, basePerDay: BASE_PER_DAY.map((x) => +x.toFixed(2)), mixNonPromo, promoWeekly, nonPromoWeekly }, results: [] as Record<string, unknown>[] };
const t0 = Date.now();
for (const scale of SCALES) {
  for (const pol of POLICIES) {
    const total = zero();
    const perWd: DayResult[] = [];
    for (let w = 0; w < 7; w++) {
      const d = zero();
      for (let i = 0; i < REPS; i++) {
        const seed = scale * 100003 + w * 7919 + i * 31 + 1;
        const reqs = makeDay(w, scale, seed);
        acc(d, pol === 'bench' ? benchDay(w, reqs) : runDay(pol, w, reqs, seed));
      }
      perWd.push(d);
      acc(total, d);
    }
    const days = 7 * REPS;
    out.results.push({
      scale, policy: pol,
      requestsPerDay: +(total.n / days).toFixed(2),
      sessionsPerDay: +(total.sold / days).toFixed(2),
      revenuePerDay: Math.round(total.rev / days),
      servedPct: +((100 * total.sold) / Math.max(1, total.n)).toFixed(1),
      lostRevPerDay: Math.round(total.lostRev / days),
      reservedFillPct: +((100 * total.reserved) / (days * (CLOSE - OPEN))).toFixed(1),
      flightMinPerDay: Math.round(total.minutes / days),
      revPerFlightMin: +(total.rev / Math.max(1, total.minutes)).toFixed(2),
      upgradesPerDay: +(total.upgrades / days).toFixed(2),
      primeFillPct: +((100 * total.primeMin) / (days * (PRIME[1] - PRIME[0]))).toFixed(1),
      byWeekdayServedPct: perWd.map((d) => +((100 * d.sold) / Math.max(1, d.n)).toFixed(0)),
    });
    process.stderr.write(`scale ${scale} ${pol} done ${(Date.now() - t0) / 1000}s\n`);
  }
}
console.log(JSON.stringify(out, null, 1));
