// Run in the round folder. Builds report.md from report-head.md, the per-day table/detail computed from the sweep, and report-tail.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { bookingsOf, gaps, hm, qaDates } from './oracle.mjs';
const slots = JSON.parse(readFileSync('raw/slots.json'));
const B = bookingsOf('raw/wix-bookings-all.txt');
const SVC = { '8a4722fd': '30m', '9542239d': '45m', '4d52163a': '60m', '97b47c8c': '90m', e5ba4fbc: '120m', '3d282abe': 'PRO60', '93a46072': 'PRO90', '23fa81db': 'PRO120', '10c00556': 'FoF' };
const P = [['30', 'pkg-discovery-30'], ['45', 'pkg-promo-45'], ['60', 'pkg-captain-60'], ['90', 'pkg-ultimate-90'], ['120', 'pkg-grand-120'], ['PRO60', 'pkg-pro-60'], ['PRO90', 'pkg-pro-90'], ['PRO120', 'pkg-assessment-prep-120'], ['FoF', 'pkg-fear-of-flying-90']];
const dates = qaDates();
const day = (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${d}T12:00:00Z`).getUTCDay()];
const hrs = (d) => ({ Fri: '09:00-16:30', Sat: '18:00-24:00' })[day(d)] || '09:30-23:30';
const fmt = (l) => l.map((b) => `${hm(b.s)}-${hm(b.e)} ${SVC[b.svc]}`).join(', ');
let summary = '| Date | Day | Confirmed (count) | Open starts 30/45/60/90/120 | PRO60/90/120 | FoF | Unusable min |\n|---|---|---|---|---|---|---|\n', detail = '', missingKeys = [];
const lostDays = [];
for (const d of dates) {
  const bk = B[d] || [];
  const g = bk.length ? gaps(d, bk) : [];
  const lost = g.reduce((a, x) => a + x.stranded, 0);
  if (lost) lostDays.push(`${d} ${day(d)}: ${lost} (${g.filter((x) => x.stranded).map((x) => `${x.from}-${x.to}`).join(', ')})`);
  const n = (p) => { const e = slots[`${d}|${p}`]; if (!e || e.status !== 200) { missingKeys.push(`${d}|${p}`); return '?'; } return e.starts.length; };
  summary += `| ${d} | ${day(d)} | ${bk.length} | ${P.slice(0, 5).map(([, p]) => n(p)).join(' / ')} | ${P.slice(5, 8).map(([, p]) => n(p)).join(' / ')} | ${n('pkg-fear-of-flying-90')} | ${lost} |\n`;
  detail += `\n### ${day(d)} ${d} (Wix hours ${hrs(d)})\n\n- Confirmed: ${bk.length ? fmt(bk) : 'none'}\n`;
  detail += bk.length ? `- Free time between bookings: ${g.map((x) => `${x.from}-${x.to} (${x.minutes} min${x.stranded ? `, **${x.stranded} unusable**` : ''})`).join('; ') || 'none'}\n` : '- Free time: whole opening window, nothing unusable\n';
  for (const [label, p] of P) {
    const e = slots[`${d}|${p}`];
    detail += `- ${label}: ${e?.status === 200 ? e.starts.join(' ') || 'no open starts' : 'NOT READ'}\n`;
  }
}
if (process.argv[2] === '--facts') console.log(JSON.stringify({ lostDays, missingKeys }, null, 1));
else writeFileSync('report.md', `${readFileSync('report-head.md', 'utf8')}\n## 4. Per-day table, all ${dates.length} dates\n\n${summary}\n### Day by day: start times and gaps\n${detail}\n${readFileSync('report-tail.md', 'utf8')}`);
