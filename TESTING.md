# Testing

One command runs the entire quality framework:

```bash
npm ci
npx playwright install --with-deps   # once per machine
npm run test:all
```

No secrets, Wix API credentials, or SendGrid keys are needed. Every test runs in a sandbox (see [The sandbox](#the-sandbox)), so a run can't charge a card, send an email or touch real data.

## What is covered

| Layer | Tool | Location | Guards |
| --- | --- | --- | --- |
| Unit / domain | Vitest, fast-check | `tests/unit` | Scheduler and gap optimiser, pricing, validation, Israel clock, Wix adapters & birthday provider, loyalty & referral rules, catalog and i18n integrity |
| API integration | Vitest | `tests/integration` | Route handler contracts: slots, packages, Wix checkout/vouchers, loyalty & referrals, contact, workshops, Ground School, refund requests, blog, reviews, members, body-byte caps |
| Security | Vitest | `tests/security` | Authorization matrix, input fuzzing, error disclosure, secrets hygiene (including client bundle scan) |
| Reliability | Vitest | `tests/reliability` | DST and midnight calendar edges |
| Browser journeys | Playwright | `tests/e2e` | Booking (storefront and wizard), success page, vouchers, workshops, contact, member handoff, language and theme, navigation, mobile. The shared suite runs on Chromium, Firefox and WebKit; Pixel 7 and iPhone 15 run the dedicated touch journey `tests/e2e/mobile.spec.ts`, because phones get the Guided Wizard only and never show the desktop Express Shop. In `ci.yml`, `e2e` runs Chromium and `mobile-chrome` on pull requests, while `e2e-cross-browser` (Firefox, WebKit shards, `mobile-safari`) runs on PRs with the `cross-browser` label and in `nightly.yml` |
| Accessibility | Playwright, axe-core | `tests/a11y` | WCAG 2.x AA scans in all three themes (Cockpit Night, Brand Daylight, Clean Studio; `SCAN_THEMES` in `tests/a11y/support/scan-keys.ts`): every public route (English and Hebrew; Arabic on the main funnel), booking states, success, member/login, 404 pages, keyboard paths, and mobile |
| Usability | Playwright | `tests/usability` | Hydration (including on a later day than the build), forms, i18n and RTL (including the member area in all seven languages), header theme switch and header fit in all seven languages, layout stability (CLS), reduced motion, page structure, responsive layout from 320 to 1280px |
| Security (browser) | Playwright | `tests/security-web` | Response headers and CSP, access control, information disclosure |
| Resilience | Playwright | `tests/resilience` | Slot loading and checkout under slow, failing and offline networks |
| Visual | Playwright | `tests/visual` | Screenshot baselines for key pages |
| Load smoke | autocannon | `tests/load/smoke.ts` | p99 latency budgets for the hot endpoints |
| Lighthouse | `@lhci/cli` via npx | `tests/perf` | Accessibility, SEO, performance and best-practice scores; LCP, CLS and TBT budgets on `/`, `/book` and `/pro` (median of three desktop runs) |

## Commands

| Command | What it runs |
| --- | --- |
| `npm run lint` | Strict TypeScript check plus deterministic rejection of unsafe `any` escapes and TypeScript suppression directives in application source. |
| `npm run check:unused-exports` | Report-only, compiler-backed list of the `lib/` and `components/` exports no other file imports (through barrels, `import type`, `import()` and `app/` included), in about 6 s; `-- --max <n>` exits 1 when more than `n` are listed. Not yet a CI gate. |
| `npm run test:all` | Typecheck and type hygiene, Vitest with coverage, sandboxed build, e2e on Chromium, a11y, usability, security-web, resilience, visual and load. Writes `test-results/quality-report.md`. |
| `npm run test:quick` | Typecheck/type hygiene and Vitest only: seconds, no build, no browser |
| `npm run test:full` | `test:all` on all five browser projects, plus Lighthouse |
| `npm run test:all -- --no-build` | Reuses the current test build in `.next-test` |
| `npm run test:all -- --bail` | Stops at the first failing stage |
| `npm run test:report` | Rebuilds the quality report from existing results |
| `npm test` / `test:unit` / `test:integration` | Vitest: everything, or one project |
| `npm run test:security` / `test:reliability` | The Vitest project plus its browser counterpart |
| `npm run test:coverage` | Vitest with coverage thresholds |
| `npm run test:build` | A production build with every secret blanked |
| `npm run test:e2e` | Browser journeys on all five projects. Locally this runs every `tests/e2e` spec on the phone projects too, so desktop-only Express Shop journeys fail there by design; CI limits Pixel 7 and iPhone 15 to `tests/e2e/mobile.spec.ts` |
| `npm run test:a11y` / `test:usability` / `test:visual` | One browser quality project |
| `npm run test:a11y:baseline` | Re-records the accessibility baseline after a fix |
| `npm run test:visual:update` | Re-records Linux screenshot baselines in the pinned Playwright Docker image. The build runs on a private copy inside the container; only the snapshots are copied back, as the whole `visual.spec.ts-snapshots` directory (`cp -R`), so run it **before** refreshing darwin baselines with `--update-snapshots=changed`: a darwin snapshot changed while the container is running is overwritten by the copy-back. |
| `npm run test:load` / `test:lighthouse` | Starts a sandboxed server and runs the load smoke or Lighthouse |
| `npm run docs:verify` / `docs:genesis` | Fails unless canonical [`GENESIS.md`](GENESIS.md) still covers every route, environment variable, catalog price, domain function, module, component, test script and AGENTS.md invariant—and has a reviewed source fingerprint. Also runs in `test:all`, `test:quick` and CI. |
| `npm run agents:sync` / `agents:verify` | Syncs (`sync`) or checks (`verify`) Antigravity (`.agents/rules/`, `.agents/skills/simdream-*`) and Claude Code (`.claude/rules/`, `.claude/skills/simdream-*`) harness-native rules and symlink-free skill copies via `scripts/sync-agent-configs.ts` (also asserted by `tests/unit/agent-config-sync.test.ts`). |
| `tests/security/secrets-hygiene.test.ts` | Scans the production client bundle (`.next-test/static`, or `.next/static` when that is the only build) for server-only names and secret-shaped values. Without any build the bundle suite skips; the CI build job runs it with `REQUIRE_CLIENT_BUNDLE=1` right after `npm run test:build`, where a missing bundle fails. |
| Git history secret scan | The `secret-scan` CI job uses Gitleaks to block secrets introduced by every pull request and `main` push. It extends provider rules with a Wix Headless API-key rule. [`security-history-audit.yml`](.github/workflows/security-history-audit.yml) is the separately owner-triggered full-history audit; historical findings require rotation and a reviewed remediation, never a broad allowlist. |
| `npm run docs:genesis:stamp` | Re-stamps the canonical document after a human source review. Use only after verifying the code change is accurately reflected in `GENESIS.md`; CI rejects a stale fingerprint. The fingerprint hashes only files git would commit (tracked, or untracked and not ignored), so a stamp made locally matches the clean checkout CI verifies; git-ignored output such as `tests/perf/reports/` never affects it. |

Browser tests run against a sandboxed **production build** in `.next-test`. That's a separate folder from `.next`, so tests never disturb a server you started with `npm run start`. Run `npm run test:build` after changing app code; a direct `npx playwright test` refuses to run on a missing or out-of-date test build (`PW_ALLOW_STALE_BUILD=1` overrides it). `test:all` rebuilds for you.

To run a single file or project, use the `--project=name` form. A bare `--project name` swallows the file argument.

```bash
npx vitest run tests/unit/israel-clock.test.ts
npx playwright test --project=chromium tests/e2e/booking-recreational.spec.ts
npx playwright test --project=usability --ui      # interactive runner
```

## The sandbox

`tests/support/test-env.ts` is the single source of truth.

- `SANDBOX_ENV` blanks every external secret (Wix, SendGrid, Google). An accidental `.env.local` can never leak into a test.
- Production routes fail closed without live Wix availability or SendGrid. Browser test servers opt into deterministic offline slots and simulated SendGrid with `ALLOW_IN_MEMORY_STORE=true` (`SERVER_SANDBOX_ENV`). Production never sets it.
- Browser test servers also use a triple-gated `.next-test` marker (`SIMDREAM_TEST_RATE_LIMIT_BYPASS=true` + `ALLOW_IN_MEMORY_STORE=true` + `NEXT_DIST_DIR=.next-test`) so parallel Playwright journeys do not trip per-isolate rate limits; Vitest continues to exercise the actual rate-limit boundary and production never receives that marker.
- `TZ` is pinned to `Asia/Jerusalem`, the business's time zone. Tests that go through the app harness (`tests/support/app.ts`) get a clock frozen at 2026-11-01 08:00 Israel time unless the test chooses another moment. `tests/support/vitest.setup.ts` restores real timers after every test, so a test that calls library code directly with a fixed date must pin the clock itself in a `beforeEach` (a `beforeAll` lasts for one test only): the slot engine closes departures that already left on today's date, and `wix-dynamic-availability.test.ts` broke `main` that way on its own date. Browser tests read live availability through `tests/e2e/pages/schedule-api.ts` instead of hardcoding dates.

### Writing a Vitest test

`loadApp()` in `tests/support/app.ts` loads the real route handlers with a fresh in-memory rate limiter and a frozen clock:

```ts
const app = await loadApp({ now: '2026-12-13T08:00:00+02:00' });
const slot = await findOpenSlot(app, '2026-12-13', 60);
const { GET } = await app.routes.slots();
const response = await GET(new Request('http://localhost:3000/api/slots?date=2026-12-13&duration=60'));
expect((await readJson(response)).status).toBe(200);
```

`apiRequest` and `readJson` are in `tests/support/http.ts`.

### Writing a Playwright test

Import `test` and `expect` from `tests/support/e2e.ts`, or from the folder's `fixtures.ts`. The base test **fails on any uncaught page exception**, so a journey can't pass while the UI throws. Use the page objects in `tests/e2e/pages/`, and locate elements by role and accessible name. Block third-party requests with `blockThirdPartyRequests()`.

## Ratchets: how fixed things stay fixed

| Ratchet | Where | Rule |
| --- | --- | --- |
| Known defects | `it.fails` / `test.fail` with `[KNOWN-DEFECT ID]` in the title | An open defect is an expected failure, so the suite stays green. When the defect is fixed, the run turns red until you remove the marker. Register and open IDs: [tests/KNOWN_DEFECTS.md](tests/KNOWN_DEFECTS.md). |
| Accessibility baseline | `tests/a11y/a11y-baseline.json` | Each scan fails on a new axe violation and on a baselined one that no longer fires. Only rules mapped to a tracked defect may be baselined (`baseline-integrity.spec.ts`). |
| Coverage | `vitest.config.ts` | Global thresholds plus stricter per-path ones for the scheduler, validation, auth, booking and `app/api`. Raise them when coverage improves; never lower them to pass. |
| Visual | `tests/visual/visual.spec.ts-snapshots` | Baselines are per platform. Locally a missing baseline is recorded. In CI it fails, so commit Linux baselines with `npm run test:visual:update` (needs Docker). |
| Duplicate ids | `tests/usability/legal-duplicate-ids.spec.ts` | `/rules` and `/privacy-policy` (Hebrew and English) are loaded with `requestAnimationFrame` delayed 800 ms and every id on the page is polled from navigation start: none may ever appear twice. |
| Cookie notice and hero | `tests/usability/consent-hero-clearance.spec.ts` | First visit, nothing stored. The three hero actions do not intersect the notice and can be hit at their centre and lower edge at 1024x768, 1280x720, 1366x768 and 1440x830 in seven languages, at 1440x800, 1440x900, 1536x730 and 1920x1080 in Hebrew and English, and at 1280x720 in Cockpit Night and Clean Studio. At 390x844 the booking action is free in seven languages and all three in Hebrew, English and Arabic. Answering the notice moves no hero action (1280x720 and 390x844). |
| Home readouts copy | `tests/unit/home-readouts-copy.test.ts` | Seven languages with one shape; every code identical across languages; words translated and in their own script; no certification or standard and no vendor hardware named; the PRO session lengths equal the package registry's. |
| Home packages and Why Us | `tests/usability/home-sections-integrity.spec.ts` | In SimDream Day, the first-visit theme. Packages: each card's badge clears the duration line and the title and stays inside the card (Hebrew, English, Arabic, German; 1440px and 390px); no element whose whole source text is `Flagship` or a bare `60 MIN` (same four languages, 1440px); the four cards share row top, height and width (2×2 at 768–1024px, 4-up at 1280–1440px), their duration lines and titles are level, and none carries `transform`, `scale`, `translate` or `rotate` (seven languages; 768px, 820px, 900px, 1024px, 1280px, 1440px); exactly the featured card carries the brand-orange border in Classic Night, Cobalt Navy, Squadron Mid-Navy, SimDream Day and Clean Studio, with its ring by day and no shadow in Clean Studio. How It Works: tags, phase label and phases equal the copy of each of the seven languages, waypoint codes read left-to-right. Why Us (Hebrew, English, 1440px): no `img`, `picture` or `video` in a card, five cards, and at most 120px between a card's text and its list. |
| Home route gate | `tests/usability/home-route-gate.spec.ts` | Six funnels in reading order as single links, in two groups led by Experiences and PRO. The painted geometry is read at 1024px and 1440px (English, Hebrew, Arabic), at 820px and on phones (English, Arabic). In seven languages and three themes, from 320px to 1920px, no heading, paragraph or readout may be wider than its own box, clipped by it or outside its card, and no card may leave the screen. Readout panels exist only on the two anchors; in each of the seven languages their labels and values equal the copy, words sit in the page direction and codes are isolated left-to-right; on Hebrew and Arabic pages the cards' labels, badges and link texts carry no letter-spacing. The anchors' corner tint sits in the inline-end corner and curves and fades toward the inside of the card in both writing directions. The stretched anchor keeps its readouts 24px above its link row. axe runs on the section in every theme and tone and must measure the contrast of the text, not skip it: the anchors' decorative corner tint (pinned at sky-500 5%) is hidden for the scan, and text that meets it must clear 4.5:1 with 7% to spare. |
| First paint | `tests/usability/first-paint.spec.ts`, `tests/unit/language-bootstrap.test.ts` | With the client bundle blocked, a first-time or Hebrew visitor's body is visible at `DOMContentLoaded` (no `data-language-pending`); only a saved non-Hebrew language hides the hand-over, and the 3 s fail-safe reveals it. The state is read once with `page.evaluate`: a retrying `not.toHaveAttribute` would wait out the fail-safe and pass. |
| Worker bundle | `scripts/wix-worker-guards.mjs` (run by `scripts/prepare-wix-worker.mjs`), `tests/unit/wix-worker-guards.test.ts` | `npm run wix:build` fails when the middleware bundles the `cookie` parser without esbuild's node-mode flag: every request with a Cookie header answered HTTP 500 on the Wix Worker (`@opennextjs/cloudflare` 1.20.18). |
| Outbound deadlines and Wix concurrency | `tests/unit/outbound-timeouts.test.ts`, `tests/unit/slots-route-wix-package.test.ts`, `tests/unit/wix-capacity-availability-adapter.test.ts` | Idempotent outbound reads carry deadlines and mutating writes carry none; Wix-authoritative `/api/slots` overlaps Time Slots V2 and Bookings Reader V2 reads with plain-value isolate caching (`workerd`-safe). |
| Wix checkout start throttle | `tests/unit/wix-checkout-start-throttle.test.ts`, `tests/unit/rate-limit.test.ts` | The 31st booking lookup and the 11th subscription start from one address in ten minutes get 429 and make no Wix call; `wix-slots-read-ip` enforces a 25/1m (120/1m shared) burst cap alongside 120/10m; scopes are isolated (`2,000` buckets/scope) so public traffic cannot evict sensitive scopes; unconfigured production collapses to `unknown-client`; refused-by-validation requests are not counted; a throttled subscription page navigation redirects to the contact page. |
| Wix member auth & lazy SDK | `tests/unit/request-auth.test.ts`, `tests/unit/wix-browser-boundary.test.ts`, `tests/unit/wix-member-client.test.ts`, `tests/unit/wix-member-bookings.test.ts`, `tests/unit/wix-member-auth.test.ts`, `tests/unit/wix-member-callback.test.ts`, `tests/unit/wix-birthday-coupon-validation.test.ts` | `request-auth.ts` validates Bearer tokens strictly through Wix Members (`WixMemberAuthUnavailableError` surfaces `503` on transient Wix 5xx/429/timeout vs `401` only on malformed tokens or Wix `401`/`403`); `@wix/sdk` loads lazily in browser member flows only when `hasStoredWixMemberSession()` confirms case-insensitive `refreshToken.role === 'member'` or sign-in/logout runs; callback exchange (`member-callback-return.ts`) and birthday+coupon validation (`birthday-coupon-validation.ts`) are unit-pinned. |
| Wix publish smoke | `ci.yml`, `wix-release.yml`, `wix-rollback.yml`; `tests/unit/wix-smoke-translated-article.test.ts` | After a publish the site is requested with a `Cookie` header and a translated blog article must carry its own canonical. The test keeps the article used by the check real. |
| Agent guardrails | `.claude/hooks/block-main-commit.sh`, `tests/unit/block-main-commit-hook.test.ts` | The hook blocks a commit whose target repository is on `main`; it ignores words in messages and heredocs and allows what it cannot resolve (`.githooks/pre-commit` is the backstop). Nine cases against real temporary repositories. |
| 7-language linguistic quality & dual-agent sync | `tests/unit/i18n-audit.test.ts`, `tests/unit/agent-config-sync.test.ts` | Fails on unhyphenated Hebrew prefixes before Latin codes/digits, banned AI-slop or mistranslated aviation terms, forbidden affirmative claims, Eastern Arabic-Indic digits (`٠–٩`) in Arabic copy, or drift/symlinks between `.agents/` and `.claude/` rules and `simdream-*` skills. |
| Load | `tests/load/smoke.ts` | p99 budgets from a measured baseline. `LOAD_BUDGET_SCALE=0.5` tightens them. Never raise them to hide a regression. |
| Lighthouse | `tests/perf/lighthouserc.json` | Hard gates (`error`, fail the stage): accessibility ≥ 0.95, SEO ≥ 0.95, CLS ≤ 0.1. Advisory (`warn`, printed only): performance ≥ 0.8, best practices ≥ 0.9, LCP ≤ 2.5 s, TBT ≤ 300 ms. `tests/perf/run-lighthouse.ts` exits non-zero only on an `error` assertion, so a performance-score drop does not fail CI on its own |

## Flakiness policy

- CI retries a failed Playwright test once (`retries: isCI ? 1 : 0`), and `failOnFlakyTests` is opt-in via `PW_STRICT_FLAKY=1`. Locally there are no retries.
- Wait on state, never on time: no `waitForTimeout`. For a request a click triggers, start `waitForResponse` (or `waitForEvent('requestfailed')`) **before** the click.
- A flake is a signal before it is noise. Two "flakes" in November 2026 were product bugs: a Firefox breadcrumb test that failed 9 runs in 30 was the blog language loop (`components/blog/BlogPostLanguageSync.tsx`, #322), and a Hebrew `/rules` test that found two `#refunds` elements was a real transient duplicate id (the Hebrew text streamed in a Suspense boundary; fixed by rendering it in a server component, `tests/usability/legal-duplicate-ids.spec.ts` delays `requestAnimationFrame` and watches every id). Find the cause before re-running.
- Hover-driven header flyouts open on pointer entry, and under CPU load WebKit can drop the hover. `SiteChrome.primaryLink` therefore retries the whole hover, `aria-expanded` and destination wait (`expect().toPass`, 20 s); use it instead of a single hover and assertion.
- The quick suite has 20 s test timeouts. Under heavy machine load (load average 150 or more, parallel agents) it fails on timeouts alone; re-run on a quiet machine before judging a result.
- Property-based tests print their seed on failure. Replay with `FC_SEED=<seed> npx vitest run <file>`.
- Each orchestrator stage uses its own port (3801–3805) and output folder. CI also assigns distinct ports to browser projects and shards (3801, 3802, 3806, 3811–3815), so their reports do not overwrite each other.

## Debugging a failure

- HTML report: `npx playwright show-report` opens `playwright-report/` on <http://localhost:9323>. Orchestrator stages write `playwright-report-<port>/`, for example `npx playwright show-report playwright-report-3801`.
- Every failure keeps a screenshot, a video and an `error-context.md` (the page's accessibility tree) under `test-results/playwright*/`. A CI retry also records a trace.
- Hydration errors appear as `Minified React error #418`. Check for a clock read during render. Pages are prerendered at build time, so read the clock in the browser (`useClientValue` in `lib/ui/use-client-value.ts`) or in an effect.
- `test-results/quality-report.md` summarises every stage, JUnit totals, coverage, load latencies and open known defects.

## Checking the deployed staging site

The Playwright projects above run against a sandbox build that `playwright.config.ts` starts itself, so they cannot be aimed at staging. To check what a publish actually deployed, run the staging suites in the pinned Playwright Docker image (`mcr.microsoft.com/playwright:v1.65.1-noble`, matching `package.json` and `scripts/update-visual-baselines.sh` while `@playwright/test` is `^1.65.2`). Do not drive a personal browser profile: it carries the owner's cookies and localStorage, is not reproducible, and a long run can freeze it.

| Command | What it does |
| --- | --- |
| `npm run test:staging:content:docker` | Read-only content & live API check (**59 checks**, 60 with `--expect-version=<tag>`), backed by `scripts/verify-staging-content.mjs` and `scripts/staging-suites/live-api-and-routes.mjs`, no purchases: release header (`X-SimDream-Release`), a request with a `Cookie` header, security headers, live APIs & public routes, every language of two blog articles (own title, own canonical), a Hebrew article with English saved does not bounce between translations, `/en/blog` and `/ru/blog` list their own language, `/rules` and `/privacy-policy` (he, en, ar) never hold a duplicate id even with `requestAnimationFrame` delayed 800 ms and show no loading flash, scroll to their hash and do not overflow at 320 px, served HTML has legal text inline, and same-origin subscription checkout. Options: `-- --only=version,cookie,headers,api,routes,article,loop,index,legal,html,checkout`, `-- --article=<short slug>`, `-- --expect-version=<tag>`, `-- --summary-file=<path>`. Also runs automatically after every tag publish in `wix-release.yml` (`verify-deployed-tag`). |
| `npm run test:staging:loyalty` | Read-only & fail-closed SimDream Crew Club staging QA suite (`scripts/staging-suites/loyalty.mjs`, invoked via `node scripts/verify-staging-purchases.mjs --suite=loyalty` or `npm run test:staging:docker -- --suite=loyalty`; zero bookings, carts, or point mutations). Verifies the loyalty API security matrix (`GET /api/offers/capabilities`, unauthenticated `401` + `no-store` on `/api/loyalty/{account,referral}`, cross-origin `403` on `/api/loyalty/convert-coupon`, `/api/wix/loyalty/claim`, `/api/loyalty/referral/claim`, unauthenticated `401`/`503` on `reconcile-holds`, `webhooks/order-{paid,reversed}`, `referrals/settle`, and `GET /api/wix/loyalty/health`), public Crew Club placement & legal routes (`/crew-club`, `/en/crew-club`, `/ru/crew-club` H1 + `<bdi dir="ltr">` `₪` + `/rules#loyalty`, `/offers` `CrewClubBanner`, `/` `HomeHero` Crew Club callout via `data-home-crew-club`, `/rules#loyalty` Clause 16), optional authenticated read-only `GET /api/loyalty/{account,referral}` when `STAGING_MEMBER_TOKEN` is set, and optional live 6-API Wix backend scope & program health probe (`GET /api/wix/loyalty/health`) when `WIX_LOYALTY_CRON_SECRET` is set (`200`, `ok: true`, zero secret/token leaks). |
| `npm run test:staging:docker` | The purchase, coupon, add-on, loyalty (`--suite=loyalty`), and multi-language suites (`scripts/verify-staging-purchases.mjs` + `scripts/staging-suites/*.mjs`, sharing the staging-only host guard `resolveStagingBaseUrl()` in `scripts/staging-suites/shared.mjs`); purchase suites create carts while `--suite=loyalty` is strictly read-only. |

At this stage both run against the Wix staging site only, `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`: the content suite has no override, and the purchases suites refuse any other `STAGING_BASE_URL` (production, localhost, another host or a lookalike; exit 2) via `scripts/staging-suites/shared.mjs`. They go slowly on purpose: staging answers HTTP 429 when pushed, and the content run uses `with429Retry` (up to 2 cooldown retries before stopping on 429). `tests/unit/staging-content-suite.test.ts` pins the suite's helpers and keeps its sample articles real; the same assertions exist as the sandbox specs `blog-language-sync`, `legal-duplicate-ids` and `legal-pages`.

## Booking QA testbed (staging, manual)

[`docs/modules/booking-qa-testbed.md`](docs/modules/booking-qa-testbed.md) is the full booking and ordering test plan for the staging site. It covers the ground rules, a case matrix (A availability to L after the order) and the per-case loop. The scripts are in [`scripts/booking-qa/`](scripts/booking-qa/):

- a plan-driven order driver;
- an independent availability oracle and a 32-day sweep;
- gift card balance and coupon probes;
- a report builder.

They run in the pinned Playwright Docker image through `scripts/booking-qa/run.sh`. Each round places real zero-total orders with the one real test contact, so it runs only when the owner asks, by hand or through the `booking-qa` agent (`.claude/agents/booking-qa.md`). It is never part of `test:all` or CI. Secrets and round output stay outside the repo. `tests/unit/booking-qa-testbed.test.ts` pins the oracle and checks that the scripts reach only the staging host and carry no e-mail address or gift card code.

## Manual studies

[`docs/agents/slot-utilization-study.md`](docs/agents/slot-utilization-study.md) is the prompt for an owner-triggered agent that measures how much of the simulator's week can be sold and what it earns. It simulates the current policy with read-only Wix evidence; it never creates, confirms, cancels, or deletes a Wix booking. It is not part of `test:all` or CI, and it never runs against production Wix. Run it after a change to the scheduler, the packages, the promo tier ladder, the Wix availability adapter or the opening hours.

## CI

`.github/workflows/ci.yml` (**Verify**) runs on every pull request and every push to `main`:

| Job | Check name | Content |
| --- | --- | --- |
| release-integrity | Release source inheritance | Decides whether this run is a generated Release Please change (the release PR, its explicit dispatch, or the merged `chore(main): release …` commit). If so, it requires the diff to touch only `.release-please-manifest.json`, `CHANGELOG.md`, `RELEASES.md`, `package.json` and `package-lock.json`, and requires a **completed, successful `Verify` push run on `main` for the parent SHA**; then it sets `fast_path=true` so the browser suites are inherited from that parent instead of re-run. Any other change sets `fast_path=false`. It also sets `docs_only=true` when the diff against the base (PR base, or the squash parent on `main`) is non-empty and touches only `*.md`, `docs/*`, `.claude/*`, `.agents/*`, or `.github/PULL_REQUEST_TEMPLATE.md`; see below |
| quality | Typecheck and hygiene, Vitest (…), audit | Typecheck/type hygiene, Vitest with the coverage ratchet and JUnit, `npm audit --audit-level=high` through `scripts/audit-gate.mjs`, which allows only the reviewed, expiring exceptions listed in that file (it fails on any other high or critical advisory, on an expired exception and on one that no longer matches) |
| secret-scan | Git history secret scan | Event-scope Git history secret detection with Gitleaks before any Wix preview or production release |
| build | Sandboxed production build | Sandboxed production build, client-bundle secrets scan (`REQUIRE_CLIENT_BUNDLE=1`), folded load smoke (`npm run test:load`, p99 budgets; skipped on fast path and docs-only), and `next-build` artifact upload on non-push runs |
| wix-bundle | Wix Worker bundle budget | Builds the exact Wix Worker (`npm run wix:build`, a Wrangler dry run, no Wix credential) on pull requests and fails when `scripts/prepare-wix-worker.mjs` finds the worker over its 14 MiB budget or the middleware cookie parser without esbuild's node-mode flag. Wix refuses a deployment near 20 MB with HTTP 413; before this job that was first seen in `wix-preview`, after the merge (the 2026-11-09 blog merge: the corpus bundled three times plus `\uXXXX`-escaped Hebrew). Skipped on `push: main`, the fast path, and docs-only changes |
| e2e | E2E (chromium, mobile-chrome) | Runs `tests/e2e` on Chromium and `tests/e2e/mobile.spec.ts` on Pixel 7 (`mobile-chrome`) on pull requests. Skipped on `push: main`, the fast path, and docs-only changes |
| e2e-cross-browser | E2E cross-browser (firefox, webkit shards, mobile-safari) | Runs `tests/e2e` on Firefox and two WebKit shards (`webkit-1`, `webkit-2`), plus `tests/e2e/mobile.spec.ts` on iPhone 15 (`mobile-safari`), on PRs carrying the `cross-browser` label (and nightly in `nightly.yml`). Skipped on `push: main`, unlabeled PRs, the fast path, and docs-only changes |
| web-quality | Web quality (2 shards) | a11y, usability, security-web, resilience and visual against committed Linux baselines, split across two shards on pull requests. Skipped on `push: main`, the fast path, and docs-only changes |
| lighthouse | Lighthouse budgets | Lighthouse budgets on PRs carrying the `cross-browser` label (and nightly in `nightly.yml`). Skipped on `push: main`, unlabeled PRs, the fast path, and docs-only changes |
| report | Quality report | Merges every job's results into the quality report and the job summary; it runs `always()`, so it reports red when any earlier job failed |
| wix-preview | Wix immutable preview | Only on a `main` push with `fast_path=false`, `docs_only=false` and the repository variable `WIX_PREVIEW_CI_ENABLED=true`: builds the Worker and creates the immutable Wix preview ([`docs/GITHUB_WIX_CICD.md`](docs/GITHUB_WIX_CICD.md)) |

**Runners.** The repository is private, so every job minute is billed. Jobs that build, test in a browser or run Vitest use the 2-core arm64 runner `ubuntu-24.04-arm` (`actions_linux_arm`, $0.005 a minute against $0.006 for x64); jobs that only read Git, call the GitHub API or assemble a report use the 1-core `ubuntu-slim` runner ($0.002 a minute, no Docker, a minimal image); `ubuntu-latest` (x64) stays only where it is needed: the Firefox/WebKit cross-browser matrix (`e2e-cross-browser`: in the first arm64 nightly run, 47933930563, the `webkit-1` shard failed two scroll-clearance predicates on timeouts that pass on x64, and the matrix runs only nightly and on labelled PRs), the Docker-based ZAP baseline, CodeQL, the Wix preview and the Wix release and rollback workflows. `tests/unit/ci-runners.test.ts` pins the label of every job in every workflow, so a new job must be classified before it merges. `.github/actions/install-playwright` keys the browser cache by architecture, skips the network cache restore on self-hosted runners (their browsers live on a Docker volume) and applies the Canonical APT-mirror rewrite on x64 only, because arm64 images pull from `ports.ubuntu.com`. CodeQL (`codeql.yml`) runs weekly and on demand, not on every push to `main`.

**Hybrid self-hosted runner.** The four functional heavy `ci.yml` jobs (Vitest, Wix bundle, Chromium E2E, web quality) read `runs-on` from the repo variable `CI_HEAVY_RUNNER`: set to `self-hosted` they run on the owner's machine, brought up on any macOS or Linux machine (x64 or arm64) by [`scripts/ci-runner/runner.sh`](scripts/ci-runner/README.md) (`check`, `up`, `down`, `status`, `enable`, `disable`; pinned by `tests/unit/ci-runner-script.test.ts`) for $0 in runner minutes (self-hosted minutes are free; GitHub's announced charge was postponed before its March 2026 start), unset they fall back to hosted `ubuntu-24.04-arm`. The build job (its folded-in load smoke asserts p99 latency budgets) and Lighthouse stay on hosted arm whatever the variable says: performance budgets only hold on a dedicated quiet machine, and the self-hosted trial breached the load-smoke budgets with no code change (run 48442149825, attempt 2). The runner is an ephemeral Docker container in the machine's Linux x64 VM, built and operated from [`scripts/ci-runner/`](scripts/ci-runner/README.md); it mounts no Docker socket, holds only a repo-scoped registration token, and persists Node, Playwright browsers and the npm cache on volumes. Nightly, the cross-browser matrix, CodeQL and the Wix publish, preview and rollback paths stay on GitHub-hosted runners, so production credentials never reach the machine and a sleeping machine never blocks them; clear the variable before letting the machine sleep through a workday.

**Artifacts.** Artifact storage is billed too (2 GB included for the whole account), and on 9 Dec 2026 the repository held 9.4 GB: the 3,065 artifacts created before PR #475 (28 Nov to 5 Dec) still carried the old 90-day expiry, because a repository retention setting applies only to artifacts created after it, and a failed web-quality shard had uploaded up to 290 MB of Playwright traces twice, as raw files under `test-results/playwright-<port>/` and again inside the HTML report's `data/` folder. Every `actions/upload-artifact` step now declares `retention-days` by family: `results-*` JUnit and coverage summaries and `next-build` keep 1 day (only the `report` job of the same run reads them), `debug-*` failure diagnostics keep 3 days and upload only the raw `test-results/playwright-<port>/` tree (traces open with `npx playwright show-trace`, visual diffs keep their `*-actual.png` names for the baseline recipes), and only the small `wix-*` publish records and the nightly ZAP report keep the 7-day repository default. `tests/unit/ci-artifacts.test.ts` pins the cap and the paths of every upload, so a new artifact must be classified before it merges. No workflow or script downloads an artifact from another run, but "Re-run failed jobs" on a finished run does download that run's earlier `next-build`, so `npm run gh:storage -- clean artifacts` deletes only artifacts uploaded more than a day ago (`--older-than 1d`, measured from the upload, so a long run's `next-build` is protected for a day minus the run's length), failure bundles after 48 hours (`--debug-older-than 48h`), never `wix-*`, ZAP or gitleaks records, and nothing from a run still queued or in progress; `clean caches` removes the caches of closed pull requests, deleted branches, superseded key families on `main` and the legacy Playwright key without an architecture, and `inventory [--all-repos]` shows what is there. Every command is a dry run until `--apply` and appends one JSONL line per deletion to a ledger under `test-results/`. The rules are pure functions in `scripts/gh-storage-rules.ts`, pinned by `tests/unit/gh-storage-rules.test.ts`; the billing page itself is not readable through the API with this token.

**Documentation-only changes.** When every changed path matches `*.md`, `docs/*`, `.claude/*`, `.agents/*`, or `.github/PULL_REQUEST_TEMPLATE.md`, `release-integrity` sets `docs_only=true` and `wix-bundle`, `e2e`, `e2e-cross-browser`, `web-quality`, `lighthouse` and `wix-preview` are skipped (along with the `load-smoke` step folded inside `build`): no such file is read by the application or its build, so no behaviour can have changed. `quality` still runs in full, because `docs:verify` fingerprints `README.md`, `TESTING.md`, `AGENTS.md` and the spec files, and `secret-scan` and `build` still run. A skipped required job satisfies branch protection, so the PR remains mergeable with those checks reported as skipped. Before this rule a docs commit cost about 56 runner-minutes (a 25-minute PR run plus a 31-minute `main` run including a Wix preview); now about 3. The rule is deliberately narrow: a `.md` that ever becomes imported by code, or a `docs/**` asset the site serves, must leave this allow-list.

**Release PR failing on "Release source inheritance".** Release Please opens or refreshes the release PR as soon as `main` moves, so its `release-integrity` job can run before `main`'s own `Verify` run on that commit has finished. It then fails with `No successful main Verify run attests parent <sha>`, and `Quality report` goes red with it. Nothing is wrong with the code: wait for the `Verify` run on `main` to succeed, then re-run the failed jobs (`gh run rerun <run-id> --failed`), or let Release Please refresh the branch, which starts a fresh run. The job is also what makes a manual `workflow_dispatch` on the release branch meaningful: it verifies the candidate against the `merge-base` with `main`.

**Publish failing on "Require a successful Verify run for this exact main commit".** Check the run itself first (`gh run list --branch main --workflow Verify --limit 3`). If `main`'s Verify for the release commit did succeed, compare `gh api "repos/<owner>/<repo>/actions/runs?event=push&head_sha=<sha>"` with the same call plus `&status=completed`: on 2026-11-27 the filtered list left a completed, successful run out for more than ten minutes, which is why neither Verify gate uses that filter any more (`tests/unit/release-verify-attestation.test.ts`). A publish run started before that fix reached `main` keeps its old workflow file when re-run; once the fix is on `main`, publish the tag with a manual dispatch of `wix-release.yml` from `main` (input `release_tag`), or let the next release carry it.

`.github/workflows/nightly.yml` (**Nightly quality and security**) runs cross-browser E2E (`firefox`, `webkit-1`/`webkit-2`, `mobile-safari`) and Lighthouse every night when `main` has had activity in the last 25 hours, runs `wix-blog-languages` every night, and runs a weekly Monday OWASP ZAP baseline (passive) scan against a sandboxed server (reporting only until the first findings are triaged).

The same workflow runs `wix-blog-languages` every night: `npm run wix:check-blog-languages` queries the live Wix Blog API as an anonymous visitor (read-only, 14 requests) and fails if any of the 39 translation groups lacks a post in any of the 7 languages. It exists because mocks cannot see an operator the live API rejects (`docs/modules/blog-language.md`).

`.github/workflows/loyalty-maintenance.yml` (**Crew Club loyalty maintenance**) runs every 6 hours (`23 */6 * * *` UTC, plus `workflow_dispatch`) on `ubuntu-slim` when `WIX_LOYALTY_CRON_SECRET` is configured, calling `POST /api/wix/loyalty/referrals/settle` and `GET /api/wix/loyalty/health` against `SimDream-Staging` to settle 24h post-flight Wingman referrals and verify live 6-API Wix backend health.

## Backlog

These are coverage gaps the framework review found that are not yet closed. Each would be a new test, not an app fix.

| ID | Gap |
| --- | --- |
| GAP-7 | Signed-in Wix Site Member journeys (`/wix/members/callback`, `/dashboard` with live Wix Calendar/Plans) have no live OAuth browser coverage in sandboxed CI |
| GAP-9 | Transactional email rendering (escaping, recipient routing, no PII in logs) is only partly covered |
| GAP-11 | No browser checks that booked slots stay hidden (open slots only), storefront/wizard parity or the Friday/Saturday grids (AGENTS.md §4) |
| GAP-12 | The `/pro` page content required by AGENTS.md §2 is unverified |
| GAP-13 *(closed in PR #490)* | Closed by PR #490: `tests/unit/seo-integrity.test.ts` and `tests/e2e/seo-contract.spec.ts` (alongside `tests/unit/route-coverage.test.ts`, `tests/unit/llms-txt.test.ts`, and `tests/unit/blog-structured-data.test.ts`) now verify canonical URLs, 7-language reciprocal `hreflang`, OpenGraph, and the global JSON-LD graph end to end. |
| GAP-15 | CSP violations are checked on only four routes, in Chromium |
| GAP-16 | No JavaScript bundle-size budget. Load smoke runs in Verify (`build`) and Lighthouse runs nightly / on `cross-browser` PRs. |
