---
name: simdream-wave-audit
description: >-
  Run SimDream wave audits, docs/skills SSoT syncs, surgical Must-Fix PRs,
  FAANG code and test-suite consolidation waves, or end-to-end GitOps PR
  monitoring. Use whenever the user asks to sync docs, run a ponytail-audit,
  close bugs and resync, minimize or slim code/tests, evaluate libraries, or
  monitor open PRs to green merge on SimDream.
---

# SimDream Wave Audit, FAANG Slimming & GitOps Playbook

Authoritative runbook for recurring audit, bug-closing, code/test-slimming, docs-sync, and PR-monitoring waves on **Sim Dream LTD** (`simdream.co.il`). `AGENTS.md` remains the master contract; this skill encodes the verified operational discipline built across Waves 1–16+.

## 1. Choose the Operating Mode

Pick the mode that matches the user's request:

1. **Mode A — Audit & Plan (Read-Only, Default when user asks to audit/review):**
   - Do **not** edit code yet. Launch parallel `research` subagents on `origin/main` covering:
     1. **Live Staging & Docs SSoT Drift:** Inspect the latest live Staging deploy via `wix-release.yml` (tag, run ID, exact Worker `MiB` UTF-8 / escaped & `Total Upload` / gzip); run `docs:verify`, `agents:verify`, `releases:verify`, `llms:generate --check`, and `check:unused-exports`; audit every active markdown doc and `.agents/skills/simdream-*` for broken paths, removed symbols, stale counts, or release-stamp drift.
     2. **Ponytail + FAANG Codebase Audit:** Trace money, refunds, checkout, loyalty/referrals, Wix Custom App SPIs, auth/CSRF, outbound pagination timeouts (`remainingMs`), and client bfcache/`inFlightRef` races. Every finding MUST name exact `file:line`, concrete triggering input/scenario, minimal fix, and net line delta. Respect documented `shortcut:` comments unless expected load crosses them.
     3. **High-ROI Test Consolidation & Coverage Gaps:** Identify risky production branches lacking a behavioral test (one strong test, not coverage padding) and rank zero-coverage-loss test reductions (`_support/` fixture reuse, `it.each` tables, `vi.mock`-safe merges, dropping unnecessary `vi.resetModules()`, trimming cold Playwright navigations) with exact `wc -l` savings.
     4. **Modern Web Guidance (`modern-web-guidance`) & Web Design Guidelines Frontend Audit:** Run `npx -y modern-web-guidance@latest legacy-scan app components --json` (verify every hit against `keepWhen`/`dropWhen`, drop false positives) plus targeted `search` → `retrieve` for touched UI primitives (dialogs/popovers/drawers, forms/autofill, color-scheme/dark mode, CSS animations/transitions, CWV LCP/INP/CLS) since `legacy-scan` covers ~20% of the catalog, paired with Vercel `web-design-guidelines` (`.agents/skills/web-design-guidelines/SKILL.md`) for accessibility, focus/modal, RTL, font-preload, and URL-state audits.
   - Output: Live Staging & Docs Drift table, ranked Ponytail + Modern Web Guidance report (`<= 20` numbered findings across **Must fix / Should fix / Nice to have**, `Verdict:`, `Lean:`, `Not checked:`), honest library verdict, and 3 crisp PR execution options (`1: Full wave`, `2: Must-Fixes + Docs Sync only`, `3: Custom`).

2. **Mode B — Surgical Close (Must-Fixes + Docs Sync → Merge to Green):**
   - **PR A (`devel/<topic>-must-fixes`):** Fix all verified Must-Fix bugs/security/race issues and any verified `modern-web-guidance` frontend fixes (retrieving full guides first; honoring Baseline Widely available, fallbacks, SSR hydration safety, WCAG AA, and `0` new runtime deps) with targeted behavioral regression tests. Verify `npm run lint`, `npm run test:quick` (with coverage), and `npm run build`. Merge cleanly to `main`.
   - **PR B (`devel/<topic>-docs-sync`, cut after PR A merges):** Sync all drifted docs and `.agents/` + `.claude/` skills (`npm run agents:sync`) to the latest live Staging release and PR A's exact Vitest/coverage/line counts. Keep PR B strictly on `docs_only=true` paths (`*.md`, `docs/*`, `.agents/*`, `.claude/*`).

3. **Mode C — Dedicated FAANG Code & Test-Slimming Wave:**
   - **PR A (Production Slimming & Frontend Modernization):** Delete dead code and pass-through wrappers, merge duplicate helpers across `lib/` and `components/`, split files at/near `400` lines strictly by responsibility, apply verified `modern-web-guidance` modernizations (retrieving full guides first; Baseline Widely available + progressive enhancement/fallbacks, SSR-safe, WCAG AA), and prefer built-in Node 26 / Web Standards (`crypto.subtle`, `Object.hasOwn`) / Zod v4 APIs (`0` unused exports, `0` new runtime deps).
   - **PR B (Test Consolidation & Speedups):** Hoist repeated mock routers/fixtures into `tests/unit/_support/`, collapse repetitive `it(...)` blocks into `it.each` tables, merge verified `vi.mock`-safe sibling suites, remove unnecessary `vi.resetModules()`, and cut redundant cold Playwright navigations without lowering coverage or hurting Playwright parallel worker sharding (keep `tests/usability/responsive.spec.ts` standalone).
   - **PR C (Docs Sync):** Update `docs/STATE.md`, `TESTING.md`, `ARCHITECTURE.md`, and `docs/adr/0002-repo-slimming-single-source-of-truth.md` with exact before/after metrics.

4. **Mode D — Monitor Open PRs to Green Merge:**
   - List open PRs (`gh pr list --state open`), leaving untouched pre-existing automation PRs (such as `#670` `automation/google-rating`) alone unless asked.
   - Track CI checks via `schedule` timers (never busy-poll loops), diagnose and fix real CI failures (e.g., missing `npm run agents:sync` `.claude/` mirror, lint, or test regressions), resolve `BEHIND` states via `gh pr update-branch <num>`, confirm squash merge, and clean up branches.

## 2. Hard SimDream Guardrails

- **Library & Worker Discipline:** Default to **0 new runtime dependencies** (`8` direct deps are optimal for this `~6.40 MiB` Cloudflare Worker under the `14.00 MiB` cap). Never add `@sendgrid/mail`, Wix server SDKs (`@wix/bookings`, `@wix/ecom`, `@wix/loyalty`), `date-fns`/`luxon`, `react-hook-form`, or `i18next`. Only propose a library if it deletes `>= 150` lines without bloating the Worker or breaking `workerd` isolation.
- **Budgets & Hygiene:** Every touched source file `<= 400` lines; `AGENTS.md <= 12,288 B`; `docs/STATE.md <= 6,144 B`; `0` unused exports (`npm run check:unused-exports`); `0` `waitForTimeout`; `0` axe violations; one-word `SimDream` customer branding; zero `"Wix"` in customer copy outside `/privacy-policy`.
- **Dual-Agent Sync:** Whenever any file under `.agents/skills/simdream-*` or `.agents/rule-sources/` changes, run `npm run agents:sync` and verify `npm run agents:verify` + `npx vitest run tests/unit/repo-and-qa-hygiene.test.ts` before pushing.
- **Modern Web Guidance (Frontend):** Before frontend HTML/CSS/DOM edits, run `npx -y modern-web-guidance@latest search "<query>"` → `retrieve "<id>"` (or install locally via `npx -y skills add https://github.com/GoogleChrome/modern-web-guidance --skill modern-web-guidance --agent antigravity claude-code -y`, gitignored as third-party); run `legacy-scan` during Mode A wave audits. Adopt Baseline Widely available APIs without polyfills and keep Newly/Limited APIs strictly progressive-enhanced with fallbacks, SSR hydration safety, and WCAG AA. Never trigger for backend/API/CI/tests.
- **Wix Safety:** Only **SimDream-Staging** (`317b0c6d-6608-499a-bb3c-b1c37650e460`) is writable, always via `wix_mcp` tools (never raw `curl` to `wixapis.com`). Live `simdream.co.il` and retired `4c5e1c7a-163c-48ce-8278-cdc42e4deed4` are read-only/forbidden.

## 3. GitOps & Concurrent-Session Contract

- **Check concurrent sessions first:** Run `git status -sb` before switching branches or editing. If another session is checked out on an active feature branch in the main workspace, execute your PR inside an isolated `Workspace: "share"` subagent worktree so the concurrent checkout stays undisturbed.
- **Branch & Merge:** Cut `devel/<topic>` from freshly fetched `origin/main`. Never commit or push on `main`. Always arm **human squash auto-merge**:
  ```bash
  gh pr merge <num> --auto --squash --delete-branch
  ```
  Never add the bot `automerge` label.
- **Release Please Timing Race:** If a Release Please PR fails `Release source inheritance` with `No successful main Verify run attests parent <sha>`, wait for `main`'s `Verify` run to pass and re-run failed jobs (`gh run rerun <run-id> --failed`).
- **Post-Merge Cleanup:** Fetch & prune `origin`, fast-forward local `main` (using `git fetch origin main:main` when another branch is checked out), delete merged `devel/*` branches, and report merged PR links, SHAs, and exact verified metrics.
