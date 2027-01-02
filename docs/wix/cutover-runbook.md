# Wix Headless Cutover Runbook (SimDream-Staging → Production)

This runbook governs promoting the live **Pure Wix Headless** (native Wix Email Transmission V1 + SendGrid fallback) SimDream frontend and backend blueprint from **SimDream-Staging** (`317b0c6d-6608-499a-bb3c-b1c37650e460`) to the **Production Wix Headless** target. Legacy Supabase persistence, Stripe Checkout/webhooks, `/admin` routes, local `SD-VOUCH-*` voucher ledgers, and shadow reads were retired in PR #437.

Wix Bookings is the sole calendar authority: `/api/slots` evaluates raw package-specific Time Slots V2 against direct `CONFIRMED` and `PENDING` (`$ne: 'CREATED'`) Bookings Reader V2 intervals (never inferring bookings from availability holes) and steps departures by `effectiveDuration + 15m` inside each free Wix window (with a 5-minute short-session clearance for 30m/45m only when 15m leaves zero slots); the browser revalidates and creates the Wix booking before hosted checkout. A failed Wix capacity read fails closed (HTTP 503) rather than falling back to a local timetable.

## 1. Safety boundary

- Keep the SimDream React/Next.js product, scheduling, seven-language UX (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`), and guest-first experience.
- Use Wix native Bookings, Members, Pricing Plans, Gift Cards, Coupons, dashboard operations, hosted checkout, and PayPlus configuration.
- Never put a Wix client secret, API key, PayPlus credential, or privileged Wix token in the browser, repository, `.env.example`, or application logs.
- A guest must always be able to start a one-off booking without registration. Member identity (`GET /api/my-bookings`) grants access only to the verified member's own orders via Wix Bookings Reader V2 + Calendar V3 (`memberId/me`); it never exposes purchases by an unauthenticated email lookup.
- A browser return from Wix checkout is not confirmation. Payment and reservation authority stays with Wix and its configured payment provider.
- `WIX_AVAILABILITY_ADAPTER_ENABLED=true` keeps Wix Bookings as the sole calendar authority across `/api/slots`, checkout preflight (`/api/wix/bookings/checkout`), and the live Bookings Pricing Provider (`POST /api/wix/birthday-pricing/v1/calculate-price`). Member subscription redemption (`lib/wix/subscription-redemption.ts`) resolves one live Wix slot and opens member-bound Wix-hosted `bookingsCheckout`, where Wix validates plan benefits and records the booking.

## 2. Automated read-only readiness gate

Run this command from the repository root after any Wix catalogue or plan change:

```bash
npm run wix:readiness
```

It uses the public Wix visitor client and exits non-zero when any of these gates fail:

| Gate | What is checked | Why it blocks activation |
| --- | --- | --- |
| Headless connection | `NEXT_PUBLIC_WIX_CLIENT_ID` is configured and public service reads succeed | The frontend cannot safely use Wix without a visitor session. |
| Bookings parity and capacity | All **10** local packages (including `pkg-grand-120`) are mapped, their Wix service names, base durations, and base prices match, and every mapped service requires the same physical Boeing 737 resource type (**25** core blueprint items across `10` services, `8` Pricing Plans [6 consumer incl. 2 World Tour + 2 PRO], and `7` signature Digital Gift Card variants, plus **4** dedicated DIGITAL Catalog V3 Flight Gift Certificate products) | A customer must never be shown one offer and reserve another, and a booking of one duration must block every other duration from using the physical simulator. |
| Subscription-plan resolvability | Each of the eight local subscriptions resolves to one public Wix Pricing Plan | A checkout redirect must target an explicit, published plan. |
| Gift Card & Certificate parity | The live Wix Gift Card product (`07209324-1536-4ca3-aad2-d8782d04398a`) carries all **7** signature design tiers (`50`, `100`, `200`, `300`, `500`, `700`, `1000` ILS; `18` total `allPresetVariants` on Wix) with their mapped variant UUIDs, alongside the **4** dedicated DIGITAL Catalog V3 Flight Gift Certificate products (`WIX_GIFT_CERTIFICATE_PRODUCT_IDS`: `30/60/90/120m` = `₪450 / ₪690 / ₪890 / ₪1,200`, `#956`) — each with both `digitalProperties.digitalFile` **and** a Catalog V3 `inventoryItem` (`inStock: true`, `trackQuantity: false`; without it Cart V2 returns `428 INSUFFICIENT_INVENTORY`, fixed on Staging 2026-12-31) | Voucher checkout (`POST /api/checkout`) relies on exact preset variant UUIDs to display the buyer's chosen Digital Gift Card artwork on Wix Checkout, and on the 4 in-stock digital Wix Stores products to trigger deterministic `SDGC-*` Coupons V2 issuance on `ORDER_PAID`. |

The command performs no write: it does not publish a service or plan, create a checkout session, charge a card, alter availability, or turn on a feature flag. A non-zero result is an intentional stop signal, not a runtime outage.

`npm run wix:smoke` remains a narrower diagnostic for services and next-day availability. The readiness command is the launch gate.

## 3. Configuration ownership

Copy the names below into the appropriate deployment environment only. Values are intentionally not stored in the repository; see [`.env.example`](../../.env.example) (**64 vars**, authoritative inventory) for the complete list and comments.

| Variable or setting | Owner | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Frontend environment | Fallback #2 canonical HTTPS origin (`https://www.simdream.co.il` on production cutover; `resolveRequestPublicSiteOrigin()` prefers the allowlisted incoming request origin / `x-forwarded-host` / `host` first, upgrading Wix's internal `http://<host>` to `https://`, so Staging stays on Staging and production cutover switches with zero code edits per `#1043`/`#1045`). |
| `NEXT_PUBLIC_WIX_CLIENT_ID` | Headless client configuration / frontend environment | Public Wix OAuth client identifier for anonymous visitor calls. |
| `WIX_SITE_ID` | Frontend environment | Informational identifier for the dedicated **SimDream-Staging** Headless site (`317b0c6d-6608-499a-bb3c-b1c37650e460`). |
| `WIX_SERVICE_ID_GRAND_120` (and optional `NEXT_PUBLIC_WIX_SERVICE_ID_GRAND_120`) | Trusted server / frontend environment | Optional override for the 120m `pkg-grand-120` Wix Bookings service UUID (already mapped for SimDream-Staging in `lib/wix/catalog.ts`). |
| `WIX_GROUND_SCHOOL_PRODUCT_ID`, `WIX_GROUND_SCHOOL_IFR_PRODUCT_ID`, `WIX_GROUND_SCHOOL_CPL_PRODUCT_ID`, `WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID`, `WIX_GROUND_SCHOOL_FORM_ID` | Trusted server environment | Optional overrides for the Ground School PPL/IFR/CPL and FAA PPL Oral Exam Prep (`ppl-oral`, 6h · ₪3,000) Wix Stores product UUIDs (Cart V2 checkout, `#753`) and Wix Form Submissions V4 form ID (CRM inquiries; defaults map to SimDream-Staging in `lib/wix/catalog.ts`). |
| `WIX_PLAN_ID_FOUNDATIONS_5X60` | Trusted server environment | Immutable Wix plan ID for Flight Foundations. |
| `WIX_PLAN_ID_ADVANCED_5X90` | Trusted server environment | Immutable Wix plan ID for Advanced Captain. |
| `WIX_PLAN_ID_ATPL_10X60` | Trusted server environment | Immutable Wix plan ID for Flight Deck Mastery & Systems. |
| `WIX_PLAN_ID_AIRLINE_10X90` | Trusted server environment | Immutable Wix plan ID for Airline Readiness. |
| `WIX_PLAN_ID_WORLD_TOUR_10X60` | Trusted server environment | Immutable Wix plan ID for Around the World in 80 Days (`10 × 60 min`, `#894`). |
| `WIX_PLAN_ID_WORLD_TOUR_10X90` | Trusted server environment | Immutable Wix plan ID for Around the World in 80 Days (`10 × 90 min`, `#894`). |
| `WIX_PLAN_ID_PRO_3X90` | Trusted server environment | Immutable Wix plan ID for the 3 × 90 PRO track. |
| `WIX_PLAN_ID_PRO_5X60` | Trusted server environment | Immutable Wix plan ID for the 5 × 60 PRO track. |
| `WIX_AVAILABILITY_ADAPTER_ENABLED` | Frontend/server environment | Keeps Wix Bookings authoritative for live availability and checkout preflight (`true` on staging and production). |
| `WIX_BOOKINGS_READ_API_KEY` | Trusted server secret manager | Narrow, server-only Bookings Reader calendar key for external/local Wix-authoritative hosts (Wix Managed Hosting automatically mints a site-scoped OAuth2 token when unset; never `NEXT_PUBLIC_*` or `WIX_ADMIN_API_KEY`). |
| `WIX_BIRTHDAY_PRICING_PROVIDER_*` (`_ENABLED`, `_APP_ID`, `_PUBLIC_KEY`), `WIX_BIRTHDAY_CLAIM_FIELD_ID`, `WIX_BIRTHDAY_CLAIM_SECRET` | Trusted server secret manager | Unified Bookings Pricing Provider & eCom Validations SPI authentication, custom booking form field GUID, and `>= 32`-byte HMAC signing secret (also verifies CLI order-event webhooks independently of `_ENABLED`). |
| `SIMDREAM_SITE_ORIGIN` | Wix CLI Custom App runtime ONLY (`wix-apps/sim-dream-birthday-pricing/`) | Target HTTPS origin that receives signed order-approved/cancelled loyalty webhooks from the Wix CLI Custom App (`https://www.simdream.co.il` on production cutover; staging host before cutover; never a Next.js runtime var). |
| `ADMIN_WIPE_ALLOWED_USER_IDS` | Wix CLI Custom App runtime ONLY (`wix-apps/sim-dream-birthday-pricing/`) | Comma-separated Wix Dashboard user-ID allowlist for Customer Inspector & Reset (`src/api/admin-customer/wipe.ts`); must be explicitly configured before granting collaborator access. |
| `WIX_LOYALTY_*` (`_ENABLED`, `_FLIGHT_REWARD_ID`, `_PLAN_REWARD_ID`, `_WEBHOOK_PUBLIC_KEY`, `_WEBHOOK_APP_ID`, `_CRON_SECRET`, `_REFERRAL_SECRET`) | Trusted server secret manager | Fail-closed SimDream Crew Club Loyalty V1 toggle, optional reward ID overrides, RS256 webhook keys, 4×/day (`41 */6 * * *`) `settle`/`sweep`/`health` Bearer cron secret, and optional Wingman referral HMAC secret. |
| `WIX_LOYALTY_SITE_URL` *(GitHub repository variable)* | GitHub Actions repo variables | Target HTTPS origin invoked by `.github/workflows/loyalty-maintenance.yml` for 4×/day Wingman settlement, email retry sweep, and 10-probe `/api/wix/loyalty/health` (`https://www.simdream.co.il` on production cutover; defaults to staging host when unset, `#809`). |
| `RATE_LIMIT_CLIENT_IP_HEADER` (plus `RATE_LIMIT_TRUSTED_PROXY_HOPS` / `CLIENT_ADDRESS_DIAGNOSTIC_UNTIL`) | Trusted server environment | Names the single edge-overwritten client IP header (`cf-connecting-ip` verified on SimDream-Staging; re-verify at `simdream.co.il` cutover per `SECURITY.md`). |
| Wix client secret, API key, privileged token | Wix or server-side secret manager only | Required only for approved privileged operations; never a browser value. |
| `GIFT_CERT_PDF_PROVIDER`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `PDFSHIFT_API_KEY`, `BROWSERLESS_API_KEY`, `BROWSERLESS_BASE_URL` | Trusted server secret manager | Optional server-only HTML-to-PDF providers (`cloudflare` → `pdfshift` → `browserless`, `2.5 s` shared failover budget, `2.5 MB` cap) for A4 landscape Gift Certificate Boarding Pass attachments (`#1006`/`#1009`/`#1019`). |
| PayPlus credentials | Wix payment settings only | Wix-hosted checkout payment-provider configuration; never this app. |

Plan IDs are not treated as credentials, but they remain server-side so checkout mapping is managed with the trusted deployment configuration. Dynamic public-plan lookup is retained as a convenience; an explicit immutable mapping is the production preference.

## 4. Wix Dashboard preparation checklist

Complete these steps in a **staging Headless site** first. Do not test against production customer capacity or live payment details.

### Bookings catalogue — code-mapped; verify in staging

1. The registry maps all **10** local packages (including `pkg-grand-120`, 120m Grand Captain's Odyssey) to Wix service IDs for **SimDream-Staging**. Confirm all 10 services exist and those immutable IDs still point to the intended entities before production cutover; do not create duplicates.
2. A single native Boeing 737 simulator resource type must be required by every service. The 45-minute ₪490 Discounted Promotion is enforced by the headless availability and checkout resolver on Sunday–Tuesday for departures from 10:00 to 18:00, then intersected with Wix's live availability; this restriction must not create a second hardware capacity pool or change shared staff hours.
3. Verify the operational hours, ILS price, base duration and turnaround buffer with live reads. `npm run wix:smoke` reports future bookable 60-minute slots and the shared capacity resource; `npm run wix:readiness` blocks a release if the shared capacity pool or catalog alignment drifts.
4. Correct any subsequent mismatch through an approved product decision. The known simulator offers remain defined in `lib/catalog/flight-catalog.ts`; never silently change price or duration only in Wix.
5. Keep the duration-aware adapter (`lib/wix/capacity-preserving-availability.ts`) aligned with the package reservation map: 30m → 45m, 45m → 60m, 60m → 75m, 90m → 105m, 120m → 150m (`120m → 150m` is the Kantorovich/Wix service reservation buffer of `+30m`, while departure stepping inside open windows uses `effectiveDuration + 15m`, i.e., `120m → 135m`). The adapter evaluates raw Time Slots V2 against direct `CONFIRMED` and `PENDING` (`$ne: 'CREATED'`) Bookings Reader V2 intervals (never inferring bookings from availability holes) and steps departures by `effectiveDuration + 15m` inside each free Wix window (with a 5-minute short-session clearance for 30m/45m only when 15m leaves zero bookable slots). Duration add-ons are native Wix Bookings add-ons: Wix returns the extended slot for `customerChoices.addOnIds` and the booking carries `bookedAddOns`, so the calendar blocks the whole mission. Create the add-on groups on every production service first. Do not enable an unmapped add-on or route through a local fallback.
6. **Provisioned 120m package (`pkg-grand-120`)**:
   - Local Package: Grand Captain's Odyssey (120m), price ₪1,200 (`pkg-grand-120`).
   - Provisioned on SimDream-Staging as `e5ba4fbc-cf00-43be-9c82-76f2d66242a8` (`APPOINTMENT`, base duration 120 min, buffer 30 min, shared Boeing 737 Simulator resource `07a6a30e-426e-4647-87cb-3e5bf850500a`, 3 native add-on groups) and wired in `lib/wix/catalog.ts` + `lib/wix/native-addons.ts` (optional `WIX_SERVICE_ID_GRAND_120` / `NEXT_PUBLIC_WIX_SERVICE_ID_GRAND_120` override still supported for alternate sites).

### Pricing Plans subscriptions

The source defines the eight public, purchasable **single-payment, 12-month** plans below. Confirm plan creation/publication and their eligible native Bookings-service benefits in staging before presenting them as purchasable. Do not describe a plan as recurring unless its renewal, price, cancellation policy, and PayPlus recurring-payment support have separately been approved.

| Local ID | Customer-facing plan | Sessions | Price (ILS) | Base package |
| --- | --- | ---:| ---:| --- |
| `flight-foundations-5x60` | Flight Foundations Subscription | 5 × 60 min | 2,750 | Captain's Command 60 |
| `advanced-captain-5x90` | Advanced Captain Subscription | 5 × 90 min | 3,390 | Ultimate 90 |
| `atpl-concepts-10x60` | Flight Deck Mastery & Systems | 10 × 60 min | 4,850 | Captain's Command 60 |
| `airline-readiness-10x90` | Captains' Course | 10 × 90 min | 5,950 | Ultimate 90 |
| `world-tour-80-10x60` | Around the World in 80 Days · 10 × 60 min | 10 × 60 min | 4,850 | Captain's Command 60 |
| `world-tour-80-10x90` | Around the World in 80 Days · 10 × 90 min | 10 × 90 min | 5,950 | Ultimate 90 |
| `pro-interview-3x90` | Airline Interview Prep · 3 × 90 PRO (sold on `/pro`; provisioned on SimDream-Staging) | 3 × 90 min | 3,635 | Airline Interview Prep 90 PRO |
| `pro-interview-5x60` | Airline Interview Prep · 5 × 60 PRO (sold on `/pro`; provisioned on SimDream-Staging) | 5 × 60 min | 4,040 | Airline Interview Prep 60 PRO |

For every plan, publish the seven-language customer terms and make these limitations explicit: simulator education is not logged flight time, a licence, type rating, airline assessment credit, or employment guarantee. Training topics may include Cold & Dark, Crosswind/IFR, and Extreme Airports only as instructor-led themes until an entitlement decision states whether they consume time or price separately.

`npm run wix:readiness` resolves all eight plans, including both World Tour (`WIX_PLAN_ID_WORLD_TOUR_10X60`, `WIX_PLAN_ID_WORLD_TOUR_10X90`) and both PRO mappings (`WIX_PLAN_ID_PRO_3X90`, `WIX_PLAN_ID_PRO_5X60`); an unresolved plan falls back to Dispatch in the customer flow. Before production, set the eight immutable plan IDs in the trusted server environment rather than relying on dynamic title/price lookup, then re-run the readiness gate.

### Headless redirect and payment settings

1. The staging OAuth app must allow-list the exact hosted callback and preview wildcard for `/wix/members/callback`. For a new production origin, add its exact HTTPS callback before enabling member login; origin allow-listing alone is insufficient.
2. Permit the hosted-checkout return domain for the current frontend. Use the deployed origin—not a path, wildcard, unrelated domain, or development URL in production.
3. **Required blocker:** Configure an approved PayPlus provider inside Wix using merchant sandbox/test configuration. The staging site currently has no connected provider, and no published PayPlus App Market listing was discoverable through Wix's supported search API. Complete a non-charging or test-card payment, cancellation, and failure recovery path before live credentials are considered.
4. Verify Wix Members is installed and the hosted callback is registered. Subscription purchase and usage are member-gated; active plans can link to a duration-matched `/book?subscription=wix` flow. It resolves a live strict-grid slot and opens member-bound Wix-hosted Bookings checkout; Wix verifies the benefit and consumes the credit. One-off booking remains guest-first. Verify hosted sign-in/register, plan purchase, covered-session checkout, cancellation, and member-order updates after each release.
5. The Wix availability adapter is live on **SimDream-Staging** and carries `WIX_AVAILABILITY_ADAPTER_ENABLED=true`. Mapped base flights use native Wix reservation, Cart V2 hydration, and hosted checkout; the `SimDream Birthday Pricing` Custom App (**`v5.8.0`**, baseline; repo now hosts **6 active extensions** incl. `customerResetPage` / `ADMIN_WIPE_ALLOWED_USER_IDS` `#1080`–`#1087`, `wix-apps/sim-dream-birthday-pricing/`) enforces tiered birthday/loyalty discounts, plan-safe coupon-stacking validation, and HMAC-signed eCom order lifecycle webhooks (`order-payment-updated`, `order-approved`, `order-canceled`). Verify every native entity and customer-facing checkout result before promoting to production.
6. The Headless frontend intentionally has no Wix AI Site-Chat integration. Its persistent contact route is the official WhatsApp action (`+972 55 507 1307`), rendered from `FACILITY_INFO.contact.whatsappHref`. Do not install or configure a separate chat widget for this customer journey.

## 5. Staging → Production cutover sequence

| Stage | Change | Required proof | Rollback |
| --- | --- | --- | --- |
| 0 — Staging blueprint parity | Verify all **25** core Wix blueprint items (`10` services, shared simulator resource, `8` Pricing Plans [6 consumer incl. 2 World Tour + 2 PRO tracks], `7` signature Digital Gift Card variants — `18` total `allPresetVariants`) plus the **4** dedicated DIGITAL Catalog V3 Flight Gift Certificate products (`WIX_GIFT_CERTIFICATE_PRODUCT_IDS`: `₪450 / ₪690 / ₪890 / ₪1,200`, each `inventory.availabilityStatus: "IN_STOCK"` via `POST /stores/v3/inventory-items`) on **SimDream-Staging** | `npm run wix:readiness`, `npm run wix:provision` (dry-run), and `npm run wix:check-blog-languages` all green | No action (read-only). |
| 1 — Staging checkout & QA acceptance | Validate guest & member bookings, native add-ons, tiered birthday/loyalty pricing & eCom validations (released `v5.8.0` CLI app, `wix-apps/sim-dream-birthday-pricing/`, shipping `#911` atop `v5.7.0`, auto-rolled out to SimDream-Staging), Digital Gift Cards, Flight Gift Certificates (`SDGC-*` Coupons V2), Coupons, and Pricing Plans on **SimDream-Staging** | `npm run test:staging:content`, booking QA rounds, and PayPlus sandbox test-card payment/cancel/refund checks | Roll back frontend tag via `wix-release.yml` (`mode: rollback`); never delete Wix records. |
| 2 — Production Wix project cutover (**Option A Recommended** vs. Option B) | **Option A (Recommended — Promote `SimDream-Staging` `317b0c6d-6608-499a-bb3c-b1c37650e460` in place):** Attach `simdream.co.il` DNS + live PayPlus directly to `SimDream-Staging`, set `NEXT_PUBLIC_APP_URL=https://www.simdream.co.il`, `SIMDREAM_SITE_ORIGIN=https://www.simdream.co.il` (Wix CLI app), and GitHub repo var `WIX_LOYALTY_SITE_URL=https://www.simdream.co.il` — preserving all **70+** provisioned Wix service, native add-on, gift card/certificate, Ground School, and Pricing Plan UUIDs plus Wix Custom App **`v5.8.0`** with zero code UUID churn — then clone a fresh staging site post-launch.<br/>**Option B (New Production Wix project):** Provision a brand-new Wix Headless project (**25** core blueprint items + **4** Flight Gift Certificate products with `digitalProperties.digitalFile` **and** `inventoryItem.inStock: true` via `POST /stores/v3/inventory-items` + `PromoAndReferralLedger` + 5 Contacts V4 fields via `scripts/wix-provision.ts` + PayPlus live), merge a mandatory **10+ file UUID/preview-host update PR** (`wix.config.json`, `lib/wix/catalog.ts`, `lib/wix/native-addons.ts`, `lib/catalog/gift-card-designs.ts`, `proxy.ts`, `lib/data/static-json-loader.ts`, `.github/workflows/loyalty-maintenance.yml`, `scripts/{verify-staging-purchases,booking-qa/oracle,staging-suites/shared}.mjs`, `wix-apps/sim-dream-birthday-pricing/src/extensions/backend/shared/{birthday-claim,gift-instruments}.ts`, plus the 41 migrated blog post mappings in `lib/data/blog-slug-map.json` / `public/data/blog-posts.json` / `public/data/blog-seo.json` if migrating Blog V3), and publish & install Wix CLI Custom App **next minor release** (`v5.9.0+`). | `npm run wix:readiness` and `npm run wix:provision` dry-run green against production target; OAuth callbacks (`/wix/members/callback`) and return origins allow-listed | Keep custom domain DNS on existing production site until checks pass. |
| 3 — Production frontend release & DNS cutover | Bind production Wix IDs/secrets, publish verified SemVer tag via `wix-release.yml`, and cut over `simdream.co.il` DNS | Post-deploy `verify-deployed-tag` suite green across all 7 languages; live smoke order confirmed in Wix Dashboard | Roll back via `wix-release.yml` (`mode: rollback`) to the last verified SemVer tag (or revert DNS if needed) and reconcile live Wix orders; never delete orders. |

One Wix Headless project is the sole canonical writer per environment; never dual-write across environments.

## 6. Required proof before production payment launch

- `npm run wix:readiness` and `npm run wix:provision` (dry-run) pass against the exact target Wix site (**25/25** core blueprint items in sync, plus the **4** DIGITAL Catalog V3 Flight Gift Certificate products `₪450 / ₪690 / ₪890 / ₪1,200` in `WIX_GIFT_CERTIFICATE_PRODUCT_IDS`).
- Verify **`ALLOW_IN_MEMORY_STORE` is UNSET** in production hosting (reserved exclusively for local `npm run start:local` and sandboxed Playwright CI; leaving it set bypasses fail-closed checks on `/api/slots`, `/refund`, and inquiry endpoints).
- Confirm additional cutover env vars are set as needed (full inventory in `.env.example` + Wix-injected `WIX_CLIENT_ID`/`WIX_CLIENT_SECRET`/`WIX_CLIENT_INSTANCE_ID`): `NEXT_PUBLIC_WIX_PLAN_ID_*` mirrors (8 vars, Option B), `NEXT_PUBLIC_SUPPORT_EMAIL`, `CONTACT_INQUIRY_RECIPIENT`, `REFUND_NOTIFY_EMAIL`, optional `SENDGRID_API_KEY`/`SENDGRID_FROM_EMAIL` (fallback only), `GOOGLE_BUSINESS_PROFILE_*` (5 vars), `GOOGLE_PLACES_API_KEY`, `GOOGLE_TRANSLATE_API_KEY`, `NEXT_PUBLIC_CONSENT_CATEGORIES_IN_USE`, and `OPEN_NEXT_ORIGIN` (optional SSR fallback override). Verify SPF/DKIM sender domain (`simdream.co.il`) for Wix Email Transmission V1.
- Upstream Wix platform note: `GET /gift-cards/v1/gift-cards?email=...` (`listWixGiftCardsByEmail`) carries a deprecation notice (`2026-08-30`), and `query`/`search` currently lack `email`/`orderId` filters (`findWixOrderGiftCards` fails closed via `strict: true` since `#998`). Re-check Wix Gift Cards release notes periodically.
- `npm run lint`, `npm run test:quick`, `npm run build`, and `npm run test:all` pass for the release commit.
- One guest booking, one member booking, one Gift Card order, and one Pricing Plan purchase are verified end-to-end with PayPlus sandbox/live acceptance.
- Staff can find every booking/order in the Wix Dashboard and the frontend renders the authoritative pending, paid, cancelled, or failed state.
- The booking flow is verified in all **7** languages (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`); Hebrew and Arabic remain RTL while telemetry stays LTR.
- A documented failure, cancellation, timeout, duplicated-event, and rollback path exists.
- A business owner confirms payment settings, plan terms, refunds/cancellation policy, support ownership, and monitoring response.

## 7. What requires explicit operator approval before production cutover

- Selecting **Option A (Recommended: promote `SimDream-Staging` in place, then clone a fresh staging site post-launch)** vs. **Option B (new Production Wix project + mandatory 10+ file UUID PR + Wix CLI Custom App **next minor release**).
- Connecting live **PayPlus** merchant credentials in Wix **Accept Payments** on the production Wix project.
- Updating `SIMDREAM_SITE_ORIGIN=https://www.simdream.co.il` on the **SimDream Birthday Pricing** Custom App (`wix-apps/sim-dream-birthday-pricing/`, **`v5.8.0`** under Option A — or releasing & installing **`v5.9.0+`** with fresh `WIX_BIRTHDAY_CLAIM_SECRET` and custom field GUID under Option B), setting `NEXT_PUBLIC_APP_URL=https://www.simdream.co.il`, and setting GitHub repo var `WIX_LOYALTY_SITE_URL=https://www.simdream.co.il`.
- Configuring production OAuth callbacks (`/wix/members/callback`), permitted checkout return origins, and `simdream.co.il` custom domain DNS cutover (never modifying the live Editor site per `AGENTS.md` §2).

## 8. Pre-payment release gate

The following is deliverable before live production payments are attached. It separates
customer-trust and migration work from the later paid-order proof; a missing
PayPlus provider must never become an excuse to publish misleading content or
unverifiable customer flows.

### Customer-facing correctness

- The server-rendered default is Hebrew with `lang="he"` and `dir="rtl"`. A
  customer's explicit `simdream_lang` choice or routed locale prefix (`/en`, `/ru`, `/fr`, `/ar`, `/es`, `/de`)
  selects the active language. Verify all **7** languages after every release.
- `/book` must never render a fabricated date. The server renders the first
  step from the Israel date it reads for that request, and the browser's own
  Israel clock takes over after hydration; the raw page HTML must not contain
  `2099`. Departures are never in the served HTML.
- Gift recipient and sender fields retain the deliberately realistic preview
  defaults **Aviad Stern** and **Danielle Cohen**. They are editable before
  checkout and make the boarding-pass concept immediately understandable; they
  must never be presented as real customer data.
- Digital Gift Cards on `/gifts` map 1:1 across **7** signature visual designs (`skyline` ₪50 through `pearl` ₪1,000) to native Wix Gift Card product variants (`lib/catalog/gift-card-designs.ts`, `lib/wix/gift-cards.ts`) and redeem at `/book` via Cart V2 `add-gift-card` / `Calculate Cart`, which returns the authoritative payable total and masks the code.
- Flight Gift Certificates on `/gifts` (`30/60/90/120m` = `₪450 / ₪690 / ₪890 / ₪1,200`, `lib/catalog/gift-voucher-packages.ts`) check out via the **4** dedicated DIGITAL Catalog V3 products (`WIX_GIFT_CERTIFICATE_PRODUCT_IDS`, `#956`), mint deterministic HMAC-derived exact **+2y Israel calendar** (`#756`/`#761`) single-use 100%-off `bookings/service` Wix Coupons V2 (`SDGC-<DUR>-<8-CHAR>`) on `ORDER_PAID` (even when `WIX_LOYALTY_ENABLED=false`), email the Digital Boarding Pass via Wix Email Transmission V1 (`#958`/`#1004`/`#1019`/`#1039` permanent Wix Media URLs + dual A4 landscape PDFs to recipient & buyer, `/r/[code]?view=pass` printable pass; `/api/qr?code=&locale=` PNG `#1039`/`#1043`/`#1045` + inline CID QR on SendGrid fallback; `resolveRequestPublicSiteOrigin()` `#1045`; `lib/qr/` → `/r/[code]` smart redeem), verify via `POST /api/wix/vouchers/verify` (`isGiftCertificate: true`, `scopedPackageId`), auto-route to `add-coupon` & auto-apply at `/book`, surface in `/dashboard`, and deactivate unredeemed codes on `ORDER_REVERSED`. *(Note: single-use `usageLimit: 1` coupons are hidden in Wix Studio's Coupons UI; audit them in **CMS → Marketing / Coupons** and **CMS → Promo & Referral Ledger**.)*

### Search and migration safety

- `*.wix-site-host.com` is a staging/preview delivery host. It is explicitly
  `noindex, nofollow, noarchive`; `simdream.co.il` remains the sole canonical
  production host.
- All **7** languages (`he` at `/` plus `/en`, `/ru`, `/fr`, `/ar`, `/es`, `/de`) have distinct crawlable URLs via `proxy.ts` locale rewrites and emit matching canonical and `hreflang` alternates (`x-default` → Hebrew).
- Legacy redirects in `next.config.mjs` and locale rewrites in `proxy.ts`:

| Legacy path | Destination | Status | Why it is safe |
| --- | --- | --- | --- |
| `/simulator`, `/:lang/simulator`, `/training`, `/:lang/training` | `/pro` (`/:lang/pro`) | **Implemented & Active** | Canonical professional-training route (locale-prefixed 301s added in PR `#622`). |
| `/aerophobia`, `/:lang/aerophobia` | `/fear-of-flying` (`/:lang/fear-of-flying`) | **Implemented & Active** | Dedicated, clinically safe fear-of-flying route. |
| `/book-online`, `/:lang/book-online` | `/book` (`/:lang/book`) | **Implemented & Active** | Same appointment intent. |
| `/vouchers`, `/:lang/vouchers`, `/לקנות-כמתנה` | `/gifts` (`/:lang/gifts`) | **Implemented & Active** | Canonical gifts route (preserves legacy voucher & Hebrew gift-purchase URLs with 301). |
| `/cooperation`, `/:lang/cooperation` | `/workshops` (`/:lang/workshops`) | **Implemented & Active** | Same B2B inquiry intent. |
| `/pricing-plans/list`, `/:lang/pricing-plans/list` | `/subscriptions` (`/:lang/subscriptions`) | **Implemented & Active** | Dedicated subscription destination. |
| `/blog/:slug`, `/:lang/blog/:slug` | `/post/:slug` (`/:lang/post/:slug`) | **Implemented & Active** | Canonical article route (legacy long slugs 301 to short canonical URLs). |
| `/world-tour`, `/:lang/world-tour` | `/experiences?category=world-tour` (`/:lang/experiences?category=world-tour`) | **Implemented & Active** | Dedicated World Tour category filter (`next.config.mjs` `301`, `#898`). |
| `/en/*`, `/ru/*`, `/fr/*`, `/ar/*`, `/es/*`, `/de/*` | Localized App Router tree (`proxy.ts` rewrites) | **Implemented & Active** | Stable subdirectory locale routing for all 7 languages. |
| `/promotion` | Hold | Not implemented | Preserve until dedicated promotion redirect target is approved. |
| `/service-page/:slug` | Hold | Not implemented | Map each real legacy SKU one-to-one; never send an unknown paid offer to a default package. |
| `gift.simdream.co.il/*` | Separate decision | Not implemented | Independent business/system migration, not a main-site catch-all. |

### Measurement contract

Instrumentation is not permission to label a click as a sale. The revenue event
is emitted **once**, only from a server-verified, settled order with the
provider's immutable order ID. All pre-payment funnel events are observational:

`landing_view` → `intent_lane_selected` → `package_selected` →
`availability_viewed` → `slot_selected` → `addon_viewed` → `addon_selected` →
`checkout_started` → `checkout_returned` → `booking_confirmed`.

For gifts add `gift_format_selected`, `gift_personalization_started`,
`gift_checkout_started`, and `gift_issued`. For subscriptions add
`subscription_selected`, `member_sign_in_started`, `plan_checkout_started`,
and `covered_session_requested`. Capture only the minimum non-identifying
context: route, locale, offer ID, amount/currency, and provider order ID after
settlement. Never send names, emails, telephone numbers, raw coupon codes, or
Gift Card bearer codes to analytics.

Before enabling GA4, Google Ads, or Meta conversion destinations, record the
provider, owner, consent basis, event identifier, deduplication rule and
reconciliation report. The acceptance criterion is exactly one settled-order
purchase conversion whose ILS value equals the authoritative ledger—not a
checkout button click or a Calendar appointment.

### Evidence checklist

Run these checks against the exact deployment candidate and save the output with
the release record:

```bash
npm run wix:readiness
npm run lint
npm run test:quick
npm run build
```

Then check the rendered deployment in a clean browser:

1. New visitor starts in Hebrew; switching across all **7** languages (`HE`/`EN`/`RU`/`FR`/`AR`/`ES`/`DE`) updates both
   document `lang` and `dir`, and survives a reload.
2. `/book` has no `2099` in its initial HTML, uses Israel dates, provides only
   open slots, and does not overwrite a package chosen on an unavailable date.
3. Each package duration uses its own reservation cadence; Friday/Saturday and
   promotion-day restrictions remain correct; no double-booking can be created.
4. Guest can reach a booking checkout without login; a member sees their own
   name and only their own sessions/plan data. Test two separate members and
   direct URLs to prove ownership isolation.
5. Voucher and Gift Card UI distinguish the instruments, retain the approved
   realistic preview names, and preserve form input after a declined or
   unavailable checkout.
6. Preview HTML has a production canonical only on the custom production domain,
   staging is noindex, the production sitemap contains every public canonical
   route, and each active redirect returns a permanent response.
7. Real-device iPhone Safari covers a 320px booking and voucher journey,
   including keyboard, RTL labels and 48px touch targets.
8. **IP, edge WAF & Day-1 timestamped archive capture:** Confirm `/.well-known/security.txt`,
   `/robots.txt` (split AI search vs. training rules), `/media/*` + `/gift-cards/*`
   `Referer` hotlink blocking (`403`) & `X-Robots-Tag: noai, noimageai`, and Cloudflare/edge
   WAF rate limits (tuned to exempt `simdream.co.il` / `simdream.aero` ad landing pages,
   GA4/Meta attribution, and mobile bookings) answer cleanly on `https://www.simdream.co.il`,
   then run an immediate Day-1 Wayback Machine / archive capture of `/`, `/book`,
   `/gifts`, and `/rules` right after DNS cutover so the live launch state is
   independently timestamped.
9. **On-site signed media releases (planned shoots, models & identifiable minors):** Online
   session checkouts (`/book`, `/ground-school`) record the separate, strictly optional
   Chapter 15 (`Clauses 15.2–15.7`, `15.9`) promotional filming & media release in the Wix
   order note (`PR #913`, slim 1-line UI `PR #921`). For planned commercial shoots, models,
   or identifiable minors where a drawn/typed signature and Israeli ID (`ת.ז.`) are required,
   share SimDream's own unlisted 7-locale signable waiver link (`https://www.simdream.co.il/media-release`
   → `POST /api/media-release`, archiving inline PNG signatures via `lib/sendgrid-transport.ts` (Wix Email Transmission V1 / SendGrid fallback) with a `SD-MR-*`
   reference + printable PDF receipt), and confirm signed marketing releases are archived
   offline for the identifiable guests in `captain-mentorship.webp` (`IMG_4581.HEIC`) and
   `captain-seat-daylight.webp` (`IMG_4467.HEIC`, flagged in `PR #381`) plus Idan Eisenberg's
   ramp photo (`PR #878`).

Items 3–5 that create or settle an order become payment-launch tests once the
provider is enabled. Until then, use only Wix sandbox/test data and immediately
cancel any temporary operational booking; never occupy real customer capacity
to prove a pre-production flow.

## 9. Disaster Recovery & Protected Wix-as-Code Provisioning (`npm run wix:provision`)

All core Wix backend definitions (**10** Bookings services including `pkg-grand-120`, turnaround buffers, shared Boeing 737 simulator resource pool, **8** Pricing Plans [6 consumer incl. 2 World Tour + 2 PRO tracks], and **7** signature Digital Gift Card preset variants — **25** core blueprint items, `18` total `allPresetVariants` on the Wix Gift Card product) are codified in [`scripts/wix-backend-blueprint.ts`](../../scripts/wix-backend-blueprint.ts) and audited by [`scripts/wix-provision.ts`](../../scripts/wix-provision.ts), alongside the **4** dedicated DIGITAL Catalog V3 Flight Gift Certificate products (`WIX_GIFT_CERTIFICATE_PRODUCT_IDS`: `₪450 / ₪690 / ₪890 / ₪1,200` in [`lib/wix/catalog.ts`](../../lib/wix/catalog.ts), `#956`; Staging inventory items `50cc3b93-…`, `70fb49ce-…`, `3b5c6cdf-…`, `c602fc7f-…` created 2026-12-31 with `inStock: true`, `trackQuantity: false`). Sharing non-`server-only` constants from [`lib/wix/promo-traceability-schema.ts`](../../lib/wix/promo-traceability-schema.ts), `scripts/wix-provision.ts` + `scripts/wix-backend-blueprint.ts` now inspect live `PromoAndReferralLedger` (23-field admin CMS collection) and the 5 Wix Contacts V4 extended fields (`Referred By`, `Wingman Code Issued`, `Wingman Status`, `Last Promo / Voucher Used`, `Last Gift Card Used`) during planning when `WIX_ADMIN_API_KEY` is provided — flipping `alreadyFullyProvisioned = false` if any traceability item is missing (`PR #621`). Both `--apply` and the targeted `--promo-schema-only` mode (which runs under all safety locks to provision only the idempotent CMS collection and sequential Contact fields without touching services/plans/gift cards) are supported; both traceability schemas are **already live-provisioned on SimDream-Staging**.

### Why Accidental Backend Recreation Is Dangerous (Risks of Running a Restore by Mistake)

1. **Duplicate Services & Orphaned Bookings / Plan Benefits**: Calling `POST /_api/bookings/v2/services` or `POST /pricing-plans/v3/plans` against an already-populated Wix site creates duplicate services and plans with new UUIDs. Existing customer bookings stay bound to the old service IDs, active Pricing Plan benefit links break, and staff calendars split across duplicate services.
2. **Physical Simulator Capacity Desynchronization**: If a newly created service is not bound to the exact same shared `Boeing 737 Flight Simulator` resource type ID, a 60-minute booking and a 90-minute booking can double-book the physical simulator at the same time.
3. **Gift Card Variant UUID Churn**: Recreating or overwriting `presetVariants` on the Wix Gift Card product without preserving existing variant UUIDs invalidates `WIX_GIFT_CARD_VARIANT_IDS` in [`lib/wix/catalog.ts`](../../lib/wix/catalog.ts), breaking signature card design selection in `/gifts`.
4. **Cross-Site Contamination**: Running mutations against the live Wix Editor site (`simdream.co.il`) or the retired Headless site (`4c5e1c7a-163c-48ce-8278-cdc42e4deed4`) violates [`AGENTS.md`](../../AGENTS.md).

### 5-Layer Safety Gate Built into `scripts/wix-backend-blueprint.ts` & `scripts/wix-provision.ts`

To prevent any accidental backend recreation, `evaluateWixProvisionSafetyGate()` enforces five sequential locks:

1. **Lock 1 — Read-Only Default (`--dry-run`)**: Running `npm run wix:provision` (or `npm run wix:provision -- --dry-run`) performs **zero writes**. It queries the public visitor APIs and prints the reconciliation diff (`in_sync`, `create`, `update`).
2. **Lock 2 — Forbidden Site Denylist (`forbidden-site-id`)**: Hard-blocks the retired site ID `4c5e1c7a-163c-48ce-8278-cdc42e4deed4` and any missing `WIX_SITE_ID`.
3. **Lock 3 — Already-Provisioned Circuit Breaker (`already-provisioned`)**: If `planWixBackendProvisioning()` finds that the target Wix site already has all 10 services, the shared simulator resource pool, all 8 Pricing Plans, all 7 signature Digital Gift Card variants (`25` core blueprint items), and (when inspected with `WIX_ADMIN_API_KEY`) `PromoAndReferralLedger` + the 5 Contacts V4 extended fields in sync (`alreadyFullyProvisioned === true`), `--apply` is **unconditionally blocked** even if all flags and keys are supplied (only explicit `--promo-schema-only` bypasses Lock 3 while still enforcing Locks 1, 2, 4, and 5).
4. **Lock 4 — Explicit Site Confirmation (`missing-site-confirmation`)**: Requires `--confirm-site-id=<exact-WIX_SITE_ID>` on the command line.
5. **Lock 5 — Environment Interlock & Ephemeral Admin Key (`missing-apply-interlock` / `missing-admin-api-key`)**: Requires both `WIX_PROVISION_ALLOW_APPLY=true` and an ephemeral `WIX_ADMIN_API_KEY` in the shell environment (never stored in `.env*` or committed to Git).

### Safe Audit Command (Read-Only)

```bash
npm run wix:provision
```

For the Wix Headless architecture, pricing provider, and domain mapping, see [`docs/wix/architecture.md`](architecture.md). For system topology and module ownership, see [`ARCHITECTURE.md`](../../ARCHITECTURE.md).
