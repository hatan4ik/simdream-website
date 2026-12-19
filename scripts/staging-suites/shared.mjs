import { setTimeout as sleep } from 'node:timers/promises';

/**
 * Shared staging-default host guards, Israel calendar helpers, and 429 retry utility
 * for Playwright verification suites. Defaults to staging and refuses production
 * (`simdream.co.il` / `www.simdream.co.il`) unless `ALLOW_PROD_VERIFY=1` is explicitly set
 * for read-only post-deploy checks (`resolveStagingBaseUrl` always refuses production).
 */
export const STAGING_ORIGIN = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const PRODUCTION_ORIGINS = new Set(['https://simdream.co.il', 'https://www.simdream.co.il']);

export function isProductionOrigin(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return false;
  try {
    return PRODUCTION_ORIGINS.has(new URL(rawUrl).origin.toLowerCase());
  } catch {
    return false;
  }
}

export function assertStagingUrl(rawUrl = STAGING_ORIGIN, { allowProd = process.env.ALLOW_PROD_VERIFY === '1' } = {}) {
  let origin;
  try {
    origin = new URL(rawUrl).origin.toLowerCase();
  } catch {
    throw new Error(`Refusing to run against ${JSON.stringify(rawUrl)}: only the staging site ${STAGING_ORIGIN} is allowed.`);
  }
  if (origin === STAGING_ORIGIN) {
    return STAGING_ORIGIN;
  }
  if (allowProd && isProductionOrigin(origin)) {
    return origin;
  }
  throw new Error(
    isProductionOrigin(origin)
      ? `Refusing to run against production ${origin} without ALLOW_PROD_VERIFY=1.`
      : `Refusing to run against ${origin}: only the staging site ${STAGING_ORIGIN} is allowed.`
  );
}

export function resolveStagingBaseUrl(rawUrl = process.env.STAGING_BASE_URL || STAGING_ORIGIN) {
  try {
    return assertStagingUrl(rawUrl, { allowProd: false });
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

export { sleep };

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

/**
 * In-memory cache for immutable Next.js chunks and i18n JSON bundles shared across fresh
 * Playwright browser contexts in a single staging run. Prevents 20+ empty-cache contexts
 * from re-fetching the same static bundles and tripping Wix Hosting's per-IP 429 burst limit.
 * Non-200 responses (including 429) are never cached so retry logic sees them cleanly.
 */
export function createStaticAssetCache() {
  return new Map();
}

export async function attachStaticAssetCache(context, base, cache) {
  const handler = async (route) => {
    try {
      const request = route.request();
      if (request.method() !== 'GET') return await route.continue();
      const url = request.url();
      const hit = cache.get(url);
      if (hit) {
        return await route.fulfill({ status: hit.status, headers: hit.headers, body: hit.body });
      }
      const response = await with429Retry(() => route.fetch());
      const body = await response.body();
      const headers = response.headers();
      if (response.status() === 200) {
        cache.set(url, { status: 200, headers, body });
      }
      return await route.fulfill({ status: response.status(), headers, body });
    } catch {
      // Context/page may close while a background Next.js prefetch chunk is still in flight.
      await route.abort().catch(() => undefined);
    }
  };
  await context.route(`${base}/_next/static/**`, handler);
  await context.route(`${base}/data/i18n/**`, handler);
}

/** Opens a staging page with retry on both document and same-origin subresource HTTP 429s. */
export async function openStagingPage(base, page, path, { onRetry } = {}) {
  return with429Retry(
    async () => {
      let subresource429 = null;
      const onResponse = (response) => {
        if (response.status() === 429 && response.url().startsWith(base)) subresource429 = response;
      };
      page.on('response', onResponse);
      try {
        const response = await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
        if (response?.status() === 429) return response;
        await page
          .waitForFunction(() => !document.documentElement.hasAttribute('data-language-pending'), null, { timeout: 25_000 })
          .catch(() => undefined);
        return subresource429 ?? response;
      } finally {
        page.off('response', onResponse);
      }
    },
    {
      onRetry: async () => {
        await page.goto('about:blank');
        if (onRetry) await onRetry();
      },
    }
  );
}
