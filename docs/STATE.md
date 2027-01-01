# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release (Alpha Baseline):** **`v1.140.0`** (`62746dca`, Run `53058679898`, 3/3 green, `60/60` checks, `41/41` blog groups; Worker **`7.00 MiB`** UTF-8 / **`7.51 MiB`** `\u`-escaped, `7,688.88 KiB` / `2,055.63 KiB` gzip, `< 14.00 MiB` cap) + `v1.140.1` (`fa7b5386`, deploying `#1051`) + `#1053` (`576115c8`). Ready for **Alpha** freeze pending PayPlus + Option A DNS cutover.
- **Recent (`#1019`–`#1053`):** `#1019`–`#1037` (PDF, FAA faculty, cert concepts, HE names), `#1039`–`#1045` (Wix Media emails, dual PDFs, `/api/qr`, Wingman email, slot clamp, `http://` origin), **`#1048`** (`WINGMAN_ANNUAL_CAP=1,000`, Terms `2026-12-31.1`), **`#1051`** (claim-before-mint `SDGC-*`, Wingman caps, `428` surface, `TRANSACTIONS_LIMIT=100`, `2.5 MB` PDF, `0` unused exports), **`#1053`** (test slimming & edge cases).
- **Stack:** Next.js 16 (**65** routes: `27` pages [`24` public incl. `/accessibility`, `/r/[code]`, & `/media-release` + `3` member] + `38` route handlers [`37` APIs incl. `/api/qr` + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), **`64`** env vars, Pure Wix Headless (Email Transmission V1 + SendGrid fallback), `7` languages, `3` themes (`studio` default, auto Night Shift) / `2` Cockpit tones (`squadron`, `cobalt`; `classic` retired).
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + `#935`–`#1053` (complete):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, Vitest `151 → 77` files (`68`/`5`/`3`/`1`; `2,713` tests) & Playwright `32 → 26` specs (`0` `waitForTimeout`). `tests/`: **`145` `.ts/.tsx` files / `48,899` L** (`-11,642` L vs `60,541` L); `scripts/`: **`53` files / `7,848` L**; `0` prod / `2` mod dev/CLI `glob` advisories (`wix-apps/`: `1` mod, `5` low).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + `#933`–`#1053` (complete):** Semantic CSS (`app/globals.css`, **`1,345` L**), 20 WOFF2 fonts (`app/fonts.css`), **26** i18n namespaces (**`182`** + `7` root = `189`; **20** SSR / **6** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal`, shared UI chrome, `useBfcacheReset`, `useStickyBarOffset`, `/post/<lang>/*` SSR, `modern-web-guidance` (`0` findings) — Worker **`7.00 MiB`** on `v1.140.0` (`7.51 MiB` escaped).
- **Phase 5 + `#934`–`#1053` (complete):** Source **`781` files / `123,785` L** (`.ts/.tsx/.css` incl. `proxy.ts`, excl. `.d.ts`), **116** XMP-pinned local media assets, `0` `node:crypto`, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request, `117` airports), **25** blueprint items (`8` plans) + **4** DIGITAL Catalog V3 Gift Certs (`₪450–₪1,200`, `IN_STOCK`), **4** Ground School tracks (dual FAA faculty), ISO QR + `/api/qr` + `/r/[code]`, 41-article blog, SEO/Discover guard, & **`0` unused exports** (of `2,061` / `985` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.8.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.8.0` (2026-12-25; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`#911` atop `v5.7.0`, `0` vulns). Optional `v5.9.0` minor for `#934` cleanup (`birthday-pricing.ts`, `shared/birthday-claim.ts`, no behavior change). Live `simdream.co.il` Editor stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.140.0`** (`62746dca`, Run `53058679898`, 3/3 green, `60/60` checks) + `v1.140.1` (`fa7b5386`, deploying `#1051`) + `#1053` (`576115c8`) + Wix CLI App **`v5.8.0`**. **Next (Owner Action):** Connect **PayPlus**, execute **Option A `simdream.co.il` cutover** (`ALLOW_IN_MEMORY_STORE` unset; Hebrew service names already accepted via `#1037`), & optionally tighten `Max Amram` custom shifts (`Sat 18:00–00:00`, `Tue–Thu 18:45–23:45`).

*Last updated: 2026-12-31*
