// Independent oracle written from the stated business rules. Does NOT import app code.
import { readFileSync } from 'node:fs';
export const STAGING_ORIGIN = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
export const m = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const hm = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
export function toHm(v) {
  const match = typeof v === 'string' ? /^(\d{2}):(\d{2})$/.exec(v) : null;
  if (!match) return null;
  const hh = Number(match[1]), mm = Number(match[2]);
  return (hh < 24 && mm <= 59) || (hh === 24 && mm === 0)
    ? `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
    : null;
}
export function toDate(v) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  if (!match) return null;
  const y = Number(match[1]), mo = Number(match[2]), d = Number(match[3]);
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() + 1 !== mo || check.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
// The round's date range: QA_FROM..QA_TO (YYYY-MM-DD), default today and the next 31 days.
export function qaDates(from = process.env.QA_FROM, to = process.env.QA_TO) {
  const start = Date.parse(`${from || new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const end = to ? Date.parse(`${to}T00:00:00Z`) : start + 31 * 864e5;
  const out = [];
  for (let t = start; t <= end; t += 864e5) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
// Minutes after midnight in Israel for an ISO instant (UTC+2 in winter, UTC+3 in summer).
export function israelMinutes(iso) {
  const [h, min] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)).split(':');
  return +h * 60 + +min;
}
export const PKG = { 'pkg-discovery-30': 30, 'pkg-promo-45': 45, 'pkg-captain-60': 60, 'pkg-ultimate-90': 90, 'pkg-grand-120': 120,
  'pkg-pro-60': 60, 'pkg-pro-90': 90, 'pkg-assessment-prep-120': 120, 'pkg-fear-of-flying-90': 60 };
const dow = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
// Wix hours as read from Time Slots V2 on empty days (raw/wix-hours.txt)
export function hours(date, pkg) {
  const d = dow(date);
  if (pkg === 'pkg-fear-of-flying-90') return d <= 4 ? [600, 1200] : null;
  if (pkg === 'pkg-promo-45' && d > 2) return null;
  return d <= 4 ? [600, 1320] : d === 5 ? [540, 1020] : [1140, 1380];
}
export function bookingsOf(file) {
  const out = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const [date, s, e, svc, id] = line.split(/\s+/);
    (out[date] ||= []).push({ s: m(s), e: m(e), svc, id });
  }
  for (const l of Object.values(out)) l.sort((a, b) => a.s - b.s);
  return out;
}
function windows(date, pkg, bookings) {
  const h = hours(date, pkg);
  if (!h) return [];
  const [open, close] = h;
  const res = []; let cur = open, left = null;
  for (const b of bookings) {
    if (b.s > cur) res.push({ from: cur, to: Math.min(b.s, close), left, right: b.s <= close + 15 ? b : null });
    cur = Math.max(cur, b.e); left = b;
  }
  if (cur < close) res.push({ from: cur, to: close, left, right: null });
  return res.filter((w) => w.to > w.from);
}
// expected starts: first = window start (+turnaround after a booking), then every duration+15
export function expected(date, pkg, bookings) {
  const D = PKG[pkg], out = [];
  for (const w of windows(date, pkg, bookings)) {
    const run = (c) => {
      let lo = w.left ? Math.max(w.from, w.left.e + c) : w.from;
      let hi = w.to; if (w.right) hi = Math.min(hi, w.right.s - c);
      if (pkg === 'pkg-promo-45') lo = Math.max(lo, 600);
      const r = [];
      for (let s = lo; s + D <= hi && !(pkg === 'pkg-promo-45' && s > 1080); s += D + 15) r.push(s);
      return r;
    };
    let r = run(15);
    if (!r.length && (D === 30 || D === 45)) r = run(5);
    out.push(...r);
  }
  return out;
}
export function violations(date, pkg, start, bookings) {
  const D = PKG[pkg], s = m(start), e = s + D, h = hours(date, pkg), v = [];
  if (!h) return ['service not offered this weekday'];
  if (s < h[0] || e > h[1]) v.push(`outside Wix hours ${hm(h[0])}-${hm(h[1])}`);
  if (pkg === 'pkg-promo-45' && (dow(date) > 2 || s < 600 || s > 1080)) v.push('45-min outside Sun-Tue 10:00-18:00');
  const need = D === 30 || D === 45 ? 5 : 15;
  for (const b of bookings) {
    if (s < b.e && b.s < e) { v.push(`overlaps booking ${hm(b.s)}-${hm(b.e)}`); continue; }
    const gap = s >= b.e ? s - b.e : b.s - e;
    const n = b.e - b.s === 30 || b.e - b.s === 45 ? 5 : need;
    if (gap < n) v.push(`only ${gap} min turnaround ${s >= b.e ? 'after' : 'before'} booking ${hm(b.s)}-${hm(b.e)} (need ${n})`);
    else if (gap < 15 && D !== 30 && D !== 45) v.push(`only ${gap} min turnaround next to ${hm(b.s)}-${hm(b.e)}`);
  }
  return v;
}
// Free windows between bookings and the minutes that no sequence of products (15 min apart) can use
export function gaps(date, bookings) {
  const sizes = dow(date) <= 2 ? [30, 45, 60, 90, 120] : [30, 60, 90, 120];
  return windows(date, 'pkg-discovery-30', bookings).map((w) => {
    const lo = w.left ? w.left.e + 15 : w.from, hi = w.right ? w.right.s - 15 : w.to;
    const usable = Math.max(0, hi - lo);
    const best = new Array(usable + 16).fill(-1); best[0] = 0; // best[t] = flight minutes in a chain occupying t incl. trailing 15
    let span = 0;
    for (let t = 0; t <= usable + 15; t++) {
      if (best[t] < 0) continue;
      if (t) span = Math.max(span, t - 15);
      for (const d of sizes) {
        const p45 = d === 45 && (lo + t < 600 || lo + t > 1080);
        if (!p45 && t + d <= usable) best[t + d + 15] = Math.max(best[t + d + 15] ?? -1, best[t] + d);
      }
    }
    // stranded = minutes beyond the mandatory turnaround(s) that no chain of products can use
    let stranded = usable - span, note = '';
    const short = w.to - w.from - (w.left ? 5 : 0) - (w.right ? 5 : 0);
    if (!span && short >= 30) { note = `30-min fits only with 5-min turnaround`; stranded = short - (sizes.includes(45) && short >= 45 && lo >= 600 && lo <= 1080 ? 45 : 30); }
    return { from: hm(w.from), to: hm(w.to), minutes: w.to - w.from, stranded, note, between: `${w.left ? 'booking' : 'open'}..${w.right ? 'booking' : 'close'}` };
  });
}
