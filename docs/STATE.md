# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.88.1`** (Run `50173220332`, green) / **`v1.88.2`** (`#765`, includes `#764` security hardening, Run `50211584218` deploying) — ships `#753` (IFR/CPL Ground School), `#755`–`#757` (ISO QR boarding pass, `/r/[code]`, +2y validity), `#759`/`#761` (`modern-web-guidance`), and `#764` security hardening.
- **Latest `main` (`d5f87317`):** Adds `#766` (Wix CLI app `24 → 0` vuln lockfile refresh & dual-lockfile `scripts/audit-gate.mjs`). Worker: **`6.39 MiB`** UTF-8 / `6.72 MiB` `\u`-escaped (`14.00 MiB` budget).
- **Stack:** Next.js 16 (**59** routes: `25` pages [`22` public incl. `/r/[code]` + `3` member] + `34` APIs), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `52` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Waves 1–14 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Waves 1–14 Tests (see ADR 0002; `#764`/`#766`):** Retired `tests/visual/` (44 PNGs), added `wix-apps/` coverage, consolidated Vitest `151 → 73` files (`63` unit, `6` integration, `3` security, `1` reliability; **`2,294` passed** / `20` live-only skipped in CI, **`96.72%` L / `87.75%` B**) & Playwright `32 → 25` specs (`0` `waitForTimeout`). `tests/` totals **`140` code files / `39,524` L** (`-21,017` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app (`scripts/audit-gate.mjs`).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Waves 3–14 Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **22** per-locale JSON namespaces (**`154`** bundles + `7` root = `161`), static-JSON SSR offload (`static-json-loader.ts`), and `modern-web-guidance` integrated into `simdream-wave-audit` (`#759`, **`0` `legacy-scan` findings** across `322` files / `38` guides / `52` rules after `#761`) — holding Worker at `6.39 MiB` UTF-8 (`-1.68 MiB` vs `8.07 MiB`).
- **Phase 5 + Waves 3–14 Backend:** Shared `/book` & UI primitives, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk`, unified REST/crypto/throttle/cart/refund primitives, `20/20` native add-ons, **23** core Wix blueprint items (`10` services + `6` plans + `7` Digital Gift Card variants, `18` `allPresetVariants`) + **4** Wix Stores V1 Flight Gift Certificate products (`30/60/90/120m` = `₪450/₪690/₪850/₪1,200`), PPL/IFR/CPL Ground School (`#749`, `#753`), zero-dep ISO QR + `/r/[code]` + +2y validity + cockpit vignette (`#755`–`#757`, `#761`), fail-closed SPI/refund/loyalty/gift-cert & `#764` security hardening (`SDGC-*`-only `/r/[code]`, keyed HMAC Wingman, `PRIVATE_NO_STORE`/`503`), and **`0` unused exports** (`1,740` / `835` files).

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders); pending manual `wix app release` for `#602–#705` + `#747` (Gift Card/Certificate promo-coupon blocking) + `#766` (lockfile refresh, `0` vulns). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.88.1`** (Run `50173220332`) is live green on Staging, **`v1.88.2`** (`#765`, incl. `#764` security hardening, Run `50211584218`) is deploying, and `main` (`d5f87317`) adds `#766` (dual-lockfile `audit-gate.mjs`, `0` vulns). **Next:** confirm `v1.88.2` green + run `wix app release` (`#602–#705`, `#747`, `#766`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-18*
