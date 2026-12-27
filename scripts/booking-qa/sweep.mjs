// usage: node sweep.mjs <outfile.json> <date,date|all> <pkg,pkg>   ('all' = QA_FROM..QA_TO, see oracle.mjs)   (resumable, 7s pacing, honours Retry-After)
import { readFileSync, writeFileSync } from 'node:fs';
import { fetchSlotsWithRetry } from './browser.mjs';
import { PKG, STAGING_ORIGIN as BASE, qaDates, toDate } from './oracle.mjs';
const [out, datesArg, pkgArg] = process.argv.slice(2);
if (!out || !datesArg || !pkgArg) {
  console.error('usage: node sweep.mjs <outfile.json> <date,date|all> <pkg,pkg>');
  process.exit(2);
}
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
  data[key] = await fetchSlotsWithRetry(`${BASE}/api/slots?date=${date}&packageId=${pkg}`, {
    attempts: 3,
    successDelayMs: 8000,
    previousFailures: data[key]?.failures || [],
    onAttempt: (entry) => {
      data[key] = entry;
      writeFileSync(out, JSON.stringify(data));
      if (entry.status !== 'ERR') console.log(key, entry.status, entry.starts?.length ?? '');
    },
  });
}
console.log('DONE');
