# Hebrew Marketing & Conversational Copy (`he`)

Distilled from `skills-il/localization` (`hebrew-ai-text-humanizer` + `bidi.md`) for SimDream's Tel Aviv audience.

> **Scope:** Use on `/`, `/experiences`, `/gifts`, `/about`, `/offers`, `/fear-of-flying`, `/subscriptions`, and Crew Club emails. For `/pro`, `/book`, `/ground-school`, `/rules`, `/privacy-policy`, and UI error messages, use `references/hebrew-operational-ste.md` instead.

---

## 1. Spoken Israeli Hebrew Voice (Not Translated English)

- Write like a sharp, grounded Israeli copywriter speaking to a smart customer in Tel Aviv — confident, sensory, zero melodrama.
- **Address consistently per card/page:** Pick either plural-neutral **`אתם`** (preferred for inclusive marketing/gift cards) or clean gender-neutral infinitives/impersonal phrasing (`להטיס`, `בוחרים`, `ממריאים`). Never mix masculine singular `אתה`, plural `אתם`, and slashes `את/ה` inside the same card.
- Avoid slash-clutter (`טייס/ת`, `מגיע/ה`) in headlines and CTAs; rephrase naturally in plural or action form (`יושבים במושב הקברניט`, `מזמינים טיסה`).

## 2. Hebrew AI-Slop Blacklist (Replace Immediately)

| AI-Hebrew Tell (Ban) | Why It Fails | Natural Israeli Replacement |
| :--- | :--- | :--- |
| `לפרוש כנפיים אל עבר האופק` / `להגשים את חלום התעופה` | Cheesy translated cliché; cheapens a ₪690–₪1,710 cockpit | `תופסים את ההגאים של 737 MAX אמיתי` |
| `חוויה בלתי נשכחת` / `חוויה עוצרת נשימה` / `חוויה של פעם בחיים` | Empty superlative used on every arcade ad | Name the concrete cockpit detail (`70 טון על המסלול`, `טייס ומדריך מנוסה לצידכם`, `2 מושבי משקיפים בחינם`) |
| `לא רק X, אלא Y` / `זה לא עוד X, זה Y` | Classic LLM contrast template | State the direct truth in one crisp sentence |
| `בעידן של היום` / `בעולם שבו` / `בין אם אתם... ובין אם...` | Throat-clearing English calque | Cut the intro and open on the benefit |
| `לבצע הזמנה` / `לבצע בחירה` / `לבצע תשלום` | Stiff bureaucratic noun-verb padding | `להזמין`, `לבחור`, `לשלם` |
| `להעלות את הטיסה לשלב הבא` / `פורץ דרך` / `לשדרג את החוויה` | Translated SaaS hype ("take it to the next level") | Specify what changes (`עוד 30 דקות בקוקפיט`, `המראה ממצב Cold & Dark`) |
| `מושב הנהג` / `כפתור הגז` | Machine-translation aviation error | `מושב הקברניט`, `מצערות ממונעות` |
| `למדנו את הדרך הקשה` / `ועוד הרבה מעבר לכך` / `בואו לצאת למסע` / `לפתוח את הדלת לעולם של...` | Literal English idiom / filler transition | State what actually happened (`ראינו יותר מדי חניכים ש...`) or cut the filler |
| `להתמקד על` / `לעשות החלטה` / `התוכנית הלימודים` | Calqued English preposition / broken *smichut* definiteness | `להתמקד ב-`, `לקבל החלטה`, `תוכנית הלימודים` (`ה` only on the second noun) |

- **Action-led conversion CTAs:** Lead buttons and headings with the concrete action or outcome (`לשמירת מקום במחזור`, `לבדיקת תאריכים`, `לסילבוס המלא`) instead of vague slogans. Cut stacked em-dashes (`—`) as sentence glue — use periods and short sentences.
- **Hebrew typography hygiene:** Never apply CSS italics (`italic`) to Hebrew text (slanted Hebrew glyphs look synthetic and reduce legibility at small sizes); use `tabular-nums` (`font-variant-numeric: tabular-nums`) on prices, durations, hours, and phone numbers.

## 3. Hebrew Punctuation, Prefixes & RTL/Bidi Discipline

- **Mandatory hyphen before Latin letters or digits:** Always write `ב-737 MAX`, `ב-ILS`, `ל-90 דקות`, `מ-₪450`, `כ-4 דקות` — **never** `ב737`, `הILS`, `ל90`, or `מ450`.
- **Quotes & abbreviations:** Use authentic Hebrew gershayim (`ש״ח`, `ח.פ.`, `קברניט`) or clean `₪` before numerals (`₪690`); never leave straight English quotes mismatched around RTL tokens.
- **Isolate LTR tokens in JSX:** Wrap Latin designations, ICAO codes, time ranges, prices, and phone numbers in `<bdi dir="ltr">` (`<bdi dir="ltr">737 MAX</bdi>`, `<bdi dir="ltr">10:00–18:00</bdi>`, `<bdi dir="ltr">055-507-1307</bdi>`) so parentheses, dashes, and currency symbols never invert.
- **No English syntax bleed:** Keep verbs early and sentences short. In Hebrew, two concise sentences always beat one 35-word subordinate chain.

## 4. Fear of Flying Register (`/fear-of-flying`)

- Warm, calm, respectful, zero dramatization (`בלי לחץ, בקצב שלכם, עם טייס מדריך בעל רישיון שמסביר כל צליל ותנועה`).
- Never promise `טיפול רפואי`, `ריפוי מובטח`, or a guaranteed cure, and keep captain-only sessions framed honestly as personal aviation coaching and graduated exposure (`הדרכת תעופה וחשיפה הדרגתית`). Use `טיפול קוגניטיבי-התנהגותי (CBT)` / `מטפל/ת CBT מוסמך/ת` strictly when describing the optional Licensed CBT Therapist Co-Lead (`+₪350`) or bringing one's own therapist per `/rules#fear-of-flying` Cl. `9.2–9.3`.
