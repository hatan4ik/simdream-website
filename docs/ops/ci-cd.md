# GitHub CI/CD, PR Automation & Wix Delivery

Operational reference for pull requests, automated checks, runners, storage hygiene, and GitHub-controlled Wix Headless deployments targeting `wix.config.json` (`317b0c6d-6608-499a-bb3c-b1c37650e460`, **SimDream-Staging**).

## 1. End-to-End Delivery Flow

```text
devel/<topic> → Pull Request → Verify (incl. Clean merge with base)
                                      │
                            label `automerge` (same-repo, non-draft)
                                      │
                                      ▼
                     GitHub native squash auto-merge → main
                                      │
                      ┌───────────────┴────────────────┐
                      ▼                                ▼
            Wix immutable preview              Prepare semantic release
       (when WIX_PREVIEW_CI_ENABLED)         (Release Please PR → vX.Y.Z tag)
                                                       │
                                                       ▼
                                        verify-release → `wix-production` approval
                                                       │
                                                       ▼
                                     wix release → scripts/wix-deploy-smoke.sh → verify-deployed-tag
```

`wix preview` creates an immutable preview URL without changing the published site; `wix release` publishes the compiled Headless frontend and clears cache. Neither workflow mutates Wix Bookings, Plans, payments, or CRM data.

## 2. Automated Workflows

| Workflow | Trigger | Purpose & Guardrails | Credential Boundary |
| --- | --- | --- | --- |
| **Verify** (`ci.yml`) | PR & push to `main` | Runs `release-integrity`, `mergeability` (`Clean merge with base` on non-draft PRs), `quality` (lint/typecheck/Vitest/docs/audit), `secret-scan` (Gitleaks on PRs, `main` pushes, and non-`fast_path` `workflow_dispatch`), `build` (incl. `load-smoke`), `wix-bundle`, Chromium + `mobile-chrome` `e2e`, single-VM Chromium `web-quality`, reusable `cross-browser-and-lighthouse` (on `cross-browser` PR label), and `report`. `docs_only` PRs and `push: main` skip redundant browser/`wix-bundle` re-runs; `fast_path` Release Please diffs run only release-ledger and docs-budget checks (inheriting `secret-scan` and browser suites from the verified `main` parent). | None |
| **Enable trusted auto-merge** (`enable-trusted-automerge.yml`) | `pull_request` (`automerge` label) | Enables GitHub-native **squash** auto-merge on same-repo, non-draft PRs without checking out PR code (mints a GitHub App installation token when `AUTO_MERGE_APP_ID` + `AUTO_MERGE_APP_PRIVATE_KEY` are configured; falls back to `GITHUB_TOKEN` with a step-summary warning). Fork PRs, `dependabot[bot]`, and `release-please--*` branches are excluded. | Repo write / optional App token |
| **Wix immutable preview** (`ci.yml`) | Passing `main` push (`WIX_PREVIEW_CI_ENABLED=true`) | Builds Worker, runs `wix preview`, runs shared `scripts/wix-deploy-smoke.sh`, and records the URL on `wix-preview`. | `wix-preview` secret |
| **Prepare semantic release** (`release-please.yml`) | Passing `main` `Verify` | Runs `release-please-action` `v5.0.1`, proves `main` has not advanced since that `Verify`, updates the single Conventional-Commit release PR + `RELEASES.md`, and approves `Verify` on the bot commit so it leaves `action_required`. Merging creates the immutable `vX.Y.Z` tag. | None |
| **Publish or roll back Wix frontend** (`wix-release.yml`) | `repository_dispatch` (`simdream-release-created`) / `workflow_dispatch` (`mode: release \| rollback`) | `verify-release` (`ubuntu-slim`) validates SemVer tag, `origin/main` ancestry, `package.json` version parity, and (in `release` mode) exact `push` `Verify` attestation without re-running `npm ci` or Vitest. `publish` waits for `wix-production` approval, runs `npm run wix:build`, publishes via `wix release`, runs shared `scripts/wix-deploy-smoke.sh`, and records GitHub Release metadata (`release` mode). `verify-deployed-tag` runs `npm run test:staging:content -- --expect-version="$RELEASE_TAG"` + `npm run wix:check-blog-languages`. Keep rollback `reason` `< 150` chars (Wix CLI caps comments at 250 chars). | `wix-production` secret + manual approval |
| **Nightly quality & security** (`nightly.yml`) | Nightly, manual & `workflow_call` from `ci.yml` | Owns the single definition of Firefox/WebKit/`mobile-safari` E2E and Lighthouse CWV (reused by `ci.yml` on `cross-browser`-labeled PRs), plus nightly `FAST_CHECK_EXHAUSTIVE=1` property sweeps, weekly OWASP ZAP baseline, and live `wix-blog-languages` check (41 groups × 7 languages). | Read-only public |
| **CodeQL & security audit** (`codeql.yml`) | Weekly Mon 03:23 UTC & manual (`full_history_secret_audit`) | Runs `security-extended,security-and-quality` uploading SARIF + database to GitHub Code Scanning on public repos (`upload: always`, `upload-database: true`; falls back to local SARIF `upload: never` with fail-closed `errors == 0` when `private == true`), or manual full-history Gitleaks audit when `full_history_secret_audit=true`. | Read-only (`security-events: write`; SARIF upload gated on `repository.private`) |
| **Crew Club loyalty maintenance** (`loyalty-maintenance.yml`) | 4×/day (`41 */6 * * *` UTC) & manual (`settle` + `sweep` + `health`) | Runs bounded `hasMore` drain (max 5 batches) on `POST /api/wix/loyalty/referrals/settle`, retries recent 14d failed Gift Card/Wingman emails and reconciles live Wix Coupons V2 / Gift Cards V1 statuses one-way into `PromoAndReferralLedger` via `POST /api/wix/loyalty/sweep`, and probes 10 live Wix surfaces via `GET /api/wix/loyalty/health` using `WIX_LOYALTY_CRON_SECRET`. Fails closed (`exit 1`) on missing secret (unless `WIX_LOYALTY_MAINTENANCE_ENABLED=false`), non-200 HTTP, non-JSON, `failedCount > 0`, `emailFailedCount > 0`, lingering `hasMore`, or `ok != true`; warns on bounced sweep deliveries. | Cron secret |
| **Refresh Google rating** (`google-rating-refresh.yml`) | Mon 05:17 UTC & manual | Runs `scripts/refresh-google-rating.mjs` against Places API (New), regenerates `public/llms.txt`, and opens a rolling `automation/google-rating` PR (never auto-merged, so owner merge triggers `main` `Verify` + Release Please). | `GOOGLE_PLACES_API_KEY` |
| **Dependabot updates** (`.github/dependabot.yml`) | Monthly scheduled | Opens single grouped dependency PRs (PR `#604` / `#610`: `all-npm-updates`, `all-npm-security`, `all-github-actions`; `lucide-react` `1.x` ignored). Excluded from `automerge` for owner review. | Dependabot |

### Why Live Publish Smoke Checks Test Cookies, Articles & Same-Origin POSTs

- **Cookie header:** Catches `@opennextjs/cloudflare` middleware `cookie` bundle regressions that return HTTP 500 only when a `Cookie` header is present.
- **Translated article (`/post/en/does-autopilot-land-alone`):** Verifies the canonical URL stays `/post/en/...` rather than silently falling back to Hebrew.
- **3-day `GET /api/slots`:** Catches Bookings Reader auth/filter regressions without false-failing on one sold-out day.
- **Same-origin `POST /api/subscriptions/checkout` (`Origin: $SITE_URL` + `Sec-Fetch-Site: same-origin`):** Catches TLS-terminating edge proxy `http:`→`https:` `403` regressions (`lib/security/same-origin.ts`) and confirms Wix Pricing Plans resolution.

## 3. Runner Allocation & Artifact Hygiene

- **Runner assignment:**
  - **Hybrid heavy jobs (`CI_HEAVY_RUNNER` repo variable):** Vitest, `wix-bundle`, Chromium `e2e`, and single-VM `web-quality` run on the owner's ephemeral Docker runner (`scripts/ci-runner/runner.sh`, `$0/min`) when `CI_HEAVY_RUNNER=self-hosted`, and automatically fall back to hosted `ubuntu-24.04-arm` when unset. Clear the variable when the machine sleeps.
  - **Always hosted `ubuntu-24.04-arm`:** `build` (`ci.yml` load-smoke p99 budgets & `nightly.yml`), nightly `exhaustive-property-tests`, and Lighthouse (require dedicated quiet hardware).
  - **Always hosted `ubuntu-slim`:** `release-integrity`, `mergeability`, `secret-scan`, `report`, `verify-release`, `release-please`, `enable-trusted-automerge`, `loyalty-maintenance`, `google-rating-refresh`, `check-changes` (`nightly.yml`), `wix-blog-languages`, and manual `full-history-secret-audit`.
  - **Always hosted x64 `ubuntu-latest`:** Firefox/WebKit cross-browser matrix, ZAP, CodeQL, and Wix preview/release publish & post-deploy verification jobs.
- **Artifact retention:** `results-*` and `next-build` expire in **1 day**; `debug-*` failure bundles expire in **3 days** (raw `test-results/playwright-<port>/` only, no duplicate HTML data); `wix-*` publish records and ZAP keep the 7-day repository default.
- **Storage cleanup (`npm run gh:storage`):** `scripts/gh-storage.ts` supports `inventory [--all-repos]`, `clean artifacts`, and `clean caches` (dry-run by default until `--apply`, writing a JSONL ledger under `test-results/`). Never deletes `wix-*`, ZAP, gitleaks, or in-progress artifacts.
- **Native Node 26 standalone scripts:** 10 direct `node scripts/*.ts` npm scripts (`docs:verify`, `agents:sync`, `agents:verify`, `releases:generate`, `releases:verify`, `check:unused-exports`, `test:all`, `test:quick`, `test:full`, `test:report`; `lint` wraps `typecheck && node scripts/check-type-hygiene.ts`) execute directly under Node 26 type-stripping with zero `tsx` startup overhead (PR `#656`).

## 4. Developer & Owner Workflows

### Standard Developer PR Flow

```bash
git fetch origin && git switch -c devel/<topic> origin/main
# edit + run verification gates
git push -u origin HEAD
gh pr create --fill
gh pr edit --add-label automerge
```

Stop a queued auto-merge with `gh pr merge <num> --disable-auto && gh pr edit <num> --remove-label automerge`.

### Conflict & Release Troubleshooting

- **Merge conflicts:** Rebase onto `origin/main`, resolve cleanly, re-run verification gates, and push with `--force-with-lease`.
- **Release PR race (`No successful main Verify run attests parent <sha>`):** Wait for `main`'s `Verify` to finish, then `gh run rerun <run-id> --failed`.
- **Cancelled release candidate:** Merging another PR cancels an in-flight release PR's Verify; wait for Release Please to regenerate, or rerun failed jobs once `main` is green.

### One-Time Repository & Wix CI Settings (Owner)

1. **Environments:** `wix-preview` (restricted to `main`, secret `WIX_CI_API_KEY`) and `wix-production` (restricted to `v*` tags, separate `WIX_CI_API_KEY`, required approver, no admin bypass).
2. **Activation variables:** `WIX_PREVIEW_CI_ENABLED` and `WIX_PRODUCTION_CI_ENABLED` control preview and release jobs independently.
3. **Branch & tag rules:** Protect `main` (squash-only, up-to-date branch, linear history, `enforce_admins: true`; `ci.yml` defines 10 PR jobs — including label-gated `cross-browser-and-lighthouse` — out of 11 total jobs with push-only `wix-preview`, with branch protection requiring the active `Verify` status checks including `Clean merge with base`). Make `v*` tags immutable (no update/delete).
4. **Actions permissions:** Default `GITHUB_TOKEN` read-only, allow Actions to create and approve PRs, auto-delete head branches.
