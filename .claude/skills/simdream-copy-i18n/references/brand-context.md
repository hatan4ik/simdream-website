# SimDream Brand Context, Ground-Truth Fact Sheet & Voice Matrix

> **Fact-Lock Rule:** Always derive prices, durations, and percentages from the live code registries (`lib/catalog/flight-catalog.ts`, `lib/data/subscription-passes.ts`, `lib/catalog/gift-card-designs.ts`, `lib/catalog/gift-voucher-packages.ts`, `lib/ground-school/`, `lib/config/facility-info.ts`, `lib/discounts/birthday/constants.ts`, `lib/legal/policy-constants.ts`). Use this file as the verification anchor so copy never hallucinates outdated numbers or forbidden promises.

---

## 1. The 5 Customer Value Pillars (`AGENTS.md §2`)

1. **Full Captain's Command:** 70 tons of Boeing 737 MAX (LEAP-1B) airliner power and authentic full-scale 1:1 cockpit immersion on a **3DoF motion platform** — never framed as an arcade game, amusement ride, or plastic toy. *(Hardware truth: the physical 3DoF motion platform is highlighted on Home as well as inside `/pro` and `/about` technical specs drawers. Never claim "motorized control loading". Keep minimum pilot age `10+` details on `/about` and `/rules`, never on the `/` Home page.)*
2. **Licensed Pilot Mentorship:** 1-on-1 personal coaching beside a licensed pilot instructor (PPL / CPL / ATPL); zero prior flight experience required for recreational flyers.
3. **Unrestricted Global Freedom:** 24,000+ real-world airports (Ben Gurion `LLBG`, Kai Tak `VHHX`, Paro `VQPR`, Innsbruck `LOWI`) with live or custom extreme weather.
4. **Transformative Milestones & Fear of Flying:** Bucket-list birthday/anniversary gifts, executive CRM workshops, and calm aviation-coaching / graduated simulator exposure (with optional clinical CBT & Exposure Therapy strictly when booking the Licensed CBT Therapist Co-Lead `+₪350` add-on or bringing one's own licensed therapist per `/rules#fear-of-flying` Cl. `9.2–9.3`).
5. **Authentic Aviation Integrity:** Strict fidelity to Boeing flight deck procedures, ICAO terminology, and airline operations.

---

## 2. Live Code Registries & Domain Copy Rules

Never duplicate or guess prices, durations, denominations, percentages, hours, phone numbers, or fee amounts from memory — always read the live executable registry that owns the fact:

| Fact Domain | Executable Source of Truth | Copy & Framing Rules |
| :--- | :--- | :--- |
| **Flight Packages, Add-ons & Tier Bump-Up** | `lib/catalog/flight-catalog.ts` | **22** add-ons (`21` consumer + `1` Fear of Flying native `addon-cbt-therapist`, `+₪350`). Keep PRO strictly `addons = []` and Fear of Flying free of recreational add-ons (CBT Co-Lead only). Keep Corporate B2B on `/workshops` only (never consumer `/book`). Note promo windows and birthday/loyalty exclusions directly from the catalog. |
| **Flight Tracks (Subscriptions)** | `lib/data/subscription-passes.ts` | **Consumer (`/subscriptions`, `/experiences`)**: **NEVER** use airline interview/assessment/SOP/QRH/V1/Raw Data/ATPL terms. **PRO**: `/pro` only. **Validity phrasing**: disclose 12-month commercial validity **only** in the billing FAQ — never lead marketing headlines or bullet lists with expiry pressure. |
| **Gift Certificates & Digital Gift Cards** | `lib/catalog/gift-voucher-packages.ts` & `lib/catalog/gift-card-designs.ts` | Derive all 4 price-locked `30/60/90/120m` `SDGC-*` Flight Gift Certificate tiers (`₪450 / ₪690 / ₪890 / ₪1,200`; `hidePrice` defaults `true`, `#989`) and 7 stored-value Digital Gift Card denominations (`₪50–₪1,000`) from the registries; follow the Canonical Gift Taxonomy below. |
| **Accessibility & Fear of Flying** | `lib/legal/accessibility-copy*.ts`, `components/fear-of-flying/WhyFearSection.tsx` | `/accessibility` follows Israeli IS 5568 / Reg. 35 (`#990`); `/fear-of-flying` includes `WhyFearSection` (`#993`) and avoids defensive `"non-medical"` phrasing (`#991`/`#998`) while keeping Cl. `9.2–9.3` scope clear. |
| **FAA Ground School** | `lib/ground-school/{constants,curriculum,curriculum-advanced,materials}.ts` | Derive all 4 tracks from the registry (`#753`/`#800`): **PPL** (`₪5,400`, `60h`, `16` lessons `GL1–GL16`, `8w`, `PAR`, aligned 1:1 with *Pilot's Handbook of Aeronautical Knowledge* Ch. 1–17 `FAA-H-8083-25C`), **IFR** (`₪4,500`, `50h`, `12` lessons, `6w`, `IRA`), **CPL** (`₪3,600`, `40h`, `8` lessons, `4w`, `CAX`), and **FAA PPL Oral Exam Prep** (`ppl-oral`, `₪3,000`, `6h`), plus the rating-tiered FAA reference library (`private`/`instrument`/`commercial`/`cfi`). Never use raw `PHAK` / `IFH` / `IPH` / `AFH` acronyms in customer-facing prose (`#769` — spell out or localize the official handbook titles instead); never imply FAA licensing or CAAI/EASA certification. |
| **Birthday Discount** | `lib/discounts/birthday/constants.ts` | Recreational only; verify eligible packages, percentages, eligibility window (relative to the **flight date**), and pilot age bounds from constants. |
| **Facility Details & Hours** | `lib/config/facility-info.ts` | Derive street address, transit directions, phone, email, and operating hours (advance booking required) from the registry. |
| **Operational, Age, Reschedule & Refund Policies** | `lib/legal/policy-constants.ts` | Derive pilot/cardholder age rules, arrival buffer, late-arrival rules, free-reschedule cutoff, late-reschedule fee, and refund eligibility (`/refund` unlisted form only) from constants. |
| **SimDream Crew Club (Loyalty & Referrals)** | `lib/loyalty/` & `docs/specs/loyalty.md` | Points **never expire**; verify earn/redeem rates, Crew Ranks, voucher tiers, Friend Gift Card, Cockpit Perks, and Wingman Referral terms from code/spec. |

### Canonical Gift Taxonomy (7 Locales) & Platform Debranding
- **Hub / Nav:** **Gifts & Gift Cards** (`/gifts`; permanent `301` redirects from `/vouchers`, `/:lang/vouchers`, `/לקנות-כמתנה`).
- **CTA:** **Gift a Flight**.
- **Product 1:** **Flight Gift Certificate** (package-backed flight gift).
- **Product 2:** **Digital Gift Card** (stored NIS cash tender).
- **Checkout Input (`/book`):** **Gift Code or Promo Code** (keeps Crew Club loyalty vouchers and `/rules` legal definitions distinct).
- **Internal Platform Debranding & Terminology:** Never expose the internal `"Wix"` platform brand in customer-facing copy across any of the 7 locales (the sole exception is mandatory third-party hosting/sub-processor disclosure of `Wix.com` in `/privacy-policy`). Internally: **Promo Code / Loyalty Voucher** = Coupon (discount code; enforces No Double Discounts), and **Digital Gift Card** = stored NIS cash tender.
- **No Double Discounts (`/rules` Clause `16.2`):** Only one offer applies per booking (Birthday OR PromoCode OR 45m Promo OR Flight Track OR Loyalty Redemption).

### Brand vs. Legal Entity Rule
- **Customer-facing copy (all marketing, booking & UX surfaces):** **SimDream** / **סימדרים** (or **SimDream Israel** / **סימדרים ישראל** — one word; never `Sim Dream`, `סים דרים`, or `סים-דרים`, enforced across all 7 locales by `tests/unit/seo-integrity.test.ts`).
- **Legal footer & `/rules` ONLY:** **`Simulation Systems (Israel) Sim Dream LTD`** (`מערכות הדמיה סימולטורים (ישראל) סיםדרים בע״מ`) · Reg. `516651031` — with a localized registration label (`en`: `Reg. No.`, `ru`: `Рег. №`, `fr`: `N° d’enregistrement`, `ar`: `رقم التسجيل`, `es`: `Reg. N.º`, `de`: `Reg.-Nr.`) and **ZERO Hebrew `ח.פ.` on non-Hebrew pages**.

---

## 3. Hard Truthfulness & Forbidden-Claim Guardrails

NEVER write, imply, or translate any of the following:
- Claiming **"active airline captain"** / **"airline captain"** (`קברניט פעיל`, `קברניט חברת תעופה`, `действующий командир`, `commandant de ligne en activité`, `قبطان خطوط جوية فعلي`, `comandante de aerolínea en activo`, `aktiver Flugkapitän / Linienflugkapitän`) for SimDream instructors — instructors hold valid PPL / CPL / ATPL licenses and are not necessarily airline captains; always use **`licensed pilot instructor`** / **`licensed pilot`** (Hebrew: `טייס ומדריך מנוסה`; `טייס מורשה (PPL/CPL/ATPL)` in legal/FAQ disclosures — avoid stiff `טייס בעל רישיון` on marketing copy per `#979`), reserving `"Captain"` strictly for the customer's left seat (`Captain's seat` / `מושב הקברניט`) and package titles.
- Official flight hours, pilot license credit, type rating, CAAI/EASA/FAA certification, or airline employment/interview pass guarantees.
- Free or **"signed flight certificates"**, logbook stamps, or guaranteed photos/videos.
- **"Take-home workbook"** or **"relaxation audio"** (or any unverified take-home kit on `/fear-of-flying` or elsewhere).
- **"Pure / net / נטו / чистого flight time"** claims that contradict `/rules` Clause 1.4 (the reserved session includes the pre-flight briefing inside the cockpit).
- Retired **"Stripe"** mentions or internal **"Wix"** platform branding in customer-facing copy (only `/privacy-policy` names `Wix.com` as third-party hosting/sub-processor).
- **"Ben Gurion (LLBG)"** as the facility address (the simulator is at **Gershon Shatz St 36, Tel Aviv-Yafo**; `LLBG` is only a virtual flight destination).
- Blanket clinical **"therapy" / `טיפול`** wording on captain-only sessions or non-`/fear-of-flying` pages, psychiatric/medical diagnosis claims, or guaranteed "cures" (captain-only Fear of Flying is calm aviation coaching & graduated exposure; clinical CBT & Exposure Therapy applies *only* when describing the optional Licensed CBT Therapist Co-Lead `+₪350` add-on or Bring Your Own CBT Therapist jumpseat per `/rules#fear-of-flying` Cl. `9.2–9.3`).
- **"Motorized control loading"** claims anywhere, or hardware vendor attribution on `/` Home page cards (the 3DoF motion platform is highlighted on Home as well as `/pro` and `/about` technical specs drawers).
- Arcade/game/amusement-ride framing.
- Unverified star ratings, hardcoded Google review counts, fake testimonials, or artificial countdown scarcity ("Only 2 slots left!").

---

## 4. The 4 Route-Gated Personas & Voice Matrix

| Persona | Routes | Tone & Style | Never Do |
| :--- | :--- | :--- | :--- |
| **1. Consumer & Gift Buyers** | `/`, `/experiences`, `/gifts`, `/about`, `/subscriptions` | Warm, vivid, grounded spoken register. Concrete 737 MAX sensory detail (70 tons, motorized throttles, licensed pilot instructor beside you, 2 free jumpseats). | Never sound poetic/cheesy; never inject PRO jargon (`SOP`, `QRH`, `V1`, `Raw Data`, `ATPL`, airline interviews) on `/subscriptions`. |
| **2. Anxious Flyers** | `/fear-of-flying` | Calm, unhurried, reassuring, plain-spoken demystification of how the aircraft, sounds, and redundancy work (scoping clinical CBT & Exposure Therapy strictly to optional Licensed CBT Therapist Co-Lead / BYOT per Chapter 9). | Never promise a guaranteed cure or medical/psychiatric diagnosis; never describe captain-only sessions as clinical psychotherapy; never push extreme-weather or engine-failure adrenaline copy. |
| **3. Pilots, Cadets & Operational / Legal** | `/pro`, `/ground-school`, `/book`, `/rules`, `/privacy-policy`, UI errors | Crisp operational precision (ASD-STE100 style): active voice, one instruction per sentence, exact ICAO terms, zero tourist hype. | Never link PRO pilots to consumer `/subscriptions`; never renumber legal chapters `1–24` (`2026.12.2 Rev2`); never bury prerequisites. |
| **4. Value Seekers & Returning Flyers** | `/offers`, `/dashboard`, Loyalty / Referral copy | Transparent, plain-spoken math (`1 ₪ → 1 Flight Point`, `10 pts = ₪1`, `One offer per booking`, `Never expires`). | Never hardcode registry numbers in copy files that expect placeholders; never use trick phrasing or fake urgency. |
