# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.84.0`** (Run `50078367870`, `success`; Worker **`6.29 MiB`** UTF-8 / `6.61 MiB` escaped, `6,764.20 KiB` upload / `1,829.92 KiB` gzip) — ships `#738` (`SDGC-*` Coupons V2 Flight Gift Certificates) + `#745` (horizontal Boarding Pass & `(i)` flight details modal).
- **Latest `main` (`85251a52`, tag `v1.85.0`):** Pending Staging releases **`v1.84.1`** (Run `50083072527`, Wave-13 PR A `#747`: deterministic HMAC `SDGC-*` lifecycle, Gift Card/Certificate promo-coupon block, `promo-traceability-contacts.ts`, `gift-certificate-coupons.ts`, `WixMemberSubscriptionPanel` namespace copy offload) and **`v1.85.0`** (Run `50091943618`, `#749`: Ground School PHAK Ch. 1–17 syllabus + FAA library rating tiers), plus Wave-13 PR B `#751` (test consolidation). `main` Worker: **`6.30 MiB`** UTF-8 / `6.61 MiB` escaped (`6,771.31 KiB` upload / `1,831.91 KiB` gzip; `14.00 MiB` budget).
- **Stack:** Next.js 16 (**58** routes: `24` pages + `34` APIs), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Waves 1–13 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Waves 1–13 Tests (see ADR 0002; `#751`):** Retired `tests/visual/` (44 PNGs), added `wix-apps/` coverage, consolidated Vitest `151 → 74` files (`64` unit, `6` integration, `3` security, `1` reliability; **`2,285` passed** / `20` live-only skipped in CI, **`96.65%` L / `87.60%` B / `93.09%` F / `94.22%` S**) & Playwright `32 → 25` specs (`0` `waitForTimeout`). `tests/` totals **`141` code files / `38,923` L** (`-21,618` L vs `60,541` L).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Waves 3–13 Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **22** per-locale JSON namespaces (**`154`** bundles + `7` root = `161`, incl. `WixMemberSubscriptionPanel` copy offload `#747`), and static-JSON SSR offload (`static-json-loader.ts`) — shrinking Worker `8.07 → 6.30 MiB` UTF-8 (`-1.77 MiB`).
- **Phase 5 + Waves 3–13 Backend:** Shared `/book` & UI primitives, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk`, unified REST/crypto/throttle/cart/refund primitives, `20/20` native add-ons, **23** core Wix blueprint items (`10` services + `6` plans + `7` Digital Gift Card variants, `18` `allPresetVariants`) + **4** Wix Stores V1 Flight Gift Certificate products (`WIX_GIFT_CERTIFICATE_PRODUCT_IDS`: `30/60/90/120m` = `₪450/₪690/₪850/₪1,200`), fail-closed SPI/refund/loyalty/gift-cert hardening (`#747`), Ground School PHAK Ch. 1–17 (`#749`), and **`0` unused exports** (`1,717` exports / `829` files).

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders); pending manual `wix app release` for `#602–#705` + `#747` (Gift Card/Certificate promo-coupon blocking). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.84.0`** (Run `50078367870`) is live 100% green on Staging, with Wave-13 (`#747`, `#749`, `#751`) merged on `main` (`v1.85.0`). **Next:** approve **`v1.85.0`** (incl. `#747` + `#749`) on Staging + run `wix app release` (`#602–#705`, `#747`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-17*
