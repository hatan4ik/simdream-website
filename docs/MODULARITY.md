# Modularity

Sim Dream is built from **modules**, so one concern can be fixed, reviewed and tested without opening a
monolith. This page is the convention, the reference implementation (`/book`) and the plan for every file
that is still too big. The convention is enforced by `tests/unit/module-size.test.ts`.

## The module convention

A feature is a **folder module** with one public entry.

| Part | Where | Rules |
| --- | --- | --- |
| UI | `components/<feature>/` | One component per file, named after the file. Small, typed props. No data fetching inside leaf components. |
| Page state | `components/<feature>/hooks/` | One React hook per concern (`use-<thing>.ts`). A hook may use React and the browser; it holds state and effects, not business rules. |
| Rules and adapters | `lib/<feature>/` | Pure logic (rules, calculations, validation) with no React and no I/O, plus thin I/O adapters (a `fetch`, a Wix call) that take plain arguments. Unit-testable in Node. |
| Copy | the module's own copy file | A `Record<SupportedLanguage, ...>` with all seven languages, resolved with `copy[language] \|\| copy.en` (pattern: `lib/data/subscription-page-copy.ts`). Existing modules still read `t.<area>` from `lib/i18n/translations.ts`; new modules do not add keys there. |
| Public entry | `index.ts` in each folder | Everything another module may use is re-exported here. Import `@/components/booking`, never `@/components/booking/AddonCard`. No reaching into a sibling's internals. |
| Types | next to the code that owns them | Prop groups are the hook return types (`ReturnType<typeof useX>`), so they cannot drift. |
| Tests | `tests/unit` for rules and adapters, `tests/integration` for routes, a Playwright spec for UI | A module's behaviour is pinned by tests, not by a reader's care. |
| Size | about 400 lines per file | Enforced: see [the ratchet](#the-size-ratchet). A page file is an orchestrator (under about 250 lines). |

Rules that apply to every module and are easy to break while splitting:

1. **Move, do not rewrite.** A split changes structure, never behaviour: same markup, classes, ids, `data-*`
   test hooks, copy and effect order. Prove it with the existing Playwright, accessibility and visual suites.
2. **Seams are props.** If a feature will plug into a module, give the module an optional prop for it
   (`extraFields`, `agreements`, `extraDiscountLines`) and document it on the prop. Do not make the next
   change edit the middle of a component.
3. **Hooks in dependency order.** An orchestrator calls its hooks top to bottom, each consuming the previous
   ones' results. When two concerns need each other, break the cycle with a plain value (for example the
   voucher-free subtotal) rather than a shared mutable object.
4. **Coverage lives in `lib/`.** `vitest.config.ts` measures `lib/**/*.ts` with ratcheted thresholds
   (`lib/booking/**` at 98/97/88/96). Pure logic and adapters go under `lib/<feature>/` with tests; React
   hooks (`.ts` under `components/`) are outside that glob and are covered by the Playwright journeys.
5. **Genesis.** `npm run docs:verify` requires every `lib/**` file name and every `components/**/*.tsx` name to
   appear in `GENESIS.md`, and a fresh source fingerprint. Adding files means adding them there and stamping
   (`npm run docs:genesis:stamp`) after review.
6. **Bundle.** The Wix worker bundle has a 14 MiB budget (`scripts/prepare-wix-worker.mjs`, never raised). The server
   renders Hebrew only, so non-Hebrew copy is client-only: put it in a `*Intl` module and import it only through
   `dynamic(() => import(...), { ssr: false })`; a plain dynamic `import()` in a client component is still bundled for the
   server. Details, measurements and the guard test: [`docs/modules/wix-bundle-diet.md`](modules/wix-bundle-diet.md).

### Splitting a file: the recipe

1. Read the file's tests first (`grep -rl "<name>" tests`), list the `data-*` hooks and roles they use.
2. Extract in this order, running `npm run typecheck` after each step: copy and constants, pure functions
   (with a unit test each), hooks, then leaf components. Leave the original file as the orchestrator.
3. Keep exports stable (barrel the old path if other files import it) so the diff stays mechanical.
4. Run the targeted Playwright specs and the visual project for the page. A visual diff means the split is
   not a pure move.
5. Lower the file's entry in `SIZE_ALLOWLIST`, or delete it once it is at or under 400 lines.

## Reference implementation: `/book`

`app/(public)/book/page.tsx` was 1,710 lines holding URL parsing, package rules, availability fetching, the
voucher and Wix cart logic, checkout, and the markup of three steps. It is now a 228-line orchestrator over:

```
app/(public)/book/page.tsx            orchestrator: wiring only (hooks in dependency order, then steps)
components/booking/                   UI, one component per file, public entry index.ts
  BookingViewSwitcher  RouteIntentBanner  BookingErrorAlert  BookingAccountNotice  WixSubscriptionBanner
  BookingStepper       DateSlotStep       AddonsStep (AddonCard)   PromoBanner  SlotAdjustmentBanner
  PilotManifestStep    PilotManifestForm  OrderSummary  VoucherRedeem  StorefrontVoucherBox  CheckoutSubmit
  BirthdayBanner  BirthdayDiscountLine  BirthdayField  BirthdayStatus  booking-extra-slots  pilot-field-styles
  ConsentAgreement  ConsentBlock  ConsentRulesLabel  MediaReleaseDisclosure  MediaReleaseLoaderIntl
  BookingStorefrontView (adapter for AmazonFlightStorefront)   BookingLoadingFallback
  ServerIsraelToday (the server's Israel date for the first HTML, provided by app/(public)/book/layout.tsx)
components/booking/hooks/             page state, one hook per concern
  use-booking-url-intent  use-booking-selection  use-pilot-details  use-booking-schedule  use-booking-step
  use-wix-checkout-draft  use-booking-voucher    use-booking-manifest  use-booking-checkout  use-addon-controls
  use-booking-birthday    use-booking-consent    use-booking-extras    use-booking-pricing
lib/booking/client/                   pure rules and adapters, unit-tested, public entry index.ts
  url-intent  booking-steps  slot-selection  slots-api  addon-selection  checkout-mode  checkout-request
  wix-checkout-draft  wix-checkout-cart  wix-birthday-claim  wix-consent-note  birthday-field
  booking-format  consent-state  extras-copy  upgrade-promo-copy  submit-wix-subscription
```

Hook dependency order (each hook consumes the ones above it): `url-intent` -> `selection` -> `pilot` ->
`schedule` -> `step` -> checkout mode (pure) -> `wix-checkout-draft` -> `voucher` -> `manifest` -> `checkout` ->
`addon-controls`. Tests: `tests/unit/booking-flow-client.test.ts` (rules), `tests/unit/booking-flow-adapters.test.ts`
(adapters with mocked network), `tests/e2e/booking-*.spec.ts` (journeys). Handoff and extension seams:
[`docs/modules/modular-booking.md`](modules/modular-booking.md).

## The size ratchet

`tests/unit/module-size.test.ts` measures every `.ts` and `.tsx` file under `app/`, `components/` and `lib/`:

- a file over **400 lines** fails the test unless it is listed as **data** (`DATA_FILES`: pure catalogues and
  per-language copy, exempt) or in **`SIZE_ALLOWLIST`**;
- an allowlisted file fails the test when it **grows** past its recorded line count;
- an allowlisted file that is now at or under 400 lines fails the test until its entry is **deleted**, so the
  list can only shrink;
- new files are never added to the allowlist, and the `/book` page and its modules are asserted to stay in budget.

If your change makes an allowlisted file longer, move the new code into a module instead of raising the number.
When you shrink one, lower its number in the same change.

## Inventory: every file over 400 lines

Measured with `wc -l` on `app/`, `components/` and `lib/` (`.ts`, `.tsx`) on `v1.46.0` (`f224fb0`), reconciled with
`DATA_FILES` and `SIZE_ALLOWLIST` in `tests/unit/module-size.test.ts`. Risk is the chance that a split changes
behaviour or collides with other work; priority is the suggested order (P1 first). "Copy-out" means moving a
per-language dictionary into a dedicated copy file, which is mechanical and low risk.

### Data (exempt, listed in `DATA_FILES`)

| File | Lines | Why it is data |
| --- | ---: | --- |
| `lib/i18n/translations.ts` | 4,515 | Seven-language UI dictionary (split to per-locale JSON under `public/data/i18n/*.json` for client loading). |
| `lib/i18n/de.ts` | 761 | German UI translation dictionary. |
| `lib/data/experience-routes.ts` | 2,441 | World Trio and adventure catalogue with seven-language copy; two small helpers at the end. |
| `lib/data/subscription-page-copy.ts` | 1,218 | Seven-language copy of the `/subscriptions` page. |
| `lib/data/subscription-passes.ts` | 822 | Flight-track catalogue and its seven-language copy; four small helpers at the end. |
| `components/about/about-copy.ts` | 619 | Seven-language copy of `AboutExperienceView`. |
| `components/pro/pro-copy.ts` | 843 | Seven-language copy of `ProSessionsView`. |

### Code (in `SIZE_ALLOWLIST`)

| File | Lines (cap) | Proposed split | Risk | Priority |
| --- | ---: | --- | --- | --- |
| `components/scheduler/AmazonFlightStorefront.tsx` | 1,455 (1,500) | The other half of `/book` and a source of duplicated pilot/voucher markup. Extract `StorefrontCalendarPanel` (calendar and departure slots), `StorefrontPackageCards`, `StorefrontAddonMarketplace` (filter pills and combos), `StorefrontBuyBox` (header, itemized cart, express pilot form, promo, notes, buy button), and derived-data hooks; reuse `PilotManifestForm` and `VoucherRedeem` from `components/booking`. Target: an orchestrator under 300 lines. | High: largest file, desktop e2e, a11y and visual suites hit it, many `data-*` hooks. | P1 (the next booking features must also land here) |
| `components/scheduler/KantorovichCalendarScheduler.tsx` | 458 (460) | Already shrunk from 941 lines (`PackageInclusionsDialog` and copy extracted). Remaining split: `DurationPicker`, `WeekRibbon`, `MonthGrid`, `DepartureGrid`, and `ZeroSlotsRecovery` shared with the storefront through `components/scheduler/shared` (AGENTS.md section 4.4). | High: scheduling invariants (never hide durations, zero-slots recovery, open slots only), horizon and zero-slot e2e specs. | P1 (do together with the storefront) |
| `app/(public)/vouchers/page.tsx` | 869 (898) | Hook `use-gift-purchase` (pure Wix Gift Cards purchase and balance check). Components: `GiftFormatSwitcher`, `CertificateTierPicker`, `CertificatePreview`, `GiftCardPreview`, `DeliveryDetailsForm`, `OccasionTemplates`, `BalanceCheckDrawer`, `PostCheckoutBanner`. Pure helpers (amount formatting, presets) to `lib/vouchers/`. | Medium: pure Wix Gift Cards checkout and printable previews; `gift-vouchers`, `gift-card-flow`, `gift-card-preview` specs and visual baselines. | P2 |
| `app/(public)/contact/page.tsx` | 696 (918) | Preset localizations are extracted (`lib/contact/preset-localizations.ts`); remaining split: `CONTACT_COPY` to `lib/data/contact-copy.ts`, `RouteCalculator` + hook, `InquiryForm` + `use-inquiry-form`, `FacilityRulesRibbon`, `FacilityCards`, `MapEmbed`. | Medium: route calculator logic, form submit, `contact.spec.ts` and i18n suites. | P2 |
| `components/pro/ProSessionsView.tsx` | 477 (481) | `PRO_COPY` is already extracted to `components/pro/pro-copy.ts`. Remaining split: one component per section (`ProHero`, `ProWhyPillars`, `ProSessionDepth`, `ProSpecsDrawer`, `ProTracks`, `ProBridge`). | Low: static presentation. `/pro` must keep the specs inside the disclosure drawer (AGENTS.md section 2) and its three tier links. | P2 (77 lines over) |
| `lib/scheduler/kantorovich-engine.ts` | 749 (750) | Keep `kantorovich-engine.ts` as a barrel so imports are unchanged. Split into `operating-window.ts`, `pricing.ts`, `slot-generation.ts`, and `efficiency.ts`. | High: core scheduling invariants (KANTOROVICH_SCHEDULER_SPEC.md), property tests, `lib/scheduler/**` coverage thresholds. Pure moves only. | P3 (pure and well tested, nothing forces it) |
| `lib/wix/backend-blueprint.ts` | 698 (732) | Split into `blueprint-specs.ts`, `provision-plan.ts`, `provision-safety.ts`, and `provision-payloads.ts`; barrel keeps the old path. | Low: pure, covered by `wix-backend-blueprint.test.ts`. The staging-site guard must stay intact. | P3 |
| `lib/wix/booking-checkout-client.ts` | 458 (482) | Cart V2 transport already moved to `lib/wix/cart-v2-shared.ts`; remaining split: `wix-cart-price.ts` (Wix price interpretation) and `wix-booking-time.ts` (DST-safe time conversion); barrel keeps the old path. | Low: pure and covered by `wix-booking-checkout-client.test.ts`. | P3 (58 lines over) |
| `app/(public)/subscriptions/page.tsx` | 490 (492) | One component per section (hero, tracks grid, flight deck, billing FAQ with its `FaqPageJsonLd`), plus a hook for the Wix member and checkout state. | Low-medium: the FAQ must keep matching its JSON-LD (AGENTS.md section 8). | P3 |

Suggested order: P1 together (the two scheduler views share logic and the next booking features must be added to
both), then the P2 wins (`ProSessionsView.tsx`, `contact/page.tsx`, `vouchers/page.tsx`), then P3 when the area is
otherwise quiet. (Previously allowlisted files `AboutExperienceView.tsx`, `auth-context.tsx`, `RulesContentView.tsx`,
`LiveMetarBar.tsx`, and `experiences/page.tsx` were split to ≤400 lines and removed from `SIZE_ALLOWLIST`; retired
`lib/db/seed-data.ts`, `lib/db/store.ts`, and `app/admin/page.tsx` were deleted in PR #437.)
