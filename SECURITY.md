# Security Policy

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability, exposed credential, or customer-data concern. Report it privately to `desk@simdream.co.il` with the subject `SimDream security report`. Include a reproducible description, affected URL or file path, and impact; never include a live customer record or credential in the report.

We acknowledge reports within two business days, triage severity promptly, and coordinate a fix before public disclosure. We welcome good-faith reports and ask researchers not to access customer data, alter bookings, place orders, or degrade availability.

## Credential response

If a credential reaches Git history, a public issue, an action log, or any other public surface:

1. Revoke or rotate it at the issuing provider immediately.
2. Confirm server and GitHub Environment replacement values without printing them.
3. Review secret-scanning alerts and dependent integrations.
4. Remove the value from the current branch and consider history rewriting only after rotation.

## Preventive controls

- `.env*`, certificate/key material, local npm credentials and common service-account files are ignored; `.env.example` remains the safe, value-free template.
- Vitest scans all committable files and the production client bundle for server-only names and credential-shaped values.
- Gitleaks runs event-scope scans on pull requests, `main` pushes, and non-`fast_path` manual `workflow_dispatch` runs (including the Wix Headless API-key shape), while [`.github/workflows/codeql.yml`](.github/workflows/codeql.yml) (`full_history_secret_audit=true`) owns manual full-history audits.
- GitHub Secret Scanning and Push Protection are enabled.
- Dependabot alerts/security updates, monthly grouped dependency updates via `.github/dependabot.yml`, and CodeQL (uploading SARIF + database to GitHub Code Scanning with `upload: always` on the public repository, falling back to local SARIF `upload: never` and fail-closed `errors == 0` only when private) continuously review dependencies and application code.
- Release credentials exist only as GitHub Environment secrets. They must never be placed in source, dotenv templates, Wix configuration, browser code, or workflow output.

## Client address for rate limiting

The limits that count attempts per client (`/api/contact`, `/api/ground-school/inquiries`, `/api/workshops`, `/api/refund-requests`, `/api/checkout` Wix Gift Cards, `/api/wix/bookings/checkout`, `/api/subscriptions/checkout`, `/api/wix/vouchers/verify`, `/api/wix/birthday/claim`, `/api/my-bookings`, `/api/reviews`, Wix-mode `/api/slots`, and the 10 IP-rate-limited Crew Club loyalty routes — out of 12 total under `/api/loyalty/*` [6] and `/api/wix/loyalty/*` [6], across 8 loyalty scopes in `lib/wix/checkout-start-throttle.ts`, while the 2 webhooks `order-paid` and `order-reversed` are signature-verified without IP throttling) key on the address `rateLimitClientAddress()` (`lib/security/rate-limit.ts`) resolves through `resolveClientAddress()` (`lib/security/client-address.ts`). The address is hashed together with the limit's scope before it is stored in memory, and it is never logged.

**Trust model.** A forwarding header is a claim made by whoever sent the request. It names the client only when the edge in front of the application overwrites it, or appends to it, on every request, and the application cannot tell on its own which headers its edge controls. The deployer therefore names that header, and the server reads exactly one header, never "the first one that happens to be present":

1. `RATE_LIMIT_CLIENT_IP_HEADER`, when it is one of `cf-connecting-ip`, `x-vercel-forwarded-for`, `x-real-ip` or `x-forwarded-for` (letter case and surrounding spaces are ignored; any other value counts as unset).
2. Unset: `x-vercel-forwarded-for` when `VERCEL=1`, otherwise `x-forwarded-for`.

Every other forwarding header on the request is ignored, also when the chosen one is missing.

- `x-forwarded-for` is a list that each proxy appends to, so only its right end can be trusted: the address used is the entry `RATE_LIMIT_TRUSTED_PROXY_HOPS` places from the right (an integer from 1 to 5; default 1, the rightmost entry, which the nearest proxy appended). A list with fewer entries than that did not pass through the trusted proxies and resolves to `unknown-client`. The other three headers carry one address and are read whole, never split.
- A value that is not 3 to 64 hex digits, dots and colons (a host name, a bracketed address, a list in a single-value header) resolves to `unknown-client`. Those requests share one bucket per limit. The Wix checkout/read throttles (`lib/wix/checkout-start-throttle.ts`), the birthday-claim throttle (`lib/wix/birthday-claim-throttle.ts`), public inquiry throttles (`lib/security/public-inquiry-throttle.ts`), refund-request IP rules (`lib/refund/refund-request-guard.ts`), and member bookings reads (`app/api/my-bookings/route.ts`) widen to shared ceilings via `shouldUseSharedRateLimit()` (`lib/security/client-address.ts`) for `unknown-client` and for production deployments where `RATE_LIMIT_CLIENT_IP_HEADER` is unset (outside Vercel), preventing one shared edge address from shutting out legitimate visitors at the first per-IP limit; the shared bucket can still be exhausted until its window ends.
- Both variables are read on every request, because the OpenNext Worker copies its bindings into `process.env` only when it serves its first request.

**Set `RATE_LIMIT_CLIENT_IP_HEADER` to the header your edge overwrites.** What each vendor documents (read 2026-11-15):

| Edge in front of the application | Setting | Source |
| --- | --- | --- |
| Vercel | nothing: `VERCEL=1` selects `x-vercel-forwarded-for` | [Vercel request headers](https://vercel.com/docs/headers/request-headers): `x-forwarded-for` is "the public IP address of the client"; "we currently overwrite the `X-Forwarded-For` header and do not forward external IPs. This restriction is in place to prevent IP spoofing." `x-vercel-forwarded-for` "is identical to the `x-forwarded-for` header. However, `x-forwarded-for` could be overwritten if you're using a proxy on top of Vercel." [System environment variables](https://vercel.com/docs/environment-variables/system-environment-variables): `VERCEL=1` is available at build and runtime once system environment variables are exposed to deployments. |
| A Cloudflare-proxied origin, or a Worker on a Cloudflare zone | `cf-connecting-ip` | [Cloudflare HTTP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/): "`CF-Connecting-IP` provides the client IP address connecting to Cloudflare to the origin web server"; "When no Worker subrequest is triggered, `cf-connecting-ip` reflects the client's IP address and the `x-real-ip` header is stripped." Cloudflare appends to an existing `X-Forwarded-For` and recommends `CF-Connecting-IP` instead. |
| A reverse proxy or load balancer that appends to `X-Forwarded-For` | `x-forwarded-for`; with N appending proxies, `RATE_LIMIT_TRUSTED_PROXY_HOPS=N` | that proxy's documentation |
| A proxy that sets `X-Real-IP` to the connecting address, replacing any copy the client sent | `x-real-ip` | that proxy's configuration |
| No proxy (`next start` facing the internet) | not supported | Next's server fills in `x-forwarded-for` from the socket only when the request has none (`req.headers['x-forwarded-for'] ??= …` in `next/dist/server/base-server.js`), so a direct caller writes the whole header. Put a proxy in front. |

Getting it wrong has two failure modes. A header the edge does not overwrite, or a hop count that is too high, lets the client choose its own address and rotate past every limit. A hop count that is too low picks an inner proxy's address, so every visitor shares one bucket and legitimate traffic is throttled; a header the edge never sends turns every request into `unknown-client`, with the same effect.

**Finding the header on a host.** When the edge is not one of the documented cases above (the Wix-hosted Worker is not: Wix documents no client-address header), observe it instead of guessing. `GET /api/diagnostics/client-address` is closed (404, empty body) unless `CLIENT_ADDRESS_DIAGNOSTIC_UNTIL` holds a UTC instant at most 48 hours ahead, for example `2026-11-28T12:00:00Z`; it closes by itself when that instant passes, and a later date does not open it. It never returns a header value.

1. **Open it.** Set `CLIENT_ADDRESS_DIAGNOSTIC_UNTIL` to an instant an hour or two ahead (on the Wix site: `wix env set --key CLIENT_ADDRESS_DIAGNOSTIC_UNTIL --value <instant>`). That the route starts answering also shows the variable reaches the running application.
2. **Plain request.** Send your own public address in `x-diagnostic-expect`. Pin the address family (`curl -4` or `curl -6`), because the comparison is textual. Note, for each header, `present`, `matchesExpected` and `expectedEntryFromRight`. `present` alone proves nothing: Next's server writes `x-forwarded-for` itself when a request has none.

   ```bash
   HOST=https://<the host under test>; ME=<your public address>
   curl -4 -s -H "x-diagnostic-expect: $ME" "$HOST/api/diagnostics/client-address"
   ```
3. **Forged request.** Repeat it while writing one false address into every forwarding header at once, and name that address in `x-diagnostic-spoof`. Two details decide whether the test means anything:
   - The false address must be **public and routable** and not yours (`8.8.8.8` will do). An edge that picks the first public entry skips a private or documentation address such as `10.0.0.1` or `192.0.2.1`, and would look safe while a routable forgery gets through.
   - Forge **all** headers together. An edge that fills one header from another (for example `x-real-ip` from the left end of `x-forwarded-for`) looks safe when only the first is forged.

   ```bash
   FAKE=8.8.8.8
   forged() { curl -4 -s -H "x-diagnostic-expect: $ME" -H "x-diagnostic-spoof: $FAKE" "$@" "$HOST/api/diagnostics/client-address"; }
   H=(-H "cf-connecting-ip: $FAKE" -H "x-vercel-forwarded-for: $FAKE" -H "x-real-ip: $FAKE" -H "x-forwarded-for: $FAKE" -H "true-client-ip: $FAKE" -H "forwarded: for=$FAKE")
   forged "${H[@]}"            # each header once
   forged "${H[@]}" "${H[@]}"  # each header twice: an edge may clean only the first line of a repeated header
   ```
4. **Read the result.** Judge the plain answer and both forged answers together.
   - A single-address header is trustworthy only if, in both forged answers, `entries` is 1, `matchesExpected` is still true and `spoofEntryFromRight` is null.
   - `x-forwarded-for` is usable only if `expectedEntryFromRight` is the same number in all three answers and `spoofEntryFromRight` is larger than it in both forged ones (the false entry stayed to the left). That number is the `RATE_LIMIT_TRUSTED_PROXY_HOPS` to set. An edge that replaces the header outright reports `spoofEntryFromRight: null` and fails this rule; that is a safe refusal, and a single-address header is then the one to look at.
   - Prefer a single-address header when one passes: a hop count is right only while every path to the application appends the same number of entries, which one observation cannot prove.
   - The result holds for the hostname you tested. Repeat it for each public hostname that reaches the application. The six headers above are the common ones, not all that exist; an edge that derives the address from another header (`x-client-ip`, `x-original-forwarded-for` and the like) is caught only if you forge that one too.
5. **Set and confirm.** Set `RATE_LIMIT_CLIENT_IP_HEADER` (and the hop count if needed), then send both forged requests again: each answer must show `configured: true`, `resolvedMatchesExpected: true` and `resolvedIsSpoof: false`. Do not keep the setting if it does not.
6. **Close it.** Let the instant pass or remove the variable. While open, anyone can read which header the application uses and test their own requests against it without meeting a limiter; that is why it is short-lived.

## Edge controls on the Wix-hosted Worker

**What `wrangler.jsonc` configures, and what it does not.** It names the worker (`simdream-wix-hosted-frontend`), its entry point (`.open-next/worker.js`), the compatibility date, the `nodejs_compat` and `global_fetch_strictly_public` flags, and the `ASSETS` binding for the static files in `.open-next/assets`. It declares no `vars`, secrets, KV, R2, D1, Durable Object or service bindings, routes, custom domains, environments, WAF or rate-limit rules; `tests/unit/wix-worker-build.test.ts` pins its top-level keys. It serves the OpenNext build, local Wix previews (`npx @wix/cli preview`), and the `wrangler deploy --dry-run --outdir .wix-worker` step of `npm run wix:build`, which bundles without uploading; the Wix CLI then releases `.wix-worker` and `.open-next/assets` (`wix.config.json`). Nothing in this repository deploys to a Cloudflare account.

**Owned by Wix hosting, and not provable from this repository:** which routes and hostnames reach the worker, TLS, WAF, bot and DDoS protection, edge rate limiting, request size and time limits, request logging, and which client-address header reaches the worker and whether a copy the visitor sent is overwritten. Wix's [supported-frameworks page](https://dev.wix.com/docs/go-headless/wix-managed-headless/about-supported-frameworks) says only that a non-Astro project's server code must target "the Cloudflare Workers runtime" and runs on "Wix infrastructure" with a global CDN; it documents no request headers. This repository records three ways in which Wix's runner differs from Cloudflare's Workers runtime: it calls the worker without the third `ExecutionContext` argument (`scripts/prepare-wix-worker.mjs`), it has no `cloudflare:workers` module (`scripts/prepare-opennext-for-wix.mjs`), and its TLS-terminating edge forwards public HTTPS requests to the Worker over internal `http://` without `X-Forwarded-Proto: https` (so `lib/security/same-origin.ts` treats `https://<hostname>` as a valid same-origin counterpart of a standard-port internal `http://<hostname>` request, while strictly forbidding HTTPS-to-HTTP downgrades and cross-host origins). Cloudflare's guarantee for `cf-connecting-ip` therefore cannot be assumed there, and the repository's build (`open-next.config.ts` and those two scripts) sets no marker the server could read to know it runs in that worker; a marker would not say which header Wix overwrites anyway. So there is no Worker default: in production with `RATE_LIMIT_CLIENT_IP_HEADER` unset (outside Vercel), `rateLimitClientAddress()` collapses every request directly to `'unknown-client'` (sharing the wider shared ceilings) so rotating a spoofed `x-forwarded-for` header cannot create fresh buckets. On **SimDream-Staging**, `cf-connecting-ip` has been empirically verified and configured via `wix env set` (re-verify on `simdream.co.il` at custom-domain cutover using the diagnostic route above).

**Every abuse control needed for correctness therefore lives in application code:**

- Isolated per-scope, bounded per-isolate fixed-window attempt counters (`64` max scopes × `2,000` max buckets per scope, so high-cardinality public read bursts cannot evict security-critical scopes): `lib/security/rate-limit.ts` (`consumeRateLimit()`), keyed by `lib/security/client-address.ts` and `lib/security/fixed-window-limiter.ts`.
- Dispatch inquiries (`POST /api/contact`), Ground School enrollment requests (`POST /api/ground-school/inquiries`), and corporate workshop inquiries (`POST /api/workshops`): 5 per hour per client (30/hr shared `unknown-client` ceiling via `consumeRateLimit()`), JSON only with explicit byte caps (`8 KiB` / `16 KiB`), same-origin enforcement (`lib/security/same-origin.ts`), and silent honeypot absorption (`lib/security/honeypot.ts`, `components/ui/HoneypotField.tsx`), via `lib/security/public-inquiry-throttle.ts`.
- Read-only Wix Gift Card & Coupon checks (`POST /api/wix/vouchers/verify`): `4 KiB` body cap, same-origin check, 20 per 10 minutes per client IP and 20 per 10 minutes per client+code (`${client}:${normalizedCode}`, 120/10m shared, scope `wix-voucher-verify-code`), masking bearer Gift Card codes.
- Refund requests (`POST /api/refund-requests`): `16 KiB` body cap, same-origin check, honeypot rejected with HTTP 400 via schema validation, unverified public submissions return `acknowledged: false` (never emailing caller-supplied addresses), concurrent pending retries return HTTP `409` + `Retry-After: 5` (`RefundInProgressError`), and per-client/per-email limits fail closed with HTTP `503` on limiter errors (`lib/refund/refund-request-guard.ts`).
- Signed Wix Custom App SPI endpoints (`POST /api/wix/birthday-pricing/v1/calculate-price` and `POST /api/wix/ecom-validations/v1/get-violations`): each caps its signed JWT envelope at `64 KiB` via `readTextBody()` and executes only after verifying the RS256-signed Custom App JWT from Wix (`lib/wix/birthday-pricing-provider-auth.ts`, `lib/wix/birthday-coupon-validation.ts`).
- Crew Club order webhooks (`POST /api/wix/loyalty/webhooks/order-paid` and `POST /api/wix/loyalty/webhooks/order-reversed`): each caps payloads at `64 KiB` via `readTextBody()` and verifies either HMAC-SHA-256 CLI forwards from `wix-apps/sim-dream-birthday-pricing/` (`X-SimDream-Webhook-Signature` + `X-SimDream-Webhook-Timestamp` ±5-minute replay guard using `WIX_BIRTHDAY_CLAIM_SECRET`, read independently of `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED`) or RS256-signed Wix Webhooks V2 JWTs (`lib/wix/loyalty-webhooks.ts`).
- Birthday pricing claims (`POST /api/wix/birthday/claim`): bound to the pilot's email and phone, `8 KiB` body cap, 10 per 10 minutes per client (60 shared `unknown-client` ceiling via `consumeRateLimit()`) and 5 per hour per email (`lib/wix/birthday-claim-throttle.ts`, `lib/wix/birthday-claim-identity.ts`; see [docs/wix/architecture.md](docs/wix/architecture.md#5-bookings-pricing-provider--ecommerce-validations-spi)).
- Wix checkout, member, reviews, loyalty, availability, and API fallback guards (`lib/wix/checkout-start-throttle.ts`, `app/api/my-bookings/route.ts`, `app/api/reviews/route.ts`, `app/api/[...slug]/route.ts`, `proxy.ts`): `POST /api/wix/bookings/checkout` 30/10m (240 shared), `/api/subscriptions/checkout` 10/10m (60 shared), Wix Gift Card `POST /api/checkout` 10/10m (60 shared), `GET /api/my-bookings` 30/10m (240 shared, `Cache-Control: private, no-store`; `WixMemberAuthUnavailableError` returns `503` on transient Wix 5xx/429/timeout vs `401` only on malformed tokens or Wix `401`/`403`), `GET /api/reviews` (`reviews-ip`) 60/1m (300/1m shared), Wix-mode `GET /api/slots` 25/1m burst (120/1m shared) + 120/10m (600 shared), and the 8 Crew Club loyalty scopes in `lib/wix/checkout-start-throttle.ts` covering the 10 IP-rate-limited routes across `/api/loyalty/*` (6) and `/api/wix/loyalty/*` (4 of 6; the 2 order webhooks `order-paid` / `order-reversed` are signature-verified without IP throttling — full table in [`docs/wix/architecture.md`](docs/wix/architecture.md#rate-limits-libwixcheckout-start-throttlets-libsecurityrate-limitts)). Unknown `/api/*` paths (`app/api/[...slug]/route.ts`) and `/<lang>/api/*` (`proxy.ts`) return HTTP `404` JSON with `Cache-Control: no-store`. A throttled API caller gets `429` with `Retry-After`; a throttled page navigation to `/api/subscriptions/checkout` lands on `/contact`.

Because rate limiting runs in bounded per-isolate memory on Cloudflare/Wix Workers, counters apply per Worker isolate rather than globally across concurrent isolates.

**Owner checklist. None of this is verified from this repository;** confirm each item in the Wix hosting settings or with Wix support:

- [x] Which header carries the visitor's address to the worker, and whether Wix overwrites (rather than appends to or passes on) a copy the visitor sent. Empirically verified on `*.wix-site-host.com` via `/api/diagnostics/client-address` (2026-12-11): `cf-connecting-ip` is single-entry (`entries: 1`, `matchesExpected: true`, `spoofEntryFromRight: null`; forged `cf-connecting-ip` blocked with HTTP 403 at Cloudflare's edge, while `x-forwarded-for` carries 3 hops and `x-vercel-forwarded-for` is spoofable). Set `RATE_LIMIT_CLIENT_IP_HEADER=cf-connecting-ip` via `wix env set` and closed `CLIENT_ADDRESS_DIAGNOSTIC_UNTIL`; re-verify on `simdream.co.il` at custom-domain cutover.
- [ ] That the worker is reachable only through Wix's edge, on the custom domain and on the `*.wix-site-host.com` hosts alike.
- [ ] Which WAF, bot, DDoS and edge rate-limit protections apply to the site and to `/api/*`, and whether they can be configured.
- [ ] The request body size and duration limits at the edge.
- [ ] Whether Wix logs request headers or visitor addresses, and for how long.
- [ ] That the site's environment variables (Wix OAuth/API secrets, SendGrid, Google Places, birthday-claim secret) are stored as secrets and never served to the browser.

## Wix member sign-in data in the browser

The Wix member client is a public OAuth client: it has no secret, and the browser runs the whole sign-in. Two things are kept in `sessionStorage`, which is scoped to one tab and one origin and is emptied when the tab closes:

- **The sign-in hand-over** (`generateOAuthData`: the PKCE code verifier and challenge, the `state` value, the redirect address and the page to return to). `lib/auth/auth-context.tsx` stores it just before the redirect to Wix, because the redirect discards everything held in memory, and `app/wix/members/callback/page.tsx` delegates the code exchange and safe-redirect validation (`completeWixMemberCallback` and `safeWixCallbackReturnPath`) to `lib/wix/member-callback-return.ts`, which needs the same values to exchange the returned code. The callback removes it once the exchange succeeds. After a failed exchange it stays until the tab closes or the next sign-in overwrites it. During sign-out, `logout()` returns early only when neither `hasStoredWixMemberSession()` nor an active `user` is set; otherwise it registers a `pagehide` token wipe (`clearStoredWixTokens()`), races `client.auth.logout()` against a 3 s timeout, and unconditionally runs `clearWixMemberSession()` + `notifyWixMemberSessionChanged()` in `finally`.
- **The member's access and refresh tokens** (`lib/wix/member-client.ts`), so a reload keeps the session.

What protects them: the application itself writes neither of them to `localStorage` or to a cookie, so they do not survive the tab or travel with requests; the nonce-based Content Security Policy with `strict-dynamic` (`proxy.ts`) refuses scripts the page did not load itself. What does not: a script that does run in the page can read tab storage, and could equally act as the member while the page is open.

One thing does outlive the tab, and it is the Wix SDK's doing. After a successful sign-in the callback calls `client.auth.sessions.syncToWixPages({ force: true })`, so that Wix-hosted pages such as the checkout recognise the member. The SDK (`@wix/sdk`, `auth/pre-warm-cookie.js`) writes a timestamp, `wixRedirectSessionLastPreWarm`, to `localStorage` (not a secret) and loads a Wix redirect-session address in a hidden frame so that Wix sets its own session cookie on its own domain. Whether that frame loads on this site is not verified: the policy's `frame-src` lists only Google hosts, which would refuse it, and the callback ignores a failure there by design.

Code scanning reports the hand-over as `js/clear-text-storage-of-sensitive-data` (alert 2). It is the flow Wix documents for a browser client, so the finding is accepted, not fixed. Keeping the refresh token on the server behind an `HttpOnly` cookie would remove it from page scripts; that is a change to how members sign in and stay signed in, and is listed under Open Items in [`docs/adr/README.md`](docs/adr/README.md#open-items).
