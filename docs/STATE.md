# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging / latest release:** **`v1.80.2`** (`2b187c04`, `#722`, Run `49887192682`) is **live 100% green on Staging** (plus Wave-10 Must-Fix `#724` on `main`). Ships **`#682–#724`**: Ground School `₪5,400`, 5-pillar & bfcache/double-submit guard (`#682`, `#685`, `#697`, `#724`); Rev2 `2026.12.2` Terms (`'2026-12-15.2'`/`'2026-12-15.1'`, `#693`); Fear of Flying CBT + 5-level ladder + `20/20` native add-ons & Ch. 9 badge (`#713`, `#718`, `#721`); `/refund` live Bookings V1 lookup, dedupe-race/PRO-`slot.serviceId`/Ch. 7/RTL fixes & 23-scope throttle (`#686`, `#699`, `#710`, `#714`, `#718`, `#721`, `#724`); fail-closed coupon SPI (`#705`, `#721`, `#724`); GBP pagination, loyalty horizon & staging cache (`#695`, `#710`); static-JSON SSR offload (`#683`, `#690`, `#700`, `#707`); Waves 4–7 tests (`#687`, `#702`, `#708`, `#712`). Stack: Next.js 16 (**58** routes: `24` pages + `34` APIs), React 19, TS strict, Node 26 / npm 12, 8 direct deps, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Worker **`6.25 MiB`** UTF-8 (`6.56 MiB` escaped) / `14.00 MiB` budget.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: Repo Slimming, FAANG Minimization & Wave 1–10 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Wave 1–10 Tests (`#649–#652`, `#661–#662`, `#676`, `#687`, `#702`, `#705`, `#708`, `#712`, `#718`, `#721`, `#724`):** Retired `tests/visual/` (44 PNGs), added `wix-apps/` coverage (`#705`), closed P1/P2 gaps & pruned 26 dead schemas + 4 micro-files (`#712`), consolidated Vitest `151 → 84` files (`73` unit, `7` integration, `3` security, `1` reliability; **`2,643` tests**, **`96.05%` L / `86.83%` B**) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/` totals **`152` code files / `43,908` L** (`-16,633` L vs `60,541` L).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts (`#656`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Wave 3–6 Frontend (`#658`, `#673`, `#683`, `#690`, `#700`, `#707`):** Semantic CSS tokens (`app/globals.css`), **22** per-locale JSON namespaces (**`154`** bundles + `7` root = `161`), plus offloaded `server-locale.ts`, `blog-slug-map.json`, & `legal/*.he.json` via `createStaticJsonAssetCache` (`static-json-loader.ts`) — shrinking Worker `8.07 → 6.25 MiB` UTF-8 (`6.56 MiB` escaped, **`-1.82 MiB`**).
- **Phase 5 + Wave 3–10 Backend (`#654–#660`, `#672`, `#682`, `#686`, `#699–#700`, `#705`, `#707`, `#710`, `#713–#714`, `#718`, `#721`, `#724`):** Shared `/book` & UI primitives, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk`, unified primitives (`ttl-cache`, `pagination`, `schemas`, `cart-v2-*`, `gift-cards-v1`, 23-scope `throttle`, `api-route`, `defaultSenderEmail`, `fetchManagedWixJson`, `lib/refund/`), `20/20` native Wix Bookings add-ons (`#718`), `wix-apps/` + Next.js fail-closed SPI & live refund/slots/GBP/loyalty/Ground-School hardening (`#705`, `#710`, `#718`, `#721`, `#724`), and `0` unused exports.

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders); pending `wix app release` for `#602`/`#614`/`#620`/`#639`/`#654`/`#672`/`#705` (expired-claim `CONFIRMED`/`PENDING` reprice, fail-closed coupon SPI & Israeli phone parity). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.80.2`** (`2b187c04`, Run `49887192682`) is live 100% green on Staging (Worker `6.25 MiB`), with Wave-10 Must-Fix **`#724`** (`d3ab39d0`, `96.05%` L / `86.83%` B) merged on `main`. **Next:** release `v1.80.3` to Staging + run `wix app release` (`#602`–`#705`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-16*
