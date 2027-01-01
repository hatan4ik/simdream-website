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
| Shared calendar picker | `components/scheduler/BookingCalendarPicker.tsx` | Shared week/month calendar picker consumed by both booking interfaces (`BookingPeriodPager`, `mode="week" \| "month"`) |
| One-page storefront | `components/scheduler/AmazonFlightStorefront.tsx` (with `StorefrontPackagesSection.tsx` wrapping shared `PackageSelectorStrip.tsx` `#1014`, `StorefrontDepartureSection.tsx`, `StorefrontAddonsSection.tsx`, `StorefrontAddonCatalogGrid.tsx` `#1022`, `StorefrontBuyBox.tsx`, shared `useStickyBarOffset` `#1027`) | Default week view, optional month grid, localized slots and recovery copy |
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
| `components/scheduler/AmazonFlightStorefront.tsx` | Localized one-page booking storefront orchestrator (`StorefrontPackagesSection.tsx` → `PackageSelectorStrip.tsx`, `StorefrontDepartureSection.tsx`, `StorefrontAddonsSection.tsx`, `StorefrontAddonCatalogGrid.tsx` `#1022`, `StorefrontBuyBox.tsx`, shared `useStickyBarOffset` `#1027`) |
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

Current suite baseline on `main` (`b5391fdb`, `#1060`; `v1.141.0` live on Staging, `1144769d`, Run `53077487081`): **78** Vitest `*.test.ts` files (`69` unit + `5` integration + `3` security + `1` reliability; `#1006` PDF suite, `#1021` merged wave micro-files, `#1039`/`#1043`/`#1045`/`#1053` `gift-cert-email-assets-and-origin.test.ts`, `#1056` `accessibility-menu.test.ts`, `#1057`/`#1060` Wave 2 audit & coverage gaps; `2,729` tests) and **26** Playwright `*.spec.ts` files (`13` e2e + `4` a11y + `5` usability + `2` security-web + `2` resilience; `0` `waitForTimeout`; `tests/` totals `146` `.ts/.tsx` files / `49,428` L; `tests/visual/` PNG baselines & dead `a11y-baseline.json` were retired in Phase 2 / `#805`; see [`docs/adr/0002-repo-slimming-single-source-of-truth.md`](../adr/0002-repo-slimming-single-source-of-truth.md)).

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
