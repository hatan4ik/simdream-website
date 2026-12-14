# Project State

Live operational snapshot for **SimDream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live / latest release:** **`v1.72.6`** (`bcd7e96`, PR `#657`: `#654` loyalty/coupon/HMAC/WCAG-RTL hardening, `#656` dropped 3 `@wix/*` SDKs `11 → 8` direct / `-117` lockfile pkgs + native Node 26 scripts, `#655` staging/blueprint cleanup; `LEGAL_DOCUMENT_VERSION = '2026-12-13'`, `CONSENT_VERSION = '2026-12-13.1'`) is **live & verified green on Staging** (Run `49195725526`, all 3 jobs incl. post-deploy verification; prior `v1.72.5` Run `49160856791` & `v1.72.4` Run `49157946911` green). **`main` `HEAD` (`9b3d307`)** adds FAANG minimization & Wave 2 tests (`#658–#662`): backend slimming (`#659`, `-872` L, `-15` files), UI polish (`#660`), frontend dedup & `10 → 19` JSON i18n namespaces (`#658`, `-2,564` L, `44` files deleted), and Wave 2 tests (`#661–#662`, `-9,130` L; `tests/` `174` files / `42,535` L, `99` Vitest / `28` Playwright, `17.94s` local / `44s` CI). Stack: Next.js 16, React 19, TS strict, Node 26 / npm 12, 8 direct deps, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Cloudflare Worker **`7.27 MiB`** UTF-8 / `14.00 MiB` budget.
- **CI heavy runners:** `CI_HEAVY_RUNNER` currently unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: Repo Slimming, FAANG Minimization & SSoT

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, and pruned dead tools/deps (`tools/crm-migration/`, `@keploy`, `sharp`).
- **Phase 2 (complete + Test Consolidation `#649–#652`, `#661–#662`):** Retired `tests/visual/` (44 PNGs), pruned 36 meta tests, gated `fast-check`, slimmed `tests/usability/` (`26 → 4`), then consolidated Vitest `151 → 99` (`84` unit, `10` integration, `4` security, `1` reliability) & Playwright `32 → 28` (`tests/` `60,541 → 42,535` L across `174` code files, `-18,006` L; `wix-mock-harness.ts`, `loyalty-fixtures.ts`, `booking-harness.ts`, `playwright-routes.ts`, `it.each`; `17.94s` local / `44s` CI, `93.43%` lines / `84.03%` branches).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 standalone scripts (`11` npm scripts, `#656`), and zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 (complete + `#658`):** Semantic CSS tokens (`app/globals.css` `212 → 4 !important`, `-15.2 KiB`) and **19** per-locale JSON namespaces (`133` bundles in `public/data/i18n/ns/`, unified `use-namespace-copy.ts`), shrinking the Worker `8.07 → 7.27 MiB` UTF-8 (`-0.80 MiB`).
- **Phase 5 (complete + `#654–#660`):** Shared `/book` & UI primitives (`BookingPeriodPager`, `WorldTrioPrimitives`, `AddonPromoCallout`, `BidiText`, `<details name>` `FaqAccordion`), dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk` (`lib/wix/member-rest.ts`), consolidated backend primitives (`lib/cache/ttl-cache.ts`, `lib/wix/{pagination,schemas,cart-v2-client,gift-cards-v1}.ts`, `lib/security/throttle.ts`, `lib/http/api-route.ts`, 5-module `lib/refund/`), and hardened loyalty/coupon/HMAC/WCAG-RTL guards (`#654`).

## External & Owner-Gated Items

1. **Google Business Profile OAuth setup (blocked on Google Support ticket):** Full-scroll GBP v4 reviews are live in code with legacy Places fallback (newest 5). Once Google approves GBP API access, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment (mostly complete on Staging):** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 tiered rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` earning rule (`ef147dbe-...`), `₪850` gift-certificate preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field admin CMS collection) + 5 Contacts V4 custom extended fields** are configured on Staging. Remaining owner-gated item: **Phase 4 (silent historical customer backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation` `validateInCart: true`, 3 eCom event forwarders; `birthday-discount-trigger` retired in PR `#602`); pending `wix app release` for PR `#602` + `#614` + `#620` + `#639` + `#654` (fail-closed coupon validation on transient lookup errors). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.72.6`** (`bcd7e96`, PR `#657`, Run `49195725526`) is live & verified green on Staging; `main` `HEAD` is `9b3d307` (`#658–#662` FAANG minimization + Wave 2 test consolidation). **Next:** release `v1.72.7` from `main` and run `wix app release` for `wix-apps/sim-dream-birthday-pricing/` (`#602`/`#614`/`#620`/`#639`/`#654`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-14*
