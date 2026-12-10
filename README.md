# Sim Dream LTD - Boeing 737 MAX Flight Simulation Center

[![Framework](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![Backend](https://img.shields.io/badge/Wix-Headless-0C6EFC)](https://dev.wix.com/docs/go-headless)
[![Styling](https://img.shields.io/badge/Tailwind-CSS-38BDF8)](https://tailwindcss.com/)

Production-grade website, multi-step booking engine, Amazon-style flight storefront, gift-card portal, corporate CRM workshop portal, and member Flight Deck for **Sim Dream LTD** (`simdream.co.il`), located at **Gershon Shatz St 36, Tel Aviv-Yafo, Israel** (Yehudit Light Rail / HaShalom Train Station • `055-507-1307` • `desk@simdream.co.il`).

> **Pure Wix Headless architecture:** [`docs/WIX_HEADLESS_ARCHITECTURE.md`](docs/WIX_HEADLESS_ARCHITECTURE.md) describes the platform boundary, [`docs/WIX_HEADLESS_CUTOVER_RUNBOOK.md`](docs/WIX_HEADLESS_CUTOVER_RUNBOOK.md) is the controlled activation guide, [`docs/GITHUB_WIX_CICD.md`](docs/GITHUB_WIX_CICD.md) is the GitHub-controlled preview, release and rollback procedure, and [`docs/GITHUB_PR_AUTOMATION.md`](docs/GITHUB_PR_AUTOMATION.md) defines protected PR preflight and native auto-merge. SimDream runs purely on **Wix Headless** (Bookings Time Slots V2 + Bookings Reader V2 capacity-preserving availability, native `bookedAddOns`, eCommerce Cart V2 with combinable Wix Coupons and Gift Cards, Wix Gift Cards checkout, Pricing Plans hosted checkout & List Orders V2, **SimDream Crew Club** loyalty on Wix Loyalty V1 & Referral Program V1 (Option 1 Flight Points Economy + Option B Native Wix Loyalty Coupons & Tiers V1 + Unlimited ₪200 Friend Gift Card), Blog V3, and native Wix Site Members OAuth) plus **SendGrid** for public inquiry/refund and referral Gift Card notifications. Legacy Supabase/Postgres, Stripe, `/admin`, and custom `/auth/*` code were retired in PR #437.

> 📐 **System Architecture & Visual Diagrams**: See [`ARCHITECTURE.md`](ARCHITECTURE.md) for full Mermaid sequence, workflow, topology, and interval-scheduling engine diagrams.
> 🧬 **Canonical Genesis & System Blueprint**: [`GENESIS.md`](GENESIS.md) is the sole current architecture/reconstruction prompt. Its source-coverage and fingerprint verification runs in CI; historical drafts live in [`docs/archive/`](docs/archive/README.md).
> 🔒 **Security policy**: [`SECURITY.md`](SECURITY.md) defines vulnerability reporting, credential rotation, and the repository's automated secret and dependency controls.

---

## Key Features

1. **"Why Fly with Sim Dream" Customer Value Pillars & Brand Experience**:
   - Emotional, customer-centric landing page answering "WHY":
     - **Full Captain's Command**: 70 tons of Boeing 737 MAX LEAP-1B airliner power and authentic full-scale cockpit immersion (not an arcade game or ride).
     - **Active Airline Captain Mentorship**: 1-on-1 guidance with zero flight experience needed.
     - **Unrestricted Global Freedom**: 24,000+ airports (Kai Tak, Paro, Innsbruck, Ben Gurion) with custom extreme weather.
     - **Transformative Milestones & Fear of Flying**: Bucket-list gifts and calm, non-clinical flight anxiety coaching.
   - Real-time **Ben Gurion Airport (LLBG)** METAR weather ticker and simulator operational status ribbon.
   - Dedicated **Customer Story & How It Works** page ([`/about`](app/(public)/about/page.tsx)) explaining the Sim Dream mission, the guided Boeing 737 session, and official Instagram/Facebook channels, alongside the **Fear of Flying** program ([`/fear-of-flying`](app/(public)/fear-of-flying/page.tsx)), **Offers & Benefits** hub ([`/offers`](app/(public)/offers/page.tsx), including **Saluting Our Heroes `BRAVO15`** — 15% off the 90-minute Captains' Challenge — and the **Crew Club** showcase), **SimDream Crew Club** loyalty & Wingman referral portal ([`/crew-club`](app/(public)/crew-club/page.tsx)), multilingual **Aviation Blog** ([`/blog`](app/(public)/blog/page.tsx), [`/post/[...segments]`](app/(public)/post/[...segments]/page.tsx)), and unlisted **Refund Request** page ([`/refund`](app/(public)/refund/page.tsx)).
   - Dedicated **Professional Training Portal** ([`/pro`](app/(public)/pro/page.tsx), with automatic redirects from `/simulator` and `/training`) tailored for airline assessment preparation (El Al, Arkia, Israir, Wizz Air, Ryanair), raw data hand flying, single-engine ILS, and QRH abnormal checklists. The live catalog registry defines the three official commercial tiers: **Airline Interview Prep 60 PRO** (₪950), **Airline Interview Prep 90 PRO** (₪1,285), and **Airline Interview Prep 120 PRO** (₪1,590). Technical hardware specifications (CPflight avionics, Sismo CDU/FMC, motorized autothrottles) are cleanly presented in a collapsible specs disclosure.
   - **Specialized Noise-Free Booking Engine**: When booking a Professional Training or Fear of Flying session, the booking flow automatically suppresses all recreational add-on clutter, combos, and tourist options. The candidate is presented with a serene, noise-free 2-step booking flow (`Date & Operational Slot` &rarr; `Pilot Manifest & Checkout`), with Pilot in Command date of birth collected directly under email/phone (no Aviation Experience Level dropdown). The retained Fear-of-Flying package ID ends in `-90`, but the current catalog duration is **60 minutes**; integrations must use the registry rather than infer duration from the ID.

2. **Triple UX/UI Interface Engine (🌙 Cockpit Night, ☀️ Brand Daylight & ✨ Clean Studio)**:
   - **Official Sim Dream identity**: all interfaces use the **`simdream.co.il`** logo (orange airplane `#FF5500` and cerulean "SIM DREAM" wordmark `#2096C7`) with no tagline under it in the header (the translated tagline remains in the footer). The colours are design tokens in `app/globals.css`: Tailwind `sky-*` is the Sim Dream cerulean scale and `orange-*` the Sim Dream orange scale (rules in AGENTS.md §1, Brand Identity).
   - **☀️ SimDream Brand Daylight (`data-ui="brand"`, first-visit default)**: High-contrast, clean daylight airline portal in the Sim Dream colours: cerulean (`#2096C7`) and orange (`#FF5500`) on crisp cloud white (`#ffffff`), with WCAG AA-safe darker shades for small text.
   - **🌙 Cockpit Night (`data-ui="cockpit"`)**: Titanium and dark slate aesthetic with Sim Dream cerulean HUD scanlines, orange brand highlights, autothrottle glowing green, and dark glassmorphic cockpit instrumentation.
   - **✨ Clean Studio (`data-ui="brand"` + `data-look="studio"`)**: Apple-store-inspired minimalist daylight aesthetic: pure white canvas, `#f5f5f7` wells, 17px system type, pill action geometry, and refined translucent navigation.
   - **Tactile UI Switcher**: Prominent button in the desktop header, mobile top-bar, mobile drawer, and footer to instantly cycle between all three themes.
   - **Zero-Flicker Persistence**: Preserves theme selection via `localStorage` with an inline anti-flicker `<head>` bootstrap script.

3. **7-Language Internationalization & Bidirectional UI (i18n)**:
   - Full native localization across 7 languages: **Hebrew (`he`)**, **English (`en`)**, **Russian (`ru`)**, **French (`fr`)**, **Arabic (`ar`)**, **Spanish (`es`)**, and **German (`de`)**.
   - Dynamic directionality with automatic `dir="rtl"` layout flipping for Hebrew and Arabic.
   - Telemetry isolation (`dir="ltr"`) for raw aviation data: live METAR strings, radio frequencies, transponder squawks, booking identifiers, and flight slot ranges.
   - **Server-rendered HTML first paint (`lib/i18n/language-bootstrap.ts`)**: eliminates hydration-veil blank-page delays for first-time, Hebrew and routed-locale visitors; hides the page (`data-language-pending="true"`) only when a returning visitor has a saved non-Hebrew preference on an unrouted URL (3 s fail-safe).
   - Librarian-grade terminology audited against official airline, ICAO, and Boeing flight deck standards.

4. **Rules-Based Tiled Interval Calendar & Booking Engine (`/book`)**:
   - The legacy `kantorovich-engine.ts` module is a deterministic interval scheduler, not a linear-programming solver. It uses fixed reservation buffers, overlap checks, and dynamic-programming gap tiling. Its full specification is documented in [`KANTOROVICH_SCHEDULER_SPEC.md`](KANTOROVICH_SCHEDULER_SPEC.md).
   - **Outbound fetch deadlines (`lib/http/timeouts.ts`)**: idempotent outbound reads carry deadlines (5s member token check, 8s Wix/Google reads, 20s full availability query), while mutating Wix cart/checkout writes carry no artificial client timeout.
   - **Zero-Duplication Calendar-First 3-Step Flow (+ 2-Step World Trio Fast-Track)**:
     - Landing on `/book` (from the Navbar, Homepage, or `/experiences?package=...`) opens the **Smart Calendar immediately as Step 1** with identity-first 7-language mission names (`PackageSelectorStrip`, `lib/scheduler/package-selector-copy.ts`: `Step 1: Mission, Date & Departure Slot` &rarr; `Step 2: Cockpit Upgrades & Mission Add-Ons` &rarr; `Step 3: Pilot Manifest & Payment`). Bookable World Trio CTAs on `/experiences#world-routes` fast-track straight to a locked 90-minute ₪850 mission in 2 steps (with an opt-in link in `OrderSummary` to open Step 2 add-ons).
   - **Core Reservation Mapping (Under the Hood)**: capacity is reserved through the server's canonical duration map (`30m -> 45m`, `45m -> 60m`, `60m -> 75m`, `90m -> 105m`, `120m -> 150m`, `240m -> 255m`); integrations must not infer the buffer themselves.
   - **Tariff Matrix & Promotional Tier Upgrade Ladder**:
     - `30 min Discovery Flight` (`45m` block): `₪450` (Guided takeoff, hands-on flight and landing; customizable in Step 2).
     - `45 min Promo` (`60m` block): `₪490` (`₪8.17/min` — available Sunday–Tuesday, departures 10:00–18:00; outside that window it remains visible with zero available slots rather than disappearing).
     - `60 min Standard` (`75m` block): `₪690` (`₪9.20/min` — base anchor slot).
     - `90 min Long` (`105m` block): `₪850` flat all day (`₪8.10/min` — no evening or weekend surcharge).
     - `120 min Grand Captain's Odyssey` (`150m` double block): `₪1,200` (`₪8.00/min` — consumer 2-hour flagship; `₪1,412` anchor / `≥15% OFF` when reached via promotional upgrades).
     - `120 min Pro` (`150m` double block): `₪1,590` (Airline Interview Prep 120 PRO).
     - **Promotional Tier Bump-Up & Max 2 Mission Add-Ons (`lib/scheduler/mission-upgrade-promo.ts`)**: Time-extending mission add-ons are hard-capped at `MAX_MISSION_ADDONS = 2` per recreational session (Extra Seat `+0m • +₪90` is excluded from the cap). Selecting 1 mission add-on bumps `30m → 60m` (`₪690`), `45m/60m → 90m` (`₪850`), or `90m → 120m` (`₪1,200`); selecting 2 mission add-ons bumps any consumer base to `120m` (`₪1,200` with `≥15% OFF` anchor strike-out).
   - **Step 2 Modular Flight Mission Add-Ons (`FLIGHT_ADDONS`)**:
     - **Boeing 737 Cold & Dark Cockpit Startup (`+30 min` • `+₪200`)**: Full flight deck power-up from dark state (battery, ground power, APU start, overhead bleed/fuel configuration, IRS alignment, and dual LEAP-1B engine start).
     - **X-Wind / Live METAR / IFR Instrument Conditions (`+30 min` • `+₪250`)**: Real-world live weather (`METAR`) flying under Instrument Flight Rules (`IFR`) in clouds/storms, rudder crab/de-crab crosswind landings, and precision `ILS` approaches.
     - **Extreme World Airports Trio (`+25 min` • `+₪450`)**: Captain-only visual mountain and terrain approaches at Paro Bhutan (`VQPR`), Hong Kong Kai Tak (`VHHX` 47° checkerboard turn), and Alpine Innsbruck (`LOWI`).
     - **7 Global 3-Airport Themed Route Bundles (`+40 min` • `+₪450` each)**:
       1. **Classical EU Hubs Trio**: London Heathrow (`EGLL`), Paris CDG (`LFPG`) & Amsterdam (`EHAM`).
       2. **Mediterranean Islands & Riviera Trio**: Corfu (`LGKR`), Skiathos (`LGSK`) & Nice Côte d'Azur (`LFMN`).
       3. **American Megacities Skyline Trio**: New York LaGuardia (`KLGA`), Washington Reagan (`KDCA`) & San Francisco (`KSFO`).
       4. **City-Center & Night Neon Trio**: London City (`EGLC` 5.5° steep approach), Tokyo Haneda (`RJTT`) & Las Vegas Strip (`KLAS`).
       5. **Alpine & Fjord Mountain Masters Trio**: Queenstown (`NZQN`), Geneva (`LSGG`) & Salzburg (`LOWS`).
       6. **Tropical Caribbean & Ocean Runways Trio**: St. Maarten Maho Beach (`TNCM`), Rio Santos Dumont (`SBRJ`) & Maldives (`VRMM`).
       7. **Aviation Legends & Iconic Hubs Trio**: Dubai (`OMDB`), Gibraltar Rock (`LXGB`) & Larnaca (`LCLK`).
      - **Extra Cockpit Jumpseat Passenger (`+0 min` • `+₪90`)**: Invite an additional observer guest into the cockpit jumpseats (+₪90; up to 2 guests included free across all recreational, PRO, and Fear of Flying packages).
   - **Availability-Driven Slot Selection (`GET /api/slots`)**:
     - The slots API returns per-duration availability and daily-efficiency data for the selected date (from live Wix Time Slots V2 + Bookings Reader V2 in production, or deterministic `generateKantorovichSlots()` in local dev / offline CI). The current package's slot list automatically selects the first available or smart-pairing recommendation when possible.
     - When a recreational promotional tier bump-up activates (e.g. `30m+1→60m`, `45m/60m+1→90m`, `any+2→120m`), `useBookingSchedule` switches `/api/slots` to the upgraded duration's own schedule grid (`resolveScheduleDurationMinutes()`), auto-snapping off-grid departures to the nearest compatible start with `SlotAdjustmentBanner`, and restoring pre-upgrade times when add-ons are unchecked.
     - Every displayed choice remains server-validated at checkout; unavailable dates, changed inventory, or add-ons that no longer fit produce a clear in-context error rather than a stale reservation.
   - **Quiet UI & Mobile/iPhone Optimization (`KantorovichCalendarScheduler.tsx`)**:
     - **Zero Technical Clutter**: Capacity rules run silently in the backend; customer-facing date cells, 7-language mission selector cards, and slot buttons display clean, human-readable times, prices, and **`★ Best Match`** badges without internal jargon.
     - **iPhone & Modern Smartphone Ergonomics**: Localized **week calendar by default** (past dates disabled, Previous Week clamped to today) with an optional month view, 2-column generous mobile time-slot grid (`min-h-[64px]`), floating sticky bottom confirmation bar (`sticky bottom-3`), and `touch-action: manipulation` (zero 300ms tap delay).
     - **100% Browser-Blocker Immunity**: Built with semantic first-party `<button type="button">` elements and inline React state—zero iframes, popups, or ad-triggering class names.

5. **Corporate CRM Leadership Workshops (`/workshops`)**:
   - Executive leadership & team offsite modules based on commercial aviation **Crew Resource Management (CRM)** and **Threat & Error Management (TEM)**.
   - Validated, honeypot-protected, rate-limited inquiry submission pipeline delivered directly to Captain Dispatch via SendGrid (`POST /api/workshops`).

6. **Gift Voucher System (`/vouchers`)**:
   - Customizable digital boarding pass gift certificates (`voucherType: 'flight_certificate'`, package tiers `₪450`, `₪690`, `₪850`, `₪1,590`; no custom amount), matching each public package's flat all-day price.
   - Flexible **Gift Cards** (`voucherType: 'gift_card'`) skip the package value picker and offer the 7 fixed preset denominations (`GIFT_CARD_AMOUNTS_ILS`: `₪50`, `₪100`, `₪200`, `₪300`, `₪500`, `₪700`, `₪1,000`) followed by "Personalized Gift Card Details". Each card colour is mapped 1:1 to one balance (`skyline` ₪50, `ivory` ₪100, `moonlight` ₪200, `aurora` ₪300, `sunset` ₪500, `dusk` ₪700, `pearl` ₪1,000) and its live Wix Gift Card `variantId` and `wixMediaId` (`lib/catalog/gift-card-designs.ts`, `lib/wix/gift-cards.ts`).
   - Read-only Wix Gift Card and Wix Coupon balance/eligibility lookup via `POST /api/wix/vouchers/verify` (`VoucherBalanceCheckDrawer`) without creating carts or bookings.

7. **Member Flight Deck & SimDream Crew Club (`/dashboard`, `/crew-club`)**:
   - Displays upcoming and past Wix bookings for the authenticated member (`GET /api/my-bookings`, combining Wix Bookings Reader V2 for verified member `contactId`/email/`createdBy.memberId`, excluding `CREATED` drafts, and Wix Calendar V3 `memberId/me`), alongside active Wix Pricing Plan orders in `WixMemberSubscriptionPanel`.
   - Hosts the authenticated **SimDream Crew Club** tabbed dashboard (`Wallet & Rewards` | `Wingman Referrals` | `Points Activity`; Rev 10 — Option 1 Flight Points Economy + Option B Native Wix Loyalty/Referral V1, fail-closed behind `WIX_LOYALTY_ENABLED`): Flight Points wallet (`₪1 spent = 1 Flight Point`, flat `1×` on full-price Flight Track Plans, never expire; `+50` sign-up, `+50`/channel social follows up to `+150`, `+150/+250/+400/+600` birthday bonus by rank), 24-month Crew Rank progression (`Cadet` / `First Officer` / `Captain` / `Fleet Captain` via Pricing Plans V2 List Orders + Bookings Reader V2) and inline rank perks, 90-day `2×` Currency Bonus window, Flight Points transaction ledger, direct `/book` checkout (`10 pts = ₪1`, min `250 pts = ₪25`, 30% peak / 50% off-peak, max `₪300` / `3,000 pts`) & Cockpit Perks (`450 / 900 / 1,100 pts`), Wingman referral share link & pending/annual reward tracker (Wix Referral Program V1 + 90-day TTL `₪50` `WINGMAN-*` friend coupon → automated 24h post-flight `₪100` Wix Gift Card), native Wix Loyalty Coupon converter (`SimDream Flight Voucher` `600→₪50` to `1,800→₪200`; `SimDream Flight Track Voucher` `1,500→₪200` to `5,200→₪800`, up to `+54%` bonus value), and Unlimited `₪200` Friend Gift Card (`2,200 pts`, `FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`, no 30-day limit).
   - Authentication runs exclusively through native **Wix Site Members** PKCE OAuth via [`/login`](app/(auth)/login/page.tsx) and returns to [`/wix/members/callback`](app/wix/members/callback/page.tsx) with a tab-scoped session. All back-office operations (bookings, vouchers, orders, CRM) run natively in **Wix Dashboard**.

8. **Amazon.com Shop-Style Flight Storefront GUI (`/book`)**:
   - **Dual Storefront Mode**: Toggle seamlessly on desktop (`hidden sm:flex`) between the **Amazon-Style Single-Page Catalog** ([`AmazonFlightStorefront.tsx`](components/scheduler/AmazonFlightStorefront.tsx)) and the **Guided 3-Step Wizard** ([`KantorovichCalendarScheduler.tsx`](components/scheduler/KantorovichCalendarScheduler.tsx)).
   - **Sticky Flight Buy Box**: Right-hand sticky column (`lg:col-span-4`) tracking real-time basket calculations, continuous capacity runway bar (`maxAvailableMinutes`), combinable Coupon + Gift Card stacked discounts, and 1-click Express Pilot Manifest checkout.
   - **Curated 1-Click Package Combos ("Frequently Flown Together")**: Instant bundling of popular add-ons (e.g. *Cold & Dark Startup + Classical EU Trio*, *Crosswind/IFR Storm + Paro/Kai Tak Extreme Approaches*, *Mediterranean Islands + Extra Cockpit Guest*) with instant savings badges (`Save ₪212` / `15% OFF → 120m`, `Save ₪290`).
   - **Package Formula Badges**: Crystal-clear descriptions on every card eliminating customer uncertainty (e.g., `⭐ Takeoff/Landing + 1 World Trio (3 Airports Included)`, `⚡ Takeoff/Landing + 2 World Trios + Emergencies (1–2 Pilots)`).
   - **Accessible Mission Blueprint Modal**: Semantic native `<dialog>` (via `showModal()`) breaking down package-specific cockpit inclusions, per-package free observer jumpseats (`pkg.guestSeats`), and airport/scenario options across all 7 locales.
   - **Fail-Closed Payment Feedback**: Wix Bookings owns booking creation and hosted checkout; `POST /api/checkout` refuses `kind: 'booking'` with `409` and only handles Wix Gift Card checkouts (`kind: 'voucher'`). When Wix is unconfigured in offline environments, the UI displays a clear fail-closed alert without creating phantom reservations.

9. **Google Reviews Feed — Business Profile API v4 + Places Fallback (`/api/reviews`)**:
   - The header utility bar is the only place reviews render (no home-page carousel). It loads rating, count, and newest-first review excerpts from `GET /api/reviews?language=<lang>&page=<n>` without exposing Google credentials to visitors. When the five server-only `GOOGLE_BUSINESS_PROFILE_*` OAuth env vars are configured, `lib/reviews/google-business-profile-source.ts` paginates full reviews via **Google Business Profile API v4** (`50`/page, up to `25` pages = 1,250 reviews) with auto-scroll and a 7-language "Load more reviews" button; when unset (or on cold-start error), it falls back seamlessly to legacy **Google Places API** (`GOOGLE_PLACES_API_KEY`, newest 5 reviews). Each runtime isolate performs at most one shared Google read per Israel `06:00`/`17:00` window (`lib/reviews/google-reviews-cache.ts`, with a 15-second `LIVE_INFLIGHT_COOLDOWN_MS` boundary-refresh cooldown serving the previous window to concurrent callers, redacted `?key=...`/OAuth error logs, `reviews-ip` throttling at `60/1m` per IP / `300/1m` shared, and `Cache-Control: public, s-maxage=1800, stale-while-revalidate=3600` when populated, `no-store` when `reviews.length === 0` or `translationsComplete === false`).
   - If Google is unavailable or no GBP/Places credentials are configured, `/api/reviews` serves zero live excerpts and the utility bar falls back to the labelled last-known aggregate `LAST_KNOWN_GOOGLE_RATING` (`lib/reviews/last-known-rating.json`, refreshed weekly by [`.github/workflows/google-rating-refresh.yml`](.github/workflows/google-rating-refresh.yml) + `scripts/refresh-google-rating.mjs`, never edited by hand).
   - **Newest first, dated, translated by Google**: orders reviews chronologically newest first, translates non-matching reviews via Google Cloud Translation Basic v2 (lazy per-page for GBP), and renders reviews with author attribution, publish date, "Show original" toggle, "Translated by Google" notice, ordering notice, and Google review-policy link.

10. **Voucher Management & Stateless Checkout Handling**:
    - **Instant Removal & Price Reset**: Customers can remove applied gift cards or coupons at any time to verify the original package price without page reloads.
    - **No Browser Code Caching**: Neither Wix Gift Card bearer codes nor coupon codes are persisted in browser storage (`sessionStorage`/`localStorage`).

11. **B2B / B2C Separation, Facility Hub & Regulatory Compliance**:
    - **Strict B2B / B2C Isolation**: Relocated "Corporate CRM Leadership Workshop" out of the consumer flight catalog, establishing an executive-tier B2B portal ([`/workshops`](app/(public)/workshops/page.tsx)) for corporate offsites.
    - **Operations & Facility Hub ([`/contact`](app/(public)/contact/page.tsx))**: Live transit directions (Yehudit Light Rail Red Line, HaShalom Train Station, paid parking), operating hours (Sun–Sat 09:00–24:00), minimum pilot age 10+, and verified contact lines (`055-507-1307`, `desk@simdream.co.il`).
    - **Legal Compliance Pages**: Integrated flight simulator safety regulations ([`/rules`](app/(public)/rules/page.tsx)) and privacy policies ([`/privacy-policy`](app/(public)/privacy-policy/page.tsx)).

12. **Flight Tracks & Wix Pricing Plans Checkout ([`/subscriptions`](app/(public)/subscriptions/page.tsx), `/experiences`, and `/pro#pro-tracks`)**:
    - **Customer-Centric Learning Portal**: Dedicated 7-language hub (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`) designed to communicate the value of structured captain-led progression with savings up to ₪2,550 (shared checkout hook `useSubscriptionCheckout` across `/subscriptions`, `/experiences` Flight Tracks tab, and `/pro#pro-tracks`).
    - **6 Structured Flight Tracks (4 Consumer + 2 PRO)**:
      - **Flight Foundations 5 × 60 min** (`₪2,750`): Cockpit orientation, FMS logic, crosswind and ILS foundations.
      - **Advanced Captain 5 × 90 min** (`₪3,390`): SOP rationale, instruments, abnormal situations, and captain judgement.
      - **Flight Deck Mastery & Systems 10 × 60 min** (`₪4,850`): Systems, planning, navigation, CRM and practical cockpit decision-making.
      - **Captains' Course 10 × 90 min** (`₪5,950`): A complete captain-led progression from planning to a full mission debrief.
      - **PRO Tracks (`/pro#pro-tracks`)**: **Airline Interview Prep 3 × 90 PRO** (`₪2,565`) and **Airline Interview Prep 5 × 60 PRO** (`₪4,165`).
    - **Educational Integrity**: Strict Boeing flight deck and ICAO procedures; clear disclosure that Flight Deck Mastery & Systems and Captains' Course are educational coaching, not flight hours or airline employment credit.
    - **Direct Wix Pricing Plans Checkout (`/api/subscriptions/checkout`)**:
      - 1-click **"Start this track" / "להתחיל את המסלול הזה"** action generating hosted checkout redirect sessions via `@wix/redirects` (`createRedirectSession({ paidPlansCheckout })`).
      - Dynamic plan resolution matching public Wix Pricing Plans by price or session pattern, with graceful fallback to Captain Dispatch.
      - Post-checkout confirmation on [`/subscriptions/thank-you`](app/(public)/subscriptions/thank-you/page.tsx) with order reference and session scheduling guides.


---

## Runtime and security model

- **Production is fail-closed.** Live Wix Headless availability (`WIX_AVAILABILITY_ADAPTER_ENABLED=true`), Wix checkout configuration, `NEXT_PUBLIC_APP_URL`, and `SENDGRID_API_KEY` must be configured before production availability, checkout, or inquiry/refund routes serve live traffic. The app never falls back to fake bookings or silent email simulation in production.
- **Abuse and script-injection controls are enforced.** `lib/security/rate-limit.ts` bounds requests in isolated per-scope per-isolate fixed-window maps (`64` max scopes × `2,000` max buckets/scope; unconfigured production collapsed to `'unknown-client'`). Unauthenticated Wix and review routes are rate-limited (`lib/wix/checkout-start-throttle.ts`: 30/10m bookings checkout, 10/10m subscriptions, 10/10m Wix Gift Cards, 20/10m per IP / 120/10m shared `wix-voucher-verify-ip` on read-only `/api/wix/vouchers/verify` with a single indexed `$hasSome` Coupons Query V2 lookup, `12/10m` per IP / `90/10m` shared `wix-loyalty-guest-benefits-ip` on `POST /api/loyalty/guest-benefits`, **25/1m burst (120/1m shared)** + 120/10m (600/10m shared) Wix-mode `/api/slots`, and 30/10m `GET /api/my-bookings`; plus `reviews-ip` `60/1m` / `300/1m` shared on `GET /api/reviews`, returning `Cache-Control: no-store` when `reviews.length === 0` or `translationsComplete === false`); `GET /api/slots` enforces strict integer/matching `duration` and both `GET /api/slots` and `POST /api/wix/bookings/checkout` cap time-extending add-ons at `MAX_MISSION_ADDONS = 2` and reject `category === 'corporate'` (HTTP 400); `POST /api/wix/ecom-validations/v1/get-violations` (legacy alias `/api/wix/ecom-validations/v1/get-validation-violations`, with Bookings Reader V2 `additionalFields` lookup) enforces birthday+coupon and loyalty+coupon non-stacking server-side via RS256 Custom App JWT verification; public inquiry forms (`/api/contact`, `/api/workshops`, `/api/ground-school/inquiries`) absorb filled honeypots silently and use `lib/security/public-inquiry-throttle.ts`; `/api/refund-requests` checks `isHoneypotFilled` before schema validation (returning generic `400 { error: 'Invalid request.' }`), returns `acknowledged: false` on unverified public submissions (never emailing caller-supplied addresses), returns `409` + `Retry-After: 5` on concurrent pending retries, and fails closed `503` on rate-limiter errors; and `lib/sendgrid.ts` fails closed in production when `SENDGRID_API_KEY` is missing. `proxy.ts` excludes `/api/*` from locale rewrites, returns `404` JSON (`Cache-Control: no-store`) for `/<lang>/api/*` (paired with `app/api/route.ts` and `app/api/[...slug]/route.ts` catching `/api` and unknown `/api/*` with `404` JSON `no-store`), and supplies a per-request CSP nonce with no `script-src 'unsafe-inline'`; pages therefore render dynamically rather than relying on static HTML caching.
- **Optimized Client Bundle.** `@wix/sdk` (`lib/wix/member-client-config.ts`, ~61 KiB gz saved for anonymous visitors, with unused `plansV3` removed) loads dynamically on first member use, `BookingStorefrontView.tsx` lazy-loads `AmazonFlightStorefront` via `next/dynamic`, `components/contact/use-contact-url-prefill.ts` dynamically imports `subscription-passes` and `experience-routes`, `lib/wix/{catalog,plans}.ts` avoid `SUBSCRIPTION_PASSES` value imports, and client i18n delivers only the active SSR locale bundle while language switches fetch `public/data/i18n/<lang>.json`.
- **Local offline simulation is development-only.** `npm run start:local` (`ALLOW_IN_MEMORY_STORE=true`) enables deterministic `generateKantorovichSlots()` and simulated SendGrid delivery for laptops and offline CI without Wix or SendGrid secrets. Never set `ALLOW_IN_MEMORY_STORE=true` in production.
- **Wix Headless is the sole booking and payment authority.** The browser revalidates the selected slot through `POST /api/wix/bookings/checkout`, creates a visitor-owned Wix Booking + Cart V2 draft, attaches the consent/birthday note, and opens Wix-hosted checkout. `POST /api/checkout` refuses `kind: 'booking'` with `409` and only handles Wix Gift Card checkouts (`kind: 'voucher'`).
- **Ground School is a coordinator-confirmed cohort request.** [`/ground-school`](app/(public)/ground-school/page.tsx) presents the seven-language FAA/EASA theory and oral-preparation overview, a four-week monthly study sequence, online / Tel Aviv / hybrid study formats, and public total tuition in ILS. Its request form delivers a consented request to Dispatch via SendGrid ([`POST /api/ground-school/inquiries`](app/api/ground-school/inquiries/route.ts)); it does not charge, reserve capacity, claim instructor credentials, award official training credit, or guarantee an external exam result.
- **Verified member isolation.** `GET /api/my-bookings` verifies every `Bearer` token against Wix Members (`lib/wix/member-auth.ts` returns `401` only on malformed tokens or Wix `401`/`403`, and throws `WixMemberAuthUnavailableError` → `503` on transient Wix 5xx/429/timeout failures) and combines Wix Bookings Reader V2 (for verified member `contactId`/email/`createdBy.memberId`, excluding `CREATED` drafts) with Wix Calendar V3 (`memberId/me`), alongside active Pricing Plan orders in `WixMemberSubscriptionPanel`.
- **Full Route & API Inventory.** All 24 page routes (`app/**/page.tsx`, 23 non-root) and 33 API endpoints (`app/api/**/route.ts`) are mapped in [`ARCHITECTURE.md`](ARCHITECTURE.md) §1B and verified against [`GENESIS.md`](GENESIS.md) (`725/725` coverage).

---

## Quick Start (Local Development)

### 1. Install Dependencies
```bash
# Node.js >=26.0.0 <27 and npm >=12.0.0 required (.node-version 26.11.1)
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

If port 3000 is already in use, identify the listener before stopping it:
```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
```
Use a different port for an additional local server:
```bash
npm run dev -- --port 3001
```

#### Testing from a phone, another device or a tunnel
`next dev` serves its HMR and dev assets only to loopback origins (`127.0.0.1`, `localhost`, `[::1]`). A page opened from a Wi-Fi LAN address (`192.168.x.x`, `10.x.x.x`), a `.local` name or a tunnel (ngrok, Cloudflare Tunnel, Tailscale, localtunnel) hydrates nothing until you opt in, because `next dev` listens on all interfaces. Add the flag to `.env.local`, or set it for one run, and restart the dev server:
```bash
DEV_ALLOW_REMOTE_ORIGINS=true npm run dev
```
Only the exact value `true` counts. It does not change what the server binds to: `next dev` listens on all interfaces with or without it. It widens which browser origins the dev-only assets and endpoints accept (Next's `allowedDevOrigins`, matched on the hostname of the request's `Origin`, or `Referer` when there is none): besides loopback it adds the LAN ranges, `.local` names, the tunnel domains above, this machine's own host name and addresses, and `simdream.co.il`. A page served from any of those origins, on any device on that network or for anyone who learns a tunnel URL, can then use the dev endpoints, so leave it off on shared or public networks and never set it in a deployment (`next start` ignores it). The origin list lives in `lib/config/allowed-dev-origins.mjs`.

---

## Local offline preview (`start:local`)

To run the production build locally without live Wix availability or SendGrid credentials, run `npm run build` followed by `npm run start:local`. It sets `ALLOW_IN_MEMORY_STORE=true`, so `/api/slots` uses the deterministic Kantorovich timetable and inquiry/refund routes simulate SendGrid delivery. Plain `npm run start` runs in fail-closed production mode (`503` without Wix availability / SendGrid). Never set `ALLOW_IN_MEMORY_STORE=true` in a real deployment.

---

## Wix Member authentication setup

1. Install Wix Site Members and configure email, recovery and any Google, Facebook or Apple providers in the Wix dashboard; all provider credentials stay in Wix.
2. In the Headless OAuth app, register the exact HTTPS callback `https://<host>/wix/members/callback` for every deployed origin. A broad origin allow-list alone is insufficient.
3. Grant the OAuth app the documented **Read Calendar** access needed for the signed-in member's Flight Deck session history.
4. Verify the Wix-hosted sign-in/register route, a guest booking without a Wix account, an active Pricing Plan order on `/subscriptions`, and the signed-in member's own appointments on `/dashboard`.

---

## Build & Quality Verification

To verify TypeScript types, generate the optimized production build, and preview it locally:
```bash
# Verify TypeScript strict type-checking and no unsafe type escapes
npm run lint

# Verify canonical GENESIS.md source coverage and reviewed source fingerprint
npm run docs:verify

# Verify Antigravity <-> Claude Code rules and SimDream-owned skills stay in sync (sync with `npm run agents:sync`)
npm run agents:verify

# Fast developer loop: typecheck, type hygiene, and Vitest (unit/integration/security/reliability)
npm run test:quick

# Verify scheduling and checkout-domain contracts
npm test

# Generate optimized static & serverless production build (all active App Router routes)
npm run build

# Build isolated test bundle in .next-test (used by Playwright suites)
npm run test:build

# Preview the production build locally on http://localhost:3000 offline
npm run start:local   # plain `npm run start` fails closed without live Wix availability / SendGrid

# Verify Wix Headless Bookings catalog, capacity pool, and Pricing Plans readiness (read-only)
npm run wix:smoke
npm run wix:readiness

# Build and preview/release the OpenNext Cloudflare Worker bundle for Wix Managed Hosting
npm run wix:build
npm run wix:preview
npm run wix:release

# Verify dependency advisories
npm audit --audit-level=high

# Full automated quality framework: unit/integration/security/reliability, e2e on Chromium,
# accessibility, usability, visual, and load smoke (use `npm run test:full` for all 5 browsers + Lighthouse; see TESTING.md)
npm run test:all
```

---

## Production Deployment (Wix Managed Headless)

The GitHub Actions pipeline is the release path for the Wix-managed frontend. See [`docs/GITHUB_WIX_CICD.md`](docs/GITHUB_WIX_CICD.md) for the independently activated preview/production GitHub Environment secrets and approval setup.

1. Merge an approved pull request to `main`; after all quality gates pass, GitHub creates an immutable Wix preview for that commit while the repository variable `WIX_PREVIEW_CI_ENABLED` is `true` (the `wix-preview` job in `ci.yml`).
2. Release Please opens a calculated SemVer release PR. It explicitly runs the same Verify workflow against that candidate; accept the preview and merge only after the candidate checks are green.
3. GitHub creates the immutable SemVer tag, proves that the exact SHA already passed the full `Verify` matrix on `main`, reruns deterministic source guards (`npm run test:quick`) on the tag before `publish` builds the Wix Worker (`npm run wix:build`) after `wix-production` approval and publishes through the Wix CLI, smoke-checks `/`, `/book`, and `/vouchers`, then `/` with a `Cookie` header, a translated blog article, live `GET /api/slots`, and same-origin `POST /api/subscriptions/checkout`, and automatically runs the post-deploy `verify-deployed-tag` job (`npm run test:staging:content -- --expect-version="$RELEASE_TAG"` + `npm run wix:check-blog-languages`, plus optional `run_purchase_suite`; see `docs/GITHUB_WIX_CICD.md`).
4. Roll back a verified version entirely from **GitHub Actions → Roll back Wix production**. No laptop Wix CLI session is required.

Release notes are generated in [`CHANGELOG.md`](CHANGELOG.md); the readable version-by-version index is [`RELEASES.md`](RELEASES.md). After a protected Wix publication succeeds, the matching immutable GitHub Release receives the tag commit, UTC publish time, Wix URL, workflow link and smoke-test outcome. It intentionally does not claim that separate Wix business configuration was activated.

The repository retains a self-managed Next.js deployment path for local development or a future non-Wix host. It is not the customer production release path.
