# Project State

Live operational snapshot for **SimDream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live / latest release:** **`v1.68.3`** (`c9aac8a`, run `49043014038`) **verified green on Wix Staging**; **`v1.69.0`** (`a789995`, PR `#628`) **published to Staging** (`49060000128`); **`v1.70.0`** (`bde9c6a`, PR `#630`) + **PR `#632`** (`99a8ca9`, `/en/blog` SSR trimmed `319 KB` → `220 KB` `< 260 KB` Staging budget via `toBlogIndexPost`, `<BlogCardIconSprite />`, `.sd-bc*` semantic rules) + **PR `#633`** (`988022c`, **8-slide `4.5s` 7-locale editorial `HomeHeroSpotlight`** adding `World Trios` + 7-language `Does Autopilot Land Alone?` blog story) merged on `main` (awaiting next Release Please tag `v1.71.0` & Staging publish). Stack: Next.js 16, React 19, TS strict, Node 26 / npm 12, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Cloudflare Worker `< 9.2 MiB` UTF-8 / `14.00 MiB` budget.
- **CI heavy runners:** `CI_HEAVY_RUNNER` currently unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: 5-Phase Repo Slimming & Single Source of Truth

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md` ratchet, enforced budgeted SSoT docs (`AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/STATE.md`, `docs/adr/`), and pruned dead tools/deps (`tools/crm-migration/`, `@keploy`, `sharp`).
- **Phase 2 (complete):** De-brittled tests — retired `tests/visual/` (44 PNGs, 35.6 MB), pruned 36 meta/copy-nitpick tests, gated `fast-check` behind `FAST_CHECK_EXHAUSTIVE=1`, added `data-testid` hooks, slimmed `tests/usability/` (`26 → 4`) & `tests/a11y/`, and consolidated overlapping `tests/e2e/` specs.
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, and zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 (complete):** Semantic CSS tokens (`app/globals.css` `212 → 4 !important`, `-15.2 KiB`) and **9** heavy 7-language namespaces (`consent`, `pro`, `subscriptions`, `subscription-passes`, `about`, `fear-of-flying`, `dashboard-vouchers`, `points-guide`, `experiences`) served as per-locale JSON (`public/data/i18n/ns/<ns>/<lang>.json`; `/<lang>/experiences` SSR in PR `#614`, `/<lang>/blog` SSR + `subscription-passes` in PR `#622`).
- **Phase 5 (complete):** Shared `/book` primitives (`DepartureSlotGrid`, `PilotManifestForm`, `CheckoutSubmit`), `use-booking-form-state.ts`, unified `lib/wix/http.ts`, collapsed `components/legal/` (`24 → 11`), folded `wix-smoke` into `wix-readiness --slots`, and repo-wide unused exports **241 → 0**.

## External & Owner-Gated Items

1. **Google Business Profile OAuth setup (blocked on Google Support ticket):** Full-scroll GBP v4 reviews are live in code with legacy Places fallback (newest 5). Once Google approves GBP API access, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment (mostly complete on Staging):** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 tiered rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` earning rule (`ef147dbe-...`), `₪850` gift-certificate preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field admin CMS collection) + 5 Contacts V4 custom extended fields** are configured on Staging. Remaining owner-gated item: **Phase 4 (silent historical customer backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation` `validateInCart: true`, 3 eCom event forwarders; `birthday-discount-trigger` retired in PR `#602`); pending `wix app release` for PR `#602` (grid/hold-replay parity) + PR `#614` (live `availabilityTimeSlots` parity) + PR `#620` (`PENDING` re-price exemption & `$in: ['CONFIRMED', 'PENDING']` fail-closed pagination). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.68.3`** (`c9aac8a`, `49043014038`) verified green; **`v1.69.0`** (`a789995`, `49060000128`) published; **`v1.70.0`** (`bde9c6a`), **`PR #632`** (`99a8ca9`, `/en/blog` SSR `319 KB` → `220 KB`), and **`PR #633`** (`988022c`, 8-slide 7-locale editorial `HomeHeroSpotlight`) merged on `main`. **Next:** tag/publish **`v1.71.0`** to Staging and publish updated `wix-apps/sim-dream-birthday-pricing/` (`wix app release`, covering PR `#602` + PR `#614` + PR `#620`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-13*
