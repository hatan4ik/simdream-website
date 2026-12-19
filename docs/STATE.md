# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging & latest `main` release:** **`v1.95.1`** (`58109a9e`, Run `50431185258`, green; Worker **`6.50 MiB`** UTF-8 / `6.86 MiB` `\u`-escaped, `7,028.93 KiB` / `1,895.11 KiB` gzip, `14.00 MiB` cap) — ships `#786`–`#798`: `#787` (41-article / 287-post blog corpus), `#789` (coupon draft-reset preservation), `#791` (checkout language, URL coupon, member name, `birthDate`, & Cart V2 prefill inheritance), `#792` (7-locale commercial SEO, `PageJsonLd`, non-JS SSR parity & `llms.txt`), `#795` (visible 7-locale AEO FAQs, `SpeakableSpecification`, & Related Guides), & `#796` (`SimDream` / `סימדרים` brand spelling guard).
- **Stack:** Next.js 16 (**60** routes: `25` pages [`22` public incl. `/r/[code]` + `3` member] + `35` route handlers [`34` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `52` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Waves 1–17 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Waves 1–17 Tests (see ADR 0002; `#764`–`#796`):** Retired `tests/visual/` (44 PNGs), added `wix-apps/` coverage, consolidated Vitest `151 → 68` files (`59` unit, `5` integration, `3` security, `1` reliability; **`2,324` passed** / `20` live-only skipped = `2,344` in CI, **`97.03%` L / `87.87%` B**) & Playwright `32 → 25` specs (`0` `waitForTimeout`). `tests/` totals **`135` code files / `40,739` L** (`-19,802` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app (`scripts/audit-gate.mjs`).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Waves 3–17 Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **23** per-locale JSON namespaces (**`161`** bundles + `7` root = `168`; **15** SSR / **8** client-only incl. `page-faqs` `#795`), static-JSON SSR offload (`static-json-loader.ts`, `#779`/`#792`/`#795`), and `modern-web-guidance` + `web-design-guidelines` (`#759`, `#768`, `#774`, **`0` `legacy-scan` findings** across `322` files) — holding Worker at `6.50 MiB` UTF-8 (`-1.57 MiB` vs `8.07 MiB`).
- **Phase 5 + Waves 3–17 Backend:** Shared `/book` & UI primitives (`#779`), dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk`, unified REST/crypto/throttle/cart/refund primitives, `22/22` native add-ons, `36` World Trios (`18` bookable + `18` on-request, `108` airports), **23** core blueprint items (`10` services + `6` plans + `7` Digital Gift Card variants, `18` `allPresetVariants`) + **4** Flight Gift Certificates (`₪450–₪1,200`), PPL/IFR/CPL Ground School (`#749`, `#753`), ISO QR + `/r/[code]` + `+2y` (`#755`–`#757`, `#761`), 41-article blog (`#787`), checkout inheritance (`#789`/`#791`), SEO/AEO/GEO + brand guard (`#777`, `#780`, `#792`, `#795`, `#796`), fail-closed SPI/refund/loyalty/gift-cert hardening (`#764`/`#768`/`#779`), & **`0` unused exports** (`1,790` / `858` files).

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.2.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Released `v5.2.0` (2026-12-18; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders), shipping `#602–#705` + `#747` (Gift Card/Certificate promo-coupon blocking) + `#766` (`0`-vuln lockfile). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.95.1`** (`58109a9e`, Run `50431185258`, green) and Wix CLI app **`v5.2.0`** are live on Staging and synced with `main`. **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-19*
