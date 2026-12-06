---
name: simdream-docs-sync
description: >-
  Audit and synchronize SimDream documentation (AGENTS.md, GENESIS.md,
  ARCHITECTURE.md, README.md, docs/PROJECT_STATE.md, docs/CURRENT_CODEBASE_MAP.md)
  against the live codebase on main. Use when the user asks to check docs drift,
  verify docs against code, or sync documentation after releases or PRs.
---

# SimDream Code-vs-Docs Drift Audit & Sync

Act as a Principal Staff Architect auditing documentation accuracy against the live codebase (`main` branch). Never assume `.md` files are accurate—verify every fact against live source files.

## Phase 1: Code-vs-Docs Drift Check (Read-Only)

Inspect the actual source code and compare it against `AGENTS.md`, `GENESIS.md`, `ARCHITECTURE.md`, `README.md`, `docs/PROJECT_STATE.md`, and `docs/CURRENT_CODEBASE_MAP.md`:

1. **Routes & API Endpoints:** Compare every `app/**/page.tsx`, `app/api/**/route.ts`, and permanent redirect in `next.config.mjs` against route counts and tables in `AGENTS.md`, `GENESIS.md`, `ARCHITECTURE.md`, and `README.md`.
2. **Pricing, Packages & Buffers:** Compare live constants in `lib/` (`SIMULATOR_PACKAGES`, `FLIGHT_ADDONS`, `getReservedMinutesForFlight()` buffers, `GIFT_CARD_DESIGNS`, `SUBSCRIPTION_PASSES`, `lib/discounts/birthday/constants.ts`) against documented tables.
3. **Environment Variables & Flags:** Compare `process.env.*` references across `app/`, `lib/`, `components/`, `proxy.ts`, and `next.config.mjs` against `.env.example`, `AGENTS.md`, and `GENESIS.md`.
4. **Wix Headless, Security & Operational State:** Verify `lib/wix/*` (`WIX_SERVICE_IDS`, `unmappedPackageIds()`, `WIX_PLAN_IDS`, `bookings-reader.ts`, `capacity-preserving-availability.ts`), `proxy.ts` (CSP directives, `/api` & `/<lang>/api` exclusions, locale routing, preview headers), `lib/legal/*` (`LEGAL_DOCUMENT_VERSION`, `CONSENT_VERSION`, 7-locale `rules-core.*`), `.github/workflows/*`, test counts (`tests/**/*.test.ts`, `tests/**/*.spec.ts`), and `npm run docs:verify` coverage against `ARCHITECTURE.md`, `docs/PROJECT_STATE.md`, and `docs/CURRENT_CODEBASE_MAP.md` (flagging any stale Supabase, Stripe, `/admin`, or `PENDING_WIX_PACKAGE_IDS` references).

### Required Output

Produce a strict **Drift Table**:

`| Doc File | Section | What Doc Says | What Live Code Actually Does | Status |`

Where `Status` is strictly `SYNCED` or `DRIFTED`.

> **Hard Gate:** Do **NOT** edit any files during Phase 1. Stop and wait for the user to review the Drift Table and confirm whether the code or the doc is the intended truth (e.g., `sync`, `sync above`, or targeted picks).

## Phase 2: Execute Sync (Only After User Approval)

Once the user confirms which drifted items to synchronize:

1. Create a topic branch from fresh `origin/main` (`git fetch origin && git switch -c devel/docs-sync-<topic> origin/main`; never commit on `main`).
2. Update the confirmed documentation files concisely without inventing facts.
3. Re-stamp and verify Genesis coverage:
   - `npm run docs:genesis:stamp`
   - `npm run docs:verify`
   - `npm run test:quick`
4. Report verification results with clickable file links. Commit, push, and open a PR only when requested (note: docs-only PRs take CI's fast `docs_only=true` path).
