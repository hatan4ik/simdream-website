# FAA Private Pilot Oral Exam Preparation — Design Document

**Date:** 2026-12-19  
**Route:** `/ground-school` (dedicated `#oral-exam-prep` section + selectable checkout/inquiry track `?course=ppl-oral`)  
**Target Locales:** All 7 locales (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`)  
**Authoritative Price:** **₪500/hour** — turnkey **6-hour (3 × 2-hour private 1-on-1 sessions)** package = **₪3,000 (VAT included)**

---

## 1. Intent & Why

Israeli student pilots preparing for an FAA Private Pilot checkride in the United States face a high-stakes 1-on-1 oral exam with a Designated Pilot Examiner (DPE) evaluated against the **Private Pilot – Airplane Airman Certification Standards (`FAA-S-ACS-6C`)**. Failing the oral checkride costs `$700–$1,200` in DPE retest fees plus extra aircraft rental, lodging, and airfare abroad — often because students studied passive video banks, never practiced explaining "why?" under DPE scenario questioning, or weren't fluent in FAA checkride aviation English.

SimDream already runs three classroom written-exam tracks on `/ground-school` (`PPL ₪5,400 / 60h`, `IFR ₪4,500 / 50h`, `CPL ₪3,600 / 40h`) led by **Edan A. Eisenberg (CFI / CFII / MEI)**. Adding a dedicated **FAA Private Pilot Oral Exam Preparation** turnkey 1-on-1 offering gives checkride candidates a focused, self-serve online path to prepare directly from Israel (Tel Aviv or live online) before traveling for their practical test.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Add an always-visible, well-structured **FAA Private Pilot Oral Exam Preparation** section (`id="oral-exam-prep"`) to `/ground-school` across all **7 locales** (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`).
- Present a single turnkey 1-on-1 package derived from a single TypeScript registry (`GROUND_SCHOOL_ORAL_PREP`): **6 hours (3 × 2-hour private 1-on-1 sessions) · ₪500/hour · ₪3,000 total (VAT included)**.
- Clearly communicate:
  1. **3-Session `FAA-S-ACS-6C` Checkride Blueprint** (exact areas covered in Sessions 1, 2, and 3, including checkride binder setup, `14 CFR 91.213` inoperative equipment flow, cross-country/POH/W&B scenarios, and a full timed 2-hour DPE-style mock oral + written ACS weak-spot report).
  2. **Why Prepare for Your FAA Oral With Us** (5 concrete, non-fluff benefits: 20 years of FAA CFI/CFII/MEI instruction with Edan A. Eisenberg; DPE scenario-based "why?" reasoning over rote Q&A memorization; fluent checkride aviation English from Israel before flying to the US; protecting against costly US DPE retest fees and extra travel days; personalized post-mock ACS code debrief & remediation plan).
  3. **Direct Online Registration & Payment + Inquiry Flow:** Clicking the section's primary CTA selects **Private Oral Exam Prep (`ppl-oral`)** in `#register-checkout` and scrolls straight to checkout; secondary CTA selects `ppl-oral` in `#enrollment` inquiry form. Deep-linking `/ground-school?course=ppl-oral` pre-selects `ppl-oral` in checkout/inquiry.
- Provision a real **₪3,000** Wix Stores product on **SimDream-Staging** (metasite `317b0c6d-6608-499a-bb3c-b1c37650e460`) via `wix_mcp` so hosted Wix Checkout (`POST /api/ground-school/checkout`) works end-to-end, CRM inquiries (`POST /api/ground-school/inquiries`) tag the track cleanly, and `/refund` order lookup recognizes Oral Prep product IDs.
- Keep SEO, structured data (`Course` JSON-LD `#course-ppl-oral`), `page-faqs` (`groundSchool`), and `public/llms.txt` 100% registry-derived and synchronized.

### Non-Goals
- No separate standalone route (`/ground-school/oral` is NOT created; `/ground-school#oral-exam-prep` keeps all FAA ground instruction unified and avoids cannibalizing `/ground-school` SEO authority).
- No IFR or CPL oral exam packages in this wave (strictly FAA **Private Pilot** Oral Exam Prep per request).
- No modification to live `simdream.co.il` production Wix site (read-only per `AGENTS.md`).
- No booking-calendar time-slot scheduling for oral sessions (purchased via Wix Stores checkout just like PPL/IFR/CPL; exact 1-on-1 session times are coordinated directly with the instructor).

### Anti-Goals (Failure Conditions)
- Never break the 3-column written-exam hero selector (`PPL / IFR / CPL`) or duplicate written-exam syllabus weeks for Oral Prep.
- Never claim SimDream issues an FAA DPE checkride pass guarantee or conducts the official FAA Practical Test (we conduct mock oral preparation and CFI/CFII/MEI coaching; the official checkride is administered by an FAA Designated Pilot Examiner).
- Never mention `"Wix"` in customer-facing copy, never hand-edit `public/data/i18n/**/*.json`, never use hardcoded prices in UI/SEO/FAQs, never exceed 400 lines per file, never regress WCAG 2.x AA contrast across all 3 themes / 3 Cockpit tones, and never bloat `.wix-worker/worker.js` with 7-locale TS barrels.

---

## 3. Constraints & Invariants

- **Single Source of Truth (`lib/ground-school/constants.ts`):** Define `GROUND_SCHOOL_ORAL_PREP` (`id: 'ppl-oral'`, `acsCode: 'FAA-S-ACS-6C'`, `sessionCount: 3`, `hoursPerSession: 2`, `totalHours: 6`, `hourlyRateIls: 500`, `tuitionIls: 3_000`) alongside `GROUND_SCHOOL_COURSES`.
- **Clean Type Separation (`types/index.ts`):**
  - Keep `GroundSchoolCourseId = 'ppl' | 'ifr' | 'cpl'` for the 3 written-exam classroom tracks (Hero tabs, `GroundSchoolSyllabusSection`, `GroundSchoolMaterialsSection`, `resolveGroundSchoolCopy`).
  - Add `GroundSchoolOfferingId = GroundSchoolCourseId | 'ppl-oral'` (and `GROUND_SCHOOL_OFFERING_IDS = ['ppl', 'ifr', 'cpl', 'ppl-oral'] as const`) for Checkout, Inquiry, Wix Stores product mapping, `/refund` product recognition, and `formatGroundSchoolTuition`.
- **Wix Backend (`lib/wix/catalog.ts`, `lib/wix/ground-school.ts`):**
  - Create Wix Stores product `"FAA Private Pilot Oral Exam Preparation (6h · 1-on-1)"` priced at `3000 ILS` on **SimDream-Staging** via `wix_mcp`.
  - Add `'ppl-oral'` to `WIX_GROUND_SCHOOL_PRODUCT_IDS` and `GROUND_SCHOOL_PRODUCT_ENV_KEYS` (`WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID`), and include `'ppl-oral'` in `isWixGroundSchoolProductId` so `/refund` lookup maps Oral Prep orders to `pro_flight` automatically.
  - Update `groundSchoolCheckoutSchema` and `groundSchoolInquirySchema` in `lib/validation.ts` to accept `courseId: z.enum(['ppl', 'ifr', 'cpl', 'ppl-oral'])` (defaulting to `'ppl'`).
  - Update `createGroundSchoolWixCheckout` and `buildSubmissionPayload` to format `ppl-oral` cart/CRM notes cleanly (e.g., `Ground School Oral Prep (6h / 3x2h) | course=ppl-oral/FAA-S-ACS-6C`).
- **7-Locale Copy Pipeline (`simdream-copy-i18n`):**
  - Extend `GroundSchoolCopy` in `lib/ground-school/copy/types.ts` with a dedicated `oralPrep` object (badge, title, subtitle, priceLabel, hourlyRateNote, sessionsMeta, primaryCta, inquiryCta, sessionsTitle, sessions [3 items], whyUsTitle, benefits [5 items], checkoutOptionLabel, checkoutTitle, checkoutSubtitle, tuitionLabel, tuitionDetail, disclosureNote).
  - Author native, anti-calque aviation copy across all 7 files (`lib/ground-school/copy/{he,en,ru,fr,ar,es,de}.ts`), obeying Hebrew `ktiv male` & hyphenated prefixes (`ב-FAA`, `ב-ACS`), Western Latin digits (`0–9`) in Arabic, `<bdi dir="ltr">` wrapping for `FAA-S-ACS-6C`, `14 CFR 91.213`, `₪500`, `₪3,000`, `3×2`, and zero bare jargon without plain explanation in non-English locales.
  - Regenerate `public/data/i18n/ns/ground-school/*.json` and `public/data/i18n/ns/page-faqs/*.json` via `npm run i18n:generate` (never hand-edit JSON).
- **SEO, AEO & `llms.txt`:**
  - *(Builder call settled after design review):* Place `gsPplOralPrice`, `gsPplOralHourlyRate`, `gsPplOralHours`, and `gsPplOralSessions` in `PAGE_FAQ_FACTS` (`lib/seo/page-faqs/types.ts`) rather than `SEO_REGISTRY_FACTS`, and keep existing 7-locale `<title>` / `<meta description>` snippets stable (already at optimal length covering PPL/IFR/CPL) while appending localized Private Pilot Oral Exam keywords to `LOCALIZED_SEO_COPY[lang].groundSchool.keywords`.
  - Add `#course-ppl-oral` (`@type: 'Course'`, `courseCode: 'FAA-S-ACS-6C'`, `price: '3000'`, `ILS`, instructor Edan A. Eisenberg) to `buildGroundSchoolCoursesNode` in `lib/seo/page-structured-data-nodes.ts`.
  - Add a dedicated Oral Exam Prep FAQ entry (pricing, 6h/3×2h format, `₪500/hr`, ACS scope, DPE disclaimer) to `groundSchool` in `lib/seo/page-faqs/{he,en,ru,fr,ar,es,de}.ts` and add `GROUND_SCHOOL_ORAL_PREP.tuitionIls` & `GROUND_SCHOOL_ORAL_PREP.hourlyRateIls` to `knownPrices` in `tests/unit/seo-integrity.test.ts`.
  - Update `lib/seo/llms-txt.ts` and regenerate `public/llms.txt` via `npm run llms:generate`.
- **File Size & Theme Discipline:**
  - New component `components/ground-school/GroundSchoolOralPrepSection.tsx` strictly `<= 250` lines, using only Tailwind slate/sky/emerald/amber utilities covered by `html[data-ui="brand"]` in `app/globals.css`.
  - Action buttons use `Button` / `buttonClassName` with `data-ui-control="button"` and `data-button-variant` (no `.sd-card-lift` on buttons, no `orange-500` with white text).

---

## 4. Approaches Considered

| Approach | Description | Trade-Offs | Decision |
| :--- | :--- | :--- | :--- |
| **Approach A: Dedicated `#oral-exam-prep` Section + Live Wix Online Checkout (`ppl-oral`)** | Always-visible section on `/ground-school` with 3-session `FAA-S-ACS-6C` blueprint, 5 "Why With Us" benefits, transparent `₪500/hr` (`6h / ₪3,000`) pricing, plus 4th selectable option in Checkout/Inquiry (`?course=ppl-oral`) backed by a live Wix Stores product on SimDream-Staging. | Adds 1 Wix Stores product on Staging and introduces `GroundSchoolOfferingId` alongside `GroundSchoolCourseId`; delivers true end-to-end self-serve payment, CRM tracking, and `/refund` support from Day 1. | **Selected** |
| **Approach B: Dedicated `#oral-exam-prep` Section (Inquiry-Only)** | Same 7-locale UI section and SEO/FAQ updates, but CTA only pre-fills the Wix inquiry form without online payment. | Smaller backend footprint, zero Wix catalog additions, but students cannot pay online for Oral Prep. | Rejected (user requested pricing + working registration/payment parity) |
| **Approach C: 4th Hero Tab Inside Classroom Track Switcher** | Add `ppl-oral` directly into the 3-tab classroom hero grid (`PPL / IFR / CPL`). | Forces fake multi-week classroom syllabus fields onto a 1-on-1 checkride mock product and hides Oral Prep behind a tab click instead of making it immediately discoverable. | Rejected |

---

## 5. UX & Page Architecture Decisions

### Section Placement on `/ground-school`
In `components/ground-school/GroundSchoolView.tsx`:
1. `GroundSchoolHero` (3 written-exam classroom tabs: `PPL / IFR / CPL`)
2. `GroundSchoolWhyUsSection`
3. `GroundSchoolCurriculumOverview`
4. `GroundSchoolSyllabusSection`
5. `GroundSchoolMaterialsSection`
6. **`GroundSchoolOralPrepSection` (`id="oral-exam-prep"`)** — placed directly above Registration & Checkout so both written-course browsers and checkride candidates hit it right before enrolling, and anchor links `/ground-school#oral-exam-prep` land directly on it.
7. `GroundSchoolRegistrationSection` (`GroundSchoolCheckoutCard` + `GroundSchoolInquiryCard`, supporting all 4 offerings: `PPL`, `IFR`, `CPL`, and `Private Oral Prep (1-on-1)`)
8. `FaqAccordion` (now including an Oral Exam Prep FAQ)
9. `RelatedGuidesSection`

### State & Deep-Link Behavior (`GroundSchoolView.tsx`)
- Maintain `courseId: GroundSchoolCourseId` (`'ppl' | 'ifr' | 'cpl'`, default `'ppl'`) for the written-exam hero/syllabus/materials sections.
- Maintain `checkoutOfferingId: GroundSchoolOfferingId` (`'ppl' | 'ifr' | 'cpl' | 'ppl-oral'`, default `'ppl'`) for `GroundSchoolRegistrationSection`.
- Switching hero tabs (`selectCourse(next)`) updates both `courseId` and `checkoutOfferingId` and syncs `?course=<next>`.
- Selecting `ppl-oral` from `#oral-exam-prep` CTA or the 4th pill in `GroundSchoolCheckoutCard` sets `checkoutOfferingId = 'ppl-oral'` (keeping `courseId = 'ppl'` for the written syllabus above), updates `?course=ppl-oral`, and scrolls smoothly to `#register-checkout` or `#enrollment` when triggered from the Oral Prep section CTAs.
- Visiting `/ground-school?course=ppl-oral` initializes `checkoutOfferingId = 'ppl-oral'` (and `courseId = 'ppl'`).

### Turnkey Section Layout (`GroundSchoolOralPrepSection.tsx`)
- **Header & Pricing Banner:**
  - Badge (`amber` or `emerald`): `1-ON-1 CHECKRIDE COACHING · FAA-S-ACS-6C`
  - H2 title + concise lead explaining what the FAA Private Pilot Oral Exam is and who it serves.
  - High-clarity **Turnkey Price Card** showing:
    - Total price: **`₪3,000`** (VAT included)
    - Transparent breakdown: **`6 hours · 3 × 2-hour 1-on-1 sessions · ₪500/hour`**
    - Delivery: **Live online or in-person at SimDream Tel Aviv**
    - Lead instructor: **Edan A. Eisenberg (`CFI / CFII / MEI`)**
    - Primary button: **Register & Pay Online** (`onSelectOralCheckout` → selects `ppl-oral` + scrolls to `#register-checkout`)
    - Secondary button: **Ask About Oral Prep** (`onSelectOralInquiry` → selects `ppl-oral` + scrolls to `#enrollment`)
- **3-Session `FAA-S-ACS-6C` Checkride Blueprint (3-column responsive grid):**
  - **Session 1 (2h) — Preflight, Regulations, Airworthiness & Checkride Binder:** Pilot qualifications (`14 CFR Part 61`), currency, medicals, aircraft documents (`ARROW`), inspections, ADs, `14 CFR 91.213` inoperative equipment decision flow, and organizing/tabbing your checkride binder.
  - **Session 2 (2h) — Weather, Airspace, Cross-Country & Aircraft Systems:** Decoding real METARs/TAFs/prog charts, VFR/SVFR/special-use airspace on your Sectional Chart, defending your cross-country navlog, weight & balance, performance charts, and POH systems/emergency scenarios.
  - **Session 3 (2h) — Full Timed DPE-Style Mock Oral & Written ACS Debrief:** Realistic 2-hour examiner interrogation modeled on `FAA-S-ACS-6C` Area I & scenario follow-ups, finishing with a written ACS code gap sheet and targeted pre-checkride remediation checklist.
- **Why Prepare With Us (5-card responsive grid matching `GroundSchoolWhyUsSection` rhythm):**
  1. **Real DPE Scenario Questioning, Not Flashcard Memorization** — Examiners test applied risk management and "why?" judgment, not recited definitions.
  2. **20 Years of FAA Instruction (CFI / CFII / MEI)** — Direct 1-on-1 coaching with Edan A. Eisenberg, focused exclusively on your aircraft POH, cross-country route, and weak spots.
  3. **Checkride-Fluent Aviation English Before You Fly to the US** — Rehearse briefing regulations, weather, and airspace cleanly in natural FAA terminology from Israel.
  4. **Protect Your Checkride Budget Abroad** — Preparing thoroughly at home helps prevent a `$700–$1,200` DPE retest fee plus extra hotel nights, airfare changes, and aircraft rental days.
  5. **Actionable ACS Weak-Spot Debrief** — Leave Session 3 knowing the exact `FAA-S-ACS-6C` areas you own and the exact items to tighten before checkride morning.
- **Clear Operational Disclosure:** Brief muted note clarifying that SimDream provides CFI-led checkride oral coaching and mock oral evaluation; the official FAA Practical Test is conducted by an independent FAA Designated Pilot Examiner (DPE).

---

## 6. Left to the Builder

- Exact Lucide icon selection for the 3 session cards and 5 benefit cards (using existing icons from `lucide-react` — zero new dependencies).
- Exact Tailwind spacing/grid breakpoints within `GroundSchoolOralPrepSection.tsx` (must pass `daylight-slate-overrides.test.ts` and Playwright `a11y` with 0 axe violations across `brand`, `cockpit`, `studio`, and mobile).
- Exact Playwright & Vitest assertions covering `ppl-oral` checkout validation, Wix cart creation, `/refund` product recognition, 7-locale script purity, SEO JSON-LD `#course-ppl-oral`, `llms.txt`, and `/ground-school?course=ppl-oral` flow.

---

## 7. Verification Gates Required Before Completion

1. Create live `₪3,000` Wix Stores product on **SimDream-Staging** via `wix_mcp` and verify via `wix_mcp` read-back.
2. `npm run i18n:generate` + `npm run llms:generate`.
3. `npm run lint`, `npm run docs:verify`, `npm run check:unused-exports`, `npm run test:quick`, `npm run test:build`, and Playwright E2E + `a11y` + `usability` (`i18n.spec.ts` + `seo-contract.spec.ts` + ground-school specs).
4. Open PR from `devel/faa-ppl-oral-exam-prep` cut from fresh `origin/main`, enable squash auto-merge, and monitor CI, post-merge `main` `Verify` (incl. Wix immutable preview), and `Prepare semantic release` to 100% green.
