/**
 * Shared staging-only host guards, Israel calendar helpers, and 429 retry utility
 * for Playwright staging verification suites. Never allows running against production (simdream.co.il).
 */
export const STAGING_ORIGIN = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';

export function assertStagingUrl(rawUrl = STAGING_ORIGIN) {
  let origin;
  try {
    origin = new URL(rawUrl).origin;
  } catch {
    throw new Error(`Refusing to run against ${JSON.stringify(rawUrl)}: only the staging site ${STAGING_ORIGIN} is allowed.`);
  }
  if (origin.toLowerCase() !== STAGING_ORIGIN) {
    throw new Error(`Refusing to run against ${origin}: only the staging site ${STAGING_ORIGIN} is allowed.`);
  }
  return STAGING_ORIGIN;
}

export function resolveStagingBaseUrl(rawUrl = process.env.STAGING_BASE_URL || STAGING_ORIGIN) {
  try {
    assertStagingUrl(rawUrl);
    return rawUrl;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(2);
  }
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

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export async function with429Retry(
  run,
  { onRetry, stopMessage = 'HTTP 429 from staging: stopping (go slowly, then retry later).' } = {}
) {
  for (let attempt = 0; attempt <= 2; attempt += 1) {
    const response = await run();
    if (!response || response.status() !== 429) return response;
    if (attempt === 2) throw new Error(stopMessage);
    const retryAfterSec = Number(response.headers()['retry-after'] ?? 0);
    const waitMs =
      Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(Math.max(retryAfterSec * 1000, 15_000), 90_000)
        : 65_000 * (attempt + 1);
    console.log(`INFO  [rate-limit] HTTP 429 from staging; cooling down ${Math.round(waitMs / 1000)}s (retry ${attempt + 1}/2)`);
    await sleep(waitMs);
    if (onRetry) await onRetry();
  }
}
