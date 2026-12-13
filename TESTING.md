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
| Unit / domain | Vitest, fast-check | `tests/unit` | **134** unit files (**151** total Vitest files across `unit`/`integration`/`security`/`reliability`): scheduler and gap optimiser, pricing, validation, Israel clock, Wix adapters & CLI Custom App parity/handlers incl. `PENDING` re-price/`pkg-promo-45` exemption, fail-closed pagination, and `18:00` extended 45m unfiltered `rawSlots` `openIntervals` (`wix-cli-app-parity.test.ts`, `wix-cli-app-handlers.test.ts`, PR `#639`), Bookings Reader V2 / Contacts V4 body `revision` + `409` retry / guest `memberId` rank history & add-on/perk hold settlement (`wix-loyalty.test.ts`, `wix-loyalty-settlement.test.ts`) / ledger `notes` & `giftCardId` matching (`promo-traceability-ledger.test.ts`, PR `#639`), mobile booking UX, `/gifts` unified checkout consent & Cart V2 `note` (`mobile-booking-ux-consent.test.ts`, `wix-gift-cards.test.ts`, `validation.test.ts`, PR `#636`/`#643`), `BidiText` `SimDream Crew Club` isolation (`crew-club-dashboard-ui.test.ts`, PR `#640`), SSR locale rendering, payload budgets & RTL/Bidi (`blog-ssr.test.ts` incl. `toBlogIndexPost` SSR payload-budget & theme CSS/Latin-digits assertions, `experiences-ssr.test.ts`, `booking-selection-locale.test.ts`), Home hero spotlight carousel & `hero-spotlight` JSON bundle isolation (`home-hero-spotlight.test.ts`, `home-hero-spotlight-ssr.test.ts`, `worker-bundle-rules.test.ts`, PR `#640`), catalog and i18n integrity (run with `FAST_CHECK_EXHAUSTIVE=1` for deep property-based sweeps) |
| API integration | Vitest | `tests/integration` | Route handler contracts: slots, packages, Wix checkout/vouchers (incl. pre-parse `409` for `kind: 'booking'` and `/gifts` consent validation), loyalty & referrals (incl. required `idempotencyKey` & unconditional 60s coupon guard in `loyalty-api.test.ts`), contact, workshops, Ground School, refund requests, blog, reviews, members, body-byte caps |
| Security | Vitest | `tests/security` | Authorization matrix, input fuzzing, error disclosure, secrets hygiene (including client bundle scan) |
| Reliability | Vitest | `tests/reliability` | DST and midnight calendar edges |
| Browser journeys | Playwright | `tests/e2e` | Booking (storefront and wizard), success page, vouchers, workshops, contact, member handoff, language and theme, navigation, mobile. The shared suite runs on Chromium, Firefox and WebKit; Pixel 7 and iPhone 15 run the dedicated touch journey `tests/e2e/mobile.spec.ts`, because phones get the Guided Wizard only and never show the desktop Express Shop. In `ci.yml`, `e2e` runs Chromium and `mobile-chrome` on pull requests, while `e2e-cross-browser` (Firefox, WebKit shards, `mobile-safari`) runs on PRs with the `cross-browser` label and in `nightly.yml` |
| Accessibility | Playwright, axe-core | `tests/a11y` | Slimmed direct WCAG 2.x AA 0-violation scans across themes (`brand`, `cockpit`, `studio`), covering public routes, interactive booking/refund/voucher states, keyboard navigation, and mobile (empty `[]` 0-violation baseline in `tests/a11y/a11y-baseline.json` via `expectAxeBaseline`) |
| Usability | Playwright | `tests/usability` | 4 core de-brittled behavioral specs: `cookie-consent.spec.ts`, `forms.spec.ts`, `i18n.spec.ts`, and `responsive.spec.ts` |
| Security (browser) | Playwright | `tests/security-web` | Response headers and CSP, access control, information disclosure |
| Resilience | Playwright | `tests/resilience` | Slot loading and checkout under slow, failing and offline networks |
| Load smoke | Node 26 `fetch` | `tests/load/smoke.ts` | p99 latency budgets for the hot endpoints |
| Lighthouse | `@lhci/cli` via npx | `tests/perf` | Accessibility, SEO, performance and best-practice scores; LCP, CLS and TBT budgets on `/`, `/book` and `/pro` (median of three desktop runs) |

*Note:* Brittle cross-platform PNG screenshot baselines (`tests/visual/`) were retired in Phase 2 of the repo slimming initiative; layout, theme, and accessibility regressions are guarded semantically by `tests/a11y`, `tests/usability`, `tests/e2e`, and unit invariants.

## Commands

| Command | What it runs |
| --- | --- |
| `npm run lint` | Strict TypeScript check plus deterministic rejection of unsafe `any` escapes and TypeScript suppression directives in application source. |
| `npm run check:unused-exports` | Report-only, compiler-backed list of the `lib/` and `components/` exports no other file imports (through barrels, `import type`, `import()` and `app/` included), in about 6 s; `-- --max <n>` exits 1 when more than `n` are listed. Not yet a CI gate. |
| `npm run test:all` | Typecheck and type hygiene, Vitest with coverage, sandboxed build, e2e on Chromium, a11y, usability, security-web, resilience and load. Writes `test-results/quality-report.md`. |
| `npm run test:quick` | All 4 non-browser stages: `lint`, `releases:verify`, `docs:verify`, and all 4 Vitest projects (`unit`, `integration`, `security`, `reliability`) with `--coverage` — seconds, no build, no browser |
| `npm run test:full` | `test:all` on all five browser projects, plus Lighthouse |
| `npm run test:all -- --no-build` | Reuses the current test build in `.next-test` |
| `npm run test:all -- --bail` | Stops at the first failing stage |
| `npm run test:report` | Rebuilds the quality report from existing results |
| `npm test` / `test:unit` / `test:integration` | Vitest: everything, or one project (set `FAST_CHECK_EXHAUSTIVE=1` for deep property-based testing) |
| `npm run test:security` / `test:reliability` | The Vitest project plus its browser counterpart |
| `npm run test:coverage` | Vitest with coverage thresholds |
| `npm run test:build` | A production build with every secret blanked |
| `npm run test:e2e` | Browser journeys on all five projects. Locally this runs every `tests/e2e` spec on the phone projects too, so desktop-only Express Shop journeys fail there by design; CI limits Pixel 7 and iPhone 15 to `tests/e2e/mobile.spec.ts` |
| `npm run test:a11y` / `test:usability` | One browser quality project |
| `npm run test:load` / `test:lighthouse` | Starts a sandboxed server and runs the load smoke or Lighthouse |
| `npm run docs:verify` | Enforces the Single-Source-of-Truth docs contract and hard byte budgets (`scripts/check-docs-budget.ts`). Also runs in `test:all`, `test:quick` and CI. |
| `npm run agents:sync` / `agents:verify` | Syncs (`sync`) or checks (`verify`) Antigravity (`.agents/rules/`, `.agents/skills/simdream-*`) and Claude Code (`.claude/rules/`, `.claude/skills/simdream-*`) harness-native rules and symlink-free skill copies via `scripts/sync-agent-configs.ts` (also asserted by `tests/unit/agent-config-sync.test.ts`). |
| `tests/security/secrets-hygiene.test.ts` | Scans the production client bundle (`.next-test/static`, or `.next/static` when that is the only build) for server-only names and secret-shaped values. Without any build the bundle suite skips; the CI build job runs it with `REQUIRE_CLIENT_BUNDLE=1` right after `npm run test:build`, where a missing bundle fails. |
| Git history secret scan | The `secret-scan` CI job uses Gitleaks to block secrets introduced by pull requests, `main` pushes, and non-`fast_path` manual `workflow_dispatch` runs (`fast_path` Release Please diffs inherit from the verified `main` parent). It extends provider rules with a Wix Headless API-key rule. [`codeql.yml`](.github/workflows/codeql.yml) (`full_history_secret_audit=true`) is the separately owner-triggered full-history audit; historical findings require rotation and a reviewed remediation, never a broad allowlist. |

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
- `TZ` is pinned to `Asia/Jerusalem`, the business's time zone. Tests that go through the app harness (`tests/support/app.ts`) get a clock frozen at 2026-11-01 08:00 Israel time unless the test chooses another moment. `tests/support/vitest.setup.ts` restores real timers after every test, so a test that calls library code directly with a fixed date must pin the clock itself in a `beforeEach` (a `beforeAll` lasts for one test only): the slot engine closes departures that already left on today's date, and the historical `wix-dynamic-availability.test.ts` (since superseded by `wix-capacity-preserving-availability.test.ts` and `wix-capacity-availability-adapter.test.ts`) broke `main` that way on its own date. Browser tests read live availability through `tests/e2e/pages/schedule-api.ts` instead of hardcoding dates.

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

Import `test` and `expect` from `tests/support/e2e.ts`, or from the folder's `fixtures.ts`. The base test **fails on any uncaught page exception**, so a journey can't pass while the UI throws. Use the page objects in `tests/e2e/pages/`. Locate elements by semantic role/accessible name (`getByRole`, `getByLabel`) or stable `data-testid` attributes (`getByTestId`) rather than brittle localized copy or styling classes. Do not add PNG screenshot assertions (`toHaveScreenshot`). Block third-party requests with `blockThirdPartyRequests()`.

## Ratchets: how fixed things stay fixed

| Ratchet | Where | Rule |
| --- | --- | --- |
| Known defects | `it.fails` / `test.fail` with `[KNOWN-DEFECT ID]` in the title | An open defect is an expected failure, so the suite stays green. When the defect is fixed, the run turns red until you remove the marker. Register and open IDs: [tests/KNOWN_DEFECTS.md](tests/KNOWN_DEFECTS.md). |
| Accessibility (0-violation gate) | `tests/a11y/` | Every axe-core WCAG 2.x AA scan asserts zero serious/critical violations across themes (`brand`, `cockpit`, `studio`), pinned to an empty `[]` baseline in `tests/a11y/a11y-baseline.json` via `expectAxeBaseline`. |
| Coverage | `vitest.config.ts` | Global thresholds plus stricter per-path ones for the scheduler, validation, auth, booking and `app/api`. Raise them when coverage improves; never lower them to pass. |
| Core usability (4 specs) | `tests/usability/` | Four consolidated, de-brittled behavioral specs (`cookie-consent.spec.ts`, `forms.spec.ts`, `i18n.spec.ts`, `responsive.spec.ts`) enforce consent banner UX/hero clearance, form validation, 7-language RTL/Bidi isolation, and responsive layout stability. |
| Language bootstrap & SSR | `tests/unit/language-bootstrap.test.ts`, `tests/unit/experiences-ssr.test.ts`, `tests/unit/blog-ssr.test.ts`, `tests/unit/booking-selection-locale.test.ts` | First-time or Hebrew visitors paint immediately at `DOMContentLoaded` without `data-language-pending`; only a saved non-Hebrew language hides the hand-over, with a 3 s fail-safe; `/<lang>/experiences` (incl. Arabic RTL/Bidi assertions) and `/<lang>/blog` (with mount-fetch dedup and PR `#632` `toBlogIndexPost` SSR payload-budget assertions: stripping `contentNodes`/`siblingSlugs`/`translationId`/SEO fields, `< 25 KB` serialized `initialPosts`, `< 70 KB` 39-card SSR markup) SSR directly in the routed locale with zero Hebrew flash; language switches on `/book` preserve manual duration selection when `?package=` is unchanged. |
| Home hero spotlight carousel | `tests/unit/home-hero-spotlight.test.ts`, `tests/unit/home-hero-spotlight-ssr.test.ts`, `tests/unit/worker-bundle-rules.test.ts` | Locks 8-slide `4.5s` 7-locale editorial rotation & SSR (`World Trios` + 7-language `Does Autopilot Land Alone?` blog story, `createSpotlightController`, reduced-motion static fallback, hover/focus/Pause handling), `hero-spotlight` 10th JSON namespace client-bundle isolation (PR `#640`), `blog-slug-map.json` 7-language short-slug parity & zero-double-prefix `/post/...` links, registry-derived copy, live Google rating/count interpolation on Slide 2 (`useGoogleReviewsFeed()`), anti-AI-slop & script purity, `<bdi dir="ltr">` Bidi isolation, one-word `SimDream` branding, approved local cockpit WebPs, and WCAG 2.2 AA `min-w-[26px] min-h-[44px]` touch targets. |
| Worker bundle | `scripts/wix-worker-guards.mjs` (run by `scripts/prepare-wix-worker.mjs`), `tests/unit/wix-worker-guards.test.ts` | `npm run wix:build` fails when the middleware bundles the `cookie` parser without esbuild's node-mode flag: every request with a Cookie header answered HTTP 500 on the Wix Worker (`@opennextjs/cloudflare` 1.20.18). |
| Outbound deadlines and Wix concurrency | `tests/unit/outbound-timeouts.test.ts`, `tests/unit/slots-route-wix-package.test.ts`, `tests/unit/wix-capacity-availability-adapter.test.ts` | Idempotent outbound reads carry deadlines and mutating writes carry none; Wix-authoritative `/api/slots` overlaps Time Slots V2 and Bookings Reader V2 reads with plain-value isolate caching (`workerd`-safe). |
| Wix checkout start throttle | `tests/unit/wix-checkout-start-throttle.test.ts`, `tests/unit/rate-limit.test.ts` | The 31st booking lookup and the 11th subscription start from one address in ten minutes get 429 and make no Wix call; `wix-slots-read-ip` enforces a 25/1m (120/1m shared) burst cap alongside 120/10m; scopes are isolated (`2,000` buckets/scope) so public traffic cannot evict sensitive scopes; unconfigured production collapses to `unknown-client`; refused-by-validation requests are not counted; a throttled subscription page navigation redirects to the contact page. |
| Wix member auth, lazy SDK, loyalty traceability & CLI parity | `tests/unit/request-auth.test.ts`, `tests/unit/wix-browser-boundary.test.ts`, `tests/unit/wix-member-client.test.ts`, `tests/unit/wix-member-bookings.test.ts`, `tests/unit/wix-member-auth.test.ts`, `tests/unit/wix-member-callback.test.ts`, `tests/unit/wix-birthday-coupon-validation.test.ts`, `tests/unit/wix-cli-app-parity.test.ts`, `tests/unit/wix-cli-app-handlers.test.ts`, `tests/unit/wix-loyalty.test.ts`, `tests/unit/wix-loyalty-settlement.test.ts`, `tests/unit/promo-traceability-ledger.test.ts`, `tests/unit/wix-gift-cards.test.ts`, `tests/unit/crew-club-dashboard-ui.test.ts` | `request-auth.ts` validates Bearer tokens strictly through Wix Members (`requireVerifiedMember` shared across all 6 loyalty routes; `WixMemberAuthUnavailableError` surfaces `503` on transient Wix 5xx/429/timeout vs `401` only on malformed tokens or Wix `401`/`403`); `@wix/sdk` loads lazily in browser member flows only when `hasStoredWixMemberSession()` confirms case-insensitive `refreshToken.role === 'member'` or sign-in/logout runs; callback exchange (`member-callback-return.ts`), birthday+coupon validation (`birthday-coupon-validation.ts`), Bookings Reader V2 `withEcomOrder` + guest `memberId` rank history + shared `loyalty-claim-pricing.ts` add-on/perk hold settlement + settled-hold/unapplied-claim reversals + guest Birthday/coupon `bookingId` extraction (`wix-loyalty.test.ts`, `wix-loyalty-settlement.test.ts`), Contacts V4 JSON-body `revision` / `409` retry + `consistentRead` / deterministic-ID `PromoAndReferralLedger` `notes`/`giftCardId` traceability (`promo-traceability-ledger.test.ts`), `/gifts` unified checkout consent & Cart V2 `note` (`wix-gift-cards.test.ts`, `tests/e2e/gift-vouchers.spec.ts`), `BidiText` `SimDream Crew Club` isolation (`crew-club-dashboard-ui.test.ts`), and all 5 active `wix-apps/sim-dream-birthday-pricing/` handlers incl. live `availabilityTimeSlots` parity, `PENDING` re-price/`pkg-promo-45` exemption, unfiltered `rawSlots` `openIntervals` for `18:00` extended 45m, and `$in: ['CONFIRMED', 'PENDING']` fail-closed pagination (`wix-cli-app-parity.test.ts`, `wix-cli-app-handlers.test.ts`) are unit-pinned. |
| Wix publish smoke | `scripts/wix-deploy-smoke.sh` (called by `ci.yml` and `wix-release.yml`) | After a preview, release, or rollback, verifies core routes, `Cookie` header middleware handling, English blog canonical (`/post/en/does-autopilot-land-alone`), 3-day live `/api/slots`, and same-origin `POST /api/subscriptions/checkout`. |
| Agent guardrails | `.claude/hooks/block-main-commit.sh`, `.githooks/pre-commit` | The hook blocks a commit whose target repository is on `main`; it ignores words in messages and heredocs and allows what it cannot resolve (`.githooks/pre-commit` is the backstop). |
| 7-language linguistic quality & dual-agent sync | `tests/unit/i18n-audit.test.ts`, `tests/unit/agent-config-sync.test.ts` | Fails on unhyphenated Hebrew prefixes before Latin codes/digits, banned AI-slop or mistranslated aviation terms, forbidden affirmative claims, Eastern Arabic-Indic digits (`٠–٩`) in Arabic copy, or drift/symlinks between `.agents/` and `.claude/` rules and `simdream-*` skills. |
| Load | `tests/load/smoke.ts` | p99 budgets from a measured baseline. `LOAD_BUDGET_SCALE=0.5` tightens them. Never raise them to hide a regression. |
| Lighthouse | `tests/perf/lighthouserc.json` | Hard gates (`error`, fail the stage): accessibility ≥ 0.95, SEO ≥ 0.95, CLS ≤ 0.1. Advisory (`warn`, printed only): performance ≥ 0.8, best practices ≥ 0.9, LCP ≤ 2.5 s, TBT ≤ 300 ms. `tests/perf/run-lighthouse.ts` exits non-zero only on an `error` assertion, so a performance-score drop does not fail CI on its own |

## Flakiness policy

- CI retries a failed Playwright test once (`retries: isCI ? 1 : 0`), and `failOnFlakyTests` is opt-in via `PW_STRICT_FLAKY=1`. Locally there are no retries.
- Wait on state, never on time: no `waitForTimeout`. For a request a click triggers, start `waitForResponse` (or `waitForEvent('requestfailed')`) **before** the click.
- A flake is a signal before it is noise. Two "flakes" in November 2026 were product bugs: a Firefox breadcrumb test that failed 9 runs in 30 was the blog language loop (`components/blog/BlogPostLanguageSync.tsx`, #322), and a Hebrew `/rules` test that found two `#refunds` elements was a real transient duplicate id (the Hebrew text streamed in a Suspense boundary; fixed by rendering it in a server component, now verified by `tests/unit/legal-render.test.ts` and the `legal` group in `scripts/verify-staging-content.mjs`). Find the cause before re-running.
- Hover-driven header flyouts open on pointer entry, and under CPU load WebKit can drop the hover. `SiteChrome.primaryLink` therefore retries the whole hover, `aria-expanded` and destination wait (`expect().toPass`, 20 s); use it instead of a single hover and assertion.
- The quick suite has 20 s test timeouts. Under heavy machine load (load average 150 or more, parallel agents) it fails on timeouts alone; re-run on a quiet machine before judging a result.
- Property-based tests run with fast iteration counts by default for snappy dev/CI feedback and print their seed on failure. Replay with `FC_SEED=<seed> npx vitest run <file>`, or run deep exhaustive sweeps with `FAST_CHECK_EXHAUSTIVE=1 npx vitest run`.
- Each orchestrator stage uses its own port (3801, 3802, 3804, 3805) and output folder. CI also assigns distinct ports to browser projects and shards (3801, 3802, 3811–3815), so their reports do not overwrite each other.

## Debugging a failure

- HTML report: `npx playwright show-report` opens `playwright-report/` on <http://localhost:9323>. Orchestrator stages write `playwright-report-<port>/`, for example `npx playwright show-report playwright-report-3801`.
- Every failure keeps a screenshot, a video and an `error-context.md` (the page's accessibility tree) under `test-results/playwright*/`. A CI retry also records a trace.
- Hydration errors appear as `Minified React error #418`. Check for a clock read during render. Pages are prerendered at build time, so read the clock in the browser (`useClientValue` in `lib/ui/use-client-value.ts`) or in an effect.
- `test-results/quality-report.md` summarises every stage, JUnit totals, coverage, load latencies and open known defects.

## Checking the deployed staging site

The Playwright projects above run against a sandbox build that `playwright.config.ts` starts itself, so they cannot be aimed at staging. To check what a publish actually deployed, run the staging suites in the pinned Playwright Docker image (`mcr.microsoft.com/playwright:v1.65.2-noble`, pinned to `@playwright/test` in `package-lock.json` by `tests/unit/playwright-docker-parity.test.ts`). Do not drive a personal browser profile: it carries the owner's cookies and localStorage, is not reproducible, and a long run can freeze it.

| Command | What it does |
| --- | --- |
| `npm run test:staging:content:docker` | Read-only content & live API check (**59 checks**, 60 with `--expect-version=<tag>`), backed by `scripts/verify-staging-content.mjs` and `scripts/staging-suites/live-api-and-routes.mjs`, no purchases: release header (`X-SimDream-Release`), a request with a `Cookie` header, security headers, live APIs & public routes, every language of two blog articles (own title, own canonical), a Hebrew article with English saved does not bounce between translations, `/en/blog` and `/ru/blog` list their own language, `/rules` and `/privacy-policy` (he, en, ar) never hold a duplicate id even with `requestAnimationFrame` delayed 800 ms and show no loading flash, scroll to their hash and do not overflow at 320 px, served HTML has legal text inline, and same-origin subscription checkout. Options: `-- --only=version,cookie,headers,api,routes,article,loop,index,legal,html,checkout`, `-- --article=<short slug>`, `-- --expect-version=<tag>`, `-- --summary-file=<path>`. Also runs automatically after every tag publish in `wix-release.yml` (`verify-deployed-tag`). |
| `npm run test:staging:loyalty` | Read-only & fail-closed SimDream Crew Club staging QA suite (`scripts/staging-suites/loyalty.mjs`, invoked via `node scripts/verify-staging-purchases.mjs --suite=loyalty` or `npm run test:staging:docker -- --suite=loyalty`; zero bookings, carts, or point mutations). Verifies the loyalty API security matrix (`GET /api/offers/capabilities`, unauthenticated `401` + `no-store` on `/api/loyalty/{account,referral}`, cross-origin `403` on `/api/loyalty/convert-coupon`, `/api/wix/loyalty/claim`, `/api/loyalty/referral/claim`, unauthenticated `401`/`503` on `reconcile-holds`, `webhooks/order-{paid,reversed}`, `referrals/settle`, and `GET /api/wix/loyalty/health`), public Crew Club placement & legal routes (`/crew-club`, `/en/crew-club`, `/ru/crew-club` H1 + `<bdi dir="ltr">` `₪` + `/rules#loyalty`, `/offers` `CrewClubBanner`, `/` `HomeHero` Crew Club callout via `data-home-crew-club`, `/rules#loyalty` Clause 16), optional authenticated read-only `GET /api/loyalty/{account,referral}` when `STAGING_MEMBER_TOKEN` is set, and optional live 8-API Wix backend scope & program health probe (`GET /api/wix/loyalty/health`) when `WIX_LOYALTY_CRON_SECRET` is set (`200`, `ok: true`, zero secret/token leaks). |
| `npm run test:staging:docker` | The purchase, coupon, add-on, loyalty (`--suite=loyalty`), and multi-language suites (`scripts/verify-staging-purchases.mjs` + `scripts/staging-suites/*.mjs`, sharing the staging-only host guard `resolveStagingBaseUrl()` in `scripts/staging-suites/shared.mjs`); purchase suites create carts while `--suite=loyalty` is strictly read-only. |

At this stage both run against the Wix staging site only, `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`: the content suite has no override, and the purchases suites refuse any other `STAGING_BASE_URL` (production, localhost, another host or a lookalike; exit 2) via `scripts/staging-suites/shared.mjs`. They go slowly on purpose: staging answers HTTP 429 when pushed, and the content run uses `with429Retry` (up to 2 cooldown retries before stopping on 429). In the local sandbox, the matching assertions live in `tests/e2e/language-theme.spec.ts` (blog language sync) and `tests/unit/legal-render.test.ts` (legal rendering & duplicate IDs).

## Booking QA testbed (staging, manual)

[`docs/ops/booking-qa.md`](docs/ops/booking-qa.md) is the full booking and ordering test plan for the staging site. It covers the ground rules, a case matrix (A availability to L after the order) and the per-case loop. The scripts are in [`scripts/booking-qa/`](scripts/booking-qa/):

- a plan-driven order driver;
- an independent availability oracle and a 32-day sweep;
- gift card balance and coupon probes;
- a report builder.

They run in the pinned Playwright Docker image through `scripts/booking-qa/run.sh`. Each round places real zero-total orders with the one real test contact, so it runs only when the owner asks, by hand or through the `booking-qa` agent (`.claude/agents/booking-qa.md`). It is never part of `test:all` or CI. Secrets and round output stay outside the repo. `tests/unit/booking-qa-testbed.test.ts` pins the oracle and checks that the scripts reach only the staging host and carry no e-mail address or gift card code.

## Manual studies

[`docs/specs/slot-utilization-study.md`](docs/specs/slot-utilization-study.md) is the prompt for an owner-triggered agent that measures how much of the simulator's week can be sold and what it earns. Phase 1 simulates the current policy with read-only Wix evidence; Phase 2 optionally places controlled zero-total staging orders and cleans them up afterward. It is not part of `test:all` or CI, and it never runs against production Wix. Run it after a change to the scheduler, the packages, the promo tier ladder, the Wix availability adapter or the opening hours.

## CI

`.github/workflows/ci.yml` (**Verify**) runs on every pull request and every push to `main`:

| Job | Check name | Content |
| --- | --- | --- |
| mergeability | Clean merge with base | Verifies PR branches merge cleanly with the base branch |
| release-integrity | Release source inheritance | Decides whether this run is a generated Release Please change (the release PR, its explicit dispatch, or the merged `chore(main): release …` commit). If so, it requires the diff to touch only `.release-please-manifest.json`, `CHANGELOG.md`, `RELEASES.md`, `package.json` and `package-lock.json`, and requires a **completed, successful `Verify` push run on `main` for the parent SHA**; then it sets `fast_path=true` so the browser suites are inherited from that parent instead of re-run. Any other change sets `fast_path=false`. It also sets `docs_only=true` when the diff against the base (PR base, or the squash parent on `main`) is non-empty and touches only `*.md`, `docs/*`, `.claude/*`, `.agents/*`, or `.github/PULL_REQUEST_TEMPLATE.md`; see below |
| quality | Typecheck and hygiene, Vitest (…), audit | Typecheck/type hygiene, Vitest with the coverage ratchet and JUnit, `npm audit --audit-level=high` through `scripts/audit-gate.mjs`, which allows only the reviewed, expiring exceptions listed in that file (it fails on any other high or critical advisory, on an expired exception and on one that no longer matches) |
| secret-scan | Git history secret scan | Event-scope Git history secret detection with Gitleaks on PRs, `main` pushes, and non-`fast_path` manual dispatches (`fast_path` inherits from the verified `main` parent) before any Wix preview or production release |
| build | Sandboxed production build | Sandboxed production build, client-bundle secrets scan (`REQUIRE_CLIENT_BUNDLE=1`), folded load smoke (`npm run test:load`, p99 budgets), and `next-build` artifact upload (skipped on `push`, `fast_path`, and `docs_only=true`). On `fast_path=true`, the entire `build` workload is skipped and inherited from the verified `main` parent |
| wix-bundle | Wix Worker bundle budget | Builds the exact Wix Worker (`npm run wix:build`, a Wrangler dry run, no Wix credential) on pull requests and fails when `scripts/prepare-wix-worker.mjs` finds the worker over its 14 MiB budget or the middleware cookie parser without esbuild's node-mode flag. Wix refuses a deployment near 20 MB with HTTP 413; before this job that was first seen in `wix-preview`, after the merge (the 2026-11-09 blog merge: the corpus bundled three times plus `\uXXXX`-escaped Hebrew). Skipped on `push: main`, the fast path, and docs-only changes |
| e2e | E2E (chromium) | Runs `tests/e2e` on Chromium and `tests/e2e/mobile.spec.ts` on Pixel 7 (`mobile-chrome`) sequentially in one VM on pull requests. Skipped on `push: main`, the fast path, and docs-only changes |
| cross-browser-and-lighthouse | Cross-browser E2E & Lighthouse | Reusable call to `nightly.yml` running Firefox, WebKit shards (`webkit-1`, `webkit-2`), `mobile-safari`, and Lighthouse budgets on PRs carrying the `cross-browser` label (and nightly). Skipped on `push: main`, unlabeled PRs, the fast path, and docs-only changes |
| web-quality | Web quality (a11y · usability · security · resilience) | Single-VM job running a11y, usability, security-web and resilience on pull requests. Skipped on `push: main`, the fast path, and docs-only changes |
| report | Quality report | Merges every job's results into the quality report and the job summary; it runs `always()`, so it reports red when any earlier job failed |
| wix-preview | Wix immutable preview | Only on a `main` push with `fast_path=false`, `docs_only=false` and the repository variable `WIX_PREVIEW_CI_ENABLED=true`: builds the Worker and creates the immutable Wix preview ([`docs/ops/ci-cd.md`](docs/ops/ci-cd.md)) |

**Runners.** The repository uses the 2-core arm64 runner `ubuntu-24.04-arm` (`actions_linux_arm`, $0.005 a minute against $0.006 for x64) for jobs that build, test in a browser or run Vitest; jobs that only read Git, call the GitHub API or assemble a report use the 1-core `ubuntu-slim` runner ($0.002 a minute, no Docker, a minimal image); `ubuntu-latest` (x64) stays only where it is needed: the Firefox/WebKit cross-browser matrix (`e2e-cross-browser`: in the first arm64 nightly run, 47933930563, the `webkit-1` shard failed two scroll-clearance predicates on timeouts that pass on x64, and the matrix runs only nightly and on labelled PRs), the Docker-based ZAP baseline, CodeQL, the Wix preview and the Wix release and rollback workflows. `.github/actions/install-playwright` keys the browser cache by architecture, skips the network cache restore on self-hosted runners (their browsers live on a Docker volume) and applies the Canonical APT-mirror rewrite on x64 only, because arm64 images pull from `ports.ubuntu.com`. CodeQL (`codeql.yml`) runs weekly and on demand, not on every push to `main`.

**Hybrid self-hosted runner.** The four functional heavy `ci.yml` jobs (Vitest, Wix bundle, Chromium E2E, web quality) read `runs-on` from the repo variable `CI_HEAVY_RUNNER`: set to `self-hosted` they run on the owner's machine, brought up on any macOS or Linux machine (x64 or arm64) by [`scripts/ci-runner/runner.sh`](scripts/ci-runner/README.md) (`check`, `up`, `down`, `status`, `enable`, `disable`) for $0 in runner minutes (self-hosted minutes are free; GitHub's announced charge was postponed before its March 2026 start), unset they fall back to hosted `ubuntu-24.04-arm`. The build job (its folded-in load smoke asserts p99 latency budgets) and Lighthouse stay on hosted arm whatever the variable says: performance budgets only hold on a dedicated quiet machine, and the self-hosted trial breached the load-smoke budgets with no code change (run 48442149825, attempt 2). The runner is an ephemeral Docker container in the machine's Linux x64 VM, built and operated from [`scripts/ci-runner/`](scripts/ci-runner/README.md); it mounts no Docker socket, holds only a repo-scoped registration token, and persists Node, Playwright browsers and the npm cache on volumes. Nightly, the cross-browser matrix, CodeQL and the Wix publish, preview and rollback paths stay on GitHub-hosted runners, so production credentials never reach the machine and a sleeping machine never blocks them; clear the variable before letting the machine sleep through a workday.

**Artifacts.** Artifact storage is billed too (2 GB included for the whole account), and on 9 Dec 2026 the repository held 9.4 GB: the 3,065 artifacts created before PR #475 (28 Nov to 5 Dec) still carried the old 90-day expiry, because a repository retention setting applies only to artifacts created after it, and a failed web-quality run had uploaded up to 290 MB of Playwright traces twice, as raw files under `test-results/playwright-<port>/` and again inside the HTML report's `data/` folder. Every `actions/upload-artifact` step now declares `retention-days` by family: `results-*` JUnit and coverage summaries and `next-build` keep 1 day (only the `report` job of the same run reads them), `debug-*` failure diagnostics keep 3 days and upload only the raw `test-results/playwright-<port>/` tree (traces open with `npx playwright show-trace`), and only the small `wix-*` publish records and the nightly ZAP report keep the 7-day repository default. No workflow or script downloads an artifact from another run, but "Re-run failed jobs" on a finished run does download that run's earlier `next-build`, so `npm run gh:storage -- clean artifacts` deletes only artifacts uploaded more than a day ago (`--older-than 1d`, measured from the upload, so a long run's `next-build` is protected for a day minus the run's length), failure bundles after 48 hours (`--debug-older-than 48h`), never `wix-*`, ZAP or gitleaks records, and nothing from a run still queued or in progress; `clean caches` removes the caches of closed pull requests, deleted branches, superseded key families on `main` and the legacy Playwright key without an architecture, and `inventory [--all-repos]` shows what is there. Every command is a dry run until `--apply` and appends one JSONL line per deletion to a ledger under `test-results/`. The rules are pure functions in `scripts/gh-storage-rules.ts`; the billing page itself is not readable through the API with this token.

**Documentation-only changes.** When every changed path matches `*.md`, `docs/*`, `.claude/*`, `.agents/*`, or `.github/PULL_REQUEST_TEMPLATE.md`, `release-integrity` sets `docs_only=true` and `wix-bundle`, `e2e`, `cross-browser-and-lighthouse`, `web-quality` and `wix-preview` are skipped: no such file is read by the application or its build, so no behaviour can have changed. `quality` still runs in full, because `docs:verify` enforces doc byte budgets and Single-Source-of-Truth rules, and `secret-scan` and `build` still run. A skipped required job satisfies branch protection, so the PR remains mergeable with those checks reported as skipped. Before this rule a docs commit cost about 56 runner-minutes (a 25-minute PR run plus a 31-minute `main` run including a Wix preview); now about 3. The rule is deliberately narrow: a `.md` that ever becomes imported by code, or a `docs/**` asset the site serves, must leave this allow-list.

**Release PR failing on "Release source inheritance".** Release Please opens or refreshes the release PR as soon as `main` moves, so its `release-integrity` job can run before `main`'s own `Verify` run on that commit has finished. It then fails with `No successful main Verify run attests parent <sha>`, and `Quality report` goes red with it. Nothing is wrong with the code: wait for the `Verify` run on `main` to succeed, then re-run the failed jobs (`gh run rerun <run-id> --failed`), or let Release Please refresh the branch, which starts a fresh run. The job is also what makes a manual `workflow_dispatch` on the release branch meaningful: it verifies the candidate against the `merge-base` with `main`.

**Publish failing on "Require a successful Verify run for this exact main commit".** Check the run itself first (`gh run list --branch main --workflow Verify --limit 3`). If `main`'s Verify for the release commit did succeed, compare `gh api "repos/<owner>/<repo>/actions/runs?event=push&head_sha=<sha>"` with the same call plus `&status=completed`: on 2026-11-27 the filtered list left a completed, successful run out for more than ten minutes, which is why neither Verify gate uses that filter any more. A publish run started before that fix reached `main` keeps its old workflow file when re-run; once the fix is on `main`, publish the tag with a manual dispatch of `wix-release.yml` from `main` (input `release_tag`), or let the next release carry it.

`.github/workflows/nightly.yml` (**Nightly quality and security**) runs cross-browser E2E (`firefox`, `webkit-1`/`webkit-2`, `mobile-safari`), Lighthouse, `exhaustive-property-tests` (`FAST_CHECK_EXHAUSTIVE=1`), and `wix-blog-languages` every night when `main` has had activity in the last 25 hours (with `wix-blog-languages` running every night regardless), plus a weekly Monday OWASP ZAP baseline (passive) scan against a sandboxed server (reporting only until the first findings are triaged).

The same workflow runs `wix-blog-languages` every night: `npm run wix:check-blog-languages` queries the live Wix Blog API as an anonymous visitor (read-only, 14 requests) and fails if any of the 39 translation groups lacks a post in any of the 7 languages. It exists because mocks cannot see an operator the live API rejects (`docs/ops/blog-language.md`).

`.github/workflows/loyalty-maintenance.yml` (**Crew Club loyalty maintenance**) runs every 6 hours (`23 */6 * * *` UTC, plus `workflow_dispatch`) on `ubuntu-slim` when `WIX_LOYALTY_CRON_SECRET` is configured, calling `POST /api/wix/loyalty/referrals/settle` and `GET /api/wix/loyalty/health` against `SimDream-Staging` to settle 24h post-flight Wingman referrals and verify live 8-API Wix backend health, failing closed (`exit 1`) on non-200 HTTP responses or `ok != true` probes.

## Backlog

These are coverage gaps the framework review found that are not yet closed. Each would be a new test, not an app fix.

| ID | Gap |
| --- | --- |
| GAP-7 | Signed-in Wix Site Member journeys (`/wix/members/callback`, `/dashboard` with live Wix Calendar/Plans) have no live OAuth browser coverage in sandboxed CI |
| GAP-9 | Transactional email rendering (escaping, recipient routing, no PII in logs) is only partly covered |
| GAP-11 | No browser checks that booked slots stay hidden (open slots only), storefront/wizard parity or the Friday/Saturday grids (`AGENTS.md` §2 / `docs/specs/scheduler.md`) |
| GAP-12 | The `/pro` page content required by `AGENTS.md` §2 is unverified |
| GAP-15 | CSP violations are checked on only four routes, in Chromium |
| GAP-16 | No JavaScript bundle-size budget. Load smoke runs in Verify (`build`) and Lighthouse runs nightly / on `cross-browser` PRs. |
