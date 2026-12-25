# ADR 0002: 5-Phase Repository Slimming & Single Source of Truth

**Status:** Implemented (All 5 Phases Complete)  
**Date:** 2026-12-11

## Context

Over 550 PRs, the repository accumulated ~1.59 MiB of overlapping markdown documentation (`GENESIS.md` at 154 KiB, `docs/DECISIONS.md` at 155 KiB, `AGENTS.md` at 65 KiB—truncating agent context windows—`docs/PROJECT_STATE.md` at 61 KiB, archived prompts, and 9 completed workstream diaries), a rigid `GENESIS.md` SHA-256 fingerprint ratchet that forced churn and cross-PR merge conflicts on nearly every change, unused tooling/dependencies (`tools/crm-migration/`, `@keploy`, `sharp`), and brittle cross-platform visual PNG snapshots.

## Decision

Execute a disciplined 5-phase slimming plan without regressing product behavior, security, accessibility, or Wix Worker size:

1. **Phase 1 — Single-Source-of-Truth Docs & Dead-Weight Removal:**
   - Retire `GENESIS.md` and its SHA-256 source-fingerprint ratchet; replace `npm run docs:verify` with lightweight existence, retired-file, and byte-budget checks.
   - Delete archived prompts (`docs/archive/`, `docs/superpowers/`), superseded scratch docs (`docs/Checkout-Awareness.md`, `docs/SELF_HOSTED_CICD_POC.md`, `todo/`), and completed handoff diaries (`docs/modules/*` handoffs).
   - Consolidate active docs into clean folders (`docs/specs/`, `docs/wix/`, `docs/ops/`, `docs/adr/`) and enforce hard byte budgets on the 5 hot-path files (`AGENTS.md <= 12 KiB`, `CLAUDE.md <= 4 KiB`, `README.md <= 10 KiB`, `docs/STATE.md <= 6 KiB`, `docs/adr/README.md <= 6 KiB`).
   - Move from one monolithic `docs/DECISIONS.md` to one-file-per-ADR under `docs/adr/` to eliminate cross-PR merge collisions.
   - Remove retired/unused `tools/crm-migration/`, `@keploy`, and `sharp`.
2. **Phase 2 — Test Suite De-brittling & Waves 1–19 + Go-Live Consolidation (complete: `#649`–`#849`):**
   - Retired brittle visual PNG baselines (`tests/visual/`, 44 PNGs, `scripts/update-visual-baselines.sh`) and dead `a11y-baseline.json` (`#805`), pruned 36 anti-refactoring/CI/copy-nitpick unit meta-tests plus 26 dead legacy schemas & 4 dead test micro-files (`#712`), added `wix-apps/sim-dream-birthday-pricing/src/**` to Vitest coverage (`#705`), closed P1/P2 & Wave-8–19 + Go-Live (`#815`–`#897`) coverage gaps, memoized AST/import-graph scans, moved `prepareOpenNextForWix` in-process, batched `git check-ignore`, consolidated Vitest `151 → 72` files (`63` unit, `5` integration, `3` security, `1` reliability; **`2,477` passed** / `20` live-only skipped = `2,497` in CI; `94.33%` Stmts / `87.12%` Branches / `93.31%` Funcs / `96.68%` Lines) and Playwright `32 → 26` specs (`usability` `5` incl. `tablet-smartphone-journeys.spec.ts`, `responsive.spec.ts` kept standalone; `tests/` `60,541 → 45,421` L across `142` code files, **`-15,120` L**) with `0` `waitForTimeout` and full WCAG 2.x AA 0-violation coverage.
3. **Phase 3 — CI/CD Pipeline Slimming (complete):**
   - Consolidated 11 → 8 orthogonal workflows (`pr-mergeability.yml` → `ci.yml`, `wix-rollback.yml` → `wix-release.yml`, `security-history-audit.yml` → `codeql.yml`), deduplicated cross-browser E2E & Lighthouse via reusable `nightly.yml`, collapsed `web-quality` to 1 VM, extracted shared `scripts/wix-deploy-smoke.sh`, skipped redundant build/Vitest on `fast_path` and `verify-release`, and wired nightly `FAST_CHECK_EXHAUSTIVE=1` sweeps.
4. **Phase 4 — Semantic CSS Tokens, Self-Hosted Fonts, Modern Web Standards & Unified i18n Pipeline (complete + `#658`–`#826`):**
   - Refactored `app/globals.css` to Tailwind v4 `@theme` semantic surface/ink tokens and one unlayered `:where(...)` cascade-layer bridge (`212 → 4 !important`, `-15.2 KiB`; pruned 69 unused Tailwind overrides and fixed Daylight checkbox/radio focus ring in `#673`; added P0 Brand Daylight/Clean Studio contrast overrides + permanent ratchet in `#774`) across all 5 palettes (`classic`, `cobalt`, `squadron`, `brand`, `studio`), added 20 self-hosted SIL OFL WOFF2 fonts (`app/fonts.css`, `public/fonts/*.woff2`, `#733`), and integrated `modern-web-guidance` + Vercel `web-design-guidelines` into `simdream-wave-audit` (`#759`, `#768`, `#774`), reaching **`0` `legacy-scan` findings** across `322` files / `38` guides / `52` rules (`#761`) while keeping `app/globals.css` at `4 !important`.
   - Extended `npm run i18n:generate` with per-locale namespace JSON bundles (`public/data/i18n/ns/<ns>/<lang>.json`), `public/data/blog-slug-map.json`, and `public/data/legal/*.he.json` (`#700`), expanding to **25** `COPY_NAMESPACES` (**175** generated JSON bundles + `7` root = `182` JSON files, incl. `accessibility` `#826`, lazy `TrackCheckoutModal` + offloaded 7-locale UI dicts `#832`, & `world-tour-80` `#894`) while switching all **7** root locale bundles (`lib/i18n/server-locale.ts`), **20** SSR namespaces (`SSR_COPY_NAMESPACES`, incl. `accessibility` `#826` & `world-tour-80` `#894`), blog slug map, and Hebrew legal SSR bodies to asynchronous static JSON loading via `createStaticJsonAssetCache` in SSRF-locked `lib/data/static-json-loader.ts`, keeping **0** 7-locale TS registries (`translations.ts`, `de.ts`) or static legal/blog-map JSON inside `.wix-worker/worker.js` and holding the Cloudflare Worker at **`6.72 MiB` UTF-8** on `v1.111.0` Staging `39a6ea01` / **`6.71 MiB` UTF-8** on `main` `31b5cae7` (`7.16 MiB` / `7.14 MiB` `\u`-escaped, **`-1.36 MiB`** vs `8.07 MiB` pre-slimming on `main`, `< 14.00 MiB` budget).
5. **Phase 5 — Shared Booking Primitives & Dead-Code Consolidation (complete + `#654`–`#897`):**
   - Kept **both** the Guided Wizard and Express Shop on `/book` on shared `DepartureSlotGrid`, `PilotManifestForm`, `CheckoutSubmit`, unified `AddonCard`, `ManifestLineItems` (with `<bdi>` fix), and `MissionLockedBanner` (`#779`) primitives; consolidated 4 booking micro-hooks into `use-booking-form-state.ts`, reused `SubscriptionPassCard` inside `ExperiencesSubscriptionsSection.tsx`, `useBookingConsent()` inside `useSubscriptionCheckout.ts`, `israelLocalToInstant()`/`isCalendarDate()` inside `calendar-ics.ts`, and `israelTimeZoneLabel()` across `DashboardView`/`facility-info` (`#826`), deleted unused `lib/analytics/track.ts` (`#826`), and kept unused exports across `lib/` and `components/` at **0** (`0` unused across `1,937` exports / `927` files).

## Consequences

- Agents and engineers load full repository instructions with zero `AGENTS.md` truncation (~8–12 KiB vs 65 KiB).
- Domain facts (prices, durations, routes, tokens, env vars) live strictly in their authoritative code/config files rather than being retyped across markdown files.
- Parallel PRs no longer collide on `GENESIS.md` fingerprints or monolithic decision/state logs.
