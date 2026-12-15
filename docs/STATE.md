# Project State

Live operational snapshot for **Sim Dream LTD** (`simdream.co.il`). Start every session with `npm run status`, then read this file and [`docs/adr/README.md`](adr/README.md). Update this file only when live release state, active initiatives, or owner blockers change.

- **Staging URL (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Staging / latest release:** **`v1.76.1`** (`e65523d2`, PR `#691`) is tagged/released on GitHub (Staging publish Run `49575350040` pending approval; prior **`v1.75.0`** `5429c318` `#681` live on Staging, Run `49442424025`). Ships Wave-4 **`#682–#687`, `#690`**: shared `cart-v2-server.ts` & Ground School CRM/Cart V2 (`#682`) + 7-locale 5-pillar section (`#685`), static-asset SSR i18n namespaces (`#683`, `#690` `workerd` fallback), `/privacy-policy` 2026.12 alignment & Staging legal fixes (`#684`), Chapter 4 `/refund` engine (`#686`: Israeli non-rest-days calendar, exact `₪` breakdown, zero-PII live lookup at `/api/refund-requests/lookup`), and Wave-4 test slimming (`#687`). Legal versions: `LEGAL_DOCUMENT_VERSION = '2026-12-15'`, `CONSENT_VERSION = '2026-12-14.1'`. Stack: Next.js 16 (**58** routes: `24` pages + `34` APIs), React 19, TS strict, Node 26 / npm 12, 8 direct deps, Pure Wix Headless + SendGrid, 7 languages, 3 themes / 3 Cockpit tones, Cloudflare Worker **`6.84 MiB`** UTF-8 (`7.69 MiB` escaped) / `14.00 MiB` budget.
- **CI heavy runners:** `CI_HEAVY_RUNNER` unset → hosted `ubuntu-24.04-arm` (`scripts/ci-runner/runner.sh` available for opt-in self-hosted runs)

## Active Initiative: Repo Slimming, FAANG Minimization & Wave 1–4 Audit

Recorded in [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](adr/0002-repo-slimming-single-source-of-truth.md).

- **Phase 1 (complete):** Collapsed docs sprawl (~1.59 MiB → ~220 KiB), retired `GENESIS.md`, enforced budgeted SSoT docs, pruned `tools/crm-migration/`, `@keploy`, `sharp`.
- **Phase 2 + Wave 1–4 Tests (`#649–#652`, `#661–#662`, `#676`, `#687`):** Retired `tests/visual/` (44 PNGs), pruned 36 meta tests, slimmed `tests/usability/` (`26 → 4`), consolidated Vitest `151 → 96` files (`84` unit, `8` integration, `3` security, `1` reliability; **`2,620` tests**, `~27.5s` local / `1m12s` CI, `94.10%` L / `84.48%` B, `~103` fewer `vi.resetModules()`, shared `i18n-helpers.ts`) & Playwright `32 → 26` specs (`14` e2e, `4` a11y incl. single-load 5-state `refund-states.spec.ts`, `4` usability incl. 3-context `i18n.spec.ts`, `2` resilience, `2` security-web; **`913` tests**, `3m19s` E2E, `3m40s` Web quality). `tests/` totals **`167` files / `42,183` L** (`-18,358` L vs `60,541` L).
- **Phase 3 (complete):** Slimmed CI/CD (`11 → 8` workflows), reusable `nightly.yml`, single-VM `web-quality`, shared `scripts/wix-deploy-smoke.sh`, native Node 26 scripts (`#656`), zero duplicate builds on `fast_path`/`verify-release`.
- **Phase 4 + Wave 3–4 Frontend (`#658`, `#673`, `#683`, `#690`):** Semantic CSS tokens (`app/globals.css`), **22** per-locale JSON namespaces (**`154`** bundles in `public/data/i18n/ns/` + `7` root = `161`, incl. `ground-school`, `legal-consent`, `legal-pages`), and async static-JSON loading in `server-namespace.ts` via `static-json-loader.ts` (**0** 7-locale TS registries in Worker) — shrinking Worker `8.07 → 6.84 MiB` UTF-8 (`7.69 MiB` escaped, `-1.23 MiB`).
- **Phase 5 + Wave 3–4 Backend (`#654–#660`, `#672`, `#682`, `#686`):** Shared `/book` & UI primitives, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk` (`member-rest.ts`), consolidated primitives (`ttl-cache`, `pagination`, `schemas`, `cart-v2-client`, `cart-v2-server`, `gift-cards-v1`, 20-scope `throttle`, `api-route`, 8-module `lib/refund/`), Ground School Cart V2 + Forms V4 (`#675`/`#682`), Chapter 4 refund lookup (`#686`), fail-closed `queryExtendedBookings` ID checks (`#672`), and loyalty/coupon/HMAC guards (`#654`).

## External & Owner-Gated Items

1. **Google Business Profile OAuth (blocked on Google Support ticket):** Full-scroll GBP v4 reviews live in code with legacy Places fallback (newest 5). Once approved, run `scripts/google-business-profile-auth.mjs` once and set the 5 `GOOGLE_BUSINESS_PROFILE_*` vars via `wix env set`.
2. **SimDream Crew Club & Staging alignment:** Phases 1–3 code (`WIX_LOYALTY_ENABLED=true`, `WIX_LOYALTY_CRON_SECRET`), Option 1 rewards, `1,500 / 3,500 / 6,000` 24m tiers, paused `Order a plan` rule (`ef147dbe-...`), `₪850` preset (`d2aff366-...`, 18/18 presets), aligned 30m add-ons, Wingman settlement (`200`), 8/8 `/api/wix/loyalty/health` probes, `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip`, and **live-provisioned `PromoAndReferralLedger` (23-field CMS) + 5 Contacts V4 fields** are on Staging. Remaining owner-gated item: **Phase 4 (silent historical backfill + launch email)**.
3. **Wix Custom App `v5.0.0` (`wix-apps/sim-dream-birthday-pricing/`, `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`) & cutover:** **Installed on SimDream-Staging (`appVersion: 5`, rev `10`, 2026-12-11)** with **5 active extensions** (`birthday-pricing`, `birthday-coupon-validation`, 3 eCom event forwarders); pending `wix app release` for `#602` + `#614` + `#620` + `#639` + `#654` + `#672` (fail-closed `queryExtendedBookings` ID check & coupon SPI hardening). Production Wix (`simdream.co.il`) stays read-only.

## Next Milestone

**`v1.76.1`** (`e65523d2`, `#691`) is tagged on GitHub with Staging publish Run `49575350040` pending approval (superseding live Staging `v1.75.0`). **Next:** approve Staging publish `v1.76.1` (`49575350040`), verify `test:staging:content:docker`, and run `wix app release` (`#602`/`#614`/`#620`/`#639`/`#654`/`#672`). **Blockers:** GBP API approval, Crew Club Phase 4 backfill sign-off, production PayPlus cutover.

*Last updated: 2026-12-15*
