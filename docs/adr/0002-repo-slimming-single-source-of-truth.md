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
2. **Phase 2 — Test Suite De-brittling & Wave 1–3 Consolidation (complete: `#649–#652`, `#661–#662`, `#676`):**
   - Retired brittle visual PNG baselines (`tests/visual/`, 44 PNGs, `scripts/update-visual-baselines.sh`), pruned 36 anti-refactoring/CI/copy-nitpick unit meta-tests, gated exhaustive `fast-check` runs behind `FAST_CHECK_EXHAUSTIVE=1`, standardized `data-testid` selectors on booking/gifts/contact/workshops/refund controls, slimmed `tests/usability/` (26 → 4 core specs) and `tests/a11y/` (in-place theme switching via `scanThemesInPlace`), and consolidated Vitest `151 → 94` files (`2,610` tests, `93.57%` lines / `84.17%` branches) and Playwright `32 → 26` specs (`1,074` tests; `tests/` `60,541 → 41,068` L across `164` code files, `-19,473` L) while adding direct core-primitive unit tests (`ttl-cache`, `pagination`, `api-route`, `schemas`, `BidiText`) and keeping full behavioral, security, and WCAG 2.x AA 0-violation coverage.
3. **Phase 3 — CI/CD Pipeline Slimming (complete):**
   - Consolidated 11 → 8 orthogonal workflows (`pr-mergeability.yml` → `ci.yml`, `wix-rollback.yml` → `wix-release.yml`, `security-history-audit.yml` → `codeql.yml`), deduplicated cross-browser E2E & Lighthouse via reusable `nightly.yml`, collapsed `web-quality` to 1 VM, extracted shared `scripts/wix-deploy-smoke.sh`, skipped redundant build/Vitest on `fast_path` and `verify-release`, and wired nightly `FAST_CHECK_EXHAUSTIVE=1` sweeps.
4. **Phase 4 — Semantic CSS Tokens & Unified i18n Pipeline (complete + `#658`, `#673`):**
   - Refactored `app/globals.css` to Tailwind v4 `@theme` semantic surface/ink tokens and one unlayered `:where(...)` cascade-layer bridge (`212 → 4 !important`, `-15.2 KiB`; pruned 69 unused Tailwind overrides and fixed Daylight checkbox/radio focus ring in `#673`) across all 5 palettes (`classic`, `cobalt`, `squadron`, `brand`, `studio`).
   - Extended `npm run i18n:generate` with per-locale namespace JSON bundles (`public/data/i18n/ns/<ns>/<lang>.json`) + `getServerNamespaceCopy` / `useNamespaceCopy`, expanding to **20** `COPY_NAMESPACES` (**140** generated JSON bundles, incl. `ground-school` in `#673`) while restricting `lib/i18n/server-namespace.ts` to **7** SSR-registered namespaces (`pro`, `subscriptions`, `subscription-passes`, `about`, `fear-of-flying`, `experiences`, `hero-spotlight`) and keeping the **13** client-hydrated namespaces (incl. `consent`, `dashboard-vouchers`, `points-guide`, `ground-school`) out of `.wix-worker/worker.js` (`-116 KB` raw from Worker / `-4.5 KB` RSC JSON per page), shrinking the Cloudflare Worker from `8.07 MiB` → **`7.14 MiB` UTF-8** (`8.23 MiB` escaped, `< 14.00 MiB` budget).
5. **Phase 5 — Shared Booking Primitives & Dead-Code Consolidation (complete + `#654–#660`, `#672–#673`):**
   - Kept **both** the Guided Wizard and Express Shop on `/book` on shared `DepartureSlotGrid`, `PilotManifestForm`, and `CheckoutSubmit` primitives; consolidated 4 booking micro-hooks into `use-booking-form-state.ts`, consolidated `components/legal/` (`24 → 11` files), relocated `backend-blueprint.ts` into `scripts/`, dropped `@wix/{members,pricing-plans,redirects}` & server `@wix/sdk` (`lib/wix/member-rest.ts` with `AbortSignal.timeout`), unified backend primitives (`ttl-cache`, `pagination`, `schemas`, `cart-v2-client`, `gift-cards-v1`, `throttle`, `api-route`, 5-module `lib/refund/`), folded `scripts/wix-smoke.ts` into `scripts/wix-readiness.ts --slots`, pruned 13 frontend micro-files (`#673`) and 4 dead backend/scheduler micro-files (`#672`), removed the unused `/get-validation-violations` alias, and reduced unused exports across `lib/` and `components/` from **241 → 0**.

## Consequences

- Agents and engineers load full repository instructions with zero `AGENTS.md` truncation (~8–10 KiB vs 65 KiB).
- Domain facts (prices, durations, routes, tokens, env vars) live strictly in their authoritative code/config files rather than being retyped across markdown files.
- Parallel PRs no longer collide on `GENESIS.md` fingerprints or monolithic decision/state logs.
