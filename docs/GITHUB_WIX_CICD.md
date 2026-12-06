# GitHub → Wix Headless Continuous Delivery

## Outcome

GitHub is the deployment control plane for the managed Wix Headless frontend. A developer never needs to run `wix preview` or `wix release` from a laptop after this is enabled.

The pipeline controls the existing Wix-managed Headless project in [`wix.config.json`](../wix.config.json): site `317b0c6d-6608-499a-bb3c-b1c37650e460`. This file contains only public identifiers. It must never contain an API key, client secret, PayPlus credential, Stripe key, Supabase service key, or customer data.

```text
feature branch → pull request → Verify workflow
                                      │
                                      └─ mergeability preflight + protected native auto-merge → main
                                              │
                                              ▼
                                   all quality gates pass
                                              │
                                              ▼
                             immutable Wix preview for that SHA

passing main Verify → Release Please PR → inherited-release Verify → merge approved Release PR
                                              │
                                              ▼
        immutable vX.Y.Z → attest exact successful Verify + re-run deterministic tag checks → production approval → Wix release → live smoke checks → automated verify-deployed-tag job
```

`wix preview` creates a unique immutable build URL; it does not replace the published customer site. `wix release` publishes the compiled Headless frontend and clears the Wix site cache. The Wix Bookings, Members, CMS, payment-provider and other business configuration are not seeded, modified, or activated by either workflow.

## Automated workflows

| Workflow / job | Trigger | Result | Credential boundary |
| --- | --- | --- | --- |
| `Verify` | Pull request and push to `main` | On PRs, normal source changes run `release-integrity`, `quality`, `secret-scan`, `build` (including `load-smoke`), `wix-bundle`, Chromium + `mobile-chrome` `e2e`, 2-shard Chromium `web-quality`, and `report`. Firefox, WebKit, `mobile-safari`, and Lighthouse run nightly (`Nightly quality and security`) on `main` and on-demand via the `cross-browser` PR label; `docs_only` PRs and `push: main` runs fast-skip redundant browser/`wix-bundle` re-runs. GitHub leaves bot-generated release PR runs `action_required`, so Release Please approves both `Verify` and `PR mergeability preflight` on that final ledger commit: it proves the candidate inherits an exact verified `main` parent, then runs fresh lint, unit/security/audit and production-build guards without replaying browser suites. | No Wix credential |
| `Wix immutable preview` in `ci.yml` | A passing push to `main` while `WIX_PREVIEW_CI_ENABLED=true` | Builds the Worker and executes `wix preview`; GitHub extracts the canonical Wix hostname, waits up to 150 seconds for Wix route propagation while smoke-checking it (the same checks as a release, including a request with a `Cookie` header and a translated blog article), and records the returned URL against the `wix-preview` environment | `wix-preview` environment secret only |
| `Prepare semantic release` | A completed, successful `Verify` run for the current `main` tip | Release Please first proves that `main` has not advanced since that exact Verify run. It then maintains a Conventional-Commit release PR, regenerates `RELEASES.md` from the candidate changelog, and approves both `Verify` and `PR mergeability preflight` on that final ledger commit (leaving them out of `action_required`). The constrained candidate diff and exact verified `main` parent permit fresh fast gates without duplicating the browser matrix. Merging it updates the changelog/version, creates the GitHub Release and an immutable SemVer tag. | No Wix credential |
| `Publish released Wix frontend` (`verify-release` + `publish` jobs in `.github/workflows/wix-release.yml`) | The release workflow's authenticated repository dispatch after a GitHub Release is created (or manual `workflow_dispatch`) | `verify-release` checks the tag is SemVer, on `main`, and matches `package.json`, requires a `Verify` run for that exact `main` SHA (from a push, `status: completed` and `conclusion: success` read from the run record, not from a `status=` list filter; see `TESTING.md`), and reruns deterministic source guards (`npm run test:quick`; no duplicate `next build`). `publish` then runs `npm run wix:build`, releases, and runs live smoke checks: `/`, `/book`, and `/vouchers`, `/` with a `Cookie` header, `/post/en/does-autopilot-land-alone` (whose canonical must be its own page), live `GET /api/slots?date=...&packageId=pkg-captain-60` across the next 3 upcoming days (asserting `"startTime"` is returned), and a same-origin `POST /api/subscriptions/checkout` (`pro-interview-3x90`, asserting `"wixConnected":true`). Only after those checks pass does it append a replaceable Wix publication record to that immutable GitHub Release and upload the same record as an artifact. | `wix-production` environment secret only, after approval; GitHub release metadata write only after publication |
| `Post-deploy staging verification` (`verify-deployed-tag` job in `.github/workflows/wix-release.yml`) | Automatically runs after `publish` succeeds (while `WIX_PRODUCTION_CI_ENABLED=true`) | Checks out the exact released tag, installs Chromium Playwright, runs `npm run test:staging:content -- --expect-version="$RELEASE_TAG" --summary-file=staging-verification-summary.md` (appending the summary to `$GITHUB_STEP_SUMMARY` and uploading it as an artifact), runs `npm run wix:check-blog-languages` (all 39 groups × 7 languages), and — when `inputs.run_purchase_suite == true` on manual `workflow_dispatch` — runs `npm run test:staging:purchases -- --suite=coupons-giftcards`. | Read-only public staging checks (no Wix secret required) |
| `Roll back Wix production` | Manual GitHub Actions dispatch | Rebuilds and republishes a previously verified SemVer tag (any tag that is an ancestor of `main`) after the same production approval, running the public route, cookie, translated-article, and same-origin subscription smoke checks (without `publish`'s `/api/slots` probe) | `wix-production` environment secret only |

**Why the `publish` smoke checks send a cookie, open a translated article, and probe live APIs.** A request with a `Cookie` header takes a different path in the Worker (the middleware's cookie parser): a bundle without esbuild's node-mode flag once answered HTTP 500 to every browser while cookie-less requests passed (2026-11-24, `docs/modules/wix-adapter.md`). A failed Wix post lookup falls back to the Hebrew article, whose canonical points at the Hebrew page, so the English article's canonical must be `/post/en/<slug>` itself (`docs/modules/blog-language.md`). `tests/unit/wix-smoke-translated-article.test.ts` keeps the article used by the check real. Live `GET /api/slots` across upcoming days catches Bookings Reader auth or filter regressions without false-failing on a single sold-out day, and the same-origin `POST /api/subscriptions/checkout` probe catches TLS-terminated proxy / same-origin `403` regressions (such as `v1.40.13`) and verifies Wix Pricing Plan resolution.

The automated **`verify-deployed-tag`** job in `.github/workflows/wix-release.yml` runs immediately after `publish`, executing `npm run test:staging:content -- --expect-version="$RELEASE_TAG"` in Chromium and `npm run wix:check-blog-languages` (plus optional `run_purchase_suite` via `workflow_dispatch`). For local or ad-hoc runs, you can still execute `npm run test:staging:content:docker` (Playwright in the pinned Docker image, read-only, about three minutes; see `TESTING.md`, "Checking the deployed staging site").

The preview and release logs are workflow artifacts. [`RELEASES.md`](../RELEASES.md) is generated from the canonical changelog and links every version to its immutable GitHub Release. The post-smoke-test release record contains the tag commit, UTC time, Wix URL, workflow link and result. It explicitly marks Wix business configuration as **not asserted**: publishing a frontend must never be mistaken for enabling Bookings, payments, coupons, Members or other external settings.

## One-time owner setup

These actions are intentionally performed by the Wix/GitHub owner, not through source code or chat.

1. **Rotate exposed credentials.** Do not reuse an old broad or shared Wix credential. Create dedicated automation credentials for this pipeline.
2. In Wix, create two scoped CI API keys with access restricted to only this Headless site. Give each only the minimum permissions that the Wix CLI needs to upload a build/preview/release. Keep one key for preview and a separately rotatable key for production.
3. In GitHub repository **Settings → Environments**, create:
   - `wix-preview`: allowed only from `main`; add secret `WIX_CI_API_KEY` with the preview key.
   - `wix-production`: allowed only from version tags; add secret `WIX_CI_API_KEY` with the production key; require an approver and disable administrator bypass where the plan supports it.
4. In GitHub repository **Settings → Secrets and variables → Actions → Variables**, create independent non-secret activation variables:
   - `WIX_PREVIEW_CI_ENABLED=true` after the preview secret is installed. Every passing `main` commit then creates an immutable preview.
   - `WIX_PRODUCTION_CI_ENABLED=false` until the production secret and approval policy are ready. Change it to `true` only when production release and rollback are deliberately enabled; leave the protected `wix-production` approval in place so enabling the variable never publishes by itself.
   This separation lets a staging-only credential automate previews without ever granting or attempting production publishing.
5. In GitHub **Settings → Rules**, protect `main`: require pull requests, up-to-date branches, the active `Verify` checks (`release-integrity`, `quality`, `secret-scan`, `build`, `wix-bundle`, `e2e`, `web-quality`, and `report`), the **PR mergeability preflight** check after its first successful run, and no force pushes. For a single-maintainer repository, use an approval count of zero but still require the PR and checks. Follow [`GITHUB_PR_AUTOMATION.md`](GITHUB_PR_AUTOMATION.md) to enable squash-only native auto-merge and the `automerge` label.
6. Create a tag rule for `v*` that forbids update and deletion. A production version must be an immutable SemVer tag, for example `v1.4.0`.
7. In GitHub **Settings → Actions → General**, retain the default `GITHUB_TOKEN` permission as **Read repository contents** and allow GitHub Actions to create and approve pull requests. The release workflow needs narrowly scoped platform permission to create its version PR and approve its PR-attached candidate Verify; no personal access token is stored as a repository secret.

GitHub environment secrets are exposed only to the job after that environment's rules pass. The workflow never echoes the secret and no secret belongs in `.env.example`, `wix.config.json`, Git history, action logs, or browser code.

## Normal release operation

1. Add the `automerge` label to a reviewed same-repository pull request with a Conventional Commit title; GitHub waits for all required checks, then squash-merges it to `main`.
2. GitHub finishes Verify and creates a Wix preview automatically. Open the `Wix immutable preview` deployment from the commit or the Actions run.
3. Release Please opens or updates exactly one release PR with the calculated Semantic Version and generated changelog. GitHub leaves its bot-generated pull-request event `action_required`, so Release Please approves that one PR-attached Verify. That constrained gate proves the generated files inherit a verified `main` parent, then runs fresh fast checks. Review and merge it only after that candidate gate and the source Wix preview are green.
4. The immutable tag is created automatically. The release pipeline (`verify-release`) proves that the exact tagged SHA already has a successful `Verify` push run on `main`, then repeats deterministic source guards (`npm run test:quick`; no duplicate `next build`). This keeps the full Playwright matrix in its browser-provisioned `Verify` workflow instead of duplicating it in the production job. It then waits for the `wix-production` approval, runs `npm run wix:build` inside `publish`, publishes to Wix, and smoke-checks public routes and live APIs.

No one needs to use the local Wix CLI for the normal path.

## Rollback

1. Open **Actions → Roll back Wix production → Run workflow**.
2. Enter a previously released SemVer tag and an incident/change reason.
3. Approve the `wix-production` environment deployment.

The workflow checks out that exact tag, re-runs its fast safety gate, builds the historical Worker artifact, republishes it, and smoke-checks the restored site. Any SemVer tag that is an ancestor of `main` works (until 2026-11-24 only the tip of `main` passed, because the ancestry check ran on a depth-1 fetch). Keep the reason short: the Wix CLI refuses a release comment over 250 characters and the workflow writes it as `rollback to <tag> (<sha>): <reason>`, which leaves about 150 characters. It does not mutate Wix Bookings, customer records, price plans, coupons, or payment configuration.

## Environment isolation roadmap

Wix previews make the **frontend artifact** immutable, but the currently configured Wix Headless project remains one shared business backend. Before testing live payment, customer records, coupons, or irreversible Bookings actions, create a separate Wix Headless staging site with its own OAuth app, API key, business data, payment sandbox and `wix.config.json` target. Map `main` previews to that site and production tags to the production site. Branch names alone are not environment isolation.
