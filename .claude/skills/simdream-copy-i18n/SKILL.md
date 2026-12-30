---
name: simdream-copy-i18n
description: >-
  Write, edit, proofread, localize, or humanize SimDream customer-facing copy
  and repo docs across all 7 locales (he, en, ru, fr, ar, es, de) with native
  Boeing 737 MAX & FAA/ICAO aviation accuracy, anti-calque localization,
  route-gated voice registers, RTL/Bidi isolation, fact-locking, mechanical
  proofreading & 2017 ktiv male guardrails, anti-AI-slop rules, and SimDream's
  true TS-to-JSON i18n build pipeline. Use whenever updating, auditing, or
  proofreading translations, marketing copy, ground school syllabi, booking
  instructions, legal text, docs, or localized components.
---

# SimDream 7-Language Copy, Semantics & Humanization Hub

`AGENTS.md` is the master contract. Load **only** the reference sheet(s) matching the route and locale you are editing so context stays lean.

## 1. Progressive-Disclosure Router (Load Only What Fits Your Task)

| Task / Route / Locale | Load Reference |
| :--- | :--- |
| Facts, prices, durations, policies, personas, forbidden claims | `references/brand-context.md` |
| Multi-pass polish, Cross-Locale Parity Matrix & Anti-Bargain-Bin Prestige check | `references/editing-sweeps.md` |
| Mechanical proofreading, EN/HE contextual spelling, 2017 *ktiv male*, casing & protected tokens | `references/proofreading-checklist.md` |
| Native aviation & cross-locale localization, FAA/ICAO handbook terminology, anti-calque & anti-AI-slop | `references/native-aviation-localization.md` |
| **Hebrew (`he`)** marketing, gift, home, Fear of Flying, offers, loyalty | `references/hebrew-marketing.md` |
| **Hebrew (`he`)** operational: `/pro`, `/book`, `/ground-school`, `/rules`, `/privacy-policy`, UI errors | `references/hebrew-operational-ste.md` |
| **English (`en`)** humanization & register | `references/locales/en.md` |
| **Russian (`ru`)** humanization, register & aviation terms | `references/locales/ru.md` |
| **French (`fr`)** humanization & register | `references/locales/fr.md` |
| **Arabic (`ar`)** humanization, RTL/Bidi & Latin digits (`ar-u-nu-latn`) | `references/locales/ar.md` |
| **Spanish (`es`)** humanization & register | `references/locales/es.md` |
| **German (`de`)** humanization & register | `references/locales/de.md` |

> **Hard separation:** Never apply `hebrew-operational-ste.md` to marketing/gift pages, and never let marketing hype bleed into `/pro`, `/book`, `/rules`, or error copy.

## 2. True Source-of-Truth Pipeline (Never Hand-Edit Generated JSON)

- **Main dictionary**: edit `lib/i18n/translations.ts` (`en`, `he`, `ru`, `fr`, `ar`, `es`) and `lib/i18n/de.ts` (`de`), then regenerate static bundles:
  ```bash
  npx tsx scripts/generate-i18n-bundles.ts
  ```
- **NEVER hand-edit `public/data/i18n/**/*.json`** — both SSR (`lib/i18n/server-locale.ts`, `lib/i18n/server-namespace.ts` via `lib/data/static-json-loader.ts`) and client locale switches load generated JSON bundles from `public/data/i18n/`. Hand-editing JSON causes source-to-bundle drift and fails `tests/unit/i18n-audit.test.ts` and `tests/unit/worker-bundle-rules.test.ts`. Always edit the TypeScript sources and run `npm run i18n:generate` (`npx tsx scripts/generate-i18n-bundles.ts`).
- **Scoped 7-locale modules**: check whether copy lives in a feature module rather than `translations.ts` (`lib/ground-school/*`, `lib/data/subscription-passes.ts`, `lib/data/subscription-page-copy.ts`, `lib/data/experience-routes.ts`, `lib/offers/copy/*`, `lib/discounts/birthday/copy.ts`, `lib/legal/content/*`, `lib/refund/copy/*`, `lib/contact/preset-localizations.ts`, `lib/i18n/{booking-blueprint-copy,calendar-presentation,wix-subscription-booking-copy}.ts`, `lib/scheduler/package-selector-copy.ts`, `lib/seo/locales/*`, `lib/seo/page-faqs/*`, `lib/workshops/tiers.ts`, `components/**/*copy*.ts`).
- **Fact-Lock Gate**: never invent or retype prices, durations, percentages, operating hours, or phone numbers from memory. Read `references/brand-context.md` and verify live values in `lib/catalog/flight-catalog.ts`, `lib/data/subscription-passes.ts`, `lib/catalog/gift-card-designs.ts`, `lib/config/facility-info.ts`, `lib/discounts/birthday/constants.ts`, and `lib/legal/policy-constants.ts`.
- **Parity & placeholder guard**: preserve every `{placeholder}` token verbatim and keep all 7 locales (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`) in lockstep (`LocalizedRecord<T>`). Never renumber `/rules` chapters (`1–24`, `2026.12.2 Rev2`).
- **Cross-Locale Parity Matrix & Anti-Bargain-Bin Prestige (`references/editing-sweeps.md` Passes 6–7)**: verify across all 7 locales: Prices, Guest Seats, Briefing inclusion under `/rules` Cl. 1.4 (never "pure / net / נטו / чистого flight time"), Min Age `10+`, Arrival `5` min under Cl. 3.5, Hours (`Sun–Thu 10:00–22:00 · Fri 09:00–17:00 · Sat 19:00–23:00`), Entity Name (zero Hebrew `ח.פ.` on non-`he` pages), Singular/Plural grammar, and pure-script SEO `<title>` tags. Never use `"Discounted Promotion"`, `"tariff"`, `"Named flight vouchers"` calques, or raw `+` signs in prose/bullets.

## 3. Canonical 7-Locale Boeing 737 MAX Glossary

Keep international ICAO/Boeing abbreviations in uppercase Latin (`737 MAX`, `LEAP-1B`, `LLBG`, `VHHX`, `VQPR`, `LOWI`, `ILS`, `RNAV`, `METAR`, `VFR`, `IFR`, `QRH`, `CRM`, `SOP`, `FMC`, `CDU`) in every locale. Never machine-translate "Captain's seat" as "driver's seat".

| Concept | `he` | `en` | `ru` | `fr` | `ar` | `es` | `de` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Left / Captain's seat | `מושב הקברניט` | `Captain's seat` | `кресло командира (КВС)` | `siège du commandant` | `مقعد القبطان` | `asiento del comandante` | `Kapitänssitz` |
| Instructor / FO | `טייס ומדריך מנוסה` (`טייס מורשה (PPL/CPL/ATPL)` in legal/FAQ) | `experienced pilot instructor / First Officer` | `опытный пилот-инструктор / второй пилот` | `pilote instructeur breveté` | `طيار مدرب مرخص / ضابط أول` | `piloto instructor con licencia` | `lizenzierter Pilot / Fluglehrer` |
| Cockpit jumpseat | `מושב משקיף בתא הטייס` | `cockpit jumpseat` | `кресло наблюдателя в кабине` | `siège observateur (jumpseat)` | `مقعد المراقب في القمرة` | `asiento de observador (jumpseat)` | `Cockpit-Jumpseat` |
| Cold & Dark startup | `התנעה קרה (Cold & Dark)` | `Cold & Dark startup` | `запуск из Cold & Dark` | `démarrage Cold & Dark` | `تشغيل Cold & Dark` | `arranque Cold & Dark` | `Cold & Dark-Start` |
| Raw Data flight | `טיסה ידנית (Raw Data)` | `Raw Data manual flight` | `ручное пилотирование (Raw Data)` | `vol manuel (Raw Data)` | `طيران يدوي (Raw Data)` | `vuelo manual (Raw Data)` | `Manueller Flug (Raw Data)` |

## 4. Bidirectional (RTL / LTR) & Numerals (`he`, `ar`)

- Wrap mixed Latin/numeric aviation designations, times, prices, and phone numbers in `<bdi dir="ltr">` (`737 MAX`, `LLBG`, `ILS`, `10:00–18:00`, `₪690`, `055-507-1307`).
- In Hebrew, always hyphenate prefixes attached to Latin words or digits (`ב-737 MAX`, `ב-ILS`, `ל-90 דקות` — never `ב737` or `הILS`).
- In Arabic, always use Western Latin digits (`0–9`, `ar-u-nu-latn`), never Eastern Arabic-Indic digits (`٠–٩`), for aviation telemetry, times, prices, and review counts.
- Keep directional arrows logical (mirrored per `isRTL`); never flip the brand logo.

## 5. Verification Gate (Run Before Calling Any Copy Edit Done)

1. `npm run i18n:generate` (`npx tsx scripts/generate-i18n-bundles.ts`, whenever `translations.ts`, `de.ts`, or any namespace source changed).
2. `npx vitest run tests/unit/i18n-audit.test.ts`
3. `npm run test:quick` (and `npm run docs:verify` if any file in `app/`, `components/`, `lib/`, `scripts/` changed).
