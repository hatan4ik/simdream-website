# Project State

Live operational snapshot for **SimDream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live / latest release:** **`v1.72.0`** (`3df4d00`, PR `#638`, shipping PR `#636` mobile booking UX + unified checkout consent, `LEGAL_DOCUMENT_VERSION = '2026-12-13'`, `CONSENT_VERSION = '2026-12-13.1'`) is **live & verified green on SimDream-Staging** (run `49078809171`, all 3 jobs `success`). **`v1.72.1`** (`73bd161`, PR `#639` loyalty & Wix CLI hardening), **`v1.72.2`** (`20a07a2`, PR `#640` RTL Crew Club Bidi, blog CSS/digits, & `hero-spotlight` JSON namespace), and **PR `#643`** (`5cbf8b7`, `/gifts` checkout consent, `/api/checkout` cleanup & `/book` responsive UX) are merged on `main` (resolving all 19 `b2a62a4` audit findings; triggering `v1.72.3` for Staging deploy). Stack: Next.js 16, React 19, TS strict, Node 26 / npm 12, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Cloudflare Worker `< 9.2 MiB` UTF-8 / `14.00 MiB` budget.
- **CI heavy runners:** `CI_HEAVY_RUNNER` currently unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: 5-Phase Repo Slimming & Single Source of Truth

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md` ratchet, enforced budgeted SSoT docs (`AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/STATE.md`, `docs/adr/`), and pruned dead tools/deps (`tools/crm-migration/`, `@keploy`, `sharp`).
- **Phase 2 (complete):** De-brittled tests — retired `tests/visual/` (44 PNGs, 35.6 MB), pruned 36 meta/copy-nitpick tests, gated `fast-check` behind `FAST_CHECK_EXHAUSTIVE=1`, added `data-testid` hooks, slimmed `tests/usability/` (`26 → 4`) & `tests/a11y/`, and consolidated overlapping `tests/e2e/` specs.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, and zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 (complete):** Semantic CSS tokens (`app/globals.css` `212 → 4 !important`, `-15.2 KiB`) and **10** heavy 7-language namespaces (`consent`, `pro`, `subscriptions`, `subscription-passes`, `about`, `fear-of-flying`, `dashboard-vouchers`, `points-guide`, `experiences`, `hero-spotlight`) served as per-locale JSON (`public/data/i18n/ns/<ns>/<lang>.json`; `/<lang>/experiences` SSR in PR `#614`, `/<lang>/blog` SSR + `subscription-passes` in PR `#622`, `hero-spotlight` SSR from `app/page.tsx` in PR `#640`).
- **Phase 5 (complete):** Shared `/book` primitives (`DepartureSlotGrid`, `PilotManifestForm`, `CheckoutSubmit`), `use-booking-form-state.ts`, unified `lib/wix/http.ts`, collapsed `components/legal/` (`24 → 11`), folded `wix-smoke` into `wix-readiness --slots`, and repo-wide unused exports **241 → 0**.

## External & Owner-Gated Items

1. **Google Business Profile OAuth setup (blocked on Google Support ticket):** Full-scroll GBP v4 reviews are live in code with legacy Places fallback (newest 5). Once Google approves GBP API access, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment (mostly complete on Staging):** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 tiered rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` earning rule (`ef147dbe-...`), `₪850` gift-certificate preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field admin CMS collection) + 5 Contacts V4 custom extended fields** are configured on Staging. Remaining owner-gated item: **Phase 4 (silent historical customer backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation` `validateInCart: true`, 3 eCom event forwarders; `birthday-discount-trigger` retired in PR `#602`); pending `wix app release` for PR `#602` + `#614` + `#620` + `#639` (`PENDING` `pkg-promo-45` window exemption + unfiltered `rawSlots` `openIntervals` for `18:00` extended 45m). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.72.0`** (`3df4d00`, PR `#638`, run `49078809171`, all 3 jobs `success`) is **live & verified green on Staging**; **`v1.72.1`** (PR `#639`), **`v1.72.2`** (PR `#640`), and **PR `#643`** (`5cbf8b7`) are merged on `main` (all 19 `b2a62a4` audit findings resolved; triggering `v1.72.3`). **Next:** publish `v1.72.3` to Staging and run `wix app release` for `wix-apps/sim-dream-birthday-pricing/` (PR `#602` + `#614` + `#620` + `#639`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-13*
