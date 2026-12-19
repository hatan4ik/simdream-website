# SimDream Proofreading, Contextual Spelling & 2017 Ktiv Male Checklist

Load this reference when proofreading docs (`README.md`, `AGENTS.md`, `docs/*`), PR descriptions, code comments, blog articles, emails, or localized UI/i18n copy across all 7 locales. It complements `references/editing-sweeps.md` with a strict mechanical and contextual spelling pass that **catches typos, dialect drift, and Hebrew *ktiv male* errors without rewriting voice or altering code tokens**.

## 1. Standards & Scope

- **English (`en`):** `en-US` by default (switch only when a file explicitly targets `en-GB`). Never mix US/UK spellings in the same page (`color`/`colour`, `canceled`/`cancelled`, `program`/`programme`).
- **Hebrew (`he`):** **Academy of the Hebrew Language 2017 *ktiv male* (`כללי הכתיב המלא`)** for unvowelled Modern Hebrew. Preserve personal/biblical names in their established spelling (`נח`, `שלמה`, `יעקב`, `כהן`, `ש״ץ`).
- **Other locales (`ru`, `fr`, `ar`, `es`, `de`):** Pair this mechanical pass with the matching `references/locales/<lang>.md` sheet.

## 2. Protected Tokens (Never Modify)

- Inline `` `code` ``, fenced code blocks, CLI flags, env vars, file paths, URLs, JSON/i18n keys, Markdown links, and direct quotes.
- Interpolation placeholders (`{count}`, `{price}`, `{date}`, `%s`, `${var}`).
- Unicode bidi controls (`\u200E`, `\u200F`, `\u202A`–`\u202E`, `\u2066`–`\u2069`), `<bdi dir="ltr">` wrappers, and intentional Hebrew typographic geresh/gershayim (`׳` / `״`).
- Uppercase ICAO / Boeing / aviation & product tokens: `737 MAX`, `LEAP-1B`, `LLBG`, `VHHX`, `VQPR`, `LOWI`, `ILS`, `RNAV`, `METAR`, `VFR`, `IFR`, `QRH`, `CRM`, `SOP`, `FMC`, `CDU`, `CBT`, `3DoF`, `SimDream`, `Sim Dream LTD`, `סימדרים ישראל`, `Crew Club`, `Wingman`, `Flight Track`, `Kantorovich`, `workerd`, `BidiText`, `LocalizedRecord`, `PayPlus`, `SendGrid`, `₪`.
- Legal/statutory identifiers: `2026.12.2`, `14C(b)`, `14C1`, `§14ט(ב)(4)`, `516651031`.

## 3. Workflow

### Pass 0 — Optional Deterministic Pre-Scan (if CLI tools are installed locally)
- **English:** `harper-cli` or `cspell` on English prose/docs.
- **Hebrew:** strip niqqud, then `iconv -f UTF-8 -t ISO-8859-8//IGNORE <file> | hspell -c` (treat output as candidates only, because `hspell` predates several 2017 Academy *ktiv male* rules — SimDream's 2017 rules and glossary below always win).

### Pass 1 — Read for Meaning First
Read the full paragraph/section before flagging anything so context, route register (marketing vs. operational/legal), and intentional phrasing are understood.

### Pass 2 — English Orthography, Casing & Context
- Flag typos, transposed letters, doubled words (`the the`, `to to`), and mixed US/UK dialect spellings.
- Flag apostrophe slips (`its`/`it's`, `your`/`you're`) and context-wrong confused pairs (`affect`/`effect`, `complement`/`compliment`, `principal`/`principle`, `ensure`/`insure`, `fewer`/`less`, `then`/`than`, `stationary`/`stationery`).
- Enforce official proper-noun/platform casing: `GitHub`, `TypeScript`, `JavaScript`, `Next.js`, `React`, `Node.js`, `Cloudflare`, `SendGrid`, `PayPlus`, `Playwright`, `Vitest`, `Boeing 737 MAX`, `SimDream` / `סימדרים` (consumer copy — never `Sim Dream`, `סים דרים`, or `סים-דרים`) vs. `Sim Dream LTD` / `סיםדרים בע״מ` (legal entity only).

### Pass 3 — Hebrew 2017 *Ktiv Male* (`כתיב מלא`), Homographs & Agreement
- **2017 Academy spellings:** prefer `תוכנית`, `צוהריים`, `אונייה`, `יוזמה`, `אומנם`, `קורבן`, `אמיתי`, `לעיתים`, `ליבי`, `לצידו`, `איתך`; use `כל` before a noun (`כל הטיסות`) vs. `הכול` / `סך הכול` standing alone. *(Keep verbatim legal copy in `rules-core.he.json` aligned with counsel's approved Rev2 text unless explicitly asked to revise legal terms.)*
- **Consonantal `וו` / `יי` & silent *shva nach*:** double consonantal `וו` / `יי` mid-word (`תקווה`, `בניין`, `עניין`, `שווי`, `חווייתי`) and avoid extra `י` for `/e/` or before silent *shva nach* (`משפחה`, `התחלתי`, `מנהל` — never `מישפחה` or `היתחלתי`).
- **Unvowelled homographs & minimal pairs (verify from context):** `ספר` / `סיפר`, `חופש` / `חפש`, `נוח` / `נח`, `אם` / `עם`, `אל` / `על`, `לא` / `לו`, `שנה` / `שנייה`, `את` / `עת`, `עוד` / `אוד`.
- **Gender & number agreement:** verify noun/adjective/verb/numeral agreement (`שני מושבי משקיף`, `שתי שעות`, `90 דקות`, `מפגש אחד ורגוע`).

### Pass 4 — Cross-Locale Script, Bidi & Punctuation Guardrails
- **Zero `"Wix"` leaks** in customer-facing copy across all 7 locales (sole legal exception: third-party sub-processor disclosure in `/privacy-policy`).
- **Script purity:** zero Hebrew (`\u0590-\u05FF`) in non-`he` copy (use Latin `14C`, `14C1`, `6(c)` for Israeli statute references), zero Arabic in non-`ar` copy.
- **Hebrew prefixes & quotes:** hyphenate prefixes before Latin/digits (`ב-737 MAX`, `ל-90 דקות`, `מ-₪450`, `ב-API` — never `ב737` or `הILS`); use consistent typographic geresh/gershayim (`׳` / `״`, e.g. `ח.פ.`, `ש״ץ`, `בע״מ`, `דוא״ל`, `נק׳`).
- **Arabic (`ar`):** Western Latin digits ONLY (`0–9`, `ar-u-nu-latn`), zero Eastern Arabic-Indic digits (`٠–٩`).
- **German (`de`):** zero soft hyphens (`\u00AD`).
- **French (`fr`):** preserve non-breaking spaces before `:` and `;` where used in formal/legal copy.
- **Dashes:** en-dash (`–`) for ranges (`10:00–18:00`, `4.4.1–4.4.6`), em-dash (`—`) for clause breaks.

## 4. Audit Output Format (Non-Destructive Mode)

When asked to proofread or audit without rewriting, return a table (do not silently rewrite voice/register):

| Locale | Location | Original | Suggested | Type | Confidence | Reason |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `he` | `file:line` | exact phrase | minimal fix | `ktiv-male` | `high` | 2017 Academy *ktiv male* |

- **`Type`:** `typo`, `dialect`, `ktiv-male`, `context`, `agreement`, `casing`, `bidi-punct`, `terminology`, `needs-review`
- **`Confidence`:** `high`, `medium`, `low`
- Apply edits directly only for `high`-confidence fixes when asked to edit (otherwise return the table / minimal diff). If clean, output `No spelling or proofreading issues found.`
