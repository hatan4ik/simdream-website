# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release (Alpha Baseline):** **`v1.145.1`** (`187e2e7c`, Run `53206426818`, 3/3 green; Worker **`7.06 MiB`** UTF-8 / **`7.57 MiB`** `\u`-escaped, `7,751.15 KiB` / `2,068.12 KiB` gzip, `< 14.00 MiB`); `main` at **`v1.146.0`** (`97b56113`, `v1.145.2` `53312307609` waiting / `v1.146.0` `53318520011` pending).
- **Recent (`#1066`–`#1087`):** `#1066`/`#1069`/`#1071` (Crew Club quorum wave: 10-probe health, 365d `settledAt`, `id:$in` GC check, sparse queue, 14d sweep), **`#1074`/`#1077`** (one-way `queryWixCouponsByCodes` sync + collapsible past items, `$date` unwrap, coupon `fieldMask`), **`#1076`** (`step2Title`), **`#1080`/`#1082`/`#1084`/`#1087`** (Customer Inspector & Reset w/ RBAC, `memberId` Loyalty V1 filter, voucher warnings), **`#1086`** (4×/day `41 */6 * * *` cron).
- **Stack:** Next.js 16 (**66** routes: `27` pages [`24` public incl. `/accessibility`, `/r/[code]`, & `/media-release` + `3` member] + `39` route handlers [`38` APIs incl. `/api/qr`, `/api/wix/loyalty/sweep` + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), **`64`** env vars, Pure Wix Headless (Email Transmission V1 + SendGrid fallback), `7` languages, `3` themes (`studio` default, auto Night Shift) / `2` Cockpit tones (`squadron`, `cobalt`; `classic` retired).
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + `#935`–`#1087` (complete):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` + `wix-admin-customer.test.ts`, Vitest `151 → 79` files (`70`/`5`/`3`/`1`; `2,747` tests) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/`: **`147` `.ts/.tsx` files / `50,143` L** (`-10,398` L vs `60,541` L); `scripts/`: **`53` code files / `7,847` L**; `0` prod / `2` mod dev `glob` (`wix-apps/`: `1` mod, `5` low).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + `#933`–`#1060` (complete):** Semantic CSS (`app/globals.css`, **`1,448` L**), 20 WOFF2 fonts (`app/fonts.css`), IS 5568 Accessibility Menu (`#1056`), **26** i18n namespaces (**`182`** + `7` root = `189`; **20** SSR / **6** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal`, shared UI chrome, `useBfcacheReset`, `useStickyBarOffset`, `/post/<lang>/*` SSR, `modern-web-guidance` (`0` findings) — Worker **`7.06 MiB`** on `v1.145.1` (`7.57 MiB` escaped).
- **Phase 5 + `#934`–`#1087` (complete):** Source **`798` files / `127,398` L** (`.ts/.tsx/.css` incl. `wix-apps/`, `proxy.ts`, excl. `.d.ts`), **116** XMP-pinned local media assets, `0` `node:crypto`, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request, `117` airports), **25** blueprint items (`8` plans) + **4** DIGITAL Catalog V3 Gift Certs (`₪450–₪1,200`, `IN_STOCK`), **4** Ground School tracks (dual FAA faculty), ISO QR + `/api/qr` + `/r/[code]`, 41-article blog, SEO/Discover guard, & **`0` unused exports** (of `2,080` / `1,004` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **`v5.8.0`** baseline (2026-12-25); repo now hosts **6 active extensions** (added `customerResetPage` + `admin-customer/{lookup,wipe}.ts` w/ RBAC in `#1080`/`#1082`/`#1084`/`#1087`; `1` mod, `5` low audit advisories). Release new CLI app minor after fixing audit P0s. Live `simdream.co.il` Editor stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.145.1`** (`187e2e7c`, Run `53206426818`, 3/3 green); `main @ v1.146.0` (`97b56113`, `v1.145.2`/`v1.146.0` awaiting publish). **Next (Owner Action):** Connect **PayPlus**, execute **Option A `simdream.co.il` cutover** (`ALLOW_IN_MEMORY_STORE` unset), & set `ADMIN_WIPE_ALLOWED_USER_IDS` after hardening `customer-reset`.

*Last updated: 2027-01-02*
