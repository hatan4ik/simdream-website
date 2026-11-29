# Wix Capacity-Preserving Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Wix-backed departures package-specific, capacity-preserving, and identical across calendar, checkout, and pricing.

**Architecture:** A server-only Wix Bookings Reader V2 direct read projects real confirmed appointment intervals for one Israel date; it is paired with a package-keyed Time Slots V2 availability matrix. A pure policy filters only raw Wix candidates that strand capacity; the API, checkout resolver, and pricing provider consume that shared result. This replaces availability-hole reconstruction. A webhook projection is not in this implementation because the current Headless client has no documented subscription path; the direct reader is the Wix source of truth per decision.

**Tech Stack:** Next.js 16 route handlers, TypeScript, Vitest, Wix Time Slots V2.

**Spec:** `docs/superpowers/specs/2026-11-29-wix-capacity-preserving-calendar-design.md`

## Global Constraints

- Wix is the availability and effective-duration authority.
- The Booking Reader direct read is the confirmed-interval authority; its dedicated, server-only API key is a deployment prerequisite.
- Never create, change, or cancel a Wix booking during automated verification.
- Default inter-session clearance is 15 minutes; 5 minutes is only a 30/45-minute preservation exception.
- No new dependency; keep Worker-reachable code Web-standard.
- Run `npm run test:quick`, `npm run docs:verify`, and `npm run wix:build` before handoff.

---

### Task 1: Read real confirmed Wix booking intervals server-side

**Files:**
- Create: `lib/wix/bookings-reader.ts`
- Create: `tests/unit/wix-bookings-reader.test.ts`
- Modify: `.env.example`

**Interfaces:**
- `listConfirmedWixBookingIntervals(date)` posts to the documented Bookings Reader V2 `QueryExtendedBookings` endpoint with `Authorization: WIX_BOOKINGS_READ_API_KEY` and `wix-site-id`.
- It converts the Israel local day to UTC bounds, follows every cursor page, validates the response, keeps only mapped appointment services with a `CONFIRMED` status, and returns an internal minimal projection with no contact data.

- [ ] Write a failing reader test for a summer-DST date and an Israel winter date; assert its UTC filter, authorization headers, pagination, confirmation-only filtering, and PII-free projection.
- [ ] Implement the server-only reader using a dedicated `WIX_BOOKINGS_READ_API_KEY`, never `WIX_ADMIN_API_KEY`, and fail safely when the read key or site id is absent.
- [ ] Run the reader unit test and confirm a real Bookings Reader payload has no route to browser output or logging.

### Task 2: Define and prove the pure Wix capacity policy

**Files:**
- Create: `lib/wix/capacity-preserving-availability.ts`
- Create: `tests/unit/wix-capacity-preserving-availability.test.ts`

**Interfaces:**
- Produces `normalizeWixAvailability()` and `filterCapacityPreservingStarts()`.
- Consumes normalized package-keyed Wix slots and returns only starts present in the selected package's raw Wix slots.

- [ ] Write fixtures with a zero-buffer `12:15–16:00` free window and assert that a 60-minute `12:45` candidate is excluded while a capacity-preserving candidate remains.
- [ ] Run the test and observe failure because the policy module does not exist.
- [ ] Implement normalized interval parsing, default 15-minute clearance, and the 5-minute exception restricted to a raw Wix-bookable 30/45-minute filler.
- [ ] Run the new test and the existing Wix availability unit tests.

### Task 3: Query Wix by package, not duration

**Files:**
- Modify: `lib/wix/availability-adapter.ts`
- Delete: `lib/wix/wix-blocked-bookings.ts`
- Modify: `app/api/slots/route.ts`
- Modify: `components/booking/hooks/use-booking-schedule.ts`
- Test: `tests/unit/slots-route-wix-concurrency.test.ts`

**Interfaces:**
- Route accepts a validated `packageId` and resolves `wixServiceIdFor(packageId)`.
- The hook sends the selected package ID whenever it fetches slots.
- The availability adapter reads the selected service's raw Time Slots plus all mapped filler-service slots and the confirmed interval projection in parallel. It never rebuilds a booking from availability gaps.

- [ ] Add a failing route test proving Fear of Flight requests its mapped Fear service, not the Captain 60 service.
- [ ] Implement package-specific availability loading and remove duration-only service substitution from the Wix calendar path.
- [ ] Run the route and hook contract tests.

### Task 4: Share the offered set with checkout and pricing

**Files:**
- Modify: `lib/wix/booking-checkout.ts`
- Modify: `lib/wix/booking-grid-policy.ts`
- Test: `tests/unit/wix-provider-dynamic-starts.test.ts`
- Test: `tests/unit/wix-booking-checkout-client.test.ts`

**Interfaces:**
- Checkout and provider call the same package-specific capacity policy as `/api/slots`.
- A start absent from the shared offered set fails with the existing unavailable/off-grid result.

- [ ] Write a failing test that compares the calendar, provider, and checkout offered starts for a zero-buffer fixture.
- [ ] Replace separate grid construction with the shared policy.
- [ ] Run the affected unit and integration suites.

### Task 5: Record the contract and verify the Worker

**Files:**
- Modify: `AGENTS.md`
- Modify: `GENESIS.md`
- Modify: `KANTOROVICH_SCHEDULER_SPEC.md`
- Modify: `docs/modules/wix-adapter.md`
- Modify: `docs/DECISIONS.md`
- Modify: `docs/PROJECT_STATE.md`
- Modify: `TESTING.md`

- [ ] Replace the 15-minute hole-to-booking documentation with the direct Booking Reader and capacity-preserving contract.
- [ ] Document the Wix Dashboard/API-key deployment prerequisite and the deliberately deferred Custom App/webhook projection.
- [ ] Record remaining staging proof: a separately authorized confirmed booking and GUI refresh.
- [ ] Run `npm run test:quick`, `npm run docs:verify`, and `npm run wix:build` with npm 12.
