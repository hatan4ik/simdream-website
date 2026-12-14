# Wix Headless Integration Architecture

Canonical engineering reference for the **Pure Wix Headless + SendGrid** integration (`lib/wix/`, `app/api/wix/**`, `wix.config.json`). For controlled production activation and provisioning locks, see [`cutover-runbook.md`](cutover-runbook.md).

## 1. Environment Boundary & Safety Rules

- **Writable target:** Only **SimDream-Staging** (metasite `317b0c6d-6608-499a-bb3c-b1c37650e460`, configured via public IDs in `wix.config.json`).
- **Forbidden targets:** Never write to the live Editor site (`simdream.co.il`) or the retired site (`4c5e1c7a-163c-48ce-8278-cdc42e4deed4`).
- **Secret isolation:** Only `NEXT_PUBLIC_WIX_CLIENT_ID` is public. Client secrets, API keys, webhook keys, and PayPlus credentials stay strictly server-side (Wix/GitHub secret stores). PayPlus is configured inside Wix **Accept Payments**, never in code.
- **No legacy stacks:** Supabase/Postgres, Stripe, `/admin`, and custom `/auth/*` were retired in PR #437. Back-office operations run natively in **Wix Dashboard**; transactional inquiry/refund/referral emails use **SendGrid v3**.
- **Verify against live APIs:** Source mappings do not prove Wix dashboard configuration. Confirm endpoints via `wix_mcp` docs and treat `npm run wix:smoke`, `npm run wix:readiness`, and a recorded staging checkout as separate evidence.

## 2. Responsibility Boundary & SDK Clients

| Layer | Owns |
| --- | --- |
| **SimDream Next.js frontend** | Brand/design system, 7-language UX, SEO/JSON-LD, adaptive 3-step/2-step booking UX, capacity-preserving departure presentation, zero-slot recovery, server-side input validation & throttles. |
| **Wix Headless backend** | Bookings services & shared Boeing 737 simulator resource, staff calendars, Cart V2, Wix-hosted checkout + PayPlus, Gift Cards V1, Coupons V2, Pricing Plans V2/V3, Site Members OAuth, Loyalty V1, Referral Program V1, Blog V3, Contacts V4, Wix Dashboard. |

### Public & Server Client Boundaries (`lib/wix/`)

- **Visitor client (`lib/wix/client.ts`):** Lightweight zero-SDK anonymous-visitor REST client (`POST https://www.wixapis.com/oauth2/token` `{ grantType: 'anonymous', clientId }`) with a plain-value per-isolate token cache, `authEpoch` stale-write guard, and native `AbortSignal.timeout`. Bookings, Cart V2, Blog V3, Plans V3, Gift Cards, and Redirect Sessions run over REST via `wixPost` / `fetchWithAuth`.
- **Member client (`lib/wix/member-client.ts`):** Browser-only tab-scoped (`sessionStorage`) PKCE OAuth session (`@wix/sdk` `createClient` + `OAuthStrategy` only; member profile, pricing-plan orders, and redirect sessions run over REST via `lib/wix/member-rest.ts`). Lazy-loaded via `lib/wix/member-client-config.ts` only when `hasStoredWixMemberSession()` is true or login/logout runs.
- **Server-side Managed App auth (`lib/wix/managed-app-auth.ts`):** Unified `fetchManagedWixApi()` and `fetchManagedWixJson()` (raising `WixUpstreamError` on upstream HTTP errors, PR `#659`) authenticate elevated server reads/writes (Bookings Reader V2, Loyalty V1, Gift Cards V1, Coupons V2, Contacts V4, Referral V1, Wix Data V2 `PromoAndReferralLedger`, eCom Order Payments V1) using `WIX_BOOKINGS_READ_API_KEY` where applicable or Wix Managed Hosting's built-in `WIX_CLIENT_ID`/`WIX_CLIENT_SECRET`/`WIX_CLIENT_INSTANCE_ID` OAuth2 `client_credentials` tokens with plain-value per-isolate caching (`lib/cache/ttl-cache.ts`) and `authEpoch` stale-write protection (zero cross-request Promise sharing for Cloudflare `workerd` safety).
- **Shared REST, pagination & schema primitives (PR `#659`):** `lib/wix/pagination.ts` (`paginateWixCursor` / `paginateWixOffset`), `lib/wix/schemas.ts`, `lib/wix/cart-v2-client.ts` (shared Cart V2 draft/note/violation helpers), and `lib/wix/gift-cards-v1.ts` (shared Gift Cards V1 create/disable/email/query client) consolidate low-level Wix REST transport across booking, gift card, loyalty, and blog adapters.
- **Fresh per-request stateful writes:** `createWixGiftCardCheckout()` and `createPlanCheckoutUrl()` instantiate a fresh `createWixClient()` per request so concurrent buyers never share a visitor session.

## 3. Domain Mapping & Live Availability

### Catalog & Resource Pool

- [`lib/wix/catalog.ts`](../../lib/wix/catalog.ts) maps all **10/10** `SIMULATOR_PACKAGES` IDs (including `pkg-grand-120` → `e5ba4fbc-cf00-43be-9c82-76f2d66242a8`) to fixed-duration Wix Bookings services, all sharing one native `Boeing 737 Flight Simulator` resource. Run `npm run wix:smoke` after any catalog or service change (`reconcileCatalog()` must report 0 mismatches).
- [`scripts/wix-backend-blueprint.ts`](../../scripts/wix-backend-blueprint.ts) tracks **27** core blueprint items: 10 services + 6 Pricing Plans + 7 signature Gift Card variants (`lib/catalog/gift-card-designs.ts`) + 4 gift-certificate presets (`[450, 690, 850, 1590]` ILS). Sharing non-`server-only` schema constants from [`lib/wix/promo-traceability-schema.ts`](../../lib/wix/promo-traceability-schema.ts), [`scripts/wix-provision.ts`](../../scripts/wix-provision.ts) + `scripts/wix-backend-blueprint.ts` also inspect live `PromoAndReferralLedger` (23-field admin CMS collection) and the 5 Contacts V4 custom extended fields (`Referred By`, `Wingman Code Issued`, `Wingman Status`, `Last Promo / Voucher Used`, `Last Gift Card Used`) during planning (flipping `alreadyFullyProvisioned = false` if any traceability item is missing), idempotently provision them sequentially (`--apply` or `--promo-schema-only` under full safety locks; sequential because parallel Contact field writes trigger Wix HTTP 409/400), and both are **already live-provisioned on SimDream-Staging**.
- **Native Bookings add-ons (`lib/wix/native-addons.ts`):** All **19** `FLIGHT_ADDONS` (3 cockpit/weather/guest upgrades + **16** bookable World Trio routes) are native Wix Bookings add-ons (`bookedAddOns`) attached across the **3** add-on groups on each of the five consumer services (`mission` 7/7, `trios` 7/7, `guests` 5/7 with `maxNumberOfAddOns: 3` — 19 of Wix’s hard 3-group × 7-addon = 21-slot ceiling per service, leaving 2 slots free), mirrored by 19 Wix Stores fallback products in `lib/wix/catalog.ts`. The remaining 8 World Trios on `/experiences#world-routes` remain free Included-in-60m on-request routes (`lib/data/on-request-route-index.ts`). `resolveWixBookingCheckout()` queries Time Slots V2 with `customerChoices.addOnIds` so Wix returns a slot spanning the full mission duration and prices add-ons as booking modifiers in Cart V2. The server fails closed (`503`) if Wix's added minutes disagree with `FLIGHT_ADDONS`.

### Capacity-Preserving Availability (`lib/wix/availability-adapter.ts`, `bookings-reader.ts`, `capacity-preserving-availability.ts`)

`/api/slots`, checkout preflight (`POST /api/wix/bookings/checkout`), and the Bookings Pricing provider share `getWixCapacityPreservingSlots()`:

1. Queries Time Slots V2 for one representative sellable service per duration (`30/45/60/90/120` = 5 calls, always including the exact selected service and native add-ons; backed by a 5-minute plain-value `listWixServices()` cache).
2. Runs one 48-hour (`includePreviousDay: true`) contact-free Bookings Reader V2 query (`{ 'booking.status': { $ne: 'CREATED' } }`) for real **`CONFIRMED` + `PENDING`** intervals (never inferring bookings from slot holes).
3. Partitions Wix's offered service windows around confirmed/pending bookings and steps departures by `effectiveDuration + 15m` turnaround (`30m→45m`, `45m→60m`, `60m→75m`, `90m→105m`, `120m→135m`) rather than exposing Wix's 5-minute raster.
4. Applies a narrow 5-minute short-session exception for `30m`/`45m` only when 15-minute clearance loses every slot in a tight window, enforces Sun–Tue `10:00–18:00` inclusive on `pkg-promo-45`, merges contiguous open intervals across `sellableAvailability` (so signed add-on projection never crosses Wix Blocked Time), computes continuous `maxAvailableMinutes` clamped to `dayCloseMinutes`, and preserves UTC duration across autumn DST fall-back.
5. **Fail-closed:** Any Time Slots or Bookings Reader failure returns HTTP `503` (never falls back to local timetables in production). Public `GET /api/slots` uses a plain-value 20s TTL cache (`Cache-Control: public, max-age=15, stale-while-revalidate=15`); checkout and pricing callbacks always read live Wix state.

## 4. Checkout, Subscriptions, Gift Cards & Members

- **Flight bookings (`POST /api/wix/bookings/checkout`):** Server revalidates the slot, package, and `MAX_MISSION_ADDONS = 2` cap; the browser's Wix visitor session creates the draft Booking with native `bookedAddOns`, builds Cart V2 with hydrated `customerInfo` and `buildWixConsentNote()`, optionally applies a Wix Coupon or Gift Card, and redirects to Wix Hosted Checkout. `POST /api/checkout` refuses `kind: 'booking'` with `409`. Return to `/book/success` is never proof of payment.
- **Pricing Plans (`POST /api/subscriptions/checkout`, `lib/wix/plans.ts`):** Resolves all 6 tracks (4 consumer on `/subscriptions` + 2 PRO on `/pro#pro-tracks`) via `WIX_PLAN_ID_*` / `NEXT_PUBLIC_WIX_PLAN_ID_*` or live plan scan (5m cache) and creates a `paidPlansCheckout` redirect session over REST (`POST /_api/redirects-api/v1/redirect-session`, passing `preferences.additionalQueryParameters.lang`). Falls back to Captain Dispatch if a plan is unpublished. Audit single-pool attachment with `npm run wix:check-benefit-pools` (linking plans to services is Wix Dashboard-only; the REST endpoint returns 403).
- **Gift Cards & verification (`/gifts`, `lib/wix/gift-cards.ts`, `voucher-verify-server.ts`):** `/gifts` renders the unified `ConsentBlock`; `POST /api/checkout` rejects `kind === 'booking'` with HTTP `409` before schema parsing, validates `consent` in `voucherCheckoutSchema` with `z.literal(LEGAL_DOCUMENT_VERSION)` and `z.literal(CONSENT_VERSION)` (`lib/validation.ts`, PR `#647`), and builds Cart V2 (stamping `CONSENT_VERSION` + `LEGAL_DOCUMENT_VERSION` onto Cart V2 `note` via `buildWixConsentNote()`, failing closed with HTTP `503` `CheckoutError` if the Cart V2 consent `PATCH` fails, PR `#643`/`#647`) + hosted checkout for the 7 preset Gift Card variants and 4 flight-certificate presets. `POST /api/wix/vouchers/verify` runs a read-only Gift Cards Search V1 + single indexed `$hasSome` Coupons Query V2 lookup without creating carts or bookings.
- **Site Members & Flight Deck (`/login`, `/wix/members/callback`, `GET /api/my-bookings`):** `lib/auth/request-auth.ts` validates the Bearer token against Wix Members (5s timeout; returns `401` on invalid/expired tokens and `503` via `WixMemberAuthUnavailableError` on transient 5xx/429/timeouts so `/dashboard` never logs out members on Wix hiccups). `lib/wix/member-bookings.ts` combines Bookings Reader V2 (scoped to verified `contactId`/email/`createdBy.memberId`, excluding `CREATED`) with Calendar V3 (`memberId/me`).
- **Blog V3 (`lib/wix/blog.ts`):** Filters inside the `query` envelope with `slug: { $eq }` and `language: { $eq }` (Wix rejects `$hasSome` on `slug` with HTTP 400). Rejects mismatched locales and logs a warning before falling back to local articles. See [`../ops/blog-language.md`](../ops/blog-language.md).

## 5. Bookings Pricing Provider & eCommerce Validations SPI

**Released `v5.0.0` `SimDream Birthday Pricing` Wix CLI Custom App ([`wix-apps/sim-dream-birthday-pricing/`](../../wix-apps/sim-dream-birthday-pricing/), `appId: fe55b263-4e32-49c4-8bcb-650cbf517c0c`).** Hosts **5 active extensions**: `bookingsPricingProvider` (`birthday-pricing`, enforcing the capacity-preserving schedule grid via live elevated `availabilityTimeSlots.listAvailabilityTimeSlots` + `shared/availability-slots.ts` / `shared/schedule-grid.ts` in parallel with active day bookings so Blocked Time windows and same-day post-09:00 lead time stay in strict parity with `/api/slots` and fail closed when empty — computing `openIntervals` from unfiltered `rawSlots` for `18:00` extended 45m in `PR #639`, exempting both `CONFIRMED` and `PENDING` re-prices from live availability grid and `pkg-promo-45` window gates while keeping peer `holdId` replay protection active, filtering `fetchDayActiveBookings` by `{ 'booking.status': { $in: ['CONFIRMED', 'PENDING'] } }` with fail-closed pagination on missing cursors or page-limit overflow in `PR #620`, plus `pkg-promo-45` Sun–Tue 10:00–18:00 window and strict verify-before-parse HMAC claim parsing), plan-safe `ecomValidations` (`birthday-coupon-validation`, `validateInCart: true`, enforcing Birthday, Crew Club `LOYALTY`, and `pkg-promo-45` coupon non-stacking and failing closed on transient lookup errors in `PR #654`), and 3 eCom order lifecycle `extensions.event` forwarders (`order-payment-updated`, `order-approved`, `order-canceled` → fail-loud HMAC-SHA-256 signed POSTs requiring explicit `https://` `SIMDREAM_SITE_ORIGIN` so Wix retries transient failures, pinned by `tests/unit/wix-cli-app-parity.test.ts` and handler-level `tests/unit/wix-cli-app-handlers.test.ts`; legacy Stores-only `birthday-discount-trigger` retired in PR `#602` after PR `#589`), paired with one shared `SHORT_TEXT` booking form field (`WIX_BIRTHDAY_CLAIM_FIELD_ID`, `>= 400` chars) and matching Next.js endpoints. *Release note:* Source in `wix-apps/sim-dream-birthday-pricing/` includes PR `#602` (schedule-grid/hold-replay parity), PR `#614` (live `availabilityTimeSlots` parity), PR `#620` (`PENDING` re-price exemption & `$in: ['CONFIRMED', 'PENDING']` fail-closed pagination), PR `#639` (`PENDING` `pkg-promo-45` window exemption + unfiltered `rawSlots` `openIntervals` for `18:00` extended 45m), and PR `#654` (fail-closed coupon-stacking validation on transient lookup errors) and should be republished (`wix app release`) on the next Wix CLI app release.

1. **Capacity / grid compliance (`lib/wix/booking-grid-policy.ts`):** For every new unconfirmed (`CREATED`) mapped booking, verifies `bookedEntity.slot.startDate`/`endDate` (converted to Israel wall clock, ignoring browser `timezone`) against live `getWixCapacityPreservingSlots()`. Off-grid starts are refused with HTTP `400` (`off-grid-departure`), causing Wix checkout to fail cleanly (`ERROR_CONTACTING_PRICING_PROVIDER`). Both `CONFIRMED` and `PENDING` re-prices are exempt from the live availability grid gate because Wix Bookings already holds the simulator resource for them (while peer `holdId` replay checks remain active; `PR #620`). `npm run wix:readiness` prints `Scheduling grid enforcement: provider` when configured.
2. **Tiered Birthday discount (`POST /api/wix/birthday/claim`, `lib/wix/birthday-pricing-server.ts`, `lib/wix/birthday-pricing-claim.ts`):** Issues a 10-minute HMAC-SHA-256 claim bound to keyed contact digests (`email` + `0`/`972` `phone` via `birthday-claim-identity.ts`; no DOB stored in the field; claim verification verifies HMAC signatures before parsing payloads and has no unsigned base64 fallback, PR `#654`). `calculate-price` re-enforces eligibility and caps (**10% on 60m**, **15% on 90m/120m**; bare 30m/45m, PRO, Fear of Flying, and subscription redemptions excluded; mismatched contacts receive standard price). Throttled at `10/10m` per IP (`60/10m` shared) and `5/hr` per email; browser reuses claims in memory for 5 minutes.
3. **Crew Club Loyalty claims (`POST /api/wix/loyalty/claim`, `promoKind: 'loyalty'`):** Gated fail-closed behind `WIX_LOYALTY_ENABLED=true`. Places an atomic Wix Loyalty V1 `adjust-points` hold and mints a fixed-shekel cash offset (`10 pts = ₪1`, min `250 pts = ₪25`, capped at `Math.min(30% peak / 50% off-peak, ₪300)`) or Burn Path #3 add-on-bound Cockpit Perk (`extra_jumpseat` 450 pts, `offpeak_plus_30m` 900 pts, `offpeak_module` 1,100 pts; verified against `bookedAddOns` and off-peak Sun–Tue `10:00–18:00`). Inside `calculate-price` (both Next.js and Wix CLI), `isLoyaltyHoldUsedByOtherBooking()` checks `CONFIRMED`/`PENDING` peers only (never blocking retries on unpaid `CREATED` drafts) so one hold cannot be replayed across two paid bookings. Full loyalty & referral architecture: [`../specs/loyalty.md`](../specs/loyalty.md).
4. **Non-stacking Validations SPI (`POST /api/wix/ecom-validations/v1/get-violations`):** RS256-verified Custom App SPI (`lib/wix/birthday-coupon-validation.ts`) that inspects Bookings Reader V2 `additionalFields` and cart items to block stacking promo coupons with Birthday claims, Crew Club `LOYALTY` holds, or Daytime Promo 45m (`pkg-promo-45`) at Wix Hosted Checkout (failing closed on transient lookup errors in PR `#654`; native Gift Cards remain allowed as tender).

### Pricing Provider & Webhook Environment Variables (Server-Only)

| Variable | Purpose |
| --- | --- |
| `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED` | Literal `true` once Custom App & secrets are configured. |
| `WIX_BIRTHDAY_CLAIM_FIELD_ID` | Shared `SHORT_TEXT` Bookings form-field GUID (`>= 400` chars). |
| `WIX_BIRTHDAY_CLAIM_SECRET` | `>= 32`-byte HMAC secret signing 10-minute birthday/loyalty claims and CLI app order-event webhook forwards (`lib/wix/loyalty-webhooks.ts`, read independently of `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED`). |
| `WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID` | Custom App ID (RS256 audience; default for loyalty webhooks unless `WIX_LOYALTY_WEBHOOK_APP_ID` overrides). |
| `WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY` | Custom App PEM public key (RS256 verifier; default for loyalty webhooks unless `WIX_LOYALTY_WEBHOOK_PUBLIC_KEY` overrides). |

**Rollback:** Set `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED=false`, disable the Custom App extension on staging, redeploy, and verify `/api/offers/capabilities` reports `wixBirthdayPricingProviderEnabled: false`.

## 6. Outbound Deadlines, Throttles & Worker Bundle Budget

### Outbound Deadlines (`lib/http/timeouts.ts`)

- **5 s (`AUTH_READ_TIMEOUT_MS`):** Member Bearer token verification.
- **8 s (`UPSTREAM_READ_TIMEOUT_MS`):** Single Wix catalog/slot/plan/blog/gift-card/voucher reads, gift-card prefill PATCH, and Google API reads (`wixPost` wraps both REST and OAuth token fetches; timeouts become 504 `WixApiError`).
- **20 s (`AVAILABILITY_TOTAL_TIMEOUT_MS`):** Multi-page pagination loops (`bookings.ts`, `bookings-reader.ts`, `voucher-verify-server.ts`, `blog.ts`); missing cursors or page-limit overflow fail closed with `502`.
- **No timeout on mutating writes:** Booking/Cart creation, loyalty point adjustments, and coupon/gift-card minting carry no client abort timeout to avoid orphan state.
- **Stream cleanup:** Server fetch helpers call `cancelResponseBody()` on unused responses to prevent Cloudflare Worker stream leaks.

### Rate Limits (`lib/security/throttle.ts`, `lib/security/rate-limit.ts`)

Isolated per-scope, bounded per-isolate fixed-window maps (`64` max scopes × `2,000` buckets/scope; unconfigured prod collapses `rateLimitClientAddress()` to `'unknown-client'` and widens to shared ceilings; refused calls return `429` + `Retry-After` + `Cache-Control: no-store`):

| Scope / Endpoint | Per-IP Limit | Shared (`unknown-client`) |
| --- | --- | --- |
| `POST /api/wix/bookings/checkout` | `30 / 10m` | `240 / 10m` |
| `POST`/`GET /api/subscriptions/checkout` | `10 / 10m` | `60 / 10m` |
| `POST /api/checkout` (Gift Cards) | `10 / 10m` | `60 / 10m` |
| `POST /api/wix/vouchers/verify` | `20 / 10m` | `120 / 10m` |
| `POST /api/loyalty/guest-benefits` | `12 / 10m` | `90 / 10m` |
| `GET /api/loyalty/{account,referral}` | `30 / 10m` | `240 / 10m` |
| `POST /api/loyalty/convert-{coupon,gift-card}` & `/api/wix/loyalty/claim` | `10 / 10m` | `60 / 10m` |
| `POST /api/loyalty/referral/claim` | `10 / 10m` | `40 / 10m` |
| `/api/wix/loyalty/{reconcile-holds,referrals/settle,health}` | `15 / 10m` | `120 / 10m` |
| `GET /api/slots` (Wix mode) | `25 / 1m` burst + `120 / 10m` | `120 / 1m` + `600 / 10m` |
| `GET /api/my-bookings` | `30 / 10m` | `240 / 10m` |

### Cloudflare Worker Bundle Budget (`14.00 MiB`, never overridden)

- `npm run wix:build` compiles via `@opennextjs/cloudflare` (`^1.20.20`) + Wrangler, strips source maps, converts `\uXXXX` escapes back to UTF-8 (`scripts/wix-worker-charset.mjs`), verifies the middleware cookie-parser bundle (`scripts/wix-worker-guards.mjs`), and enforces the `14.00 MiB` ceiling (`scripts/prepare-wix-worker.mjs`, **`7.27 MiB` UTF-8** down from `8.07 MiB` after PR `#658`).
- **Server-only Hebrew rule & namespace JSON splits (`tests/unit/worker-bundle-rules.test.ts`):** Because SSR renders Hebrew by default, large non-Hebrew copy modules (e.g. `lib/legal/content/*`) live in `*Intl` modules imported strictly via `next/dynamic(() => import(...), { ssr: false })` inside Client Components, and **19** heavy 7-language namespaces (**133** generated JSON bundles in `public/data/i18n/ns/<ns>/<lang>.json`, registered in `lib/i18n/namespace-registry.ts` and loaded via `getServerNamespaceCopy` / `lib/i18n/use-namespace-copy.ts`, expanded `10 → 19` in PR `#658`) ship as per-locale JSON. Never import `lib/i18n/translations.ts` values from Server Components or `lib/seo/*`. Keep `serverExternalPackages: ['zod']` in `next.config.mjs` and large JSON corpora under `public/data/` loaded via `lib/data/static-json-loader.ts`.
