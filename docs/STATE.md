# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.111.0`** (`39a6ea01`, Run `51706584286`, 3/3 green incl. post-deploy verify; Worker **`6.72 MiB`** UTF-8 / `7.16 MiB` `\u`-escaped, `7,328.38 KiB` / `1,957.26 KiB` gzip, `< 14.00 MiB` cap).
- **Latest `main` (`31b5cae7`, post-`v1.111.0`):** Merges PR **`#896`** (`e9607dd5`, backend/loyalty fixes) + PR **`#897`** (`31b5cae7`, UI/RTL/test consolidation; Run `51711180802`, Worker **`6.71 MiB`** UTF-8 / `7.14 MiB` `\u`-escaped, `7,316.08 KiB` / `1,953.96 KiB` gzip) atop `#888`/`#889`/`#894`/`v1.111.0`.
- **Stack:** Next.js 16 (**62** routes: `26` pages [`23` public incl. `/accessibility` & `/r/[code]` + `3` member] + `36` route handlers [`35` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `58` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Go-Live Test Consolidation (ADR 0002; `#764`–`#897`):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, consolidated Vitest `151 → 72` files (`63` unit, `5` integration, `3` security, `1` reliability; **`2,477` passed** / `20` live-only skipped = `2,497` in CI; `94.33%` Stmts / `87.12%` Branches / `93.31%` Funcs / `96.68%` Lines) & Playwright `32 → 26` specs (`usability`: `5`, `0` `waitForTimeout`). `tests/` totals **`142` code files / `45,421` L** (`-15,120` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Go-Live Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **25** per-locale JSON namespaces (**`175`** bundles + `7` root = `182`; **20** SSR incl. `world-tour-80` `#894` / **5** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal` + offloaded UI dicts (`#832`), shared `SubscriptionPassCard` & `useBookingConsent` (`#826`), WCAG `GiftDesignSwatchGroup`, `useBfcacheReset`, `/post/<lang>/*` SSR & Safari hydration, and `modern-web-guidance` (`0` `legacy-scan` findings) — Worker `6.72 MiB` UTF-8 on `v1.111.0`, **`6.71 MiB`** on `main` (`-1.36 MiB` vs `8.07 MiB`).
- **Phase 5 + Go-Live Backend:** Shared `/book` & UI primitives, SDK-free server Wix client, unified REST/crypto/throttle/cart/refund primitives, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request [`8×60m` + `13×90m`], `117` airports) + Included Trio picker (`#833`, `#837`), **25** core blueprint items (`8` plans incl. 2 World Tour) + **4** Flight Gift Certificates (`₪450–₪1,200`), **4** Ground School tracks (`ppl`/`ifr`/`cpl`/`ppl-oral`), ISO QR + `/r/[code]` + `+2y`, 41-article blog, SEO/AEO/GEO + brand guard, `#896` ledger/backend hardening, & **`0` unused exports** (`1,937` / `927` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.7.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.7.0` (2026-12-23; minor auto-rollout to SimDream-Staging)** with **5 active extensions**, shipping `#870` (`schedule-grid.ts` hours), `#873` (`BRAVO15` fail-closed & 8s deadline), & synced lockfile (`0` vulns) atop `v5.5.0`. Live `simdream.co.il` Editor site stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.111.0`** (`39a6ea01`, Run `51706584286`, green) + Wix CLI App **`v5.7.0`**; `main` **`31b5cae7`** merges `#896` + `#897`. **Next (Owner Action):** Connect **PayPlus**, & execute **Option A `simdream.co.il` DNS cutover** (`docs/wix/cutover-runbook.md`).

*Last updated: 2026-12-25*
