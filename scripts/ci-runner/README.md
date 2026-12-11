# Self-hosted CI runner (hybrid setup)

The four functional heavy `ci.yml` jobs (Vitest, Wix bundle, Chromium E2E, web quality) read their runner from the repo variable `CI_HEAVY_RUNNER`. When it is set to `self-hosted` they run on this machine for $0 in runner minutes; when it is unset or cleared they fall back to GitHub's hosted `ubuntu-24.04-arm`. Jobs that measure performance stay hosted on purpose: the build job's load smoke asserts p99 latency budgets and Lighthouse asserts page budgets, and both are meaningless on a machine that is also doing other work (the self-hosted trial breached the load-smoke budgets with no code change). Everything else (slim jobs, nightly, cross-browser, CodeQL, Wix publish and rollback) also stays on GitHub-hosted runners, so production credentials never reach this machine, and the first $18 a month of that hosted usage is covered by the plan's included compute.

The runner lives in the machine's Linux container environment (on macOS that is Docker Desktop's or Colima's VM). It is ephemeral: it takes one job, de-registers, and the container restart registers a fresh one, so no job inherits another job's workspace. None of the four jobs uses Docker, so the host socket is not mounted. Node installs, Playwright browsers and the npm cache persist on named volumes; `.github/actions/install-playwright` skips its network cache restore on self-hosted runners for that reason.

## Bring up on any machine (macOS or Linux, x64 or arm64)

Prerequisites: git; Docker with the compose v2 plugin and the daemon running (on macOS give the VM 12 GB or more for two runners, or run `--scale 1`); the `gh` CLI authenticated as the repo owner, or a GitHub token with repo scope exported as `ACCESS_TOKEN`.

```bash
git clone --depth 1 https://github.com/hatan4ik/simdream-website
cd simdream-website/scripts/ci-runner
./runner.sh up --scale 2   # check, build, start, wait for registration
./runner.sh enable         # route the heavy CI jobs to this machine
```

`runner.sh` computes the machine's facts itself: architecture (x64 and arm64 are both supported; anything else is refused), labels (`self-hosted,linux,<arch>,simdream-<hostname>`) and runner names. The token is read from `ACCESS_TOKEN` or `gh auth token`, passed to the containers through the process environment only, and never written to disk; it bakes into the containers and survives restarts and reboots, and only re-creating them needs it again. To keep it on disk instead, put `ACCESS_TOKEN=...` in `scripts/ci-runner/.env` (gitignored, `chmod 600`), which compose reads automatically. Several machines can run runners at once; GitHub hands each queued job to any idle one.

## Operate

| Task | Command |
| :--- | :--- |
| Verify prerequisites and sizing, change nothing | `./runner.sh check` |
| Containers, registered runners, routing | `./runner.sh status` |
| Send heavy jobs back to GitHub (machine off, travel, busy) | `./runner.sh disable` |
| Route heavy jobs here again (refuses when no runner is online) | `./runner.sh enable` |
| Watch a job on the machine | `docker compose logs -f --tail 20` |
| Stop the runners | `./runner.sh down` (run `disable` too if no other machine has runners) |
| Update the image | `docker compose build --pull`, then `./runner.sh up` |
| Remove everything including caches | `./runner.sh down && docker compose down -v`, then `./runner.sh disable` |

## Rules

- Clear `CI_HEAVY_RUNNER` whenever the machine will be asleep or away: queued jobs wait for a runner and block PRs, and the fallback needs one variable change, not a workflow edit.
- Keep new CI jobs explicitly classified in `.github/workflows/ci.yml` when opting into `CI_HEAVY_RUNNER` (leave performance-sensitive and credentialed publish jobs on GitHub-hosted runners).
- The `.env` token is a repo-scoped GitHub token used only to mint registration tokens. Never commit it; `.env*` is gitignored.
- This machine also runs the development sessions. The quick suite is flaky above load 9, so scale to 1 runner, or clear the variable, when the fans say so.
