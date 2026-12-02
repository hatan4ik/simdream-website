# SimDream — Canonical Genesis

The **single canonical architecture and reconstruction document** for this repository. It has two parts:

- **Phase 1, codebase analysis**: what the system is, how it is built, and why.
- **Phase 2, the Genesis Prompt**: a self-contained prompt that instructs an AI coding agent to rebuild this exact system from scratch.

<!-- GENESIS-SOURCE-FINGERPRINT: sha256:d00a7c6d7bb6964c0df6420b9628595ed79065aa9ce858ea40f2d0b6bc68270a -->

## Verification contract

### Authority order

1. **Current runtime source, schema, migrations, and configuration** are authoritative for what the product does.
2. [`AGENTS.md`](AGENTS.md) is authoritative for the intended engineering, UX, brand, i18n, security, and QA constraints.
3. This document is the sole canonical explanation and reconstruction prompt. It must be updated when either authority changes.
4. Supporting references—[`ARCHITECTURE.md`](ARCHITECTURE.md), [`KANTOROVICH_SCHEDULER_SPEC.md`](KANTOROVICH_SCHEDULER_SPEC.md), [`CALENDAR_LOCALIZATION.md`](CALENDAR_LOCALIZATION.md), and [`TESTING.md`](TESTING.md)—supply diagrams and operational detail. Historical drafts are retained only in [`docs/archive/`](docs/archive/README.md); they are never authoritative.

### Mechanical completeness gate

Run `npm run docs:verify` (also run by `test:quick`, `test:all`, and CI). [`scripts/check-genesis-coverage.ts`](scripts/check-genesis-coverage.ts) derives a checklist from the repository and fails if this document omits any current page/API route, database table/function/migration, environment variable, catalog ID/price, exported domain function, library module, component, quality script/project/workflow, or AGENTS invariant. It also rejects known false claims such as `/about` redirecting to `/pro` or a 14-day default calendar.

The fingerprint above covers the reviewed source/configuration/test/docs surface. Any covered file change makes verification fail until a human reviews the diff and deliberately runs `npm run docs:genesis:stamp`. The hash is a **review ratchet**, not a claim that prose is automatically semantically correct.

### Evidence map and confidence boundaries

| Subject | Source evidence | Confidence |
| --- | --- | --- |
| Route map and protection | [`app/`](app), [`proxy.ts`](proxy.ts), [`next.config.mjs`](next.config.mjs) | Code-verified |
| Booking, pricing, payments, webhooks | [`lib/booking/checkout-service.ts`](lib/booking/checkout-service.ts), [`lib/booking/checkout-ports.ts`](lib/booking/checkout-ports.ts), [`lib/booking/checkout-composition.ts`](lib/booking/checkout-composition.ts), [`lib/wix/checkout-shadow.ts`](lib/wix/checkout-shadow.ts), [`lib/stripe.ts`](lib/stripe.ts), [`app/api/`](app/api) | Code-verified; provider activation still external |
| Scheduling and calendar | [`lib/scheduler/`](lib/scheduler), [`components/scheduler/`](components/scheduler), [`lib/i18n/calendar-presentation.ts`](lib/i18n/calendar-presentation.ts) | Code-verified |
| Auth, membership, ownership | [`lib/auth/`](lib/auth), [`lib/wix/member-client.ts`](lib/wix/member-client.ts), [`lib/wix/member-profile.ts`](lib/wix/member-profile.ts), [`lib/wix/member-auth.ts`](lib/wix/member-auth.ts), [`lib/wix/member-bookings.ts`](lib/wix/member-bookings.ts), [`app/dashboard/page.tsx`](app/dashboard/page.tsx) | Code-verified; Wix member and Calendar permissions remain external configuration |
| Database and data integrity | [`lib/db/schema.sql`](lib/db/schema.sql), [`lib/db/migrations/`](lib/db/migrations), [`lib/db/store.ts`](lib/db/store.ts) | Code-verified; applied production migrations still external |
| Brand and customer UX | [`app/globals.css`](app/globals.css), [`components/brand/`](components/brand), [`components/about/`](components/about) | Code-verified |
| Test/CI quality gates and Wix delivery | [`tests/`](tests), [`scripts/test-all.ts`](scripts/test-all.ts), [`.github/workflows/ci.yml`](.github/workflows/ci.yml), [`.github/workflows/codeql.yml`](.github/workflows/codeql.yml), [`.github/workflows/pr-mergeability.yml`](.github/workflows/pr-mergeability.yml), [`.github/workflows/enable-trusted-automerge.yml`](.github/workflows/enable-trusted-automerge.yml), [`.github/workflows/security-history-audit.yml`](.github/workflows/security-history-audit.yml), [`.github/workflows/release-please.yml`](.github/workflows/release-please.yml), [`.github/workflows/wix-release.yml`](.github/workflows/wix-release.yml), [`.github/workflows/wix-rollback.yml`](.github/workflows/wix-rollback.yml), [`.github/workflows/google-rating-refresh.yml`](.github/workflows/google-rating-refresh.yml), [`docs/GITHUB_WIX_CICD.md`](docs/GITHUB_WIX_CICD.md), [`docs/GITHUB_PR_AUTOMATION.md`](docs/GITHUB_PR_AUTOMATION.md) | Code-verified; GitHub's environment secrets/approvals and a passing remote deployment are external state |

No repository review can prove Supabase OAuth providers, Stripe webhook delivery, SendGrid sender verification, Google Places access, or applied production migrations. Those must pass the live verification checklist in **Definition of Done** before launch.

---

## Phase 1: Codebase Analysis

### 1. Tech stack and dependencies

| Layer | Technology | Used for |
| --- | --- | --- |
| Framework | **Next.js 16.4** (App Router, Turbopack), **React 19.3**, **TypeScript 6.0** (strict) | Pages, route handlers, prerendering. `proxy.ts` is Next 16's replacement for middleware. |
| Styling | **Tailwind CSS 4.3** via `@tailwindcss/postcss`, plus a legacy `tailwind.config.ts` loaded with `@config`; `clsx` and `tailwind-merge` | Utility styling, brand tokens in `@theme`, three interface themes. |
| Icons and effects | `lucide-react`, `canvas-confetti` | Icons; the booking-success celebration (suppressed under reduced motion). |
| Validation | **zod 4** | Mutable API payloads and date/optimizer inputs (`lib/validation.ts`), with route-level validation for narrow path/query parameters. |
| Database and auth | **Supabase** (`@supabase/supabase-js` 2) plus **Wix Members** (`@wix/sdk`, `@wix/members`) | Supabase stores legacy/local bookings, vouchers, leads and profiles; Wix is the primary hosted-member login, subscription-order and native appointment identity boundary. |
| Payments | **Stripe** (`stripe` 23 on the server) | Hosted Checkout; for card-funded local bookings, a signature-verified webhook is the only path to "paid". A fully funded, previously paid voucher is redeemed atomically and confirms its voucher-funded booking inline. |
| Email | Native `fetch` to SendGrid v3 API (`lib/sendgrid-transport.ts`) | Booking confirmations, voucher activation, and contact/inquiry emails; fails closed in production (`NODE_ENV === 'production' && ALLOW_IN_MEMORY_STORE !== 'true'`) when `SENDGRID_API_KEY` is missing (simulated in dev/test/`ALLOW_IN_MEMORY_STORE=true` only). |
| Customer contact | `components/layout/WhatsAppAction.tsx` | A persistent, high-visibility WhatsApp action to the official SimDream customer-support number; no Wix AI Site-Chat widget or visitor messaging API is present. |
| Reviews | Google Places, read **twice a day** (06:00 and 17:00 Israel time) into a stored snapshot by `POST /api/reviews/refresh` (`lib/reviews/google-reviews-source.ts` → `lib/reviews/reviews-snapshot-store.ts`, table `google_reviews_snapshot`, migration `009_google_reviews_snapshot.sql`); without a stored snapshot (no refresh yet, or no snapshot store because the Wix site has no Supabase variables) `getCachedGoogleReviews()` keeps the same cadence itself, reading Google once per process per 06:00/17:00 Israel window (`lib/reviews/snapshot-window.ts`) so visitors always see live newest-first reviews; the header utility bar is the **only** place reviews render (there is no home-page carousel): newest first, author avatar/name/profile link, publish date, "Show original" switch with a "Translated by Google" notice, ordering notice and review-policy link | Live rating, review count and excerpts only when attributable Google data is available. The source is the legacy Place Details web service with `reviews_sort=newest` and the field list `reviews,rating,user_ratings_total`, because Places API (New) returns only five relevance-ranked reviews and has no sort parameter; one untranslated read supplies the originals; Google Places never translates reviews (asked for a language it only selects reviews written in it), so `lib/reviews/review-translation.ts` asks Google Cloud Translation (Basic v2) once per page language for the reviews not written in it, with the same API key (`GOOGLE_TRANSLATE_API_KEY` overrides) and "Cloud Translation API" enabled on the project; each refresh costs one Atmosphere request plus at most seven translation requests, the store keeps all seven languages with the text as written for the "Show original" switch, and when translation is unavailable the originals are served as they are and the snapshot `source` says so. `sortNewestFirst()` re-orders by publish time regardless of what Google sends, and star-only reviews (no text) are dropped. `.github/workflows/google-reviews-snapshot.yml` runs at 03:07, 04:07, 14:07 and 15:07 UTC and `scripts/google-reviews-snapshot-hour.mjs` lets only the runs whose Israel hour is 06 or 17 through (both daylight-saving offsets), then calls the refresh route on the host in the repository variable `REVIEWS_REFRESH_HOST` with the `REVIEWS_REFRESH_TOKEN` repository secret as a Bearer token (compared with `constantTimeEqual()` from `lib/security/constant-time.ts`; the same value must be set on the Wix site with `wix env set`; 503 while it is missing or shorter than 32 characters, 401 for any other caller, skip-with-notice in the workflow while the secret is missing). `GET /api/reviews?language=` serves the stored snapshot with a 60 s in-process memo. If no stored snapshot is available, the first request in a process/window may initiate the one shared Google read; concurrent and later requests reuse that result until the next Israel-window boundary, so no visitor request causes an independent Google call. The route answers zero live-review data only when no Places key is configured or Google refuses the first cold-process read; then the utility bar uses the labelled last-known aggregate. The persistent utility bar shows Google's own rating row (large score, five stars filled to the rating, grey localized count such as `127 reviews`) and opens a compact dropdown of the first three stored reviews. Every page load asks `/api/reviews` again, and a tab shown again after a minute re-reads; a failed request keeps the last good numbers. The server API only reports Google-supplied data; the admin `POST /api/reviews` refreshes when a key exists and otherwise reports the stored or window-fallback state with `refreshed: false`. The browser then shows a labelled last-known aggregate (`LAST_KNOWN_GOOGLE_RATING`, exported by `lib/reviews/use-google-reviews.ts` and stored as two numbers in `lib/reviews/last-known-rating.json`) as five yellow stars filled to the grade (all five while it is 5.0), the grade and the count in a plain link to the Google profile (`data-google-rating-live="false"`). Those two numbers are refreshed weekly, never by hand: `.github/workflows/google-rating-refresh.yml` runs `scripts/refresh-google-rating.mjs`, which reads only the official Places API (New) with field mask `rating,userRatingCount` (it rejects a non-finite or out-of-range grade, a non-integer or zero count and any HTTP error, rounds the grade to one decimal and prints the JSON; it reads and writes no file, so the workflow step writes `lib/reviews/last-known-rating.json` with plain shell and only a `git diff` change leads to a commit), then force-updates one rolling `automation/google-rating` pull request titled `fix(reviews): refresh Google rating to …`. It needs the repository secret `GOOGLE_PLACES_API_KEY` and skips with a notice while it is missing. The owner merges that PR, because a merge made by github-actions never starts Verify on `main` and Release Please would not see it. The JSON is excluded from the Genesis fingerprint, and the specs read it instead of pinning it. Google's own numbers replace it on every load once a snapshot exists, and review texts are never invented, so the dropdown appears only with texts Google supplied. |
| Testing | Vitest 5.1 (+ v8 coverage), fast-check, Playwright 1.65, axe-core, autocannon, Lighthouse CI (via `npx`) | The four quality gates (see Phase 2). |
| Runtime | Node 26.11.1 with npm 12.2.3, deployed as a Wix-managed Worker through the Wix CLI (with the existing self-managed deployment path retained) | `@wix/cli` 1.2.20 requires Node 24.22.1 or newer; `@opennextjs/cloudflare` builds the Next.js server and static assets; Wrangler bundles the final ESM worker artifact Wix executes. |

**Local development origins:** Next 16's dev resource guard in `next.config.mjs` (`allowed-dev-origins.mjs`) permits loopback origins (`localhost`, `127.0.0.1`, `[::1]`) by default; private-LAN ranges, mDNS hosts, the current machine's hostname/IPs, approved development tunnels (ngrok, TryCloudflare and localtunnel), Tailscale and SimDream hosts are enabled only when `DEV_ALLOW_REMOTE_ORIGINS=true`. This is development-only configuration for HMR and device testing; it is not a production access-control boundary.

### 2. System architecture

```text
Browser (7 languages, 3 themes)

> **Current customer-contact boundary:** Wix AI Site-Chat has been removed from the frontend, package manifest, client wiring and smoke tooling. Any older migration prose below that mentions `WixSmartChat`, `@wix/ai-site-chat` or `wix:chat:smoke` is superseded. The only persistent conversational action is [`WhatsAppAction`](components/layout/WhatsAppAction.tsx), which opens the official SimDream WhatsApp channel.
  │
  ├─ Request-rendered pages ──── app/(public)/*, app/page.tsx, app/(auth)/login, app/dashboard, app/auth/*
  │     proxy.ts provides a per-request CSP nonce; clock-dependent text renders only in the browser
  │
  ├─ proxy.ts ─────────────────── strict nonce CSP on HTML; HTTP Basic auth for /admin/:path*
  │
  └─ Route handlers (app/api/*) ── zod validation → lib services → lib/db/store.ts (repository)
                                        │                     │
                                        │                     ├─ Supabase Postgres (production, service role)
                                        │                     └─ in-memory seed store (dev/test; explicit opt-in elsewhere)
                                        ├─ lib/scheduler/* (pure, deterministic scheduling and pricing)
                                        ├─ lib/security/rate-limit.ts (durable abuse controls)
                                        ├─ lib/stripe.ts ──── Stripe Checkout + webhook verification
                                        ├─ lib/sendgrid.ts + lib/sendgrid-transport.ts ── transactional email (native fetch v3)
                                        └─ lib/reviews/* ──── stored Google reviews snapshot, refreshed twice a day (06:00/17:00 Israel); without one, one Google read per process/window
```

- **Entry points**: `app/layout.tsx` (providers: language, theme, auth; one sticky site chrome wrapping the utility bar and navbar, skip link, single `<main>`, footer), `proxy.ts` (admin guard), `app/api/**/route.ts` (26 route modules), `app/sitemap.ts`, `app/robots.ts`.
- **Cross-page customer draft inheritance** (`lib/customer/customer-draft.ts`): `useCustomerContactSeed` and `useCustomerDraft` share already-entered contact fields (`fullName`, `email`, `phone`) and `birthDate` across `/book`, `/vouchers`, `/workshops`, `/contact`, `/ground-school`, and `/refund` strictly in SPA module memory (via `useSyncExternalStore`) plus authenticated `user` profile fallbacks, never overwriting user-typed input, clearing on sign-out, and never persisting customer PII or `birthDate` to Web Storage (`localStorage`/`sessionStorage`); `birthDate` is forwarded only to Wix Hosted Checkout when provided.
- **Repository pattern**: `lib/db/store.ts` is the data access facade, decomposed under 400 lines across `lib/db/store-mappers.ts`, `lib/db/store-vouchers-inquiries.ts`, `lib/db/store-confirmations.ts`, `lib/db/store-schedule.ts`, and `lib/db/demo-users.ts` (dev-only seed arrays load lazily via `lib/db/seed-data.ts` so production Workers skip cold-start seeding). A `production` getter (`isPersistentStore()`) chooses Supabase when production is configured, the seeded in-memory store in development and tests, and **throws `PersistenceError` (answered as HTTP 503)** in production without a database, unless `ALLOW_IN_MEMORY_STORE=true` (demo servers only).
- **Per-language client i18n bundles**: `lib/i18n/server-locale.ts` resolves the active SSR locale bundle (`lib/i18n/locale-bundle.ts` + `lib/i18n/languages.ts`) once in `app/layout.tsx`, while client language switches fetch per-language static JSON from `public/data/i18n/<lang>.json` so client chunks never bundle all 7 dictionaries at once.
- **Checkout dependency boundary**: `lib/booking/checkout-service.ts` owns pricing, scheduling, guest identity and lifecycle rules while depending only on the narrow `CheckoutDependencies` ports in `lib/booking/checkout-ports.ts`. `lib/booking/checkout-composition.ts` adapts the current Supabase store, Stripe hosted checkout, SendGrid and verified member resolver; `lib/booking/checkout-runtime.ts` is the route-facing composition. A Wix adapter must implement those ports and pass the same contract tests before it can be selected—never bypass the service or write directly from the browser.
- **Ground School cohort-details flow**: `/ground-school` is a separate Professional Training navigation destination, not a simulator product or `/book` slot. [`components/ground-school/GroundSchoolView.tsx`](components/ground-school/GroundSchoolView.tsx) renders the seven-language FAA/EASA theory and oral-preparation overview, a four-week monthly intensive sequence, online / Tel Aviv / hybrid options, and the public total tuition of **₪3,806**. The request form calls `POST /api/ground-school/inquiries`; it records a consented request in the `ground_school_inquiries` table through `lib/db/store.ts`, is rate-limited, and returns only an id and `new` status. `GET` and `PATCH` on the same route are admin-only, so contact details never reach a public lookup. Migration `010_ground_school_inquiries.sql` enables RLS and revokes browser database access. This is an enrollment-details request only: it neither accepts payment nor reserves a seat. The coordinator must confirm actual dates, instructor credentials, capacity and the final cohort plan before enrollment. It is independent educational coaching—not FAA/EASA approval, official training credit, a licence/rating, or an exam-result guarantee.
- **Dispatch inquiry delivery**: `/contact` submits its seven-language form to `POST /api/contact`; it accepts JSON only (8 KiB maximum), Zod-validates a bounded name, email, optional phone, subject and message, and rate-limits a privacy-hashed client address to five requests per hour. The route sends the request only through the server-side SendGrid transport to `CONTACT_INQUIRY_RECIPIENT` (or the facility desk address). It returns `{ accepted: true }` with 202 **only after the mail provider accepts delivery**; absent, unavailable or failed transport returns a generic 503 and leaves the form open with the customer’s content intact. No provider detail, recipient detail or inquiry lookup is exposed to the browser, and contact delivery neither reserves a flight nor creates an order.
- **Wix Headless adapter** (`lib/wix/`, target architecture in `docs/WIX_HEADLESS_ARCHITECTURE.md`): `lib/wix/client.ts` exposes a shared read visitor client (`getWixClient()`) and a fresh per-request `createWixClient()` for stateful server writes (gift-card carts and pricing-plan redirect sessions); Bookings reads use REST because `@wix/bookings` is deliberately absent for its React 18 peer conflict. With `WIX_AVAILABILITY_ADAPTER_ENABLED=true`, `lib/wix/availability-adapter.ts` queries one representative sellable service per distinct duration (`30/45/60/90/120` = 5 calls, always including the selected service) plus a single 48-hour Bookings Reader V2 query (`lib/wix/bookings-reader.ts`, `includePreviousDay: true`, failing closed on missing pagination cursors), and filters departures through `lib/wix/capacity-preserving-availability.ts` (`filterCapacityPreservingStarts()`, stepping `effectiveDuration + 15m`, enforcing trailing-booking clearance, and rejecting closed-day or off-grid signed slots); `/api/slots` declares Wix authority, coalesces/caches public reads for 20 s, and `POST /api/checkout` refuses the competing local writer. `lib/wix/member-client-config.ts`, `member-client.ts`, `member-auth.ts`, `member-profile.ts` and `member-bookings.ts` implement lazy-loaded PKCE member login and an authenticated member-only Calendar projection; `components/wix/WixMemberSubscriptionPanel.tsx` displays the signed-in member's active Pricing Plan orders. The browser's Wix checkout revalidates the selected slot (reusing preloaded target-service slots), creates the native booking and Cart V2 draft, hydrates manifest contact data (and appends custom `pilot.notes` to the Cart V2 note on birthday checkouts), calculates the cart and opens Wix-hosted checkout; local Supabase/Stripe checkout remains the path while the adapter is disabled. `lib/wix/catalog.ts`, `gift-cards.ts`, `plans.ts`, `plan-benefit-pools.ts`, `subscription-redemption.ts`, `pricing-plan-payload.ts`, `backend-blueprint.ts`, `readiness.ts`, `managed-app-auth.ts`, `voucher-verify-server.ts`, and `checkout-shadow.ts` provide mapping, gift-card, Pricing Plan, benefit-pool audit, native credit-redemption, read-only `/api/wix/vouchers/verify` verification, and read-only readiness/shadow boundaries. `components/layout/social-channels.ts` owns social destinations; there is no Wix AI Site-Chat UI, dependency or smoke command. Code mappings and checkout sequencing are not proof of Wix account configuration, publication, payment-provider activation or successful external checkout: `wix:smoke`, `wix:readiness` and recorded staging evidence remain required. Production builds use only the public `wix.config.json` app/site pair for SimDream-Staging, never the live Editor site. `lib/wix/cart-v2-shared.ts` holds the environment-neutral Cart V2 mechanics: the endpoint URLs, the line-item and Create Cart bodies, the response shapes and the HTTPS checkout-URL rule that the browser adapter and the server Gift Card adapter (`lib/wix/gift-cards.ts`) both use, and the JSON POST through a caller-supplied `fetchWithAuth` and the Wix error envelope that the browser adapter uses. It imports no value, reads no environment and creates no client; `tests/unit/wix-browser-boundary.test.ts` holds it to that and fails when any `'use client'` module or browser adapter reaches, at any import depth, a `server-only` module, the server Gift Card adapter or `lib/wix/birthday-pricing-config.ts`.
- **Error taxonomy**: `PersistenceError` → 503 with a generic message; `BookingConflictError` → 409; `RecordNotFoundError` → 404. Clients never see stack traces or database messages.
- **Server authority**: the browser sends only IDs (package, date, start time, add-on IDs and, when applicable, a curated on-request World Trio ID) and pilot details. Prices, durations, end times and discounts are always recomputed on the server; an on-request route is registry-validated, requires a 60-minute or longer session and adds no surcharge.

### 3. Core business logic

Sim Dream LTD runs one full-size **Boeing 737 MAX 8 flight simulator** at Gershon Shatz St 36, Tel Aviv. The site sells and schedules sessions on that single simulator.

| Feature | Route(s) | Behaviour |
| --- | --- | --- |
| Marketing pages | `/`, `/experiences`, `/subscriptions`, `/subscriptions/thank-you`, `/about`, `/pro`, `/fear-of-flying`, `/blog`, `/post/[...segments]`, `/contact`, `/rules`, `/privacy-policy` | Five customer value pillars, live METAR ticker (LLBG) and facility open/closed status, Google reviews. `/` is the top-of-funnel Intent Route Gate (`components/home/`: `HomeHero`, `HomeRouteGate`, `HomeHowItWorks`, `HomeWhyUs`, `HomeFeaturedPackages`, `HomeCtaRibbon`) routing visitors cleanly into the 6 core customer funnels (`/experiences`, `/pro`, `/fear-of-flying`, `/subscriptions`, `/workshops`, `/vouchers`), presenting all five customer value pillars, and guiding a truthful 3-step visitor journey (Briefing & Mission Plan → Cockpit in Command → Mission Debrief) with single semantic `<Link>` controls. `/about` is the customer story; `/pro` is professional airline-assessment training; `/fear-of-flying` (`FearOfFlyingView`) is the single-package, calm landing page for the fear-of-flying session, which reuses the localized `pkg-fear-of-flying-90` copy and promises coaching, never a cure; `/subscriptions` is the seven-selectable-locale flight-track portal (outcome-first copy: it sells what the visitor flies by the fifth or tenth flight and never leads with the plan's duration), with post-checkout order confirmation on `/subscriptions/thank-you`. Specialist subscription records may use the controlled English fallback for Spanish while editorial Spanish copy is pending. `/blog` (`BlogIndexView`) is the flight deck journal with category filtering, search, and reading times; `/post/[...segments]` (`BlogPostPageView`, `lib/seo/blog-post-metadata.ts`, `lib/data/blog-seo.ts`) serves short ASCII canonical URLs through the supported locale-prefix protocol (`/post/<shortSlug>` and `/post/<lang>/<shortSlug>`) with 301/308 `permanentRedirect` from legacy Wix/Hebrew slugs, rich semantic content (`BlogContentRenderer`), contextual in-cockpit booking cards (`BlogConversionCta`, `BlogCard`), author bylines, and localized JSON-LD built in `lib/seo/blog-structured-data.ts`: a `BlogPosting` whose `author` is a `Person` from the byline registry `lib/data/blog-authors.ts` (name, role, `/about` URL and `sameAs` limited to the official Sim Dream profiles in `FACILITY_INFO`; the visible byline prints the same entry), a `dateModified` emitted only when the corpus records one (never a mirror of `datePublished`), and a localized `BreadcrumbList` Home → Blog → article title whose labels the visible breadcrumb shares. |
| Booking engine | `/book`, `/book/success` | Two interfaces over identical availability logic: the guided 3-step wizard is the default; the one-page “Amazon-style” Express Shop remains an optional desktop-only view (`BookingViewSwitcher` is `hidden sm:flex`) and is never rendered as a phone choice. The default calendar is week view (month is togglable), with slot selection, add-ons, pilot manifest and checkout. It does not serialize a fabricated server date: until the browser resolves the Israel date, it renders a localized initialization state. Each calendar option uses the selected package's reserved cadence (30m → 45m, 45m → 60m, 60m → 75m, 90m → 105m, 120m → 150m) and preserves zero-waste capacity. With Wix authority enabled, a mapped flight takes the Wix-native guest/member flow (fresh slot validation with `customerChoices.addOnIds` extending duration for native add-ons → booking with native `bookedAddOns` from `lib/wix/native-addons.ts` → Cart V2 via `createWixCartForBooking`, skipping Stores products for native add-ons while retaining `WIX_ADDON_PRODUCT_IDS` as fallback for unmapped add-ons → `customerInfo` and shipping contact prefill → calculation → Wix hosted checkout), including Wix coupons (`100-OFF`, `15-OFF`) and native Gift Cards (`8AQMJWNT1V5RK98D`) combinable on the same cart; Wix receives the already-completed name, email and normalized phone so the payment page can prefill them, and any requested route or add-on list is appended to the Cart V2 note (`appendWixMissionSummaryToNote`). The local checkout endpoint refuses to create a competing reservation. An active Wix subscription member can enter `/book?subscription=wix` from the subscription flight deck; only the mapped 60m or 90m base session is eligible, and the browser opens Wix-hosted Bookings checkout with an exact server-resolved live slot. An on-request World Trio opens calendar-first, saves a validated request with the booking and explicitly awaits captain confirmation. The success page shows a boarding pass from a narrow public projection looked up by booking reference. |
| Persistent mobile chrome | `app/layout.tsx`, `LiveMetarBar`, `Navbar`, `Footer` | The utility bar and navigation share one centred 80rem column (the reviews and the quick links form one centred cluster, so a wide desktop never pins them to opposite screen edges; on phones with review data the quick links take their own row), and they travel as one sticky header, so language selection, all three official native-colour social channels, and the prominent official WhatsApp action remain reachable while scrolling. On phones from 360px the WhatsApp action sits beside Book in the navbar, between the logo and the menu, so the top bar holds the Google rating, the three social icons and the language selector on one row (it wraps to two only below about 340px, where WhatsApp returns to the top bar); from the tablet width up WhatsApp stays in the top bar. On phones, the footer is deliberately removed from page flow; its customer-story, contact, rules and privacy links, and the Cookie settings entry (which reopens the consent dialog and closes the menu, returning focus to the menu button), are reachable through the localized “About Us” disclosure in the mobile menu (`components/layout/navbar/MobileAboutGroup.tsx`). The header is split into `components/layout/navbar/` (`navigation-model.ts` pure data, `use-navbar-menus.ts` for every open/close, focus and keyboard rule, and one component per part: `DesktopNavTriggers`, `DesktopNavPanel`, `DesktopNavActions`, `UserMenu`, `NavBookLink`, `CompactNavActions`, `MobileNavigation`, `MobileAboutGroup`); `Navbar.tsx` only orchestrates and imports `./navbar/index`, because a bare `./navbar` would resolve to `Navbar.tsx` on case-insensitive file systems. |
| Noise-free flows | `/book?package=…` | Professional Training and Fear of Flying suppress all add-ons and combos (2-step flow), including in compact duration-picker labels; recreational uses the full 3-step flow. |
| Scheduling | `lib/scheduler/*` | Deterministic "tiled interval" engine: each flight reserves a fixed block (flight + turnaround), slots are generated per operating window, orphan gaps are prevented, departed slots close by the Israel clock, and a dynamic-programming optimizer previews zero-waste capacity for admins. |
| Gift vouchers and Gift Cards | `/vouchers`, `/book` | Legacy purchase uses high-entropy `SD-VOUCH-…` codes with local verification and atomic balance debit; when running on Wix Headless without Stripe configured (`!isPaymentsConfigured && isWixConfigured()`), `POST /api/checkout` routes `kind: 'voucher'` directly to `createWixGiftCardCheckout()` (`lib/wix/gift-cards.ts`) using `WIX_GIFT_CARD_PRODUCT_ID` and `WIX_GIFT_CARD_VARIANT_IDS`. The name fields start empty; the preview shows the labelled sample names Aviad Stern and Danielle Cohen until the buyer types the real ones. The live preview is the form's right, sticky column on desktop and sits between step 1 and step 2 on phones (one DOM order, CSS grid placement). Choosing the flexible Gift Card format removes the named-package value picker: step 1 is the "Quick-Select Gift Card Credit Balance" (one chip per card design: ₪50/100/200/300/500/700/1,000, with ₪200 marked Popular, no custom amount in either format: `voucherCheckoutSchema` accepts a Gift Card only at one of those seven balances, and `MIN_GIFT_VOUCHER_AMOUNT_ILS` is the lowest of them) and step 2 is "Personalized Gift Card Details", each with card-specific copy in all seven languages (`cardPresetsLabel`, `cardPresetsSubtitle`, `cardDetailsTitle`, `cardDetailsSubtitle`); the certificate format keeps its package picker, and both formats share one primary-variant `Button` as the checkout action (`tests/usability/gift-card-flow.spec.ts`). Each design is sold at one balance (Skyline Blue ₪50, Ivory ₪100, Moonlight ₪200, Aurora ₪300, Sunset Copper ₪500, Dusk Gold ₪700, Pearl ₪1,000; `amountIls` in the registry), so choosing a colour sets the checkout total and the "Available flight credit" on the card and highlights its quick-select chip, and choosing a chip shows its colour (`tests/e2e/gift-vouchers.spec.ts`); the panel opens on Ivory (₪100). Flexible local gift cards offer seven Apple-style colour swatches through [`GiftCardDesignPicker`](components/vouchers/GiftCardDesignPicker.tsx), while [`VoucherSenderFields`](components/vouchers/VoucherSenderFields.tsx) collects sender name, email, and normalized E.164 phone (`senderPhone`) so native Wix Gift Card checkout pre-fills phone alongside name and email via `lib/wix/checkout-prefill.ts`, using the lightweight registry in [`lib/catalog/gift-card-designs.ts`](lib/catalog/gift-card-designs.ts). Each design is one brand master render turned by `scripts/build-gift-card-art.mjs` into a transparent WebP for the preview and a JPEG on white for the email; every file shares one 1280×711 canvas with the whole card centred on it, so the preview shows the card uncropped at its natural proportions on every screen (`tests/usability/gift-card-preview.spec.ts`), and the swatches sit in a width-aware grid so a phone never scrolls the panel sideways; the closed, server-validated `gift_card_design_id` is persisted with the voucher and controls its post-payment email artwork. In Wix-authoritative checkout, a Wix-managed Gift Card is a separate stored-value payment method: the browser applies it to Cart V2, receives only an obfuscated code, and displays Wix-calculated credit and payable remainder alongside any active Wix coupon (`100-OFF`, `15-OFF`). |
| Corporate workshops | `/workshops` | B2B CRM/leadership lead form (`corporate_inquiries`), managed in admin. |
| Member area | `/login`, `/dashboard`, `/wix/members/callback` plus retained legacy `/auth/callback` and `/auth/reset-password` pages | Wix Members is the primary hosted sign-in/register path. The dashboard verifies the Wix member token server-side and lists only that member's Calendar sessions and active Pricing Plan orders; Wix Calendar entries intentionally do not display a price, invoice, Stripe receipt or local boarding pass. The retained Supabase path continues to protect legacy local booking history and Stripe receipts. Paid guest bookings attach to a confirmed legacy member only when the checkout email **exactly** matches. Guest checkout is always available. |
| Admin dispatch | `/admin`, `/admin/bookings`, `/admin/vouchers`, `/admin/workshops` | Daily efficiency report and gap-collision tester, booking manifest (reschedule, cancel), voucher terminal (verify, redeem), workshop CRM pipeline. Basic auth plus same-origin checks on mutations. |
| Payments | `POST /api/checkout`, `POST /api/webhooks/stripe`, Wix Cart V2 | Local card bookings stay `pending` until a verified `checkout.session.completed`; expiry or failure cancels. Eligible Wix Bookings flights (including native Wix Bookings add-ons, which extend the Wix slot to the whole mission) are paid and confirmed by native Wix checkout and use the Wix order/calendar instead of a local booking reference. Webhook-delivered local confirmations use a claimed/sent outbox for retry-safe delivery. |

**Wix-native Gift Card boundary:** In an eligible Wix-authoritative booking, the manifest exposes separate Coupon and Gift Card choices that can both be applied to the same cart. A Gift Card is applied to the visitor-owned Cart V2 draft through Wix, its applied amount and final payable remainder come from `Calculate Cart`, and the raw bearer code is immediately cleared in favour of Wix's obfuscated display value. It is not a local `SD-VOUCH-*` voucher or a promotion. On `/vouchers`, `VoucherBalanceCheckDrawer` and `lib/wix/verify-voucher-or-code.ts` call the read-only, rate-limited server endpoint `POST /api/wix/vouchers/verify` (`lib/wix/voucher-verify-server.ts`), which queries Wix Gift Cards Search V1 and Coupons Query V2 via `lib/wix/managed-app-auth.ts` (never creating probe bookings or temporary carts) and displays `ACTIVE` status plus available credit or percentage/ILS discount.

#### Source-verified active route inventory

The compact rows above describe product domains; this inventory is the source-verified routing contract as of this reconciliation. It supersedes any abbreviated route list or illustrative file tree below.

- **Pages (29):** `/`, `/about`, `/blog`, `/book`, `/book/success`, `/contact`, `/experiences`, `/fear-of-flying`, `/ground-school`, `/offers`, `/post/[...segments]`, `/privacy-policy`, `/pro`, `/refund`, `/rules`, `/simulator`, `/subscriptions`, `/subscriptions/thank-you`, `/vouchers`, `/workshops`, `/login`, `/auth/callback`, `/auth/reset-password`, `/dashboard`, `/wix/members/callback`, `/admin`, `/admin/bookings`, `/admin/vouchers`, `/admin/workshops`.
- **Route handlers (26 files):** `/api/admin/schedule-efficiency`, `/api/admin/schedule-optimization`, `/api/blog`, `/api/bookings`, `/api/checkout`, `/api/contact`, `/api/diagnostics/client-address`, `/api/ground-school/inquiries`, `/api/membership/bootstrap`, `/api/my-bookings`, `/api/my-bookings/[bookingReference]/receipt`, `/api/offers/capabilities`, `/api/packages`, `/api/refund-requests`, `/api/refund-requests/lookup`, `/api/reviews`, `/api/reviews/refresh`, `/api/slots`, `/api/subscriptions/checkout`, `/api/vouchers`, `/api/webhooks/stripe`, `/api/wix/birthday/claim`, `/api/wix/birthday-pricing/v1/calculate-price`, `/api/wix/bookings/checkout`, `/api/wix/vouchers/verify`, `/api/workshops`.
- **Permanent redirects:** `/simulator` and `/training` → `/pro`; `/aerophobia` → `/fear-of-flying`; `/book-online` → `/book`; the legacy Hebrew voucher route → `/vouchers`; `/cooperation` → `/workshops`; `/pricing-plans/list` → `/subscriptions`; `/blog/:slug` → `/post/:slug`.

### 4. Data models

TypeScript types in `types/index.ts` mirror the Postgres tables in `lib/db/schema.sql` (plus migrations 001–014):

| Type | Table | Key fields |
| --- | --- | --- |
| `SimulatorPackage` | `packages` | id, category, durationMinutes (30/45/60/90/120/240), priceIls, primeTimePriceIls, daytimeOnly, kantorovichVar |
| `Booking` | `bookings` or read-only Wix Calendar projection | bookingReference `SD-737-[A-Z2-9]{16}` for local rows; a Wix projection carries `source: 'wix'`, appointment timing/status and a display reference only. Calendar records never synthesize payment, price, receipt or invoice fields. |
| `GiftVoucher` | `gift_vouchers` | code `SD-VOUCH-[A-Z2-9]{18}`, initial value, current balance, sender/recipient, expiry, paymentStatus, Stripe session |
| `CorporateInquiry` | `corporate_inquiries` | company, contact, team size 1–500, goal, status pipeline |
| `UserProfile` | `profiles` | id = `auth.users.id`, email, role (`user`/`admin`) |
| `SecurityRateLimit` | `security_rate_limits` | hashed subject, fixed window, atomic attempt counter; no raw IP, username, or voucher code is stored |
| `FlightLog` | `flight_logs` | Declared in the schema and seed data, but not currently a durable production repository/dashboard flow. |
| `StoredReviewsSnapshot` | `google_reviews_snapshot` | One row (id 1): fetched_at, source, overall_rating, total_reviews_count and `reviews_by_language` JSONB (the newest Google reviews per page language: author attribution, publish time, Google's translation and the original). Replaced twice a day by `POST /api/reviews/refresh`; service role only. |
| `FlightSlot`, `DailyEfficiencyReport`, `PublicCapacityReport`, `MissionManifestCalculation` | computed | Scheduler outputs; the public report omits customer data. |

### 5. Observations from the analysis

- The Fear of Flying package id is `pkg-fear-of-flying-90`, but the product is a **60-minute** session (₪690). Keep the id for compatibility; do not trust the suffix.
- Admin authentication is interim HTTP Basic auth; the documented target is Supabase Auth with server-side roles and MFA.
- Voucher-code verification and failed admin Basic-auth attempts are rate-limited by a privacy-preserving, atomic database function (migration `005`); development and unit tests use an equivalent in-process limiter. The browser harness has a triple-gated `.next-test` isolation marker so parallel synthetic attackers cannot throttle unrelated authenticated journeys. Production fails closed when rate-limit persistence is unavailable. While a client address the deployment trusts (`clientAddressIsConfigured()`) has used up its failed admin attempts (12 per 15 minutes), `requireAdmin()` answers 429 to that address whatever it sends, the correct password included: it reads the budget with the non-consuming `peekRateLimit()` (5 s deadline), never locks out by username, the shared `unknown-client` bucket or an unconfigured address, and continues with a logged line when the state cannot be read. A request with no `Authorization` header is challenged without spending an attempt. The client address comes from exactly one header the server is configured to trust (`lib/security/client-address.ts`): `RATE_LIMIT_CLIENT_IP_HEADER` from a four-header allowlist, else `x-vercel-forwarded-for` on `VERCEL=1`, else `x-forwarded-for` read `RATE_LIMIT_TRUSTED_PROXY_HOPS` entries from the right (default the rightmost), so a spoofed leftmost entry or an unconfigured header never changes the bucket; a value of anything but hex digits, dots and colons is the shared `unknown-client`. The Wix-hosted Worker gets no default of its own (its runner is not provably Cloudflare's edge), and `wrangler.jsonc` stays limited to the bundle settings (`tests/unit/wrangler-config.test.ts`); SECURITY.md records the trust model, the edge posture and the owner's open checklist.
- HTML responses use a per-request CSP nonce from `proxy.ts`; this removes script-src `'unsafe-inline'`, but makes rendered pages dynamic rather than statically prerendered.
- Production requires migrations **001–014** applied in order on an existing database (or `schema.sql` plus 003–014 on a new one; 009 and 013 are idempotent and `schema.sql` already holds what they add, while 014 adds the atomic voucher/hold RPCs `create_voucher_booking_atomic`, `sweep_stale_unattached_holds`, and `create_pending_card_hold_atomic`).
- Only `/login` sets `noindex`. `/dashboard` and `/auth/*` are indexable (they hold no private data when signed out), so consider `noindex` there too.
- **Catalog authority is unified**: `GET /api/packages` and checkout resolve package names, prices and durations from the same immutable server-side `SIMULATOR_PACKAGES` registry. The optional legacy `packages` table is not a public-catalog dependency, so an absent table cannot take `/api/packages` offline on a Wix-hosted deployment.
- **i18n is not yet total**: the dictionary has seven-language parity and tests, but hard-coded English remains in some legal and admin surfaces, while specialist catalogue records use an explicit English fallback until their editorial review is complete.
- **Brand drift**: the success-page confetti and review-avatar gradients still use colours outside the Sim Dream tokens.
- **Flight logs are not a live feature**: `flight_logs` exists in SQL and seed data, but production reads and writes stay in memory and no dashboard renders them.
- **Types**: TypeScript strict mode, typed external-boundary schemas and `unknown` error handling are used; production code has no `any` escape. `npm run lint` runs `tsc --noEmit` plus [`scripts/check-type-hygiene.ts`](scripts/check-type-hygiene.ts), which rejects `as any`, typed `any`, and TypeScript suppression directives in application source.
- **Provider configuration cannot be proven from code**: OAuth providers, Stripe events, SendGrid sender verification and live reviews need the verification run in **Definition of Done** before launch.

---

## Phase 2: The Genesis Prompt

Copy everything between the markers into an AI coding agent that can create files and run commands.

<!-- BEGIN GENESIS PROMPT -->

### ROLE

You are a senior full-stack engineer building a production website end to end. Build exactly what this prompt specifies, verify every requirement with automated tests, and stop only when all four quality gates pass. Where a detail is unspecified, choose the simplest secure option and document it.

### PROJECT TYPE & CONTEXT

Build **simdream.co.il**, the booking and marketing platform for **Sim Dream LTD**, which operates one full-size **Boeing 737 MAX 8 flight simulator** at Gershon Shatz St 36, Tel Aviv-Yafo, Israel. Customers are recreational flyers and gift buyers, airline pilot candidates preparing for assessments, fearful flyers, and corporate teams. The platform sells timed simulator sessions, gift vouchers and corporate workshops, schedules them on the single simulator without double booking, takes cards through Wix Hosted Checkout when Wix is the active authority or through the legacy Stripe path otherwise, gives members a purchase history, and gives staff a dispatch back office. It must run in **seven languages** (Hebrew and Arabic right-to-left; English, Russian, French, Spanish and German left-to-right) and offer **three visual themes**.

### TECH STACK DIRECTIVES

- **Next.js 16** App Router with Turbopack, **React 19**, **TypeScript** strict. Use `proxy.ts` (not middleware) for request guards. Read `node_modules/next/dist/docs/` before using any Next.js API, because version 16 has breaking changes.
- **Tailwind CSS 4** with brand colour tokens in an `@theme` block in `app/globals.css`.
- **zod 4** for all request validation.
- **Supabase** (Postgres plus legacy Auth) for the local/legacy persistence path, accessed server-side with the service-role key only. Wix Members is the primary member identity when Wix authority is enabled.
- **WhatsApp** is the persistent human contact route (`+972 55 507 1307`). Do not add a second chat widget to the Headless frontend without an approved customer-support ownership and data-retention decision.
- **Wix Headless** Bookings, Cart V2 and hosted checkout when `WIX_AVAILABILITY_ADAPTER_ENABLED=true`; the local checkout writer must refuse a competing reservation in that mode. **Stripe** Checkout (hosted) and a signature-verified webhook are the legacy local payment path. **SendGrid** delivers email. **Google Places API** supplies attributable reviews: the browser calls the same-origin review route, which serves a stored snapshot that a token-protected refresh route rewrites twice a day (06:00 and 17:00 Israel time) from the legacy Place Details service with `reviews_sort=newest`; without a stored snapshot, the server performs at most one shared Google read per process per Israel window. The server protects the key; no page view causes an independent Google read; with no key or a cold-process read failure, the dropdown has no review texts and the utility bar uses only the labelled last-known aggregate.
- Testing: **Vitest** (+ coverage, **fast-check**), **Playwright** (+ **axe-core**), **autocannon**, **Lighthouse CI**.
- Node 26.11.1 or newer. Build the existing self-managed target normally, or use `npm run wix:build` followed by `npm run wix:release` to host the Next.js frontend on Wix-managed Headless. CI on **GitHub Actions**.
- Deployment configuration belongs in `.env.example` and values are never committed: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_USER`, `ADMIN_PASSWORD` (≥16 chars in production), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SENDGRID_API_KEY`, `NEXT_PUBLIC_SUPPORT_EMAIL`, optional `CONTACT_INQUIRY_RECIPIENT` and `REFUND_NOTIFY_EMAIL`, `GOOGLE_PLACES_API_KEY`, optional `GOOGLE_TRANSLATE_API_KEY`, `REVIEWS_REFRESH_TOKEN` (32+ random characters shared by the GitHub secret and the Wix site), the two public Wix Headless identifiers `NEXT_PUBLIC_WIX_CLIENT_ID` and `WIX_SITE_ID`, optional `WIX_SERVICE_ID_GRAND_120` and `NEXT_PUBLIC_WIX_SERVICE_ID_GRAND_120` (override for the 120-minute consumer package `pkg-grand-120`, provisioned on SimDream-Staging as `e5ba4fbc-cf00-43be-9c82-76f2d66242a8`), server-only Wix plan mappings `WIX_PLAN_ID_FOUNDATIONS_5X60`, `WIX_PLAN_ID_ADVANCED_5X90`, `WIX_PLAN_ID_ATPL_10X60`, `WIX_PLAN_ID_AIRLINE_10X90`, `WIX_PLAN_ID_PRO_3X90`, and `WIX_PLAN_ID_PRO_5X60`, default-off `WIX_SHADOW_READS_ENABLED` and `WIX_AVAILABILITY_ADAPTER_ENABLED`, default-off Wix Birthday Pricing provider controls `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED`, `WIX_BIRTHDAY_CLAIM_FIELD_ID`, `WIX_BIRTHDAY_CLAIM_SECRET`, `WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID`, and `WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY`, the local-only opt-in `DEV_ALLOW_REMOTE_ORIGINS` (default off: `next dev` accepts only loopback origins, and only the exact value `true` adds LAN, tunnel and hostname origins from `lib/config/allowed-dev-origins.mjs`), the self-closing observation window `CLIENT_ADDRESS_DIAGNOSTIC_UNTIL` (a UTC instant at most 48 hours ahead opens `GET /api/diagnostics/client-address` until that instant), the rate-limit client-address pair `RATE_LIMIT_CLIENT_IP_HEADER` (one of `cf-connecting-ip`, `x-vercel-forwarded-for`, `x-real-ip`, `x-forwarded-for`; unset or unknown means `x-vercel-forwarded-for` when `VERCEL=1`, else `x-forwarded-for`) and `RATE_LIMIT_TRUSTED_PROXY_HOPS` (1–5, default 1), plus public consent controls `NEXT_PUBLIC_CONSENT_CATEGORIES_IN_USE` and `NEXT_PUBLIC_CONSENT_WIX_SYNC`, and the optional local/staging-only Keploy UI capture ingest key `NEXT_PUBLIC_KEPLOY_INGEST_KEY` (never set in production). The availability flag permits Wix availability intersection and the browser visitor session creates eligible Wix bookings/carts; it never uses a server booking credential. Public identifiers may be in `wix.config.json`; secrets never are. `ALLOW_IN_MEMORY_STORE` is deliberately absent from `.env.example`: only `npm run start:local` sets it for a local production-build demo, and it must never be set in a real deployment. `NODE_ENV`, `NEXT_DIST_DIR`, and `SIMDREAM_TEST_RATE_LIMIT_BYPASS` are framework/test controls, while `WIX_ADMIN_API_KEY` and `WIX_PROVISION_ALLOW_APPLY` are operator-only values; none belong in `.env.example`.
- **Wix capacity reader exception.** When `WIX_AVAILABILITY_ADAPTER_ENABLED=true`, `lib/wix/bookings-reader.ts` authenticates with explicit `WIX_BOOKINGS_READ_API_KEY` (+ `WIX_SITE_ID`) when configured, or automatically mints and caches a site-scoped OAuth2 `client_credentials` token via `lib/wix/managed-app-auth.ts` from Wix Managed Hosting's built-in `WIX_CLIENT_ID` / `WIX_CLIENT_SECRET` / `WIX_CLIENT_INSTANCE_ID` credentials (`POST /oauth2/token`, 60s refresh margin, in-flight cold-start deduplication, single 401 retry) and fails closed if neither credential set exists or if `pagingMetadata.hasNext` is true without a cursor (`502`). Neither `WIX_ADMIN_API_KEY` nor any `NEXT_PUBLIC_*` secret is used; booking creation remains in the visitor session.
- **Wix capacity modules.** `lib/wix/bookings-reader.ts` queries `extended-bookings/query` using Wix's `$and` filter (`booking.startDate` `$gte`/`$lt` + `booking.status` `$eq: 'CONFIRMED'`), projects only mapped `CONFIRMED` booking id/service/resource/start/end intervals and discards contact/payment/form data. `lib/wix/capacity-preserving-availability.ts` normalizes raw Time Slots intervals, partitions each service's Wix-offered window around confirmed bookings, steps departures by `effectiveDuration + 15m` turnaround (with the narrow 5-minute short-session exception for `30m`/`45m` when 15-minute clearance loses every slot in a tight window and Sun–Tue `10:00–18:00` inclusive enforcement on `pkg-promo-45`), preserves adjacent Wix-bookable opportunities, and never invents starts. `lib/booking/client/slots-api.ts` builds the package- and add-on-specific `/api/slots` request. `lib/wix/availability-adapter.ts` combines them in `getWixCapacityPreservingSlots()`; the calendar, checkout preflight and pricing provider fail closed instead of reconstructing bookings from availability holes or falling back to local state.

### NON-NEGOTIABLE INVARIANTS (the five pillars of this build)

1. **Brand pillars and identity.**
   - All copy reinforces five customer value pillars:
     - Full Captain's Command: a real 737 cockpit, not an arcade ride.
     - Active airline-captain mentorship.
     - Unrestricted global freedom: 24,000+ airports and custom weather.
     - Transformative milestones and fear-of-flying coaching.
     - Authentic aviation integrity.
   - The visual identity is the official logo: an **orange airplane `#FF5500`** and a **cerulean "SIM DREAM" wordmark `#2096C7`**, shown alone in the header with no tagline beneath it in any language; the tagline "Simulation Systems (Israel)" ("מערכות סימולציה (ישראל)") remains as translated text in the footer and the desktop flyout panel only.
   - Remap Tailwind's `sky-*` scale to a cerulean scale (500 = `#2096C7`) and `orange-*` to an orange scale (500 = `#FF5500`).
   - Render the logo only from the official image assets. Never recolour it, rebuild it from text, or mirror it in RTL.
   - Decorative colours (confetti, avatars, gradients) also come from the brand tokens.
2. **Canonical URL discipline.**
   - `/pro` is the single page for professional airline-assessment training.
   - `/about` is the customer story, kept separate from `/pro`.
  - `/simulator` and `/training` redirect permanently to `/pro`; `/aerophobia` (the live site's fear-of-flying page) redirects permanently to `/fear-of-flying`; `/book-online`, `/לקנות-כמתנה`, `/cooperation`, and `/pricing-plans/list` preserve their exact intent through permanent redirects to `/book`, `/vouchers`, `/workshops`, and `/subscriptions` respectively. Do not add broad legacy redirects until each legacy offering has an approved content/SKU mapping.
   - Navigation, footer and sitemap point at canonical routes only, and every public marketing route is reachable from them: `/fear-of-flying` sits in the Flight Experiences menu group and footer column, `/blog` in the Location & Contact group and the Aviation & Corporate footer column (labels `t.nav.fearOfFlying`, `t.nav.blog`). The indexable static routes live once in `lib/seo/site-routes.ts` (`PUBLIC_SITE_ROUTES`, `blogPostPath()`), read by both `app/sitemap.ts` and the generated `public/llms.txt`; `tests/unit/route-coverage.test.ts` fails when an `app/(public)` page is neither in the sitemap nor explicitly `noindex`, when the sitemap lists a `noindex`, redirecting or missing page, or when the 39 article slugs are not all present.
3. **Noise-free flow suppression.**
   - Professional Training and Fear of Flying bookings show zero add-ons and zero combos, in a 2-step flow: *Date & Slot → Pilot Manifest & Checkout*.
   - The default pilot level is `atpl` for training and `beginner` for fear of flying.
   - Recreational bookings use the full 3-step flow with add-ons.
   - The guided wizard is the default. Keep the optional Express Shop on desktop only; do not expose it at phone breakpoints, where localized labels must remain single-line and touch-safe.
4. **Unicode purity and RTL isolation.**
   - Resolve ordinary user-visible strings through `lib/i18n/translations.ts` (with `lib/i18n/de.ts`), with identical key trees in all seven languages. Specialist catalog records use `LocalizedRecord`; all seven selector routes stay functional and the only current controlled fallback is English for missing Spanish specialist copy.
   - Hebrew is the first-visit default. `lib/i18n/language-preference.ts` validates the seven supported codes and derives direction. An explicit `simdream_lang` preference stays in browser local storage; public browsing neither reads nor writes a language cookie. `LanguageProvider` restores the choice after hydration, while a bounded inline bootstrap (`lib/i18n/language-bootstrap.ts`) prevents a returning visitor from seeing the Hebrew fallback before their saved language commits. It hides the page (`data-language-pending`) only when a saved, supported, non-Hebrew language exists and the server rendered no routed locale; first-time, Hebrew and routed-locale visitors see the server HTML without waiting for hydration, and a 3 s fail-safe reveals the page if the client bundle never loads. The source maps Wix Multilingual-style URLs as Hebrew at `/` and the other shipped languages at `/en`, `/ru`, `/fr`, `/ar`, `/es` and `/de`; `lib/i18n/locale-routing.ts` and `proxy.ts` rewrite those canonical secondary prefixes to the shared Next route tree. A locale URL is authoritative over a stale local preference, and the selector changes both the language and URL. The matching Wix configuration and public deployment require external verification.
   - Never choose display text with an `isRTL` ternary; `isRTL` is for layout only.
   - No Hebrew letters in non-Hebrew copy and no Arabic letters in non-Arabic copy.
   - Telemetry stays `dir="ltr"` inside RTL text: METAR, frequencies, booking references, times, slot ranges, prices, emails.
   - Dates and numbers come from `Intl`. Arabic uses Latin digits (`ar-IL` with the `latn` numbering system). Keep ISO `YYYY-MM-DD` dates internally; localize only at display. Wrap telemetry in `<bdi>` or `dir="ltr"`.
   - No hard-coded English anywhere a customer or operator can see it: navbar menus, the success page, reviews, legal pages and admin included.
5. **Fail-closed production integrity.**
   - Production never falls back to in-memory data. Without a database, availability, catalog and checkout answer 503.
   - Without Stripe keys, card checkout answers 503.
   - For a card-funded local booking, only a signature-verified Stripe webhook marks it paid. A fully funded, already-paid gift voucher is redeemed atomically and confirms its voucher-funded booking inline; Wix hosted checkout remains authoritative for Wix-native orders.
   - The server recomputes every price.
   - Admin access fails closed (503) when credentials are not configured.

### CORE REQUIREMENTS

#### Catalog (seed exactly; prices in ILS)

| id | Category | Flight | Price | Notes |
| --- | --- | --- | --- | --- |
| `pkg-discovery-30` | recreational | 30 min | 450 | Guided Discovery Flight |
| `pkg-promo-45` | recreational | 45 min | 490 | Discounted Promotion: Sunday–Tuesday only, departures 10:00–18:00 inclusive |
| `pkg-captain-60` | recreational | 60 min | 690 | Most popular |
| `pkg-ultimate-90` | recreational | 90 min | 850 | Flat ₪850 all day |
| `pkg-grand-120` | recreational | 120 min | 1,200 | Grand Captain's Odyssey (120m; ₪1,412 anchor / 15% OFF when reached via promo upgrades) |
| `pkg-pro-60` | training | 60 min | 950 | Airline Interview Prep 60 PRO |
| `pkg-pro-90` | training | 90 min | 1,285 | Airline Interview Prep 90 PRO |
| `pkg-assessment-prep-120` | training | 120 min | 1,590 | Airline Interview Prep 120 PRO |
| `pkg-fear-of-flying-90` | fear_of_flying | 60 min | 690 | Legacy id; the session is 60 minutes |
| `pkg-corporate-crm` | corporate | 240 min | 4,500 | Workshop |

Seed 11 add-ons in three groups:

- procedure and weather modules, such as Cold & Dark startup (+30 min, ₪200) and Crosswind/IFR (+30 min, ₪250);
- eight 3-airport "world trio" route modules (one +25 min and seven +40 min, ₪450 each), each naming its three airports with ICAO codes;
- guest upgrades: extra jumpseat passenger (+₪90, 0 min).

Add 3 curated one-click combos. Localize every package and add-on in all seven languages. Keep **one server-side catalog authority**: the catalog API and checkout must read prices and durations from the same source.

**Named gift certificates** use the same registry, in this fixed order: Discovery 30 (₪450), Captain 60 (₪690), Ultimate 90 (₪850), and Airline Interview Prep 120 PRO (₪1,590). The browser sends only a package id; checkout resolves its amount and title server-side. On Wix Headless (when Stripe is not configured and Wix is configured), `POST /api/checkout` routes `kind: 'voucher'` to `createWixGiftCardCheckout()` (`lib/wix/gift-cards.ts`), while legacy local deployments issue `SD-VOUCH-*` vouchers. Its live card preview has seven local, optimized visual directions selected by accessible Apple-style swatches (`DEFAULT_GIFT_CARD_DESIGN_ID = 'pearl'` in the registry, while `/vouchers` opens on `'ivory'` / `₪100` by default). The browser sends only a closed `giftCardDesignId`, the server validates it against the registry, persistence stores it as `gift_card_design_id`, and post-payment mail resolves the email JPEG from that registry; a browser never submits a URL or arbitrary design markup. A Wix-native Gift Card is distinct: it is redeemed only through the Wix Cart V2 Gift Card endpoints, has a Wix-managed balance and can be partially applied to a native Wix booking cart alongside a Wix coupon (`100-OFF`, `15-OFF`). On `/vouchers`, `components/vouchers/VoucherBalanceCheckDrawer.tsx` and `lib/wix/verify-voucher-or-code.ts` verify local `SD-VOUCH-*` vouchers (`POST /api/vouchers`) and Wix Gift Cards (`8AQMJWNT1V5RK98D`) or Wix coupons (`100-OFF` = 100% off services, `15-OFF` = 15% off) via the read-only `POST /api/wix/vouchers/verify` route (`lib/wix/voucher-verify-server.ts`, never creating probe bookings or temporary carts), display `ACTIVE` status plus balance or percentage/ILS discount, and link directly to `/book`. Never treat a Wix Gift Card as a coupon, and never retain its raw bearer code after Wix has accepted it.

**Experience Flights route catalog** (`lib/data/experience-routes.ts`, rendered by `components/experiences/WorldRoutesSection.tsx` on `/experiences#world-routes`): the "טיסות חוויה" section written in the captain's voice. It lists every world-trio add-on (price and minutes resolved from `FLIGHT_ADDONS`, never duplicated) plus proposed on-request trios (Israel home skies, Atlantic outposts, Arctic lights, Himalaya, Africa, Pacific, Andes, North American wilderness) and scenario adventures (Dead Sea low pass, ETOPS crossing, Everest mountain flight, storm diversion, round-the-world, fly-home). Each trio names three real airports by ICAO and IATA code (ICAO rendered LTR), a 1–5 captain's handling rating, a first-person captain's note and "best for" tags. The platform supports seven selectable locales; these specialist records are authored in six and intentionally use the controlled English fallback for Spanish until the editorial Spanish set is supplied. Bookable trios link to `/book` with their priced add-on selected. On-request World Trios link to `/book?package=captains-command-60&route=<id>`, open the calendar-first flow, restrict packages to 60 minutes or longer, retain only a server-validated route ID, add no route charge and clearly state that the captain confirms the final plan. Scenario adventures link directly to `/book?package=<slug>&adventure=<id>` (`45` → `daytime-promo-45`, `60` → `captains-command-60`, `90` → `ultimate-aviator-90`) with `RouteIntentBanner` on `/book`, keeping `/contact?subject=route&route=<id>` as a secondary briefing-inquiry link. Every airport is a real Boeing 737 destination (pillar 5). Pinned by `tests/unit/experience-routes.test.ts`.

**Flight Subscription catalog** (`lib/data/subscription-passes.ts` and `lib/data/subscription-page-copy.ts`, rendered on `/subscriptions` and in the `/experiences` Flight Tracks tab, sharing `components/subscriptions/useSubscriptionCheckout.ts` across `/subscriptions`, `/pro`, and `/experiences`): four single-payment **consumer** flight tracks (`audience: 'consumer'`, `CONSUMER_SUBSCRIPTION_PASSES`) for non-professional customers—Flight Foundations `5 × 60` (₪2,750), Advanced Captain `5 × 90` (₪3,390), Flight Deck Mastery & Systems `10 × 60` (₪4,850), and the Captains' Course (קורס הקברניטים) `10 × 90` (₪5,950)—whose copy never mentions airline interviews, assessments or screening nor the SOP/QRH/V1/raw-data/ATPL acronyms ("airline captain" as the mentor stays). Two **PRO** tracks (`audience: 'pro'`, `PRO_SUBSCRIPTION_PASSES`) are sold only on `/pro#pro-tracks` by `components/pro/ProSessionsView.tsx`: Airline Interview Prep `3 × 90 PRO` (₪2,565, on `pkg-pro-90`) and `5 × 60 PRO` (₪4,165, on `pkg-pro-60`), with no add-on themes. Each subscription is tied to exactly one base package; standard-value and savings figures are calculated from that base catalog price, never duplicated. The platform supports all seven selector locales. Its specialist captain-led curriculum records are currently authored in six locales and use the controlled English fallback for Spanish; they can reference existing Cold & Dark, Crosswind/IFR, and Extreme Airports add-on themes, but must never silently add their separately priced cockpit minutes to a reservation. ATPL-level explanations are education only: no flight hours, licence, type rating, airline assessment credit, or job guarantee. The primary CTA ('Start this track' / 'להתחיל את המסלול הזה') connects via `POST /api/subscriptions/checkout` to Wix Pricing Plans (`lib/wix/plans.ts`) for hosted checkout redirect (`createRedirectSession` with `paidPlansCheckout`), while maintaining a graceful fallback to a validated Dispatch enrolment inquiry if the Wix plan is not yet configured or published. An active member sees a duration-matched covered-session link; the booking page resolves an exact live slot through `POST /api/wix/bookings/checkout` and opens Wix-hosted Bookings checkout in that member session, so Wix evaluates and consumes the native benefit. Each track is a single-payment Wix plan valid for 12 months with no recurring billing. Copy discipline (product decision 2026-11-09): the customer-facing pages are sold as "flight tracks" with first-person "why would I need this?" reasons, each mapped to a track, and never use limited-time phrasing ("12 months", "annual", "365 days", "valid until") or claim anything is unlimited; the validity term is disclosed exactly once, in the billing FAQ answer, as reassurance ("a full year, no rush"). `tests/unit/subscription-passes.test.ts` exercises all seven selector languages and their controlled fallbacks.

> **Localization contract:** the platform has seven selectable languages (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`); Hebrew and Arabic are RTL, and German is LTR. The common i18n key tree has seven-language parity. `LocalizedRecord` deliberately permits specialist catalog records to omit Spanish and render their controlled English fallback until editorial Spanish copy is supplied. The source maps all 11 catalog add-ons to native Wix Bookings add-ons (`lib/wix/native-addons.ts`, with `WIX_ADDON_PRODUCT_IDS` retained as a fallback for unmapped add-ons), but publication and checkout success remain external Wix verification work.

#### Scheduling engine (`lib/scheduler/`, pure functions, fully unit-tested)

- **Capacity buffer map**: `getReservedMinutesForFlight()` maps each flight to a reserved block (flight plus turnaround):

  | Flight | Reserved block |
  | --- | --- |
  | 30 min | 45 min |
  | 45 min | 60 min |
  | 60 min | 75 min |
  | 90 min | 105 min |
  | 120 min | 150 min |
  | 240 min | 255 min |

  The turnaround constant is 15 minutes.
- **Operating windows** (Israel time):

  | Day | Window | Minutes | Notes |
  | --- | --- | --- | --- |
  | Sunday–Saturday | 09:00–24:00 | 900 | Saturday retains `saturday_prime` operating metadata while all package tariffs (including 90m at ₪850) run flat all day; the 45-minute promotion is forbidden on Saturday and remains Sunday–Tuesday only |
- **Slot generation**: `generateKantorovichSlots(date, duration, bookings)` returns every departure on a grid derived from the reserved blocks. The ₪490 45-minute Discounted Promotion is sellable Sunday–Tuesday only, departing 10:00–18:00 inclusive (`isWithin45MinutePromoWindow()` in `lib/scheduler/promo-45-window.ts`); the zero-waste solver also removes its 60-minute block on every other day so it never classifies an unsellable gap as capacity. Saturday 60-minute departures follow the full 09:00–24:00 duration-aware cadence and use flat all-day pricing (retaining `saturday_prime` operating metadata). Each slot carries:
  - `available`;
  - a `disabledReason`: booked, orphan_gap, promo day/time restriction, exceeds window, or departed;
  - a smart recommendation: optimal 150-minute pair, zero-waste fit, and so on.

  Never offer a departure that would leave an unsellable gap ("anti-gap"/zero-waste tiling).
- **Departed slots**: `closeDepartedSlots()` closes any departure at or before the current **Israel** minute (`lib/scheduler/israel-clock.ts`, exporting cached `Intl` helpers `israelWallClock()`, `israelOffsetMs()`, and `israelDateMinutes()` for `Asia/Jerusalem`, DST-correct), whatever the server time zone.
- **Pricing & Promotional Tier Bump-Up (`lib/scheduler/mission-upgrade-promo.ts`)**: `packagePriceForSlot()` resolves catalog pricing; `calculateMissionManifest()` totals the package and add-ons via `resolveMissionUpgradePromo()` (with `resolveWorldTrioOffer()` summarizing 60m→90m World Trio promos for `/experiences`) and rejects add-ons that would run past the next booking or window close. Recreational sessions cap time-extending mission add-ons (`isMissionAddon()`, `countSelectedMissionAddons()`, `isMissionAddonCapReached()`) at 2 (Extra Seat `durationMinutes === 0` is excluded from the cap and adds +₪90 cleanly): 1 mission add-on bumps 30m→60m (₪690), 45m/60m→90m (₪850), 90m/120m→120m (₪1,200); 2 mission add-ons bump any consumer base to `pkg-grand-120` (120m, ₪1,200, ≥15% OFF anchor `₪1,412`), with `resolveUpgradedDurationMinutes()`, `computeEffectiveMissionDuration()`, `canUpgradedDurationFit()`, and `previewAddonUpgrade()` powering slot checks, server checkout, Wix cart checkout, and UI upgrade previews.
- **Building blocks** (keep these as small, separately tested functions):
  - time: `timeToMinutes()`, `minutesToTime()`, `addMinutesToTime()`, and the Israel clock's `israelToday()`, `israelMinutesNow()`, `hasDeparted()`; the member dashboard, the live facility status and the reviews snapshot window read Israel's date and minute from that clock rather than formatting `Asia/Jerusalem` themselves, and `tests/unit/israel-clock.test.ts` holds its DST and midnight cases;
  - booking horizon (`lib/scheduler/booking-horizon.ts`): `maxBookableDate()` is the same calendar date one year after today's Israel date (a leap day rolls back to 28 February), `isBeyondBookingHorizon()` and `clampToBookingHorizon()` apply it; the checkout service and `GET /api/slots` reject a later date with HTTP 400, so the limit never depends on the browser;
  - days and capacity: `getDayOperatingConfig()`, `is45MinutePromoDay()`, `longestMissionWithin()`, `canTileIntervalZeroWaste()`, `getKantorovichPricing()`;
  - packages and add-ons: `packageAllowsAddons()`, `packageFromPriceIls()`, `sanitizePackageTitle()`, `canAddonFitInSlot()`, `pruneAddonsExceedingSlot()`;
  - shared customer presentation: `getPackageFormulaBadge()` supplies identical, localized formula labels to both booking interfaces;
  - checkout orchestration (`lib/booking/checkout-service.ts`): `createCheckoutService()` applies the business rules; `checkout-ports.ts` holds provider-neutral contracts, and `checkout-runtime.ts` exposes the current Supabase/Stripe composition's `startBookingCheckout()` and `startVoucherCheckout()` route functions.
- **Efficiency and optimization**: `evaluateDailyEfficiency()` builds the admin day report (blocks, gap collisions, revenue). `toPublicCapacityReport()` strips all customer data for public use. `optimizeTiledCapacity()` is a dynamic-programming dry-run that recommends a zero-waste tiling for the remaining capacity.

#### Booking UI (`/book`)

- Two interfaces over **identical** availability and recovery logic:
  - `AmazonFlightStorefront` (one page, sticky buy box);
  - `KantorovichCalendarScheduler` (guided wizard).
- Both call one hook, `useSchedulerViewModel` (`components/scheduler/hooks/`), over the pure view-model in `lib/scheduler/availability-view-model.ts`, and keep only their own markup and copy: `countOpenSlots()` and `groupOpenSlotsByPeriod()` (open slots only, morning before 15:00, afternoon before 18:00, then evening), `listPackageOptions()` (every bookable package or duration of the day with its 0-slot state, open-slot count and from-price; the wizard lists one option per duration via `PackageSelectorStrip` and selects by duration, the storefront one card per package and selects by id), `zeroSlotAlternatives()` (the other options with open departures that day) and `nextDayRecovery()` (the next day, disabled past the booking horizon). Both surfaces lead every package card, sticky summary, and manifest with the package's seven-language evocative mission name and 1-line identity hook from `lib/scheduler/package-selector-copy.ts` (`getPackageIdentity()`, `SCHEDULER_STEP1_COPY`) rather than bare numeric durations, and show the active promotional tier's real duration and price (`90 min · ₪850`) on every departure tile, `RouteIntentBanner`, and `OrderSummary`. When a visitor arrives from a bookable World Trio CTA on `/experiences#world-routes` (e.g. Extreme World Airports), `/book` renders a compact locked-mission bar (`data-mission-locked-selector`), displays the ICAO trio and promotional deal in `RouteIntentBanner`, and fast-tracks the wizard through 2 sequential steps (`1. DATE & SLOT` → `2. PILOT & PAY`, with an opt-in link in `OrderSummary` to open optional Step 2 upgrades). The hook also holds the week/month switch and the browsed month.
- `BookingWeekPager` and `BookingMonthPager` are their shared, seven-language navigation boundaries. The week pager shifts the selected Israel date by exactly seven days and the month pager by one month; both prevent travel before today and past the one-year booking horizon (the next control is disabled, days past the horizon are disabled, and a short note explains the limit), and both offer a **Today** button that returns to today's date once the view has moved away from it. Only directional chevrons flip for RTL (not text).
- Both render one `PackageInclusionsDialog` for a package's inclusions (a native modal `<dialog>` opened by `useNativeModal()`: the browser traps focus, handles Escape and restores focus; the dialog is the full-viewport shell, so a click outside the panel dismisses); the two differ only in the overlay, panel and select-button class strings they pass.
- The calendar defaults to a **localized week view**, with the month grid retained as an explicit toggle. Weeks start on Sunday for he, ar and en, and on Monday for ru, fr, es and de. RTL arrows are flipped.
- `/book` server-renders its first step (heading, calendar, durations) from the **Israel** date the server reads for that request: `app/(public)/book/layout.tsx` awaits `connection()` and hands `israelToday()` down through `ServerIsraelTodayProvider`, so a prerender can never freeze a build-time date into the HTML. After hydration the browser's own Israel date decides (`useClientValue(read, serverValue)`), which also moves a page served just before midnight to the new day. The server never renders or caches live departures: the browser fetches `/api/slots`, and until the first answer the frame shows a loading grid, never an empty day or a zero count. `app/(public)/book/page.tsx` has no `<Suspense>` wrapper on purpose: React's server renderer sends a boundary of that size as a later chunk behind its fallback. Every `Intl`-formatted date string in that server-rendered frame is an `IntlText` (`components/ui/IntlText.tsx`): the server's locale data and the browser's disagree on some dates (Safari against Node: "Sept" and "Sep" in en-GB, weekday capitals in ru-RU, the article in ar-IL weekdays, a comma in de-DE), and React answers any text difference by discarding the server-rendered page. `IntlText` accepts the server's wording during hydration and switches to the browser's own straight after. Do not read the device clock in calendar render paths: a visitor west of UTC must never get a date-shift or React hydration mismatch.
- **Never hide packages or durations** with zero open slots. Show them with a "0 slots open today" badge and keep the user's selection.
- When a package has zero slots, show:
  - "No open runway slots for [Package] on [Date]";
  - a **Check Next Day →** button;
  - quick-switch buttons to durations that are available.
- The departure grid lists **open slots only**: booked, reserved or internally locked slots are never rendered (no strikethrough or disabled tiles), so the visitor chooses from what is actually available.
- Handle loading, failure ("departures could not be loaded" with retry, never a fake sold-out day) and offline states. Ignore out-of-order responses so the latest selected day wins.
- The pilot manifest collects name, email, phone, pilot date of birth (positioned directly beneath email and phone), and special requests (notes), plus an optional voucher code; experience level is no longer requested from the customer and defaults automatically to beginner (or atpl for PRO training).

#### Checkout and payments

- There are two mutually exclusive authorities. With `WIX_AVAILABILITY_ADAPTER_ENABLED=true`, the browser revalidates the selected mapped slot through `POST /api/wix/bookings/checkout`, creates the native Wix Booking and Cart V2 draft, and opens Wix-hosted checkout; `POST /api/checkout` answers `409` for a booking so it cannot create a competing local reservation. With the adapter disabled, `POST /api/checkout` takes a zod discriminated union (`kind: 'booking' | 'voucher'`). For those local bookings the server:
  1. re-validates date, package, slot, add-ons and capacity;
  2. recomputes the price;
  3. applies any voucher atomically (preferring single-transaction RPC `create_voucher_booking_atomic()` from migration `014`, falling back to `createBooking` + `redeemVoucherOrRollback` only in non-persistent/pre-014 mode);
  4. creates a `pending` booking;
  5. creates a Stripe Checkout session, or confirms immediately when a voucher covers the total.

  Stripe or persistence failure answers 503 and leaves no orphaned hold or voucher debit, with one deliberate exception: a failed write of the hosted-session fields after the Stripe session exists still answers 201 and keeps the hold (see "Unpaid holds" below). Success answers 201.
- **Outbound deadlines and overlapped reads** (`lib/http/timeouts.ts`, `lib/booking/after-response.ts`): idempotent reads carry a deadline (member-token verification 5 s; Wix catalog, availability, member calendar, Google Places and Cloud Translation 8 s; a whole Wix availability query 20 s) and `wixPost` takes it as an opt-in `timeoutMs` that turns a timeout into a 504 `WixApiError`; a call that creates something (Wix cart, Stripe session) carries none. Checkout starts the member lookup and the voucher read while the slot is checked but keeps the hold check first and the error order unchanged; the voucher-funded confirmation email awaits delivery with a bounded 3-second budget (`runBoundedBestEffort`) so Worker runtimes without durable `waitUntil` do not drop it, while the Stripe webhook keeps awaiting its own (for both `checkout.session.completed` and `checkout.session.async_payment_succeeded`).
- **Per-day bookings read** (`lib/db/store.ts`): `store.getBookings(bookingDate?)` filters on `booking_date` in the database for availability, duration availability, the daily efficiency report, the reschedule check and the admin optimizer preview; only the admin bookings list reads every booking. The whole table is never fetched to answer a one-day question.
- **Identity provider by token shape** (`lib/auth/request-auth.ts`): `requireAuthenticatedUser()` asks Supabase only for a compact three-segment JWT (`COMPACT_JWT`) with a 5-second `AUTH_READ_TIMEOUT_MS` race and sends every other bearer token straight to Wix's current-member endpoint; a JWT Supabase does not verify (or that times out) still goes to Wix. The shape only routes: nothing is decoded or trusted locally.
- **Supabase SDK on demand** (`lib/supabaseClient.ts`): the browser gets the Supabase client through `loadSupabase()`, a dynamic import made on the first call and never when Supabase is not configured; no browser-reachable module imports `@supabase/supabase-js` as a value.
- **Checkout throttle** (`lib/booking/checkout-throttle.ts`): after validation, the Wix-authority 409 and the payments check, and before any record, every local checkout consumes `checkout-init-ip` (10 per 10 minutes, 60 for the shared `unknown-client` bucket), `checkout-init-email` (6 per 30 minutes on the normalized pilot or sender email) and, for bookings, `checkout-init-slot` (8 per 30 minutes on `<date>T<start>`) together. A refusal is 429 with the longest `Retry-After`; an unreachable limiter is 503 `no-store`. The Wix Gift Cards path uses `throttleWixCheckoutStart` (`wix-gift-card-checkout-ip`, 10 per 10 minutes per IP, 60 fallback) below.
- **Wix checkout start and public inquiry throttles** (`lib/wix/checkout-start-throttle.ts`, `lib/security/public-inquiry-throttle.ts`): `POST /api/wix/bookings/checkout` (30 per 10 minutes per client address, 240 for `unknown-client`), `/api/subscriptions/checkout` (10 and 60), Wix Gift Card `POST /api/checkout` (10 and 60), `POST /api/wix/vouchers/verify` (20 and 120), Wix-mode `GET /api/slots` (120 and 600), and public inquiry forms (`/api/contact`, `/api/workshops`, `/api/ground-school/inquiries`: 5/hr per IP, 30/hr fallback) are counted after validation and before upstream work. Without a durable limiter store they count in bounded in-process maps (`lib/security/fixed-window-limiter.ts`) at the shared limit instead of answering 503. A refused API call is 429 with `Retry-After`; a refused subscription page navigation redirects to the dispatch contact page without calling Wix.
- **Unpaid holds** (`lib/booking/checkout-hold-policy.ts`, persistence `lib/db/checkout-hold-store.ts`, migrations `013_booking_hosted_checkout.sql` & `014_atomic_voucher_and_hold_sweep.sql`): a card booking stores its Stripe session id, URL and expiry on the pending booking; if that write fails (for example before migration 013 is applied) the customer still gets the session, the service logs one fixed line, and the hold has no stored session. Because the email is unverified, a retry never releases a live hold. The same normalized email retrying the departure it holds (same package, date and start) gets that session back (201) when the session is open and the add-on set and payable total match. A session past its stored expiry goes to `expireHostedCheckout()`; only an exactly `expired` outcome cancels the hold and lets a normal checkout follow, a `complete` (paid, webhook pending) outcome answers 409 "already paid", any other outcome answers 409, and a gateway failure answers 503, all releasing nothing. Unattached holds older than 35 minutes are swept globally across all emails via `sweepStaleUnattachedHolds()` (60s isolate throttle, triggered from `GET /api/slots` and checkout). Any other retry (different while the session is open, fresh unattached hold, or a stored expiry that is not a time) answers 409 and touches nothing. Any other departure is refused with 429 once the email holds two unpaid pending card bookings (`paymentMethod` `stripe`); a different email keeps the 409, and voucher-funded bookings skip these rules.
- The checkout service has no direct import of the concrete store, Stripe, SendGrid, Supabase authentication, or origin configuration. Those integrations live in the server-only `checkout-composition.ts`; `tests/unit/checkout-service-ports.test.ts` proves that a substitute hosted-payment gateway and repository preserve the same redirect and 409 conflict contracts.
- When the strict `WIX_SHADOW_READS_ENABLED=true` flag is present, a successful booking initialization schedules a non-blocking `after()` task. The Wix shadow observer receives only package/date/time/base duration, compares the mapped service and selected base-package slot, and emits a generated correlation event with no customer, voucher, booking, payment or card data. Wix is not a checkout writer at this stage; a failed shadow read cannot change the response.
- `POST /api/webhooks/stripe` verifies the signature, then:
  - on `checkout.session.completed` with `paid`: conditional `pending→paid`;
  - on `expired` or `async_payment_failed`: cancel.

  Late payment for a cancelled booking or voided voucher is recorded and flagged for refund, never revived. Webhook-delivered confirmation emails use an outbox (`claimed`/`sent` timestamps, 10-minute claim TTL). A delivery that finds the claim busy answers 503 so Stripe retries. Every payment state transition is idempotent.
- Public responses carry no personal data: the capacity report has no customer or revenue fields, the success-page lookup by booking reference returns a narrow projection, and voucher verification returns balance and validity only.
- Booking references are `SD-737-` plus 16 characters from `A-Z2-9`; voucher codes are `SD-VOUCH-` plus 18. Generate both with a CSPRNG.

#### Members (Wix primary; Supabase legacy)

- `/login` has one Wix-hosted sign-in/register CTA. Email, recovery and enabled social providers are configured and rendered by Wix; guest customers can always leave for `/book` without authenticating.
- The shared browser client keeps Wix OAuth tokens only in tab-scoped `sessionStorage`. `/wix/members/callback` validates PKCE state, exchanges the code and refreshes the shared React auth context before best-effort Wix-page cookie sync; that optional sync never blocks Member UI identity. The shared member profile treats the immutable Wix member ID as the identity source and falls back from `loginEmail` to documented contact email for display and safe server-side ownership checks.
- `GET /api/my-bookings` accepts a same-origin `Bearer` member token only after `lib/wix/member-auth.ts` resolves it through Wix's current-member endpoint. For a Wix identity, it queries Calendar as `memberId/me`, so a caller cannot select another member by id or email. The dashboard shows session timing/status and active Pricing Plan orders, but hides price, receipt and boarding-pass controls because Calendar does not prove payment.
- Retained Supabase/local behavior is a compatibility path for local booking history: `POST /api/membership/bootstrap` attaches **paid** guest bookings only when the confirmed legacy email exactly matches (normalized lowercase, never ILIKE/wildcards); `GET /api/my-bookings/[ref]/receipt` returns a Stripe receipt only for that confirmed owner.

#### Admin

- `proxy.ts` guards `/admin/:path*` with HTTP Basic auth, compared in constant time. Answer 503 if unconfigured and 401 with `WWW-Authenticate` if wrong.
- Admin mutations and same-origin public POST routes require a same-origin `Origin` (`lib/security/same-origin.ts`). Compare canonical origins: request URL, `NEXT_PUBLIC_APP_URL`, and Host or non-empty X-Forwarded-Host/Proto, lowercased with default ports stripped. When the runtime received the request over internal `http:` on the standard port (behind a TLS-terminating proxy such as Wix Managed Hosting), also accept the same hostname's `https:` counterpart; never downgrade `https:` to `http:`, and reject hosts containing userinfo or a path. Also accept a Wix immutable preview prefix (`https://<4-16 alnum>-<receiving .wix-site-host.com>`) strictly when `Sec-Fetch-Site: same-origin` is present.
- Pages:
  - dispatch board with KPIs, date picker, day blocks and the gap-collision tester;
  - bookings manifest with reschedule and cancel;
  - voucher terminal with verify and redeem in agorot precision;
  - workshop CRM with status pipeline.

#### API surface

| Endpoint | Methods | Access | Purpose |
| --- | --- | --- | --- |
| `/api/packages` | GET | public | Catalog |
| `/api/slots?date&duration` | GET | public | Slots and public capacity report; 400 on impossible dates or > `MAX_MISSION_ADDONS` (2) time-extending add-ons; triggers throttled `sweepStaleUnattachedHolds()` in local mode |
| `/api/checkout` | POST | public, same-origin (`application/json`) | Booking or voucher checkout |
| `/api/contact` | POST | public, same-origin/honeypot (`application/json`) | Validated, rate-limited Dispatch inquiry (silently absorbs filled honeypot with 202); 202 only after server-side mail delivery accepts it |
| `/api/ground-school/inquiries` | GET / POST / PATCH | POST public, honeypot & rate-limited; GET/PATCH admin | Coordinator-confirmed Ground School inquiry (silently absorbs filled honeypot with 201); never takes payment or reserves a seat |
| `/api/subscriptions/checkout` | POST / GET | public, same-origin POST / navigation GET | Wix Pricing Plans hosted checkout redirect with Dispatch fallback |
| `/api/offers/capabilities` | GET | public | Reports whether the Wix birthday-pricing capability is completely configured |
| `/api/diagnostics/client-address` | GET | 404 unless `CLIENT_ADDRESS_DIAGNOSTIC_UNTIL` is a UTC instant at most 48 hours ahead | Reports which of the four forwarding headers reach this host, whether each holds the address the caller names in `x-diagnostic-expect`, and where a false address named in `x-diagnostic-spoof` ended up; never a header value; `no-store` (`lib/security/client-address-diagnostic.ts`) |
| `/api/wix/bookings/checkout` | POST | public slot lookup | Validates every mapped base-service slot against the same re-anchored slot list the calendar shows (the fixed grid on a day with no booking; `minSellableGaps` with flush closing-tail recovery otherwise) and current Wix availability—with recreational promotional tier bump-ups already switched to the upgraded duration's own schedule grid on the client (`resolveScheduleDurationMinutes()` + `SlotAdjustmentBanner`)—returning only the exact slot, payment capability and business location needed by the browser visitor checkout (`WixDraftPrepareError` surfaces `409`/`503` departure errors directly instead of blaming a coupon or gift card); subscription redemption opens Wix-hosted Bookings checkout, while a standard base flight creates one native Wix booking and Cart V2 draft. The browser writes only its already-collected manifest identity to that same cart's `customerInfo` before checkout; a submitted Wix coupon is added to the same visitor cart, then **Calculate Cart** supplies the only displayed discount/total; the same cart opens hosted checkout. |
| `/api/wix/vouchers/verify` | POST | public, same-origin/rate-limited (IP + per-code `wix-voucher-verify-code`) | Read-only verification of Wix Gift Cards and Coupons (`lib/wix/voucher-verify-server.ts` via `lib/wix/managed-app-auth.ts`, 60s auth-epoch Wix Coupons cache); 4 KiB body cap, `private, no-store`, masks bearer Gift Card codes, never creates bookings or carts |
| `/api/wix/birthday/claim` | POST | public, configuration-gated | Issues a short-lived opaque claim after validating the birthday input; it never returns a price |
| `/api/wix/birthday-pricing/v1/calculate-price` | POST | signed Wix Pricing provider | Validates the provider JWT and resolves the final registry-backed Wix price |
| `/api/webhooks/stripe` | POST | Stripe signature | Payment state machine |
| `/api/bookings` | GET / POST / PATCH | GET `?ref=` public narrow projection, else admin; POST 405 | Booking lookup and admin changes |
| `/api/vouchers` | GET / POST / PATCH | GET admin; POST public verify; PATCH admin redeem | Vouchers |
| `/api/workshops` | GET / POST / PATCH | POST public; else admin | Corporate leads. The public POST answers in this order: body read through `readJsonBody()` (`lib/http/read-json-body.ts`, `application/json` required, 8 KiB cap on the bytes that arrive, 415 / 413 / 400), same-origin (`rejectCrossOrigin()`, 403), honeypot (`HONEYPOT_FIELD` in `lib/security/honeypot.ts`, a name with no autofill word, rendered by `components/ui/HoneypotField.tsx` at the end of the form; a filled trap gets the same 201 `{ id, status }`, stores nothing and logs one fixed data-free warning), schema (400), then `workshop-inquiry-ip` 5 per hour per client address (429 with `Retry-After`; limiter unavailable 503, `no-store`) |
| `/api/reviews` | GET / POST | GET public (stored snapshot with 1 min shared memo and `Cache-Control: public, s-maxage=1800, stale-while-revalidate=3600` when populated, `s-maxage=60, stale-while-revalidate=30` when empty; without a stored snapshot, one Google read per process per Israel 06:00/17:00 window); POST admin sync | Google reviews |
| `/api/reviews/refresh` | POST | `REVIEWS_REFRESH_TOKEN` Bearer only (503 unconfigured, 401 otherwise) | Reads the newest Google reviews for all seven languages and replaces the stored snapshot; called twice a day by the snapshot workflow |
| `/api/refund-requests/lookup` | POST | public, same-origin/rate-limited | Verifies a reference and email, returning only the minimum refund-review projection |
| `/api/refund-requests` | POST / GET | POST public, same-origin/honeypot/rate-limited; GET admin | Stores a refund request for staff review; never approves or pays a refund |
| `/api/my-bookings`, `/api/my-bookings/[ref]/receipt` | GET | member | History and receipts |
| `/api/membership/bootstrap` | POST | member | Profile and guest-booking linking |
| `/api/admin/schedule-efficiency` | GET | admin | Full day report |
| `/api/admin/schedule-optimization` | POST | admin | Dry-run optimization preview |
| `/api/blog` | GET | public | Localized blog articles catalog query by `?language=` (`?lang=` retained as legacy alias) |

Every other JSON body is read through `readJsonBody()` too, with an explicit cap on the bytes that arrive: 8 KiB for `/api/contact` and `/api/workshops`; 16 KiB for `/api/checkout`, the public `/api/vouchers`, `/api/refund-requests`, `/api/refund-requests/lookup`, and `/api/ground-school/inquiries` POSTs, `/api/subscriptions/checkout`, `/api/wix/bookings/checkout` and the admin `/api/bookings` PATCH; 64 KiB for the other admin handlers, which read it only after `requireAdmin()`. Over the cap is 413 `no-store`, answered before the checkout throttle, so it spends no allowance; malformed JSON keeps each route's own answer. The Stripe webhook reads the raw body for its signature.

#### Frontend platform

- **Themes**:
  - 🌙 *Cockpit Night* is the dark telemetry theme with cerulean HUD accents and orange highlights. It supports three palette tones (`data-cockpit-tone`): *Classic Night* (`#070b14` canvas, `#020617` chrome, `#0f172a` card, `#1e293b` well), *Warmer Cobalt-Navy* (`#0C1A33` canvas, `#091428` chrome, `#13264A` card, `#1B335E` well), and *Squadron Mid-Navy* (`#102547` canvas, `#0C1D38` chrome, `#17325E` card, `#21437A` well), with contrast lifts preserving WCAG 2.2 AA on lighter navy surfaces. A compact 3-swatch toggle (`CockpitToneSwitcher`, persisted in `simdream_cockpit_tone`) lets visitors switch into and compare all three dark palettes alongside `UiThemeSwitcher`.
  - *Default theme and the daylight guard:* a first-time visitor gets Brand Daylight (`public/theme-bootstrap.js` sets `data-ui="brand"` unless `simdream_ui_theme` is `cockpit`; Studio adds `data-look="studio"`). Every slate fill class used in source needs a matching `html[data-ui="brand"]` override in `app/globals.css`, or the element stays dark under daylight ink: `tests/unit/daylight-slate-overrides.test.ts` (with `tests/unit/_support/daylight-slate.ts`) fails on any uncovered `bg-`/`from-`/`via-`/`to-slate-*` class and keeps a one-entry `ALLOWED_UNCOVERED` list (the blog card photo scrim), and `tests/usability/mobile-menu-theme.spec.ts` (with `tests/usability/support/contrast.ts`) opens the phone menu panel at 390×844 in daylight, studio and cockpit (en/he/ru, plus the cobalt and squadron tones in en) and asserts a light panel with at least 4.5:1 link contrast in the light themes.
  - ☀️ *Brand Daylight*: default cloud white with cerulean and orange, implemented as `html[data-ui="brand"]` overrides.
  - ✨ *Clean Studio*: the daylight palette restyled after apple.com's mobile site (white canvas, `#f5f5f7` wells, 17px root type with tight semibold headlines, sentence-case labels, pill buttons, slim translucent nav). Layered on daylight: the document carries `data-ui="brand"` **and** `data-look="studio"`, and `html[data-look="studio"]` rules add only the restyle. Telemetry (elements with their own `dir="ltr"`) keeps its capitals and mono face.
  - A no-flicker bootstrap script (`public/theme-bootstrap.js`) sets the theme (`data-ui`, `data-look`) and saved `data-cockpit-tone` before first paint; the provider cycles cockpit → brand → studio, remembers the selected dark tone across light switches, and retints `<meta name="theme-color">` (`#070b14` / `#0C1A33` / `#102547`, `#f8fafc`, `#ffffff`).
  - The header switch shows an icon and a px-sized state pill whose knob rests at the start, middle or end of its track and never leaves it.
  - **Action buttons replicate apple.com's store buttons in every theme and viewport** (`components/ui/Button.tsx`, `buttonClassName()` for links): a 980px pill with a 1px border on every variant, regular-weight system type at 17px (`lg` grows to 21px from the `lg` breakpoint, like `.button-elevated`), `-0.022em` tracking, 8px/16px padding, no shadow, no press scale, and no icons inside hero pairs. `primary` uses the exact sky-400 cerulean at the edges of the home-page “Boeing 737 MAX” gradient, with a dark accessible label, in Classic Night, Brand Daylight and Clean Studio; in the Cobalt and Squadron tones of Cockpit Night only, `primary` is the brand orange `orange-500` (`#FF5500`) with the tone's chrome navy (`var(--cockpit-chrome)`) as its label (5.74:1 in Cobalt, 5.25:1 in Squadron; white would be 3.2:1) and `orange-400` on hover, set by one rule under `html[data-ui="cockpit"]:is([data-cockpit-tone="cobalt"], [data-cockpit-tone="squadron"])` and pinned by `tests/usability/navy-tone-primary-button.spec.ts` and `tests/unit/cockpit-tone.test.ts`; `outline` uses the same sky-400 border and fills with it on hover (the Daylight outline label remains sky-700 for AA contrast). `secondary` is Apple's neutral grey pill; `ghost` is a text-only action. Hero pairs sit side by side on phones too (`flex-row flex-wrap`, auto width). Call sites never override weight, shadow or padding; themes only recolour via `[data-ui-control="button"][data-button-variant]`, never generic `button` or rounded utilities.
- **Phones and tablets** (iPhone/iPad in Safari and installed, Android Chrome): `viewport-fit=cover` with pinch zoom intact; safe-area utilities (`pt/pb/px/ps/pe-safe-area-*`, `bottom-safe-area-*`, `standalone:` variant) on sticky checkout bars, dialogs and the footer; `overflow-x: clip` on `html` and `body` (never `hidden`, which detaches the sticky navbar on iOS); `fieldset { min-width: 0 }`; on coarse pointers a 48px control floor, 8px calendar/slot gaps, native `<select>` appearance dropped with a chevron, and a 12px floor for the smallest labels below 640px; `appleWebApp` metadata, an opaque 180px `app/apple-icon.png`, and `app/manifest.ts` with 192/512/maskable PNGs generated by `scripts/generate-app-icons.mjs`.
- **Header**:
  - the logo image alone (no tagline beneath it in any language), theme switch, language selector, icon-only login, and a **Book a Flight** call to action that never wraps;
  - inline links from 1536 px, a drawer below;
  - no horizontal overflow in any language.
- **Hydration**: request rendering is required for the CSP nonce, but a client component still must not read time during render. Read it in the browser (`useSyncExternalStore` with a `null` server snapshot, or effects), or hydrate from a snapshot a server component read for this request after `connection()` (the `/book` date), so hydration stays deterministic.
- **Accessibility**: WCAG 2.2 AA in all three themes and all languages.
  - Skip link and one `<main>`.
  - Labelled controls, named buttons and announced errors.
  - Dialogs open from the keyboard and close on Escape.
  - Reduced motion is honoured.
  - Contrast ≥ 4.5:1. Use `orange-500` only for the logo, icons, borders and large text, and `orange-700` for small orange text on light surfaces.
  - Touch targets at least 24 × 24 px (WCAG 2.2 AA, enforced by the tests); aim for 44 × 44 px on primary mobile controls.
- **SEO**:
  - per-page metadata and canonical URLs;
  - a sitemap of canonical routes, `robots.txt` disallowing `/admin` and `/api`, and an explicit `noindex, nofollow, noarchive` meta directive for every `*.wix-site-host.com` preview host;
  - JSON-LD (AGENTS.md §8): one site-wide `@graph` from `lib/seo/structured-data.ts`, rendered by `StructuredDataJsonLd` in the root layout — the WebSite (`inLanguage` for all seven languages) and the local business (address, geo coordinates, opening hours derived from the 09:00–24:00 operating window, `priceRange` from the cheapest and most expensive package, `sameAs` for Google Maps, the alternate domain, WhatsApp and the three social profiles, an offer catalogue for the consumer and fear-of-flying packages and a second one with an `Offer` for each of the three PRO tiers, every price read from `SIMULATOR_PACKAGES`). It carries no aggregate rating and no FAQ: `FaqPageJsonLd` emits FAQPage markup only inside a visible FAQ section, from the same array that section renders in the visitor's language (today `/subscriptions`). `tests/unit/seo-integrity.test.ts` compares the rendered graph with the registries;
  - `noindex` on `/login` and on the post-checkout confirmations `/book/success` and `/subscriptions/thank-you` (a `layout.tsx` beside each client page carries the metadata);
  - `public/llms.txt`, the machine-readable business summary for AI assistants, is a generated file: `scripts/generate-llms-txt.ts` (`npm run llms:generate`, `--check` to verify) calls `buildLlmsTxt()` in `lib/seo/llms-txt.ts`, which prints the address, every-day hours (`FACILITY_INFO.hours.daily`), phone, rules and transit from `FACILITY_INFO`/`ROUTE_ORIGIN_PRESETS`, every package and add-on price and duration from `SIMULATOR_PACKAGES`/`FLIGHT_ADDONS`, the pages from `PUBLIC_SITE_ROUTES`, the 39 article URLs from the corpus, and the Google grade and count from `lib/reviews/last-known-rating.json` labelled "last known" with a link to the live Google profile — never a number typed by hand. The output carries no timestamp, so `tests/unit/llms-txt.test.ts` rebuilds it in memory and fails on any diff from the committed file.

#### Security headers and hygiene

- Configure in `next.config.mjs`: `poweredByHeader: false`, the 301 redirects, and the headers below.
- Headers: HSTS (`max-age=63072000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera, microphone and geolocation.
- `proxy.ts` generates a unique CSP nonce for every HTML response, forwards it through `x-nonce`, and emits `script-src 'self' 'nonce-…' 'strict-dynamic'`. Root-layout and JSON-LD scripts carry that nonce. `img-src` names only the remote image hosts the site really renders: Google's review avatars (`lh3.googleusercontent.com`) and the Wix media host of the blog covers (`static.wixstatic.com`); the SEO integrity test fails when a blog cover host is missing from it. `media-src` allows `'self' https://video.wixstatic.com` for hosted cockpit reels; `frame-src` permits Google Maps embeds; `form-action` restricts submissions to `'self' https://checkout.stripe.com`. `connect-src` explicitly allows `'self'`, `https://*.supabase.co`, `wss://*.supabase.co`, `https://www.wixapis.com` (Wix Bookings & Cart V2) and `https://edge.wixapis.com` (`@wix/members`), plus conditional Keploy collector `connect-src`/`worker-src` when `NEXT_PUBLIC_KEPLOY_INGEST_KEY` is configured (`isKeployCaptureEnabled()`). This deliberately makes rendered pages dynamic; monitor the caching and latency trade-off.
- Escape all user content in pages and emails. Never log secrets or payment metadata.

#### Quality gates (automated; all must be green)

1. **TypeScript strict check.**
2. **Vitest**:
   - unit tests for the scheduler, validation, auth, the Israel clock and the i18n audit;
   - integration tests for every route contract;
   - security tests: authorization matrix, IDOR, webhook authenticity, payment integrity, fuzzing, error disclosure, host-header redirects, secrets hygiene;
   - reliability tests: concurrency without double booking, idempotency, persistence outage, failure injection, DST and midnight edges.

   Freeze the test clock and blank every real secret in a test sandbox. Track open defects as expected-failure tests (`it.fails`) that turn red when fixed, and enforce coverage thresholds as a ratchet.
3. **Playwright**:
   - journeys on Chromium, Firefox, WebKit, Pixel 7 and iPhone 15;
   - axe scans with a ratcheting baseline (target empty);
   - usability: hydration on a later day than the build, i18n and RTL in all seven languages, header fit, theme switch, CLS, reduced motion, responsive layouts from 320 to 1920 px;
   - security-web: headers, access control, stored XSS;
   - resilience: slow, failing and offline networks;
   - visual baselines per platform.

   Run against a sandboxed production build in a separate build folder.
4. **Supply-chain and secret security**: `npm audit --audit-level=high`, Dependabot, CodeQL and an event-scope Gitleaks scan (including a custom Wix API-key rule) run before a Wix preview or release. A separately owner-triggered full-history audit surfaces legacy findings for rotation and a reviewed remediation; it is not broad-allowlisted to make routine PRs pass. GitHub native secret scanning and push protection remain enabled for the public repository.
5. **Load and performance**: autocannon p99 budgets on hot endpoints. Lighthouse budgets: accessibility ≥ 0.95, SEO ≥ 0.95, performance ≥ 0.8, best practices ≥ 0.9, LCP ≤ 2.5 s, CLS ≤ 0.1.

Playwright projects: `chromium`, `firefox`, `webkit`, `mobile-chrome` (Pixel 7), `mobile-safari` (iPhone 15), `a11y`, `usability`, `security-web`, `resilience`, `visual`.

Wire all four gates into one command (`npm run test:all`) and into CI jobs that merge their results into a quality report. Provide these scripts:

| Script | Runs |
| --- | --- |
| `lint` | Strict TypeScript check plus the deterministic type-hygiene guard. |
| `test:all` / `test:quick` / `test:full` / `test:report` | Orchestrator: everything / typecheck + type hygiene + Vitest / all browsers + Lighthouse / rebuild the report |
| `test:unit`, `test:integration`, `test:security`, `test:reliability`, `test:coverage` | Vitest projects (security and reliability add their browser projects) |
| `test:build` | Sandboxed production build into `.next-test` |
| `test:e2e`, `test:a11y`, `test:a11y:baseline`, `test:usability`, `test:visual`, `test:visual:update` | Playwright projects; baseline and screenshot re-recording (Linux baselines in Docker) |
| `test:load`, `test:lighthouse` | autocannon smoke and Lighthouse against a sandboxed server |
| `test:staging:purchases`, `test:staging:docker` | Live Wix staging purchase, add-on, coupon (`100-OFF`, `15-OFF`) and Gift Card (`8AQMJWNT1V5RK98D`) E2E matrix (`scripts/verify-staging-purchases.mjs`) |
| `test:staging:content`, `test:staging:content:docker` | Read-only content check of the deployed Wix staging site in a real Chromium, run in the pinned Playwright Docker image after a publish (`scripts/verify-staging-content.mjs`): a request with a Cookie header, every language of two blog articles, the blog language-sync behaviour, `/en/blog` and `/ru/blog`, duplicate ids and hash/overflow behaviour of `/rules` and `/privacy-policy`, and the served legal HTML. Refuses `simdream.co.il` |
| `status` | Read-only snapshot for the start of a session or after a reboot (`scripts/session-status.mjs`): checkout, unpushed work, open PRs with check counts, main CI, latest release against the latest Wix publish, the nightly run, and a two-request health check of the staging site only |
| `start:local` | `next start` with the demo store opt-in, for laptops without Supabase |
| `docs:genesis` | Fails unless this blueprint still covers the codebase |

**Continuous delivery:** GitHub Actions never receives a Wix credential in a pull-request job. After the owner enables the non-secret `WIX_PREVIEW_CI_ENABLED=true` repository variable, a passing application-source push to `main` builds an immutable Wix preview using the `wix-preview` environment secret. `release-please.yml` evaluates only a passing current `main` commit and maintains a Conventional-Commit-based release PR. It generates `RELEASES.md` from the candidate's `CHANGELOG.md`, deletes superseded `action_required` runs (while `ci.yml` and `pr-mergeability.yml` scope Release Please PR concurrency groups to `head.sha` so a late-started pre-ledger run can never cancel HEAD), and approves its PR-attached Verify and preflight runs. Its `release-integrity` gate accepts only the generated version/changelog/ledger files and proves that its exact `main` parent passed Verify; fresh lint, unit/security/audit and production-build guards run, while browser, accessibility, visual, load and Lighthouse suites are inherited rather than replayed. The five browser check names remain as inherited-success contexts for branch protection. The resulting version-only merge receives the same constrained fast path and does not make a redundant Wix preview. Merging the candidate writes the changelog, version, GitHub Release and immutable SemVer tag (`vX.Y.Z`). `RELEASES.md` is deterministically generated from that changelog by `scripts/release-ledger.ts` and links each change set to its immutable GitHub Release. `wix-release.yml` verifies the SemVer/provenance and requires the completed successful `Verify` run for that exact `main` SHA before rerunning deterministic source and production-build checks on the tag. Only then may the separately protected `wix-production` environment invoke `wix release`; a separately enabled `WIX_PRODUCTION_CI_ENABLED=true` remains required. After Wix publishes and the `/`, `/book` and `/vouchers` smoke tests pass, `scripts/record-wix-release.ts` appends a replaceable publication record to the GitHub Release and stores the same evidence as an artifact: release tag and commit, UTC time, Wix host, workflow link and outcome. It explicitly says that Wix Bookings, payments, coupons, Members and other business configuration are not asserted or activated by source delivery. This allows a staging-only credential to automate previews without enabling production. [`docs/GITHUB_WIX_CICD.md`](docs/GITHUB_WIX_CICD.md) defines the environment secret/approval configuration and the historical-tag rollback workflow. Wix business data, payment settings, coupons and customer records are intentionally outside source-delivery automation.

#### Booking, legal, refund and offers modules (added 2026-11-11)

These modules follow one convention (AGENTS.md section 9): a feature is a folder module with one public entry, one component per file, pure logic apart from UI, its own seven-language copy file, files under 400 lines (`tests/unit/module-size.test.ts`, `docs/MODULARITY.md`).

- **Booking page modules (`/book`).** `app/(public)/book/page.tsx` is only an orchestrator. UI lives in `components/booking/` (`AddonCard`, `AddonsStep`, `BookingAccountNotice`, `BookingErrorAlert`, `BookingLoadingFallback`, `BookingStepper`, `BookingStorefrontView`, `BookingViewSwitcher`, `CheckoutSubmit`, `DateSlotStep`, `OrderSummary`, `PilotManifestForm`, `PilotManifestStep`, `PromoBanner`, `RouteIntentBanner`, `ServerIsraelToday`, `SlotAdjustmentBanner`, `VoucherRedeem`, `WixSubscriptionBanner`) plus `components/scheduler/StorefrontAddonCard.tsx` (`StorefrontAddonCard`) with hooks in `components/booking/hooks/`; pure rules and adapters in `lib/booking/client/` (`lib/booking/client/addon-selection.ts`, `lib/booking/client/birthday-field.ts`, `lib/booking/client/booking-format.ts`, `lib/booking/client/booking-steps.ts`, `lib/booking/client/checkout-mode.ts`, `lib/booking/client/checkout-request.ts`, `lib/booking/client/consent-state.ts`, `lib/booking/client/extras-copy.ts`, `lib/booking/client/loyalty-copy.ts`, `lib/booking/client/slot-selection.ts`, `lib/booking/client/submit-local-checkout.ts`, `lib/booking/client/submit-wix-subscription.ts`, `lib/booking/client/upgrade-promo-copy.ts`, `lib/booking/client/url-intent.ts`, `lib/booking/client/wix-birthday-claim.ts`, `lib/booking/client/wix-checkout-cart.ts`, `lib/booking/client/wix-checkout-draft.ts`, `lib/booking/client/wix-consent-note.ts`). Seams on `PilotManifestStep`: `extraFields`, `agreements`, `extraDiscountLines`; on `useBookingCheckout`: `extraValidation`, `extraPayload`.
- **Wix-authoritative calendar correction (2026-11-29).** In Wix mode the booking hook includes the selected package and add-on IDs in `/api/slots`; the server resolves native duration add-ons, reads raw Time Slots for the selected package and every mapped filler service, and reads direct Bookings Reader `CONFIRMED` intervals (via `$and` filter and `WIX_BOOKINGS_READ_API_KEY` or Wix Managed Hosting's `WIX_CLIENT_ID`/`WIX_CLIENT_SECRET`/`WIX_CLIENT_INSTANCE_ID` OAuth2 token). `getWixCapacityPreservingSlots()` is the shared calendar, checkout and pricing-policy source. Inside each free Wix window it steps departures by `effectiveDuration + 15m` turnaround rather than exposing Wix's 5-minute raster, allows 5 minutes for `30m`/`45m` only when 15-minute clearance loses every slot in a tight window, enforces Sun–Tue `10:00–18:00` inclusive on `pkg-promo-45`, prevents a selected start from stranding an actual adjacent Wix-bookable session, and returns 503 on an upstream failure. No inferred availability hole or local store may substitute for Wix in this mode.
- **Mandatory extras in every booking flow.** The pilot step carries two separate, unchecked, required confirmations (the rules, the refund-by-form rule and the privacy policy; the media release and waiver, whose full clause loads on demand) and the pilot's date of birth, in both the guided steps and the Express Shop, from the same components (`BirthdayBanner`, `BirthdayDiscountLine`, `BirthdayField`, `BirthdayStatus`, `ConsentAgreement`, `ConsentBlock`, `ConsentRulesLabel`, `MediaReleaseDisclosure`, `StorefrontVoucherBox`, `booking-extra-slots`) wired by `bookingExtraSlots()`. Pure logic: `lib/booking/checkout-extras.ts`, `lib/booking/client/consent-state.ts`, `birthday-field.ts`, `extras-copy.ts`, `wix-consent-note.ts`, and `lib/wix/cart-note.ts`. `POST /api/checkout` answers 400 without both confirmations or with an unusable birth date, stamps `buildConsentRecord()` with the server clock and versions, and prices the birthday discount from the slot's flight date; the Stripe amount is the discounted total and a voucher covers what remains. Only the birthday month and day, the discount amount and the consent record are stored (table `bookings`, migration `012_booking_consent_birthday.sql`). Wix starts fail-closed with no discount and an honest notice; only the separately configured provider below may set a final Wix price. A Wix subscription redemption requires the same inputs and stores nothing.
- **Birthday discount engine (`lib/discounts/birthday/`).** `lib/discounts/birthday/booking-discount.ts`, `lib/discounts/birthday/civil-date.ts`, `lib/discounts/birthday/constants.ts`, `lib/discounts/birthday/eligibility.ts`, `lib/discounts/birthday/evaluate.ts`, `lib/discounts/birthday/minimise.ts`, `lib/discounts/birthday/money.ts`. Option A tiered discounts (10% for 60m Captain's Command, 15% for 90m Ultimate and 120m Grand; 30m Discovery and 45m Promo are ineligible) when the pilot's birthday falls in the flight date's calendar month or up to 14 days before it (forward grace is supported and off), whole shekels half up, agorot for Stripe; never stacked (Terms 8.1) on the bare Discounted Promotion (once add-ons upgrade it to the 90m or 120m tier the booking is judged as that tier, `effectivePackageId` on `/book`, and the bare promotion shows a highlighted `promo_picked` notice instead), subscription redemptions or gift-voucher purchases; it is enforceable on Wix only while the configured provider below is active.
- **Wix Birthday Pricing provider (implemented but default-off).** This supersedes the prior visitor-session-only limitation when—and only when—the separately registered Wix Custom App pricing extension is installed on **SimDream-Staging**. `lib/wix/birthday-pricing-claim.ts` issues a 10-minute HMAC claim containing package ID, Wix service ID, Israel flight date, birthday month/day and expiry, never a birth year. `app/api/wix/birthday/claim` validates the full browser date once and returns that opaque claim; `lib/wix/booking-additional-fields.ts` and `lib/wix/booking-checkout-client.ts` send it as a configured Bookings `additionalFields` `SHORT_TEXT` value while creating the native booking. Wix invokes `app/api/wix/birthday-pricing/v1/calculate-price`: `lib/wix/birthday-pricing-provider-auth.ts` verifies the RS256 JWT signature, Custom App audience, `wix.com` issuer and current `iat`/`exp`, then `lib/wix/birthday-pricing-server.ts` resolves the mapped registry service, Israel date and prime tariff and returns either the normal numeric ILS price or `applyBirthdayDiscount()` price. A missing claim returns standard pricing; a bad/expired/mismatched claim fails closed. **Identity binding and issuance limits:** the claim route requires the pilot's email (400 without a valid one) and takes the phone; `lib/wix/birthday-claim-request.ts` validates and normalizes them, `lib/booking/client/wix-birthday-claim.ts` sends the same email and phone the Wix booking's `contactDetails` carry (and reuses one claim, in memory only, for every new Wix draft until the package, flight date, birthday or contact changes or the claim is 5 minutes old), the route reads at most 8 KiB of `application/json`, and the claim embeds only HMAC digests of them (`lib/wix/birthday-claim-identity.ts`). The provider prices a bound claim at the standard price when the booking's `contactDetails` are missing or match neither, and refuses to discount key-less legacy claims. `lib/wix/birthday-claim-throttle.ts` limits issuance to `birthday-claim-ip` 10 per 10 minutes (60 for `unknown-client`) and `birthday-claim-identity` 5 per hour on the normalized email, 429 with `Retry-After`; when the limiter store is unavailable it counts in the bounded in-process map of `lib/security/fixed-window-limiter.ts` (60 per 10 minutes per client, 5 per hour per email, per instance) instead of answering 503, on purpose. Every birthday claim must carry identity keys (`createWixBirthdayPricingClaim()` refuses one without, and the provider falls back to standard pricing if a claim has none). No one-time nonce (Wix may price one booking several times) and no once-per-identity-per-year record exist; the birthday stays self-attested. **Grid enforcement:** the availability adapter alone does not bind Wix-created bookings to the departures the calendar offers, because the browser calls Wix Create Booking itself; the provider does, refusing to price a mapped booking whose slot `startDate` (an RFC 3339 instant read on the Israel wall clock, never the booking's `timezone` label) is not a departure the calendar offers now (`off-grid-departure`, the same 400), claim or no claim. `lib/wix/booking-grid-policy.ts` (`offeredWixDepartureFor()`) owns that rule and reads the same `getWixCapacityPreservingSlots()` list as the calendar and `resolveWixBookingCheckout()` (rejecting closed-day, before-open, and off-grid signed slots, and failing closed when Wix cannot be read); a booking Wix already reports as `CONFIRMED` is priced from its recorded native start. `lib/wix/booking-grid-enforcement.ts` (`wixGridEnforcement()`: `provider` once `getWixBirthdayPricingProviderConfig()` from `lib/wix/birthday-pricing-config.ts` is complete, otherwise `none`) feeds the `npm run wix:readiness` line `Scheduling grid enforcement: provider|none`, plus a WARN while the adapter flag is on and the answer is `none`; it is computed from the local environment, calls no Wix API and never changes the exit code. `GET /api/offers/capabilities` exposes this only after complete configuration; until then the UI keeps the Wix notice. A native Gift Card is tender for the reduced total but promo coupons are non-stackable. The server-only variables are `WIX_BIRTHDAY_PRICING_PROVIDER_ENABLED`, `WIX_BIRTHDAY_CLAIM_FIELD_ID`, `WIX_BIRTHDAY_CLAIM_SECRET`, `WIX_BIRTHDAY_PRICING_PROVIDER_APP_ID` and `WIX_BIRTHDAY_PRICING_PROVIDER_PUBLIC_KEY`; activation, rollback and the one-pricing-provider constraint live in `docs/WIX_BIRTHDAY_PRICING_PROVIDER.md`.
- **Pricing-provider capacity correction (2026-11-29).** The preceding historical fixed-grid fallback is superseded. `offeredWixDepartureFor()` accepts an unconfirmed mapped booking only when the direct shared duration-stepped capacity list offers its exact Israel start (evaluating native add-on durations via Wix's signed `slot.endDate`); it uses no availability-hole reconstruction and no fallback after a failed Time Slots or Booking Reader request. A `CONFIRMED` native booking is priced from its recorded Wix start because it is no longer a new customer choice. The provider host therefore needs the same `WIX_BOOKINGS_READ_API_KEY` (+ `WIX_SITE_ID`) or Wix Managed Hosting `WIX_CLIENT_ID`/`WIX_CLIENT_SECRET`/`WIX_CLIENT_INSTANCE_ID` credentials as the calendar path.
- **Offers & Benefits (`/offers`).** `app/(public)/offers`, components `BirthdayCalculator`, `BirthdayOfferLink`, `BirthdaySection`, `BirthdaySteps`, `FinePrintSection`, `MoreOffersSection`, `OffersHero`, `OffersPageContent`; copy and registry-driven content in `lib/offers/nav-label.ts`, `lib/offers/offers-copy.ts`, `lib/offers/offers-data.ts`, `lib/offers/copy/es.ts`, `lib/offers/copy/de.ts`; `GET /api/offers/capabilities` reports whether the live checkout can apply the birthday discount. Linked from the header Experiences flyout, the drawer and the footer through `lib/offers/nav-label.ts`; the phone header's short Book label is `nav.bookFlightShort`.
- **Legal content (`lib/legal/`, `components/legal/{rules,privacy,shared}`).** Versioned rules, privacy policy and checkout consent copy: `lib/legal/anchors.ts`, `lib/legal/consent-copy.ts`, `lib/legal/consent-record.ts`, `lib/legal/loaders.ts`, `lib/legal/policy-constants.ts`, `lib/legal/rules-headings.ts`, `lib/legal/versions.ts`, `lib/legal/content/privacy.ar.ts`, `lib/legal/content/privacy.de.ts`, `lib/legal/content/privacy.en.ts`, `lib/legal/content/privacy.es.ts`, `lib/legal/content/privacy.fr.ts`, `lib/legal/content/privacy.he.ts`, `lib/legal/content/privacy.ru.ts`, `lib/legal/content/rules-core.en.ts`, `lib/legal/content/rules-core.he.ts`, `lib/legal/content/rules-extra.ar.ts`, `lib/legal/content/rules-extra.de.ts`, `lib/legal/content/rules-extra.en.ts`, `lib/legal/content/rules-extra.es.ts`, `lib/legal/content/rules-extra.fr.ts`, `lib/legal/content/rules-extra.he.ts`, `lib/legal/content/rules-extra.ru.ts`; components `PrivacyBody`, `PrivacyHeader`, `PrivacySections`, `RulesBody`, `RulesHeader`, `RulesHighlights`, `RulesNotice`, `RulesSections`, `RulesToc`, `LegalClauseList`, `LegalContactBox`, `LegalDocumentHeader`, `LegalHashScroll`, `LegalLoadingFallback`, `LegalSectionCard`, `LegalToc`. `/rules` clauses 1-12 are the owner's Hebrew original with its numbering, 13 refunds by form (`/refund`), 14 media release and waiver, 15 checkout consent record. Long text is one module per language and document behind `import()`. The Hebrew clause text of `/rules` and `/privacy-policy` is rendered by the async server components `RulesBodyHebrew` and `PrivacyBodyHebrew` and passed to the content views as the `hebrewBody` slot, shown without a Suspense boundary: a boundary around text larger than React's 12.8 kB progressive chunk size streams as a hidden second copy and duplicated every clause id when hydration beat the swap.
- **Refund requests (`/refund`).** An unlisted, noindex page (`app/(public)/refund`), linked only from the rules refund clause and confirmation emails. A three-step form (order, reason, review; components `ChoiceCard`, `ContactLinks`, `ExpectationPanel`, `FormField`, `OrderStep`, `ReasonStep`, `RefundPageHeader`, `RefundRequestView`, `RefundStepper`, `RefundSuccess`, `RefundUnavailable`, `ReviewStep`) shows a live estimate from the pure policy module `lib/refund/business-days.ts`, `lib/refund/israel-time.ts`, `lib/refund/refund-eligibility.ts`, `lib/refund/refund-fields.ts`, `lib/refund/refund-format.ts`, `lib/refund/refund-notify.ts`, `lib/refund/refund-order-lookup.ts`, `lib/refund/refund-policy.ts`, `lib/refund/refund-presenter.ts`, `lib/refund/refund-reference.ts`, `lib/refund/refund-repository.ts`, `lib/refund/refund-request-guard.ts`, `lib/refund/refund-schema.ts`, `lib/refund/refund-service.ts`, `lib/refund/refund-types.ts`, `lib/refund/subscription-refund.ts`, `lib/refund/copy/de.ts`, `lib/refund/copy/es.ts`, `lib/refund/copy/fill-copy.ts`, `lib/refund/copy/refund-copy-types.ts` (`evaluateRefundEligibility`; numbers and clauses only in `REFUND_POLICY`: free reschedule 24 h, 150 ILS fee, full refund within 14 days and 2 business days before the session, Israel time, Sunday to Thursday business days) and never refunds anything. `POST /api/refund-requests/lookup` verifies reference and email and reveals only package title, session date/time and order date. `POST /api/refund-requests` (GET for the admin list) is same-origin, honeypot and rate limited, stores to table `refund_requests` (migration `011_refund_requests.sql`), emails the desk (`REFUND_NOTIFY_EMAIL`, default the desk address) and acknowledges the customer, and fails closed with 503 and the desk contact when neither storage nor email can take the request.

- **Cookie and storage consent (`lib/consent/`, `components/consent/`).** A first-party consent module with no cookie: one `localStorage` key `simdream_consent` holding a versioned record that is renewed after 12 months. Pure logic in `lib/consent/` (`types.ts`, `config.ts`, `record.ts`, `store.ts`, `default-store.ts`, `gating.ts`, `settings-ui.ts`, `wix-sync.ts`, `index.ts`); UI in `components/consent/` (`ConsentManager` mounted once in `app/layout.tsx`, which lazily loads `ConsentBanner` and `ConsentDialog` with `ssr: false`; `ConsentCategoryRow`; `ConsentSettingsLink` in the footer and in the phone menu's About group). `CONSENT_CATEGORIES_IN_USE` decides the mode: empty (today) is an informational notice with "Got it" and "Cookie settings" and no toggles; a non-empty list (env `NEXT_PUBLIC_CONSENT_CATEGORIES_IN_USE`) is a real choice with equal Accept all and Reject non-essential. Nothing optional is loaded today; the helpers `whenConsented` and `loadScriptWhenConsented` gate a future tracker. `NEXT_PUBLIC_CONSENT_WIX_SYNC` enables a documented Wix consent-policy adapter (off by default). Every Playwright project is pre-seeded with a current consent record (`tests/support/consent.ts`), so the banner never appears in visual, e2e or a11y captures; `tests/usability/cookie-consent.spec.ts` opts out. Research and the Israeli and EU legal notes: `docs/modules/cookie-consent.md`.

- **Not-found page (`app/not-found.tsx`, `components/not-found/`).** A URL that matches no route (and any `notFound()` call) answers 404 with a branded page inside the root layout, so the header, language selector and footer stay around it. `NotFoundView` shows a decorative left-to-right "404", the page's one h1 and three text-only action links in the shared button contract: Book (primary), Home (outline) and Contact (ghost). Book and Contact use the header's own labels (`t.nav.bookFlight`, `t.nav.contact`), and every link keeps the visitor's `/ru/…`-style language prefix, built with `localizeInternalHref()` from the page language rather than from the URL path, because what `usePathname()` reports for a rewritten `/ru/…` URL differs between the Wix host (prefix kept) and `next start` (prefix dropped). The only new strings (title, intro, home label) live in `components/not-found/not-found-copy.ts` as a `Record<Language, …>` covering all seven languages, so a language added without 404 copy fails the type check. `generateMetadata` titles the tab `<title> | Sim Dream` in the language of a Wix `/xx/…` URL (request header `x-simdream-locale`) and in Hebrew for root URLs, where the server has no language signal; Next itself answers 404 and adds `noindex`. `[data-not-found]` is the hook the end-to-end, accessibility and security suites use instead of translated text. Tests: `tests/unit/not-found-page.test.ts` and the "unknown routes" group of `tests/e2e/navigation.spec.ts`.
- **Worker size rule (Wix 14 MiB budget).** The server renders only the Hebrew default, so non-Hebrew copy is client-only: `lib/legal/loaders.ts` serves Hebrew, while `lib/legal/loaders-intl.ts` (en, ru, fr, ar, es, de) is reached only through `ssr: false` components (`RulesBodyIntl`, `PrivacyBodyIntl`, `MediaReleaseLoaderIntl`). The root layout graph and `lib/seo` never import `lib/i18n/translations.ts` values (language codes come from `LANGUAGE_CODES` in `lib/i18n/language-preference.ts`); `tests/unit/worker-bundle-rules.test.ts` enforces both. Ranked contributors and the next levers: `docs/modules/wix-bundle-diet.md`.

### CLOSE THESE KNOWN GAPS (do not reproduce them)

The current system tracks these as open. A rebuild should fix them:

1. Replace interim admin Basic auth with Supabase Auth, server-side roles and MFA.
2. Run integration tests against real Postgres to prove the exclusion constraint, `redeem_gift_voucher`, the `23P01` → 409 mapping and every migration.
3. Extend browser coverage to admin mutations, signed-in receipts, success-page polling, booked-slot transparency, every day's slot grid, SEO metadata and email rendering.
4. Preserve the unified server-side catalog authority; remove the remaining hard-coded English; keep decorative colours on the brand tokens; either finish flight-log persistence or leave the feature out.

### DATABASE SCHEMA

Postgres (Supabase). Enable `pgcrypto` and `btree_gist`. Enable RLS on every table: only active packages are publicly readable, and all other access goes through server routes with the service role.

```sql
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone_number TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  total_flight_hours NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (total_flight_hours >= 0),
  total_flights INTEGER NOT NULL DEFAULT 0 CHECK (total_flights >= 0),
  pilot_license TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- handle_new_auth_user(): SECURITY DEFINER trigger on auth.users insert that creates the profile
-- (lowercased email, name from metadata) via on_auth_user_created.

CREATE TABLE public.packages (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('recreational','training','corporate','fear_of_flying')),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes IN (30,45,60,90,120,240)),
  price_ils NUMERIC(10,2) NOT NULL CHECK (price_ils >= 0),
  prime_time_price_ils NUMERIC(10,2) CHECK (prime_time_price_ils >= 0),
  price_usd NUMERIC(10,2) NOT NULL CHECK (price_usd >= 0),
  short_desc TEXT NOT NULL,
  description TEXT NOT NULL,
  featured BOOLEAN NOT NULL DEFAULT false,
  badge TEXT,
  daytime_only BOOLEAN NOT NULL DEFAULT false,
  kantorovich_var TEXT CHECK (kantorovich_var IN ('x1','x2','x3','x4','pro')),
  yield_per_min_ils NUMERIC(10,2) CHECK (yield_per_min_ils >= 0),
  features JSONB NOT NULL DEFAULT '[]',
  includes_briefing BOOLEAN NOT NULL DEFAULT true,
  instructor_included BOOLEAN NOT NULL DEFAULT true,
  guest_seats INTEGER NOT NULL DEFAULT 2 CHECK (guest_seats >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT NOT NULL UNIQUE CHECK (booking_reference ~ '^SD-737-[A-Z2-9]{16}$'),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  package_id TEXT NOT NULL,
  package_title TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 20 AND 240),
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  pilot_name TEXT NOT NULL,
  pilot_email TEXT NOT NULL CONSTRAINT bookings_pilot_email_normalized CHECK (pilot_email = lower(btrim(pilot_email))),
  pilot_phone TEXT NOT NULL,
  experience_level TEXT NOT NULL CHECK (experience_level IN ('beginner','enthusiast','student_pilot','atpl')),
  addons JSONB NOT NULL DEFAULT '[]',
  requested_route_id TEXT CHECK (requested_route_id IS NULL OR requested_route_id ~ '^route-[a-z0-9-]{1,80}$'),
  subtotal_ils NUMERIC(10,2) NOT NULL CHECK (subtotal_ils >= 0),
  discount_ils NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (discount_ils >= 0),
  total_ils NUMERIC(10,2) NOT NULL CHECK (total_ils >= 0),
  voucher_code TEXT,
  -- Migration 012 stores only the birthday parts necessary for the offer; it
  -- never stores a full date of birth.
  pilot_birthday_month SMALLINT,
  pilot_birthday_day SMALLINT,
  birthday_discount_ils NUMERIC(10,2) NOT NULL DEFAULT 0,
  consent_record JSONB,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','refunded')),
  payment_method TEXT NOT NULL DEFAULT 'stripe' CHECK (payment_method IN ('stripe','voucher','desk')),
  stripe_payment_intent TEXT UNIQUE,
  -- The hosted checkout of an unpaid card hold, so the same pilot's retry resumes it (migration 013).
  stripe_checkout_session_id TEXT,
  stripe_checkout_url TEXT,
  stripe_checkout_expires_at TIMESTAMPTZ,
  notes TEXT,
  confirmation_claimed_at TIMESTAMPTZ,   -- email outbox
  confirmation_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (discount_ils <= subtotal_ils),
  CHECK (total_ils = subtotal_ils - discount_ils),
  CONSTRAINT bookings_pilot_birthday_valid CHECK (
    (pilot_birthday_month IS NULL AND pilot_birthday_day IS NULL)
    OR (pilot_birthday_month BETWEEN 1 AND 12 AND pilot_birthday_day BETWEEN 1 AND 31)
  ),
  CONSTRAINT bookings_birthday_discount_valid CHECK (birthday_discount_ils >= 0 AND birthday_discount_ils <= discount_ils),
  CONSTRAINT bookings_consent_record_shape CHECK (
    consent_record IS NULL OR (jsonb_typeof(consent_record) = 'object'
      AND consent_record ? 'acceptedAt'
      AND consent_record ? 'consentVersion'
      AND consent_record ? 'legalDocumentVersion')
  ),
  CHECK ((payment_method = 'voucher' AND payment_status = 'paid') OR payment_method <> 'voucher'),
  -- The database itself forbids overlapping reserved blocks on the single simulator.
  EXCLUDE USING gist (
    tsrange(
      booking_date + start_time,
      booking_date + start_time + (CASE
        WHEN duration_minutes <= 30 THEN 45
        WHEN duration_minutes = 120 THEN 150
        WHEN duration_minutes = 240 THEN 255
        ELSE duration_minutes + 15 END * interval '1 minute'),
      '[)'
    ) WITH &&
  ) WHERE (status <> 'cancelled')
);
CREATE INDEX ON public.bookings (lower(pilot_email));
CREATE INDEX ON public.bookings (booking_date, start_time);
CREATE INDEX ON public.bookings (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS bookings_stripe_checkout_session_unique
  ON public.bookings (stripe_checkout_session_id) WHERE stripe_checkout_session_id IS NOT NULL;
-- Map Postgres error 23P01 (exclusion violation) to HTTP 409.

CREATE TABLE public.gift_vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^SD-VOUCH-[A-Z2-9]{18}$'),
  initial_value_ils NUMERIC(10,2) NOT NULL CHECK (initial_value_ils > 0),
  current_balance_ils NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (current_balance_ils >= 0),
  recipient_name TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  personal_message TEXT,
  package_id TEXT,
  package_title TEXT,
  -- Added by migration 008; constrained by the server-side design registry.
  gift_card_design_id TEXT,
  expiry_date TIMESTAMPTZ NOT NULL,
  is_redeemed BOOLEAN NOT NULL DEFAULT false,
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','refunded')),
  stripe_checkout_session_id TEXT UNIQUE,
  activated_at TIMESTAMPTZ,
  confirmation_claimed_at TIMESTAMPTZ,
  confirmation_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (current_balance_ils <= initial_value_ils),
  CHECK (payment_status <> 'pending' OR current_balance_ils = 0)
);
-- redeem_gift_voucher(p_code, p_amount): SECURITY DEFINER; SELECT ... FOR UPDATE a paid,
-- unexpired, unredeemed voucher with enough balance; debit atomically; set is_redeemed at zero.
-- consume_rate_limit(p_scope, p_subject_hash, p_window_seconds, p_limit): SECURITY DEFINER
-- function on public.security_rate_limits (migration 005, mirrored in lib/db/schema.sql).
-- migration 014 (014_atomic_voucher_and_hold_sweep.sql): adds service_role execute grant on
-- redeem_gift_voucher and SECURITY DEFINER RPCs create_voucher_booking_atomic,
-- sweep_stale_unattached_holds, and create_pending_card_hold_atomic.

CREATE TABLE public.corporate_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  team_size INTEGER NOT NULL CHECK (team_size BETWEEN 1 AND 500),
  target_date DATE,
  primary_goal TEXT NOT NULL CHECK (primary_goal IN ('leadership','team_communication','high_stress_decision_making','vip_incentive')),
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','quoted','confirmed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ground School cohort-detail requests are not enrollments or payments.
CREATE TABLE public.ground_school_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  pathway TEXT NOT NULL CHECK (pathway IN ('faa','easa','exploring')),
  modality TEXT NOT NULL CHECK (modality IN ('online','in_person','hybrid')),
  focus_topics TEXT,
  consent_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','enrolled','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.flight_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  flight_date DATE NOT NULL,
  aircraft_type TEXT NOT NULL DEFAULT 'B737-MAX8',
  flight_time_hours NUMERIC(4,2) NOT NULL CHECK (flight_time_hours >= 0),
  departure_icao TEXT NOT NULL DEFAULT 'LLBG',
  arrival_icao TEXT NOT NULL,
  landings_count INTEGER NOT NULL DEFAULT 1 CHECK (landings_count >= 0),
  approach_type TEXT NOT NULL CHECK (approach_type IN ('CAT_III_ILS','RNP_AR','VISUAL','RNAV')),
  weather_scenario TEXT,
  instructor_signature TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One service-role-only row, replaced by the twice-daily review refresh.
CREATE TABLE public.google_reviews_snapshot (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  fetched_at TIMESTAMPTZ NOT NULL,
  source TEXT NOT NULL CHECK (length(source) BETWEEN 1 AND 300),
  overall_rating NUMERIC(2,1) NOT NULL CHECK (overall_rating >= 0 AND overall_rating <= 5),
  total_reviews_count INTEGER NOT NULL CHECK (total_reviews_count >= 0),
  reviews_by_language JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- An unlisted refund form creates a review request; it never pays, cancels or
-- reschedules anything. The browser has no direct table access.
CREATE TABLE public.refund_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE CHECK (reference ~ '^RF-[A-HJ-NP-Z2-9]{6}$'),
  client_request_id UUID NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_review','resolved','declined')),
  product_kind TEXT NOT NULL CHECK (product_kind IN ('flight','voucher','subscription')),
  reason TEXT NOT NULL CHECK (reason IN ('change_of_plans','illness','centre_fault','duplicate_payment','gift_voucher','subscription','other')),
  order_reference TEXT NOT NULL CHECK (length(order_reference) BETWEEN 3 AND 64),
  contact_name TEXT NOT NULL CHECK (length(contact_name) BETWEEN 1 AND 120),
  contact_email TEXT NOT NULL CHECK (length(contact_email) BETWEEN 3 AND 254),
  contact_phone TEXT NOT NULL CHECK (length(contact_phone) BETWEEN 6 AND 32),
  session_date DATE,
  session_time TIME,
  verification TEXT NOT NULL CHECK (verification IN ('verified','unverified')),
  verified_order_id TEXT,
  order_date DATE,
  package_title TEXT CHECK (package_title IS NULL OR length(package_title) <= 200),
  message TEXT CHECK (message IS NULL OR length(message) <= 1000),
  language TEXT NOT NULL CHECK (language IN ('he','en','ru','fr','ar','es','de')),
  priority TEXT NOT NULL CHECK (priority IN ('urgent','high','normal','low')),
  evaluation JSONB NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  staff_notified_at TIMESTAMPTZ,
  customer_acknowledged_at TIMESTAMPTZ
);
CREATE INDEX refund_requests_status_submitted_idx ON public.refund_requests (status, submitted_at DESC);
```

Ship the schema as `lib/db/schema.sql` for new projects and as ordered, reviewed migrations for existing ones: `001_production_hardening.sql`, `002_member_accounts.sql`, `003_exact_pilot_email_matching.sql`, `004_confirmation_outbox.sql`, `005_security_rate_limits.sql`, `006_discovery_flight_30_minutes.sql`, `007_requested_route_intent.sql`, `008_gift_card_design.sql`, `009_google_reviews_snapshot.sql`, `010_ground_school_inquiries.sql`, `011_refund_requests.sql`, `012_booking_consent_birthday.sql`, `013_booking_hosted_checkout.sql`, `014_atomic_voucher_and_hold_sweep.sql`.

### FILE STRUCTURE

```text
app/
  layout.tsx, page.tsx, not-found.tsx, globals.css, icon.png, apple-icon.png, manifest.ts, robots.ts, sitemap.ts
  (public)/  about/ pro/ experiences/ subscriptions/ (layout + page, thank-you/) fear-of-flying/ ground-school/ offers/ blog/ post/[...segments]/ book/ book/success/ vouchers/ workshops/ contact/ refund/ rules/ privacy-policy/ simulator/ (redirect)
  (auth)/login/
  auth/callback/  auth/reset-password/  wix/members/callback/
  dashboard/  (layout + page)
  admin/      (layout + page, bookings/, vouchers/, workshops/)
  api/        packages/ slots/ checkout/ contact/ subscriptions/checkout/ wix/bookings/checkout/ wix/vouchers/verify/ wix/birthday/claim/ wix/birthday-pricing/v1/calculate-price/ webhooks/stripe/ bookings/ vouchers/ workshops/ ground-school/inquiries/ offers/capabilities/ diagnostics/client-address/ refund-requests/ refund-requests/lookup/ reviews/ reviews/refresh/
              my-bookings/ my-bookings/[bookingReference]/receipt/ membership/bootstrap/
              blog/ admin/schedule-efficiency/ admin/schedule-optimization/
components/
  brand/BrandLogo.tsx            # BrandLogo (airplane + wordmark), BrandMark (airplane)
  home/ HomeHero HomeRouteGate HomeHowItWorks HomeWhyUs HomeFeaturedPackages HomeCtaRibbon
  layout/  Navbar Footer LanguageSelector UiThemeSwitcher CockpitToneSwitcher LiveMetarBar SkipLink navbar/ (modular navigation and locale href)
  scheduler/ AmazonFlightStorefront KantorovichCalendarScheduler PackageSelectorStrip PackageInclusionsDialog hooks/use-scheduler-view-model
  reviews/ReviewMeta               # header dropdown only; no page carousel
  about/AboutExperienceView  experiences/WorldRoutesSection RouteVisualShowcase  pro/ProSessionsView  subscriptions/useSubscriptionCheckout  fear-of-flying/FearOfFlyingView  vouchers/ VoucherSenderFields GiftCardDesignPicker  blog/BlogCard BlogContentRenderer BlogConversionCta BlogIndexView BlogPostLanguageSync BlogPostPageView  legal/ PrivacyPolicyContentView RulesContentView
  seo/ StructuredDataJsonLd FaqPageJsonLd  ui/ Button Card Badge HoneypotField CockpitMediaFrame
lib/
  scheduler/ kantorovich-engine mission-calculator mission-upgrade-promo package-presentation package-selector-copy tiled-interval-optimizer israel-clock booking-horizon availability-view-model
  booking/checkout-service checkout-error checkout-ports checkout-composition checkout-runtime checkout-throttle checkout-hold-policy after-response
  wix/ client config catalog bookings bookings-reader availability-adapter capacity-preserving-availability native-addons booking-checkout booking-grid-policy booking-grid-enforcement booking-cart-create booking-checkout-client cart-v2-shared checkout-prefill subscription-redemption checkout-shadow member-client member-client-config backend-blueprint pricing-plan-payload gift-cards plans readiness blog blog-fallback blog-schema blog-language-contract birthday-pricing-config birthday-pricing-server birthday-claim-request birthday-claim-identity birthday-claim-throttle checkout-start-throttle
  catalog/flight-catalog gift-voucher-packages  data/experience-routes on-request-route-index subscription-passes subscription-page-copy blog-posts blog-sitemap-entries.json blog-categories blog-authors blog-seo blog-short-slugs blog-legacy-slugs  db/ store store-mappers store-vouchers-inquiries store-confirmations store-schedule demo-users checkout-hold-store schema.sql seed-data supabase-admin migrations/
  auth/ admin-guard request-auth member-ownership safe-redirect auth-context
  customer/ customer-draft
  security/rate-limit fixed-window-limiter public-inquiry-throttle client-address constant-time same-origin honeypot  http/read-json-body timeouts
  i18n/ translations languages locale-bundle server-locale language-context language-preference language-bootstrap locale-routing calendar-presentation booking-blueprint-copy wix-subscription-booking-copy
  config/ facility-info server-env use-live-facility-status
  blog/ language-sync  # decides when a blog article switches the site language or navigates to its translation (no loop on a language mismatch)
  media/ cockpit-media cockpit-media-catalog  # approved aviation media provenance guard (no GIFs, verified public/Wix Media only), local 737 MAX WebP/MP4 catalog, and factual scenario metadata
  testing/ keploy-capture keploy-capture-disabled  # opt-in local/staging @keploy/capture-sdk config & PII redaction helper (wired in instrumentation-client.ts; aliased to no-op stub when disabled)
  theme/ui-theme-context  ui/ use-client-value use-native-modal  seo/ seo-config structured-data site-routes llms-txt blog-structured-data blog-post-metadata
  reviews/google-reviews-cache google-reviews-source review-translation reviews-snapshot-store snapshot-window use-google-reviews review-language last-known-rating.json  i18n/booking-blueprint-copy
  stripe.ts  sendgrid.ts  sendgrid-transport.ts  validation.ts  utils.ts  supabaseClient.ts
types/index.ts
proxy.ts                          # /admin guard and secondary locale-prefix rewrites
public/brand/                     # official logo assets; theme-bootstrap.js; llms.txt (generated, see scripts/generate-llms-txt.ts); data/i18n/*.json; data/blog-posts.json
tests/  unit/ integration/ security/ reliability/ e2e/ a11y/ usability/ security-web/ resilience/ visual/ load/ perf/ support/
scripts/ test-all.ts run-sandboxed.ts with-server.ts update-visual-baselines.sh check-genesis-coverage.ts generate-i18n-bundles.ts generate-llms-txt.ts refresh-google-rating.mjs setup-google-places-key.sh verify-staging-purchases.mjs wix-provision.ts wix-readiness.ts wix-smoke.ts migrate-wix-blog.ts
.github/workflows/ ci.yml codeql.yml pr-mergeability.yml enable-trusted-automerge.yml security-history-audit.yml release-please.yml wix-release.yml wix-rollback.yml nightly.yml (OWASP ZAP baseline) google-rating-refresh.yml (weekly Places API (New) rating PR)
AGENTS.md  ARCHITECTURE.md  README.md  TESTING.md  KANTOROVICH_SCHEDULER_SPEC.md
```

### DEFINITION OF DONE

- `npm run build` compiles every route with zero TypeScript or build errors.
- `npm run test:all -- --full --lighthouse` is green: typecheck, Vitest with coverage thresholds, e2e on five browsers, accessibility with an empty baseline, usability, security-web, resilience, visual, load and Lighthouse.
- Verify manually:
  - a recreational booking (3 steps with add-ons), an on-request World Trio at `/book?package=captains-command-60&route=route-israel-home-skies` (calendar first, no route surcharge, captain-confirmation notice) and `/book?package=airline-interview-prep-90-pro` (2 steps, no add-ons);
  - Sunday through Saturday calendars (09:00–24:00);
  - all seven languages with no mixed scripts or missing keys;
  - all three themes with the official logo and no off-brand colours;
  - iPhone SE (320 px) to iPad landscape and Android phones/tablets with no horizontal overflow, 48 px controls and ≥12 px text.
- The legacy local writer fails closed (503) in production without Supabase or Stripe, never with fake data. A Wix-authoritative booking must likewise never fall through to an in-memory local reservation.
- Before launch, verify the providers, which no build or test can prove:
  - migrations 001–014 are applied and `ALLOW_IN_MEMORY_STORE` is absent in production;
  - `REVIEWS_REFRESH_TOKEN` is set identically as a GitHub repository secret and on the Wix site, and one manual run of the Google reviews snapshot workflow stored a snapshot;
  - Wix Members has the enabled login providers and callback URLs for the deployed origin; legacy Supabase Auth providers are configured only where that fallback remains deployed;
  - the active payment authority is verified: Wix payment configuration and an end-to-end Wix Booking → Cart → hosted-checkout test in Wix mode, or Stripe keys plus `checkout.session.completed`, `checkout.session.expired` and `checkout.session.async_payment_failed` in legacy mode;
  - the SendGrid sender is verified;
  - a test booking, signed webhook, member claim, history read and receipt all work in a non-production environment.

<!-- END GENESIS PROMPT -->
