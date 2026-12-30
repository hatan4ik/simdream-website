# Arabic Copy, RTL/Bidi & Humanization (`ar`)

Distilled from `gencharitaci/humanize-skills` (`ar.md`) + SimDream RTL/Bidi & numeral discipline.

## 1. Voice & Register
- Use clear, modern, natural **Modern Standard Arabic** (العربية الفصحى المعاصرة) that reads smoothly for Israeli/regional and international Arabic speakers — never archaic or stiffly machine-translated from English.
- **Consumer / Gift:** Warm, direct, concrete cockpit imagery.
- **Fear of Flying:** Calm, supportive, plain-spoken reassurance — zero cure promises; frame captain-only sessions as aviation coaching & graduated exposure, scoping clinical CBT strictly to the optional Licensed CBT Therapist Co-Lead (`+₪350`) or BYOT jumpseat per Chapter 9 (`9.2–9.3`).
- **PRO / Legal:** Exact operational clarity with preserved uppercase Latin ICAO codes (`737 MAX`, `ILS`, `RNAV`, `Raw Data`, `V1 Cut`, `QRH`, `SOP`, `CRM`).

## 2. Arabic AI-Slop Tells to Strip
- **Hollow LLM intros & clichés:** *"في عالم يتسارع فيه..."*, *"ليس مجرد محاكي، بل تجربة..."*, *"انطلق في رحلة لا تُنسى"*, *"تجربة استثنائية بكل المقاييس"*, *"اكتشف عالماً جديداً"*.
- **Literal English passive/calques:** Replace awkward `يتم تنفيذ الحجز بواسطة...` with direct active Arabic (`احجز رحلتك`, `اختر الموعد`).

## 3. Mandatory Arabic RTL/Bidi & Numeral Rules
- **Western Latin digits ONLY (`0–9`):** Never use Eastern Arabic-Indic digits (`٠١٢٣٤٥٦٧٨٩`) for flight durations, times, review counts, phone numbers, or ILS prices. In JS formatting, always use `ar-u-nu-latn`.
- **Isolate LTR tokens in JSX:** Wrap Latin designations, ICAO codes, time ranges, prices, and phone numbers in `<bdi dir="ltr">` (`<bdi dir="ltr">737 MAX</bdi>`, `<bdi dir="ltr">10:00–18:00</bdi>`, `<bdi dir="ltr">₪690</bdi>`).
- **Zero Hebrew script bleed:** Never leave stray Hebrew characters or `ח.פ.` inside Arabic UI strings (`tests/unit/i18n-audit.test.ts` fails on cross-script leaks).

## 4. Arabic Aviation Glossary Guard
- `مقعد القبطان` (Captain's seat — never `مقعد السائق`).
- `طيار مدرب مرخص` / `الضابط الأول` (instructor / right seat — never claim `قبطان خطوط جوية فعلي`).
- `مقعد المراقب في القمرة (Jumpseat)` (2 free on 30m–120m).
- `تشغيل Cold & Dark`, `طيران يدوي (Raw Data)`, `مقابض دفع آلية`.
