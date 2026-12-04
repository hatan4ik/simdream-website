// usage: node sweep.mjs <outfile.json> <date,date|all> <pkg,pkg>   ('all' = QA_FROM..QA_TO, see oracle.mjs)   (resumable, 7s pacing, honours Retry-After)
import { readFileSync, writeFileSync } from 'node:fs';
import { PKG, qaDates, toDate, toHm } from './oracle.mjs';
const BASE = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const [out, datesArg, pkgArg] = process.argv.slice(2);
if (!out || !datesArg || !pkgArg) {
  console.error('usage: node sweep.mjs <outfile.json> <date,date|all> <pkg,pkg>');
  process.exit(2);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rawDates = datesArg === 'all' ? qaDates() : datesArg.split(',');
const dates = rawDates.map((raw) => {
  const parsed = toDate(raw);
  if (!parsed) {
    console.error(`invalid date: ${raw}`);
    process.exit(2);
  }
  return parsed;
});
const allowedPkgs = Object.keys(PKG);
const pkgs = pkgArg.split(',').map((raw) => {
  const matched = allowedPkgs.find((allowed) => allowed === raw);
  if (!matched) {
    console.error(`unknown packageId: ${raw}`);
    process.exit(2);
  }
  return matched;
});
let data = {};
try {
  data = JSON.parse(readFileSync(out, 'utf8'));
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}
for (const date of dates) for (const pkg of pkgs) {
  const key = `${date}|${pkg}`;
  if (data[key]?.status === 200) continue;
  for (let attempt = 1; attempt <= 3; attempt++) {
    let r, body;
    try { r = await fetch(`${BASE}/api/slots?date=${date}&packageId=${pkg}`); body = await r.text(); }
    catch { data[key] = { status: 'ERR' }; await sleep(20000); continue; }
    const status = Number(r.status);
    const entry = { status, at: new Date().toISOString(), attempt };
    if (status === 200) {
      const j = JSON.parse(body); const list = Array.isArray(j) ? j : j.slots;
      const open = Array.isArray(list) ? list.filter((s) => s && s.available === true) : [];
      entry.starts = open.map((s) => toHm(s.startTime)).filter(Boolean);
      entry.ends = open.map((s) => toHm(s.endTime)).filter(Boolean);
    }
    entry.failures = [...(data[key]?.failures || []), ...(status === 200 ? [] : [status])];
    data[key] = entry;
    writeFileSync(out, JSON.stringify(data));
    console.log(key, status, entry.starts?.length ?? '');
    const retryAfter = Number(r.headers.get('retry-after') || 0);
    await sleep(status === 200 ? 8000 : Math.max((Number.isFinite(retryAfter) ? retryAfter : 0) * 1000, 30000 * attempt));
    if (status === 200) break;
  }
}
console.log('DONE');
