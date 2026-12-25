# Rules-Based Tiled Interval Booking & Calendar Scheduler

> **Implementation status:** current source of truth for the scheduling and checkout behavior in this repository. The historical “Kantorovich Linear Programming” name remains in some file and component names for compatibility. The production implementation is **not** a linear-programming solver and must not be presented as one.

## Purpose and boundaries

The scheduling system protects a single simulator's operating hours, prevents overlapping reservations, and rejects candidate starts that create unusable time fragments. It has three core runtime responsibilities:

1. `lib/scheduler/kantorovich-engine.ts`, paired with `lib/scheduler/kantorovich-pricing.ts`, defines the deterministic reservation-capacity rules, gap-tiling engine, and operating-window invariants (used in local/offline sandbox mode and as the shared capacity model; the `countOrphanGapMinutes` test oracle lives in `tests/unit/_support/scheduler.ts`).
2. `lib/scheduler/mission-calculator.ts` is the canonical calculation for an order's flight duration, add-on duration, end time, and price.
3. `lib/wix/capacity-preserving-availability.ts` enforces live Wix Bookings availability against real `CONFIRMED` and `PENDING` intervals (`{ 'booking.status': { $ne: 'CREATED' } }`) and steps bookable departures cleanly inside free Wix windows.

Live production checkout is pure Wix Headless (Bookings + Cart V2 + Redirects V1 + Pricing Provider); the historical admin draft allocator and legacy local checkout paths have been retired.

## Booking invariants

### Reservation capacity

The engine reserves more than the customer's flight time so the simulator has preparation and turnaround capacity. Use `getReservedMinutesForFlight()` as the authoritative mapping; do not reconstruct it in a UI or integration.

| Flight duration | Reserved capacity |
| --- | ---: |
| 30 min discovery flight | 45 min |
| 45 min daytime promo | 60 min |
| 60 min session | 75 min |
| 90 min session | 105 min |
| 120 min consumer (`pkg-grand-120`, Grand Captain's Odyssey, `₪1,200`) or 120 min PRO (`pkg-assessment-prep-120`) | 150 min |
| 240 min corporate workshop | 255 min |

The single authoritative catalog registry lives in `lib/catalog/flight-catalog.ts` (`SIMULATOR_PACKAGES` and `FLIGHT_ADDONS`). The public recreational catalog exposes 30, 45, 60, 90, and 120 minute (`pkg-grand-120`, Grand Captain's Odyssey, `₪1,200`, `150m` reserved block) package durations alongside the 60, 90, and 120 minute PRO packages and the 60-minute Fear of Flying session (legacy ID `pkg-fear-of-flying-90`, 75m reserved block, ₪690). Historical 20-minute booking snapshots remain calculable but are no longer sold or exposed by the slots API.

### Operating windows

| Day | Operating window | Capacity |
| --- | --- | ---: |
| Sunday–Thursday | 10:00–22:00 | 720 min |
| Friday | 09:00–17:00 | 480 min |
| Saturday (evening) | 19:00–23:00 | 240 min |

The engine generates candidate starts at the selected package's **reserved duration** from each real capacity boundary (the operating-day opening, the end of a live reservation, and the latest fitting close-aligned start). It then rejects a candidate when it collides with a non-cancelled booking, closes after the operating window, violates the 45-minute Discounted Promotion rule (Sunday–Tuesday only, departures 10:00–18:00 inclusive), or leaves a non-tileable gap.

This means the customer-visible cadence is duration-true: a 30-minute flight reserves 45 minutes and begins at `10:00`, `10:45`, `11:30` … on an empty Sun–Thu day (`09:00` on Friday, `19:00` on Saturday); 45m begins every 60 minutes; 60m every 75; and 90m every 105. A close-aligned departure may be additionally offered where it is the only zero-waste way to finish the operating day.

### Gap tiling and availability

`canTileIntervalZeroWaste()` uses dynamic programming over the permitted reserved durations. A candidate is available only when the free interval before and after it can be tiled with valid durations for that time of day.

- Sunday–Tuesday daytime allows 45, 60, 75, 105, and 150 minute reserved blocks.
- Wednesday–Saturday and every prime-time period exclude the 60-minute Discounted Promotion block from gap tiling, so the engine does not count a 60-minute gap there as valid capacity. The promotion itself may depart at 18:00. `canTileIntervalZeroWaste()` takes `intervalStartMinutes` and checks `isWithin45MinutePromoWindow(intervalStartMinutes + i)` before allowing a 60-minute promo block at offset `i`, so pre-10:00 and post-18:00 gaps are never miscounted as promo-fillable.
- Existing bookings are immutable during slot generation; cancelled bookings do not consume capacity.
- The API reports unavailable slots and their reason for operational diagnostics. Customer UI should emphasize bookable choices, not internal optimization jargon.

The engine may mark a slot as a smart recommendation where it completes a 150-minute constructor pattern. This is a recommendation, not a promise of globally optimal revenue.

### Wix mode: the bookings are Wix's

In live Pure Wix Headless mode, Wix Time Slots V2 is the source of raw, package-specific bookability and the authenticated Bookings Reader V2 is the source of real `CONFIRMED` and `PENDING` appointment intervals (`{ 'booking.status': { $ne: 'CREATED' } }`). The app never infers a booking from a hole in a Time Slots response.

`lib/wix/capacity-preserving-availability.ts` evaluates raw Wix starts against those direct `CONFIRMED` and `PENDING` intervals and steps departures by `effectiveDuration + 15m` inside each free Wix window. Normal turnaround clearance is 15 minutes; a 5-minute short-session clearance is permitted for 30-minute or 45-minute sessions **only** when the standard 15-minute clearance would leave zero bookable slots. The calendar (`/api/slots`), checkout preflight (`/api/wix/bookings/checkout`), and the Wix Bookings Pricing Provider (`/api/wix/birthday-pricing/v1/calculate-price`) all share this one policy, and a failed Time Slots or Bookings Reader read fails closed (HTTP 503) rather than falling back to a local timetable.

### Duration-aware completeness

The engine judges gaps only against **real** capacity boundaries: the operating window and live bookings. Historical display-only 75-minute block boundaries are not scheduling constraints and must never hide an otherwise valid 30m, 45m, 60m, 90m, or 120m departure. `tests/unit/scheduler-policies.test.ts` holds the exact zero-waste oracle and requires no dark safe `(day, duration)` pair or free window in its deterministic sample.

### Frontend Calendar Resilience & Recovery
- **Package Visibility Invariant**: Packages and duration options must never be removed or filtered out from the customer view when `availableCount === 0` on a selected date. Instead, they remain visible with a status badge (`0 slots open today` / `0 מקומות היום`).
- **Selection Preservation**: Switching dates must preserve the user's selected package; client state must never forcibly overwrite the user's choice to a default package.
- **Actionable Zero-Slots Recovery**: When `openSlotCount === 0` on a date for the selected duration, the UI renders an actionable alert containing:
  - Direct 1-click **Check Next Day →** button advancing the calendar by 1 day.
  - Quick-switch buttons to other durations that have open slots on the same date.
- **Open Slots Only**: the departure grid renders bookable slots and nothing else. Booked, reserved or internally locked slots are never shown (no strikethrough or disabled tiles); the open-slot count and the zero-slot recovery alert carry the availability signal.
- **Noise-Free Scope**: For `training` (PRO) (`addons = []`) and `fear_of_flying` packages, step 2 (recreational add-ons) is bypassed entirely in a serene 2-step flow. Fear of Flying accepts **only** the optional native `+0m / ₪350` Licensed CBT Therapist Co-Lead toggle (`addon-cbt-therapist`) in Step 1 via `isAddonAllowedForPackage()` (`#713`, `#718`), while PRO accepts strictly `[]`.

## Pricing and mission calculation

The single authoritative package and add-on registry lives in `lib/catalog/flight-catalog.ts` (`SIMULATOR_PACKAGES`, `FLIGHT_ADDONS`). Checkout and availability requests send identifiers only; the server resolves the package, selected slot, and add-ons from this registry.

`calculateMissionManifest()` is the shared calculation for storefront summaries, wizard summaries, server preflight, and pricing verification:

```text
totalFlightMinutes = packageFlightMinutes + sum(addonFlightMinutes)
endTime            = startTime + totalFlightMinutes
subtotal           = serverSelectedBasePrice + sum(addonPrices)
total              = subtotal - boundedPromotionOrBirthdayDiscount
```

Time-extending add-ons are accepted only when the resulting flight duration fits the continuous availability window before the next reservation or facility closing time (maximum 2 time-extending add-ons per mission). Recreational add-ons are intentionally suppressed for PRO training (`addons = []`) and Fear of Flying packages (which allow only the optional `+0m / ₪350` native `addon-cbt-therapist` Co-Lead via `isAddonAllowedForPackage()`).

## Checkout and payment lifecycle

1. The browser submits a validated slot-resolution command to `POST /api/wix/bookings/checkout` (and, when eligible for a birthday tier, requests a signed contact-bound claim from `POST /api/wix/birthday/claim`).
2. The server revalidates the date, package, native Wix add-ons, and live Wix capacity-preserving availability against `lib/wix/capacity-preserving-availability.ts`.
3. The browser's Wix visitor or member session creates the native Wix Booking and Cart V2 draft over REST via `lib/wix/booking-checkout-client.ts`, `lib/wix/cart-v2-client.ts`, and `lib/wix/cart-v2-shared.ts`, attaches the customer manifest and any optional coupon or Wix Gift Card on the visitor-owned Cart V2 draft, and redirects to Wix-hosted Checkout (`POST /_api/redirects-api/v1/redirect-session` via `lib/wix/member-rest.ts`).
4. Wix invokes the signed Bookings Pricing Provider (`POST /api/wix/birthday-pricing/v1/calculate-price` and `wix-apps/sim-dream-birthday-pricing/`), which enforces server-owned ILS pricing (including eligible birthday/loyalty caps and the `pkg-promo-45` Sun–Tue 10:00–18:00 window) before payment, while `extensions.ecomValidations` (`wix-apps/sim-dream-birthday-pricing/`, backed by `POST /api/wix/ecom-validations/v1/get-violations`) enforces Birthday, Crew Club `LOYALTY`, and `pkg-promo-45` coupon non-stacking server-side.
5. Wix and its configured payment provider confirm payment and booking status. Returning to `/book/success` does not confirm a payment by itself.

Guest checkout is always permitted without creating an account. Member sign-in uses native **Wix Site Members OAuth** (PKCE via `/wix/members/callback`).

## Member purchase history

`GET /api/my-bookings` requires a verified Wix Site Members Bearer token (`requireAuthenticatedUser()` with confirmed email) and combines **Wix Bookings Reader V2** with **Wix Calendar V3** (`memberId/me`) via `lib/wix/member-bookings.ts`. `/dashboard` separates future sessions from historical bookings and renders `WixMemberSubscriptionPanel` for active Wix Pricing Plan orders. Payment receipts and statutory invoices are owned by Wix and its configured payment provider.

## Data integrity controls

- Wix Bookings enforces shared physical simulator capacity through the single `Boeing 737 Flight Simulator` resource pool required by all 10 mapped services, backed by live Bookings Reader V2 `CONFIRMED` and `PENDING` intervals (`{ 'booking.status': { $ne: 'CREATED' } }`) and the signed Bookings Pricing Provider (`off-grid-departure` rejection).
- The server recalculates all package, add-on, and birthday-discount pricing from `lib/catalog/flight-catalog.ts`; client-submitted totals are ignored.
- `maxAvailableMinutes` prevents time-extending add-ons from exceeding the actual free window.
- Member booking history (`GET /api/my-bookings`) requires authenticated Wix Member ownership with a verified email; no anonymous email lookup is exposed.

## Verification

Run the repository's checks after changing scheduling or checkout behavior:

```bash
npm run typecheck       # Verify strict TypeScript types
npm run docs:verify     # Verify SSoT docs and byte budgets
npm run test:quick      # Fast unit & integration test run with Vitest
npm run build           # Verify all 62 Next.js production routes (26 page routes + 36 route handlers: 35 APIs + /rss.xml)
npm run test:all        # Full automated quality framework (see TESTING.md)
```

The tests cover manifest calculation, reservation capacity, duration-stepped Wix availability, server-owned checkout preflight and pricing-provider enforcement, and member ownership rules.
