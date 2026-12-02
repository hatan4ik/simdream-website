# Sim Dream LTD - Boeing 737 MAX Flight Simulation Center

[![Framework](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![Database](https://img.shields.io/badge/Supabase-PostgreSQL-green)](https://supabase.com/)
[![Styling](https://img.shields.io/badge/Tailwind-CSS-38BDF8)](https://tailwindcss.com/)
[![Payments](https://img.shields.io/badge/Stripe-Payments-635BFF)](https://stripe.com/)

Production-grade website, multi-step booking engine, Amazon-style flight storefront, gift-voucher terminal, corporate CRM workshop portal, member purchase dashboard, and flight-dispatch command system for **Sim Dream LTD** (`simdream.co.il`), located at **Gershon Shatz St 36, Tel Aviv-Yafo, Israel** (Yehudit Light Rail / HaShalom Train Station • `055-507-1307` • `desk@simdream.co.il`).

> **Wix Headless architecture:** [`docs/WIX_HEADLESS_ARCHITECTURE.md`](docs/WIX_HEADLESS_ARCHITECTURE.md) describes the platform boundary, [`docs/WIX_HEADLESS_CUTOVER_RUNBOOK.md`](docs/WIX_HEADLESS_CUTOVER_RUNBOOK.md) is the controlled activation guide, [`docs/GITHUB_WIX_CICD.md`](docs/GITHUB_WIX_CICD.md) is the GitHub-controlled preview, release and rollback procedure, and [`docs/GITHUB_PR_AUTOMATION.md`](docs/GITHUB_PR_AUTOMATION.md) defines protected PR preflight and native auto-merge. The codebase includes visitor service reads, direct Wix capacity-preserving availability (`lib/wix/availability-adapter.ts`, `bookings-reader.ts`, and `capacity-preserving-availability.ts`), catalog reconciliation (`npm run wix:smoke`), a no-write activation gate (`npm run wix:readiness`), non-blocking shadow reads, native Wix Bookings + native duration-extending `bookedAddOns` (`lib/wix/native-addons.ts`, with `WIX_ADDON_PRODUCT_IDS` retained as a fallback for unmapped add-ons) checkout with combinable Wix Coupons (`100-OFF`, `15-OFF`) and Gift Cards (`8AQMJWNT1V5RK98D`) (`lib/wix/booking-checkout-client.ts`, active when `WIX_AVAILABILITY_ADAPTER_ENABLED=true`), native Wix eCommerce Cart V2 + Redirects V1 Gift Card variant checkout (`lib/wix/gift-cards.ts`), unified `/vouchers` Gift Card and Coupon verification (`lib/wix/verify-voucher-or-code.ts`), and a Pricing Plans hosted-checkout handoff with a Captain Dispatch fallback.

> 📐 **System Architecture & Visual Diagrams**: See [`ARCHITECTURE.md`](ARCHITECTURE.md) for full Mermaid sequence, workflow, topology, and interval-scheduling engine diagrams.
> 🧬 **Canonical Genesis & System Blueprint**: [`GENESIS.md`](GENESIS.md) is the sole current architecture/reconstruction prompt. Its source-coverage and fingerprint verification runs in CI; historical drafts live in [`docs/archive/`](docs/archive/README.md).
> 🔒 **Security policy**: [`SECURITY.md`](SECURITY.md) defines vulnerability reporting, credential rotation, and the repository's automated secret and dependency controls.

---

## Key Features

1. **"Why Fly with Sim Dream" Customer Value Pillars & Brand Experience**:
   - Emotional, customer-centric landing page answering "WHY":
     - **Full Captain's Command**: 70 tons of Boeing 737 LEAP-1B airliner power, authentic control loading, and cockpit sensory immersion (not an arcade game or ride).
     - **Active Airline Captain Mentorship**: 1-on-1 guidance with zero flight experience needed.
     - **Unrestricted Global Freedom**: 24,000+ airports (Kai Tak, Paro, Innsbruck, Ben Gurion) with custom extreme weather.
     - **Transformative Milestones & Fear of Flying**: Bucket-list gifts and therapeutic flight anxiety coaching.
   - Real-time **Ben Gurion Airport (LLBG)** METAR weather ticker and simulator operational status ribbon.
   - Dedicated **Customer Story & How It Works** page ([`/about`](app/(public)/about/page.tsx)) explaining the Sim Dream mission, the guided Boeing 737 session, and official Instagram/Facebook channels, alongside the **Fear of Flying** program ([`/fear-of-flying`](app/(public)/fear-of-flying/page.tsx)), **Offers & Benefits** hub ([`/offers`](app/(public)/offers/page.tsx)), multilingual **Aviation Blog** ([`/blog`](app/(public)/blog/page.tsx), [`/post/[...segments]`](app/(public)/post/[...segments]/page.tsx)), and unlisted **Refund Request** page ([`/refund`](app/(public)/refund/page.tsx)).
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
   - **Outbound fetch deadlines & concurrency (`lib/http/timeouts.ts`, `lib/booking/after-response.ts`)**: idempotent outbound reads carry deadlines (5s member token, 8s Wix/Google, 20s availability query); `POST /api/checkout` starts member verification and voucher resolution concurrently with slot checking; and voucher-funded confirmation emails run through `runBoundedBestEffort()` (3s bounded await before flushing so Workers without a durable `waitUntil` do not drop mail).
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
      - **Extra Cockpit Jumpseat Passenger (`+0 min` • `+₪90`)**: Bring a 4th observer guest into the cockpit behind the pilot seats (first 2 observer guests are included free).
   - **Availability-Driven Slot Selection (`store.getDurationAvailability`)**:
     - The slots API returns per-duration availability and daily-efficiency data for the selected date. The current package's slot list automatically selects the first available or smart-pairing recommendation when possible.
     - When a recreational promotional tier bump-up activates (e.g. `30m+1→60m`, `45m/60m+1→90m`, `any+2→120m`), `useBookingSchedule` switches `/api/slots` to the upgraded duration's own schedule grid (`resolveScheduleDurationMinutes()`), auto-snapping off-grid departures to the nearest compatible start with `SlotAdjustmentBanner`, and restoring pre-upgrade times when add-ons are unchecked.
     - Every displayed choice remains server-validated at checkout; unavailable dates, changed inventory, or add-ons that no longer fit produce a clear in-context error rather than a stale reservation.
   - **Quiet UI & Mobile/iPhone Optimization (`KantorovichCalendarScheduler.tsx`)**:
     - **Zero Technical Clutter**: Capacity rules run silently in the backend; customer-facing date cells, 7-language mission selector cards, and slot buttons display clean, human-readable times, prices, and **`★ Best Match`** badges without internal jargon.
     - **iPhone & Modern Smartphone Ergonomics**: Localized **week calendar by default** with an optional month view, 2-column generous mobile time-slot grid (`min-h-[64px]`), floating sticky bottom confirmation bar (`sticky bottom-3`), and `touch-action: manipulation` (zero 300ms tap delay).
     - **100% Browser-Blocker Immunity**: Built with semantic first-party `<button type="button">` elements and inline React state—zero iframes, popups, or ad-triggering class names.
   - **35-Day Pre-Populated QA Seed Dataset (`lib/db/seed-data.ts`)**:
     - `generateMonthAheadBookings()` deterministically generates realistic bookings for **today plus the next 35 calendar days** (36 dates total) across all 5 duration profiles and the 10-package `SIMULATOR_PACKAGES` catalog on the seven-day `09:00–24:00` schedule; the exact seed count varies with the calendar, and Saturday retains `saturday_prime` operating metadata (forbidding the Sun–Tue 45m promo) while all package prices remain flat all day.

5. **Corporate CRM Leadership Workshops (`/workshops`)**:
   - Executive leadership & team offsite modules based on commercial aviation **Crew Resource Management (CRM)** and **Threat & Error Management (TEM)**.
   - Dynamic inquiry submission pipeline directly feeding the Admin Dispatch board.

6. **Gift Voucher System (`/vouchers`)**:
   - Customizable digital boarding pass gift certificates (`voucherType: 'flight_certificate'`, package tiers `₪450`, `₪690`, `₪850`, `₪1,590`; no custom amount), matching each public package's flat all-day price.
   - Flexible **Gift Cards** (`voucherType: 'gift_card'`) skip the package value picker and offer the 7 fixed preset denominations (`GIFT_CARD_AMOUNTS_ILS`: `₪50`, `₪100`, `₪200`, `₪300`, `₪500`, `₪700`, `₪1,000`) followed by "Personalized Gift Card Details". Each card colour is mapped 1:1 to one balance (`skyline` ₪50, `ivory` ₪100, `moonlight` ₪200, `aurora` ₪300, `sunset` ₪500, `dusk` ₪700, `pearl` ₪1,000) and its live Wix Gift Card `variantId` and `wixMediaId` (`lib/catalog/gift-card-designs.ts`, `lib/wix/gift-cards.ts`).
   - Cryptographically generated, high-entropy redeemable flight codes valid for 12 months with online and counter redemption.

7. **Member Flight Deck (`/dashboard`)**:
   - Displays future sessions, previous sessions, saved purchase records, payment state, and boarding-pass links for the authenticated member.
   - Authentication runs through Wix Members PKCE OAuth via [`/login`](app/(auth)/login/page.tsx) and returns to [`/wix/members/callback`](app/wix/members/callback/page.tsx) with a tab-scoped session (legacy Supabase authentication remains as a self-hosted fallback on `/auth/callback` and `/auth/reset-password`).
   - Historical guest bookings are attached only after sign-in with the exact same confirmed email and only after payment; an anonymous email cannot retrieve purchase history.
   - Paid Stripe bookings expose a protected Stripe payment-receipt link. Formal tax invoices remain an external accounting integration.

8. **Admin Dispatch Command Center & Tiled Capacity Monitor (`/admin`)**:
   - **Tiled Daily Efficiency Bar**: Displays live occupied vs. total capacity minutes (`Занято: X / 900 мин`), wasted tail minutes (`Потери («хвосты»): 0 мин`), booked revenue, and a rules-based capacity projection.
   - **Dedicated Operational Sub-Consoles**:
     - Schedule & Bookings Command Center ([`/admin/bookings`](app/admin/bookings/page.tsx)): Live slot monitoring, booking status updates, and drag-and-drop or manual rescheduling.
     - Voucher Operations & Counter Redemptions ([`/admin/vouchers`](app/admin/vouchers/page.tsx)): Counter terminal for verifying and redeeming `SD-VOUCH-*` codes and checking Wix Gift Cards.
     - Corporate Workshop Leads Pipeline ([`/admin/workshops`](app/admin/workshops/page.tsx)): B2B CRM pipeline tracking executive offsite requests and participant capacities.
   - **Red Gap Collision Alert & Interactive Auto-Snap**: Detects orphan gaps if an admin manually shifts a slot to an unaligned time (e.g. `19:00`) and provides one-click **Auto-Snap** buttons (`18:00` or `19:15`) to restore Zero-Waste alignment.
   - **Exact dry-run draft allocator**: `POST /api/admin/schedule-optimization` evaluates up to eight flexible, 15-minute-aligned draft requests against existing immutable bookings. It maximizes declared value without increasing orphan capacity and never writes a booking. This is the safe integration boundary for a later OR-Tools CP-SAT service.
   - **Master AI Reproduction Blueprint**: Full technical blueprint and prompt instructions for reproducing both Member and Admin dashboards are documented in [`DASHBOARD_REPRODUCTION_SPEC.md`](DASHBOARD_REPRODUCTION_SPEC.md).
   - Admin booking operations: protected reads plus PATCH-based rescheduling and status changes. In legacy local mode, checkout creation is handled by `/api/checkout`; in Wix-authoritative mode, the browser validates the selection through `/api/wix/bookings/checkout` and creates the native Wix Booking/Cart V2 checkout instead. `POST /api/bookings` intentionally returns 405 in both modes. Also includes the Corporate CRM leads pipeline and counter voucher redemption terminal.

9. **Amazon.com Shop-Style Flight Storefront GUI (`/book`)**:
   - **Dual Storefront Mode**: Toggle seamlessly on desktop (`hidden sm:flex`) between the **Amazon-Style Single-Page Catalog** ([`AmazonFlightStorefront.tsx`](components/scheduler/AmazonFlightStorefront.tsx)) and the **Guided 3-Step Wizard** ([`KantorovichCalendarScheduler.tsx`](components/scheduler/KantorovichCalendarScheduler.tsx)).
   - **Sticky Flight Buy Box**: Right-hand sticky column (`lg:col-span-4`) tracking real-time basket calculations, capacity runway bar (`maxAvailableMinutes`), combinable Coupon + Gift Card stacked discounts, and 1-click Express Pilot Manifest checkout.
   - **Curated 1-Click Package Combos ("Frequently Flown Together")**: Instant bundling of popular add-ons (e.g. *Cold & Dark Startup + Classical EU Trio*, *Crosswind/IFR Storm + Paro/Kai Tak Extreme Approaches*, *Mediterranean Islands + Extra Cockpit Guest*) with instant savings badges (`Save ₪212` / `15% OFF → 120m`, `Save ₪290`).
   - **Package Formula Badges**: Crystal-clear descriptions on every card eliminating customer uncertainty (e.g., `⭐ Takeoff/Landing + 1 World Trio (3 Airports Included)`, `⚡ Takeoff/Landing + 2 World Trios + Emergencies (1–2 Pilots)`).
   - **Accessible Mission Blueprint Modal**: Semantic `<dialog>` (`role="dialog"`, `aria-modal="true"`) breaking down the exact minute-by-minute flight profile, free observer jumpseat policy, and included world airport options.
   - **Fail-Closed Payment Feedback**: In legacy Stripe mode, if card payments are not configured, the checkout API returns a safe error and the storefront displays it immediately beside the checkout button. It does not create a pending card reservation or redirect to an unconfigured provider. In Wix-authoritative mode, Wix owns the hosted payment configuration and the local checkout writer refuses competing reservations.

10. **Google Places Review Feed (`/api/reviews`)**:
    - The header utility bar is the only place reviews render (no home-page carousel). It loads rating, count and review excerpts from `/api/reviews` without exposing `GOOGLE_PLACES_API_KEY` to visitors. A stored snapshot is served with a one-minute in-process memo plus edge caching (`Cache-Control: public, s-maxage=1800, stale-while-revalidate=3600` when populated, `s-maxage=60, stale-while-revalidate=30` when empty); if no snapshot exists or its store is unavailable, the server performs at most one shared Google read per process for each Israel 06:00/17:00 window rather than one read per page view.
    - If Google is unavailable on the first read of a cold process, or no Places key is configured, `/api/reviews` deliberately serves **no rating, count, or review excerpts**. The website never substitutes local or generated review *texts* for Google data; the utility bar then falls back to a labelled last-known aggregate (grade and count only, see below).
    - **Newest first, dated, translated by Google**: the refresh reads the legacy Place Details web service with `reviews_sort=newest` (Places API (New) has no review sort and returns five relevance-ranked favourites) once, untranslated, and Google Cloud Translation renders each review into the page languages it was not written in (Google Places itself never translates), so `/api/reviews?language=<page language>` serves the translation and the text as written; the utility-bar dropdown shows the newest reviews in chronological order with the author's avatar, name and profile link, the publish date, a "Show original" switch and a "Translated by Google" notice, plus the ordering notice and Google's review-policy link the Places policies require.
    - **Twice-daily snapshot**: [`.github/workflows/google-reviews-snapshot.yml`](.github/workflows/google-reviews-snapshot.yml) calls `POST /api/reviews/refresh` at 06:00 and 17:00 Israel time (the cron fires at both candidate UTC hours and [`scripts/google-reviews-snapshot-hour.mjs`](scripts/google-reviews-snapshot-hour.mjs) skips the wrong one) with the `REVIEWS_REFRESH_TOKEN` repository secret as a Bearer token; the same value must be set on the Wix site (`wix env set REVIEWS_REFRESH_TOKEN`). The route stores one row in `google_reviews_snapshot` (migration 009) and [`lib/reviews/google-reviews-cache.ts`](lib/reviews/google-reviews-cache.ts) serves it with a one-minute in-process memo. The browser asks again when a long-open tab is shown. The refresh needs `GOOGLE_PLACES_API_KEY`; without a snapshot, the process-window fallback attempts the newest-first Google read, and only a missing key or a cold-process read failure makes the bar show five filled yellow stars, the grade and the count as a link to the Google profile, taken from the labelled last-known aggregate `LAST_KNOWN_GOOGLE_RATING` (exported by [`lib/reviews/use-google-reviews.ts`](lib/reviews/use-google-reviews.ts), stored as two numbers in [`lib/reviews/last-known-rating.json`](lib/reviews/last-known-rating.json); grade and count only, no review texts). Do not edit those numbers by hand: [`google-rating-refresh.yml`](.github/workflows/google-rating-refresh.yml) refreshes them weekly from the official Places API (New) through [`scripts/refresh-google-rating.mjs`](scripts/refresh-google-rating.mjs) and opens one rolling pull request for you to merge. It needs the `GOOGLE_PLACES_API_KEY` repository secret (see [`docs/GITHUB_PR_AUTOMATION.md`](docs/GITHUB_PR_AUTOMATION.md); [`scripts/setup-google-places-key.sh`](scripts/setup-google-places-key.sh) creates the restricted key and stores it without displaying it) and skips with a notice until it exists. Google's numbers replace it on every load once a snapshot is stored, and the dropdown appears only with real review texts.

11. **Voucher Management & 1-Click Session Cache Reapply**:
    - **Instant Removal & Price Reset**: Customers can remove applied gift vouchers or promo codes at any time to verify the original package price without page reloads.
    - **Session Storage Cache (`sessionStorage`)**: Cached as `simdream_cached_voucher`, providing an intuitive *«Saved in cache: [CODE] — 1-Click Reapply ↗»* chip to reapply discounts with zero typing.

12. **B2B / B2C Separation, Facility Hub & Regulatory Compliance**:
    - **Strict B2B / B2C Isolation**: Relocated "Corporate CRM Leadership Workshop" out of the consumer flight catalog, establishing an executive-tier B2B portal ([`/workshops`](app/(public)/workshops/page.tsx)) for corporate offsites.
    - **Operations & Facility Hub ([`/contact`](app/(public)/contact/page.tsx))**: Live transit directions (Yehudit Light Rail Red Line, HaShalom Train Station, paid parking), operating hours (Sun–Sat 09:00–24:00), minimum pilot age 10+, and verified contact lines (`055-507-1307`, `desk@simdream.co.il`).
    - **Legal Compliance Pages**: Integrated flight simulator safety regulations ([`/rules`](app/(public)/rules/page.tsx)) and privacy policies ([`/privacy-policy`](app/(public)/privacy-policy/page.tsx)).

13. **Flight Tracks & Wix Pricing Plans Checkout ([`/subscriptions`](app/(public)/subscriptions/page.tsx), `/experiences`, and `/pro#pro-tracks`)**:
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

- **Production is fail-closed.** Supabase service credentials, `NEXT_PUBLIC_APP_URL`, Stripe webhook signing, admin credentials, and migration `005_security_rate_limits.sql` must be configured before the related production features operate. The app never falls back to in-memory orders in production.
- **Abuse and script-injection controls are enforced.** Voucher verification and failed admin sign-ins answer `429` with `Retry-After` after their scoped limits; `requireAdmin` enforces an address lockout preflight (12 failed attempts per 15 min returning `429` even for correct credentials); unauthenticated Wix routes are rate-limited (`lib/wix/checkout-start-throttle.ts`: 30/10m bookings checkout, 10/10m subscriptions, 10/10m Wix Gift Cards, 20/10m IP + 20/10m per-code `wix-voucher-verify-code` on read-only `/api/wix/vouchers/verify` with a 60s auth-epoch Wix Coupons cache, 120/10m Wix-mode `/api/slots`, with bounded in-process fallback on Worker deployments); `GET /api/slots` caps time-extending add-ons at `MAX_MISSION_ADDONS = 2` (HTTP 400); public inquiry forms (`/api/contact`, `/api/workshops`, `/api/ground-school/inquiries`) absorb filled honeypots silently and use `lib/security/public-inquiry-throttle.ts`; and `lib/sendgrid.ts` fails closed in production when `SENDGRID_API_KEY` is missing. `proxy.ts` supplies a per-request CSP nonce with no `script-src 'unsafe-inline'`; pages therefore render dynamically rather than relying on static HTML caching.
- **Optimized Client & Database Access.** `@supabase/supabase-js` (`lib/supabaseClient.ts`, ~56 KiB gz saved) and `@wix/sdk` (`lib/wix/member-client-config.ts`, ~61 KiB gz saved for anonymous visitors) load dynamically on first use in the browser, `BookingStorefrontView.tsx` lazy-loads `AmazonFlightStorefront` via `next/dynamic`, `app/(public)/contact/page.tsx` dynamically imports `subscription-passes` and `experience-routes`, and client i18n delivers only the active SSR locale bundle while language switches fetch `public/data/i18n/<lang>.json` instead of bundling all 7 dictionaries. In `lib/db/store.ts` (decomposed across `store-*.ts`, `checkout-hold-store.ts`, and `demo-users.ts`), per-day availability, efficiency, and schedule optimization queries scope their database reads to `booking_date` (`getBookings(bookingDate)`) using the indexed `bookings_date_idx` column rather than loading the whole table.
- **Local simulation is development-only.** It is intended for UX development and is never a production persistence substitute.
- **Server-authoritative checkout has two mutually exclusive modes.** With `WIX_AVAILABILITY_ADAPTER_ENABLED=true`, the browser revalidates the selected mapped slot through the Wix checkout route, then Wix creates the Booking and Cart V2 draft and opens Wix-hosted checkout; the local `/api/checkout` writer returns `409` to prevent a second reservation. With the adapter disabled, the browser submits package, slot, add-on IDs and pilot details to the local checkout service; that server calculates duration and price, creates the Stripe Checkout URL, and a verified Stripe webhook alone confirms card payment.
- **Payment configuration is mandatory in the active authority.** In legacy Stripe mode, `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` must both be usable; missing or invalid configuration returns a clear HTTP 503 instead of a silent redirect failure. In Wix mode, the Wix payment provider and hosted checkout must be configured in Wix; source code alone cannot prove that external configuration.
- **Least-privilege database access.** Browser roles can read active package catalog data only. Bookings, voucher balances, workshop inquiries, and flight logs are accessed through server routes using the service role.
- **Ground School is a coordinator-confirmed cohort request.** [`/ground-school`](app/(public)/ground-school/page.tsx) presents the seven-language FAA/EASA theory and oral-preparation overview, a four-week monthly study sequence, online / Tel Aviv / hybrid study formats, and public total tuition in ILS. Its request form records only a consented request through [`POST /api/ground-school/inquiries`](app/api/ground-school/inquiries/route.ts); it does not charge, reserve capacity, claim instructor credentials, award official training credit, or guarantee an external exam result. The coordinator must confirm dates, capacity, instructor and final cohort plan before accepting enrollment.
- **Verified member ownership.** A booking is linked to a member only when the checkout email exactly matches that member's confirmed identity-provider email. Guest checkout remains available without an account; a verified member may later claim matching **paid** guest bookings. Protected history and Stripe receipts are never returned by an anonymous email lookup.
- **Database schema & migrations live in `lib/db/migrations/`.** Fourteen deterministic SQL migrations (`001_production_hardening.sql` through `014_atomic_voucher_and_hold_sweep.sql`) and `lib/db/schema.sql` define the complete persistence contract (including RLS, the GiST slot exclusion constraint, and atomic voucher/hold RPCs). Standard Supabase projects often default to `supabase/migrations/`; in SimDream, migrations are maintained in `lib/db/migrations/` for unified in-memory test mocks and zero-dependency local resilience.
- **Full Route & API Inventory.** All 29 page routes (`app/**/page.tsx`) and 26 API endpoints (`app/api/**/route.ts`) are completely mapped in [`ARCHITECTURE.md`](ARCHITECTURE.md) §1B and verified against [`GENESIS.md`](GENESIS.md) (658/658 coverage).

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

## Local demo accounts

Local demo controls appear only when Supabase is not configured and the app is not in production. They are not an authentication mechanism. On the Wix-managed frontend, production customer login uses Wix Members; Supabase authentication remains a legacy/self-hosted compatibility path for local booking history and Stripe receipts. `/admin` additionally requires the configured server-side HTTP Basic credentials.

To run the production build on your machine without Supabase, use `npm run start:local` (after `npm run build`). It sets `ALLOW_IN_MEMORY_STORE=true`, so the calendar and catalog use the seeded demo data. A plain `npm run start` is production mode and fails closed without a database: availability and the catalog answer 503 rather than showing data that isn't real. Never set `ALLOW_IN_MEMORY_STORE` in a real deployment.

---

## Supabase Database Setup (Production)

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard.
3. For a new project, apply [`lib/db/schema.sql`](lib/db/schema.sql), then review and apply any migrations not already represented by that schema. For an existing project, take a reviewed backup first and apply [`001_production_hardening.sql`](lib/db/migrations/001_production_hardening.sql) through [`014_atomic_voucher_and_hold_sweep.sql`](lib/db/migrations/014_atomic_voucher_and_hold_sweep.sql) in numeric order. Migration 001 intentionally rejects unresolved overlapping bookings; 002 adds member ownership and the `auth.users` profile trigger; 005 provides durable, privacy-preserving abuse controls; 010 adds the RLS-protected Ground School coordinator-request table; 011 adds refund-request persistence; 012 stores booking consent and birthday-discount facts; 013 adds the hosted Stripe Checkout columns of an unpaid card hold; and 014 adds the single-transaction atomic voucher booking and global stale-hold sweep RPCs.

   **Apply [`013_booking_hosted_checkout.sql`](lib/db/migrations/013_booking_hosted_checkout.sql) before deploying the release that contains it.** Without it card checkout still works: the customer still reaches Stripe, the booking is held as before, and the server logs that the hosted checkout could not be stored (the database error code and one fixed line, no customer data). But a pilot who returns and submits the same departure again cannot resume that payment page: until Stripe expires the session (30 minutes) and its webhook releases the hold, the retry answers 409 "You already have an unpaid reservation for this departure…".
4. In **Project Settings &rarr; API**, copy your project URL, anon key, and service role key into `.env.local`.
5. To elevate an account to Administrator:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-email@simdream.co.il';
   ```

---

## Wix Member authentication setup (managed frontend)

1. Install Wix Members and configure email, recovery and any Google, Facebook or Apple providers in the Wix dashboard; the provider credentials stay in Wix.
2. In the Headless OAuth app, register the exact HTTPS callback `https://<host>/wix/members/callback` for every deployed origin. A broad origin allow-list alone is insufficient.
3. Grant the OAuth app the documented **Read Calendar** access needed for the signed-in member's Flight Deck session history.
4. Verify the Wix-hosted sign-in/register route, a guest booking without a Wix account, an active Pricing Plan order on `/subscriptions`, and the signed-in member's own appointments on `/dashboard`.

## Legacy Supabase member authentication setup (self-hosted/local history)

The application includes the login UI, secure callback pages, password recovery, guest-to-member purchase linking, and protected booking/receipt APIs. Provider credentials cannot be created safely from source code, so complete these one-time dashboard steps before enabling the buttons in production:

1. In **Supabase Auth &rarr; URL Configuration**, set the production Site URL and explicitly allow each deployed callback URL, including:
   - `https://your-domain/auth/callback`
   - `https://your-domain/auth/reset-password`
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/reset-password`
   Add preview-domain variants only when those deployments need login.
2. In **Supabase Auth &rarr; Providers**, enable Email and choose the desired confirmation policy. For production delivery, configure a transactional SMTP provider and keep email confirmation enabled.
3. Configure Google OAuth in Google Cloud, Facebook Login in Meta for Developers, and Sign in with Apple in the Apple Developer portal. For each provider, register the Supabase callback URL shown by that provider's Supabase settings (normally `https://<project-ref>.supabase.co/auth/v1/callback`), then paste the provider's client credentials into Supabase. Keep every client secret out of `.env*` files and source control.
4. In Supabase, enable Google, Facebook, and Apple only after their credentials and scopes have been verified. A provider that does not return a verified email cannot claim historical guest purchases.
5. Run a real end-to-end test for each login method: create/sign in, confirm the email when applicable, make a guest booking, sign in with the exact same confirmed address, then verify the booking appears in `/dashboard` and the Stripe receipt is restricted to that member.

The dashboard exposes Stripe's payment receipt for paid card purchases. It does not create a statutory/tax invoice; connect the business's invoicing system if a formal invoice is required.

---

## Legacy Stripe Webhook Setup (Production)

To listen to local Stripe checkout events during development:
```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```
Add the outputted `whsec_...` secret to `STRIPE_WEBHOOK_SECRET` in `.env.local`.

Set `STRIPE_SECRET_KEY` as well. In legacy Stripe mode, card checkout remains intentionally unavailable until both values are valid; the storefront will show the server's message directly above the checkout button. `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is not required by the current hosted Stripe Checkout redirect flow.

For a legacy Stripe deployment, register `https://your-domain/api/webhooks/stripe` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, and `checkout.session.async_payment_failed`. A legacy booking or voucher is not marked paid from the redirect page; only this signature-verified webhook activates it, and expired sessions release their pending inventory. Wix-authoritative checkout instead requires Wix-side payment and order verification.

---

## Build & Quality Verification

To verify TypeScript types, generate the optimized production build, and preview it locally:
```bash
# Verify TypeScript strict type-checking and no unsafe type escapes
npm run lint

# Verify canonical GENESIS.md source coverage and reviewed source fingerprint
npm run docs:verify

# Fast developer loop: typecheck, type hygiene, and Vitest (unit/integration/security/reliability)
npm run test:quick

# Verify scheduling and checkout-domain contracts
npm test

# Generate optimized static & serverless production build (all active App Router routes)
npm run build

# Build isolated test bundle in .next-test (used by Playwright suites)
npm run test:build

# Preview the production build locally on http://localhost:3000 with demo data
npm run start:local   # plain `npm run start` needs Supabase (fails closed without it)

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
3. GitHub creates the immutable SemVer tag, proves that the exact SHA already passed the full `Verify` matrix on `main`, reruns deterministic source and production-build checks on the tag, waits for `wix-production` approval, publishes through the Wix CLI, and smoke-checks `/`, `/book`, and `/vouchers`, then `/` with a `Cookie` header, a translated blog article, live `GET /api/slots`, and same-origin `POST /api/subscriptions/checkout` (see `docs/GITHUB_WIX_CICD.md`).
4. Roll back a verified version entirely from **GitHub Actions → Roll back Wix production**. No laptop Wix CLI session is required.

Release notes are generated in [`CHANGELOG.md`](CHANGELOG.md); the readable version-by-version index is [`RELEASES.md`](RELEASES.md). After a protected Wix publication succeeds, the matching immutable GitHub Release receives the tag commit, UTC publish time, Wix URL, workflow link and smoke-test outcome. It intentionally does not claim that separate Wix business configuration was activated.

The repository retains a self-managed Next.js deployment path for local development or a future non-Wix host. It is not the customer production release path.
