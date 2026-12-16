# Localized Booking Calendar — Implementation Handoff

**Status:** Implemented and verified on 2026-10-27  
**Scope:** `/book` calendar presentation in the Amazon-style storefront and the guided booking wizard.

## Outcome

The booking calendar is no longer English-first or limited to a 14-day ribbon:

- **Week view is the default** in both booking interfaces.
- A full **Month view** remains available as an optional alternative.
- Every supported language has localized calendar presentation:
  - Hebrew (`he-IL`), RTL
  - English (`en-GB`), LTR
  - Russian (`ru-RU`), LTR
  - French (`fr-FR`), LTR
  - Arabic (`ar-IL`), RTL
  - Spanish (`es-ES`), LTR
  - German (`de-DE`), LTR
- Weeks begin on **Sunday** for Hebrew, Arabic, and English; **Monday** for Russian, French, Spanish, and German.
- Month names, weekday labels, date order, and day numerals are rendered through `Intl`, not English lookup tables.
- RTL navigation arrows flip visually, while aviation telemetry such as slot times remains explicitly LTR.

## Customer Experience

1. A visitor arrives on `/book` and sees the current **week** by default.
2. They can choose **Month** for a full grid centered on the selected date.
3. Previous/next controls expose dates beyond the current grid in either presentation.
4. Selecting any date preserves the existing availability, package-selection, zero-slots recovery, and checkout behavior.
5. If no compatible slot exists, the localized recovery flow still offers the next day and compatible package durations.

The change is present in both supported booking experiences:

| Interface | Component | Calendar behavior |
| --- | --- | --- |
| Shared calendar picker | `components/scheduler/BookingCalendarPicker.tsx` | Shared week/month calendar picker consumed by both booking interfaces (`BookingWeekPager` + `BookingMonthPager`) |
| One-page storefront | `components/scheduler/AmazonFlightStorefront.tsx` (with split sections `StorefrontPackagesSection.tsx`, `StorefrontDepartureSection.tsx`, `StorefrontAddonsSection.tsx`, `StorefrontBuyBox.tsx`) | Default week view, optional month grid, localized slots and recovery copy |
| Guided wizard | `components/scheduler/KantorovichCalendarScheduler.tsx` | Default week view, optional month grid, localized date selection |

## Engineering Design

### Shared presentation layer

`lib/i18n/calendar-presentation.ts` is the single calendar-presentation module. It provides:

- Locale mapping and cultural week-start configuration.
- Locale-formatted month, date, weekday, and day-number helpers.
- A seven-day week generator for the default Week view (with optional Month view).
- A stable 42-cell, six-row month grid including selectable adjacent-month dates.
- ISO `YYYY-MM-DD` values as the internal selection identity.

The UI consumes presentation values only. It does **not** calculate slot availability, package capacity, price, flight duration, or reservation buffers.

### Scheduling and checkout integrity

The existing scheduling and payment boundaries remain unchanged:

- `/api/slots` and the Kantorovich tiled-interval engine remain authoritative for availability.
- The selected date remains an ISO date across package selection, add-ons, checkout, and confirmation flows.
- Flight time ranges are rendered inside `bdi dir="ltr"` where required, preventing RTL bidi reordering.
- Customer-facing localization does not alter server-authoritative pricing or duration calculation.

### Testability without English coupling

Calendar controls expose neutral attributes:

- `data-calendar-date="YYYY-MM-DD"`
- `data-calendar-previous-month` / `data-calendar-next-month` (`components/scheduler/BookingPeriodPager.tsx`)
- `data-calendar-previous-week` / `data-calendar-next-week` (`components/scheduler/BookingPeriodPager.tsx`)
- `data-calendar-today` (shown whenever the view has moved away from today)
- `data-calendar-horizon-note` (shown at the one-year booking horizon enforced by `maxBookableDate()` in `lib/scheduler/booking-horizon.ts`)

Browser tests use those ISO identifiers rather than English accessible names. This allows Hebrew and Arabic to use correctly localized accessible names while retaining deterministic test selection, including a date in the next month.

## Primary Files

| File | Responsibility |
| --- | --- |
| `lib/i18n/calendar-presentation.ts` | Shared locale, grid, week, and date-formatting logic |
| `components/scheduler/BookingCalendarPicker.tsx` | Shared localized week/month calendar picker (`BookingPeriodPager.tsx`) |
| `components/scheduler/AmazonFlightStorefront.tsx` | Localized one-page booking storefront orchestrator (backed by `StorefrontPackagesSection.tsx`, `StorefrontDepartureSection.tsx`, `StorefrontAddonsSection.tsx`, `StorefrontBuyBox.tsx`) |
| `components/scheduler/KantorovichCalendarScheduler.tsx` | Localized guided-wizard calendar |
| `tests/unit/scheduler-policies.test.ts` | Locale week-start, 42-cell grid, Hebrew/Arabic script coverage, booking horizon & zero-waste completeness |
| `tests/usability/i18n.spec.ts` | RTL telemetry isolation in both calendar experiences |
| `tests/a11y/keyboard.spec.ts` | Keyboard date selection and booking journey coverage |
| `tests/usability/support/booking.ts` | Locale-neutral booking calendar selectors |

## Verification

Original implementation snapshot (2026-10-27):

| Check | Original 2026-10-27 Result |
| --- | --- |
| `npm run test:quick` | Passed: 1,355 tests, 0 failures |
| `npm run test:all` | Passed all stages |
| Chromium E2E | 87 tests passed, 7 expected skips |
| Accessibility, usability, browser security, resilience | 494 tests passed |
| Visual regression *(retired in Phase 2)* | 22 tests passed |
| Load smoke | Passed for home, booking, packages API, and slots API |
| `git diff --check` | Passed |

Current suite baseline on `main` (`0dae6f27`, post-`v1.78.1` + Wave-5 Test Consolidation PRs `#649`/`#650`/`#652`/`#661`/`#662`/`#676`/`#687`/`#702`): **97** Vitest `*.test.ts` files (`85` unit + `8` integration + `3` security + `1` reliability; **`2,641` tests**, `~21.1s` local, `94.31%` lines / `84.80%` branches — incl. regression coverage across `scheduler-policies.test.ts` backed by `countOrphanGapMinutes` in `tests/unit/_support/scheduler.ts`, `wix-ground-school.test.ts`, `refund-lookup.test.ts`, `static-json-loader.test.ts`, `mobile-booking-ux-consent.test.ts`, `wix-gift-cards.test.ts`, `validation.test.ts`, `crew-club-ui-contracts.test.ts`, `worker-bundle-rules.test.ts`, `home-hero-spotlight.test.ts`, `blog-ssr-and-seo.test.ts`, `booking-ui-and-selection.test.ts`, `wix-loyalty-settlement.test.ts`, `wix-loyalty.test.ts`, `promo-traceability-ledger.test.ts`, `experience-routes.test.ts`, `wix-cli-app-parity.test.ts`, `wix-cli-app-handlers.test.ts`, `public-inquiries.test.ts`, and `repo-hygiene.test.ts`) and **26** Playwright `*.spec.ts` files (`14` e2e + `4` a11y + `4` usability + `2` security-web + `2` resilience; `0` `waitForTimeout`; `tests/visual/` PNG baselines were retired in Phase 2; see [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](../adr/0002-repo-slimming-single-source-of-truth.md)).

## Developer Workflow

```bash
npm run test:build
npm run test:quick
npm run test:all
```

For a focused local review:

```bash
npx vitest run tests/unit/scheduler-policies.test.ts
npx playwright test tests/usability/i18n.spec.ts --project=usability --grep 'LTR isolation'
npx playwright test tests/a11y/keyboard.spec.ts --project=a11y
```

## Acceptance Checklist

- [x] Week view is the default in both booking interfaces.
- [x] Month remains an optional full-grid view.
- [x] Hebrew, English, Russian, French, Arabic, Spanish, and German render their own calendar presentation.
- [x] Arabic and Hebrew render RTL navigation correctly.
- [x] Flight times remain LTR and readable in RTL interfaces.
- [x] Dates outside the visible month remain reachable through month navigation.
- [x] Calendar presentation does not change availability, scheduling, pricing, or checkout authority.
- [x] Keyboard, i18n, resilience, and full quality suites pass.
