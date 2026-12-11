# Project State

Live operational snapshot for **SimDream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live release on Wix Staging:** `v1.63.0` (Next.js 16, React 19, TypeScript strict, Node 26 / npm 12, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Cloudflare Worker `~7.66 MiB` UTF-8 / `14.00 MiB` budget)
- **CI heavy runners:** `CI_HEAVY_RUNNER` currently unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: 5-Phase Repo Slimming & Single Source of Truth

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (in progress):** Collapse documentation sprawl (~1.59 MiB → ~220 KiB), retire `GENESIS.md` SHA-256 ratchet, enforce size-budgeted Single-Source-of-Truth docs (`AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/STATE.md`, `docs/adr/`), and remove dead tools/deps (`tools/crm-migration/`, `@keploy`, `sharp`).
- **Phase 2 (next milestone):** Test suite de-brittling — retire fragile visual PNG baselines and redundant test duplication while keeping unit, integration, E2E, security, and WCAG 2.x AA axe gates strong.
- **Phases 3–5 (queued):** Dependency/bundle tightening, i18n/copy maintenance streamlining, and unifying Guided Wizard + Express Shop (`/book`) onto shared primitives.

## External & Owner-Gated Items

1. **Google Business Profile OAuth setup:** Full-scroll GBP v4 reviews are live in code with legacy Places fallback (newest 5). Owner needs GBP API approval, one local run of `scripts/google-business-profile-auth.mjs`, and setting the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club external Wix Dashboard setup & Phase 4 backfill:** All Phases 1–3 code (Option 1 Flight Points + Option B native Wix Loyalty/Referral V1 + Unlimited `₪200` Friend Gift Card + Wingman Wix Contacts V4 upsert) is live on staging (`WIX_LOYALTY_ENABLED=true`). Remaining external Wix steps: disable the built-in `Order a plan` earning rule toggle, sync Option 1 tiered rewards & `1,500 / 3,500 / 6,000` 24m tiers, register Custom App order webhooks (`ORDER_PAID`, `ORDER_CANCELED`, `ORDER_REFUNDED`), configure `WIX_LOYALTY_CRON_SECRET`, and verify `GET /api/wix/loyalty/health`. **Phase 4 (silent historical customer backfill + launch email)** stays deferred pending owner sign-off.
3. **Wix Birthday & eCom Validations SPI + production cutover:** Register `POST /api/wix/ecom-validations/v1/get-violations` on the `SimDream Birthday Pricing` Custom App to block birthday/loyalty + coupon stacking server-side; provision the `₪850` gift-certificate preset variant; review live service `timeBetweenSessions`; probe `CLIENT_ADDRESS_DIAGNOSTIC_UNTIL` on staging to confirm `RATE_LIMIT_CLIENT_IP_HEADER`. Production Wix (`simdream.co.il`) remains strictly read-only from this repo.

## Next Milestone

Complete **Phase 1** verification and start **Phase 2 — Test Suite De-brittling**.

*Last updated: 2026-12-11*
