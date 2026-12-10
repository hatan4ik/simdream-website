# SimDream LTD — Visual Architecture & System Design

Visual architecture documentation for **Sim Dream LTD** (`simdream.co.il`), Boeing 737 Flight Simulation Center, Tel Aviv.

---

## 1. High-Level System Architecture

### 1A. Executive System Landscape (Human-Readable Overview)

A high-level view of how customers, flight candidates, instructors, and operational staff interact with the SimDream platform and its connected services:

```mermaid
flowchart TD
    User["Customer / Flight Candidate"] --> Storefront["SimDream Storefront<br/>Next.js 16 • React 19 • 7 Languages"]

    subgraph ExperienceTracks["Experience Portals"]
        Storefront --> RecTrack["Recreational Flights<br/>Discovery, Captain & Ultimate 737 Experiences"]
        Storefront --> ProTrack["Professional Training<br/>Airline Assessment Prep & Screening"]
        Storefront --> SubTrack["Annual Subscriptions<br/>Multi-Session Flight Training Passes"]
        Storefront --> B2BTrack["Corporate & Groups<br/>CRM Leadership & Team Workshops"]
    end

    subgraph CorePlatform["Core Platform Engines"]
        RecTrack --> Engine["Kantorovich Scheduler<br/>Zero-Waste Tiled Slot Allocation"]
        ProTrack --> Engine
        Engine --> BookingEngine["Adaptive Booking Engine<br/>Smart Duration Switching & Upgrades"]
    end

    subgraph BusinessCheckout["Checkout & Commerce"]
        BookingEngine --> WixHeadless["Wix Headless Cloud<br/>Bookings, Cart V2, Gift Cards, Plans & Site Members"]
        SubTrack --> WixHeadless
    end

    subgraph Management["Operations & Back Office"]
        Dispatcher["Flight Dispatcher"] --> WixDashboard["Wix Dashboard<br/>Bookings, Orders, Vouchers & Customer CRM"]
        WixDashboard --> WixHeadless
    end
```

---

### 1B. System Topology & Component Graph (Professional Technical Deep-Dive)

The complete engineering topology mapping client UI layers, App Router pages, domain business logic, API route handlers, and Wix/external service boundaries:

```mermaid
flowchart TD
    subgraph ClientLayer["Client and UI Layer"]
        UserNode["Visitor or Pilot Candidate"]
        BrandSystem["Official Brand Identity<br/>BrandLogo.tsx - Orange Plane and Cerulean Wordmark"]
        ThemeEngine["Triple Theme Engine<br/>Brand Daylight - Cockpit Night - Clean Studio"]
        I18nEngine["7-Language Engine<br/>HE and AR RTL - EN, RU, FR, ES, DE LTR"]
        HomeRouteGate["Modular Home Intent Gate (6 Sections, components/home/)<br/>HomeHero (with Crew Club callout) • HomeRouteGate • HomeHowItWorks<br/>HomeWhyUs • HomeFeaturedPackages • HomeCtaRibbon"]
        StorefrontUI["Adaptive Booking Storefront<br/>Recreational 3-Step Flow or PRO 2-Step Flow"]
        SubPortalUI["Subscriptions Portal<br/>Dedicated /subscriptions and /pro Tracks"]
    end

    subgraph RoutingLayer["Edge Routing and Next.js 16 App Router"]
        EdgeProxy["Edge Security & Locale Proxy (proxy.ts)<br/>Strict CSP Nonce • /api Exclusions & 404 JSON on /lang/api/* (+ /api/[...slug] 404 JSON) • Locale Rewrites • Preview Headers"]
        CanonicalRedirects["Configured 301 Permanent Redirects (10)<br/>/simulator and /training -> /pro • /aerophobia -> /fear-of-flying<br/>/book-online -> /book • /vouchers, /:lang/vouchers and /לקנות-כמתנה -> /gifts<br/>/cooperation -> /workshops • /pricing-plans/list -> /subscriptions • /blog/:slug -> /post/:slug"]
        PublicPages["Public Pages (21 Routes)<br/>/ (Home Route Gate with 6 Intent Funnels) • /about • /pro • /experiences • /book • /book/success<br/>/offers • /crew-club • /subscriptions • /subscriptions/thank-you • /workshops • /simulator (redirect)<br/>/gifts • /ground-school • /contact • /rules • /privacy-policy<br/>/refund • /fear-of-flying • /blog • /post/(segments)"]
        MemberPages["Member Area (3 Routes)<br/>/dashboard • /login • /wix/members/callback"]
    end

    subgraph BusinessLogic["Core Business Logic and Engines"]
        NoiseFreeAdapter["Noise-Free Booking Adapter<br/>Suppresses recreational add-ons for PRO and Fear of Flying"]
        KantorovichEngine["Tiled Interval Scheduler Engine<br/>lib/scheduler/kantorovich-engine.ts"]
        MissionCalc["Mission Duration and Upgrade Calculator<br/>lib/scheduler/mission-upgrade-promo.ts"]
        WixPlansResolver["Wix Pricing Plans Resolver<br/>lib/wix/plans.ts"]
        ReviewsCache["Google Reviews Window Cache<br/>lib/reviews/ - Per-isolate 06:00/17:00 Israel window, 15s boundary cooldown & redacted key logs"]
    end

    subgraph APILayer["Next.js Route Handlers (33 Route Files)"]
        BookingAPIs["Booking, Gift Card and Capacity APIs<br/>GET /api/slots (Wix-mode throttled 25/1m burst & 120/10m + 20s plain-value cache) • GET /api/packages<br/>POST /api/checkout (Wix Gift Cards; 409 for bookings) • ALL /api & ALL /api/[...slug] (404 JSON catch-all)"]
        SubscriptionAPIs["Subscription Checkout API<br/>POST and GET /api/subscriptions/checkout<br/>Throttled 10/10m per client address"]
        MemberAPIs["Member Flight Deck & Crew Club APIs<br/>GET /api/my-bookings (Bookings Reader V2 + Calendar V3; 503 on transient Wix auth error)<br/>GET /api/loyalty/account (?include=referral,vouchers) • GET /api/loyalty/referral • POST /api/loyalty/referral/claim<br/>POST /api/loyalty/convert-coupon • POST /api/loyalty/convert-gift-card • POST /api/loyalty/guest-benefits (coarse kinds only)"]
        ContentAPIs["Content, Offers and Diagnostics APIs<br/>GET /api/blog • GET /api/offers/capabilities (birthday + wixLoyaltyEnabled) • GET /api/diagnostics/client-address • GET /api/reviews (reviews-ip 60/1m, no-store when empty/untranslated)"]
        InquiryAPIs["Public Inquiry and Refund APIs (SendGrid)<br/>POST /api/contact • POST /api/workshops • POST /api/ground-school/inquiries<br/>POST /api/refund-requests (pre-schema honeypot 400, acknowledged: false unverified, 409 retry, 503 fail-closed throttle)"]
        WixAPIs["Wix Pricing, Loyalty, Verification and Booking APIs<br/>POST /api/wix/bookings/checkout (throttled 30/10m)<br/>POST /api/wix/vouchers/verify (read-only, throttled 20/10m per IP, indexed $hasSome lookup)<br/>POST /api/wix/birthday/claim • POST /api/wix/loyalty/claim (cash offset or add-on-bound upgradeId hold + rollback)<br/>POST /api/wix/loyalty/reconcile-holds (20m hold release) • POST /api/wix/loyalty/referrals/settle (24h Gift Card cron)<br/>GET /api/wix/loyalty/health (6-API read-only scope & program probe)<br/>POST /api/wix/loyalty/webhooks/order-paid • POST /api/wix/loyalty/webhooks/order-reversed (RS256)<br/>POST /api/wix/birthday-pricing/v1/calculate-price (birthday + fixed-shekel/upgrade loyalty)<br/>POST /api/wix/ecom-validations/v1/get-violations (alias /get-validation-violations)"]
    end

    subgraph ExternalServices["External Services"]
        WixHeadless["Wix Headless Platform<br/>Bookings, Cart V2, Gift Cards, Pricing Plans, Coupons, Loyalty V1, Referral V1, Site Members, Blog V3"]
        SendGridService["SendGrid v3 Mail API<br/>Contact, Workshop, Ground School & Refund Notifications"]
        GooglePlaces["Google Business Profile v4, Places and Translation API<br/>GBP v4 (50/page) with Places fallback • Per-isolate 06:00/17:00 Israel window cache, 15s cooldown & redacted logs"]
    end

    UserNode --> ThemeEngine --> I18nEngine
    I18nEngine --> HomeRouteGate
    I18nEngine --> StorefrontUI
    I18nEngine --> SubPortalUI

    HomeRouteGate --> EdgeProxy
    StorefrontUI --> EdgeProxy
    SubPortalUI --> EdgeProxy
    EdgeProxy --> CanonicalRedirects
    EdgeProxy --> PublicPages
    EdgeProxy --> MemberPages

    StorefrontUI --> BookingAPIs
    SubPortalUI --> SubscriptionAPIs
    PublicPages --> ContentAPIs
    PublicPages --> InquiryAPIs

    BookingAPIs --> KantorovichEngine
    BookingAPIs --> MissionCalc
    SubscriptionAPIs --> WixPlansResolver
    BookingAPIs --> WixAPIs

    BookingAPIs --> WixHeadless
    SubscriptionAPIs --> WixHeadless
    MemberAPIs --> WixHeadless
    WixAPIs --> WixHeadless
    InquiryAPIs --> SendGridService
    ContentAPIs --> ReviewsCache
    ReviewsCache --> GooglePlaces
```

### Edge Security & Request Proxy boundary (`proxy.ts`)

Next.js 16 request routing, security enforcement, and locale handling are anchored in [`proxy.ts`](proxy.ts) at the repository root:
1. **Per-Request Content Security Policy (CSP)**: Generates a cryptographically strong UUID base64 nonce (`x-nonce`) for every HTML document request, binding `script-src 'self' 'nonce-{nonce}' 'strict-dynamic'` while allowing necessary image hosts (`lh3.googleusercontent.com`, `static.wixstatic.com`), media hosts (`'self'`, `https://video.wixstatic.com`), connect hosts (`'self'`, `https://www.wixapis.com`, `https://edge.wixapis.com`, plus dev websockets and conditional Keploy collector `connect-src`/`worker-src` when `NEXT_PUBLIC_KEPLOY_INGEST_KEY` is configured via `isKeployCaptureEnabled()`, while `next.config.mjs` bundles `@keploy/capture-sdk` only when both `ENABLE_KEPLOY_CAPTURE=true` and `NEXT_PUBLIC_KEPLOY_INGEST_KEY` are set), `form-action 'self'`, and Google Maps frames.
2. **Wix Multilingual Locale Routing & Preview Headers**: Excludes `/api/*` from locale rewriting, returns HTTP `404` JSON (`Cache-Control: no-store`) for `/<lang>/api/*` (while `app/api/[...slug]/route.ts` catches unknown `/api/*` paths with `404` JSON and `Cache-Control: no-store`), normalizes secondary locale URL paths (`/en/...`, `/fr/...`, etc.) to the internal Next.js route tree while stamping `x-simdream-locale` together with a per-instance `x-simdream-locale-mark` (`PROXY_INSTANCE_LOCALE_MARK`) so forged client `x-simdream-locale` headers on root URLs are stripped while internal rewrites are preserved, and emits `X-Robots-Tag: noindex, nofollow, noarchive` + `X-SimDream-Release: v<version>` on `*.wix-site-host.com` preview hosts.

### Checkout & API boundary

SimDream runs on a **pure Wix Headless + SendGrid** architecture (legacy Supabase/Postgres, Stripe, `/admin`, `/auth/*`, and `checkout-shadow.ts` were retired in PR #437):
- `POST /api/checkout` handles server-side **Wix Gift Card** checkout (`kind: 'voucher'`, throttled `10/10m` per IP via `lib/wix/checkout-start-throttle.ts`, 5-minute isolate cache on `listWixGiftCardProducts()`) and rejects `kind: 'booking'` with HTTP `409`.
- Flight bookings validate the chosen slot through `POST /api/wix/bookings/checkout` (throttled `30/10m`), switch `/api/slots` to the upgraded duration's own schedule grid on promotional tier bump-ups (`resolveScheduleDurationMinutes()` + `SlotAdjustmentBanner`), create a visitor-owned Wix Booking with native `bookedAddOns` (`lib/wix/native-addons.ts`), build Cart V2 (attaching the consent/birthday note via `buildWixConsentNote`), calculate the cart, and open Wix-hosted checkout (resetting pending submit locks on mobile bfcache `pageshow`).
- Outbound idempotent reads enforce strict deadlines (`lib/http/timeouts.ts`: 5s member-token check, 8s Wix/Google reads, 20s full availability query), while mutating Wix cart/checkout writes carry no artificial client timeout. Stateful server-side Wix writes (`createWixGiftCardCheckout`, `createPlanCheckoutUrl`) instantiate a fresh per-request `createWixClient()`.
- Same-origin checks (`lib/security/same-origin.ts`) accept one-way `http:`→`https:` upgrades behind TLS-terminating proxies plus Wix immutable preview prefixes (`^[a-z0-9]{4,16}$-`) of the receiving `.wix-site-host.com` host strictly when `Sec-Fetch-Site: same-origin`. Rate limiting runs in isolated per-scope bounded per-isolate memory (`lib/security/rate-limit.ts`, `64` max scopes × `2,000` max buckets/scope; unconfigured production collapsed to `'unknown-client'`). Public inquiry routes (`/api/contact`, `/api/workshops`, `/api/ground-school/inquiries`) absorb filled honeypots silently while `/api/refund-requests` checks `isHoneypotFilled` before schema validation and rejects filled honeypots with a generic HTTP `400 { error: 'Invalid request.' }`, returns `acknowledged: false` on unverified public submissions (never emailing caller-supplied addresses), returns HTTP `409` + `Retry-After: 5` on concurrent pending retries, and fails closed `503` on rate-limiter errors; all four fail closed (`503`) in production when `SENDGRID_API_KEY` is missing or delivery fails.

**Wix capacity enforcement (`lib/wix/capacity-preserving-availability.ts`, `availability-adapter.ts`, `bookings-reader.ts`).** `/api/slots`, checkout preflight and the pricing provider share `getWixCapacityPreservingSlots()`: raw Time Slots V2 (backed by a 5-minute plain-value isolate cache on `listWixServices()`) for one representative sellable service per distinct duration (`30/45/60/90/120` = 5 calls, always including the exact selected service and native add-ons), a single 48-hour contact-free **`CONFIRMED` + `PENDING`** Bookings Reader V2 query (`{ 'booking.status': { $ne: 'CREATED' } }`, `includePreviousDay: true`, enforcing `AVAILABILITY_TOTAL_TIMEOUT_MS` + failing closed with `502` on missing pagination cursors or page-limit overflow, authenticating via `WIX_BOOKINGS_READ_API_KEY` or plain-value cached Wix Managed Hosting OAuth2 tokens with `authEpoch` stale-write guard in `lib/wix/managed-app-auth.ts`), and duration-stepped starts (`effectiveDuration + 15m` turnaround inside each free Wix window with `dayClose` computed across `sellableAvailability` and trailing-booking clearance, continuous `maxAvailableMinutes` computed in `computeWixMaxAvailableMinutes()` clamped to `dayCloseMinutes` and 15m next-booking clearance with DST fall-back duration preservation, narrow 5-minute exception for `30m`/`45m` when 15-minute clearance loses every slot in a tight window, Sun–Tue `10:00–18:00` inclusive enforcement on `pkg-promo-45`, and closed-day / off-grid / merged open-interval signed-slot checks so add-on projection never crosses Wix non-booking blocks) that protect adjacent Wix-bookable sessions. Public `/api/slots` reads use a plain-value 20s TTL cache in process (no cross-request Promise coalescing, for Cloudflare Workers `workerd` safety; `Cache-Control: public, max-age=15, stale-while-revalidate=15`), while checkout and pricing callbacks always read live Wix state with no local fallback in production.

### Wix Site Members identity and Flight Deck boundary

Native **Wix Site Members** OAuth is the sole member login mechanism. `/login`, subscription purchase, and the subscription panel share a PKCE launch routine in `lib/auth/auth-context.tsx`; the Wix-hosted page returns to `/wix/members/callback`, which stores a tab-scoped member session and refreshes the React profile. Guest checkout does not depend on this state. In the browser, `@wix/sdk` (`lib/wix/member-client.ts`, with unused `plansV3` removed) is lazy-loaded via `lib/wix/member-client-config.ts` only when `hasStoredWixMemberSession()` (case-insensitive `'member'` refresh-token role) is true or sign-in/logout runs (~61 KiB gz saved for anonymous visitors); `BookingStorefrontView.tsx` lazy-loads `AmazonFlightStorefront` via `next/dynamic`, and `components/contact/use-contact-url-prefill.ts` dynamically imports `subscription-passes` and `experience-routes`.

For `/dashboard`, the browser sends its short-lived member access token to `GET /api/my-bookings` (throttled `30/10m`, `private, no-store`; `/dashboard` clears stale member sessions on 401). `lib/auth/request-auth.ts` validates that token directly with Wix's current-member endpoint under a 5-second `AUTH_READ_TIMEOUT_MS` deadline (`lib/wix/member-auth.ts` returns `null` → `401` only on malformed tokens or Wix `401`/`403`, and throws `WixMemberAuthUnavailableError` → `503` on transient Wix 5xx/429/network/timeout errors) before `lib/wix/member-bookings.ts` combines **Wix Bookings Reader V2** (for the verified member's `contactId`, email, or `createdBy.memberId`, excluding `CREATED` drafts) and Wix Calendar V3 (`memberId/me`), deduplicated by ID + slot status. The result is a read-only Wix appointment projection (title, status, date, time, and duration only); active Pricing Plan orders render in the shared `WixMemberSubscriptionPanel`.

### SimDream Crew Club Loyalty & Unified Pricing Provider boundary

Live Crew Club operations (`docs/LOYALTY_PROGRAM_SPEC.md`, Rev 10 — Option 1 Flight Points Economy + Option B Native Wix Loyalty/Referral V1, live in `v1.57.0`–`v1.62.0`, legal `LEGAL_DOCUMENT_VERSION = '2026-12-10'` / `CONSENT_VERSION = '2026-12-10.1'`) are gated **fail-closed** behind `WIX_LOYALTY_ENABLED=true` (optional `WIX_LOYALTY_PROGRAM_ID`, `WIX_LOYALTY_FLIGHT_REWARD_ID`, `WIX_LOYALTY_PLAN_REWARD_ID`, `WIX_LOYALTY_WEBHOOK_PUBLIC_KEY`, `WIX_LOYALTY_WEBHOOK_APP_ID`, `WIX_LOYALTY_CRON_SECRET`, and `WIX_LOYALTY_REFERRAL_SECRET`; `lib/wix/loyalty-config.ts`) and surfaced via `GET /api/offers/capabilities` (`wixLoyaltyEnabled`) and synchronously in `BookLayout` (`isWixBirthdayPricingProviderEnabled() && isWixLoyaltyFlagEnabled()` via `ServerIsraelTodayProvider`):
1. **Lightweight Wix Loyalty V1, Rewards/Coupons V1, Referral V1, Gift Cards V1 & 24m Rank History REST adapters (`lib/wix/loyalty.ts`, `lib/wix/loyalty-coupon-convert.ts`, `lib/wix/loyalty-gift-card-convert.ts`, `lib/wix/wix-referral-program.ts`, `lib/wix/loyalty-rank-history.ts`, `lib/wix/gift-card-issuer.ts`):** Authenticate via plain-value per-isolate OAuth tokens (`lib/wix/managed-app-auth.ts`, zero new Wix SDK dependencies), enforce `UPSTREAM_READ_TIMEOUT_MS` on reads while keeping mutating `adjust-points`, `earn-points`, account creation (`getOrCreateWixLoyaltyAccountByContactId`), native reward/coupon creation, and Gift Card creation writes free of client abort timeouts, and automatically roll back deducted Flight Points if coupon/gift-card minting or claim signing fails. Currency is **Flight Points** (`₪1 spent = 1 Flight Point`, never expire; full-price Flight Tracks earn flat `1×` = 1 pt per `₪1`; engagement triggers grant `+50` sign-up, `+50`/channel social follows up to `+150`, and `+150/+250/+400/+600` birthday bonus by rank). `fetchMember24mRankHistory()` aggregates rolling 24-month completed non-corporate bookings (Wix Bookings Reader V2) and `ACTIVE`/`ENDED` Flight Track orders (Wix Pricing Plans V2 List Orders `GET /pricing-plans/v2/orders`) for dual-metric Crew Rank qualification (`Cadet` `0` `1.0×`, `First Officer` `1,500 pts` or 2 flights `1.25×`, `Captain` `3,500 pts` or 4 flights or any 5-pack Track `1.5×`, `Fleet Captain` `6,000 pts` or 7 flights or any 10-pack Track `1.5×` + priority perks; plus 90-day `2×` Currency Bonus on eligible full-price single flights capped at `2.0×`).
2. **Member Flight Deck (`/dashboard`), Crew Club Portal (`/crew-club`) & Wingman Referrals (`/crew-club?ref=`):** `/crew-club` presents a streamlined 6-section conversion layout (`Hero` 3-stat strip + jump links → `#earn` with embedded earning triggers/examples + `2×` bar → `#redeem` with embedded Cockpit Perks → `#ranks` unified 2×2 Rank & Rewards cards → `#wingman` → `#faq` → `#terms` → CTA). On `/dashboard`, upcoming sessions appear first (paginated 5+ toggle), followed by compact `WixMemberSubscriptionPanel` and the tabbed `MemberCrewClubPanel` (`Wallet & Rewards` | `Wingman Referrals` | `Points Activity`), which reads `GET /api/loyalty/account?include=referral,vouchers` (verified member Bearer, throttled `30/10m`, `private, no-store`) to display Flight Points balance + direct checkout link, 24-month Crew Rank progress, 90-day currency window (with best-effort 20-minute hold self-healing inside `resolveMemberCrewClubSnapshot()`), inline rank perks (`MemberRankPerksBar`), recent Flight Points history (`MemberLedgerList`), and active vouchers/gift cards (`MemberVouchersTracker`, distinguishing received vs sent Gift Cards and providing 1-click redeem links). `MemberVoucherConverter` posts to `POST /api/loyalty/convert-coupon` (`10/10m`, same-origin, 4 KiB cap) to redeem Flight Points via native tier-matched Wix Loyalty Rewards/Coupons V1 into single-use, transferable, non-stackable, never-expiring Wix Coupons: tiered **SimDream Flight Voucher** (`scope: 'flight'`, `bookings`, min `₪450`: `600→₪50`, `1,000→₪100`, `1,400→₪150`, `1,800→₪200`) or tiered **SimDream Flight Track Voucher** (`scope: 'plan'`, `pricingPlans`, min `₪2,500`, up to `+54%` bonus value: `1,500→₪200`, `2,700→₪400`, `4,200→₪650`, `5,200→₪800`), or posts to `POST /api/loyalty/convert-gift-card` (`10/10m`, same-origin, 4 KiB cap) to mint an Unlimited **`₪200`** Wix Friend Gift Card (`2,200 pts`, `FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`, no 30-day cap, clean `personalizedMessage` free of internal ledger tags, `readOnly: false` on `send-email`, and `codeObfuscated` guard). `MemberWingmanReferralCard` calls `GET /api/loyalty/referral` (`30/10m`, verified member Bearer) to issue a native Wix Referral Program V1 code (or zero-DB Web Crypto HMAC-SHA-256 fallback `CREW-REF-*`, `lib/wix/loyalty-referral-token.ts`) once the pilot has `>= 1` qualifying flight or earned points and shows Gift Cards V1–backed `annualRewardedCount` plus `pendingCount` badge; referred friends open `/crew-club?ref=` (`WingmanFriendClaimCard`, with optional `friendName` input and referrer-token guard) and submit `POST /api/loyalty/referral/claim` (`10/10m` / `40/10m` shared, same-origin, 4 KiB cap; `lib/wix/loyalty-referral.ts` + `lib/wix/loyalty-referral-wix.ts` + `lib/wix/loyalty-referral-contacts.ts`), which accepts native 12-char Wix Referral V1 codes (`isWixNativeReferralCode`) or signed `CREW-REF-*` codes, blocks self-referrals (Contacts V4 email/phone), existing pilots (Bookings Reader V2 `CONFIRMED`), and annual cap (returning HTTP `409` with distinct `data.code`: `self-referral`, `existing-customer`, `annual-cap`, rendered by `WingmanFriendClaimCard` in 7 languages), mints a single-use `₪50` `WINGMAN-*` Bookings coupon with **90-day TTL**, and upserts/labels the friend in Wix Contacts V4 (`"Wingman Referred"`). `POST /api/wix/loyalty/referrals/settle` (`15/10m`, constant-time `WIX_LOYALTY_CRON_SECRET` Bearer) scans `POST /ecom/v1/orders/search` paid orders `>= 24h` post-flight (`>= 60m`, `10/yr` cap), mints a never-expiring `₪100` Wix Gift Card V1 (`idempotencyKey: referral-gc:<orderId>`), and sends best-effort SendGrid email delivery (`lib/wix/loyalty-referral-email.ts`).
3. **Booking Checkout (`/book` & `/book/success`):** `useBookingLoyalty` and `LoyaltyRedeemToggle` (`components/booking/`) offer mutually exclusive 1-click Flight Points cash offset at `10 pts = ₪1` (min `250 pts = ₪25`, capped at `Math.min(30% peak / 50% off-peak of subtotal, ₪300)` via `REDEEM_MAX_SINGLE_FLIGHT_ILS = 300` / `3,000 pts`; off-peak = Sun–Tue `10:00–18:00`) **or** Burn Path #3 add-on-bound Cockpit Perks (`450 pts` Extra Jumpseat `extra_jumpseat`, `900 pts` Off-Peak `+30m` `offpeak_plus_30m`, `1,100 pts` Off-Peak Cold & Dark / X-Wind/IFR `offpeak_module`, validated via `isUpgradeEligibleForSelection()`) respecting strict No Double Discounts. Anonymous returning guests entering their email on `/book` are nudged via `GuestLoyaltyBenefitsBanner` / `useGuestLoyaltyBenefits` → `POST /api/loyalty/guest-benefits` (privacy-safe lookup returning only boolean `hasBenefits` without leaking balances, linking to `/login?returnTo=`). On submit, `lib/booking/client/wix-loyalty-claim.ts` (with 5-minute in-memory claim reuse `LOYALTY_CLAIM_REUSE_MS` and `loyaltyUpgradeId` draft-key binding in `buildWixCheckoutDraftKey()`) calls `POST /api/wix/loyalty/claim` (`10/10m`, same-origin + verified member Bearer), which places an atomic point hold (`redeemPoints` or `upgradeSpec.pointsCost` via `formatLoyaltyHoldDescription`) and mints a fixed-shekel `promoKind: 'loyalty'` HMAC claim (`c` discount, `h` hold id, optional `u` `upgradeId`, mandatory `i` contact identity keys) in the shared `WIX_BIRTHDAY_CLAIM_FIELD_ID` field. `/api/wix/birthday-pricing/v1/calculate-price` re-verifies package eligibility, Burn Path #3 off-peak & `pkg-ultimate-90` constraints, and cash-offset caps (`REDEEM_MAX_SINGLE_FLIGHT_ILS = 300`), while `/api/wix/ecom-validations/v1/get-violations` (legacy alias `/api/wix/ecom-validations/v1/get-validation-violations`, with Bookings Reader V2 `additionalFields` lookup) blocks stacking any claim with a promo coupon. Signed-out guests on `/book/success` see `GuestCrewClubPrompt` inviting them to activate a member account.
4. **RS256 Order Settlement Webhooks, Self-Healing 20m Holds, Live Health Probe & Scheduled Maintenance (`lib/wix/loyalty-webhooks.ts`, `lib/wix/loyalty-settlement.ts`, `lib/wix/loyalty-hold-reconcile.ts`, `lib/wix/loyalty-health.ts`, `scripts/staging-suites/loyalty.mjs`, `.github/workflows/loyalty-maintenance.yml`):** `POST /api/wix/loyalty/webhooks/order-paid` and `POST /api/wix/loyalty/webhooks/order-reversed` verify Wix Webhooks V2 RS256 compact JWTs (reusing `WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY`/`_APP_ID` unless overridden by `WIX_LOYALTY_WEBHOOK_*`), inspect line-item claims beyond the 10-minute checkout TTL via `verifyPromotionClaimForSettlement()`, and run `settlePaidOrderLoyalty()` (`earn:<orderId>`, including Option 1 `₪1 = 1 Flight Point` single flights and flat `1×` Flight Track Plan earn via `calculatePlanOrderCreditsEarn()`, 0 earn on loyalty holds/birthday/discounted orders) and `reverseOrderLoyalty()` (`restore:<orderId>` restoring `pointsCost` only on `upgradeId` claims + `revoke:<orderId>`, clamped to current balance). `reconcileExpiredLoyaltyHolds()` (`POST /api/wix/loyalty/reconcile-holds`, `15/10m`, authenticating either constant-time `WIX_LOYALTY_CRON_SECRET` Bearer + `{ contactId }` or a same-origin verified member Bearer) releases unresolved holds older than 20 minutes with no matching `CONFIRMED` booking (`hold-release:<holdId>`), requiring zero external database. `GET /api/wix/loyalty/health` (`wix-loyalty-health-ip`, `15/10m`, constant-time `WIX_LOYALTY_CRON_SECRET` Bearer) runs a read-only probe across config flags and all 6 live Wix backend APIs (Loyalty Programs V1, Loyalty Accounts V1, Gift Cards V1, eCom Orders V1, Pricing Plans V2 List Orders `GET /pricing-plans/v2/orders`, and Bookings Reader V2); `.github/workflows/loyalty-maintenance.yml` runs every 6 hours (`23 */6 * * *` UTC on `ubuntu-slim`) to execute referral settlement and this health check, and `npm run test:staging:loyalty` verifies the live staging security matrix, public placements, legal Clause 16, optional member reads, and optional live health probe without mutating staging state.

### Wix Pricing Plans & flight subscriptions checkout boundary

Flight tracks are single-payment, 12-month commercial packages: four consumer tracks (`flight-foundations-5x60`, `advanced-captain-5x90`, `atpl-concepts-10x60`, `airline-readiness-10x90`, sold on `/subscriptions` and the `/experiences` Flight Tracks tab) and two PRO tracks (`pro-interview-3x90`, `pro-interview-5x60`, sold on `/pro#pro-tracks` only), all wired through the shared `components/subscriptions/useSubscriptionCheckout.ts` hook. Checkout does not run through the one-off simulator slot booking engine:
1. `POST /api/subscriptions/checkout` receives the validated subscription pass ID.
2. `lib/wix/plans.ts` resolves the matching Wix Pricing Plan (checking the static `WIX_PLAN_IDS` map, populated by `WIX_PLAN_ID_*` with `NEXT_PUBLIC_WIX_PLAN_ID_*` browser fallbacks, then dynamically scanning live public plans backed by a 5-minute plain-value cache on `listWixPlans()`).
3. `createPlanCheckoutUrl()` calls `@wix/redirects` `client.redirects.createRedirectSession({ paidPlansCheckout: { planId } })` with `thankYouPageUrl: /subscriptions/thank-you` and `postFlowUrl` set via `subscriptionPassReturnPath(pass)` (`/pro#pro-tracks` for PRO tracks or `/subscriptions#<id>` for consumer tracks).
4. If a plan is not yet published in Wix, the API gracefully falls back to Captain Dispatch (`/contact?subject=subscription&plan=...&notice=dispatch_assisted`) rather than failing closed with HTTP 500.

---

## 2. Adaptive Booking Engine Architecture (Recreational vs Noise-Free PRO vs Subscriptions)

### 2A. The 3 Customer Booking Journeys (Human-Readable Overview)

```mermaid
flowchart TD
    Customer["Customer visits Booking Engine"] --> ChooseTrack{"Select Flight Track"}

    subgraph TrackA["Recreational Flights (3-Step Storefront + 2-Step World Trio Fast-Track)"]
        ChooseTrack -->|Recreational| Step1A["1. Choose Mission, Date and Time<br/>7-language mission names and live capacity"]
        Step1A -->|Standard flow| Step2A["2. Add Cockpit Missions<br/>Cold and Dark, Crosswind, Extreme Airports"]
        Step1A -->|Bookable World Trio 90m/₪850 fast-track| Step3A
        Step2A --> UpgradeAlert{"Promotional Upgrade?"}
        UpgradeAlert -->|Yes| BumpNotice["Smart Tier Bump-up<br/>Auto-upgrades package and switches grid"]
        UpgradeAlert -->|No| Step3A
        BumpNotice --> Step3A["3. Pilot Manifest and Payment<br/>Wix Hosted Checkout"]
    end

    subgraph TrackB["Commercial PRO and Fear of Flying (Serene 2-Step)"]
        ChooseTrack -->|Professional or Fear of Flying| Step1B["1. Operational Slot Selection<br/>Zero consumer add-on distractions"]
        Step1B --> Step2B["2. Pilot Manifest and Confirm<br/>Serene noise-free checkout"]
    end

    subgraph TrackC["Multi-Session Subscriptions (1-Click Portal)"]
        ChooseTrack -->|Annual Subscription| SubPick["Select Flight Pack (4 Consumer + 2 PRO Tracks)<br/>5x60m, 5x90m, 10x60m, 10x90m, 3x90m PRO, or 5x60m PRO"]
        SubPick --> SubPay["Wix Pricing Plans Checkout<br/>Instant account credentialing"]
    end
```

---

### 2B. Adaptive Booking Pipeline & Upgrade State Machine (Professional Deep-Dive)

```mermaid
flowchart TD
    Start["User Lands on /book or /subscriptions"] --> DetectPackage{"Package Category Check"}

    subgraph NoiseFreeFlow["Noise-Free 2-Step Flow (PRO and Fear of Flying)"]
        DetectPackage -->|category = training| ProConfig["Auto-Select: PRO Tiers (60/90/120 PRO)<br/>Pilot Level: ATPL"]
        DetectPackage -->|category = fear_of_flying| FearConfig["Auto-Select: Fear of Flying Course<br/>Pilot Level: Beginner"]
        ProConfig --> Step1Pro["Step 1: Date and Operational Slot Selection"]
        FearConfig --> Step1Pro
        Step1Pro --> SuppressAddons["Step 2 Suppressed: Zero Recreational Add-ons<br/>Addon array forced empty"]
        SuppressAddons --> Step3Pro["Step 2 Direct: Pilot Manifest and Checkout"]
    end

    subgraph RecreationalFlow["Full 3-Step Storefront + 2-Step World Trio Fast-Track (Recreational Consumer)"]
        DetectPackage -->|category = recreational| RecConfig["Display 7-Language Mission Catalog via PackageSelectorStrip<br/>30m, 45m, 60m, 90m, 120m (or locked 90m/₪850 World Trio)"]
        RecConfig --> Step1Rec["Step 1: Date and Slot Selection<br/>Live Runway Capacity Bar"]
        Step1Rec -->|Standard recreational| Step2Rec["Step 2: Cockpit Add-ons and Upgrades<br/>Max 2 mission add-ons via mission-upgrade-promo.ts"]
        Step1Rec -->|World Trio fast-track| Step3Rec
        Step2Rec --> GridSwitchCheck{"Promotional Bump-Up Triggered?"}
        GridSwitchCheck -->|30m+1 to 60m, 45m/60m+1 to 90m, any+2 to 120m| ResolveGrid["Option A Grid Duration Switching<br/>resolveScheduleDurationMinutes and SlotAdjustmentBanner"]
        GridSwitchCheck -->|No add-on upgrade| Step3Rec["Step 3: Pilot Manifest and Checkout"]
        ResolveGrid --> Step3Rec
    end

    subgraph SubscriptionFlow["Flight Tracks Checkout Flow (/subscriptions, /experiences, /pro#pro-tracks)"]
        DetectPackage -->|category = subscriptions| SubConfig["Display 4 Consumer Tracks (/subscriptions & /experiences)<br/>and 2 PRO Tracks (/pro#pro-tracks) — Airline Pilot Coaching"]
        SubConfig --> SubAction["User clicks Buy Subscription"]
        SubAction --> SubCheckout["POST /api/subscriptions/checkout"]
    end

    Step3Pro --> SubmitCheckout["Checkout Handoff<br/>Wix Bookings & Cart V2 Hosted Checkout"]
    Step3Rec --> SubmitCheckout
    SubCheckout --> WixRedirectFlow["Wix Pricing Plans Hosted Checkout via redirects API"]
```

---

## 3. Kantorovich Tiled Interval Scheduler Architecture

### 3A. Zero-Waste Scheduling Principle (Human-Readable Overview)

```mermaid
flowchart LR
    subgraph DailyHours["Operating Window"]
        DailyTime["09:00 to 24:00 Daily<br/>15 Hours (900 Minutes) Continuous Cockpit Availability"]
    end

    subgraph BufferMath["Turnaround Buffer Math"]
        FlightDuration["Flight Session<br/>30m, 45m, 60m, 90m, 120m"] --> AddBuffer["Turnaround Buffer<br/>+15m standard, +30m for 120m Grand Tour"]
        AddBuffer --> TotalBlock["Total Reserved Block<br/>45m, 60m, 75m, 105m, 150m"]
    end

    subgraph ZeroWaste["Zero-Waste Slot Optimization"]
        TotalBlock --> Algorithm["Dynamic Programming Tiling<br/>Validates that remaining time slots stay sellable"]
        Algorithm --> Outcome1["Perfect Slot Fit -> Green Instant Booking"]
        Algorithm --> Outcome2["Orphan Gap Avoided -> Refuses Fragmentation"]
    end
```

---

### 3B. Dynamic Programming Tiling Engine Pipeline (Professional Deep-Dive)

```mermaid
flowchart LR
    subgraph Windows["1. Operating Windows"]
        AllDays["Sun-Sat: 09:00-24:00 (900 min capacity)"]
    end

    subgraph CapacityMap["2. Buffer Reservation Map"]
        B30["30 min Flight -> 45 min Block"]
        B45["45 min Flight -> 60 min Block (Daytime Only)"]
        B60["60 min Flight -> 75 min Block"]
        B90["90 min Flight -> 105 min Block (Flat ₪850 Tariff)"]
        B120["120 min Flight -> 150 min Block"]
        B240["240 min Workshop -> 255 min Block"]
    end

    subgraph ValidationEngine["3. Dynamic Programming Tile Engine"]
        Candidates["Local mode: Generate 15-Minute Raster Candidate Starts<br/>Wix mode: Time Slots + authenticated confirmed intervals"]
        CollisionCheck{"Collides with Existing Booking?"}
        WindowCheck{"Exceeds Closing Time?"}
        PromoCheck{"45m Promo outside Sun-Tue daytime?"}
        ZeroWasteDP{"canTileIntervalZeroWaste and minSellableGaps<br/>Can free space stay sellable? Allows flush closing tail"}
    end

    subgraph FrontendState["4. Resilient Frontend UI"]
        SlotsAvailable["Slots Available -> Green Pills with Smart Pairing Badge"]
        SoldOutState["0 Slots Today -> Amber Badge in DOM<br/>Actionable Recovery: Check Next Day"]
    end

    Windows --> Candidates
    CapacityMap --> Candidates
    Candidates --> CollisionCheck
    CollisionCheck -->|No| WindowCheck
    WindowCheck -->|No| PromoCheck
    PromoCheck -->|No| ZeroWasteDP
    ZeroWasteDP -->|Valid| SlotsAvailable
    CollisionCheck -->|Yes| SoldOutState
    WindowCheck -->|Yes| SoldOutState
    PromoCheck -->|Yes| SoldOutState
    ZeroWasteDP -->|Leaves Fragment Gap| SoldOutState
```

---

## 4. Payment & Checkout Lifecycle Sequence Diagrams

### 4A. Primary Wix Headless Checkout Flow (Sequence Diagram)

When `WIX_AVAILABILITY_ADAPTER_ENABLED=true` (the production-standard configuration), booking checkout delegates to Wix Bookings, native duration-extending add-ons, and Wix Hosted Checkout:

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Customer / Pilot
    participant Browser as Booking Front-End (/book)
    participant NextAPI as Next.js API (/api/wix/bookings/checkout)
    participant WixEngine as Wix Bookings and Cart V2
    participant HostedCheckout as Wix Hosted Checkout

    Customer->>Browser: Selects Package, Date, Slot and Add-ons
    Browser->>NextAPI: POST /api/wix/bookings/checkout (validate slot with upgraded duration)
    NextAPI->>WixEngine: Check live time slots and availability
    WixEngine-->>NextAPI: Confirms slot is unreserved and valid
    NextAPI-->>Browser: HTTP 200 { valid: true, slot, businessLocation }

    Browser->>WixEngine: Create draft Booking with native bookedAddOns
    Browser->>WixEngine: Create Cart V2 containing booking line item
    opt Wix Coupon or Gift Card entered
        Browser->>WixEngine: Apply Coupon or Gift Card to Cart V2
    end
    WixEngine-->>Browser: Calculated Cart total with server discounts
    Browser->>HostedCheckout: Redirect customer to secure Wix Hosted Checkout
    Customer->>HostedCheckout: Completes payment
    HostedCheckout-->>Browser: Redirects to /book/success with confirmed booking
```

---

### 4B. Wix Pricing Plans & Subscriptions Checkout Flow (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Customer / Pilot
    participant Browser as Storefront (/subscriptions, /experiences or /pro)
    participant API as Next.js API (/api/subscriptions/checkout)
    participant WixClient as Wix Client (lib/wix/plans.ts)
    participant Wix as Wix Headless (Pricing Plans V3)
    participant Payment as Wix Hosted Checkout
    participant Return as Browser (/subscriptions/thank-you)

    Customer->>Browser: Selects Subscription (e.g. 5x90 Advanced Captain) and Clicks Buy
    Browser->>API: POST /api/subscriptions/checkout { planId: "advanced-captain-5x90" }
    activate API
    API->>WixClient: resolveWixPlanId("advanced-captain-5x90")
    WixClient->>Wix: Query Public Plans (matching price ₪3,390 or title)
    Wix-->>WixClient: Returns Plan GUID or matches static WIX_PLAN_IDS
    WixClient->>Wix: client.redirects.createRedirectSession({ paidPlansCheckout: { planId } })
    Wix-->>WixClient: Returns redirect session with full URL
    WixClient-->>API: Returns hosted checkout URL
    API-->>Browser: HTTP 200 { checkoutUrl: "https://...wix-site-host.com/..." }
    deactivate API
    Browser-->>Customer: Redirects customer to hosted payment page
    Customer->>Payment: Completes payment with configured provider
    Payment-->>Return: Redirects to /subscriptions/thank-you with planOrderId
    Return-->>Customer: Renders confirmation and session scheduling instructions
```

---

## 5. Bidirectional 7-Language Architecture (i18n)

### 5A. Multilingual User Experience (Human-Readable Overview)

```mermaid
flowchart TD
    UserLang["Visitor selects preferred language"] --> LangSwitch["Instant Client Language Switcher"]

    subgraph RTLGroup["Right-to-Left (RTL) Layouts"]
        LangSwitch --> HE["Hebrew (Default)<br/>Natural right-to-left layout and typography"]
        LangSwitch --> AR["Arabic<br/>Natural right-to-left layout and typography"]
    end

    subgraph LTRGroup["Left-to-Right (LTR) Layouts"]
        LangSwitch --> EN["English"]
        LangSwitch --> RU["Russian"]
        LangSwitch --> FR["French"]
        LangSwitch --> ES["Spanish"]
        LangSwitch --> DE["German"]
    end

    subgraph TelemetryRule["Aviation Telemetry Exception"]
        HE -.-> CockpitData["Aviation METAR Weather, Radio Frequencies and Slots<br/>Always strictly rendered in LTR for international aviation compliance"]
        AR -.-> CockpitData
    end
```

---

### 5B. Technical i18n Engine & Directionality Isolation (Professional Deep-Dive)

```mermaid
flowchart TD
    subgraph LangContext["LanguageContext and Provider"]
        SelectedLang["Active Language State stored in localStorage"]
    end

    subgraph Languages["Supported 7 Languages"]
        HE["Hebrew: he - RTL - dir=rtl"]
        AR["Arabic: ar - RTL - dir=rtl"]
        EN["English: en - LTR - dir=ltr"]
        RU["Russian: ru - LTR - dir=ltr"]
        FR["French: fr - LTR - dir=ltr"]
        ES["Spanish: es - LTR - dir=ltr"]
        DE["German: de - LTR - dir=ltr"]
    end

    subgraph StrictRules["Architectural and Isolation Rules"]
        Rule1["No isRTL text hacks: Always query translations dictionary"]
        Rule2["Zero Unicode Contamination: Verified via automated regex scan"]
        Rule3["Telemetry Isolation: Aviation METAR, Frequencies and Slots in dir=ltr"]
    end

    subgraph Output["Localized View"]
        DOM["Clean DOM Render with Precise Typography and Directionality"]
    end

    SelectedLang --> HE
    SelectedLang --> AR
    SelectedLang --> EN
    SelectedLang --> RU
    SelectedLang --> FR
    SelectedLang --> ES
    SelectedLang --> DE

    HE --> StrictRules
    AR --> StrictRules
    EN --> StrictRules
    RU --> StrictRules
    FR --> StrictRules
    ES --> StrictRules
    DE --> StrictRules

    StrictRules --> DOM
```

---

## 6. Automated Quality Framework & Testing Pipeline (TESTING.md)

### 6A. From Commit to Release Quality Gates (Human-Readable Overview)

```mermaid
flowchart LR
    DevCommit["Code Commit"] --> Gate1["1. Fast Math and Typecheck<br/>Vitest 191 files (3,325 tests) and TypeScript strict"]
    Gate1 --> Gate2["2. Sandboxed Production Build<br/>Isolated build to .next-test directory"]
    Gate2 --> Gate3["3. Real Browser Validation<br/>Playwright across 5 browsers and Axe-Core A11y"]
    Gate3 --> Gate4["4. Load and Web Vitals<br/>Autocannon concurrency and Lighthouse CWV"]
    Gate4 --> DeployProd["Safe Production Tag and Deployment"]
```

---

### 6B. Comprehensive Testing Topology (Professional Deep-Dive)

```mermaid
flowchart TD
    Trigger["npm run test:quick or npm run test:all"] --> EnvCheck["Sandboxed Test Environment<br/>NEXT_DIST_DIR=.next-test<br/>ALLOW_IN_MEMORY_STORE=true"]

    subgraph Stage1["1. Static and Fast Unit Verification (Vitest)"]
        Typecheck["TypeScript Strict Check via tsc --noEmit"]
        UnitTests["Vitest Projects (191 Files, 3,325 Tests)<br/>Scheduling math and mission manifests<br/>i18n key parity and unicode purity<br/>Wix Site Member auth contracts<br/>Wix catalog, availability and plans resolution"]
    end

    subgraph Stage2["2. Build and Artifact Verification"]
        SandboxedBuild["Next.js Sandboxed Build<br/>Output to .next-test (Never touches dev .next)"]
        ServerLaunch["Ephemeral Test Server Launch<br/>Isolated port with clean mock state"]
    end

    subgraph Stage3["3. Browser, Usability and Accessibility Suites (Playwright 10 Projects)"]
        BrowserProjects["5 Cross-Browser Projects<br/>Chromium • Firefox • WebKit • Mobile Chrome • Mobile Safari"]
        QualityProjects["5 Quality Dimension Projects<br/>a11y (Axe-Core automated audit, 0 violations)<br/>usability (header-fit, member-i18n, apple-web-app)<br/>security-web (CSP nonce, headers)<br/>resilience (network and timeout fallbacks)<br/>visual (cross-platform snapshots)"]
    end

    subgraph Stage4["4. Performance and Reliability Smoke"]
        LoadSmoke["Autocannon Load Smoke (4 endpoints × 4 connections = 16 concurrent, 10s)"]
        LighthouseAudit["Lighthouse CWV Budgets: Performance, A11y, Best Practices, SEO"]
    end

    EnvCheck --> Stage1
    Stage1 --> Stage2
    Stage2 --> Stage3
    Stage3 --> Stage4
    Stage4 --> QualityReport["Comprehensive Quality Report<br/>test-results/quality-report.md"]
```
