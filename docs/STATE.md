# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.112.1`** (`a8fec593`, Run `51734430404`, 3/3 green incl. post-deploy verify; Worker **`6.72 MiB`** UTF-8 / `7.15 MiB` `\u`-escaped, `7,321.69 KiB` / `1,955.43 KiB` gzip, `< 14.00 MiB` cap).
- **Latest `main` (`d67000a3`, post-`v1.112.2`):** Merges `#904` (`b8f43d90`, backend/loyalty/coupon fixes) + `#905` (`f8971461`, UI/G201/test consolidation; Run `51831725099`, Worker **`6.72 MiB`** UTF-8 / `7.15 MiB` `\u`-escaped, `7,323.72 KiB` / `1,956.30 KiB` gzip) + `#907` (IP Ch. 14 `2026-12-25.1`, XMP metadata, `security.txt`, split AI `robots.txt`, edge hotlink/`noimageai` guard, 27 throttle scopes).
- **Stack:** Next.js 16 (**62** routes: `26` pages [`23` public incl. `/accessibility` & `/r/[code]` + `3` member] + `36` route handlers [`35` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `58` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Go-Live Test Consolidation (ADR 0002; `#764`–`#907`):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, consolidated Vitest `151 → 73` files (`64` unit, `5` integration, `3` security, `1` reliability; **`2,520` passed** / `20` live-only skipped = `2,540` in CI; `94.43%` Stmts / `87.30%` Branches / `93.31%` Funcs / `96.76%` Lines) & Playwright `32 → 26` specs (`usability`: `5`, `0` `waitForTimeout`). `tests/` totals **`142` code files / `45,853` L** (`-14,688` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Go-Live Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **25** per-locale JSON namespaces (**`175`** bundles + `7` root = `182`; **20** SSR incl. `world-tour-80` `#894` / **5** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal` + offloaded UI dicts (`#832`), shared `SubscriptionPassCard` & `useBookingConsent` (`#826`), WCAG `GiftDesignSwatchGroup`, `useBfcacheReset`, `/post/<lang>/*` SSR & Safari hydration, and `modern-web-guidance` (`0` `legacy-scan` findings) — Worker **`6.72 MiB`** UTF-8 on `v1.112.1` & `main` (`-1.35 MiB` vs `8.07 MiB`).
- **Phase 5 + Go-Live Backend:** Shared `/book` & UI primitives, SDK-free server Wix client, unified REST/crypto/throttle/cart/refund primitives, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request [`8×60m` + `13×90m`], `117` airports) + Included Trio picker (`#833`, `#837`), **25** core blueprint items (`8` plans incl. 2 World Tour) + **4** Flight Gift Certificates (`₪450–₪1,200`), **4** Ground School tracks (`ppl`/`ifr`/`cpl`/`ppl-oral`), ISO QR + `/r/[code]` + `+2y`, 41-article blog, SEO/AEO/GEO + brand guard, `#904` backend/loyalty/coupon fixes, & **`0` unused exports** (`1,940` / `930` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.7.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.7.0` (2026-12-23; minor auto-rollout to SimDream-Staging)** with **5 active extensions**, shipping `#870` (`schedule-grid.ts` hours), `#873` (`BRAVO15` fail-closed & 8s deadline), & synced lockfile (`0` vulns) atop `v5.5.0`. Live `simdream.co.il` Editor site stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.112.1`** (`a8fec593`, Run `51734430404`, green) + Wix CLI App **`v5.7.0`**; `main` **`d67000a3`** merges `#904`–`#907`. **Next (Owner Action):** Connect **PayPlus**, & execute **Option A `simdream.co.il` DNS cutover** (`docs/wix/cutover-runbook.md`).

*Last updated: 2026-12-25*
