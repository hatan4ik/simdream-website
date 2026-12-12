#!/bin/sh
# Booking QA testbed: run one browser script in the pinned Playwright image, against staging only.
# usage: sh scripts/booking-qa/run.sh <script.mjs> [args]
#   QA_OUT      round folder for ledger, screenshots and raw reads (default ~/simdream-qa-<today>); keep it outside the repo
#   QA_SECRETS  folder with contact.json and giftcard-*.txt (default ~/simdream-qa-secrets); never inside the repo
set -eu
HERE=$(cd "$(dirname "$0")" && pwd -P)
REPO=$(cd "$HERE/../.." && pwd -P)
OUT=${QA_OUT:-$HOME/simdream-qa-$(date +%Y-%m-%d)}
SECRETS=${QA_SECRETS:-$HOME/simdream-qa-secrets}
[ -f "$SECRETS/contact.json" ] || { echo "missing $SECRETS/contact.json (see docs/modules/booking-qa-testbed.md)" >&2; exit 2; }
SECRETS=$(cd "$SECRETS" && pwd -P)
case "$SECRETS" in "$REPO"|"$REPO"/*) echo "QA_SECRETS must be outside the repo" >&2; exit 2;; esac
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd -P) # resolve ./ and .. before the check
case "$OUT" in "$REPO"|"$REPO"/*) echo "QA_OUT must be outside the repo: screenshots show the real contact" >&2; exit 2;; esac
mkdir -p "$OUT/shots" "$OUT/raw" "$OUT/snapshots"
S=$1; shift
exec docker run --rm --name "simdream-qa-$$" \
  -v "$REPO/node_modules/playwright:/work/node_modules/playwright:ro" \
  -v "$REPO/node_modules/playwright-core:/work/node_modules/playwright-core:ro" \
  -v "$HERE:/qa:ro" -v "$OUT:/out" -v "$SECRETS:/secrets:ro" -w /out \
  mcr.microsoft.com/playwright:v1.65.2-noble node "/qa/$S" "$@"
