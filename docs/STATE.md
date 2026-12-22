# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.104.0`** (`5b262da2`, Run `50957274568`, green; Worker **`6.61 MiB`** UTF-8 / `7.01 MiB` `\u`-escaped, `7,177.35 KiB` / `1,929.72 KiB` gzip, `< 14.00 MiB` cap); **`v1.104.1`** (`844b8d22`, Run `50968349491`) awaiting staging approval.
- **Latest `main` (`844b8d22`, `v1.104.1`):** Adds `#830`–`#851` & `#670` atop `#826`–`#829`: lazy `TrackCheckoutModal` + offloaded 7-locale UI dicts (`#832`), 39 World Trios (`#833`: `KTTS`, `ZKPY`, `ETOPS`, `VIAG RWY 23`) + Step 2/Express Included Trio picker (`#837`), Google rating `5.0 / 472` (`#670`), native EN/RU portal & Aerophobia КПТ overhauls (`#830`/`#835`/`#839`/`#841`/`#843`/`#845`/`#847`/`#851`), and WebKit `/data/i18n` teardown guard (`#849`).
- **Stack:** Next.js 16 (**61** routes: `26` pages [`23` public incl. `/accessibility` & `/r/[code]` + `3` member] + `35` route handlers [`34` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `54` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Go-Live Readiness

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Go-Live Test Consolidation (ADR 0002; `#764`–`#849`):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, consolidated Vitest `151 → 66` files (`57` unit, `5` integration, `3` security, `1` reliability; **`2,345` passed** / `20` live-only skipped = `2,365` in CI, **`96.62%` L / `87.21%` B**) & Playwright `32 → 25` specs (`-14` cold `goto`s in `#827`, WebKit i18n teardown guard `#849`, `0` `waitForTimeout`). `tests/` totals **`133` code files / `42,232` L** (`-18,309` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Go-Live Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **24** per-locale JSON namespaces (**`168`** bundles + `7` root = `175`; **19** SSR incl. `accessibility` `#826` / **5** client-only), static-JSON SSR offload, lazy `TrackCheckoutModal` + offloaded UI dicts (`#832`), shared `SubscriptionPassCard` & `useBookingConsent` (`#826`), WCAG `GiftDesignSwatchGroup`, `useBfcacheReset`, `/post/<lang>/*` SSR & Safari hydration, and `modern-web-guidance` (`0` `legacy-scan` findings) — holding Worker at `6.61 MiB` UTF-8 (`-1.46 MiB` vs `8.07 MiB`).
- **Phase 5 + Go-Live Backend:** Shared `/book` & UI primitives, SDK-free server Wix client, unified REST/crypto/throttle/cart/refund primitives, `22/22` native add-ons, **`39`** World Trios (`18` bookable + `21` on-request [`8×60m` + `13×90m`], `117` airports) + Included Trio picker (`#833`, `#837`), **23** core blueprint items + **4** Flight Gift Certificates (`₪450–₪1,200`), **4** Ground School tracks (`ppl`/`ifr`/`cpl`/`ppl-oral`), ISO QR + `/r/[code]` + `+2y`, 41-article blog, SEO/AEO/GEO + brand guard, `#826` M1–M3/P1-1..5 hardening & L1–L6 slimming, & **`0` unused exports** (`1,860` / `887` files).

## External & Owner-Gated Items

1. **Production Launch Blockers (Owner Action):** Connect **PayPlus** inside Wix Dashboard on **SimDream-Staging** (sandbox payment/cancel/refund → live), then execute **Option A Cutover** (`docs/wix/cutover-runbook.md`: attach `simdream.co.il` DNS, set `NEXT_PUBLIC_APP_URL`, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`, run `npm run wix:readiness`).
2. **Wix Custom App `v5.5.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`):** **Released `v5.5.0` (2026-12-19; minor auto-rollout to SimDream-Staging)** with **5 active extensions**, shipping `#820` (PRO/Corporate promo guards) & `#826` (`M2` Crew Club `LOYALTY` exemption + nameless-coupon fail-closed, `P1-1` `PARTIALLY_REFUNDED` clawback) atop `v5.3.0`. Live `simdream.co.il` Editor site stays read-only.
3. **Post-Launch Non-Blockers:** Google Business Profile OAuth (pending Google Support ticket; legacy Places fallback live), Crew Club **Phase 4** silent historical backfill + launch email, analytics vendor selection.

## Next Milestone

**Staging Live on `v1.104.0`** (`5b262da2`, Run `50957274568`, green) + Wix CLI App **`v5.5.0`**; `main` **`v1.104.1`** (`844b8d22`, Run `50968349491`) adds `#849` & `#851`. **Next (Owner Action):** Approve `v1.104.1` on Staging, connect **PayPlus** in Wix Dashboard, & execute **Option A `simdream.co.il` DNS cutover** (`docs/wix/cutover-runbook.md`).

*Last updated: 2026-12-22*
