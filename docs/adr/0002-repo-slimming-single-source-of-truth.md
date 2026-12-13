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
2. **Phase 2 — Test Suite De-brittling (complete):**
   - Retired brittle visual PNG baselines (`tests/visual/`, 44 PNGs, `scripts/update-visual-baselines.sh`), pruned 36 anti-refactoring/CI/copy-nitpick unit meta-tests, gated exhaustive `fast-check` runs behind `FAST_CHECK_EXHAUSTIVE=1`, standardized `data-testid` selectors on booking/gifts/contact/workshops/refund controls, slimmed `tests/usability/` (26 → 4 core specs) and `tests/a11y/`, and consolidated 6 overlapping `tests/e2e/` specs while keeping full behavioral, security, and WCAG 2.x AA 0-violation coverage.
3. **Phase 3 — CI/CD Pipeline Slimming (complete):**
   - Consolidated 11 → 8 orthogonal workflows (`pr-mergeability.yml` → `ci.yml`, `wix-rollback.yml` → `wix-release.yml`, `security-history-audit.yml` → `codeql.yml`), deduplicated cross-browser E2E & Lighthouse via reusable `nightly.yml`, collapsed `web-quality` to 1 VM, extracted shared `scripts/wix-deploy-smoke.sh`, skipped redundant build/Vitest on `fast_path` and `verify-release`, and wired nightly `FAST_CHECK_EXHAUSTIVE=1` sweeps.
4. **Phase 4 — Semantic CSS Tokens & Unified i18n Pipeline (complete):**
   - Refactored `app/globals.css` to Tailwind v4 `@theme` semantic surface/ink tokens and one unlayered `:where(...)` cascade-layer bridge (`212 → 4 !important`, `-15.2 KiB`) across all 5 palettes (`classic`, `cobalt`, `squadron`, `brand`, `studio`).
   - Extended `npm run i18n:generate` with per-locale namespace JSON bundles (`public/data/i18n/ns/<ns>/<lang>.json`) + `getServerNamespaceCopy` / `useNamespaceCopy`, removing ~285 KB of unused 6-language JS from client bundles across 7 heavy namespaces (`consent`, `pro`, `subscriptions`, `about`, `fear-of-flying`, `dashboard-vouchers`, `points-guide`; `experiences` became the 8th namespace in PR `#601`, `subscription-passes` became the 9th in PR `#622`, and `hero-spotlight` became the **10th** `COPY_NAMESPACES` entry in PR `#640`, SSR-served from `app/page.tsx`, matching `lib/i18n/namespace-registry.ts`).
5. **Phase 5 — Shared Booking Primitives & Dead-Code Consolidation (complete):**
   - Kept **both** the Guided Wizard and Express Shop on `/book` on shared `DepartureSlotGrid`, `PilotManifestForm`, and `CheckoutSubmit` primitives; consolidated 4 booking micro-hooks into `use-booking-form-state.ts`, consolidated `components/legal/` (`24 → 11` files), relocated `backend-blueprint.ts` into `scripts/`, routed 6 server Wix REST callers through `lib/wix/http.ts`, folded `scripts/wix-smoke.ts` into `scripts/wix-readiness.ts --slots`, removed the unused `/get-validation-violations` alias, and reduced unused exports across `lib/` and `components/` from **241 → 0**.

## Consequences

- Agents and engineers load full repository instructions with zero `AGENTS.md` truncation (~8–10 KiB vs 65 KiB).
- Domain facts (prices, durations, routes, tokens, env vars) live strictly in their authoritative code/config files rather than being retyped across markdown files.
- Parallel PRs no longer collide on `GENESIS.md` fingerprints or monolithic decision/state logs.
