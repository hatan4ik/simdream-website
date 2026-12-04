// usage: node sweep.mjs <outfile.json> <date,date|all> <pkg,pkg>   ('all' = QA_FROM..QA_TO, see oracle.mjs)   (resumable, 7s pacing, honours Retry-After)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { qaDates } from './oracle.mjs';
const BASE = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const [out, datesArg, pkgArg] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dates = datesArg === 'all' ? qaDates() : datesArg.split(',');
const data = existsSync(out) ? JSON.parse(readFileSync(out)) : {};
for (const date of dates) for (const pkg of pkgArg.split(',')) {
  const key = `${date}|${pkg}`;
  if (data[key]?.status === 200) continue;
  for (let attempt = 1; attempt <= 3; attempt++) {
    let r, body;
    try { r = await fetch(`${BASE}/api/slots?date=${date}&packageId=${pkg}`); body = await r.text(); }
    catch (e) { data[key] = { status: 'ERR', error: String(e.message) }; await sleep(20000); continue; }
    const entry = { status: r.status, at: new Date().toISOString(), attempt };
    if (r.status === 200) {
      const j = JSON.parse(body); const list = Array.isArray(j) ? j : j.slots;
      entry.starts = list.filter((s) => s.available).map((s) => s.startTime);
      entry.ends = list.filter((s) => s.available).map((s) => s.endTime);
    } else entry.body = body.slice(0, 200);
    entry.failures = [...(data[key]?.failures || []), ...(r.status === 200 ? [] : [r.status])];
    data[key] = entry;
    writeFileSync(out, JSON.stringify(data));
    console.log(key, r.status, entry.starts?.length ?? '');
    await sleep(r.status === 200 ? 8000 : Math.max(Number(r.headers.get('retry-after') || 0) * 1000, 30000 * attempt));
    if (r.status === 200) break;
  }
}
console.log('DONE');
