# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.117.3`** (`d55da191`, Run `52066191388`, green; Worker **`6.82 MiB`** UTF-8 / `7.27 MiB` `\u`-escaped, `7,443.01 KiB` / `1,987.88 KiB` gzip, `< 14.00 MiB` cap).
- **Latest `main` (`dd160c81`, post-`v1.117.3`):** Merges slimming PRs `#933` (`-222` L), `#934` (`-30` L), `#935` (`-94` L), & `#937` (`-71` L) — net **`-417` L** / `176` files — atop `v1.117.3` (`#930`), `#926` (`c052fc01`, Worker **`6.81 MiB`** / `1,985.71 KiB` gzip), `#925`, `#923` (`/media-release`), & `#904`–`#921` (`2026-12-25.2`, `LICENSE`, 28 scopes).
- **Stack:** Next.js 16 (**64** routes: `27` pages [`24` public incl. `/accessibility`, `/r/[code]`, & `/media-release` + `3` member] + `37` route handlers [`36` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `58` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + `#935`/`#937` (complete):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, Vitest `151 → 75` files (`66`/`5`/`3`/`1`; **`2,630` passed** / `20` skipped = `2,650`; last CI cov `c052fc01`: `94.70%` / `87.47%` / `93.71%` / `97.01%`) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/`: **`144` files / `46,628` L** (`-13,913` L vs `60,541` L); `scripts/`: **`53` files / `7,827` L**; `0` audit advisories.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + `#933` (complete):** Semantic CSS (`app/globals.css`, **`1,190` L**), 20 WOFF2 fonts (`app/fonts.css`), **26** i18n namespaces (**`182`** + `7` root = `189`; **20** SSR / **6** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal`, shared `ErrorAlert`/`DialogCloseButton`/`skeleton`/`useCrewClubCopy`, WCAG `GiftDesignSwatchGroup`, `useBfcacheReset`, `/post/<lang>/*` SSR, `modern-web-guidance` (`0` findings) — Worker **`6.82 MiB`** on `v1.117.3` (`6.81 MiB` on `c052fc01`).
- **Phase 5 + `#934` (complete):** Source **`747` files / `116,557` L**, folded `member-ownership`/`promo-45-window`/`consent/gate`, `0` `node:crypto`, split `media-release/copy-{primary,secondary}.ts` & `loyalty-coupon-schemas.ts`, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request, `117` airports), **25** blueprint items (`8` plans) + **4** Gift Certs (`₪450–₪1,200`), **4** Ground School tracks, ISO QR + `/r/[code]`, 41-article blog, SEO/brand guard, & **`0` unused exports** (`1,967` / `949` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.8.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.8.0` (2026-12-25; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`#911` atop `v5.7.0`, `0` vulns). Optional `v5.9.0` minor for `#934` cleanup (`birthday-pricing.ts`, `shared/birthday-claim.ts`, no behavior change). Live `simdream.co.il` Editor stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.117.3`** (`d55da191`, Run `52066191388`, green) + Wix CLI App **`v5.8.0`**; `main` **`dd160c81`** merges `#933`, `#934`, `#935`, & `#937`. **Next (Owner Action):** Connect **PayPlus**, & execute **Option A `simdream.co.il` DNS cutover** (`docs/wix/cutover-runbook.md`).

*Last updated: 2026-12-27*
