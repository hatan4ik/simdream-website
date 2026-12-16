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
2. **Phase 2 — Test Suite De-brittling & Wave 1–10 Consolidation (complete: `#649–#652`, `#661–#662`, `#676`, `#687`, `#702`, `#705`, `#708`, `#710`, `#712`, `#718`, `#721`, `#724`):**
   - Retired brittle visual PNG baselines (`tests/visual/`, 44 PNGs, `scripts/update-visual-baselines.sh`), pruned 36 anti-refactoring/CI/copy-nitpick unit meta-tests plus 26 dead legacy schemas & 4 dead test micro-files (`#712`), added `wix-apps/sim-dream-birthday-pricing/src/**` to Vitest coverage (`#705`), closed P1/P2 checkout/SSRF/PII/SendGrid & Wave-8–10 refund/CBT/SPI/Ground-School coverage gaps (`#712`, `#718`, `#721`, `#724`), memoized AST/import-graph scans, moved `prepareOpenNextForWix` in-process, batched `git check-ignore`, consolidated 27 fragmented Vitest suites into 13 (`#708`), eliminated redundant `vi.resetModules()` calls and the repo's last `waitForTimeout` (`#687`, `#702`, `#708`, `#712`), and consolidated Vitest `151 → 84` files (`2,643` tests, `41s`–`1m14s` CI quality job, **`96.05%` lines / `86.83%` branches**) and Playwright `32 → 26` specs (`tests/` `60,541 → 43,908` L across `152` code files, **`-16,633` L**) while keeping full behavioral, security, and WCAG 2.x AA 0-violation coverage.
3. **Phase 3 — CI/CD Pipeline Slimming (complete):**
   - Consolidated 11 → 8 orthogonal workflows (`pr-mergeability.yml` → `ci.yml`, `wix-rollback.yml` → `wix-release.yml`, `security-history-audit.yml` → `codeql.yml`), deduplicated cross-browser E2E & Lighthouse via reusable `nightly.yml`, collapsed `web-quality` to 1 VM, extracted shared `scripts/wix-deploy-smoke.sh`, skipped redundant build/Vitest on `fast_path` and `verify-release`, and wired nightly `FAST_CHECK_EXHAUSTIVE=1` sweeps.
4. **Phase 4 — Semantic CSS Tokens & Unified i18n Pipeline (complete + `#658`, `#673`, `#683`, `#690`, `#700`, `#707`):**
   - Refactored `app/globals.css` to Tailwind v4 `@theme` semantic surface/ink tokens and one unlayered `:where(...)` cascade-layer bridge (`212 → 4 !important`, `-15.2 KiB`; pruned 69 unused Tailwind overrides and fixed Daylight checkbox/radio focus ring in `#673`) across all 5 palettes (`classic`, `cobalt`, `squadron`, `brand`, `studio`).
   - Extended `npm run i18n:generate` with per-locale namespace JSON bundles (`public/data/i18n/ns/<ns>/<lang>.json`), `public/data/blog-slug-map.json`, and `public/data/legal/*.he.json` (`#700`), expanding to **22** `COPY_NAMESPACES` (**154** generated JSON bundles + `7` root = `161` JSON files) while switching all **7** root locale bundles (`lib/i18n/server-locale.ts`, `#707`), **7** SSR namespaces, blog slug map, and Hebrew legal SSR bodies to asynchronous static JSON loading via `createStaticJsonAssetCache` in SSRF-locked `lib/data/static-json-loader.ts` (`#683`, `#690`, `#700`, `#707`), keeping **0** 7-locale TS registries (`translations.ts`, `de.ts`) or static legal/blog-map JSON inside `.wix-worker/worker.js` and shrinking the Cloudflare Worker from `8.07 MiB` → **`6.25 MiB` UTF-8** on `v1.80.2` (`6.56 MiB` escaped, **`-1.82 MiB`**, `< 14.00 MiB` budget).
5. **Phase 5 — Shared Booking Primitives & Dead-Code Consolidation (complete + `#654–#660`, `#672–#673`, `#682`, `#686`, `#699–#700`, `#705`, `#707`, `#710`, `#713–#714`, `#718`, `#721`, `#724`):**
   - Kept **both** the Guided Wizard and Express Shop on `/book` on shared `DepartureSlotGrid`, `PilotManifestForm`, and `CheckoutSubmit` primitives; consolidated 4 booking micro-hooks into `use-booking-form-state.ts`, consolidated `components/legal/` (`24 → 11` files), relocated and split the Wix blueprint into `scripts/wix-backend-blueprint{,-spec,-payloads}.ts`, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk` (`lib/wix/member-rest.ts` with `AbortSignal.timeout`), unified backend & UI primitives (`ttl-cache`, `pagination`, `schemas`, `cart-v2-client`, `cart-v2-server`, `gift-cards-v1`, 23-scope `throttle`, `api-route`, `defaultSenderEmail`, shared Contacts V4 labels & `fetchManagedWixJson`, `useCopyToClipboard`, `INTL_DATE_LOCALES`, `clearUnauthorizedWixSession`, `lib/refund/`), folded `scripts/wix-smoke.ts` into `scripts/wix-readiness.ts --slots`, pruned 13 frontend micro-files (`#673`), 4 dead backend/scheduler micro-files (`#672`), 7 `rules-core.*.ts` wrappers (`#700`), and `refund-types.ts` (`#699`), shipped `20/20` native Wix Bookings add-ons incl. Fear of Flying CBT Co-Lead (`#713`, `#718`), hardened `wix-apps/` SPIs (`#705`, `#721`, `#724`) & live refund/slots/GBP/loyalty/Ground-School edges (`#710`, `#714`, `#718`, `#721`, `#724`), and reduced unused exports across `lib/` and `components/` from **241 → 0**.

## Consequences

- Agents and engineers load full repository instructions with zero `AGENTS.md` truncation (~8–12 KiB vs 65 KiB).
- Domain facts (prices, durations, routes, tokens, env vars) live strictly in their authoritative code/config files rather than being retyped across markdown files.
- Parallel PRs no longer collide on `GENESIS.md` fingerprints or monolithic decision/state logs.
