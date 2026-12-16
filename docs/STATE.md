# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging / latest release:** **`v1.78.1`** (`ec01ab70`, `#701`) + Wave-5 `#702` (`0dae6f27`) on `main`; **`v1.77.1`** (`410f7c07`, Run `49654888568`) live 100% green on Staging after `#695`. Ships **`#682–#702`**: Ground School `₪5,400` (`#697`), Cart V2/CRM (`#682`) & 5-pillar section (`#685`); Rev2 `2026.12.2` Terms (`'2026-12-15.2'`/`'2026-12-15.1'`, `#693`); Chapter 4 `/refund` engine + buyer-email lookup auth, Rev2 `4.4.4`/`4.23` parity, native `Intl` Hebrew holidays & 22-scope `SCOPE_LIMITS` (`#686`, `#699`); SSR static-JSON offload (`blog-slug-map` + Hebrew legal) & SSRF lock (`#683`, `#690`, `#700`); Staging cache/429 fix (`#695`); Wave-4/5 tests (`#687`, `#702`). Stack: Next.js 16 (**58** routes: `24` pages + `34` APIs), React 19, TS strict, Node 26 / npm 12, 8 direct deps, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Cloudflare Worker **`6.61 MiB`** UTF-8 (`7.22 MiB` escaped) / `14.00 MiB` budget.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: Repo Slimming, FAANG Minimization & Wave 1–5 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Wave 1–5 Tests (`#649–#652`, `#661–#662`, `#676`, `#687`, `#702`):** Retired `tests/visual/` (44 PNGs), pruned 36 meta tests, slimmed `tests/usability/` (`26 → 4`), consolidated Vitest `151 → 97` files (`85` unit, `8` integration, `3` security, `1` reliability; **`2,641` tests**, `~21.1s` local, `94.31%` L / `84.80%` B, `~151` fewer `vi.resetModules()`, shared `i18n-helpers`/`refund-fixtures`) & Playwright `32 → 26` specs (`14` e2e, `4` a11y, `4` usability, `2` resilience, `2` security-web; `0` `waitForTimeout`). `tests/` totals **`169` files / `42,810` L** (`-17,731` L vs `60,541` L).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts (`#656`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Wave 3–5 Frontend (`#658`, `#673`, `#683`, `#690`, `#700`):** Semantic CSS tokens (`app/globals.css`), **22** per-locale JSON namespaces (**`154`** bundles + `7` root = `161`), plus offloaded `public/data/blog-slug-map.json` & `public/data/legal/*.he.json` loaded via SSRF-locked `static-json-loader.ts` (**0** 7-locale TS registries or Hebrew legal/blog-map JSON in Worker) — shrinking Worker `8.07 → 6.61 MiB` UTF-8 (`7.22 MiB` escaped, `-1.46 MiB`).
- **Phase 5 + Wave 3–5 Backend (`#654–#660`, `#672`, `#682`, `#686`, `#699`, `#700`):** Shared `/book` & UI primitives, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk`, unified primitives (`ttl-cache`, `pagination`, `schemas`, `cart-v2-client`, `cart-v2-server`, `gift-cards-v1`, 22-scope `throttle`, `api-route`, `defaultSenderEmail`, `lib/refund/` with native `Intl` Hebrew holidays & buyer-email verified lookup), Ground School Cart V2 + Forms V4 (`#675`/`#682`), fail-closed `queryExtendedBookings` ID checks (`#672`/`#699`), and `0` unused exports.

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders); pending `wix app release` for `#602` + `#614` + `#620` + `#639` + `#654` + `#672` (fail-closed `queryExtendedBookings` ID check & coupon SPI hardening). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.77.1`** (`410f7c07`, Run `49654888568`) is live 100% green on Staging; **`v1.78.1`** (`ec01ab70`, `#701`) + Wave-5 `#702` are on `main`. **Next:** approve Staging publish for `v1.78.1+` and run `wix app release` (`#602`/`#614`/`#620`/`#639`/`#654`/`#672`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-16*
