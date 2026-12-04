// Run in the round folder. After-booking check: re-read snapshot vs the independent oracle with the bookings that existed at that moment.
// Needs raw/base-empty.txt: the Wix bookings before the round, same format as raw/wix-bookings-all.txt.
import { readFileSync, existsSync } from 'node:fs';
import { hm, expected, violations, bookingsOf, israelMinutes } from './oracle.mjs';
const LEN = { '8a4722fd': 30, '9542239d': 45, '4d52163a': 60, '97b47c8c': 90, e5ba4fbc: 120 };
const ledger = JSON.parse(readFileSync('ledger.json')).filter((e) => e.status === 'booked' && e.sent);
const booked = [];
for (const e of ledger) {
  if (e.status !== 'booked') continue;
  booked.push(e);
  const B = bookingsOf('raw/base-empty.txt');
  for (const x of booked) { const s = israelMinutes(x.sent.start); (B[x.date] ||= []).push({ s, e: s + LEN[x.sent.service], svc: x.sent.service }); }
  const bk = (B[e.date] || []).sort((a, b) => a.s - b.s);
  const f = `snapshots/${e.n}-${e.date}.json`;
  if (!existsSync(f)) { console.log(e.n, 'no snapshot yet'); continue; }
  const snap = JSON.parse(readFileSync(f));
  console.log(`\n#${e.n} ${e.date} picked ${e.startTime}, ${LEN[e.sent.service]}; day: ${bk.map((b) => `${hm(b.s)}-${hm(b.e)}`).join(' ')}`);
  for (const [key, v] of Object.entries(snap)) {
    if (key === 'bookedAt') continue;
    const pkg = key.split('|')[1];
    if (v.status !== 200) { console.log('  ', pkg, 'HTTP', v.status); continue; }
    const exp = expected(e.date, pkg, bk).map(hm);
    const bad = v.starts.map((s) => [s, violations(e.date, pkg, s, bk)]).filter(([, x]) => x.length);
    const missing = exp.filter((s) => !v.starts.includes(s)), extra = v.starts.filter((s) => !exp.includes(s));
    console.log('  ', pkg.slice(4), v.starts.join(' ') || '-', bad.length ? `| VIOLATION ${bad.map(([s, x]) => `${s}: ${x.join('; ')}`).join(' / ')}` : '| no violation', missing.length ? `| missing ${missing.join(' ')}` : '', extra.length ? `| extra ${extra.join(' ')}` : '');
  }
}
