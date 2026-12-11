# Architecture Decision Records & Working Rules

One file per decision (`NNNN-<topic>.md`) prevents cross-PR merge conflicts. Add a new numbered ADR whenever a settled technical or product architecture choice is made; do not turn this index into a changelog.

## ADR Index

| ADR | Date | Summary |
| --- | --- | --- |
| [`0001-settled-history-2026.md`](0001-settled-history-2026.md) | 2026-12-10 | Condensed archive of 2026 core architecture decisions (Kantorovich scheduler, Pure Wix Headless cutover, Crew Club Option 1 + Option B, 3-theme/3-tone brand system, `/gifts` rename). |
| [`0002-repo-slimming-single-source-of-truth.md`](0002-repo-slimming-single-source-of-truth.md) | 2026-12-11 | 5-phase repo slimming: retire `GENESIS.md` ratchet, collapse docs to budgeted SSoT, prune `tools/crm-migration/`, `@keploy`, `sharp`, retire PNG visual baselines (Phase 2), share Wizard & Express Shop primitives (Phase 5). |

## Working Rules (Learned the Hard Way)

- **Wix TLS proxy & same-origin POSTs:** Wix Managed Hosting terminates TLS and forwards internal `http://<host>` without `X-Forwarded-Proto: https`, while browsers send `Origin: https://<host>`. Every deployment smoke check must send a real same-origin `POST` (`Origin: $SITE_URL` + `Sec-Fetch-Site: same-origin`), never `GET`-only checks.
- **Staging verification only:** Test only `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com` via `npm run test:staging:content:docker` (pinned Playwright image). Never drive the owner's Chrome profile or test `simdream.co.il` from this repo. Go slowly against Wix/Cloudflare (avoid 429 bursts).
- **Wix docs are not the live API:** Always verify filter operators against live staging before shipping (e.g. Blog V3 rejects `$hasSome` on `slug` with HTTP 400; use `$eq`). Never swallow remote errors into silent local fallbacks—log warnings.
- **React 19 `<Suspense>` & SSR streaming:** A `<Suspense>` boundary > 500 B after the first 12.8 KB outlines into a hidden `<template id="B:">` chunk; if hydration races `requestAnimationFrame`, duplicate DOM IDs appear. Render critical first-paint Hebrew legal text in async Server Components passed as slots; keep non-Hebrew legal modules client-only (`*Intl` + `next/dynamic(..., { ssr: false })`) to save Worker bytes.
- **Safari `Intl` hydration:** Node 26 (ICU 79) and WebKit format dates differently in `en-GB`, `ru-RU`, `ar-IL`, and `de-DE`. Wrap SSR-rendered `Intl` text in `IntlText` (`components/ui/IntlText.tsx`).
- **Cloudflare `workerd` I/O safety:** Never share `fetch()` Promises across requests (`inFlight*` maps); use plain-value per-isolate TTL caches and call `cancelResponseBody()` on unread responses.
- **Playwright & Vitest reliability:**
  - Use `waitUntilInteractive(control)` / `waitUntilPageHydrated(page)` before typing or exiting (Hebrew/first-visit HTML now paints before hydration).
  - Read timer-cleared attributes once with `page.evaluate`, not retrying `expect().not.toHaveAttribute()`.
  - Pin wall clocks in `beforeEach` (`vi.useFakeTimers({ toFake: ['Date'] })` or `page.clock.install()` for open-hours motion specs), because `vitest.setup.ts` resets real timers after every test.
  - Watch for stale `next-server` on `PW_PORT` (3100); run heavy local suites on a quiet machine (`uptime` load < 9).
- **Clean-room Worker builds & rollbacks:** Reproduce CI Worker builds in a clean `git archive` + `node:26-bookworm` container if local `node_modules` drifts. Keep `wix-release.yml` (`mode: rollback`) reasons under ~150 chars (Wix CLI caps comments at 250 chars).
- **Wix benefit pools:** Linking a Pricing Plan to a Bookings service is Wix Dashboard-only (`add-items-to-benefit` returns 403); audit with `npm run wix:check-benefit-pools` to avoid duplicate punch-card pools.
- **Session survival:** Reboots erase chat and `/private/tmp`; push a draft PR before long runs and record state in `docs/STATE.md` / ADRs.

## Open Items

- **External Wix & Google setup:** Tracked in [`docs/STATE.md`](../STATE.md) (Crew Club Wix Dashboard `Order a plan` toggle / webhooks / Phase 4 backfill, GBP v4 OAuth creds, eCom Validations SPI registration, `RATE_LIMIT_CLIENT_IP_HEADER` diagnostic probe).
- **Booking QA Wix mismatches (`docs/ops/booking-qa.md`):** Staging Cold & Dark (+30 site vs 20 Wix) and Crosswind (+30 site vs 15 Wix) add-on durations, coupon-under-minimum copy (N6), and published `09:00–24:00` vs live Wix service hours need owner alignment.
- **UX & platform follow-ups (owner decisions):**
  - 390px phone cookie notice still overlaps the second row of hero CTAs in `ru`/`fr`/`es`/`de`, and is the LCP element on English first visits (changing wording bumps `CONSENT_VERSION`).
  - Two daylight orange badge shades (`#fff7ed`, `#fed7aa` in `app/globals.css`) sit slightly off the `--color-orange-*` token scale.
  - Confirm live Safari WebKit hydration on `/ar/*` after PR #471 (`ar-u-nu-latn`), and verify `syncToWixPages()` hidden-frame CSP behavior on real staging member sign-in.
  - Member tokens currently live in `sessionStorage` (`SECURITY.md`); migrating to an `HttpOnly` cookie refresh flow requires an owner decision on session UX and checkout handoff.
  - Express Shop displays "0 slots open" briefly while initial `/api/slots` is loading (`StorefrontDepartureSection.tsx`).
