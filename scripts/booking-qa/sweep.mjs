// usage: node sweep.mjs <outfile.json> <date,date|all> <pkg,pkg>   ('all' = QA_FROM..QA_TO, see oracle.mjs)   (resumable, 7s pacing, honours Retry-After)
import { readFileSync, writeFileSync } from 'node:fs';
import { PKG, qaDates } from './oracle.mjs';
const BASE = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const [out, datesArg, pkgArg] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
const dates = (datesArg === 'all' ? qaDates() : datesArg.split(',')).map(toDate).filter(Boolean);
const pkgs = pkgArg.split(',').filter((p) => Object.prototype.hasOwnProperty.call(PKG, p));
let data = {};
try { data = JSON.parse(readFileSync(out, 'utf8')); } catch {}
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
