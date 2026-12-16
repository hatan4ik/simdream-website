# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging / latest release:** **`v1.78.2`** (`e1de0f25`, `#706`, Run `49699180527`) is **live 100% green on Staging** (plus Waves 6–7 `#707`–`#712` on `main`). Ships **`#682–#712`**: Ground School `₪5,400` (`#697`), Cart V2/CRM & 5-pillar (`#682`, `#685`); Rev2 `2026.12.2` Terms (`'2026-12-15.2'`/`'2026-12-15.1'`, `#693`); Chapter 4 `/refund` + 3-factor lookup, abort/in-flight guards, Rev2 `4.4.4`/`4.23`, native `Intl` holidays & 23-scope throttle (`#686`, `#699`, `#710`); `wix-apps/` expired-claim reprice, fail-closed coupon SPI & Israeli phone parity (`#705`); GBP cold-isolate pagination, loyalty claim horizon guard, dynamic `IST`/`IDT` & staging cache (`#695`, `#710`); full static-JSON SSR offload & SSRF lock (`#683`, `#690`, `#700`, `#707`); Waves 4–7 tests (`#687`, `#702`, `#708`, `#712`). Stack: Next.js 16 (**58** routes: `24` pages + `34` APIs), React 19, TS strict, Node 26 / npm 12, 8 direct deps, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Worker **`6.21 MiB`** UTF-8 (`6.53 MiB` escaped) / `14.00 MiB` budget.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: Repo Slimming, FAANG Minimization & Wave 1–7 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Wave 1–7 Tests (`#649–#652`, `#661–#662`, `#676`, `#687`, `#702`, `#705`, `#708`, `#712`):** Retired `tests/visual/` (44 PNGs), added `wix-apps/` to Vitest coverage (`#705`), closed P1/P2 coverage gaps & pruned 26 dead schemas + 4 micro-files (`#712`), consolidated Vitest `151 → 83` files (`72` unit, `7` integration, `3` security, `1` reliability; **`2,604` tests**, `~25s` CI Vitest+coverage / `41s`–`1m09s` quality job, **`96.06%` L / `86.88%` B**) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/` totals **`151` code files / `42,679` L** (`-17,862` L vs `60,541` L).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts (`#656`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Wave 3–6 Frontend (`#658`, `#673`, `#683`, `#690`, `#700`, `#707`):** Semantic CSS tokens (`app/globals.css`), **22** per-locale JSON namespaces (**`154`** bundles + `7` root = `161`), plus offloaded `server-locale.ts`, `blog-slug-map.json`, & `legal/*.he.json` via `createStaticJsonAssetCache` (`static-json-loader.ts`) — shrinking Worker `8.07 → 6.21 MiB` UTF-8 (`6.53 MiB` escaped, **`-1.86 MiB`**).
- **Phase 5 + Wave 3–7 Backend (`#654–#660`, `#672`, `#682`, `#686`, `#699–#700`, `#705`, `#707`, `#710`):** Shared `/book` & UI primitives (`useCopyToClipboard`, `INTL_DATE_LOCALES`, `clearUnauthorizedWixSession`), dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk`, unified primitives (`ttl-cache`, `pagination`, `schemas`, `cart-v2-client`, `cart-v2-server`, `gift-cards-v1`, 23-scope `throttle`, `api-route`, `defaultSenderEmail`, shared Contacts V4 labels & `fetchManagedWixJson`, `lib/refund/`), `wix-apps/` SPI & GBP/refund/loyalty/staging hardening (`#705`, `#710`), and `0` unused exports.

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders); pending `wix app release` for `#602`/`#614`/`#620`/`#639`/`#654`/`#672`/`#705` (expired-claim `CONFIRMED`/`PENDING` reprice, fail-closed coupon SPI & Israeli phone parity). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.78.2`** (`e1de0f25`, Run `49699180527`) is live 100% green on Staging, with Waves 6–7 (`#707` Worker `6.21 MiB`, `#708`–`#712` runtime/tests `96.06%` L / `86.88%` B) merged on `main`. **Next:** release next Staging tag + run `wix app release` (`#602`–`#705`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-16*
