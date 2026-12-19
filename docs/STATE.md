# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging release:** **`v1.97.0`** (`3e7ed621`, Run `50519143983`, green; Worker **`6.52 MiB`** UTF-8 / `6.89 MiB` `\u`-escaped, `7,054.18 KiB` / `1,900.24 KiB` gzip, `14.00 MiB` cap) — ships `#805` (Wave 18 PR 3 lean consolidation), `#807` (Wix App `v5.3.0` TS6 fix), `#808` (prod source maps off + console strip), & `#809` (cutover ops/workflows, `SIMDREAM_SITE_ORIGIN`, `WIX_LOYALTY_SITE_URL`); `v1.97.1` (`4ebbfa16`, Run `50520301174`) awaiting approval.
- **Latest `main` (`5180273a`, incl. `#807`–`#813`):** Adds `#812` (Pre-Launch PR A: birthday opt-out/`SDGC-*` auto-suppress, Cart V2 rollback, atomic Gift Cert email claim + qty 100, Crew Club referral/guest-benefits throttles & 25-coupon cap), `#813` (`v1.97.1`), & `#811` (Pre-Launch PR B: `/post/<lang>/*` SSR, `18` SSR namespaces, Arabic metadata/GBP isolation, Safari hydration, `proxy.ts` lazy UUID + unconditional `X-SimDream-Release`, `/dashboard` & callback `noindex`, `SimDream`/`סימדרים` sweep). Worker: **`6.54 MiB`** UTF-8 (`6.92 MiB` `\u`-escaped, `7,082.20 KiB` / `1,907.42 KiB` gzip).
- **Stack:** Next.js 16 (**60** routes: `25` pages [`22` public incl. `/r/[code]` + `3` member] + `35` route handlers [`34` APIs + `/rss.xml`]), React 19, TS strict, Node 26 / npm 12, `8` direct runtime deps (zero-dep `lib/qr/`), `54` env vars, Pure Wix Headless + SendGrid, `7` languages, `3` themes / `3` Cockpit tones.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs).

## Active Initiative: Repo Slimming, FAANG Minimization & Waves 1–19 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Waves 1–19 Tests (ADR 0002; `#764`–`#812`):** Retired `tests/visual/` (44 PNGs) & `a11y-baseline.json`, added `wix-apps/` coverage, consolidated Vitest `151 → 69` files (`60` unit, `5` integration, `3` security, `1` reliability; **`2,372` passed** / `20` live-only skipped = `2,392`, **`96.91%` L / `87.59%` B**) & Playwright `32 → 25` specs (`0` `waitForTimeout`). `tests/` totals **`136` code files / `42,307` L** (`-18,234` L vs `60,541` L); `0` `npm audit` advisories across storefront & Wix CLI app (`scripts/audit-gate.mjs`).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts, host-aware cutover ops (`#809`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Waves 3–19 Frontend:** Semantic CSS tokens (`app/globals.css`), 20 self-hosted WOFF2 fonts (`app/fonts.css`), **23** per-locale JSON namespaces (**`161`** bundles + `7` root = `168`; **18** SSR incl. `home-readouts` & `legal-pages` `#811` / **5** client-only), static-JSON SSR offload, WCAG `GiftDesignSwatchGroup`, `useBfcacheReset`, `/post/<lang>/*` SSR & Safari hydration (`#811`), and `modern-web-guidance` (`0` `legacy-scan` findings) — holding Worker at `6.54 MiB` UTF-8 (`-1.53 MiB` vs `8.07 MiB`; Staging `v1.97.0` `6.52 MiB`).
- **Phase 5 + Waves 3–19 Backend:** Shared `/book` & UI primitives, SDK-free server Wix client, unified REST/crypto/throttle/cart/refund primitives, `22/22` native add-ons, `36` World Trios (`18` bookable + `18` on-request), **23** core blueprint items + **4** Flight Gift Certificates (`₪450–₪1,200`), **4** Ground School tracks (`ppl`/`ifr`/`cpl`/`ppl-oral`, `#753`/`#800`), ISO QR + `/r/[code]` + `+2y`, 41-article blog, SEO/AEO/GEO + brand guard, `#808` prod source-map/console lock, `#812` checkout/fulfillment/referral hardening, & **`0` unused exports** (`1,810` / `872` files).

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.3.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Released `v5.3.0` (2026-12-19; minor auto-rollout to SimDream-Staging)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders), shipping `#804` (loyalty `startTime` claim binding + multi-booking duplicate `holdId` guard) atop `#602–#766`. Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.97.0`** (`3e7ed621`, Run `50519143983`, green) and Wix CLI app **`v5.3.0`** are live on Staging (`v1.97.1` `4ebbfa16`, Run `50520301174` queued); `main` (`5180273a`) adds `#811`–`#813`. **Next:** approve `v1.97.1` / promote `v1.97.2` when ready. **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-19*
