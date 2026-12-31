# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release (Alpha Baseline):** **`v1.139.1`** (`d2b8f0ec`, Run `53052065309`, 3/3 green, `60/60` checks, `41/41` blog groups; Worker **`7.00 MiB`** UTF-8 / **`7.51 MiB`** `\u`-escaped, `7,687.78 KiB` / `2,055.36 KiB` gzip, `< 14.00 MiB` cap) + `#1045` (`e569eab7`) on `main` (pending `v1.139.2` deploy). Ready for **Alpha** freeze pending PayPlus + Option A DNS cutover.
- **Recent (`#1019`–`#1045`):** `#1019`–`#1027` (PDF bounds, banners, dual FAA faculty, fallback cancel, `from:` note, `useStickyBarOffset`), `#1029`–`#1032` (deps, `/api/checkout` validate-before-throttle), **`#1035`** (7 cert concepts + 2 cockpit WebPs), **`#1037`** (Hebrew base names), **`#1039`** (Wix Media email URLs, dual PDFs, `/api/qr`, `public-site-origin.ts`), **`#1040`** (7-locale Wingman referral email), **`#1043`** (operating-hours slot clamp, `WixBookingCheckoutClientError`, `?locale=` QR), **`#1045`** (`resolveRequestPublicSiteOrigin` Wix internal `http://` upgrade).
- **Stack:** Next.js 16 (**65** routes: `27` pages [`24` public incl. `/accessibility`, `/r/[code]`, & `/media-release` + `3` member] + `38` route handlers [`37` APIs incl. `/api/qr` + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), **`64`** env vars, Pure Wix Headless (Email Transmission V1 + SendGrid fallback), `7` languages, `3` themes (`studio` default, auto Night Shift) / `2` Cockpit tones (`squadron`, `cobalt`; `classic` retired).
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + `#935`–`#1045` (complete):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, Vitest `151 → 77` files (`68`/`5`/`3`/`1`; `2,709` tests) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/`: **`145` `.ts/.tsx` files / `48,740` L** (`-11,801` L vs `60,541` L); `scripts/`: **`53` files / `7,848` L**; `0` prod / `2` mod dev/CLI `glob` advisories (`wix-apps/`: `1` mod, `5` low).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + `#933`–`#1045` (complete):** Semantic CSS (`app/globals.css`, **`1,345` L**), 20 WOFF2 fonts (`app/fonts.css`), **26** i18n namespaces (**`182`** + `7` root = `189`; **20** SSR / **6** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal`, shared UI chrome, `useBfcacheReset`, `useStickyBarOffset`, `/post/<lang>/*` SSR, `modern-web-guidance` (`0` findings) — Worker **`7.00 MiB`** on `v1.139.1` (`7.51 MiB` escaped).
- **Phase 5 + `#934`–`#1045` (complete):** Source **`781` files / `123,768` L** (`.ts/.tsx/.css` incl. `proxy.ts`, excl. `.d.ts`), **116** XMP-pinned local media assets, `0` `node:crypto`, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request, `117` airports), **25** blueprint items (`8` plans) + **4** DIGITAL Catalog V3 Gift Certs (`₪450–₪1,200`, `IN_STOCK`), **4** Ground School tracks (dual FAA faculty), ISO QR + `/api/qr` + `/r/[code]`, 41-article blog, SEO/Discover guard, & **`1` unused export** (`EMAIL_BRAND_PLANE_URL`, of `2,060` / `985` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.8.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.8.0` (2026-12-25; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`#911` atop `v5.7.0`, `0` vulns). Optional `v5.9.0` minor for `#934` cleanup (`birthday-pricing.ts`, `shared/birthday-claim.ts`, no behavior change). Live `simdream.co.il` Editor stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.139.1`** (`d2b8f0ec`, Run `53052065309`, 3/3 green, `60/60` checks) + `#1045` (`e569eab7` pending `v1.139.2` deploy) + Wix CLI App **`v5.8.0`**. **Next (Owner Action):** Connect **PayPlus**, execute **Option A `simdream.co.il` cutover** (`ALLOW_IN_MEMORY_STORE` unset; Hebrew service names already accepted via `#1037`), & optionally tighten `Max Amram` custom shifts (`Sat 18:00–00:00`, `Tue–Thu 18:45–23:45`).

*Last updated: 2026-12-31*
