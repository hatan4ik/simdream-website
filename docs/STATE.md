# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release (Alpha Baseline — owner-verified production-ready):** **`v1.136.2`** (`f447a536`, Run `52983003029`, 3/3 green, `60/60` checks; Worker **`6.91 MiB`** UTF-8 / **`7.39 MiB`** `\u`-escaped, `7,572.36 KiB` / `2,031.83 KiB` gzip, `< 14.00 MiB` cap). Code is fully working and ready for **Alpha** freeze pending PayPlus + Option A DNS cutover.
- **Recent (`#1004`–`#1033`):** `#1004`/`#1006`/`#1009` (Email V1 + A4 PDF), `#1011`/`#1013`/`#1014`/`#1017` (Step 2, slim consent, Express Shop, World Trio dedupe), `#1019`/`#1021` (PDF bounds, `nativeCursor`, §14C(b) retry, `76` Vitest), `#1022` (scenic banners, ICAO chips, `StorefrontAddonCatalogGrid`), `#1025`/`#1027` (dual FAA faculty, fallback `SDGC-*` cancel, `from:` pass name, `oleg-kazak.webp` XMP, `useStickyBarOffset`), `#1029`/`#1031` (deps overrides), **`#1032`** (`/api/checkout` validate-before-throttle, `30/10m` cap), + 2026-12-31 Staging fix (`inStock: true` Catalog V3 inventory items for all 4 DIGITAL Gift Certs → `4/4` `HTTP 201`).
- **Stack:** Next.js 16 (**64** routes: `27` pages [`24` public incl. `/accessibility`, `/r/[code]`, & `/media-release` + `3` member] + `37` route handlers [`36` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), **`64`** env vars, Pure Wix Headless (Email Transmission V1 + SendGrid fallback), `7` languages, `3` themes (`studio` default, auto Night Shift) / `2` Cockpit tones (`squadron`, `cobalt`; `classic` retired).
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + `#935`–`#1027` (complete):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, Vitest `151 → 76` files (`67`/`5`/`3`/`1`; `2,697` tests) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/`: **`144` `.ts/.tsx` files / `48,372` L** (`-12,169` L vs `60,541` L); `scripts/`: **`53` files / `7,848` L**; `0` prod / `2` mod dev/CLI `glob` advisories (`wix-apps/`: `1` mod, `5` low).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + `#933`–`#1032` (complete):** Semantic CSS (`app/globals.css`, **`1,345` L**), 20 WOFF2 fonts (`app/fonts.css`), **26** i18n namespaces (**`182`** + `7` root = `189`; **20** SSR / **6** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal`, shared UI chrome, `useBfcacheReset`, `useStickyBarOffset`, `/post/<lang>/*` SSR, `modern-web-guidance` (`0` findings) — Worker **`6.91 MiB`** on `v1.136.2` (`7.39 MiB` escaped).
- **Phase 5 + `#934`–`#1027` (complete):** Source **`772` files / `121,942` L** (`.ts/.tsx/.css` incl. `proxy.ts`, excl. `.d.ts`), **114** XMP-pinned local media assets, `0` `node:crypto`, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request, `117` airports), **25** blueprint items (`8` plans) + **4** DIGITAL Catalog V3 Gift Certs (`₪450–₪1,200`), **4** Ground School tracks (dual FAA faculty), ISO QR + `/r/[code]`, 41-article blog, SEO/Discover guard, & **`0` unused exports** (`2,033` / `975` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.8.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.8.0` (2026-12-25; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`#911` atop `v5.7.0`, `0` vulns). Optional `v5.9.0` minor for `#934` cleanup (`birthday-pricing.ts`, `shared/birthday-claim.ts`, no behavior change). Live `simdream.co.il` Editor stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.136.2`** (`f447a536`, Run `52983003029`, 3/3 green, `60/60` checks) + Wix CLI App **`v5.8.0`** — **production-ready Alpha baseline** (4/4 DIGITAL Gift Certs `IN_STOCK` on Staging). **Next (Owner Action):** Pick Alpha versioning option, connect **PayPlus**, execute **Option A `simdream.co.il` cutover** (`ALLOW_IN_MEMORY_STORE` unset), & align 6 Staging service names (`docs/wix/cutover-runbook.md`).

*Last updated: 2026-12-31*
