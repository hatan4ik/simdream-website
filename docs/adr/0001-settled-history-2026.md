# ADR 0001: Settled Core Architecture Decisions (2026)

**Status:** Accepted (Historical Archive)  
**Date:** 2026-12-10

Condensed record of the foundational architectural decisions settled during 2026 and live in `v1.62.0+`. Authoritative details live in the linked code and specifications.

## 1. Kantorovich Tiled Interval Scheduler & Capacity-Preserving Wix Calendar

- **Decision:** Keep the deterministic tiled interval scheduler (`lib/scheduler/kantorovich-engine.ts`, [`docs/specs/scheduler.md`](../specs/scheduler.md)) for offline/local simulation and apply the shared capacity-preserving departure policy (`lib/wix/capacity-preserving-availability.ts`) against live Wix Time Slots V2 + direct `CONFIRMED`/`PENDING` Bookings Reader V2 intervals in production.
- **Key rules:** Capacity buffers (`30m→45`, `45m→60`, `60m→75`, `90m→105`, `120m→150`, `240m→255`), duration-stepped departures (`effectiveDuration + 15m`, with narrow 5m rescue only for 30m/45m in tight bounded windows), Option A upgraded-duration grid switching on promotional add-on bump-ups (`MAX_MISSION_ADDONS = 2`), flat all-day `₪850` 90m pricing *(later updated to `₪890` in `#866`)*, and fail-closed `503` (never inferring bookings from slot holes or falling back to local timetables).

## 2. Pure Wix Headless + SendGrid Cutover (PR #437)

- **Decision:** Retire Supabase/Postgres, Stripe Checkout/webhooks, `/admin`, custom `/auth/*`, and shadow reads in favor of **Pure Wix Headless + SendGrid v3** hosted on Wix Managed Hosting via `@opennextjs/cloudflare` (`<= 14.00 MiB` Worker budget). *(PR `#958` subsequently moved transactional mail delivery to native **Wix Email Transmission V1**, keeping SendGrid v3 as fallback.)*
- **Key rules:** Bookings and Cart V2 run over REST via `@wix/sdk` `fetchWithAuth` (`@wix/bookings` and `@wix/ecom` omitted for React 19 compatibility); native `bookedAddOns` extend Wix calendar slots; Wix Site Members PKCE OAuth owns `/dashboard` identity (lazy-loaded `@wix/sdk`); back-office operations run natively in Wix Dashboard; `SimDream-Staging` (`317b0c6d-6608-499a-bb3c-b1c37650e460`) is the sole writable target. See [`docs/wix/architecture.md`](../wix/architecture.md).

## 3. SimDream Crew Club — Option 1 Flight Points + Option B Native Wix Stack (PRs #494–#551)

- **Decision:** Run the loyalty and Wingman referral program ([`docs/specs/loyalty.md`](../specs/loyalty.md)) with zero external database on **Option 1 Flight Points** (`₪1 spent = 1 pt`, `10 pts = ₪1` at `/book`, min `250 pts = ₪25`, max `Math.min(30% peak / 50% off-peak, ₪300)` per single flight; flat `1×` on Flight Tracks; never expire) backed by **Option B native Wix Loyalty V1, Rewards/Coupons V1, Tiers V1 (24m spend-matched `1,500 / 3,500 / 6,000`), Referral Program V1, Gift Cards V1, and Contacts V4**.
- **Key rules:** Protects `41%–63%+` single-bay gross margins; non-stackable Flight (`600–1,800 pts → ₪50–₪200`) and Flight Track (`1,500–5,200 pts → ₪200–₪800`, up to `+54%` bonus value) native coupons; unlimited `2,200 pts → ₪200` Bookings-only Friend Gift Card (`FRIEND_GIFTCARD_COOLDOWN_DAYS = 0`); Cockpit Perks (`450 / 900 / 1,100 pts`) bound to `bookedAddOns`; Wingman `₪50` friend coupon (90-day TTL) + automated 24h post-flight `₪100` referrer Gift Card (`1,000/yr` cap); RS256-verified order earn/reversal webhooks and eCom Validations SPI (`POST /api/wix/ecom-validations/v1/get-violations`); §30A-safe P2P WhatsApp/Email composer.

## 4. Brand Identity, 3-Theme / 3-Tone Engine & Unslop Polish

- **Decision:** Standardize on the official `simdream.co.il` logo (`BrandLogo.tsx`, alone in header), cerulean `#2096C7` (`sky-*`) + orange `#FF5500` (`orange-*`) tokens in `app/globals.css`, three interface themes (`brand` SimDream Day default, `cockpit` Cockpit Night with `classic` / `cobalt` / `squadron` tones, `studio` Clean Studio layered on `brand`), and Apple-pill `Button.tsx` geometry (orange primary with chrome-navy label exclusively in Cobalt/Squadron tones). *(Updated in `#986`: `studio` Clean Studio is the default everywhere with auto Night Shift → `cockpit` + `squadron`; `classic` tone retired.)*
- **Key rules:** Zero WCAG 2.x AA axe violations across all themes/tones/locales, GPU-composited `.sd-card-lift` gated on fine pointers and reduced-motion preferences, RTL/Arabic typography protection, and complete 7-locale internal `"Wix"` debranding (mandatory `Wix.com` sub-processor disclosure kept solely in `/privacy-policy`).

## 5. Canonical `/gifts` Storefront & 7-Locale Gift Taxonomy

- **Decision:** Rename `/vouchers` → `/gifts` with permanent `301` redirects from `/vouchers` and `/:lang/vouchers` and a `308` (`permanent: true`) redirect from `/לקנות-כמתנה` (preserving `/api/wix/vouchers/verify`), and separate customer-facing gift terms across all 7 locales: **Gifts & Gift Cards** (hub), **Gift a Flight** (CTA), **Flight Gift Certificate** (package voucher), **Digital Gift Card** (stored-value card), and **Gift Code or Promo Code** (checkout input).

## 6. Hybrid CI Runners & Artifact Hygiene

- **Decision:** Route heavy functional `ci.yml` jobs via `CI_HEAVY_RUNNER` (ephemeral self-hosted Docker runner when set, hosted `ubuntu-24.04-arm` fallback), keep latency/perf jobs (`build`, Lighthouse) on hosted arm64, light jobs on `ubuntu-slim`, Firefox/WebKit/ZAP/CodeQL/Wix publish on x64, and cap artifact retention by family (`1d` results/build, `3d` debug, `7d` wix/ZAP) with `npm run gh:storage`. See [`docs/ops/ci-cd.md`](../ops/ci-cd.md).
