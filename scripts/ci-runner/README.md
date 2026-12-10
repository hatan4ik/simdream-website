# Self-hosted CI runner (hybrid setup)

The four functional heavy `ci.yml` jobs (Vitest, Wix bundle, Chromium E2E, web quality) read their runner from the repo variable `CI_HEAVY_RUNNER`. When it is set to `self-hosted` they run on this machine for $0 in runner minutes; when it is unset or cleared they fall back to GitHub's hosted `ubuntu-24.04-arm`. Jobs that measure performance stay hosted on purpose: the build job's load smoke asserts p99 latency budgets and Lighthouse asserts page budgets, and both are meaningless on a machine that is also doing other work (the self-hosted trial breached the load-smoke budgets with no code change). Everything else (slim jobs, nightly, cross-browser, CodeQL, Wix publish and rollback) also stays on GitHub-hosted runners, so production credentials never reach this machine, and the first $18 a month of that hosted usage is covered by the plan's included compute.

The runner lives in Docker Desktop's Linux x64 VM, the same architecture as the hosted runners and the visual baselines. It is ephemeral: it takes one job, de-registers, and the container restart registers a fresh one, so no job inherits another job's workspace. None of the six jobs uses Docker, so the host socket is not mounted. Node installs, Playwright browsers and the npm cache persist on named volumes; `.github/actions/install-playwright` skips its network cache restore on self-hosted runners for that reason.

## One-time setup

```bash
cd scripts/ci-runner
docker compose build
ACCESS_TOKEN="$(gh auth token)" docker compose up -d --scale runner=2
gh variable set CI_HEAVY_RUNNER --body self-hosted -R hatan4ik/simdream-website
```

The token bakes into the containers at `up` time and survives restarts and reboots; only re-creating the containers needs it again. To keep it on disk instead, put `ACCESS_TOKEN=...` in `scripts/ci-runner/.env` (gitignored, `chmod 600`), which compose reads automatically.

Give the Docker Desktop VM at least 12 GB of memory (Settings, Resources) before running two runners; with 8 GB run `--scale runner=1`.

## Operate

| Task | Command |
| :--- | :--- |
| Send heavy jobs back to GitHub (Mac off, travel, machine busy) | `gh variable delete CI_HEAVY_RUNNER -R hatan4ik/simdream-website` |
| See registered runners and their status | `gh api repos/hatan4ik/simdream-website/actions/runners -q '.runners[] \| "\(.status) \(.busy) \(.name)"'` |
| Watch a job on the machine | `docker compose logs -f --tail 20` |
| Pause the runners | `docker compose stop` (queued jobs wait; clear the variable if the pause is long) |
| Update the image | `docker compose build --pull && docker compose up -d --scale runner=2` |
| Remove everything | `docker compose down -v`, clear the variable, then delete offline runners via `gh api -X DELETE .../actions/runners/<id>` |

## Rules

- Clear `CI_HEAVY_RUNNER` whenever the machine will be asleep or away: queued jobs wait for a runner and block PRs, and the fallback needs one variable change, not a workflow edit.
- `tests/unit/ci-runners.test.ts` pins which jobs may use the variable; a new job must be classified there.
- The `.env` token is a repo-scoped GitHub token used only to mint registration tokens. Never commit it; `.env*` is gitignored.
- This machine also runs the development sessions. The quick suite is flaky above load 9, so scale to 1 runner, or clear the variable, when the fans say so.
