// Run in the round folder. Compare the swept offered starts with the independent oracle and with raw Wix Time Slots.
import { readFileSync, writeFileSync } from 'node:fs';
import { PKG, m, hm, expected, violations, bookingsOf, gaps } from './oracle.mjs';
const slots = JSON.parse(readFileSync('raw/slots.json'));
const wix = JSON.parse(readFileSync('raw/wix-raw-slots.json'));
const B = bookingsOf('raw/wix-bookings-all.txt');
const KEY = { 'pkg-discovery-30': 'd30', 'pkg-promo-45': 'p45', 'pkg-captain-60': 'c60', 'pkg-ultimate-90': 'u90', 'pkg-grand-120': 'g120', 'pkg-pro-60': 'pro60', 'pkg-pro-90': 'pro90', 'pkg-assessment-prep-120': 'pro120', 'pkg-fear-of-flying-90': 'fof' };
const mm = (x) => +x.slice(0, 2) * 60 + +x.slice(2);
const accepts = (date, pkg, t) => (wix[KEY[pkg]]?.[date.slice(5)] || '').split(',').filter(Boolean).some((r) => { const [a, b] = r.split('-').map(mm); const s = m(t); return s >= a && s <= b && (s - a) % 5 === 0; });
const out = []; let pairs = 0, offered = 0;
const tot = { violation: 0, refusedByWix: 0, missingWixAccepts: 0, missingWixRefuses: 0, extra: 0 };
for (const [key, v] of Object.entries(slots)) {
  const [date, pkg] = key.split('|');
  if (v.status !== 200) { out.push(`HTTP ${v.status} ${key}`); continue; }
  pairs++; offered += v.starts.length;
  const bk = B[date] || [], exp = expected(date, pkg, bk).map(hm);
  const bad = v.starts.map((s) => [s, violations(date, pkg, s, bk)]).filter(([, x]) => x.length);
  const refused = v.starts.filter((s) => !accepts(date, pkg, s));
  const missing = exp.filter((s) => !v.starts.includes(s)), extra = v.starts.filter((s) => !exp.includes(s));
  const ma = missing.filter((s) => accepts(date, pkg, s)), mr = missing.filter((s) => !accepts(date, pkg, s));
  tot.violation += bad.length; tot.refusedByWix += refused.length; tot.missingWixAccepts += ma.length; tot.missingWixRefuses += mr.length; tot.extra += extra.length;
  if (bad.length || refused.length || missing.length || extra.length)
    out.push(`${date} ${pkg.slice(4)} [${bk.map((b) => `${hm(b.s)}-${hm(b.e)}:${b.svc.slice(0, 4)}`).join(' ')}] offered ${v.starts.join(' ') || '-'}${bad.length ? ` | VIOL ${bad.map(([s, x]) => `${s}(${x.join(';')})`).join(' ')}` : ''}${refused.length ? ` | WIX-REFUSES ${refused.join(' ')}` : ''}${ma.length ? ` | missing-but-Wix-accepts ${ma.join(' ')}` : ''}${mr.length ? ` | missing-Wix-refuses ${mr.join(' ')}` : ''}${extra.length ? ` | extra ${extra.join(' ')}` : ''}`);
}
console.log(`pairs ${pairs}, offered starts ${offered}`, JSON.stringify(tot));
console.log(out.join('\n'));
