# Wix Capacity-Preserving Calendar Design

## Goal

Offer only Wix-bookable departures that do not needlessly strand capacity for a later real Wix-bookable session.

## Authority and scope

- Wix Time Slots V2 is the authority for a selected package's service, effective duration (`localEndDate - localStartDate`), service hours, and whether a start is bookable.
- Wix Bookings Reader V2 is the server-only authority for real appointment intervals. Its direct, authenticated read replaces the unsafe practice of reverse-engineering bookings from holes in a service's availability response. Only `CONFIRMED` appointment bookings consume capacity: Wix documents `CREATED` and `PENDING` bookings as not yet appearing in its business calendar, while `CANCELED` and `DECLINED` do not consume capacity.
- The calendar, Wix checkout preflight, and Bookings Pricing provider must use one shared capacity policy.
- This applies to appointment packages. It does not alter Wix services, business hours, buffers, payments, or existing confirmed bookings.
- The local database is never a fallback availability authority while Wix mode is enabled.
- The server reads only the booking id, service id, status, start, end, and primary resource needed to compute capacity. It never returns or logs the customer/contact portions of the Bookings Reader payload.
- The deployment holds a dedicated `WIX_BOOKINGS_READ_API_KEY` as a server secret, scoped only to the documented Bookings Reader calendar permission and the configured `WIX_SITE_ID`. It is never a `NEXT_PUBLIC_*` value. A Custom App webhook projection is deliberately deferred: the current Headless client has no documented webhook subscription path, and direct reads remove webhook delivery, ordering, replay, and backfill as correctness dependencies.

## Capacity-preserving policy

1. Query availability by **package ID**, resolving its mapped Wix service ID. Never substitute another service merely because it has the same duration.
2. In parallel, query the confirmed Wix appointment intervals for that Israel date. Validate the direct reader response and discard any record not mapped to the shared simulator resource/service set.
3. Normalize every returned Wix slot into an actual start and end interval. Reject inconsistent effective durations rather than trusting a local duration constant.
4. A raw Wix-bookable slot is a candidate, not an automatic customer-visible departure.
5. A candidate is visible only when the time remaining before and after it is either:
   - an operational boundary,
   - a closing tail expressly permitted by Wix, or
   - fillable by at least one actual Wix-bookable mapped session.
6. Fifteen minutes is the ordinary inter-session clearance. A five-minute clearance is permitted only for an actual 30- or 45-minute Wix-bookable session that the fifteen-minute rule would lose. This applies at either side of a proposed departure; it does not create a start Wix did not return.
7. The policy does not optimize or reserve a package mix. It only prevents a chosen departure from creating an unsellable orphan.
8. If either Wix availability or the authorized booking read cannot be completed, slots fail closed; no locally generated schedule is returned in Wix-authoritative mode.

## Dynamic behavior

On an empty day, the effective Wix service window and slot duration determine the offered cadence. After Wix records a confirmed booking, the next direct booking read and availability read rebuild the candidate set and re-apply the capacity-preserving rule. The rule never manufactures a start absent from Wix. It is stateless between requests: no Worker-isolate memory, local booking table, or delayed webhook projection can make a stale interval authoritative.

## Example

For a Wix-observed free window of `12:15–16:00`, a 60-minute departure at `12:45` is excluded when its 30-minute leading fragment cannot accommodate an actual Wix-bookable session with the required clearance. The rule does not choose what replaces it; it preserves the customer's future ability to select a valid service.

## Required verification

- Unit fixtures cover a direct Wix booking interval, zero-buffer Wix slots, service-specific hours, 15-minute default clearance, and the 5-minute 30/45 exception.
- Reader tests prove Israel DST day bounds, cursor paging, `CONFIRMED`-only interval projection, mapped-service filtering, and that no contact field reaches capacity code or a response.
- Route tests prove package-specific service selection and fail-closed Wix reads.
- Provider and checkout tests prove the same departure set as the calendar.
- A staging read compares the selected-package calendar response with Wix Time Slots V2. A completed staging booking is outside this change unless explicitly authorized.
