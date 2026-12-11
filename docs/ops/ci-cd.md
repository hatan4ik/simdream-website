# GitHub CI/CD, PR Automation & Wix Delivery

Operational reference for pull requests, automated checks, runners, storage hygiene, and GitHub-controlled Wix Headless deployments targeting `wix.config.json` (`317b0c6d-6608-499a-bb3c-b1c37650e460`, **SimDream-Staging**).

## 1. End-to-End Delivery Flow

```text
devel/<topic> → Pull Request → PR mergeability preflight + Verify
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
                                    wix release → live smoke → verify-deployed-tag
```

`wix preview` creates an immutable preview URL without changing the published site; `wix release` publishes the compiled Headless frontend and clears cache. Neither workflow mutates Wix Bookings, Plans, payments, or CRM data.

## 2. Automated Workflows

| Workflow | Trigger | Purpose & Guardrails | Credential Boundary |
| --- | --- | --- | --- |
| **Verify** (`ci.yml`) | PR & push to `main` | Runs `release-integrity`, `quality` (lint/typecheck/Vitest/docs), `secret-scan` (Gitleaks), `build` (incl. `load-smoke`), `wix-bundle`, Chromium + `mobile-chrome` `e2e`, 2-shard Chromium `web-quality`, and `report`. `docs_only` PRs and `push: main` fast-skip redundant browser/`wix-bundle` re-runs. Release PRs prove exact verified `main` parent and run fast deterministic gates. | None |
| **PR mergeability preflight** (`pr-mergeability.yml`) | PR | Runs `git merge-tree` against current `main` and waits up to 60s for GitHub's mergeability API; fails cleanly on real conflicts or GitHub/local discrepancies. | None |
| **Trusted auto-merge** (`enable-trusted-automerge.yml`) | `automerge` label | Enables GitHub-native **squash** auto-merge on same-repo, non-draft PRs without checking out PR code. Fork PRs are excluded. | Repo write only |
| **Wix immutable preview** (`ci.yml`) | Passing `main` push (`WIX_PREVIEW_CI_ENABLED=true`) | Builds Worker, runs `wix preview`, waits up to 150s for route propagation, runs live smoke checks (incl. `Cookie` header + translated article), and records the URL on `wix-preview`. | `wix-preview` secret |
| **Prepare semantic release** (`release-please.yml`) | Passing `main` `Verify` | Proves `main` has not advanced since that `Verify`, updates the single Conventional-Commit release PR + `RELEASES.md`, and approves both `Verify` and `PR mergeability preflight` on the bot commit so they leave `action_required`. Merging creates the immutable `vX.Y.Z` tag. | None |
| **Publish released Wix frontend** (`wix-release.yml`) | GitHub Release dispatch / manual | `verify-release` validates SemVer tag on `main` + exact `push` `Verify` attestation + `npm run test:quick`. `publish` waits for `wix-production` approval, runs `npm run wix:build`, publishes via `wix release`, runs live smoke checks (`/`, `/book`, `/gifts`, `/` with `Cookie`, `/post/en/does-autopilot-land-alone` canonical, 3-day `GET /api/slots`, same-origin `POST /api/subscriptions/checkout`), and records publication metadata on the GitHub Release. `verify-deployed-tag` then runs `npm run test:staging:content -- --expect-version="$RELEASE_TAG"` + `npm run wix:check-blog-languages`. | `wix-production` secret + manual approval |
| **Roll back Wix production** (`wix-rollback.yml`) | Manual dispatch | Checks out any previously released SemVer tag that is an ancestor of `main` (full `main` fetch, never `--depth=1`), rebuilds, requires `wix-production` approval, republishes, and runs route/cookie/article/same-origin smoke checks. Keep incident reason `< 150` chars (Wix CLI caps comments at 250 chars). | `wix-production` secret + manual approval |
| **Nightly quality & security** (`nightly.yml`) | Nightly & `cross-browser` PR label | Runs Firefox, WebKit, `mobile-safari`, Lighthouse CWV (skip-if-unchanged on `main`), ZAP baseline, and live `wix-blog-languages` check (39 groups × 7 languages). | Read-only public |
| **CodeQL** (`codeql.yml`) | Weekly Mon 03:23 UTC & manual | Runs `security-extended,security-and-quality` locally (`upload: never` on private repo), publishes summary, fails closed if `errors > 0`. | Read-only |
| **Loyalty maintenance** (`loyalty-maintenance.yml`) | Every 6h (`23 */6 * * *`) & manual | Calls `POST /api/wix/loyalty/referrals/settle` and `GET /api/wix/loyalty/health` using `WIX_LOYALTY_CRON_SECRET`. | Cron secret |
| **Refresh Google rating** (`google-rating-refresh.yml`) | Mon 05:17 UTC & manual | Runs `scripts/refresh-google-rating.mjs` against Places API (New), regenerates `public/llms.txt`, and opens a rolling `automation/google-rating` PR (never auto-merged, so owner merge triggers `main` `Verify` + Release Please). | `GOOGLE_PLACES_API_KEY` |
| **Historical secret audit** (`security-history-audit.yml`) | Manual only | Full-history Gitleaks audit (not a merge gate). | None |

### Why Live Publish Smoke Checks Test Cookies, Articles & Same-Origin POSTs

- **Cookie header:** Catches `@opennextjs/cloudflare` middleware `cookie` bundle regressions that return HTTP 500 only when a `Cookie` header is present.
- **Translated article (`/post/en/does-autopilot-land-alone`):** Verifies the canonical URL stays `/post/en/...` rather than silently falling back to Hebrew.
- **3-day `GET /api/slots`:** Catches Bookings Reader auth/filter regressions without false-failing on one sold-out day.
- **Same-origin `POST /api/subscriptions/checkout` (`Origin: $SITE_URL` + `Sec-Fetch-Site: same-origin`):** Catches TLS-terminating edge proxy `http:`→`https:` `403` regressions (`lib/security/same-origin.ts`) and confirms Wix Pricing Plans resolution.

## 3. Runner Allocation & Artifact Hygiene

- **Runner assignment (`tests/unit/ci-runners.test.ts`):**
  - **Hybrid heavy jobs (`CI_HEAVY_RUNNER` repo variable):** Vitest, `wix-bundle`, Chromium `e2e`, and `web-quality` run on the owner's ephemeral Docker runner (`scripts/ci-runner/runner.sh`, `$0/min`) when `CI_HEAVY_RUNNER=self-hosted`, and automatically fall back to hosted `ubuntu-24.04-arm` when unset. Clear the variable when the machine sleeps.
  - **Always hosted `ubuntu-24.04-arm`:** `build` (load-smoke p99 budgets) and Lighthouse (require dedicated quiet hardware).
  - **Always hosted `ubuntu-slim`:** Lightweight checks, `release-please`, `pr-mergeability`, `report`, `loyalty-maintenance`, `google-rating-refresh`, `wix-blog-languages`.
  - **Always hosted x64 `ubuntu-latest`:** Firefox/WebKit cross-browser matrix, ZAP, CodeQL, and Wix preview/release/rollback workflows.
- **Artifact retention (`tests/unit/ci-artifacts.test.ts`):** `results-*` and `next-build` expire in **1 day**; `debug-*` failure bundles expire in **3 days** (raw `test-results/playwright-<port>/` only, no duplicate HTML data); `wix-*` publish records and ZAP keep the 7-day repository default.
- **Storage cleanup (`npm run gh:storage`):** `scripts/gh-storage.ts` supports `inventory [--all-repos]`, `clean artifacts`, and `clean caches` (dry-run by default until `--apply`, writing a JSONL ledger under `test-results/`). Never deletes `wix-*`, ZAP, gitleaks, or in-progress artifacts.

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
3. **Branch & tag rules:** Protect `main` (squash-only, up-to-date branch, linear history, `enforce_admins: true`, all active `Verify` checks + `PR mergeability preflight`). Make `v*` tags immutable (no update/delete).
4. **Actions permissions:** Default `GITHUB_TOKEN` read-only, allow Actions to create and approve PRs, auto-delete head branches.
