# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.90.0`** (Run `50344058962`, green; Worker **`6.40 MiB`** UTF-8 / `6.74 MiB` `\u`-escaped, `6,906.50 KiB` / `1,864.10 KiB` gzip) — ships `#774` (Wave-16) + `#777` (1200×630 JPEG OG cards).
- **Latest `main` (`3e631971`, post-`v1.91.0` `#781`+`#782`):** Ships `#779` (Wave-17 PR A: Wix timeouts, dead-code prune, shared booking UI & 3 JSON offloads), `#780` (SEO/AEO/GEO, crawlers & 7-locale gift parity), & `#782` (Wave-17 PR B: `-5` Vitest files, `-12` cold Playwright loads). Worker: **`6.40 MiB`** UTF-8 / `6.73 MiB` `\u`-escaped (`6,892.84 KiB` / `1,863.24 KiB` gzip; `14.00 MiB` cap).
- **Stack:** Next.js 16 (**59** routes: `25` pages [`22` public incl. `/r/[code]` + `3` member] + `34` APIs), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `52` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Waves 1–17 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Waves 1–17 Tests (see ADR 0002; `#764`–`#782`):** Retired `tests/visual/` (44 PNGs), added `wix-apps/` coverage, consolidated Vitest `151 → 68` files (`59` unit, `5` integration, `3` security, `1` reliability; **`2,312` passed** / `20` live-only skipped = `2,332` in CI, **`96.76%` L / `87.73%` B**) & Playwright `32 → 25` specs (`0` `waitForTimeout`). `tests/` totals **`135` code files / `39,669` L** (`-20,872` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app (`scripts/audit-gate.mjs`).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Waves 3–17 Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **22** per-locale JSON namespaces (**`154`** bundles + `7` root = `161`), static-JSON SSR offload (`static-json-loader.ts`, `#779` 3 inline dict offloads), and `modern-web-guidance` + `web-design-guidelines` (`#759`, `#768`, `#774`, **`0` `legacy-scan` findings** across `322` files) — holding Worker at `6.40 MiB` UTF-8 (`-1.67 MiB` vs `8.07 MiB`).
- **Phase 5 + Waves 3–17 Backend:** Shared `/book` & UI primitives (`#779`), dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk`, unified REST/crypto/throttle/cart/refund primitives, `22/22` native add-ons, `36` World Trios (`18` bookable + `18` on-request, `108` airports), **23** core blueprint items (`10` services + `6` plans + `7` Digital Gift Card variants, `18` `allPresetVariants`) + **4** Flight Gift Certificates (`₪450–₪1,200`), PPL/IFR/CPL Ground School (`#749`, `#753`), ISO QR + `/r/[code]` + `+2y` (`#755`–`#757`, `#761`), SEO/AEO/GEO (`#777`, `#780`), fail-closed SPI/refund/loyalty/gift-cert hardening (`#764`/`#768`/`#779`), & **`0` unused exports** (`1,754` / `839` files).

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders); pending manual `wix app release` for `#602–#705` + `#747` (Gift Card/Certificate promo-coupon blocking) + `#766` (lockfile refresh, `0` vulns). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.90.0`** (Run `50344058962`, green) is live on Staging, and `main` (`3e631971`) adds `#779` (Wave-17 PR A), `#780` (SEO/AEO/GEO), `v1.91.0` (`#781`), & `#782` (Wave-17 PR B). **Next:** approve `v1.91.0` (Run `50362243240`) for Staging + run `wix app release` (`#602–#705`, `#747`, `#766`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-18*
