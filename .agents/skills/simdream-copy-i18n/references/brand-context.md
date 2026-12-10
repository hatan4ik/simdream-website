# SimDream Brand Context, Ground-Truth Fact Sheet & Voice Matrix

> **Fact-Lock Rule:** Always derive prices, durations, and percentages from the live code registries (`lib/catalog/flight-catalog.ts`, `lib/data/subscription-passes.ts`, `lib/catalog/gift-card-designs.ts`, `lib/config/facility-info.ts`, `lib/discounts/birthday/constants.ts`, `lib/legal/policy-constants.ts`). Use this file as the verification anchor so copy never hallucinates outdated numbers or forbidden promises.

---

## 1. The 5 Customer Value Pillars (`AGENTS.md §1`)

1. **Full Captain's Command:** 70 tons of Boeing 737 MAX (LEAP-1B) airliner power and authentic full-scale 1:1 cockpit immersion on a **3DoF motion platform** — never framed as an arcade game, amusement ride, or plastic toy. *(Hardware truth: the physical 3DoF motion platform is highlighted on Home as well as inside `/pro` and `/about` technical specs drawers. Never claim "motorized control loading". Keep minimum pilot age `10+` details on `/about` and `/rules`, never on the `/` Home page.)*
2. **Active Airline Captain Mentorship:** 1-on-1 personal coaching beside an active commercial airline captain; zero prior flight experience required for recreational flyers.
3. **Unrestricted Global Freedom:** 24,000+ real-world airports (Ben Gurion `LLBG`, Kai Tak `VHHX`, Paro `VQPR`, Innsbruck `LOWI`) with live or custom extreme weather.
4. **Transformative Milestones & Fear of Flying:** Bucket-list birthday/anniversary gifts, executive CRM workshops, and calm, non-clinical flight-anxiety coaching.
5. **Authentic Aviation Integrity:** Strict fidelity to Boeing flight deck procedures, ICAO terminology, and airline operations.

---

## 2. Verified Catalog & Pricing Fact Sheet

### Flight Packages (`lib/catalog/flight-catalog.ts`)
| ID | Category | Flight / Reserved | Price (ILS) | Jumpseats | Hard Rule |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `pkg-discovery-30` | Recreational | 30m / 45m | ₪450 | 2 free | Bare 30m excluded from birthday discount |
| `pkg-promo-45` | Recreational | 45m / 60m | ₪490 | 2 free | **Sun–Tue only, 10:00–18:00 inclusive**; bare promo excluded from birthday/loyalty |
| `pkg-captain-60` | Recreational | 60m / 75m | ₪690 | 2 free | #1 bestseller; 10% birthday eligible |
| `pkg-ultimate-90` | Recreational | 90m / 105m | ₪850 | 2 free | Flat all-day price; 1–2 pilots; 15% birthday eligible |
| `pkg-grand-120` | Recreational | 120m / 150m | ₪1,200 | 2 free | 1–2 pilots; 15% birthday eligible |
| `pkg-pro-60` | PRO Training | 60m / 75m | ₪950 | 2 free | 2-step noise-free flow (no recreational add-ons) |
| `pkg-pro-90` | PRO Training | 90m / 105m | ₪1,285 | 2 free | Most popular PRO; 2-step noise-free flow |
| `pkg-assessment-prep-120` | PRO Training | 120m / 150m | ₪1,590 | 2 free | Full 2-hr PRO block; 2-step noise-free flow |
| `pkg-fear-of-flying-90` | Fear of Flying | **60m** / 75m | ₪690 | 2 free | 2-step noise-free flow; gentle non-clinical coaching |
| `pkg-corporate-crm` | Corporate B2B | 240m / 255m | ₪4,500 | 4–12 pax | `/workshops` only (not consumer `/book`) |

- **Mission Add-ons (recreational only; max 2 time-extending add-ons):** Cold & Dark (+30m, ₪200), Crosswind & IFR (+30m, ₪250), World Trio routes (+25m/+40m, ₪450), Extra Jumpseat (+0m, ₪90 — excluded from the 2-add-on cap).
- **Tier bump-up ladder:** `30m + 1 → 60m (₪690)`, `45m/60m + 1 → 90m (₪850)`, `90m + 1` or `any + 2 → 120m (₪1,200)`.

### Flight Tracks (`lib/data/subscription-passes.ts`)
- **Consumer (`/subscriptions`, `/experiences`)** — **NEVER** use airline interview/assessment/SOP/QRH/V1/Raw Data/ATPL terms here:
  - 5 × 60m: **₪2,750** (save ₪700 / 20%)
  - 5 × 90m: **₪3,390** (save ₪860 / 20%)
  - 10 × 60m: **₪4,850** (save ₪2,050 / 30%)
  - 10 × 90m: **₪5,950** (save ₪2,550 / 30%)
- **PRO (`/pro` only):**
  - 3 × 90m: **₪2,565** (save ₪1,290 / 33%)
  - 5 × 60m: **₪4,165** (save ₪585 / 12%)
- **Validity phrasing:** 12-month commercial validity is disclosed **only** in the billing FAQ — never lead marketing headlines or bullet lists with expiry pressure.

### Gifts, Gift Cards, Offers & Loyalty (`/gifts`)
- **Canonical Gift Taxonomy (7 Locales):**
  - **Hub / Nav:** **Gifts & Gift Cards** (`/gifts`; permanent `301` redirects from `/vouchers`, `/:lang/vouchers`, `/לקנות-כמתנה`)
  - **CTA:** **Gift a Flight**
  - **Product 1 — Flight Gift Certificate:** ₪450 (30m), ₪690 (60m, default), ₪850 (90m), ₪1,590 (PRO 120m).
  - **Product 2 — Digital Gift Card:** ₪50, ₪100, ₪200, ₪300, ₪500, ₪700, ₪1,000 (stored NIS tender).
  - **Checkout Input (`/book`):** **Gift Code or Promo Code** (keeps Crew Club loyalty vouchers and `/rules` legal definitions distinct).
- **Internal Platform Debranding & Terminology:** Never expose the internal `"Wix"` platform brand in customer-facing copy across any of the 7 locales (the sole exception is mandatory third-party hosting/sub-processor disclosure of `Wix.com` in `/privacy-policy`). Internally: **Promo Code / Loyalty Voucher** = Coupon (discount code; enforces No Double Discounts), and **Digital Gift Card** = stored NIS cash tender.
- **No Double Discounts (`/rules` 8.1):** Only one offer applies per booking (Birthday OR PromoCode OR 45m Promo OR Flight Track OR Loyalty Redemption).
- **Birthday Discount:** 10% on 60m, 15% on 90m/120m, 0% on bare 30m/45m; recreational only; birthday in the **flight date's** calendar month or up to 14 days before the flight date (pilot age 10–110).
- **SimDream Crew Club (Live — Option 1 Flight Points Economy, `docs/LOYALTY_PROGRAM_SPEC.md`, Rev 10):** **`1 ₪ spent = 1 Flight Point`** on eligible full-price single flights and flat `1×` on full-price Flight Tracks; points **never expire**. Direct `/book` checkout offset at **`10 pts = ₪1`** (min `250 pts = ₪25`, max `Math.min(30% peak / 50% off-peak, ₪300)` / `3,000 pts`); 4 spend-matched 24-month Crew Ranks (`Cadet 0 / 1.0×`, `First Officer 1,500 pts / 1.25×`, `Captain 3,500 pts / 1.5×`, `Fleet Captain 6,000 pts / 1.5×` + priority perks; 90-day `2×` Currency Bonus on eligible full-price single flights); tiered Flight (`600→₪50`, `1,000→₪100`, `1,400→₪150`, `1,800→₪200`) and Flight Track (`1,500→₪200`, `2,700→₪400`, `4,200→₪650`, `5,200→₪800`) Vouchers, unlimited `2,200 pts → ₪200` Friend Gift Card (no 30-day cap), Cockpit Perks (`450 / 900 / 1,100 pts`), and Wingman Referral (`₪50` friend coupon + Wix Contacts `"Wingman Referred"` upsert + 24h post-flight `₪100` Gift Card).

### Facility & Policies (`lib/config/facility-info.ts`, `lib/legal/policy-constants.ts`)
- **Brand vs Legal Entity Rule:**
  - **Customer-facing copy (all marketing, booking & UX surfaces):** **Sim Dream** (or **Sim Dream Israel**).
  - **Legal footer & `/rules` ONLY:** **`Simulation Systems (Israel) Sim Dream LTD`** (`מערכות הדמיה סימולטורים (ישראל) סיםדרים בע״מ`) · Reg. `516651031` — with a localized registration label (`en`: `Reg. No.`, `ru`: `Рег. №`, `fr`: `N° d’enregistrement`, `ar`: `رقم التسجيل`, `es`: `Reg. N.º`, `de`: `Reg.-Nr.`) and **ZERO Hebrew `ח.פ.` on non-Hebrew pages**.
- **Address:** Gershon Shatz St 36, Tel Aviv-Yafo, 6701772 (Montefiore Quarter; ~4 min walk from Yehudit Light Rail, ~9 min from HaShalom Train).
- **Phone / Email:** `055-507-1307` (`+972-55-507-1307`), `desk@simdream.co.il`.
- **Hours:** Sun–Sat `09:00–24:00` (advance booking required).
- **Age & Arrival:** Pilots `10+` (ages `10–15` with accompanying adult; booking/cardholder `18+`); arrive `5` minutes early; `>10` minutes late shortens the flight or incurs reschedule fee.
- **Reschedule & Refund:** Free reschedule ≥24h prior; `<24h` reschedule fee **₪150**; 100% refund within 14 days of order AND ≥2 business days before session via unlisted `/refund` form only.

---

## 3. Hard Truthfulness & Forbidden-Claim Guardrails

NEVER write, imply, or translate any of the following:
- Official flight hours, pilot license credit, type rating, CAAI/EASA/FAA certification, or airline employment/interview pass guarantees.
- Free or **"signed flight certificates"**, logbook stamps, or guaranteed photos/videos.
- **"Take-home workbook"** or **"relaxation audio"** (or any unverified take-home kit on `/fear-of-flying` or elsewhere).
- **"Pure / net / נטו / чистого flight time"** claims that contradict `/rules` Clause 1.4 (the reserved session includes the pre-flight briefing inside the cockpit).
- Retired **"Stripe"** mentions or internal **"Wix"** platform branding in customer-facing copy (only `/privacy-policy` names `Wix.com` as third-party hosting/sub-processor).
- **"Ben Gurion (LLBG)"** as the facility address (the simulator is at **Gershon Shatz St 36, Tel Aviv-Yafo**; `LLBG` is only a virtual flight destination).
- Clinical **"therapy" / `טיפול`** wording, psychiatric/medical claims, or guaranteed "cures" for Fear of Flying (always frame as calm, non-clinical aviation coaching).
- **"Motorized control loading"** claims anywhere, or hardware vendor attribution on `/` Home page cards (the 3DoF motion platform is highlighted on Home as well as `/pro` and `/about` technical specs drawers).
- Arcade/game/amusement-ride framing.
- Unverified star ratings, hardcoded Google review counts, fake testimonials, or artificial countdown scarcity ("Only 2 slots left!").

---

## 4. The 4 Route-Gated Personas & Voice Matrix

| Persona | Routes | Tone & Style | Never Do |
| :--- | :--- | :--- | :--- |
| **1. Consumer & Gift Buyers** | `/`, `/experiences`, `/gifts`, `/about`, `/subscriptions` | Warm, vivid, grounded spoken register. Concrete 737 MAX sensory detail (70 tons, motorized throttles, captain beside you, 2 free jumpseats). | Never sound poetic/cheesy; never inject PRO jargon (`SOP`, `QRH`, `V1`, `Raw Data`, `ATPL`, airline interviews) on `/subscriptions`. |
| **2. Anxious Flyers** | `/fear-of-flying` | Calm, unhurried, reassuring, plain-spoken demystification of how the aircraft, sounds, and redundancy work. | Never use clinical/medical cure language; never push extreme-weather or engine-failure adrenaline copy. |
| **3. Pilots, Cadets & Operational / Legal** | `/pro`, `/ground-school`, `/book`, `/rules`, `/privacy-policy`, UI errors | Crisp operational precision (ASD-STE100 style): active voice, one instruction per sentence, exact ICAO terms, zero tourist hype. | Never link PRO pilots to consumer `/subscriptions`; never renumber legal clauses `1–15`; never bury prerequisites. |
| **4. Value Seekers & Returning Flyers** | `/offers`, `/dashboard`, Loyalty / Referral copy | Transparent, plain-spoken math (`1 ₪ → 1 Flight Point`, `10 pts = ₪1`, `One offer per booking`, `Never expires`). | Never hardcode registry numbers in copy files that expect placeholders; never use trick phrasing or fake urgency. |
