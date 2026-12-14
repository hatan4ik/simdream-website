# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging / latest release:** **`v1.73.1`** (`5413f1b`, PR `#671`: `#666–#668` 5-offer Art Direction, Typography, Chrome & 7-Locale Copy overhaul; `LEGAL_DOCUMENT_VERSION = '2026-12-13'`, `CONSENT_VERSION = '2026-12-13.1'`) is **live & verified green on Staging** (Run `49220362335`). **`v1.73.2`** (`707136b`, PR `#674`: Wave-3 `#672` backend hardening/slimming & `#673` Daylight/RTL polish, CSS trim & Worker namespace savings) is tagged with Staging publish Run `49351679382` awaiting manual environment approval; **`main` (`22a55d70`)** adds Wave-3 `#676` (test consolidation & primitive tests). Stack: Next.js 16, React 19, TS strict, Node 26 / npm 12, 8 direct deps, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Cloudflare Worker **`7.14 MiB`** UTF-8 (`8.23 MiB` escaped) / `14.00 MiB` budget.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: Repo Slimming, FAANG Minimization & Wave-3 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Wave 1–3 Tests (`#649–#652`, `#661–#662`, `#676`):** Retired `tests/visual/` (44 PNGs), pruned 36 meta tests, slimmed `tests/usability/` (`26 → 4`), consolidated Vitest `151 → 94` files (`82` unit, `8` integration, `3` security, `1` reliability; **`2,610` tests**, `~25.6s` local / `1m19s` CI, `93.57%` L / `84.17%` B) & Playwright `32 → 26` specs (`14` e2e, `4` a11y, `4` usability, `2` resilience, `2` security-web; **`1,074` tests**, `3m27s` E2E, `4m07s` Web quality, `6m30s` PR Verify). `tests/` totals **`164` files / `41,068` L** (`-19,473` L from `60,541` L), adding direct `ttl-cache`, `pagination`, `api-route`, `schemas`, and `BidiText` tests.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts (`#656`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Wave-3 Frontend (`#658`, `#673`):** Semantic CSS tokens (`app/globals.css`: pruned 69 unused Tailwind overrides, Daylight checkbox/radio focus ring fix, `--site-chrome-offset: 7.25rem`, Arabic logo guard), **20** per-locale JSON namespaces (**`140`** bundles in `public/data/i18n/ns/`, incl. `ground-school`; `consent`/`dashboard-vouchers`/`points-guide` removed from `server-namespace.ts`, `-116 KB` raw from Worker / `-4.5 KB` RSC JSON/page), and merged 13 UI micro-files — shrinking Worker `8.07 → 7.14 MiB` UTF-8 (`-0.93 MiB`).
- **Phase 5 + Wave-3 Backend (`#654–#660`, `#672`):** Shared `/book` & UI primitives, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk` (`member-rest.ts` with `AbortSignal.timeout`), consolidated primitives (`ttl-cache`, `pagination` non-strict `truncated`, `schemas`, `cart-v2-client`, `gift-cards-v1`, `throttle`, `api-route`, 5-module `lib/refund/`), bounded settlement batches + parallel contact lookups, fail-closed `queryExtendedBookings` ID checks (`#672`), loyalty/coupon/HMAC guards (`#654`), and pruned 4 dead backend/scheduler micro-files.

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders); pending `wix app release` for `#602` + `#614` + `#620` + `#639` + `#654` + `#672` (fail-closed `queryExtendedBookings` ID check & coupon SPI hardening). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.73.1`** (`5413f1b`, Run `49220362335`) is live on Staging; **`v1.73.2`** (`707136b`, `#672` + `#673`) publish Run `49351679382` awaits approval; `main` (`22a55d70`) adds `#676`. **Next:** approve `v1.73.2` Staging deploy (or cut `v1.73.3` with `#676`) and run `wix app release` (`#602`/`#614`/`#620`/`#639`/`#654`/`#672`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-14*
