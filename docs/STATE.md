# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.123.0`** (`f0fd112e`, Run `52415255224`, 3/3 green, `60/60` checks, `41/41` blog groups × 7 langs; Worker **`6.84 MiB`** UTF-8 / `7.31 MiB` `\u`-escaped, `7,480.98 KiB` / `2,008.52 KiB` gzip, `< 14.00 MiB` cap; **`v1.124.0`** `d4c7e05f` deploy Run `52419486422` in progress).
- **Latest `main` (`d4c7e05f`, `v1.124.0` `#965`):** Adds `#964` (Home Option B, 9/9 unique Spotlight slides), `#962` (World Tour banners, SVG map, 10 Adventure banners), `#958` (**Wix Email Transmission V1** primary mail), `#957` (39 World Trio banners), `#956` (**4 DIGITAL Catalog V3** gift certs + `sendgridConfigured`), `#954` (Gift Card `ORDER_PAID` fallback + 7-locale email), `#952` (`5.0` / `494` reviews), `#949` (workshops `₪7,900 / ₪11,900`), `#947` (7-locale Wingman/media/refund emails), `#945` (`wix-env.ts` `server-only` stub), & `#941`/`#943` (`/experiences` tabs & Logbook).
- **Stack:** Next.js 16 (**64** routes: `27` pages [`24` public incl. `/accessibility`, `/r/[code]`, & `/media-release` + `3` member] + `37` route handlers [`36` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `58` env vars, Pure Wix Headless (Email Transmission V1 + SendGrid fallback), `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + `#935`/`#937`/`#954` (complete):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, Vitest `151 → 76` files (`67`/`5`/`3`/`1`; `gift-card-fulfillment.test.ts` added in `#954`) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/`: **`145` files / `47,353` L** (`-13,188` L vs `60,541` L); `scripts/`: **`53` files / `7,848` L**; `0` audit advisories.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + `#933`/`#941` (complete):** Semantic CSS (`app/globals.css`, **`1,320` L**), 20 WOFF2 fonts (`app/fonts.css`), **26** i18n namespaces (**`182`** + `7` root = `189`; **20** SSR / **6** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal`, shared `ErrorAlert`/`DialogCloseButton`/`skeleton`/`useCrewClubCopy`, WCAG `GiftDesignSwatchGroup`, `useBfcacheReset`, `/post/<lang>/*` SSR, `modern-web-guidance` (`0` findings) — Worker **`6.84 MiB`** on `v1.123.0` (`6.79 MiB` on `v1.117.4`).
- **Phase 5 + `#934`/`#936`/`#956–#964` (complete):** Source **`760` files / `119,096` L** (`.ts/.tsx/.css`), **107** XMP-pinned local media assets, `0` `node:crypto`, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request, `117` airports), **25** blueprint items (`8` plans) + **4** DIGITAL Catalog V3 Gift Certs (`₪450–₪1,200`), **4** Ground School tracks, ISO QR + `/r/[code]`, 41-article blog, SEO/brand guard, & **`0` unused exports** (`1,998` / `963` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.8.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.8.0` (2026-12-25; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`#911` atop `v5.7.0`, `0` vulns). Optional `v5.9.0` minor for `#934` cleanup (`birthday-pricing.ts`, `shared/birthday-claim.ts`, no behavior change). Live `simdream.co.il` Editor stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.123.0`** (`f0fd112e`, Run `52415255224`, 3/3 green, `60/60` checks; `v1.124.0` `d4c7e05f` Run `52419486422` in progress) + Wix CLI App **`v5.8.0`**. **Next (Owner Action):** Finish **Option A `simdream.co.il` DNS cutover**, PayPlus E2E test, & per-instructor shift hours (`docs/wix/cutover-runbook.md`).

*Last updated: 2026-12-28*
