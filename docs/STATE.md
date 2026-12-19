# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.96.1`** (`3f0fa931`, Run `50491300348`, green; Worker **`6.52 MiB`** UTF-8 / `6.89 MiB` `\u`-escaped, `7,058.48 KiB` / `1,899.61 KiB` gzip, `14.00 MiB` cap) — ships `#800` (FAA PPL Oral Exam Prep `6h`/`₪3,000`), `#802` (Wave 18 PR 2: blog AEO, `/gifts` + `blog-cta` SSR parity, single-read `blog-seo.json`, mounted `?code=` reset, `SimDream`/`סימדרים` guard), & `#804` (Wave 18 PR 1: loyalty `startTime`/multi-booking `holdId` guard, Gift Cert `couponId`/503 retry, O(1) Wingman payouts, local BirthdayCalculator, parallel `/api/loyalty/account`).
- **Latest `main` (`b46f5448`, incl. `#805`):** Adds `#805` (Wave 18 PR 3: `-183` L lean consolidation, WCAG `GiftDesignSwatchGroup`, dead a11y baseline/wrappers removed, hook/planner splits, `useBfcacheReset`, 16 SSR namespaces disk-tested). Worker: **`6.52 MiB`** UTF-8 (`7,054.06 KiB` / `1,900.19 KiB` gzip).
- **Stack:** Next.js 16 (**60** routes: `25` pages [`22` public incl. `/r/[code]` + `3` member] + `35` route handlers [`34` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `53` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Waves 1–18 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Waves 1–18 Tests (see ADR 0002; `#764`–`#805`):** Retired `tests/visual/` (44 PNGs) & dead `a11y-baseline.json` (`#805`), added `wix-apps/` coverage, consolidated Vitest `151 → 68` files (`59` unit, `5` integration, `3` security, `1` reliability; **`2,334` passed** / `20` live-only skipped = `2,354` in CI, **`96.83%` L / `87.72%` B**) & Playwright `32 → 25` specs (`0` `waitForTimeout`). `tests/` totals **`135` code files / `41,436` L** (`-19,105` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app (`scripts/audit-gate.mjs`).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Waves 3–18 Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **23** per-locale JSON namespaces (**`161`** bundles + `7` root = `168`; **16** SSR incl. `page-faqs` `#795` & `blog-cta` `#802` / **7** client-only), static-JSON SSR offload (`static-json-loader.ts`), WCAG `GiftDesignSwatchGroup` & `useBfcacheReset` (`#805`), and `modern-web-guidance` + `web-design-guidelines` (`0` `legacy-scan` findings) — holding Worker at `6.52 MiB` UTF-8 (`-1.55 MiB` vs `8.07 MiB`).
- **Phase 5 + Waves 3–18 Backend:** Shared `/book` & UI primitives, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk`, unified REST/crypto/throttle/cart/refund primitives, `22/22` native add-ons, `36` World Trios (`18` bookable + `18` on-request, `108` airports), **23** core blueprint items + **4** Flight Gift Certificates (`₪450–₪1,200`), **4** Ground School tracks (`ppl`/`ifr`/`cpl`/`oral_prep`, `#753`/`#800`), ISO QR + `/r/[code]` + `+2y`, 41-article blog (`#787`), checkout inheritance (`#789`/`#791`), SEO/AEO/GEO + brand guard (`#792`–`#802`), Wave 18 money/data-loss/O(1)-referral/split hardening (`#804`/`#805`), & **`0` unused exports** (`1,807` / `870` files).

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.3.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Released `v5.3.0` (2026-12-19; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders), shipping `#804` (loyalty `startTime` claim binding + multi-booking duplicate `holdId` guard) atop `#602–#766`. Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.96.1`** (`3f0fa931`, Run `50491300348`, green) and Wix CLI app **`v5.3.0`** are live on Staging; `main` (`f1c22320`) adds `#805` (Wave 18 PR 3 lean consolidation) & `#806`. **Next:** promote `v1.96.2` when ready. **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-19*
