/**
 * Read-only CONTENT verification of the deployed Wix staging site, run after a publish.
 *
 * Runs in the pinned Playwright Docker image, never in a personal browser profile:
 *   npm run test:staging:content:docker
 * or on the host (needs the Playwright browsers installed): npm run test:staging:content
 *
 * What it proves, with a real Chromium and real requests (no purchases, no writes):
 *   cookie   a request carrying a Cookie header is served (a bundle without esbuild's node-mode flag once
 *            answered HTTP 500 to every browser, 2026-11-24);
 *   article  every language of the sample blog articles returns its own title and its own canonical (a failed
 *            Wix lookup falls back to the Hebrew article, whose canonical is the Hebrew page);
 *   loop     opening a Hebrew article with English saved settles on it and does not bounce between translations;
 *   index    /en/blog and /ru/blog list their own language's articles;
 *   legal    /rules and /privacy-policy (he, en, ar) never hold a duplicate id, even with requestAnimationFrame
 *            delayed 800 ms, show no loading flash, scroll to their hash target, and do not overflow at 320 px;
 *   html     the served HTML of those pages has the text inline (no streamed hidden segment).
 *
 *   npm run test:staging:content:docker -- --only=cookie,article --article=does-autopilot-land-alone
 *
 * Target: defaults to staging (`STAGING_ORIGIN`); production (`simdream.co.il` / `www.simdream.co.il`)
 * requires `STAGING_BASE_URL` + `ALLOW_PROD_VERIFY=1` (or `--allow-prod`), and all other hosts are refused.
 * Requests are paced (staging answers HTTP 429 when pushed) and the run stops at the first 429.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import {
  checkLiveApis,
  checkLiveRoutes,
  checkReleaseVersion,
  checkSecurityHeaders,
} from './staging-suites/live-api-and-routes.mjs';
import {
  STAGING_ORIGIN,
  assertStagingUrl,
  attachStaticAssetCache,
  createStaticAssetCache,
  openStagingPage as open,
  sleep,
  with429Retry,
} from './staging-suites/shared.mjs';

export const DEFAULT_BASE_URL = STAGING_ORIGIN;
export { assertStagingUrl };
export const LANGUAGES = ['he', 'en', 'ru', 'fr', 'es', 'ar', 'de'];
export const DEFAULT_ARTICLES = ['does-autopilot-land-alone', 'boeing-737-simulator-beginners'];
export const LEGAL_PAGES = [
  { path: '/rules', id: 'changes' },
  { path: '/privacy-policy', id: 'cookies' },
];

const HEBREW = /[\u0590-\u05FF]/;
const ARABIC = /[\u0600-\u06FF]/;
const CYRILLIC = /[\u0400-\u04FF]/;
const PAUSE_MS = 1200;
const COOKIE_HEADER = 'simdream_smoke=1; _wixAB3=1';

/** The path a visitor opens for a blog article: the Hebrew master has no language prefix. */
export function articlePath(shortSlug, language) {
  return language === 'he' ? `/post/${shortSlug}` : `/post/${language}/${shortSlug}`;
}

/** A title is in the right language when it uses that language's script (and not another script). */
export function titleMatchesLanguage(title, language) {
  if (language === 'he') return HEBREW.test(title);
  if (language === 'ar') return ARABIC.test(title) && !HEBREW.test(title);
  if (language === 'ru') return CYRILLIC.test(title) && !HEBREW.test(title);
  return title.length > 0 && !HEBREW.test(title) && !ARABIC.test(title) && !CYRILLIC.test(title);
}

const results = [];

function record(group, name, ok, detail = '') {
  results.push({ group, name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${group}] ${name}${detail ? ` | ${detail}` : ''}`);
}

function guard429(response) {
  if (response.status() === 429) throw new Error('HTTP 429 from staging: stopping (go slowly, then retry later).');
}

const requestGet = (context, url, options) => with429Retry(() => context.request.get(url, options));
const requestPost = (context, url, options) => with429Retry(() => context.request.post(url, options));

async function checkCookie(base, context) {
  const response = await requestGet(context, `${base}/`, { headers: { Cookie: COOKIE_HEADER } });
  const body = await response.text();
  record('cookie', 'GET / with a Cookie header', response.status() === 200 && !/Error while running user code/.test(body), `HTTP ${response.status()}`);
}

async function checkArticles(base, context, articles) {
  for (const short of articles) {
    for (const language of LANGUAGES) {
      await sleep(PAUSE_MS);
      const path = articlePath(short, language);
      const response = await requestGet(context, `${base}${path}`, { headers: { Cookie: COOKIE_HEADER } });
      const html = await response.text();
      const title = /<title>([^<]*)/.exec(html)?.[1] ?? '';
      const canonical = /rel="canonical" href="([^"]*)"/.exec(html)?.[1] ?? '';
      const canonicalPath = canonical ? new URL(canonical).pathname : '(none)';
      const ok = response.status() === 200 && canonicalPath === path && titleMatchesLanguage(title, language);
      record('article', path, ok, `HTTP ${response.status()}, canonical ${canonicalPath}, title "${title.slice(0, 36)}"`);
    }
  }
}

const staticAssetCache = createStaticAssetCache();

async function createCachedContext(browser, base, options) {
  const context = await browser.newContext(options);
  await attachStaticAssetCache(context, base, staticAssetCache);
  return context;
}

/** Init script: the visitor's saved site language. It receives the value as an argument (init scripts are serialized). */
const setSavedLanguage = (language) => {
  try {
    window.localStorage.setItem('simdream_lang', language);
  } catch {
    /* storage unavailable */
  }
};

async function checkLanguageLoop(base, browser, short) {
  const context = await createCachedContext(browser, base, { viewport: { width: 1280, height: 900 } });
  await context.addInitScript(setSavedLanguage, 'en');
  const page = await context.newPage();
  const visited = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
  });
  const path = articlePath(short, 'he');
  await open(base, page, path, { onRetry: () => { visited.length = 0; } });
  await page.waitForTimeout(4000);
  const state = await page.evaluate(() => ({ saved: localStorage.getItem('simdream_lang'), history: history.length, path: location.pathname }));
  const stayed = visited.every((entry) => entry === path) && state.path === path;
  record('loop', `Hebrew article with English saved (${path})`, stayed && visited.length <= 3 && state.history <= 4 && state.saved === 'he', `navigations ${visited.length}, history ${state.history}, saved ${state.saved}`);
  await context.close();
}

async function checkBlogIndex(base, browser) {
  for (const language of ['en', 'ru']) {
    await sleep(PAUSE_MS);
    const context = await createCachedContext(browser, base, { viewport: { width: 1280, height: 900 } });
    await context.addInitScript(setSavedLanguage, language);
    const page = await context.newPage();
    await open(base, page, `/${language}/blog`);
    // /<lang>/blog SSR-renders the requested language directly; wait until the hydrated list has settled with zero Hebrew cards.
    const startedAt = Date.now();
    await page
      .waitForFunction(
        () => {
          const links = [...document.querySelectorAll('a[href*="/post/"]')];
          return links.length >= 30 && !links.some((a) => /[\u0590-\u05FF]/.test(a.textContent ?? ''));
        },
        null,
        { timeout: 25_000 }
      )
      .catch(() => undefined);
    const settledMs = Date.now() - startedAt;
    const info = await page.evaluate(() => {
      const links = [...document.querySelectorAll('a[href*="/post/"]')];
      return { hrefs: [...new Set(links.map((a) => a.getAttribute('href')))], hebrew: links.some((a) => /[\u0590-\u05FF]/.test(a.textContent ?? '')), lang: document.documentElement.lang };
    });
    const ok = info.hrefs.length >= 30 && info.hrefs.every((href) => href.startsWith(`/post/${language}/`)) && !info.hebrew && info.lang === language;
    record('index', `/${language}/blog`, ok, `${info.hrefs.length} article links, html lang ${info.lang}, Hebrew cards ${info.hebrew}, list settled after ${settledMs} ms`);
    await context.close();
  }
}

async function checkLegal(base, browser, language, { path, id }, { stall = false, width = 1280 } = {}) {
  await sleep(PAUSE_MS);
  const context = await createCachedContext(browser, base, { viewport: { width, height: width < 500 ? 700 : 900 } });
  await context.addInitScript(
    ({ language: lang, stall: delay, id: target }) => {
      try {
        window.localStorage.setItem('simdream_lang', lang);
      } catch {
        /* storage unavailable */
      }
      if (delay) {
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (callback) => {
          setTimeout(() => raf(callback), 800);
          return 0;
        };
      }
      window.__duplicates = new Set();
      window.__maxTarget = 0;
      setInterval(() => {
        const seen = new Set();
        for (const element of document.querySelectorAll('[id]')) {
          if (seen.has(element.id)) window.__duplicates.add(element.id);
          seen.add(element.id);
        }
        window.__maxTarget = Math.max(window.__maxTarget, document.querySelectorAll(`#${target}`).length);
      }, 20);
    },
    { language, stall, id }
  );
  const page = await context.newPage();
  await open(base, page, `${path}#${id}`);
  await page
    .waitForFunction(
      ({ expectedLang, targetId }) => {
        if (document.documentElement.lang !== expectedLang) return false;
        if (document.querySelector('[role="status"]')) return false;
        const main = document.querySelector('main')?.innerText ?? '';
        if (expectedLang === 'en' && /[\u0590-\u05FF]/.test(main)) return false;
        if (expectedLang === 'ar' && (!/[\u0600-\u06FF]/.test(main) || /[\u0590-\u05FF]/.test(main))) return false;
        const el = document.getElementById(targetId);
        if (!el) return false;
        const top = el.getBoundingClientRect().top;
        return top >= 0 && top < window.innerHeight;
      },
      { expectedLang: language, targetId: id },
      { timeout: stall ? 15_000 : 12_000 }
    )
    .catch(() => undefined);
  await page.waitForTimeout(stall ? 900 : 300);
  const info = await page.evaluate((target) => {
    const main = document.querySelector('main')?.innerText ?? '';
    const element = document.getElementById(target);
    return {
      duplicates: [...window.__duplicates],
      maxTarget: window.__maxTarget,
      count: document.querySelectorAll(`#${target}`).length,
      fallback: Boolean(document.querySelector('[role="status"]')),
      top: element ? element.getBoundingClientRect().top : null,
      viewport: innerHeight,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      hebrew: /[\u0590-\u05FF]/.test(main),
      arabic: /[\u0600-\u06FF]/.test(main),
      lang: document.documentElement.lang,
    };
  }, id);
  const scriptOk = language === 'en' ? !info.hebrew && !info.arabic : language === 'ar' ? !info.hebrew && info.arabic : true;
  const ok =
    info.duplicates.length === 0 && info.maxTarget <= 1 && info.count === 1 && !info.fallback &&
    info.top !== null && info.top >= 0 && info.top < info.viewport && info.overflow <= 0 && info.lang === language && scriptOk;
  const variant = `${language}${stall ? ', rAF +800ms' : ''}${width < 500 ? `, ${width}px` : ''}`;
  record(
    'legal',
    `${path}#${id} (${variant})`,
    ok,
    `duplicates [${info.duplicates.join(',')}], #${id} max ${info.maxTarget} final ${info.count}, fallback ${info.fallback}, top ${Math.round(info.top ?? -1)}px, overflow ${info.overflow}px, lang=${info.lang}, hebrew=${info.hebrew}, arabic=${info.arabic}`
  );
  await context.close();
}

async function checkServedHtml(base, context) {
  for (const { path, id } of LEGAL_PAGES) {
    await sleep(PAUSE_MS);
    const response = await requestGet(context, `${base}${path}`, { headers: { Cookie: COOKIE_HEADER } });
    const html = await response.text();
    const hidden = (html.match(/id="S:\d+"/g) ?? []).length;
    const templates = (html.match(/id="B:\d+"/g) ?? []).length;
    const target = (html.match(new RegExp(`id="${id}"`, 'g')) ?? []).length;
    record('html', `${path} served HTML`, response.status() === 200 && hidden === 0 && templates === 0 && target === 1, `streamed segments ${hidden}, fallback templates ${templates}, id="${id}" x${target}`);
  }
}

async function checkSameOriginCheckout(base, context) {
  const verSrc = readFileSync(new URL('../lib/legal/versions.ts', import.meta.url), 'utf8');
  const readVer = (key) => verSrc.match(new RegExp(`${key}\\s*=\\s*['"]([^'"]+)['"]`))?.[1] ?? '';
  const consent = { consentAccepted: true, legalDocumentVersion: readVer('LEGAL_DOCUMENT_VERSION'), consentVersion: readVer('CONSENT_VERSION') };
  if (!consent.legalDocumentVersion || !consent.consentVersion) throw new Error('Missing legal/consent versions in lib/legal/versions.ts');
  for (const planId of ['pro-interview-3x90', 'flight-foundations-5x60']) {
    await sleep(PAUSE_MS);
    const response = await requestPost(context, `${base}/api/subscriptions/checkout`, {
      headers: { 'Content-Type': 'application/json', Origin: base, 'Sec-Fetch-Site': 'same-origin' },
      data: { planId, language: 'en', ...consent },
    });
    const body = await response.json().catch(() => ({}));
    const cc = response.headers()['cache-control'] ?? '';
    const ok =
      response.status() === 200 &&
      body.wixConnected === true &&
      typeof body.checkoutUrl === 'string' &&
      !body.checkoutUrl.includes('/contact') &&
      /private/i.test(cc) &&
      /no-store/i.test(cc);
    record(
      'checkout',
      `same-origin POST /api/subscriptions/checkout (${planId})`,
      ok,
      `HTTP ${response.status()}, wixConnected=${String(body.wixConnected)}, cache-control=${cc || '(none)'}`
    );
  }
}

function formatSummaryMarkdown(base, expectedVersion) {
  const passed = results.filter((entry) => entry.ok).length;
  const failed = results.length - passed;
  const lines = [
    `### Staging post-deploy verification (\`${expectedVersion ?? 'live'}\`)`,
    `- Target: ${base}`,
    `- Result: **${passed}/${results.length} passed** (${failed} failed)`,
    '',
    '| Group | Check | Result |',
    '| :--- | :--- | :--- |',
    ...results.map(
      (entry) =>
        `| \`${entry.group}\` | ${entry.name.replace(/\\/g, '\\\\').replace(/\|/g, '\\|')} | ${entry.ok ? '✅ pass' : '❌ fail'} |`
    ),
    '',
  ];
  return lines.join('\n');
}

async function main() {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      'expect-version': { type: 'string' },
      'summary-file': { type: 'string' },
      'allow-prod': { type: 'boolean', default: false },
      only: { type: 'string' },
      article: { type: 'string' },
    },
    strict: true,
  });
  const allowProd = values['allow-prod'] || process.env.ALLOW_PROD_VERIFY === '1';
  const base = assertStagingUrl(process.env.STAGING_BASE_URL || DEFAULT_BASE_URL, { allowProd });
  const expectedVersion = values['expect-version'];
  const summaryFile = values['summary-file'];
  const defaultGroups = [
    ...(expectedVersion ? ['version'] : []),
    'cookie',
    'headers',
    'api',
    'routes',
    'article',
    'loop',
    'index',
    'legal',
    'html',
    'checkout',
  ];
  const only = new Set((values.only ?? defaultGroups.join(',')).split(','));
  const articles = (values.article ?? DEFAULT_ARTICLES.join(',')).split(',');
  console.log(`Staging verification against ${base}${expectedVersion ? ` (expecting ${expectedVersion})` : ''}`);

  const helpers = {
    cookieHeader: COOKIE_HEADER,
    pauseMs: PAUSE_MS,
    sleep,
    guard429,
    requestGet,
    record,
    open,
    attachStaticCache: (ctx) => attachStaticAssetCache(ctx, base, staticAssetCache),
  };

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    if (only.has('version') && expectedVersion) await checkReleaseVersion(base, context, expectedVersion, helpers);
    if (only.has('cookie')) await checkCookie(base, context);
    if (only.has('headers')) await checkSecurityHeaders(base, context, helpers);
    if (only.has('api')) await checkLiveApis(base, context, helpers);
    if (only.has('routes')) await checkLiveRoutes(base, context, browser, helpers);
    if (only.has('article')) await checkArticles(base, context, articles);
    if (only.has('loop')) await checkLanguageLoop(base, browser, articles[0]);
    if (only.has('index')) await checkBlogIndex(base, browser);
    if (only.has('legal')) {
      for (const page of LEGAL_PAGES) {
        for (const language of ['he', 'en', 'ar']) await checkLegal(base, browser, language, page);
        await checkLegal(base, browser, 'he', page, { stall: true });
        await checkLegal(base, browser, 'en', page, { stall: true });
        await checkLegal(base, browser, 'he', page, { width: 320 });
      }
    }
    if (only.has('html')) await checkServedHtml(base, context);
    if (only.has('checkout')) await checkSameOriginCheckout(base, context);
    await context.close();
  } finally {
    await browser.close();
  }

  if (summaryFile) {
    writeFileSync(summaryFile, formatSummaryMarkdown(base, expectedVersion), 'utf8');
  }

  const failed = results.filter((entry) => !entry.ok);
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed of ${results.length} checks.`);
  if (failed.length > 0) {
    for (const entry of failed) console.log(`  FAILED [${entry.group}] ${entry.name}`);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(String(error?.message ?? error));
    process.exit(1);
  });
}
