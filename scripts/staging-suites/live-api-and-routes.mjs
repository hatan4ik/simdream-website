/**
 * Modular read-only live API, security header, pure-Wix route, and browser smoke checks
 * invoked by `scripts/verify-staging-content.mjs` after a Wix tag publish.
 *
 * Every request is read-only (zero carts, bookings, emails, or CRM writes) and paced
 * to stay under Wix staging's HTTP 429 rate limit.
 */

import { addDaysYmd, isProductionOrigin, israelTodayYmd } from './shared.mjs';

export const BLOG_SSR_MAX_BYTES = 260_000;

export const CORE_LIVE_ROUTES = [
  '/experiences',
  '/pro',
  '/gifts',
  '/offers',
  '/subscriptions',
  '/fear-of-flying',
  '/workshops',
];

/**
 * Polls `GET /` until staging emits `x-simdream-release: <expectedVersion>`, proving the
 * Wix Worker edge has flipped to the exact deployed tag before running assertions.
 */
export async function checkReleaseVersion(base, context, expectedVersion, helpers) {
  const maxAttempts = 36;
  const pollMs = 5_000;
  let observed = '(missing)';
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const response = await helpers.requestGet(context, `${base}/`, { headers: { Cookie: helpers.cookieHeader } });
    observed = response.headers()['x-simdream-release'] ?? '(missing)';
    if (response.status() === 200 && observed === expectedVersion) {
      helpers.record('version', `deployed tag ${expectedVersion}`, true, `matched on attempt ${attempt}/${maxAttempts}`);
      return;
    }
    if (attempt < maxAttempts) await helpers.sleep(pollMs);
  }
  helpers.record(
    'version',
    `deployed tag ${expectedVersion}`,
    false,
    `expected x-simdream-release=${expectedVersion}, observed=${observed} after ${maxAttempts} polls`
  );
}

function cspConnectSrcAllows(csp, origin) {
  return csp
    .split(';')
    .map((directive) => directive.trim())
    .some((directive) => {
      if (!directive.startsWith('connect-src ')) return false;
      return directive.slice('connect-src '.length).split(/\s+/).includes(origin);
    });
}

/** Checks app-owned baseline security & host-aware robots headers on live Wix staging or production. */
export async function checkSecurityHeaders(base, context, helpers) {
  await helpers.sleep(helpers.pauseMs);
  const response = await helpers.requestGet(context, `${base}/`, { headers: { Cookie: helpers.cookieHeader } });
  const headers = response.headers();
  const csp = headers['content-security-policy'] ?? '';
  const isProd = isProductionOrigin(base);
  const robotsTag = headers['x-robots-tag'] ?? '';
  const robotsOk = isProd ? !/noindex/i.test(robotsTag) : /noindex/i.test(robotsTag);
  // Note: Wix's outer hosting proxy injects `x-powered-by: Express`; assert app-owned headers here.
  const ok =
    response.status() === 200 &&
    headers['x-content-type-options'] === 'nosniff' &&
    headers['x-frame-options'] === 'DENY' &&
    robotsOk &&
    /max-age=\d+/i.test(headers['strict-transport-security'] ?? '') &&
    csp.includes("frame-ancestors 'none'") &&
    cspConnectSrcAllows(csp, 'https://www.wixapis.com');
  helpers.record(
    'headers',
    isProd ? 'CSP, nosniff, DENY, indexable (no noindex), HSTS' : 'CSP, nosniff, DENY, noindex, HSTS',
    ok,
    `HTTP ${response.status()}, x-robots-tag=${robotsTag || '(none)'}, release=${headers['x-simdream-release'] ?? '(unset)'}`
  );
}

/** Verifies live Wix-backed API routes (read-only) and cache/auth contracts. */
export async function checkLiveApis(base, context, helpers) {
  // 1. /api/packages
  await helpers.sleep(helpers.pauseMs);
  const pkgRes = await helpers.requestGet(context, `${base}/api/packages`);
  const pkgBody = await pkgRes.json().catch(() => ({}));
  const pkgList = Array.isArray(pkgBody) ? pkgBody : pkgBody?.packages;
  helpers.record(
    'api',
    'GET /api/packages',
    pkgRes.status() === 200 && Array.isArray(pkgList) && pkgList.length >= 4,
    `HTTP ${pkgRes.status()}, packages=${Array.isArray(pkgList) ? pkgList.length : 0}`
  );

  // 2. /api/slots across upcoming days (live Wix Bookings Reader V2 + availability)
  let openDate = null;
  let openSlotCount = 0;
  let wixAuth = false;
  const today = israelTodayYmd();
  for (const offset of [2, 3, 4, 5]) {
    await helpers.sleep(helpers.pauseMs);
    const candidateDate = addDaysYmd(today, offset);
    const res = await helpers.requestGet(
      context,
      `${base}/api/slots?date=${candidateDate}&packageId=pkg-captain-60&includeEfficiency=true`
    );
    const body = await res.json().catch(() => ({}));
    const rawSlots = Array.isArray(body) ? body : body?.slots;
    const slots = Array.isArray(rawSlots) ? rawSlots.filter((s) => s?.available) : [];
    if (res.status() === 200 && slots.length > 0) {
      openDate = candidateDate;
      openSlotCount = slots.length;
      wixAuth = body?.wixBookingsAuthoritative === true;
      break;
    }
  }
  helpers.record(
    'api',
    'GET /api/slots (live Wix 60m departures)',
    Boolean(openDate) && openSlotCount > 0 && wixAuth,
    `date=${openDate ?? '(none)'}, openSlots=${openSlotCount}, wixAuthoritative=${String(wixAuth)}`
  );

  // 3. /api/slots with 40m native add-on (#12) & 0m quantity add-on (#14)
  const addonDate = openDate ?? addDaysYmd(today, 3);
  for (const addonId of ['addon-classical-eu', 'addon-extra-seat']) {
    await helpers.sleep(helpers.pauseMs);
    const res = await helpers.requestGet(
      context,
      `${base}/api/slots?date=${addonDate}&packageId=pkg-captain-60&addonIds=${addonId}`
    );
    const body = await res.json().catch(() => null);
    const slots = Array.isArray(body) ? body : body?.slots;
    helpers.record(
      'api',
      `GET /api/slots (${addonId})`,
      res.status() === 200 && Array.isArray(slots),
      `HTTP ${res.status()}, slots=${Array.isArray(slots) ? slots.length : 'invalid'}`
    );
  }

  // 4. /api/my-bookings refuses unauthenticated requests (pure Wix member auth)
  await helpers.sleep(helpers.pauseMs);
  const myRes = await helpers.requestGet(context, `${base}/api/my-bookings`);
  const myCc = myRes.headers()['cache-control'] ?? '';
  helpers.record(
    'api',
    'GET /api/my-bookings (unauthenticated 401 no-store)',
    myRes.status() === 401 && /no-store/i.test(myCc),
    `HTTP ${myRes.status()}, cache-control=${myCc || '(none)'}`
  );

  // 5. GET /api/subscriptions/checkout sets private, no-store (#11)
  await helpers.sleep(helpers.pauseMs);
  const subGetRes = await helpers.requestGet(context, `${base}/api/subscriptions/checkout?plan=flight-foundations-5x60`, {
    maxRedirects: 0,
  });
  const subCc = subGetRes.headers()['cache-control'] ?? '';
  helpers.record(
    'api',
    'GET /api/subscriptions/checkout (private, no-store)',
    [200, 303].includes(subGetRes.status()) && /private/i.test(subCc) && /no-store/i.test(subCc),
    `HTTP ${subGetRes.status()}, cache-control=${subCc || '(none)'}`
  );

  // 6. /api/offers/capabilities
  await helpers.sleep(helpers.pauseMs);
  const capRes = await helpers.requestGet(context, `${base}/api/offers/capabilities`);
  const capBody = await capRes.json().catch(() => ({}));
  helpers.record(
    'api',
    'GET /api/offers/capabilities',
    capRes.status() === 200 && typeof capBody?.birthdayDiscountEnforceable === 'boolean',
    `HTTP ${capRes.status()}, birthdayDiscountEnforceable=${String(capBody?.birthdayDiscountEnforceable)}`
  );

  // 7. /api/reviews?language=en
  await helpers.sleep(helpers.pauseMs);
  const revRes = await helpers.requestGet(context, `${base}/api/reviews?language=en`);
  const revBody = await revRes.json().catch(() => ({}));
  helpers.record(
    'api',
    'GET /api/reviews?language=en',
    revRes.status() === 200 && Number(revBody?.overallRating) > 0,
    `HTTP ${revRes.status()}, overallRating=${String(revBody?.overallRating)}, count=${String(revBody?.totalReviewsCount)}`
  );

  // 8. /api/blog?language=en (Wix Multilingual strips ?lang= at the edge)
  await helpers.sleep(helpers.pauseMs);
  const blogRes = await helpers.requestGet(context, `${base}/api/blog?language=en`);
  const blogBody = await blogRes.json().catch(() => ({}));
  const blogCc = blogRes.headers()['cache-control'] ?? '';
  helpers.record(
    'api',
    'GET /api/blog?language=en',
    blogRes.status() === 200 && blogBody?.language === 'en' && Number(blogBody?.count) >= 30 && /public/i.test(blogCc),
    `HTTP ${blogRes.status()}, lang=${String(blogBody?.language)}, count=${String(blogBody?.count)}, cache-control=${blogCc}`
  );
}

/** Verifies retired /admin 404, stripped /en/blog SSR payload (#6), /book/success (#18), and interactive routes. */
export async function checkLiveRoutes(base, context, browser, helpers) {
  // 1. /admin is retired (404)
  await helpers.sleep(helpers.pauseMs);
  const adminRes = await helpers.requestGet(context, `${base}/admin`, { headers: { Cookie: helpers.cookieHeader } });
  helpers.record('routes', 'GET /admin returns 404 (retired)', adminRes.status() === 404, `HTTP ${adminRes.status()}`);

  // 2. /en/blog SSR HTML stays lean (contentNodes stripped, #6)
  await helpers.sleep(helpers.pauseMs);
  const blogHtmlRes = await helpers.requestGet(context, `${base}/en/blog`, { headers: { Cookie: helpers.cookieHeader } });
  const blogHtml = await blogHtmlRes.text();
  const blogBytes = Buffer.byteLength(blogHtml, 'utf8');
  helpers.record(
    'routes',
    `GET /en/blog SSR payload < ${Math.round(BLOG_SSR_MAX_BYTES / 1000)} KB`,
    blogHtmlRes.status() === 200 && blogBytes < BLOG_SSR_MAX_BYTES,
    `HTTP ${blogHtmlRes.status()}, ${Math.round(blogBytes / 1024)} KB`
  );

  // 3. Core public routes return 200 without Worker runtime errors
  for (const route of CORE_LIVE_ROUTES) {
    await helpers.sleep(helpers.pauseMs);
    const res = await helpers.requestGet(context, `${base}${route}`, { headers: { Cookie: helpers.cookieHeader } });
    const body = await res.text();
    const ok = res.status() === 200 && !/Error while running user code/.test(body);
    helpers.record('routes', `GET ${route}`, ok, `HTTP ${res.status()}`);
  }

  // 4. Real Chromium smoke on key interactive pages (zero pageerrors, zero CSP violations, #8 & #18)
  const browserContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  if (helpers.attachStaticCache) await helpers.attachStaticCache(browserContext);
  const page = await browserContext.newPage();
  const pageErrors = [];
  const cspViolations = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (/Content Security Policy/i.test(msg.text())) cspViolations.push(msg.text());
  });

  const interactivePaths = ['/', '/book', '/login', '/dashboard', '/en/book/success', '/post/en/does-autopilot-land-alone'];
  for (const path of interactivePaths) {
    await helpers.sleep(Math.max(helpers.pauseMs, 2500));
    pageErrors.length = 0;
    cspViolations.length = 0;
    await helpers.open(base, page, path);
    await page.waitForTimeout(800);

    let extraOk = true;
    let extraDetail = '';
    if (path === '/en/book/success') {
      const text = await page.locator('main').innerText().catch(() => '');
      extraOk = !/15 minutes before/i.test(text);
      extraDetail = extraOk ? 'no stale 15m copy' : 'found stale "15 minutes before"';
    } else if (path === '/post/en/does-autopilot-land-alone') {
      const ctaButtons = await page.locator('article [data-ui-control="button"], main [data-ui-control="button"]').count();
      extraOk = ctaButtons >= 2;
      extraDetail = `ctaButtons=${ctaButtons}`;
    } else if (path === '/login') {
      const text = await page.locator('main').innerText().catch(() => '');
      extraOk = !/Demo Pilot|Demo Admin/i.test(text);
      extraDetail = extraOk ? 'pure Wix login' : 'legacy demo button found';
    }

    const ok = pageErrors.length === 0 && cspViolations.length === 0 && extraOk;
    helpers.record(
      'routes',
      `Chromium hydrate ${path}`,
      ok,
      `pageErrors=${pageErrors.length}, csp=${cspViolations.length}${extraDetail ? `, ${extraDetail}` : ''}`
    );
  }
  await browserContext.close();
}
