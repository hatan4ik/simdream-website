---
trigger: glob
description: SimDream 7-language copy, Boeing 737 MAX terminology, fact-lock, and TS-to-JSON i18n guardrails
globs: "lib/i18n/**, lib/data/**, lib/offers/**, lib/discounts/birthday/copy.ts, lib/legal/**, lib/refund/copy/**, lib/contact/preset-localizations.ts, lib/scheduler/package-selector-copy.ts, components/**/*copy*.ts, public/data/i18n/**/*.json"
---

<!-- Generated from .agents/rule-sources/simdream-copy-i18n.md via `npm run agents:sync`. Do not hand-edit generated rule files. -->

# SimDream 7-Language Copy & i18n Guardrail

Before editing any copy, translation, or localized string in SimDream:

1. **NEVER hand-edit `public/data/i18n/*.json`** (or `public/data/i18n/ns/**/*.json`). Those 189 files (`7` root + `182` across `26` namespaces) are generated build artifacts. Edit `lib/i18n/translations.ts` (`en`, `he`, `ru`, `fr`, `ar`, `es`), `lib/i18n/de.ts` (`de`), or the scoped namespace TypeScript source (`lib/i18n/namespace-registry.ts`) and run `npm run i18n:generate`.
2. **Load the SimDream Copy Hub:** Read `.agents/skills/simdream-copy-i18n/SKILL.md`, then load **only** the `references/` sheet(s) matching the route and locale (`brand-context.md`, `hebrew-marketing.md` vs. `hebrew-operational-ste.md`, `editing-sweeps.md`, `locales/{en,ru,fr,ar,es,de}.md`).
3. **Fact-Lock & No Slop:** Verify prices, durations, hours, and policies against live registries (`lib/catalog/flight-catalog.ts`, `lib/data/subscription-passes.ts`, `lib/config/facility-info.ts`). Keep `{placeholder}` tokens intact, hyphenate Hebrew prefixes before Latin/digits (`ב-737 MAX`, `ב-ILS`), use Western Latin digits (`0–9`) in Arabic, and never make forbidden claims (official hours, license/type-rating credit, logbook stamps, guaranteed photos, clinical Fear-of-Flying cures, or PRO jargon in consumer tracks).
4. **Verify:** Run `npx vitest run tests/unit/i18n-audit.test.ts` (and `npm run i18n:generate` whenever `translations.ts`, `de.ts`, or any namespace source changed).
