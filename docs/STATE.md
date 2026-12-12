# Project State

Live operational snapshot for **SimDream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live release on Wix Staging:** `v1.66.0` (24 World Trios / 10 Adventures + full `/ponytail-audit` hardening from `v1.65.5`; Next.js 16, React 19, TypeScript strict, Node 26 / npm 12, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Cloudflare Worker `< 9 MiB` UTF-8 / `14.00 MiB` budget)
- **CI heavy runners:** `CI_HEAVY_RUNNER` currently unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: 5-Phase Repo Slimming & Single Source of Truth

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed documentation sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md` SHA-256 ratchet, enforced size-budgeted Single-Source-of-Truth docs (`AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/STATE.md`, `docs/adr/`), and removed dead tools/deps (`tools/crm-migration/`, `@keploy`, `sharp`).
- **Phase 2 (complete):** Test suite de-brittling — retired `tests/visual/` (44 PNGs, 35.6 MB) and `scripts/update-visual-baselines.sh`, pruned 36 brittle unit meta/copy-nitpick tests, gated `fast-check` runs behind `FAST_CHECK_EXHAUSTIVE=1` (full Vitest ~20–35s), added `data-testid` hooks across booking/gifts/contact/workshops/refund, slimmed `tests/usability/` (26 → 4 core specs), slimmed `tests/a11y/`, and consolidated 6 overlapping `tests/e2e/` specs.
- **Phase 3 (complete):** CI/CD pipeline slimming — consolidated 11 → 8 workflows (`pr-mergeability.yml` → `ci.yml`, `wix-rollback.yml` → `wix-release.yml`, `security-history-audit.yml` → `codeql.yml`), deduplicated cross-browser/Lighthouse via reusable `nightly.yml`, collapsed `web-quality` to 1 VM, extracted shared `scripts/wix-deploy-smoke.sh`, eliminated duplicate `npm ci`/build/Vitest on `fast_path` and `verify-release`, and wired nightly `FAST_CHECK_EXHAUSTIVE=1` property sweeps.
- **Phase 4 (complete):** Semantic CSS tokens & unified namespace i18n — refactored `app/globals.css` (`212 → 4 !important`, `-15.2 KiB`, 10 Tailwind v4 `@theme` semantic tokens + unified `:where(...)` theme bridge across all 5 palettes, fixed off-scale daylight orange badges) and migrated the 7 heaviest 7-language copy namespaces (`consent`, `pro`, `subscriptions`, `about`, `fear-of-flying`, `dashboard-vouchers`, `points-guide`) to per-locale JSON bundles (`public/data/i18n/ns/<ns>/<lang>.json`, ~285 KB raw JS removed from client chunks).
- **Phase 5 (complete):** Shared booking primitives & dead-code cleanup — unified Guided Wizard and Express Shop on `/book` onto shared `DepartureSlotGrid`, `PilotManifestForm`, and `CheckoutSubmit`, consolidated 4 micro-hooks into `use-booking-form-state.ts`, relocated 726L `backend-blueprint.ts` into `scripts/`, unified 6 server Wix REST callers onto `lib/wix/http.ts`, collapsed `components/legal/` (`24 → 11` files), folded `scripts/wix-smoke.ts` into `scripts/wix-readiness.ts --slots`, removed legacy `/get-validation-violations` alias, consolidated `fillTemplate`/`ISRAEL_TIME_ZONE` helpers, and brought repo-wide unused exports from **241 → 0**.

## External & Owner-Gated Items

1. **Google Business Profile OAuth setup (blocked on Google Support ticket):** Full-scroll GBP v4 reviews are live in code with legacy Places fallback (newest 5). Once Google approves GBP API access, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging catalog alignment (mostly complete on Staging):** All Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 tiered rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused built-in `Order a plan` earning rule (`ef147dbe-...`), `₪850` gift-certificate preset (`d2aff366-...`, 18/18 presets), aligned 30m Cold & Dark / Crosswind add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, and `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip` (empirically verified via `/api/diagnostics/client-address`) are configured on Staging. Remaining owner-gated items: **Phase 4 (silent historical customer backfill + launch email)** pending sign-off.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & production cutover:** **Installed & active on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with Option 1 Crew Club fixed-shekel/upgrade pricing + contact identity binding, plan-safe `ecomValidations` coupon-stacking guard (`validateInCart: true`), and 3 eCom order lifecycle event forwarders (`order-payment-updated`, `order-approved`, `order-canceled`). Production Wix (`simdream.co.il`) remains strictly read-only from this repo.

## Next Milestone

All 5 repo-slimming phases, Staging alignment (`RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, pinned `₪850` preset), `/ponytail-audit` hardening (`#1`–`#20`, PRs `#576`–`#581`, deployed `v1.65.5`), and the 24 World Trios / 10 Adventures expansion (PR `#586`, deployed `v1.66.0`) are live on SimDream-Staging. Next: publish updated `wix-apps/sim-dream-birthday-pricing/` (`v5.0.0+` hardening) to SimDream-Staging when ready; remaining blockers are GBP API approval (Google Support ticket), Crew Club Phase 4 backfill sign-off, and production PayPlus cutover.

*Last updated: 2026-12-11*
