#!/usr/bin/env bash
set -euo pipefail

# Shared post-deploy smoke verification for Wix Headless previews, releases, and rollbacks.
# Single source of truth used by ci.yml (wix-preview) and wix-release.yml (release & rollback).
SITE_URL="${1:-${SITE_URL:-}}"
if [ -z "$SITE_URL" ]; then
  echo "Usage: $0 <site-url> (or set SITE_URL)" >&2
  exit 1
fi
SITE_URL="${SITE_URL%/}"

echo "Running Wix deploy smoke checks against ${SITE_URL}..."

# 1. Core public routes — tolerate up to 150s of Wix route-mapping propagation after upload.
for path in / /book /gifts; do
  curl --fail --location --retry 30 --retry-delay 5 --retry-all-errors --silent --show-error \
    "${SITE_URL}${path}" > /dev/null
done

# 2. Request carrying cookies exercises the middleware cookie parser (catches HTTP 500 regressions).
curl --fail --location --retry 30 --retry-delay 5 --retry-all-errors --silent --show-error \
  -H 'Cookie: simdream_smoke=1; _wixAB3=1' "${SITE_URL}/" > /dev/null

# 3. Translated blog article must serve its own language & canonical (catches silent Hebrew fallback).
article_tmp="$(mktemp)"
slots_tmp="$(mktemp)"
sub_tmp="$(mktemp)"
cap_tmp="$(mktemp)"
trap 'rm -f "$article_tmp" "$slots_tmp" "$sub_tmp" "$cap_tmp"' EXIT

curl --fail --location --retry 30 --retry-delay 5 --retry-all-errors --silent --show-error \
  -H 'Cookie: simdream_smoke=1' "${SITE_URL}/post/en/does-autopilot-land-alone" > "$article_tmp"
grep -q 'rel="canonical" href="[^"]*/post/en/does-autopilot-land-alone"' "$article_tmp" || {
  echo 'The English article fell back to Hebrew (canonical is not its own).' >&2
  exit 1
}

# 4. Live Wix booking slots across upcoming days (catches Bookings Reader auth/filter regressions
#    without false-failing on a single sold-out day).
slots_ok=false
for offset in 2 3 4; do
  smoke_date="$(date -u -d "+${offset} days" +%Y-%m-%d 2>/dev/null || date -u -v+"${offset}"d +%Y-%m-%d)"
  curl --fail --location --retry 10 --retry-delay 3 --retry-all-errors --silent --show-error \
    "${SITE_URL}/api/slots?date=${smoke_date}&packageId=pkg-captain-60" > "$slots_tmp"
  if grep -q '"startTime"' "$slots_tmp"; then
    slots_ok=true
    break
  fi
done
test "$slots_ok" = true || {
  echo 'Live /api/slots returned no bookable departures across the next 3 checked days.' >&2
  exit 1
}

# 5. Same-origin POST through TLS-terminated proxy + Wix Pricing Plans resolution.
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
sub_payload="$(node -e '
  const fs = require("node:fs");
  const src = fs.readFileSync(process.argv[1], "utf8");
  const read = (k) => src.match(new RegExp(k + "\\s*=\\s*[\x27\"]([^\x27\"]+)[\x27\"]"))?.[1];
  const legalDocumentVersion = read("LEGAL_DOCUMENT_VERSION");
  const consentVersion = read("CONSENT_VERSION");
  if (!legalDocumentVersion || !consentVersion) process.exit(1);
  process.stdout.write(JSON.stringify({ planId: "pro-interview-3x90", language: "en", consentAccepted: true, legalDocumentVersion, consentVersion }));
' "${script_dir}/../lib/legal/versions.ts")"
curl --fail --retry 10 --retry-delay 3 --retry-all-errors --silent --show-error \
  -X POST -H 'Content-Type: application/json' -H "Origin: ${SITE_URL}" -H 'Sec-Fetch-Site: same-origin' \
  -d "$sub_payload" "${SITE_URL}/api/subscriptions/checkout" > "$sub_tmp"
grep -q '"wixConnected":true' "$sub_tmp" || {
  echo 'Live same-origin POST /api/subscriptions/checkout failed to resolve Wix plan.' >&2
  exit 1
}

# 6. Offers capability discovery endpoint (catches misconfigured pricing/loyalty flags on deploy/rollback).
cap_status="$(curl --fail --location --retry 10 --retry-delay 3 --retry-all-errors --silent --show-error \
  -o "$cap_tmp" -w '%{http_code}' "${SITE_URL}/api/offers/capabilities")"
test "$cap_status" -eq 200 || {
  echo "Live GET /api/offers/capabilities returned HTTP ${cap_status} (expected 200)." >&2
  exit 1
}
node -e '
  const fs = require("node:fs");
  const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  if (
    typeof data !== "object" ||
    data === null ||
    typeof data.birthdayDiscountEnforceable !== "boolean" ||
    typeof data.wixBirthdayPricingProviderEnabled !== "boolean" ||
    typeof data.wixLoyaltyEnabled !== "boolean"
  ) {
    process.exit(1);
  }
' "$cap_tmp" || {
  echo 'Live GET /api/offers/capabilities returned invalid capability JSON.' >&2
  exit 1
}

echo "All Wix deploy smoke checks passed for ${SITE_URL}."
