# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.117.4`** (`ffcbce1a`, Run `52130902946`, 3/3 green, `60/60` post-deploy checks; Worker **`6.79 MiB`** UTF-8 / `7.24 MiB` `\u`-escaped, `7,409.17 KiB` / `1,984.83 KiB` gzip, **`-1.28 MiB`** vs `8.07 MiB`, `< 14.00 MiB` cap).
- **Latest `main` (`ffcbce1a`, `v1.117.4` `#939`):** Includes `#932` (`f974564f`, optional `orderReference` Cl. `4.21` on `/refund`), `#936` (`ae7f51f0`, `page-structured-data-courses.ts`), `#938`, `#933–#935`/`#937` (`-417` L), `#930` (`2026-12-27.1`), `#926`, `#925`, `#923` (`/media-release`), & `#904–#921` (`LICENSE`, 28 scopes).
- **Stack:** Next.js 16 (**64** routes: `27` pages [`24` public incl. `/accessibility`, `/r/[code]`, & `/media-release` + `3` member] + `37` route handlers [`36` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `58` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + `#935`/`#937` (complete):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, Vitest `151 → 75` files (`66`/`5`/`3`/`1`; **`2,651` passed** locally at `ffcbce1a`: `94.66%` / `87.48%` / `93.72%` / `96.96%` v8 cov) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/`: **`144` files / `46,641` L** (`-13,900` L vs `60,541` L); `scripts/`: **`53` files / `7,827` L**; `0` audit advisories.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + `#933` (complete):** Semantic CSS (`app/globals.css`, **`1,190` L**), 20 WOFF2 fonts (`app/fonts.css`), **26** i18n namespaces (**`182`** + `7` root = `189`; **20** SSR / **6** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal`, shared `ErrorAlert`/`DialogCloseButton`/`skeleton`/`useCrewClubCopy`, WCAG `GiftDesignSwatchGroup`, `useBfcacheReset`, `/post/<lang>/*` SSR, `modern-web-guidance` (`0` findings) — Worker **`6.79 MiB`** on `v1.117.4` (`6.82 MiB` on `v1.117.3`).
- **Phase 5 + `#934`/`#936` (complete):** Source **`748` files / `116,576` L** (`.ts/.tsx/.css`), folded `member-ownership`/`promo-45-window`/`consent/gate`, `0` `node:crypto`, split `media-release/copy-{primary,secondary}.ts`, `page-structured-data-courses.ts` & `loyalty-coupon-schemas.ts`, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request, `117` airports), **25** blueprint items (`8` plans) + **4** Gift Certs (`₪450–₪1,200`), **4** Ground School tracks, ISO QR + `/r/[code]`, 41-article blog, SEO/brand guard, & **`0` unused exports** (`1,967` / `950` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.8.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.8.0` (2026-12-25; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`#911` atop `v5.7.0`, `0` vulns). Optional `v5.9.0` minor for `#934` cleanup (`birthday-pricing.ts`, `shared/birthday-claim.ts`, no behavior change). Live `simdream.co.il` Editor stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.117.4`** (`ffcbce1a`, Run `52130902946`, 3/3 green, `60/60` checks) + Wix CLI App **`v5.8.0`**. **Next (Owner Action):** Connect **PayPlus**, & execute **Option A `simdream.co.il` DNS cutover** (`docs/wix/cutover-runbook.md`).

*Last updated: 2026-12-27*
