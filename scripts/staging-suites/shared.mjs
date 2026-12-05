/**
 * Shared staging-only host guard and Israel calendar helpers for Playwright purchase suites.
 * Never allows running against production (simdream.co.il).
 */
export const STAGING_ORIGIN = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';

export function resolveStagingBaseUrl(rawUrl = process.env.STAGING_BASE_URL || STAGING_ORIGIN) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    console.error(`Refusing to run staging purchase suite: invalid STAGING_BASE_URL "${rawUrl}".`);
    process.exit(2);
  }
  if (parsed.origin !== STAGING_ORIGIN) {
    console.error(`Refusing to run the purchase suite against ${rawUrl}: only the staging site (${STAGING_ORIGIN}) is allowed.`);
    process.exit(2);
  }
  return rawUrl;
}

export function israelTodayYmd() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function addDaysYmd(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function nextWeekdayYmd(targetDow, minDaysAhead = 1) {
  const today = israelTodayYmd();
  for (let offset = minDaysAhead; offset <= minDaysAhead + 14; offset += 1) {
    const candidate = addDaysYmd(today, offset);
    const [y, m, d] = candidate.split('-').map(Number);
    if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === targetDow) return candidate;
  }
  return addDaysYmd(today, minDaysAhead);
}
