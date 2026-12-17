# Hebrew Operational & Technical Copy — Simplified Technical Hebrew (ASD-STE100)

Distilled from `g4lb/asd-ste100-hebrew-skill` (aerospace ASD-STE100 adapted for Hebrew).

> **Strict Scope:** Apply **ONLY** to `/pro`, `/ground-school`, `/book`, `/rules`, `/privacy-policy`, `/refund`, checkout disclosures, and UI error/status messages. **Never** apply to marketing/gift pages (`/`, `/experiences`, `/gifts`, `/offers`, `/fear-of-flying`), where `hebrew-marketing.md` governs.

---

## 1. Core Operational Rules

1. **One concept = one canonical term:** Use the exact SimDream Hebrew aviation glossary (`מושב הקברניט`, `קצין ראשון`, `התנעה קרה (Cold & Dark)`, `טיסה ידנית (Raw Data)`, `הזמנה`, `קוד מתנה או קוד הטבה`, `שובר מתנה לטיסה`, `כרטיס מתנה דיגיטלי`). Never alternate synonyms for the same UI action or policy object.
2. **Active voice & direct verbs:** Ban bureaucratic `לבצע + שם פעולה` padding:
   - Write `הזמינו` / `בחרו` / `הזינו` / `אשרו` — never `בצעו הזמנה`, `בצעו בחירה`, `יש לבצע הזנה`.
   - Write `המערכת בודקת זמינות` — not `בדיקת הזמינות מתבצעת על ידי המערכת`.
3. **One instruction per sentence:**
   - Target **≤ 16–20 words** per instructional sentence.
   - Maximum **one** `ש-` relative clause per sentence. Split compound conditions into numbered steps or bullet points.
4. **Gender-neutral operational instructions:** Use plural imperative/present (`בחרו תאריך`, `הגיעו 5 דקות לפני השעה`) or infinitive notices (`יש להגיע 5 דקות לפני המועד`) consistently across a form or section.
5. **Preserve legal & safety hedges verbatim:** Never soften or drop conditions (`בכפוף לזמינות`, `לפחות 24 שעות מראש`, `ללא כפל מבצעים`, `הטיסה בסימולטור אינה נצברת כשעות טיסה רשמיות`). Never renumber `/rules` chapters (`1–24`, `2026.12.2 Rev2`).

## 2. Mandatory Hebrew Technical Formatting

- **Prefix hyphenation & spacing (CI-enforced):** Always hyphenate Hebrew prefixes (`ב`, `ל`, `מ`, `ה`, `כ`, `ו`, `ש`) attached to Latin characters, ICAO/FAA codes, or digits with **no space** after the hyphen (`ב-737 MAX`, `ב-FAA`, `ה-E6B`, `מ-16 השיעורים`, `ב-ILS`, `מ-10:00`, `ל-60 דקות`, `ב-₪150` — never `ב737`, `מ- 16`, or `הILS`). Remove stray spaces inside parentheses or before commas (`(60 שעות)`, `91,`).
- **Natural Hebrew syntax (*smichut* & prepositions):** Put `ה` only on the second noun in construct state (`תוכנית הלימודים`, `מחירי הקורס` — never `התוכנית הלימודים`), fix calqued English prepositions (`להתמקד ב-`, `לקבל החלטה`), and enforce 2017 *ktiv male* (`תוכנית`, `לעיתים`, `הכול`) plus gender/number agreement (`שני שיעורים`, `שתי שעות`, `מחדד את כל הדקויות`).
- **Keep ICAO & Boeing codes uppercase Latin:** `V1 Cut`, `SE ILS`, `FD OFF`, `Raw Data`, `RNAV`, `RNP-AR`, `QRH`, `SOP`, `CRM`, `FMC/CDU`, `PF/PM`, `LLBG`. Wrap mixed expressions in `<bdi dir="ltr">` in JSX.
- **Error messages:** State (1) exact cause, (2) immediate next step. Example: `המועד שנבחר נתפס. בחרו שעה פנויה אחרת ביומן.` — never `אירעה שגיאה בלתי צפויה` when a specific cause is known.

## 3. PRO Training Register (`/pro`, `/ground-school`)

- Speak pilot-to-pilot: crisp, factual, zero recreational hype or exclamation marks.
- Focus on real airline assessment profiles (El Al, Arkia, Israir, Wizz Air, Ryanair): manual handling (`Raw Data`), `V1 Cut`, `SE ILS`, `RNAV`, `CRM/TEM`, `SOP/QRH` discipline.
- Keep hardware specifications inside `/pro`'s disclosure drawer; never promise assessment pass rates or official license/type-rating hours.
