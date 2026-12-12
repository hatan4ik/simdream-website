# Contributing to SimDream

## Delivery contract

Work on a short-lived branch, open a pull request, and merge only after the **Verify** workflow is green. `main` is the source of release candidates; never develop directly on it.

Use conventional commits so the release system can determine the correct Semantic Version:

| Commit | Release effect |
| --- | --- |
| `fix: correct voucher validation` | Patch (`1.0.1`) |
| `feat: add a flight-deck booking flow` | Minor (`1.1.0`) |
| `feat!:` or a `BREAKING CHANGE:` footer | Major (`2.0.0`) |
| `docs:`, `test:`, `chore:`, `ci:` | No product release unless paired with a releasable change |

After the complete Verify workflow succeeds on `main`, Release Please keeps one release pull request up to date. Its generated `CHANGELOG.md`, package version, GitHub Release and `vX.Y.Z` tag are the version record. Merging that release PR is the only normal way to create a release.

Before entering the protected `wix-production` environment, `verify-release` proves tag provenance, `origin/main` ancestry, `package.json` parity, and an exact passing `main` `Verify` attestation without re-running `npm ci` or Vitest. After approval, `publish` compiles the Worker (`npm run wix:build`), releases via Wix CLI, and runs post-deploy smoke checks plus `verify-deployed-tag`. Deployment requires the Wix production toggle, its environment secret, and an environment approval; it is never implied by a regular commit.

## Required checks before requesting review

```bash
npm run test:quick   # typecheck and type hygiene, release ledger, docs budget (docs:verify) and Vitest
```

`test:quick` already runs `docs:verify` (`scripts/check-docs-budget.ts` enforces the Single-Source-of-Truth docs contract and byte budgets). Run `npm run test:all` for an end-to-end feature. Follow the scheduling, localization, security and payment invariants in [AGENTS.md](AGENTS.md).

## Pull request review & merge

After **Verify** is green, approve reviewed pull requests with `gh pr review <number> --approve` (or enable trusted automerge as documented in [`docs/ops/ci-cd.md`](docs/ops/ci-cd.md)). Merging and deploying remain separately protected steps.
