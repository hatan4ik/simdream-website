# Native Aviation & Cross-Locale Localization Checklist

Load this reference whenever auditing, drafting, or localizing aviation copy (especially `/ground-school`, `/pro`, `/experiences`, `/fear-of-flying`, and multi-locale syllabi) so every language reads like **original writing by a native speaker who flies**, never as a literal Hebrew-to-English or cross-language AI translation.

## 1. Core Rule: Write From Meaning, Never Translate Word-for-Word

Treat every locale (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`) as original copy written by a licensed pilot/instructor in that language — never string-by-string from Hebrew or a pivot language.

- **English (`en-US`):** Match official FAA handbooks:
  - *Pilot's Handbook of Aeronautical Knowledge* (`PHAK`, `FAA-H-8083-25C`)
  - *Airplane Flying Handbook* (`AFH`, `FAA-H-8083-3C`)
  - *Weight and Balance Handbook* (`FAA-H-8083-1B`)
  - *Instrument Flying Handbook* (`IFH`, `FAA-H-8083-15B`)
  - *Aviation Instructor's Handbook* (`AIH`, `FAA-H-8083-9B`)
  - `14 CFR Parts 61 & 91`, `FAA AIM`, `AC 61-65H`
- **Hebrew (`he`):** Academy of the Hebrew Language 2017 *ktiv male* (`תוכנית` instead of `תכנית`), natural Israeli Hebrew sentence rhythm, and standard aviation usage (keep established FAA acronyms, CFR citations, and handbook titles in English).
- **Cross-locale parity:** Sync facts, numbers, hours, lesson codes, prices, and legal disclaimers identically across all 7 locales — never mirror source-language word order, idioms, or punctuation habits.

## 2. Protected Tokens (Never Modify)

- Code identifiers, JSON/i18n keys, placeholders (`{count}`, `{price}`, `%s`, `${var}`), URLs, and file paths.
- Regulatory & handbook citations (`14 CFR Part 61`, `14 CFR Part 91`, `FAA-H-8083-25C`, `FAA-H-8083-3C`, `FAA-H-8083-1B`, `FAA-H-8083-15B`, `FAA-H-8083-9B`, `AC 61-65H`, `FAA AIM`).
- Established aviation acronyms (`FAA`, `ICAO`, `E6B`, `VFR`, `IFR`, `IMC`, `ADM`, `SRM`, `METAR`, `TAF`, `NOTAM`, `VOR`, `GPS`, `GL1`–`GL16`) and brand/legal names (`SimDream`, `Sim Dream LTD`).

## 3. Anti-Calque & Anti-AI-Slop Rules

### A. Kill Literal Hebrew-to-English Calques
| Avoid (Literal Calque) | Native FAA / Aviation English |
| :--- | :--- |
| `"academic hours"` (`שעות אקדמיות`) in US FAA copy *(unless explicitly explaining 45-min vs. 60-min clock hours)* | `classroom hours` or `hours of ground instruction` |
| `"memorize like a parrot"` (`שינון כמו תוכי`) | `rote memorization` |
| `"Computer-Based Exam"` for the FAA written test | `Private Pilot Knowledge Test` (or `FAA Knowledge Test`) |
| `"stage knowledge exam"` when referring to the FAA test | Distinguish an internal `stage check` / `practice exam` from the official `FAA Knowledge Test` |
| `"Earth atmosphere"` | `Earth's atmosphere` |
| `"Sectional chart and Chart Supplement"` (mixed singular/plural) | `Sectional Charts and the Chart Supplement` |
| `"Drugs, alcohol and controlled substances"` | `alcohol, drugs, and controlled substances` *(FAA AIM order + Oxford comma)* |
| `"Unintentional flight into IMC"` | `inadvertent flight into IMC` (`VFR into IMC`) |
| `"Engine and systems malfunction"` | `engine and system malfunctions` |
| `"flight ground school"` / `"ground studies"` (`לימודי קרקע`) | `Private Pilot Ground School` |

### B. Kill AI-Slop Cadences
- Cut stacked em-dashes (`—`) used as a crutch in every paragraph.
- Cut filler transitions (`"and much more beyond that"` / `ועוד הרבה מעבר לכך`, `"learned the hard way so you start right"`).
- Prefer crisp, concrete instructor verbs (`brief`, `plot`, `calculate`, `cross-check`, `debrief`) over hype adjectives.

### C. Fix Hebrew *Ktiv Male*, Grammar & Punctuation Drift
- Normalize `תכנית` → `תוכנית` consistently across headings, body copy, and disclaimers (see full 2017 rules in `references/proofreading-checklist.md`).
- Fix missing gender/number agreement (e.g., `מחדד כל דקויות` → `מחדד כל דקות` or `מחדד את כל הדקויות`).
- Standardize typographic gershayim inside Hebrew acronyms/street names (`ש"ץ` → `ש״ץ`, `בע"מ` → `בע״מ`, `דוא"ל` → `דוא״ל`) and remove stray spaces inside parentheses or before commas (`( 60` → `(60`, `91 ,` → `91,`).
- Check spacing and hyphenated prefixes around mixed RTL/LTR aviation tokens (`ב-FAA`, `מ-E6B`, `VFR`, `IMC`, `ADM`, `SRM`).

## 4. Audit Workflow

1. **Detect source-language interference:** Flag any phrase whose syntax, idiom, or noun stack mirrors Hebrew (or another locale in the repo).
2. **Verify FAA / ICAO aviation terminology:** Check every syllabus bullet, manual title, and exam term against official FAA handbook usage (`FAA-H-8083-25C`, `FAA-H-8083-3C`, `FAA-H-8083-15B`, `FAA-H-8083-9B`, `AIM`, `14 CFR`). Per `#769`, never expose raw `PHAK` / `IFH` / `IPH` / `AFH` acronyms in customer-facing prose across any locale — write out or localize the official handbook titles instead.
3. **Verify Hebrew orthography & agreement:** Enforce 2017 *ktiv male*, natural register, and clean spacing around mixed RTL/LTR tokens.
4. **Verify factual parity across all 7 locales:** Confirm registry facts (e.g., for Ground School: course duration, hours, lesson count/codes, tuition, and regulatory disclaimer — always fact-locked against `lib/ground-school/*` and `lib/catalog/*`) match identically in every language without copying sentence structure.

## 5. Audit Output Format

When auditing without direct edits, return a table followed by a minimal JSON/Markdown patch containing only the changed keys or lines:

| Locale | Location | Original | Native Rewrite | Issue Type | Reason |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `en` | `file:line` | exact phrase | native aviation rewrite | `faa-term` | Official FAA handbook terminology |

- **Allowed `Issue Type`:** `calque`, `faa-term`, `ai-slop`, `ktiv-male`, `agreement`, `bidi-punct`, `parity`
