@AGENTS.md

# Claude Code Session Mechanics (`CLAUDE.md`)

`AGENTS.md` is the Single Source of Truth for product invariants, architecture index, and verification gates. This file covers Claude Code session mechanics only.

## 1. Session Start & State Sync

1. Run `npm run status` (6-second read-only snapshot of checkout, open PRs, CI, releases, and staging health).
2. Read [`docs/STATE.md`](docs/STATE.md) and [`docs/adr/README.md`](docs/adr/README.md) before making edits.
3. Update `docs/STATE.md` only when live release state, active initiatives, or blockers change; record new architectural decisions as numbered files under `docs/adr/NNNN-<topic>.md` and add a row to `docs/adr/README.md`.

## 2. Hooks & Guardrails

- `.claude/hooks/block-main-commit.sh` blocks `git commit` while on `main` (cut `devel/<topic>` in its own command before committing).
- `.claude/settings.json` denies `.env` reads/edits, direct pushes to `main`, and force pushes; `.githooks/` enforces the same branch and secret guards outside Claude Code.
- Never drive the owner's live Chrome profile or probe `simdream.co.il`; test only the staging host via Docker (`npm run test:staging:content:docker`).

## 3. Subagents & Roles

- Custom subagents live in `.claude/agents/` (`researcher`, `tester`, `debugger`, `security`, `verifier`, `booking-qa`). Subagents created mid-session require `/agents` or a restart before invocation.
- Run [`verifier`](.claude/agents/verifier.md) before marking a substantial task complete — it verifies status, diff, and checks independently without editing code.
- For multi-step sessions, separate planning/integration (**Architect**: owns `docs/`, splits tasks, reviews diffs) from implementation (**Core Development**: writes tested code in `app/`, `components/`, `lib/`), or isolate parallel tracks in a `git worktree`.

## 4. Token & Reboot Discipline

- Reboots wipe chat and `/private/tmp`, while git and GitHub survive: push a draft PR before long operations and write decisions/next steps into `docs/STATE.md` or an ADR.
- One task per session; state a brief plan (`<= 5` steps) before coding.
- Read large files (`CHANGELOG.md`, `RELEASES.md`, `TESTING.md`, lockfiles) on demand by line range or `grep`, never whole.
- Trim noisy logs (`| tail -n`, `--reporter=line`); wait on background tasks reactively instead of polling CI in a loop.
- Run heavy Playwright/Vitest suites on a quiet machine (`uptime` load `< 9`) to avoid spurious 20s timeouts.
- Delegate broad searches to a subagent with an explicit word cap (`<= 400` words) and verify claims with command output in the same turn.
