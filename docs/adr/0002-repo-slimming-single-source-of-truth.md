# ADR 0002: 5-Phase Repository Slimming & Single Source of Truth

**Status:** Accepted (Phase 1 In Progress)  
**Date:** 2026-12-11

## Context

Over 550 PRs, the repository accumulated ~1.59 MiB of overlapping markdown documentation (`GENESIS.md` at 154 KiB, `docs/DECISIONS.md` at 155 KiB, `AGENTS.md` at 65 KiB—truncating agent context windows—`docs/PROJECT_STATE.md` at 61 KiB, archived prompts, and 9 completed workstream diaries), a rigid `GENESIS.md` SHA-256 fingerprint ratchet that forced churn and cross-PR merge conflicts on nearly every change, unused tooling/dependencies (`tools/crm-migration/`, `@keploy`, `sharp`), and brittle cross-platform visual PNG snapshots.

## Decision

Execute a disciplined 5-phase slimming plan without regressing product behavior, security, accessibility, or Wix Worker size:

1. **Phase 1 — Single-Source-of-Truth Docs & Dead-Weight Removal:**
   - Retire `GENESIS.md` and its SHA-256 source-fingerprint ratchet; replace `npm run docs:verify` with lightweight broken-link and budget checks.
   - Delete archived prompts (`docs/archive/`, `docs/superpowers/`), superseded scratch docs (`docs/Checkout-Awareness.md`, `docs/SELF_HOSTED_CICD_POC.md`, `todo/`), and completed handoff diaries (`docs/modules/*` handoffs).
   - Consolidate active docs into clean folders (`docs/specs/`, `docs/wix/`, `docs/ops/`, `docs/adr/`) and enforce hard byte budgets on the 5 hot-path files (`AGENTS.md <= 12 KiB`, `CLAUDE.md <= 4 KiB`, `README.md <= 10 KiB`, `docs/STATE.md <= 6 KiB`, `docs/adr/README.md <= 6 KiB`).
   - Move from one monolithic `docs/DECISIONS.md` to one-file-per-ADR under `docs/adr/` to eliminate cross-PR merge collisions.
   - Remove retired/unused `tools/crm-migration/`, `@keploy`, and `sharp`.
2. **Phase 2 — Test Suite De-brittling:**
   - Retire brittle visual PNG baselines (`tests/visual/`) and redundant test overlap while retaining semantic, behavioral, accessibility (axe 0-violation), security, and E2E journey coverage.
3. **Phase 3 — Dependency & Bundle Tightening:**
   - Audit and trim residual dependencies and server/client chunk duplication while keeping the Wix Worker well below `14.00 MiB`.
4. **Phase 4 — i18n & Copy Pipeline Streamlining:**
   - Simplify localized copy maintenance across the 7 locales while preserving compile-time `LocalizedRecord<T>` parity, RTL/Bidi isolation, and per-locale JSON bundles.
5. **Phase 5 — Booking UI Unification:**
   - Keep **both** the Guided Wizard (`KantorovichCalendarScheduler`) and Express Shop (`AmazonFlightStorefront`) on `/book`, refactoring them onto shared scheduling, pricing, and manifest primitives so parity bugs cannot recur.

## Consequences

- Agents and engineers load full repository instructions with zero `AGENTS.md` truncation (~8–10 KiB vs 65 KiB).
- Domain facts (prices, durations, routes, tokens, env vars) live strictly in their authoritative code/config files rather than being retyped across markdown files.
- Parallel PRs no longer collide on `GENESIS.md` fingerprints or monolithic decision/state logs.
