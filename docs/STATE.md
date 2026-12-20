# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.100.0`** (`73ec7d59`, Run `50548833013`, green); **`v1.100.1`** (`d3a83076`, Run `50559194120`, `#828`) deploying all Go-Live Pack fixes (`#826`–`#827`).
- **Latest `main` (`d3a83076`, `v1.100.1` — Go-Live Code Freeze):** Adds `#826` (Must-Fixes `M1–M3`: Gift Cert `<60s` retry `emailFailedAt`, Crew Club `LOYALTY` voucher exemption on PRO + nameless-coupon fail-closed, `.ics` date/time & UID guards; `P1-1..P1-5`: `PARTIALLY_REFUNDED` loyalty clawback, `/refund` customer receipt email on `wix_verified`, PRO `3x90` base-rate pitch, modal `<h2>` / `44px` pills / `<bdi>` prices, CBT 72h UI note; slimming `L1–L6` incl. `/accessibility` JSON namespace offload) & `#827` (zero-loss test consolidation: `-5` Vitest files, `-14` cold Playwright `goto`s). Worker: **`6.62 MiB`** UTF-8 (`7.02 MiB` `\u`-escaped, `7,191.68 KiB` / `1,936.20 KiB` gzip, `< 14.00 MiB` cap).
- **Stack:** Next.js 16 (**61** routes: `26` pages [`23` public incl. `/accessibility` & `/r/[code]` + `3` member] + `35` route handlers [`34` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `54` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Go-Live Test Consolidation (ADR 0002; `#764`–`#827`):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, consolidated Vitest `151 → 66` files (`57` unit, `5` integration, `3` security, `1` reliability; **`2,359` passed** locally, **`96.64%` L / `87.28%` B**) & Playwright `32 → 25` specs (`-14` cold `goto`s in `#827`, `0` `waitForTimeout`). `tests/` totals **`133` code files / `42,113` L** (`-18,428` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Go-Live Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **24** per-locale JSON namespaces (**`168`** bundles + `7` root = `175`; **19** SSR incl. `accessibility` `#826` / **5** client-only), static-JSON SSR offload, shared `SubscriptionPassCard` & `useBookingConsent` (`#826`), WCAG `GiftDesignSwatchGroup`, `useBfcacheReset`, `/post/<lang>/*` SSR & Safari hydration, and `modern-web-guidance` (`0` `legacy-scan` findings) — holding Worker at `6.62 MiB` UTF-8 (`-1.45 MiB` vs `8.07 MiB`).
- **Phase 5 + Go-Live Backend:** Shared `/book` & UI primitives, SDK-free server Wix client, unified REST/crypto/throttle/cart/refund primitives, `22/22` native add-ons, `36` World Trios (`18` bookable + `18` on-request), **23** core blueprint items + **4** Flight Gift Certificates (`₪450–₪1,200`), **4** Ground School tracks (`ppl`/`ifr`/`cpl`/`ppl-oral`), ISO QR + `/r/[code]` + `+2y`, 41-article blog, SEO/AEO/GEO + brand guard, `#826` M1–M3/P1-1..5 hardening & L1–L6 slimming, & **`0` unused exports** (`1,840` / `883` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.5.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.5.0` (2026-12-19; minor auto-rollout to SimDream-Staging)** with **5 active extensions**, shipping `#820` (PRO/Corporate promo guards) & `#826` (`M2` Crew Club `LOYALTY` exemption + nameless-coupon fail-closed, `P1-1` `PARTIALLY_REFUNDED` clawback) atop `v5.3.0`. Live `simdream.co.il` Editor site stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Code Freeze Reached:** **`v1.100.1`** (`d3a83076`, Run `50559194120`, `#826`–`#828`) & Wix CLI App **`v5.5.0`** ship the complete Go-Live Fast Pack to Staging. **Next (Owner Action):** Connect **PayPlus** in Wix Dashboard + execute **Option A `simdream.co.il` DNS cutover** (`docs/wix/cutover-runbook.md`).

*Last updated: 2026-12-20*
