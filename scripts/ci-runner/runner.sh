#!/usr/bin/env bash
# Operate the self-hosted CI runner for hatan4ik/simdream-website on this machine
# (macOS or Linux, x64 or arm64). Documentation: README.md in this folder.
#
#   ./runner.sh check            verify prerequisites and sizing, change nothing
#   ./runner.sh up [--scale N]   build the image and start N ephemeral runners (default 2)
#   ./runner.sh down             stop and remove the runners (volumes are kept)
#   ./runner.sh status           containers, registered runners, and the routing variable
#   ./runner.sh enable           route the heavy CI jobs to self-hosted runners
#   ./runner.sh disable          route the heavy CI jobs back to GitHub-hosted arm64
#
# The GitHub token comes from $ACCESS_TOKEN or `gh auth token`, is passed to the
# containers through the process environment only, and is never written to disk.
set -euo pipefail
cd "$(dirname "$0")"
SELF="$(pwd)/$(basename "$0")"

REPO='hatan4ik/simdream-website'
MIN_MEM_PER_RUNNER_GB=6

say() { printf '%s\n' "$*"; }
die() { printf 'runner.sh: %s\n' "$*" >&2; exit 1; }

# --- machine facts ------------------------------------------------------------
case "$(uname -m)" in
  x86_64) ARCH='x64' ;;
  # Hosted arm64 runners proved the visual baselines render identically (PR #510).
  aarch64 | arm64) ARCH='arm64' ;;
  *) die "unsupported architecture $(uname -m): the CI jobs are proven on x64 and arm64 only" ;;
esac
HOST="$(hostname -s | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9-' '-' | sed 's/-*$//;s/^-*//')"
RUNNER_LABELS="self-hosted,linux,${ARCH},simdream-${HOST}"
RUNNER_NAME_PREFIX="${HOST}"
export RUNNER_LABELS RUNNER_NAME_PREFIX

token() {
  if [ -n "${ACCESS_TOKEN:-}" ]; then return 0; fi
  command -v gh >/dev/null 2>&1 || die 'no token available: export ACCESS_TOKEN (a GitHub token with repo scope) or install and authenticate gh'
  ACCESS_TOKEN="$(gh auth token)" || die 'gh is installed but not authenticated: run `gh auth login` or export ACCESS_TOKEN'
  export ACCESS_TOKEN
}

api() { # api <method> [path under the repo] — gh when available, else curl with the token
  path="repos/${REPO}"
  [ -n "${2:-}" ] && path="${path}/$2"
  if command -v gh >/dev/null 2>&1 && [ -z "${ACCESS_TOKEN:-}" ]; then
    gh api -X "$1" "$path"
  else
    token
    curl -fsS -X "$1" -H "Authorization: Bearer ${ACCESS_TOKEN}" -H 'Accept: application/vnd.github+json' \
      "https://api.github.com/${path}"
  fi
}

mem_gb() { docker info --format '{{.MemTotal}}' 2>/dev/null | awk '{printf "%d", $1 / 1073741824}'; }

# --- subcommands --------------------------------------------------------------
scale=2
cmd="${1:-help}"
shift || true
while [ $# -gt 0 ]; do
  case "$1" in
    --scale) scale="${2:?--scale needs a number}"; shift 2 ;;
    *) die "unknown argument $1" ;;
  esac
done

case "$cmd" in
check)
  command -v docker >/dev/null 2>&1 || die 'docker is not installed (macOS: Docker Desktop or Colima; Linux: docker-ce)'
  docker info >/dev/null 2>&1 || die 'the docker daemon is not running'
  docker compose version >/dev/null 2>&1 || die 'docker compose v2 is not available'
  token
  api GET >/dev/null || die "the token cannot read ${REPO}"
  mem="$(mem_gb)"
  say "ok: docker up with ${mem} GB, token reads ${REPO}"
  say "ok: this machine registers as ${ARCH} with labels ${RUNNER_LABELS}"
  if [ "$mem" -lt "$MIN_MEM_PER_RUNNER_GB" ]; then
    say "warning: ${mem} GB fits no runner comfortably; give Docker at least ${MIN_MEM_PER_RUNNER_GB} GB"
  else
    say "ok: memory fits $((mem / MIN_MEM_PER_RUNNER_GB)) runner(s) at ${MIN_MEM_PER_RUNNER_GB} GB each"
  fi
  ;;

up)
  "$SELF" check
  mem="$(mem_gb)"
  [ "$((scale * MIN_MEM_PER_RUNNER_GB))" -le "$mem" ] || die "scale ${scale} needs about $((scale * MIN_MEM_PER_RUNNER_GB)) GB, docker has ${mem} GB: lower --scale or raise the VM memory"
  token
  docker compose build
  docker compose up -d --scale "runner=${scale}"
  say "waiting for ${scale} runner(s) to register..."
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do
    online="$(api GET 'actions/runners' | grep -c '"status": *"online"' || true)"
    [ "$online" -ge "$scale" ] && break
    sleep 5
  done
  "$SELF" status
  say 'next: ./runner.sh enable routes the heavy CI jobs here'
  ;;

down)
  docker compose down
  say 'runners stopped; GitHub drops their offline registrations on its own.'
  say 'if no other machine runs runners, also run: ./runner.sh disable'
  ;;

status)
  say '--- containers ---'
  docker compose ps --format '{{.Name}} {{.State}}' 2>/dev/null || say 'none'
  say '--- registered runners ---'
  api GET 'actions/runners' | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for (const r of JSON.parse(s).runners??[]) console.log(`${r.status} busy=${r.busy} ${r.name} [${r.labels.map(l=>l.name).join(",")}]`)})' 2>/dev/null \
    || api GET 'actions/runners'
  say '--- routing ---'
  # No `grep -q` on the pipe: under pipefail its early exit can kill the writer and flip the result.
  routing="$(api GET 'actions/variables/CI_HEAVY_RUNNER' 2>/dev/null || true)"
  case "$routing" in
    *'"value"'*) say 'CI_HEAVY_RUNNER is set: heavy jobs run on self-hosted runners' ;;
    *) say 'CI_HEAVY_RUNNER is not set: heavy jobs run on GitHub-hosted arm64' ;;
  esac
  ;;

enable)
  command -v gh >/dev/null 2>&1 || die 'enable needs the gh CLI'
  online="$(api GET 'actions/runners' | grep -c '"status": *"online"' || true)"
  [ "$online" -ge 1 ] || die 'no runner is online: run ./runner.sh up first, or heavy jobs will queue forever'
  gh variable set CI_HEAVY_RUNNER --body self-hosted -R "$REPO"
  say 'heavy CI jobs now route to self-hosted runners'
  ;;

disable)
  command -v gh >/dev/null 2>&1 || die 'disable needs the gh CLI'
  gh variable delete CI_HEAVY_RUNNER -R "$REPO" 2>/dev/null || true
  say 'heavy CI jobs now route to GitHub-hosted arm64'
  ;;

*)
  sed -n '2,15p' "$SELF" | sed 's/^# \{0,1\}//'
  [ "$cmd" = help ] || exit 2
  ;;
esac
