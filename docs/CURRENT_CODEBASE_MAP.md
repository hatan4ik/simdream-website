# SimDream System Map — Who Owns What

**Start here when you need to understand the website.** This is a plain-English ownership map, not a second Genesis document. [`GENESIS.md`](../GENESIS.md) remains the canonical reconstruction blueprint; this page tells a human where a feature lives and which system is responsible for it.

**Source reviewed:** `origin/main` at `d3e0565` (`v1.55.1`, 2026-12-08, including PRs #494–#518), reconciled against the live codebase. It describes code in this repository. It does **not** prove that a Wix setting, payment provider, or SendGrid credential is enabled in a deployed environment.

## The 30-second answer

SimDream is a **pure Wix Headless** Next.js website. The storefront, scheduler UX, and server-side validation live in this repository; **Wix Headless** owns bookings, carts, hosted checkout, Site Members, Gift Cards, Pricing Plans, Coupons, Blog V3, and back-office administration. **SendGrid** delivers public contact, workshop, Ground School, and refund-request emails. (Legacy Supabase/Postgres, Stripe, `/admin`, and custom `/auth/*` code were retired in PR #437.)

```text
Customer
   │
   ▼
NEXT.JS FRONTEND ── displays pages, calendar, package choices and forms
   │
   ├── SIM DREAM SERVER ── validates input, enforces capacity/mission rules, protects APIs
   │       ├── WIX BRIDGE ── reads Wix availability, prepares booking/plan/gift-card checkouts
   │       ├── SENDGRID ── delivers contact, workshop, Ground School & refund emails
   │       └── GOOGLE GBP / PLACES / TRANSLATE ── per-isolate 06:00/17:00 Israel window review cache (GBP v4 pagination + Places fallback)
   │
   └── WIX BACKEND ── Bookings, Cart V2, hosted checkout, Site Members, Gift Cards, Plans, Dashboard
```

## What belongs where

| Business capability | What the customer sees | Frontend in this repository | SimDream server in this repository | Wix backend | Status from code |
| --- | --- | --- | --- | --- | --- |
| Marketing pages | Home, About, Experiences, PRO, Ground School | Yes — pages and components | SEO/structured-data helpers | No | Built |
| Languages, themes and mobile UI | Language selector, RTL, Studio/Daylight/Cockpit themes | Yes | Locale redirects/safe policy (`proxy.ts`; excludes `/api/*`, returns `404` JSON with `no-store` for `/<lang>/api/*`, stamps `X-SimDream-Release` on `.wix-site-host.com` preview hosts; `/api/[...slug]` catches unknown `/api/*` with `404` JSON) | Wix locale URL compatibility only | Built; seven selectable locales: `he`, `en`, `ru`, `fr`, `ar`, `es`, `de` |
| Customer contact | Persistent WhatsApp action | `components/layout/WhatsAppAction.tsx` | Builds the official WhatsApp destination | No | Built; Wix AI Site-Chat/SmartChat is not in the frontend, dependencies or smoke tooling |
| Package catalogue | Flight durations, prices, add-ons and PRO tiers | Shows registry values | Validates IDs and calculates mission (`lib/catalog/flight-catalog.ts`) | Maps all 10 of 10 packages (including `pkg-grand-120`) to Wix services and native add-ons | Built; 10/10 mapped (`27` blueprint items in `backend-blueprint.ts`, incl. `4` gift-certificate presets with `₪850` flagged by readiness until provisioned) on `SimDream-Staging` |
| Calendar | Week/month picker (past dates disabled, localized dates), 7-language mission names, open departure slots, package inclusions modal | Yes (`PackageSelectorStrip`, `PackageInclusionsDialog` + `lib/i18n/booking-blueprint-copy.ts`, shared `BookingCalendarPicker`, lazy `AmazonFlightStorefront` + `Storefront*` sections, `KantorovichCalendarScheduler`) | Steps departures by `effectiveDuration + 15m` inside free Wix windows, computes continuous `maxAvailableMinutes` (clamped to `dayCloseMinutes`), preserves UTC duration across DST fall-back, preserves adjacent capacity & non-booking block clearance, enforces Sun–Tue 10:00–18:00 on 45m promo, strict integer/matching `duration` + 25/1m burst cap + 2-add-on cap on `/api/slots` | Supplies raw Time Slots V2 + direct `CONFIRMED` & `PENDING` (`$ne: 'CREATED'`) Bookings Reader V2 intervals (5m plain-value `listWixServices` cache, `sellableAvailability`-wide `dayClose`) | Built & verified live across all 10 services on `SimDream-Staging` |
| Recreational add-ons | Route, mission and cockpit choices (plus 2-step 90m/₪850 World Trio fast-track from `/experiences`) | Yes | Prevents illegal/over-capacity selections (`wixBookingCheckoutSchema` rejects `>2` mission add-ons with 400) | Books native Wix Bookings add-ons (`bookedAddOns`) on a Wix-extended slot; priced by Wix as booking modifiers | Built; staging booking verified; production services need the same add-on groups |
| Booking checkout | “Secure checkout” handoff (with bfcache `pageshow` reset) | Starts Wix visitor session/cart (`lib/booking/client/`) | Revalidates exact Wix slot (`POST /api/wix/bookings/checkout`), rejects `kind: 'booking'` on `/api/checkout` (`409`) | Creates native Booking, Cart V2 and hosted checkout | Built; Wix owns payment & booking authority |
| Gift cards & coupons | Gift card purchase (`/vouchers`) and read-only balance/coupon check | Split voucher UI (`VoucherFormatSwitcher`, `VoucherValueStep`, `VoucherLivePreview`, `use-voucher-checkout`) & `VoucherBalanceCheckDrawer` | `POST /api/checkout` (`kind: 'voucher'`, 5m `listWixGiftCardProducts` cache, `₪850` preset reconciliation, 8s prefill PATCH & `get-checkout-url` timeouts) & `POST /api/wix/vouchers/verify` (per `client:code` throttle) | Native Wix Gift Cards & Wix Coupons | Built |
| Birthday & Crew Club pricing | Birthday entry, Crew Club 1-click Flight Credit & Burn Path #3 off-peak upgrade selector (`LoyaltyRedeemToggle` + `useBookingLoyalty`) and congratulation copy | Yes (`lib/booking/client/{wix-birthday-claim,wix-loyalty-claim}.ts`; invalidates cart draft & blocks offer stacking) | Signs opaque Wix pricing claims (`POST /api/wix/birthday/claim` + authenticated `POST /api/wix/loyalty/claim` with `redeemIls` or `upgradeId` atomic point hold & rollback), verifies signed Wix pricing callback (`calculate-price`, enforcing birthday 10%/15% caps, Burn Path #3 off-peak/`pkg-ultimate-90` upgrade checks, and fixed-shekel `promoKind: 'loyalty'` `Math.min(30% peak / 50% off-peak of subtotal, ₪300)` cap, min `₪25`), and exposes RS256-verified eCommerce Validations SPI (`POST /api/wix/ecom-validations/v1/get-validation-violations`, `lib/wix/birthday-coupon-validation.ts`) to block claim+coupon stacking | Wix `SimDream Birthday Pricing` CLI app enforces birthday (10%/15%) and Crew Club fixed-shekel/upgrade claims via shared `WIX_BIRTHDAY_CLAIM_FIELD_ID`; eCom Validations extension pending Custom App registration | Built & verified live on `SimDream-Staging` for birthday; loyalty claims fail-closed behind `WIX_LOYALTY_ENABLED=true` |
| Loyalty & referral program ("SimDream Crew Club") | Public 7-language `/crew-club` (incl. `/crew-club?ref=` `WingmanFriendClaimCard`), `/offers` banner, `/` strip, `/rules#loyalty` Clause 16; `/dashboard` balance/rank/perks/referrals/ledger/1:1 voucher converter (`MemberCrewClubPanel`, `MemberRankPerksBar`, `MemberVoucherConverter`, `MemberWingmanReferralCard` with pending badge, `MemberLedgerList`); `/book` `LoyaltyRedeemToggle` (cash offset & add-on-bound off-peak upgrades); `/book/success` `GuestCrewClubPrompt` | `components/crew-club/{CrewClubView,CrewClubHero,CrewClubRanksSection,CrewClubEarnBurnSection,BidiText,MemberCrewClubPanel,MemberRankPerksBar,MemberVoucherConverter,MemberWingmanReferralCard,MemberLedgerList,WingmanFriendClaimCard}.tsx`, `components/booking/{LoyaltyRedeemToggle,GuestCrewClubPrompt,hooks/use-booking-loyalty}.tsx`, `lib/loyalty/{loyalty-rules,copy/*,member-copy/*,phase2-copy/*}`, `lib/booking/client/wix-loyalty-claim.ts` (5m in-memory claim reuse) | `GET /api/loyalty/account`, `GET /api/loyalty/referral`, `POST /api/loyalty/referral/claim`, `POST /api/loyalty/convert-coupon`, `POST /api/wix/loyalty/claim`, `GET /api/wix/loyalty/health`, `POST /api/wix/loyalty/webhooks/order-paid`, `POST /api/wix/loyalty/webhooks/order-reversed`, `POST /api/wix/loyalty/reconcile-holds`, `POST /api/wix/loyalty/referrals/settle`, `GET /api/offers/capabilities` (`wixLoyaltyEnabled`), `lib/wix/{loyalty-config,loyalty,loyalty-coupon-convert,loyalty-rank-history,loyalty-hold-reconcile,loyalty-webhooks,loyalty-settlement,loyalty-referral-token,loyalty-referral-wix,loyalty-referral,loyalty-referral-email,loyalty-health,gift-card-issuer}.ts`, `scripts/staging-suites/loyalty.mjs`, `.github/workflows/loyalty-maintenance.yml` | Wix Loyalty V1 (`SimDream Crew Club` / `Flight Credits`) + Wix Coupons V2 (non-stackable single-use `₪200` `CREW-*` `bookings` min `₪450`, `₪800` `CREW-PLAN-*` `pricingPlans` min `₪2,500`, `₪50` `WINGMAN-*` `bookings`) + Wix Order Webhooks V2 (incl. flat `1×` Flight Track Plan earn & auto-revoke) + Pricing Plans V2 List Orders (`GET /pricing-plans/v2/orders`) 24m rank history & health probe + Wix Contacts V4 + Wix Gift Cards V1 (`₪100` referral bounty + best-effort SendGrid email) | **Phases 1, 1.5, 2, Phase C, P0/P1 hardening, Plan B rules & V1/List-Orders alignment released (`v1.55.1`; `WIX_LOYALTY_ENABLED=true` configured on `SimDream-Staging`); ONLY Phase 4 historical backfill + launch email deferred post-transition** |
| Login and member area | `/login`, `/wix/members/callback`, `/dashboard` | Lazy `@wix/sdk` (`hasStoredWixMemberSession` checks case-insensitive `'member'` role; `lib/wix/member-callback-return.ts` validates callback return paths; `/dashboard` clears stale session on 401 only, keeping session on transient `503`; `WixMemberSubscriptionPanel` shows localized load errors) | Verifies Bearer token via Wix (`GET /api/my-bookings`, throttled 30/10m, `private, no-store`; `WixMemberAuthUnavailableError` → `503` on transient 5xx/429/timeout) | Native Wix Site Members OAuth, **Bookings Reader V2** (verified `contactId`/email/`createdBy.memberId`, excluding `CREATED` drafts) + Calendar V3 (`memberId/me`, 370-day window), and Pricing Plan orders | Built (no Wix order/invoice history UI yet) |
| Subscriptions / flight tracks | Pass cards and plan checkout CTA | Yes (`useSubscriptionCheckout`, retries once after clearing rejected member session, HTTPS URL validation) | `POST/GET /api/subscriptions/checkout` (5m `listWixPlans()` cache; `WIX_PLAN_ID_*` + `NEXT_PUBLIC_WIX_PLAN_ID_*` fallbacks) | Wix Pricing Plans and benefits | Built; staging plans configured |
| Operations & admin | Back-office bookings, vouchers, orders, CRM | None (`/admin` retired) | None | Wix Dashboard | Managed natively in Wix Dashboard |
| Leads and requests | Contact, Ground School, workshop, unlisted `/refund` | Split `/contact` (`ArrivalRoutePlanner`, `DispatchInquiryForm`, `use-contact-url-prefill`) & `/refund` forms | Validation, honeypot, isolated per-scope rate limit (fail-closed `503` refund throttle), SendGrid delivery (fail-closed `503` in prod); refund service returns `409` on concurrent pending retry, suppresses unverified customer ack emails, and includes PRO subscription refund rates (`60m: ₪950`, `90m: ₪1,285`) | No | Built; requests only, not confirmed orders |
| Google reviews | Header rating/review dropdown (with full-scroll / "Load more reviews" pagination when GBP is configured) | Displays live reviews or last-known aggregate (`LiveMetarBar.tsx`, `use-google-reviews.ts`) | Google Business Profile API v4 full-scroll pagination (`lib/reviews/google-business-profile-source.ts`, `50/page` up to `25` pages, `scripts/google-business-profile-auth.mjs`) with legacy Places API fallback (newest 5); plain-value per-isolate 06:00/17:00 Israel window cache + lazy per-page Cloud Translation (`GET /api/reviews?language=&page=`; 15s `LIVE_INFLIGHT_COOLDOWN_MS` boundary cooldown; `?key=...` / OAuth error redaction) | No | Built (`PR #497` `v1.51.0`); weekly rating refresh via `google-rating-refresh.yml` |

## The customer booking journey

```text
1. Customer chooses package/date/time on the Next.js website
2. Next.js asks Wix which slots are genuinely available (Time Slots V2 + Bookings Reader V2)
3. Customer chooses allowed add-ons on the Next.js website
4. Next.js verifies the exact selection with Wix (POST /api/wix/bookings/checkout)
5. Browser creates Wix Booking + Cart V2, attaches consent/birthday note, and opens Wix hosted checkout
6. Wix receives payment and owns the resulting Booking/Order
```

The customer never needs to know that Wix is behind the screen; it is the business backend, and `/book/success` is never proof of payment.

## Wix: implemented in code vs. dashboard setup

### Implemented in code

| Wix area | Repository bridge | What it does |
| --- | --- | --- |
| Headless site configuration | `wix.config.json`, `lib/wix/config.ts` | Targets the **SimDream-Staging** headless metasite `317b0c6d-6608-499a-bb3c-b1c37650e460`. Never writes to the live Editor site. |
| Service catalogue mapping | `lib/wix/catalog.ts` | Maps all 10 SimDream packages to Wix Bookings service IDs; `lib/wix/native-addons.ts` maps add-ons to native Wix Bookings add-on/group IDs. |
| Live availability | `lib/wix/bookings.ts`, `lib/wix/bookings-reader.ts`, `lib/wix/availability-adapter.ts`, `lib/wix/capacity-preserving-availability.ts` | Reads raw Wix Time Slots V2 + direct `CONFIRMED` and `PENDING` (`$ne: 'CREATED'`) Bookings Reader V2 intervals, steps departures by `effectiveDuration + 15m`, computes continuous `maxAvailableMinutes`, and fails closed (no local fallback in production). |
| Native booking/cart | `lib/wix/booking-checkout*.ts`, `lib/wix/booking-cart-create.ts` | Validates selection, creates a visitor-owned booking/cart and opens Wix hosted checkout. |
| Members | `lib/wix/member-*.ts` | Native Wix Site Members OAuth and Bookings Reader V2 + Calendar V3 (`memberId/me`) / Pricing Plan reads. |
| Gift cards & coupons | `lib/wix/gift-cards.ts`, `lib/wix/voucher-verify-server.ts` | Reconciles Wix gift-card variants (5m cache), builds Cart V2 gift-card checkout, and verifies gift cards & coupons read-only. |
| Pricing Plans | `lib/wix/plans.ts`, `subscription-redemption.ts` | Resolves plans (by `WIX_PLAN_ID_*`/`NEXT_PUBLIC_WIX_PLAN_ID_*`, price, or normalized `x`/`×` name; 5m `listWixPlans()` cache) and supports subscription booking redemption. |
| Birthday & Crew Club pricing + validations SPI | `lib/wix/birthday-pricing-*.ts`, `lib/wix/birthday-coupon-validation.ts` | Issues signed 10-minute birthday and fixed-shekel `promoKind: 'loyalty'` claims, validates Wix pricing-provider JWT callbacks (with 10%/15% birthday and `Math.min(30% peak / 50% off-peak, ₪300)` loyalty caps, min `₪25`), and blocks claim+coupon stacking via the eCom Validations SPI. |
| Crew Club Loyalty, Referrals, Upgrades, Ranks & Health | `lib/wix/loyalty-config.ts`, `lib/wix/loyalty.ts`, `lib/wix/loyalty-coupon-convert.ts`, `lib/wix/loyalty-rank-history.ts`, `lib/wix/loyalty-hold-reconcile.ts`, `lib/wix/loyalty-webhooks.ts`, `lib/wix/loyalty-settlement.ts`, `lib/wix/loyalty-referral-token.ts`, `lib/wix/loyalty-referral-wix.ts`, `lib/wix/loyalty-referral.ts`, `lib/wix/loyalty-referral-email.ts`, `lib/wix/loyalty-health.ts`, `lib/wix/gift-card-issuer.ts`, `app/api/loyalty/{account,convert-coupon,referral,referral/claim}/route.ts`, `app/api/wix/loyalty/{claim,health,reconcile-holds,referrals/settle,webhooks/order-paid,webhooks/order-reversed}/route.ts`, `scripts/staging-suites/loyalty.mjs`, `.github/workflows/loyalty-maintenance.yml` | Fail-closed (`WIX_LOYALTY_ENABLED`) Wix Loyalty V1 REST account/rank reads (24m bookings + Pricing Plans V2 List Orders `GET /pricing-plans/v2/orders`), `adjust-points` holds + 20m abandoned-hold reconciliation, non-stackable 1:1 Wix Coupons V2 conversion with atomic rollback (`scope: 'flight'` `₪200` `CREW-*` `bookings` min `₪450`, `scope: 'plan'` `₪800` `CREW-PLAN-*` `pricingPlans` min `₪2,500`, max 1/order, never expires — not stackable Gift Cards), fixed-shekel (`REDEEM_MAX_SINGLE_FLIGHT_ILS = 300`, min `₪25`) & add-on-bound Burn Path #3 `upgradeId` checkout claim issuance (restoring `creditsCostIls` on reversal), zero-DB HMAC Wingman referral codes + anti-fraud `₪50` friend coupons + 24h post-flight `₪100` Wix Gift Card V1 settlement (`10/yr` cap, best-effort SendGrid email delivery), RS256-verified order earn/reversal webhooks (incl. flat `1×` Flight Track Plan earn `1` Credit/`₪1` paid on full-price orders & auto-revoke on refund), cron-authenticated 6-API live health probe (`GET /api/wix/loyalty/health`, probing `GET /pricing-plans/v2/orders`), 6-hour scheduled maintenance workflow, and read-only staging QA (`npm run test:staging:loyalty`). |
| Operational checks | `readiness.ts`, `backend-blueprint.ts`, `npm run wix:smoke` | Audits mappings/readiness and keeps provisioning staging-scoped. |

### Requires Wix dashboard/configuration or staging evidence

| Required action | Why it matters |
| --- | --- |
| Create/publish all Booking services and their native add-on groups with the exact mappings | Add-on booking and package selection require matching published Wix records. |
| Turn on Wix Cart and configure a real payment provider | Native cart code cannot collect payment until Wix payment settings are active. |
| Configure Bookings business/staff calendar and test slot creation | This is how Wix enforces real-world capacity. |
| Configure Wix Site Members OAuth callback URLs | Required for `/wix/members/callback` on each deployed origin. |
| Create/publish Pricing Plans and attach single benefit pools (`npm run wix:check-benefit-pools`) | Enables included-session redemptions without duplicate benefit pools. |
| Install/configure the birthday pricing extension and secret | Required for server-enforced Wix birthday and Crew Club loyalty discounts. |
| Disable remaining 2 manual Wix Loyalty Dashboard toggles (`"Give points for buying a plan"` & `"Give points to new site members"`, locked against API edits by `INVALID_ORIGIN_TYPE`), register Custom App webhooks (`ORDER_PAID`, `ORDER_CANCELED`, `ORDER_REFUNDED`) + eCom Validations SPI, and verify live OAuth scopes via `GET /api/wix/loyalty/health` | `WIX_LOYALTY_ENABLED=true` is set on `SimDream-Staging` and the Loyalty Program was already updated via `wix_mcp` to `SimDream Crew Club` / `Flight Credits` with both native rewards and both native non-automation earning rules deleted; completing the remaining toggles & webhook/SPI wiring prevents double-crediting and activates idempotent earn/reversal and non-stacking enforcement. |

## What is SimDream server-only?

| Server responsibility | Main files | Why it exists |
| --- | --- | --- |
| Scheduling maths | `lib/scheduler/kantorovich-engine.ts`, `kantorovich-pricing.ts`, `kantorovich-efficiency.ts`, `mission-calculator.ts` | Calculates session duration, turnaround, valid slots, add-on fit, and authoritative totals. |
| Wix checkout, loyalty & pricing guards | `lib/wix/booking-checkout.ts`, `lib/wix/gift-cards.ts`, `lib/wix/birthday-pricing-*.ts`, `lib/wix/birthday-coupon-validation.ts`, `lib/wix/loyalty*.ts` | Prevents client-supplied prices, forged add-ons, invalid slots, claim+coupon stacking, unverified birthday/loyalty discounts, or orphaned point deductions. |
| Authentication & member isolation | `lib/auth/request-auth.ts`, `lib/wix/member-auth.ts` | Verifies every Bearer token via Wix and scopes reads to `memberId/me`. |
| Rate limiting & origin safety | `lib/security/rate-limit.ts`, `same-origin.ts`, `public-inquiry-throttle.ts`, `lib/wix/checkout-start-throttle.ts` | Isolated per-scope bounded per-isolate fixed-window maps (`64` scopes × `2,000` buckets; unconfigured prod collapsed to `'unknown-client'`; 25/1m burst cap on `wix-slots-read-ip`), same-origin enforcement, honeypots, and byte caps. |
| Transactional email | `lib/sendgrid.ts`, `lib/sendgrid-transport.ts`, `lib/refund/refund-service.ts`, `lib/wix/loyalty-referral-email.ts` | Native `fetch` SendGrid v3 delivery for contact, workshop, Ground School, and refund requests (fail-closed `503` in prod), plus best-effort delivery of settled `₪100` Wingman Gift Cards. |
| Reviews and SEO | `lib/reviews/*`, `lib/seo/*` (`locales/*`, `request-locale.ts`, `structured-data-copy.ts`), `app/api/reviews/route.ts` | Controlled per-isolate 06:00/17:00 Israel window Google review fetch/translation (Google Business Profile API v4 full-scroll pagination with Places API fallback) and 7-language registry-backed SEO graph (385-URL `hreflang` sitemap across 16 core routes + 39 blog posts, localized JSON-LD, upgraded `public/llms.txt`). |
| Outbound deadlines | `lib/http/timeouts.ts` | Deadlines on idempotent reads (5s member auth, 8s Wix/Google, 20s full availability query; never on writes). |

## File map: where to start changing something

| You want to change… | Start here | Do not forget |
| --- | --- | --- |
| Price, duration, allowed add-on | `lib/catalog/flight-catalog.ts` | Also reconcile `lib/wix/catalog.ts`; UI never hard-codes prices. |
| Open hours, turnaround or calendar behavior | `lib/config/facility-info.ts` → `lib/scheduler/kantorovich-engine.ts` | Run scheduler and booking-horizon tests. |
| Book button or Wix checkout/cart | `components/booking/` → `lib/booking/client/` → `lib/wix/booking-checkout*.ts` | Test one real staging checkout before release. |
| A Wix Booking/Store/Plan identifier | `lib/wix/catalog.ts` | Run `npm run wix:smoke`; never target the live Editor site. |
| Membership or Flight Deck | `lib/auth/`, `lib/wix/member-*.ts`, `app/api/my-bookings/` | Keep `memberId/me` isolation and lazy `@wix/sdk` loading. |
| Discount or Crew Club loyalty | `lib/discounts/birthday/`, `lib/loyalty/` (`loyalty-rules.ts`, `copy/`, `member-copy/`, `phase2-copy/`), `lib/wix/birthday-pricing-*.ts`, `lib/wix/loyalty*.ts`, `lib/wix/gift-card-issuer.ts`, `components/crew-club/`, `components/booking/{LoyaltyRedeemToggle,GuestCrewClubPrompt,hooks/use-booking-loyalty}.tsx`, `lib/booking/client/wix-loyalty-claim.ts`, `app/api/loyalty/`, `app/api/wix/loyalty/` | One winning offer only; keep live Wix Loyalty fail-closed behind `WIX_LOYALTY_ENABLED=true`; never trust browser arithmetic. |
| Customer copy or language | `lib/i18n/` (incl. `lib/i18n/booking-blueprint-copy.ts`), feature component, `.agents/skills/simdream-*` ([`simdream-copy-i18n/SKILL.md`](../.agents/skills/simdream-copy-i18n/SKILL.md)) | Supply all seven locales (`LocalizedRecord<T>`), regenerate `public/data/i18n/*.json` via `npx tsx scripts/generate-i18n-bundles.ts`, and run `npm run agents:verify` (`scripts/sync-agent-configs.ts`) if agent rules/skills change. |
| Legal/refund rule | `lib/legal/` (full 7-locale client-only `lib/legal/content/rules-core.{he,en,ru,fr,ar,es,de}.ts`, `LEGAL_DOCUMENT_VERSION = '2026-12-08'`, `CONSENT_VERSION = '2026-12-08.1'`), `lib/refund/` | Keep `/refund` unlisted, keep non-Hebrew legal modules client-only (`loaders-intl.ts`), bump `lib/legal/versions.ts`, and keep UI/eligibility aligned. |

## Straight answer: what is not yet complete

1. **Loyalty & referral program ("SimDream Crew Club"):** Phases 1, 1.5, 2, Phase C, P0/P1 hardening & owner-approved Plan B rules are complete (`docs/LOYALTY_PROGRAM_SPEC.md`, Rev 8) with `WIX_LOYALTY_ENABLED=true` configured on `SimDream-Staging` and the staging Loyalty Program updated via `wix_mcp` to `SimDream Crew Club` / `Flight Credits` (native rewards & non-automation earn rules deleted); remaining external Wix Dashboard steps are manually disabling the 2 API-locked toggles (`"Give points for buying a plan"` & `"Give points to new site members"`, `INVALID_ORIGIN_TYPE`), registering Custom App webhooks + eCom Validations SPI, and verifying live OAuth scopes via `GET /api/wix/loyalty/health`. **ONLY Phase 4 (historical customer backfill + launch email)** remains intentionally deferred until post-transition.
2. **Wix order/invoice history:** Wix Member Bookings Reader V2 + Calendar V3 appointments and active Pricing Plan orders are displayed on `/dashboard`, without full Wix eCommerce invoice history yet.
3. **Production proof:** source verifies staging mappings (`SimDream-Staging`); production Wix dashboard services, plans, payment settings, and birthday extension must be verified separately before cutover.
4. **Editorial completeness:** the platform ships complete native copy across all seven selectable languages (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`) — including all 8 localized data tables (`lib/data/experience-routes.ts`, `lib/data/on-request-route-index.ts`, `WixMemberSubscriptionPanel`, and `es`/`de` contact presets), `lib/i18n/booking-blueprint-copy.ts`, and full 7-locale client-only `/rules` & `/privacy-policy` bodies (`lib/legal/content/rules-core.{he,en,ru,fr,ar,es,de}.ts`, `LEGAL_DOCUMENT_VERSION = '2026-12-08'`, `CONSENT_VERSION = '2026-12-08.1'`, Hebrew original prevailing) — enforced by strict `LocalizedRecord<T> = Record<Language, T>`, `scripts/sync-agent-configs.ts` (`.agents/skills/simdream-*`), and CI linguistic guards (`tests/unit/i18n-audit.test.ts`, `tests/unit/booking-blueprint-copy.test.ts`).

## How to read the repository without getting lost

1. Start with the customer page in `app/(public)/`.
2. Find its feature components in `components/<feature>/`.
3. Follow browser logic into `lib/booking/client/` or the relevant feature library.
4. Find the server endpoint in `app/api/` (29 route files).
5. Follow business rules into `lib/scheduler/`, `lib/catalog/`, `lib/booking/`, `lib/auth/`, `lib/refund/`, or `lib/wix/`.
6. Every Wix integration boundary lives under `lib/wix/`.

## Review evidence

- `npm run docs:verify` passes: 100% source-derived checklist coverage, zero known-false claims, and a current Genesis fingerprint.
- `npm run lint`, `npm run build`, and `npm run test:quick` pass (`184` Vitest files, `3,180+` tests, `65` Playwright `*.spec.ts` files across 10 projects); Wix Worker measures `7.66 MiB` UTF-8 (`8.87 MiB` with `\u` escapes, `6.34 MiB` under the `14.00 MiB` budget, last recorded in `v1.46.0` publish run `47662770829`).
