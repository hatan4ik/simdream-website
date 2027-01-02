# Sim Dream LTD — System Architecture & Ownership Map

Visual topology, checkout sequences, and module ownership for **Sim Dream LTD** (`simdream.co.il`), a Pure **Wix Headless** (native Wix Email Transmission V1 + SendGrid fallback) Next.js 16 / React 19 platform deployed on Wix Managed Hosting (OpenNext Cloudflare Worker).

Deep-dive specs live in [`docs/specs/`](docs/specs/), Wix integration details in [`docs/wix/architecture.md`](docs/wix/architecture.md), and operational runbooks in [`docs/ops/`](docs/ops/).

---

## 1. High-Level System Topology

```mermaid
flowchart TD
    User["Customer / Pilot Candidate"] --> EdgeProxy["Edge Proxy (proxy.ts)<br/>CSP Nonce • 7-Locale Rewrites • Preview Headers"]

    subgraph Frontend["Next.js 16 App Router (27 Pages)"]
        EdgeProxy --> PublicPages["Public Storefront (24 Routes)<br/>/, /experiences, /pro, /book, /gifts, /r/[code], /offers, /crew-club<br/>/subscriptions, /workshops, /ground-school, /blog, /rules, /accessibility, /media-release, /refund"]
        EdgeProxy --> MemberPages["Member Area (3 Routes)<br/>/login, /wix/members/callback, /dashboard"]
    end

    subgraph ServerAPIs["Next.js Route Handlers (39 Routes)"]
        PublicPages --> BookingAPI["Booking & Capacity<br/>/api/slots, /api/packages, /api/checkout<br/>/api/wix/bookings/checkout, /api/wix/vouchers/verify"]
        PublicPages --> SubAPI["Subscriptions & Ground School<br/>/api/subscriptions/checkout, /api/ground-school/checkout"]
        PublicPages --> InquiryAPI["Inquiries, Refund & Content<br/>/api/contact, /api/workshops, /api/ground-school/inquiries<br/>/api/refund-requests, /api/refund-requests/lookup, /api/media-release<br/>/api/qr, /api/reviews, /api/blog, /api/offers/capabilities, /rss.xml"]
        MemberPages --> MemberAPI["Member & Crew Club<br/>/api/my-bookings, /api/loyalty/*<br/>/api/wix/loyalty/*, /api/wix/birthday-pricing/*, /api/wix/ecom-validations/*"]
    end

    subgraph External["External Authorities"]
        BookingAPI --> Wix["Wix Headless Cloud<br/>Bookings, Cart V2, Gift Cards, Plans, Coupons, Forms V4<br/>Loyalty V1, Referral V1, Site Members, Blog V3, Contacts V4"]
        SubAPI --> Wix
        MemberAPI --> Wix
        InquiryAPI --> Wix
        InquiryAPI --> Mail["Email Transport (lib/sendgrid-transport.ts)<br/>Wix Email Transmission V1 • SendGrid v3 Fallback"]
        InquiryAPI --> Google["Google Business Profile v4<br/>Places Fallback & Cloud Translation v2"]
        Staff["Flight Dispatcher"] --> WixDash["Wix Dashboard (Back Office)"] --> Wix
    end
```

### Runtime & Edge Boundaries

- **Edge security (`proxy.ts` & `next.config.mjs`):** Generates per-request base64 CSP nonces (`script-src 'self' 'nonce-...' 'strict-dynamic'`), excludes `/api/*` from locale rewrites (returning `404` JSON `no-store` for `/<lang>/api/*` alongside `app/api/route.ts` and `app/api/[...slug]/route.ts`) and excludes `fonts/` from the `proxy.ts` matcher while serving `/fonts/:path*` with `Cache-Control: public, max-age=31536000, immutable` in `next.config.mjs` (`#733`, `#736`), rewrites `/en|ru|fr|ar|es|de/...` prefixes and resolves `/post/<lang>/*` SSR locale headers (`#811`) while validating a lazily initialized `crypto.randomUUID()` `x-simdream-locale-mark` (`workerd` global-scope safe, `#811`), pairs legacy redirects with locale-prefixed `/:lang(en|ru|fr|ar|es|de)/*` `301` redirects in `next.config.mjs` (which also locks `productionBrowserSourceMaps: false` and strips non-error/warn browser logs in prod `#808`), stamps `X-SimDream-Release` unconditionally across hosts (`#811`), and stamps `X-Robots-Tag: noindex, nofollow, noarchive` on `*.wix-site-host.com` preview hosts and `/r/*` redeem paths.
- **Same-origin, hotlink & rate limits (`lib/security/`, `proxy.ts`):** `same-origin.ts` allows one-way internal `http:`→`https:` TLS-termination upgrades behind Wix's edge proxy (and Wix preview prefixes when `Sec-Fetch-Site: same-origin`). `proxy.ts` enforces a `Referer` hotlink guard (`403`) on `/media/*` and `/gift-cards/*` and emits `X-Robots-Tag: noai, noimageai` on `/media/*`, `/gift-cards/*`, and `/brand/*`. `rate-limit.ts` maintains isolated per-scope per-isolate fixed-window maps (`64` scopes × `2,000` buckets; unconfigured prod collapses to `'unknown-client'`), wired through the unified **29-scope** policy table in `lib/security/throttle.ts` (PR `#659`–`#1071` — incl. `wix-loyalty-sweep-ip` `15/10m` / `120/10m` shared `#1071`, `media-release-submit-ip` `6/1h` / `40/1h` shared, `packages-read-ip` & `blog-read-ip` `120/1m` / `600/1m` shared, `gift-cert-redeem-ip` `20/10m` / `120/10m` shared, `wix-loyalty-claim-social-ip` `12/10m` / `60/10m` shared, `refund-lookup-ip` `20/1h` [`100/1h` shared `#764`], `refund-lookup-order` `10/1h`, and `reviews-ip` `60/1m` / `300/1m` shared).
- **Cookie consent (`lib/consent/`, `components/consent/`):** Stored solely in `localStorage` (`simdream_consent`, zero cookies), valid for `CONSENT_RENEWAL_MONTHS` (12m) while matching `CONSENT_VERSION`. Notice mode is default (`CONSENT_CATEGORIES_IN_USE` empty); the fixed `z-[45]` banner publishes `--consent-banner-offset` so sticky booking bars and `scroll-padding-bottom` clear it without CLS.
- **Worker & client bundle hygiene:** Cloudflare Worker compiles to **`7.06 MiB` UTF-8** (`7.57 MiB` `\u`-escaped, `Total Upload: 7,751.15 KiB / gzip: 2,068.12 KiB` on live Staging **`v1.145.1`** `187e2e7c`, Run `53206426818`; `main` at `v1.146.0` `97b56113`; well under the `14.00 MiB` budget via `npm run wix:build`; see [`docs/wix/architecture.md`](docs/wix/architecture.md)). Non-Hebrew large modules (`*Intl`) and `TrackCheckoutModal` (`#832`) load via `next/dynamic(..., { ssr: false })`; `@wix/sdk` is kept strictly for browser PKCE OAuth (`lib/wix/member-client.ts`, lazy-loaded on member auth; `@wix/members`, `@wix/pricing-plans`, and `@wix/redirects` removed and server `lib/wix/client.ts` SDK-free in PR `#656`); per-locale UI strings ship via `public/data/i18n/<lang>.json` and **26** per-locale JSON namespaces (**182** bundles in `public/data/i18n/ns/<ns>/<lang>.json` + `7` root = `189` JSON files total, incl. `media-release` in `#923`, `world-tour-80` in `#894`, `accessibility` in `#826`, `page-faqs` in `#795`, and offloaded inline UI dicts in `#779`/`#832`). In `lib/i18n/server-locale.ts`, `lib/i18n/server-namespace.ts`, `lib/wix/blog.ts`, and `lib/legal/loaders.ts`, all **7** root locale bundles (`#707`), **20** SSR namespaces (`SSR_COPY_NAMESPACES`, incl. `world-tour-80` `#894`, `home-readouts`, `legal-pages` `#811`, and `accessibility` `#826` for full non-JS SSR parity), `public/data/blog-slug-map.json`, and `public/data/legal/*.he.json` load asynchronously from pre-generated static JSON via `createStaticJsonAssetCache` in SSRF-locked `lib/data/static-json-loader.ts` (disk in Node/SSG/tests + Cloudflare `ASSETS` / exact-host HTTP fallback with `redirect: 'error'` in `workerd` per PRs `#683`, `#690`, `#700`, `#707`), keeping **0** 7-locale TS registries (`translations.ts`, `de.ts`) or static legal/blog-map JSON inside `.wix-worker/worker.js`, while the remaining **6** client-only namespaces (`consent`, `dashboard-vouchers`, `crew-club-member`, `crew-club-phase2`, `refund`, `media-release`) load on demand via `lib/i18n/use-namespace-copy.ts` (see [`docs/ops/client-bundle.md`](docs/ops/client-bundle.md)).

---

## 2. Adaptive Booking Engine (`/book`)

```mermaid
flowchart TD
    Start["Visitor opens /book or /subscriptions"] --> Cat{"Package Category"}

    subgraph NoiseFree["Noise-Free 2-Step (PRO & Fear of Flying)"]
        Cat -->|training / fear_of_flying| Step1NF["1. Date & Operational Slot<br/>PRO: addons = [] • FoF: optional +₪350 CBT Co-Lead only"]
        Step1NF --> Step2NF["2. Pilot Manifest & Consent"]
    end

    subgraph RecFlow["Recreational 3-Step (+ 2-Step World Trio Fast-Track)"]
        Cat -->|recreational| Step1R["1. Mission, Date & Live Slot<br/>7-language mission names & runway bar"]
        Step1R -->|Standard| Step2R["2. Cockpit Add-ons (max 2 time add-ons)<br/>Option A upgraded-duration grid switch"]
        Step1R -->|World Trio 90m/₪890 CTA| Step3R
        Step2R --> Step3R["3. Pilot Manifest, Consent & Offers<br/>Birthday OR Crew Club OR Coupon + Gift Card"]
    end

    subgraph SubFlow["Flight Tracks (6 Consumer + 2 PRO)"]
        Cat -->|subscriptions| SubPick["Select Track (/subscriptions, /experiences, /pro)"] --> SubAPI["POST /api/subscriptions/checkout"]
    end

    Step2NF --> WixCheckout["Wix Bookings + Cart V2 Hosted Checkout"]
    Step3R --> WixCheckout
    SubAPI --> WixPlans["Wix Pricing Plans Hosted Checkout"]
```

- Both **Guided Wizard** (`KantorovichCalendarScheduler`) and **Express Shop** (`AmazonFlightStorefront`, lazy-loaded, with `StorefrontPackagesSection.tsx` unified onto shared `PackageSelectorStrip.tsx` `#1014` and Step 2 `DateSlotStep` widened `#1011`) consume the same hooks (`components/booking/hooks/`), availability API, upgrade rules (`lib/scheduler/mission-upgrade-promo.ts`), the unified single unchecked mandatory checkout consent checkbox with slim expandable disclosures (`ConsentBlock` / `ConsentAgreement` `kind="rules"`, `data-consent-agreement="rules"`, `lib/legal/consent-ui-labels.ts` `#1013`, covering `/rules`, `/rules#changes` [Chapter 4], and `/privacy-policy` [Chapter 21] — commercial filming/marketing consent under Clauses `15.3–15.6` is explicitly unbundled per `2026.12.2 (Rev2)` Terms; wired via `bookingExtraSlots()`, with a separate optional Ch. 15 media release row via `showOptionalMediaRelease` on `/book` & `/ground-school` only [not gifts], `#913`/`#918`/`#921`, A11y polish `#925`), and Wix checkout client (`lib/booking/client/`). Mobile UX (`PR #636`): `BookingViewSwitcher` hides the desktop mode switcher on `< sm` (`hidden sm:inline-flex`), and `PackageSelectorStrip` renders a non-nested sibling `(i)` info button (`data-package-info`) per card plus an inline `"What's included"` pill (`data-package-included-cta`) on the selected card.
- Hook dependency chain on `app/(public)/book/page.tsx`: `useBookingUrlIntent` → `useBookingSelection` → `usePilotDetails` → `useBookingSchedule` → `useBookingStep` → `useBookingManifest` → `useBookingExtras` → `useBookingPricing` → `useBookingCheckout` → `useAddonControls` (with `usePilotDetails`/`useBookingStep`/`useBookingManifest` consolidated in `use-booking-form-state.ts`, and draft/voucher/loyalty coordination inside `use-booking-pricing.ts`).

---

## 3. Scheduling & Capacity Engine

```mermaid
flowchart LR
    Window["Operating Window<br/>Sun–Thu 10:00–22:00 · Fri 09:00–17:00 · Sat 19:00–23:00 (Local)<br/>or Live Wix Service Hours"] --> Buffers["Capacity Buffer Map<br/>30→45 • 45→60 • 60→75<br/>90→105 • 120→150 • 240→255"]
    Buffers --> Mode{"Runtime Mode"}
    Mode -->|Production (Wix Authoritative)| WixCap["Time Slots V2 + Bookings Reader V2<br/>Step effectiveDuration + 15m<br/>5m short-session rescue • Fail-closed 503"]
    Mode -->|Local Dev / Offline CI| LocalDP["Kantorovich Tiled DP Engine<br/>Zero-waste gap tiling + closing-tail flush"]
    WixCap --> UI["Open Slots Only (Never Hide 0-Slot Tiers)<br/>Check Next Day & Duration Recovery"]
    LocalDP --> UI
```

Full rules: [`docs/specs/scheduler.md`](docs/specs/scheduler.md) and [`docs/wix/architecture.md`](docs/wix/architecture.md).

---

## 4. Checkout & Payment Lifecycles

### 4A. Flight Booking Checkout (Wix Bookings + Cart V2)

```mermaid
sequenceDiagram
    autonumber
    actor Pilot
    participant UI as /book (Browser)
    participant API as Next.js API
    participant Wix as Wix Bookings & Cart V2
    participant Pay as Wix Hosted Checkout

    Pilot->>UI: Choose package, date, slot, add-ons & manifest
    UI->>API: POST /api/wix/bookings/checkout (revalidate slot & rules)
    API->>Wix: Live Time Slots V2 + Bookings Reader V2 check
    Wix-->>API: Valid slot & business location
    API-->>UI: 200 { valid: true, slot }
    opt Birthday or Crew Club Loyalty Claim
        UI->>API: POST /api/wix/birthday/claim or /api/wix/loyalty/claim
        API-->>UI: Signed 10m HMAC claim (atomic point hold for loyalty)
    end
    UI->>Wix: Create draft Booking (native bookedAddOns) + Cart V2 + consent note
    Wix->>API: Pricing Provider (/calculate-price) & Validations SPI (/get-violations)
    API-->>Wix: Verified ILS price & non-stacking validation
    Wix-->>UI: Calculated cart & hosted checkout URL
    UI->>Pay: Redirect Pilot to Wix Hosted Checkout (PayPlus)
    Pay-->>UI: Return to /book/success (status verified via Wix webhooks/queries)
```

### 4B. Flight Tracks Checkout (Wix Pricing Plans)

```mermaid
sequenceDiagram
    autonumber
    actor Pilot
    participant UI as /subscriptions or /pro
    participant API as /api/subscriptions/checkout
    participant Wix as Wix Pricing Plans & Redirects

    Pilot->>UI: Select Flight Track & sign in via Wix Members
    UI->>API: POST /api/subscriptions/checkout { planId, consentAccepted, legalDocumentVersion, consentVersion }
    API->>Wix: Resolve plan ID + createRedirectSession(paidPlansCheckout)
    Wix-->>API: Hosted checkout URL
    API-->>UI: 200 { checkoutUrl }
    UI->>Wix: Redirect to Wix Hosted Checkout
    Wix-->>UI: Return to /subscriptions/thank-you
```

- **Flight Gift Certificates (Coupons V2), Digital Gift Cards & Ground School Cart V2 Checkout (`/gifts` `POST /api/checkout`, `/ground-school` `POST /api/ground-school/checkout`):** All three flows share `createWixCartHostedCheckout()` and `CheckoutError` in `lib/wix/cart-v2-server.ts` (PR `#682`). `/gifts` renders the unified `ConsentBlock`, 7-palette Boarding Pass customization (`BoardingPassCertificate`, `BoardingPassRedeemStub`, `CertificateDesignControls`, `CockpitDialWatermark`, `certificateDesignId`/`hidePrice` Cart V2 note metadata, `#730`/`#736`), and `VoucherLivePreview` (`lg:row-span-6`, `useVoucherCheckout()`), separating **Flight Gift Certificates** (30/60/90/120m = `₪450/₪690/₪890/₪1,200`, sold via 4 dedicated DIGITAL Catalog V3 products in `WIX_GIFT_CERTIFICATE_PRODUCT_IDS`, with `GiftCert[...]` metadata stamped onto Cart V2 `buyerNote`; `ORDER_PAID` idempotently mints a single-use 2-year 100%-off `bookings/service` Wix Coupon V2 `SDGC-<DUR>-<8-CHAR>` via `lib/wix/gift-certificate-fulfillment.ts`, records `GIFT_CERTIFICATE` in `PromoAndReferralLedger`, emails the Digital Boarding Pass via Wix Email Transmission V1 (`#958`/`#1004` canonical `/email-transmissions/v1/email-transmissions/send` with deterministic Web Crypto GUID `idempotencyKey` `#1019`, permanent `static.wixstatic.com` media URLs from `lib/wix/gift-certificate-email-assets.ts` `#1039`, 7 bespoke certificate concepts mapped 1:1 to color swatches `#1035`, dual print-ready A4 landscape PDFs via `lib/wix/gift-certificate-pdf.ts` `#1006`/`#1009`/`#1019`/`#1039` [shared `2.5 s` failover deadline, bounded `2.5 MB` streaming reader, lowercase `'a4'`, delivered to **both** recipient and buyer], linking to printable `/r/[code]?view=pass`; stateless `GET /api/qr?code=SDGC-...&locale=` PNG endpoint [`#1039`/`#1043`: `?locale=` preferred because Wix Edge 301-redirects `?lang=`] + inline CID PNG QR on SendGrid fallback; host-safe `lib/config/public-site-origin.ts` [`#1039`/`#1043`/`#1045`: upgrades Wix's internal `http://<host>` to `https://` strictly for allowlisted hosts, checking `request.url` → `x-forwarded-host` → `host` → `NEXT_PUBLIC_APP_URL` → `FACILITY_INFO.primaryDomain`]; `lib/qr/` → `/r/SDGC-...`, validated server-side by `app/(public)/r/[code]/page.tsx` via `lib/wix/gift-certificate-redeem-route.ts`) via `lib/wix/gift-certificate-email.ts`, auto-routes & auto-applies `SDGC-*` at `/book` with 1-click package-mismatch recovery, surfaces active codes in `/dashboard`, and deactivates unredeemed coupons on `ORDER_REVERSED`, `#738`) from **Digital Gift Cards** (`₪50–₪1,000` native Wix Gift Cards V1, valid 5 years, with `#954` `ORDER_PAID` fallback fulfillment + 7-locale designed email & dual A4 PDF via `lib/wix/gift-card-fulfillment.ts` / `lib/wix/gift-card-email.ts` `#1039` and `ORDER_REVERSED` revocation); `POST /api/checkout` rejects `kind === 'booking'` with HTTP `409` before schema parsing, validates strict consent literals (`LEGAL_DOCUMENT_VERSION`/`CONSENT_VERSION`) and closed-enum `certificateDesignId`/`hidePrice` (`lib/validation.ts`), and fails closed with HTTP `503` `CheckoutError` if the Cart V2 consent `PATCH` fails. `/ground-school` (`lib/wix/ground-school.ts`, PRs `#675`, `#682`, `#685`) validates `groundSchoolCheckoutSchema` with strict consent literals (`requireCustomerPatch: true`) and pairs online checkout with Wix Form Submissions V4 + `"Ground School"` Contacts V4 labeling for `/api/ground-school/inquiries`.

---

## 5. Bidirectional 7-Language Engine

```mermaid
flowchart LR
    Lang["Active Locale<br/>he (default, RTL) • ar (RTL)<br/>en • ru • fr • es • de (LTR)"] --> SSR["SSR Active Locale Bundle<br/>lib/i18n/server-locale.ts"]
    Lang --> Switch["Client Switch<br/>Fetch public/data/i18n/<lang>.json & ns/<ns>/<lang>.json"]
    SSR --> Guards["Isolation & Parity Guards<br/>LocalizedRecord<T> • No isRTL text hacks<br/>Zero HE/AR script mixing • <bdi dir=ltr> telemetry"]
    Switch --> Guards
```

First-time, Hebrew, and locale-prefixed (`/en/...`) visitors paint SSR HTML immediately without a hydration veil (`lib/i18n/language-bootstrap.ts`). Calendar date/locale rules live in [`docs/specs/calendar-i18n.md`](docs/specs/calendar-i18n.md).

---

## 6. Codebase Ownership Map

### Reading the Repository

1. **Pages (`app/(public)/`, `app/(auth)/`, `app/dashboard/`, `app/wix/`):** Thin orchestrators (**27** pages total [`24` public incl. `/accessibility`, `/r/[code]`, & `/media-release` + `3` member], **66** Next.js routes including route handlers).
2. **Feature UI (`components/<feature>/`):** Leaf components + `hooks/` per concern + `index.ts` barrel.
3. **Route Handlers (`app/api/`, `app/rss.xml/`):** **39** route handlers (**38** API routes for slots, checkout, subscriptions, Ground School checkout & inquiries, refund submission & live order lookup, standalone `/api/media-release` waiver archival, `/api/qr` strict-code QR PNG generation `#1039`/`#1043`/`#1045`, members, Crew Club loyalty incl. `/api/loyalty/claim-social` `#889` & `/api/wix/loyalty/sweep` `#1071`, Wix webhooks/SPIs, reviews, blog, and SendGrid inquiries + `/rss.xml` RSS 2.0 blog feed from `#784`).
4. **Domain Logic (`lib/<feature>/`):** Pure rules and thin I/O adapters (`cache`, `catalog`, `scheduler`, `booking`, `wix`, `loyalty`, `discounts/birthday`, `auth`, `i18n`, `legal`, `refund`, `ground-school`, `qr`, `reviews`, `seo`, `security`, `http`, `sendgrid`). Shared backend primitives consolidated in PRs `#656`–`#934` (`0` `node:crypto` imports in app/lib/components/wix-apps): `lib/cache/ttl-cache.ts` (`createTtlCache`), `lib/utils.ts` (incl. folded `member-ownership` `#934`), `lib/consent/store.ts` (incl. folded `gate.ts` `#934`), `lib/wix/pagination.ts` (`paginateWixCursor` / `paginateWixOffset`), `lib/wix/http.ts` (CLI-safe HTTP transport), `lib/wix/schemas.ts`, `lib/wix/loyalty-coupon-schemas.ts` (`#934`), `lib/wix/member-rest.ts`, `lib/wix/cart-v2-client.ts`, `lib/wix/cart-v2-server.ts` (`CheckoutError` / `createWixCartHostedCheckout`), `lib/wix/gift-cards-v1.ts`, `lib/wix/managed-app-auth.ts` (`fetchManagedWixJson` / `WixUpstreamError`), `lib/scheduler/israel-clock.ts` (incl. folded `promo-45-window` `#934`), `lib/security/web-crypto.ts` (`#736`), `lib/security/throttle.ts` (**29** IP/order scopes), `lib/refund/schema.ts` (`#736`), `lib/sendgrid-transport.ts` (`defaultSenderEmail`), and `lib/http/api-route.ts` (`handlePublicInquiry` / `withPrivateJsonPost`).

### Where to Start Changing Something

| Capability | Start Here | Key Guard / Companion |
| :--- | :--- | :--- |
| Prices, packages, add-ons | `lib/catalog/flight-catalog.ts`, `lib/catalog/flight-addons-expansion.ts` (22 add-ons total: 21 consumer + 1 FoF CBT Co-Lead) | Reconcile `lib/wix/catalog.ts` & `lib/wix/native-addons.ts`; run `npm run wix:smoke` |
| Flight tracks (subscriptions) | `lib/data/subscription-passes.ts`, `subscription-passes-meta.ts`, `subscription-passes-namespace.ts` (`public/data/i18n/ns/subscription-passes/*.json`), `lib/wix/plans.ts` | Keep consumer vs PRO split (`subscription-passes.test.ts`, `worker-bundle-rules.test.ts`) |
| World Trio routes & adventures | `app/(public)/experiences/page.tsx` (SSR `getServerNamespaceCopy`), `components/experiences/{ExperiencesView.tsx,ExperiencesCategoryBar.tsx,WorldRouteBanner.tsx,AdventureBanner.tsx,ExperiencesBottomTeasers.tsx,WorldTrioPrimitives.tsx}` (`WorldRouteBanner.tsx` scenic banners & ICAO chips `#1022`), `components/world-tour/WorldTourRouteMap.tsx` (SVG great-circle map), `lib/media/{world-route-banners,adventure-banners,world-tour-media}.ts` (`72` XMP-pinned WebPs, `#957`/`#962`), `lib/data/experience-routes.ts`, `experience-routes-meta.ts`, `experience-routes-he.ts`, `experience-routes-he-wave2.ts`, `experience-routes-section-copy.ts`, `experience-routes-namespace.ts` (`public/data/i18n/ns/experiences/*.json`), `experience-routes-expansion-{west,east}.ts`, `experience-routes-wave2-{aurora-wonders,skylines-stories,ifr-charts}.ts`, `experience-routes-wave3-space-etops.ts` (`#833`), `experience-adventures-expansion.ts`, `world-tour-nav-label.ts` (`#898`, with `/world-tour` & `/:lang/world-tour` `301` → `/experiences?category=world-tour`) | **39** trios (**18** bookable native Wix add-ons + **21** on-request [`8×60m` + `13×90m`], **117** airports), 10 adventures; single-row horizontal discovery tabs + 6-route preview (`#941`), Recreational tab leading with Captain's Logbook (`logbookFirst`, `#943`); SSR `/<lang>/experiences` with zero Hebrew flash; strict 7-locale `LocalizedRecord<T>` + real ICAO codes |
| Scheduling & Wix capacity | `lib/scheduler/kantorovich-engine.ts`, `lib/scheduler/israel-clock.ts`, `lib/wix/capacity-preserving-availability.ts` | [`docs/specs/scheduler.md`](docs/specs/scheduler.md) |
| Booking UI & Wix checkout | `components/booking/` (incl. unified `AddonCard.tsx` `#1022`, `hooks/use-sticky-bar-offset.ts` `#1027`, `CheckoutSubmit.tsx` `#1013`/`#1019`, `ConsentAgreement.tsx`/`ConsentBlock.tsx` + `lib/legal/consent-ui-labels.ts` `#1013`, `ManifestLineItems.tsx` `#779`, `IncludedWorldTrioPicker.tsx` + `lib/booking/client/included-trio-picker-copy.ts` `#837`), `components/scheduler/` (incl. `StorefrontPackagesSection.tsx` → `PackageSelectorStrip.tsx` `#1014`, `StorefrontAddonCatalogGrid.tsx` `#1022` + deduped `WorldTrioTrigger` in `StorefrontAddonsSection.tsx` `#1017`, `BookingPeriodPager.tsx`, `MissionLockedBanner.tsx` `#779`), `lib/booking/client/`, `lib/wix/booking-checkout*.ts`, `lib/wix/cart-v2-client.ts` | Keep Wizard + Express Shop parity (incl. Step 2 / Express Shop Included World Trio picker for all 21 on-request routes `#837`), operating-hours slot clamp (`capacity-preserving-availability.ts` `#1043`) + `WixBookingCheckoutClientError` HTTP status propagation (`cart-v2-client.ts` `#1043`), unified single mandatory checkout consent (`ConsentBlock` / `ConsentAgreement` `kind="rules"`, `data-consent-agreement="rules"`), birthday opt-out + `SDGC-*` auto-suppress & Cart V2 rollback on booking failure (`#812`), `BookingViewSwitcher` (`hidden sm:inline-flex` on `< sm`), and `PackageSelectorStrip` (`data-package-info` + selected `data-package-included-cta`) |
| Gifts & Gift Cards (`/gifts`, `/r/[code]`) | `app/(public)/gifts/`, `app/(public)/r/[code]/page.tsx`, `app/api/qr/route.ts`, `components/vouchers/{use-voucher-checkout.ts,VoucherValueStep.tsx,VoucherLivePreview.tsx,BoardingPassCertificate.tsx,BoardingPassRedeemStub.tsx,CertificateDesignControls.tsx,CockpitDialWatermark.tsx,PrintableBoardingPassActions.tsx,concepts/*.tsx}`, `lib/catalog/{gift-card-designs.ts,gift-voucher-packages.ts,certificate-concepts-copy.ts}`, `lib/config/public-site-origin.ts`, `lib/qr/`, `lib/wix/{gift-cards.ts,gift-cards-v1.ts,gift-card-fulfillment.ts,gift-card-email.ts,gift-certificate-codec.ts,gift-certificate-coupons.ts,gift-certificate-fulfillment.ts,gift-certificate-email.ts,gift-certificate-email-assets.ts,gift-certificate-email-concepts.ts,gift-certificate-email-copy.ts,gift-certificate-email-html.ts,gift-certificate-pdf.ts,gift-certificate-redeem-route.ts,loyalty-referral-email.ts,voucher-verify-server.ts}`, `app/api/checkout/route.ts` | Flight Gift Certificates (30/60/90/120m = `₪450/₪690/₪890/₪1,200`, 4 DIGITAL Catalog V3 products `#956`; `hidePrice` defaults `true`, `#989`; 7 bespoke concepts mapped 1:1 to swatches `#1035`) mint deterministic HMAC 2-year Israel calendar (`+2y` exact Israel wall-clock end-of-day) 100%-off `bookings/service` Wix Coupons V2 (`SDGC-<DUR>-<8-CHAR>`) via `ORDER_PAID` (decoupled from `WIX_LOYALTY_ENABLED`, claim-before-mint (`minting:1` + `emailClaimedAt` 60s cooldown), `from:` sender display note `#1027`, independent `buyerReceiptSent:1` §14C(b) retry `#1019`, & qty `100` cap), deliver Boarding Passes via Wix Email Transmission V1 (`#958`/`#1004`/`#1019`/`#1039` Wix Media URLs + dual A4 landscape PDFs to recipient & buyer, `?view=pass` printable pass w/ sender name & zero email/phone PII `#1027`; `/api/qr?code=&locale=` PNG `#1039`/`#1043`/`#1045` + inline CID QR on SendGrid fallback; `resolveRequestPublicSiteOrigin()` / `resolveHeadersPublicSiteOrigin()` `#1045`/`#1051`; `lib/qr/` → `/r/[code]`), auto-route & auto-apply at `/book`, surface in `/dashboard`, and revoke on `ORDER_REVERSED` (incl. fallback `redeemedOrder:` rows `#1027` & `fieldMask: { paths: ['active'] }` on coupon deactivation `#1077`), one-way live Coupons V2 sync via `queryWixCouponsByCodes()` (`#1074`) + `readWixDateIso()` `$date` unwrapping (`#1077`); Digital Gift Cards (`₪50–₪1,000`) use Wix Gift Cards V1 with `#954` `ORDER_PAID` fallback fulfillment (`#998`/`#1019`: fail-closed `strict: true` `findWixOrderGiftCards` sorted `createdDate DESC`, unused-ID/denomination matching, native ledger `503` guard, `buyerReceiptSent:1` retry, & `wixEmailSent:1` on native `ORDER` rows) + 7-locale designed email & dual A4 PDF (`#1039`) and `ORDER_REVERSED` revocation; redesigned 7-locale Wingman referral email (`loyalty-referral-email.ts` `#1040`); horizontal 7-palette Boarding Pass customization with framed 737 MAX cockpit vignette & `(i)` flight details modal, budget-aware `GiftCert[...]` Cart V2 note metadata, unified `ConsentBlock`, strict consent literals + fail-closed `503` `CheckoutError` on consent `PATCH` failure, pre-parse `409` rejection of `kind === 'booking'`, and `301` redirects |
| Member Flight Deck (`/dashboard`) | `app/dashboard/`, `lib/auth/`, `lib/wix/member-*.ts` (`member-client.ts` browser PKCE OAuth + `member-rest.ts` REST), `app/api/my-bookings/` | [`docs/specs/dashboard.md`](docs/specs/dashboard.md); lazy browser-only `@wix/sdk`; `noindex, nofollow` on `/dashboard` & `/wix/members/callback` (`#811`) |
| SimDream Crew Club & Referrals | `lib/loyalty/`, `lib/wix/loyalty*.ts`, `lib/wix/loyalty-claim-pricing.ts` (`REACHABLE_ADDON_TOTALS_ILS` fail-safe excluding `addon-extra-seat` & `CBT_THERAPIST_ADDON_ID` + add-on/Cockpit Perk unapplied-claim check), `lib/wix/promo-traceability-{schema,ledger,contacts,gift-cards,orders}.ts`, `components/crew-club/`, `app/api/loyalty/`, `app/api/wix/loyalty/` | [`docs/specs/loyalty.md`](docs/specs/loyalty.md); fail-closed `WIX_LOYALTY_ENABLED`; `PENDING` hold reconciliation + fail-closed `503` duplicate voucher read check (`#654`), pre-resolved `bookingServiceMap` & multi-item `reverseOrderLoyalty` booking claims, guest Pricing Plans scan skip without `memberId`, required `idempotencyKey` on `convert-coupon` & `convert-gift-card` (`#647`), Wingman referral settlement starvation fix (`#727`), per-code referral (`15/24h`) & per-target guest-benefits (`6/10m`) throttles, `25` pending-coupon cap, & cursor-paginated batch ledger (`#812`); extracted `promo-traceability-contacts.ts` & `GIFT_CERTIFICATE` ledger isolation (`#747`); Wix Data V2 `PromoAndReferralLedger` + 5 Contacts V4 fields |
| Birthday, Validations, Webhooks & Customer Reset | `lib/discounts/birthday/`, `lib/wix/birthday-*.ts`, `app/api/wix/ecom-validations/`, `wix-apps/sim-dream-birthday-pricing/` | [`docs/wix/architecture.md`](docs/wix/architecture.md) §5 (**6 active extensions**, `v5.8.0` baseline + `#1080`/`#1082`/`#1084`/`#1087` Customer Inspector & Reset dashboard page w/ `admin-customer/{lookup,wipe}.ts`, RBAC `ADMIN_WIPE_ALLOWED_USER_IDS`, `WipeConfirmModal` outside WDS `Page`, `memberId` Loyalty V1 filter, & voucher origin/date/warning; excluded from root `tsconfig.json`); verify-before-parse HMAC, loyalty `startTime` claim binding + multi-booking duplicate `holdId` guard (`#804`), Crew Club `LOYALTY` exemption on PRO + nameless-coupon fail-closed & `PARTIALLY_REFUNDED` clawback (`#826`), fail-closed coupon validation (`#654`, `#672`, `#721`, `#724`, `#747` Gift Card/Certificate promo-coupon block), & fail-closed loyalty hold replay guard (`#727`) |
| Themes, brand & UI primitives | `app/globals.css` (`1,448` L), `app/fonts.css`, `public/fonts/*.woff2`, `lib/theme/`, `lib/accessibility/`, `components/layout/accessibility/` (`#1056`), `components/brand/BrandLogo.tsx`, `components/ui/{Button,BidiText,FaqAccordion,Card,Badge,ErrorAlert,DialogCloseButton,RecreationalScopeNotice}.tsx`, `components/ui/skeleton.ts`, `components/layout/Footer.tsx` (`FooterCollapsibleColumn`), `components/fear-of-flying/WhyFearSection.tsx` (`#993`), `components/legal/AccessibilityView.tsx` (IS 5568 / Reg. 35, `#990`), `components/crew-club/hooks/use-crew-club-copy.ts` | `studio` (Clean Studio) default + auto Night Shift → `cockpit` `squadron` (`cobalt` alternate, `classic` retired `#986`); mobile legibility floor (`0.8125rem` / `0.875rem`, 0 `<12px` classes), deduplicated collapsible phone footer (`#984`/`#990`), RTL Footer Bidi & WCAG 1.4.11 social contrast (`#995`/`#998`); `daylight-slate-overrides.test.ts` & 0 axe violations; `--site-chrome-offset: 7.25rem`; native `<details name>` `FaqAccordion`; 20 self-hosted SIL OFL WOFF2 fonts via `app/fonts.css` |
| Home hero spotlight carousel (`/`) | `app/page.tsx` (thin async Server Component resolving `initialLanguage` + `getServerNamespaceCopy('hero-spotlight', initialLanguage)` and rendering `<HomePageView>`), `lib/media/home-editorial-media.ts` (`#964`, `10` XMP-pinned plates), `components/home/{HomePageView.tsx,HomeHeroSpotlight.tsx,HomeRouteGate.tsx,HomeHowItWorks.tsx,HomeWhyUs.tsx,HomeCtaRibbon.tsx,hero-spotlight-controller.ts,home-hero-spotlight-specs.ts,home-hero-spotlight-copy.ts,home-hero-spotlight-copy-primary.ts,home-hero-spotlight-copy-secondary.ts}` | Per-locale JSON namespace (`public/data/i18n/ns/hero-spotlight/*.json`, 1 of **26** JSON namespaces / **182** bundles); Option B editorial rhythm (`#964`) with **9/9 unique Spotlight slides** (`4.5s`, 7-locale, incl. Slide 4 `'world-tour-80'`), bespoke editorial plates, registry-derived numbers, one-word `SimDream` branding, and live aggregate Google rating/count on Slide 2 (`useGoogleReviewsFeed()`, `home-hero-spotlight.test.ts`, `worker-bundle-rules.test.ts`) |
| 7-language copy & SEO | `lib/i18n/` (`namespace-registry.ts`, `client-json-cache.ts`, `server-locale.ts`, `server-namespace.ts`, `use-namespace-copy.ts`), `lib/data/static-json-loader.ts`, `lib/seo/` (incl. `page-structured-data.ts`, `page-structured-data-nodes.ts`, `page-structured-data-courses.ts` `#936`, `page-structured-data-he.ts` `#971`, `blog-structured-data.ts`, `blog-post-metadata.ts`, `page-faqs/*`, `related-guides.ts`), `lib/workshops/tiers.ts`, `components/seo/{PageJsonLd,RelatedGuidesSection}.tsx`, `.agents/skills/simdream-copy-i18n/` | **26** per-locale JSON namespaces (**182** bundles + `7` root = `189` JSON files; **20** SSR / **6** client-only); **9** bespoke 1200×630 XMP-pinned OG/Discover thumbnails (`public/media/og/*.jpg`, `#973`), `max-image-preview: 'large'` blog Discover metadata, `LocalBusiness` `ReserveAction`, Google Site Name `WebSite`, 60/160c 7-locale SERP budgets, concise breadcrumbs & Hebrew JSON-LD (`#971`/`#973`); licensed pilot instructors across 7 locales (`#974`/`#979`/`#983`); Experience vs. PRO comparison (`components/pro/ProComparisonSection.tsx`, `RecreationalScopeNotice.tsx`, `#981`); run `npm run i18n:generate`; never hand-edit `public/data/i18n/**/*.json` |
| Legal clauses, `/media-release` & unlisted `/refund` | `lib/legal/` (`statutory-disclosure-email.ts` `#969`), `components/legal/ProprietaryIpNotice.tsx` (`#967`), `lib/media-release/`, `components/media-release/`, `app/(public)/media-release/`, `app/api/media-release/route.ts`, `public/.well-known/security.txt`, `lib/refund/{policy,validation,schema,israel-non-rest-days,eligibility,eligibility-products,eligibility-courses,presenter,wix-order-lookup,service,staff-notice,server}.ts` (+ `index.ts`, `copy/`), `components/refund/`, `app/(public)/refund/`, `app/api/refund-requests/{route,lookup/route}.ts` | 24-chapter `2026.12.2 (Rev2)` Terms (**`247` clauses**: `242` core + `5` Ch. 24; incl. Cl. `8.9` Experience vs. PRO `#981` & 3-tier Ch. 14 IP `14.1`/`14.4`/`14.10` + `ProprietaryIpNotice` on 5 catalog views `#967`; **`LEGAL_DOCUMENT_VERSION = '2026-12-31.1'`**, **`CONSENT_VERSION = '2026-12-27.1'`**); Ch. 15 Cl. `15.9` optional media release & standalone `/media-release`; `#969` gov.il Consumer Protection hardenings (`eligibility-courses.ts` B2B/course splits, §14C1 `hadStaffConversation` gate, Reg. 2 `<=₪50` / Reg. 6(c) voucher exclusions, & 7-locale §14C(b) disclosure footer in voucher/gift-card emails); `orderReference` optional on `POST /api/refund-requests` (Cl. `4.21`); Hebrew SSR bodies in `public/data/legal/*.he.json` and non-Hebrew `*Intl` client-only |
| Ground School (`/ground-school`) | `app/(public)/ground-school/`, `components/ground-school/` (incl. `GroundSchoolOralPrepSection.tsx` `#800`, `GroundSchoolInstructorSection.tsx` dual FAA faculty `Idan Eisenberg` + `Oleg Kazak` `#1025`, `oleg-kazak.webp` XMP `#1027`), `lib/ground-school/`, `lib/wix/ground-school.ts`, `lib/wix/cart-v2-server.ts`, `app/api/ground-school/{checkout,inquiries}/route.ts` | Online Cart V2 tuition checkout across all **4** FAA Ground School tracks (`ppl` `₪5,400` / `60h` / `16` lessons `PAR`, `ifr` `₪4,500` / `50h` / `12` lessons `IRA`, `cpl` `₪3,600` / `40h` / `8` lessons `CAX`, & `ppl-oral` `₪3,000` / `6h` / `₪500/hr` FAA PPL Oral Exam Prep via `WIX_GROUND_SCHOOL_PRODUCT_IDS` + `WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID`, `#697`/`#753`/`#800`, `ground-school-checkout-ip`, `requireCustomerPatch: true`, shared `useBfcacheReset` `#805`), Wix Forms V4 + `"Ground School"` Contacts V4 inquiry sync (`#675`, `#682`), 7-locale 5-pillar section (`#685`), PHAK Ch. 1–17 / IFR / CPL syllabi + rating-tiered FAA library (`private`/`instrument`/`commercial`/`cfi`, `#749`, `#753`), and native 7-locale FAA localization with `data-typography="technical"` (`#733`, `#749`) |
| Google reviews & header bar | `components/layout/LiveMetarBar.tsx`, `components/layout/navbar/`, `lib/reviews/` | [`docs/ops/google-reviews.md`](docs/ops/google-reviews.md) |
| Multilingual blog | `lib/wix/blog.ts`, `lib/data/{blog-authors,blog-categories,blog-short-slugs}.ts` (`BlogIndexPost` / `toBlogIndexPost`), `app/(public)/blog/page.tsx` (SSR `/<lang>/blog` via `resolveRequestLanguage()` + `listWixBlogPosts` projected with `toBlogIndexPost`), `app/(public)/post/`, `app/rss.xml/route.ts` (`#784`), `components/blog/{BlogIndexView,BlogCard,BlogPostPageView,BlogContentRenderer,BlogConversionCta}.tsx`, `components/blog/blog-article-ui.ts` (`<BlogCardIconSprite />` + `.sd-bc*`) | [`docs/ops/blog-language.md`](docs/ops/blog-language.md), `tests/unit/blog-ssr-and-seo.test.ts` (**41** articles / **287** 7-locale Wix posts `#787`; `#784`: H2 TOC anchors, AEO quick-answer/FAQ, `/rss.xml` RSS 2.0 feed, named authors & 7-locale CTAs; `#811`: `/post/<lang>/*` SSR locale routing) |
| Inquiries & Transactional Mail | `lib/sendgrid.ts`, `lib/sendgrid-transport.ts` (Wix Email Transmission V1 primary `#958`/`#1004`/`#1019`, SendGrid v3 fallback), `lib/http/api-route.ts` (`handlePublicInquiry`), `components/workshops/WorkshopInquiryForm.tsx`, `app/api/{contact,workshops,ground-school/inquiries,refund-requests}/` | Fail-closed `503` in prod; 7-locale customer emails (`#947`: Wingman, `/media-release` receipt, `/refund` §14ט(ב)(4) receipt); `<HoneypotField>` on `/contact`, `/workshops`, & `/ground-school` + `lib/security/throttle.ts` rate-limit guards |
| Quality & CI/CD pipelines | `.github/workflows/`, `tests/`, `scripts/`, `.agents/skills/simdream-wave-audit/` (`#735`, `#759` `modern-web-guidance` integrated, 4 SimDream skills incl. `simdream-chief-pilot`) | [`TESTING.md`](TESTING.md), [`docs/ops/ci-cd.md`](docs/ops/ci-cd.md); host-aware cutover deploy/verification workflows (`#809`: `WIX_LOYALTY_SITE_URL`, `SIMDREAM_SITE_ORIGIN`) |
