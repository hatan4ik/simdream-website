/**
 * Live Wix Staging QA Suite for SimDream Crew Club (Loyalty, Referrals & Upgrades).
 * Read-only & fail-closed security verification against `SimDream-Staging` only
 * (guarded by `resolveStagingBaseUrl()`). Zero bookings, carts, or credit mutations.
 *
 * Run via:
 *   npm run test:staging:loyalty
 *   npm run test:staging:docker -- --suite=loyalty
 */
import { chromium } from 'playwright';
import { resolveStagingBaseUrl } from './shared.mjs';

const PAUSE_MS = 700;
const EVIL_ORIGIN = 'https://evil.example';
const SECRET_LEAK_RE =
  /BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY|WIX_LOYALTY_CRON_SECRET|WIX_LOYALTY_REFERRAL_SECRET|WIX_BIRTHDAY_CLAIM_SECRET|claimSecret|cronSecret|referralSecret|privateKey/i;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function with429Retry(run, onRetry) {
  for (let attempt = 0; attempt <= 2; attempt += 1) {
    const response = await run();
    if (!response || response.status() !== 429) return response;
    if (attempt === 2) throw new Error('HTTP 429 from staging: stopping loyalty QA suite.');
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

async function checkApiSecurityMatrix(base, apiRequest, logResult) {
  await sleep(PAUSE_MS);
  const capRes = await with429Retry(() => apiRequest.get(`${base}/api/offers/capabilities`));
  const cap = await capRes.json().catch(() => ({}));
  logResult(
    'loyalty-api',
    'GET /api/offers/capabilities',
    capRes.status() === 200 &&
      typeof cap?.wixLoyaltyEnabled === 'boolean' &&
      typeof cap?.birthdayDiscountEnforceable === 'boolean' &&
      typeof cap?.wixBirthdayPricingProviderEnabled === 'boolean',
    `HTTP ${capRes.status()}, loyalty=${String(cap?.wixLoyaltyEnabled)}, bday=${String(cap?.birthdayDiscountEnforceable)}, provider=${String(cap?.wixBirthdayPricingProviderEnabled)}`
  );

  for (const path of ['/api/loyalty/account', '/api/loyalty/referral']) {
    await sleep(PAUSE_MS);
    const res = await with429Retry(() => apiRequest.get(`${base}${path}`));
    const cc = res.headers()['cache-control'] ?? '';
    logResult(
      'loyalty-api',
      `GET ${path} (unauthenticated 401 no-store)`,
      res.status() === 401 && /no-store/i.test(cc),
      `HTTP ${res.status()}, cache-control=${cc || '(none)'}`
    );
  }

  for (const path of ['/api/loyalty/convert-coupon', '/api/wix/loyalty/claim', '/api/loyalty/referral/claim']) {
    await sleep(PAUSE_MS);
    const res = await with429Retry(() =>
      apiRequest.post(`${base}${path}`, {
        headers: { 'Content-Type': 'application/json', Origin: EVIL_ORIGIN, 'Sec-Fetch-Site': 'cross-site' },
        data: {},
      })
    );
    logResult('loyalty-api', `POST ${path} (cross-origin 403)`, res.status() === 403, `HTTP ${res.status()}`);
  }

  await sleep(PAUSE_MS);
  const recRes = await with429Retry(() =>
    apiRequest.post(`${base}/api/wix/loyalty/reconcile-holds`, {
      headers: { 'Content-Type': 'application/json', Origin: base, 'Sec-Fetch-Site': 'same-origin' },
      data: {},
    })
  );
  logResult('loyalty-api', 'POST /api/wix/loyalty/reconcile-holds (unauthenticated 401)', recRes.status() === 401, `HTTP ${recRes.status()}`);

  for (const path of ['/api/wix/loyalty/webhooks/order-paid', '/api/wix/loyalty/webhooks/order-reversed']) {
    await sleep(PAUSE_MS);
    const res = await with429Retry(() =>
      apiRequest.post(`${base}${path}`, { headers: { 'Content-Type': 'text/plain' }, data: 'unsigned.invalid.jwt' })
    );
    const s = res.status();
    logResult('loyalty-api', `POST ${path} (unsigned 401|503)`, s === 401 || s === 503, `HTTP ${s}`);
  }

  await sleep(PAUSE_MS);
  const settleRes = await with429Retry(() =>
    apiRequest.post(`${base}/api/wix/loyalty/referrals/settle`, { headers: { 'Content-Type': 'application/json' }, data: {} })
  );
  const settleStatus = settleRes.status();
  logResult(
    'loyalty-api',
    'POST /api/wix/loyalty/referrals/settle (unauthenticated 401|503)',
    settleStatus === 401 || settleStatus === 503,
    `HTTP ${settleStatus}`
  );

  await sleep(PAUSE_MS);
  const healthRes = await with429Retry(() => apiRequest.get(`${base}/api/wix/loyalty/health`));
  const healthStatus = healthRes.status();
  logResult(
    'loyalty-api',
    'GET /api/wix/loyalty/health (unauthenticated 401|503)',
    healthStatus === 401 || healthStatus === 503,
    `HTTP ${healthStatus}`
  );
}

async function checkPublicPlacementAndLegal(base, browser, logResult) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  const openPage = async (path) => {
    await sleep(PAUSE_MS);
    consoleErrors.length = 0;
    pageErrors.length = 0;
    const response = await with429Retry(
      () => page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' }),
      () => page.goto('about:blank')
    );
    await page
      .waitForFunction(() => !document.documentElement.hasAttribute('data-language-pending'), null, { timeout: 20_000 })
      .catch(() => undefined);
    return response?.status() ?? 0;
  };

  try {
    for (const path of ['/crew-club', '/en/crew-club', '/ru/crew-club']) {
      const status = await openPage(path);
      const h1 = page.locator('main h1').first();
      await h1.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => null);
      const h1Text = (await h1.innerText().catch(() => '')).trim();
      const currencyBdis = await page.locator('main bdi[dir="ltr"]').filter({ hasText: /₪/ }).count();
      const rulesLinks = await page.locator('main a[href$="/rules#loyalty"]').count();
      const ok =
        status === 200 &&
        h1Text.length > 0 &&
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        currencyBdis > 0 &&
        rulesLinks > 0;
      logResult(
        'loyalty-ui',
        `GET ${path} (H1, bdi currency, /rules#loyalty)`,
        ok,
        `HTTP ${status}, h1=${h1Text.length > 0}, bdi₪=${currencyBdis}, rulesLinks=${rulesLinks}, err=${consoleErrors.length}/${pageErrors.length}`
      );
    }

    const placementChecks = [
      { path: '/offers', selector: '[data-offers-crew-club] a[href$="/crew-club"]', label: 'CrewClubBanner -> /crew-club' },
      { path: '/en/offers', selector: '[data-offers-crew-club] a[href$="/crew-club"]', label: 'CrewClubBanner -> /crew-club' },
      { path: '/', selector: '[data-home-crew-club] a[href$="/crew-club"]', label: 'HomeHero Crew Club -> /crew-club' },
      { path: '/en', selector: '[data-home-crew-club] a[href$="/crew-club"]', label: 'HomeHero Crew Club -> /crew-club' },
    ];
    for (const { path, selector, label } of placementChecks) {
      const status = await openPage(path);
      const visible = await page.locator(selector).first().waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false);
      logResult(
        'loyalty-ui',
        `GET ${path} (${label})`,
        status === 200 && visible && consoleErrors.length === 0 && pageErrors.length === 0,
        `HTTP ${status}, visible=${visible}, err=${consoleErrors.length}/${pageErrors.length}`
      );
    }

    for (const path of ['/rules#loyalty', '/en/rules#loyalty']) {
      const status = await openPage(path);
      const heading = page.locator('#loyalty h2').first();
      const visible = await heading.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false);
      const text = (await heading.innerText().catch(() => '')).trim();
      logResult(
        'loyalty-ui',
        `GET ${path} (Clause 16 #loyalty heading)`,
        status === 200 && visible && /16/.test(text) && consoleErrors.length === 0 && pageErrors.length === 0,
        `HTTP ${status}, visible=${visible}, heading="${text.slice(0, 40)}", err=${consoleErrors.length}/${pageErrors.length}`
      );
    }
  } finally {
    await context.close();
  }
}

async function checkAuthenticatedMemberSmoke(base, apiRequest, logResult) {
  const token = process.env.STAGING_MEMBER_TOKEN?.trim();
  if (!token) {
    console.log('INFO  [loyalty-member] Skipping authenticated member smoke (STAGING_MEMBER_TOKEN not set).');
    return;
  }

  for (const path of ['/api/loyalty/account', '/api/loyalty/referral']) {
    await sleep(PAUSE_MS);
    const res = await with429Retry(() =>
      apiRequest.get(`${base}${path}`, { headers: { Authorization: `Bearer ${token}` } })
    );
    const raw = await res.text();
    let body = null;
    try {
      body = JSON.parse(raw);
    } catch {
      body = null;
    }
    const cc = res.headers()['cache-control'] ?? '';
    const shapeOk = Boolean(body && typeof body === 'object' && !Array.isArray(body) && typeof body.enabled === 'boolean');
    const clean = !SECRET_LEAK_RE.test(raw) && !raw.includes(token);
    logResult(
      'loyalty-member',
      `GET ${path} (authenticated 200, valid shape, no leaks)`,
      res.status() === 200 && shapeOk && clean && /no-store/i.test(cc),
      `HTTP ${res.status()}, enabled=${String(body?.enabled)}, clean=${clean}, cache-control=${cc || '(none)'}`
    );
  }
}

async function checkLiveBackendHealthProbe(base, apiRequest, logResult) {
  const cronSecret = process.env.WIX_LOYALTY_CRON_SECRET?.trim();
  if (!cronSecret) {
    console.log('INFO  [loyalty-health] Skipping live Wix backend scope probe (WIX_LOYALTY_CRON_SECRET not set).');
    return;
  }

  await sleep(PAUSE_MS);
  const res = await with429Retry(() =>
    apiRequest.get(`${base}/api/wix/loyalty/health`, {
      headers: { Authorization: `Bearer ${cronSecret}` },
    })
  );
  const raw = await res.text();
  let body = null;
  try {
    body = JSON.parse(raw);
  } catch {
    body = null;
  }
  const clean = !SECRET_LEAK_RE.test(raw) && !raw.includes(cronSecret);
  const probesSummary =
    body && typeof body.probes === 'object' && body.probes
      ? Object.entries(body.probes)
          .map(([k, v]) => `${k}=${v?.ok ? 'ok' : `fail(${v?.status ?? 'err'})`}`)
          .join(', ')
      : 'no-probes';
  logResult(
    'loyalty-health',
    'GET /api/wix/loyalty/health (live Wix backend scope & program probe)',
    res.status() === 200 && body?.ok === true && clean,
    `HTTP ${res.status()}, ok=${String(body?.ok)}, clean=${clean} [${probesSummary}]`
  );
}

export async function runLoyaltyStagingSuite(browser, { baseUrl, record } = {}) {
  const base = resolveStagingBaseUrl(baseUrl).replace(/\/$/, '');
  const results = [];
  const logResult = (group, name, ok, detail = '') => {
    results.push({ group, name, ok, detail });
    if (typeof record === 'function') record(group, name, ok, detail);
    else console.log(`${ok ? 'PASS' : 'FAIL'}  [${group}] ${name}${detail ? ` | ${detail}` : ''}`);
  };

  console.log(`\n==================== LOYALTY STAGING QA SUITE (${base}) ====================`);
  const apiContext = await browser.newContext();
  try {
    await checkApiSecurityMatrix(base, apiContext.request, logResult);
    await checkPublicPlacementAndLegal(base, browser, logResult);
    await checkAuthenticatedMemberSmoke(base, apiContext.request, logResult);
    await checkLiveBackendHealthProbe(base, apiContext.request, logResult);
  } finally {
    await apiContext.close();
  }

  const passed = results.filter((entry) => entry.ok).length;
  const failed = results.length - passed;
  console.log(`\n==================== LOYALTY QA SUMMARY: ${passed}/${results.length} PASSED ====================`);
  return { passed, failed, total: results.length, results };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const browser = await chromium.launch({ headless: true });
  try {
    const summary = await runLoyaltyStagingSuite(browser);
    process.exitCode = summary.failed > 0 ? 1 : 0;
  } finally {
    await browser.close();
  }
}
