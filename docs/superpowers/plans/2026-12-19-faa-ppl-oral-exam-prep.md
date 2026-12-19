# FAA Private Pilot Oral Exam Preparation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a turnkey **FAA Private Pilot Oral Exam Preparation** 1-on-1 offering (**6 hours · 3 × 2h · ₪500/hour · ₪3,000 VAT included**) to `/ground-school` across all 7 locales with live SimDream-Staging Wix Stores checkout, CRM inquiry tagging, `/refund` lookup recognition, `Course` JSON-LD, AEO FAQ, and `public/llms.txt`.

**Architecture:** Keep `GroundSchoolCourseId` (`'ppl' | 'ifr' | 'cpl'`) scoped to the 3 written-exam classroom tracks (hero tabs, syllabus, materials) and introduce `GroundSchoolOfferingId = GroundSchoolCourseId | 'ppl-oral'` plus `GROUND_SCHOOL_ORAL_PREP` in `lib/ground-school/constants.ts`. Render an always-visible `GroundSchoolOralPrepSection` (`id="oral-exam-prep"`) above registration on `/ground-school`, wired to a live `₪3,000` Wix Stores product on SimDream-Staging and selectable as a 4th checkout/inquiry option (`?course=ppl-oral`).

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS, Zod, Wix Stores / Cart V2 / Forms V4 (via `wix_mcp` on SimDream-Staging), Vitest, Playwright + axe-core.

**Spec:** [faa-ppl-oral-exam-prep-design.md](file:///Users/nathanels/.gemini/antigravity/brain/4a51778e-4bf9-4557-8233-ec6cef87cfbe/faa-ppl-oral-exam-prep-design.md) (committed to `docs/superpowers/specs/2026-12-19-faa-ppl-oral-exam-prep-design.md` on the feature branch).

## Global Constraints

- **Branching & isolation:** Cut `devel/faa-ppl-oral-exam-prep` from freshly fetched `origin/main` in an isolated worktree (never edit/commit on `main`).
- **Wix safety:** Mutate **SimDream-Staging** (`317b0c6d-6608-499a-bb3c-b1c37650e460`) ONLY via `wix_mcp`; never touch live `simdream.co.il` or retired site `4c5e1c7a-163c-48ce-8278-cdc42e4deed4`.
- **Single Source of Truth:** Pricing (`500` ILS/hr, `3_000` ILS total), session structure (`3` sessions × `2` hours = `6` hours), ACS code (`FAA-S-ACS-6C`), and instructor (`Edan A. Eisenberg`, `CFI / CFII / MEI`) live solely in `lib/ground-school/constants.ts`.
- **7-locale & i18n pipeline:** Edit TS sources only and run `npm run i18n:generate` (never hand-edit `public/data/i18n/**/*.json`). Zero `"Wix"` in customer copy, zero DPE checkride pass guarantees, Hebrew 2017 `ktiv male` + hyphenated Latin prefixes (`ב-FAA`, `ב-ACS`), Arabic Western Latin digits (`0–9`, `ar-u-nu-latn`), `<bdi dir="ltr">` around Latin/numeric tokens (`FAA-S-ACS-6C`, `14 CFR 91.213`, `₪500`, `₪3,000`).
- **Budgets & accessibility:** Every modified/created file `<= 400` lines; zero new npm dependencies; Worker `< 14.00 MiB` (no 7-locale TS barrels imported in Server Components or API routes); 0 axe WCAG 2.x AA violations across `brand`, `cockpit` (`classic`/`cobalt`/`squadron`), `studio`, and mobile; buttons via `Button`/`buttonClassName` with `data-ui-control="button"` and `data-button-variant` (no `.sd-card-lift` on buttons).

## Review Focus

1. **Direct deep-link `/ground-school?course=ppl-oral` & client state split:** Visiting `?course=ppl-oral` must NOT crash `resolveGroundSchoolCopy` / `GroundSchoolSyllabusSection` (which index `GROUND_SCHOOL_COURSES[courseId]`), must keep `courseId = 'ppl'` for the written syllabus, and must pre-select `checkoutOfferingId = 'ppl-oral'` showing `₪3,000` in `#register-checkout` — pinned by unit + Playwright E2E tests in Tasks 3 & 5.
2. **Arabic (`ar`) & Hebrew (`he`) cross-script purity + Western digits:** Client-switching `/ground-school` to `ar` must render zero Hebrew letters in `#oral-exam-prep` or checkout pills and format `₪3,000` / `₪500` with Western digits (`0–9`, never `٠–٩`) — pinned by `tests/unit/i18n-audit.test.ts` (Task 2) and `tests/usability/i18n.spec.ts` (Task 5).
3. **`/refund` order lookup for `ppl-oral` Wix Stores orders:** Customers requesting statutory §14ט cancellation on a `₪3,000` Oral Exam Prep order must match `isWixGroundSchoolProductId` → `detectedProductKind: 'pro_flight'` — pinned by `tests/unit/refund.test.ts` (Task 1).
4. **Checkout & Inquiry API validation & note formatting for `ppl-oral`:** `POST /api/ground-school/checkout` and `POST /api/ground-school/inquiries` must accept `'ppl-oral'`, reject unknown IDs (`400`), map to the Staging Wix Stores product UUID (or `WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID` override), and stamp `ppl-oral/FAA-S-ACS-6C` without indexing `GROUND_SCHOOL_COURSES['ppl-oral']` — pinned by `tests/unit/wix-ground-school.test.ts` (Task 1).
5. **Daylight theme (`brand`/`studio`) contrast & Worker bundle rules:** All Tailwind classes in `GroundSchoolOralPrepSection.tsx` must have `html[data-ui="brand"]` overrides in `app/globals.css`, and adding `oralPrep` copy must not leak 7-locale TS barrels into `.wix-worker/worker.js` — pinned by `daylight-slate-overrides.test.ts`, `worker-bundle-rules.test.ts` (Task 3), and Playwright `a11y` (Task 5).

---

### Task 1: Wix Staging Product + SSoT Constants, Types, Validation & Checkout/Refund Wiring

**Files:**
- Modify: `types/index.ts:218-224`
- Modify: `lib/ground-school/constants.ts:1-61`
- Modify: `lib/ground-school/index.ts:1-16`
- Modify: `lib/data/ground-school.ts:1-30`
- Modify: `lib/validation.ts:97-121`
- Modify: `lib/wix/catalog.ts:220-255`
- Modify: `lib/wix/ground-school.ts:36-85,151-193`
- Modify: `.env.example:76-84`
- Modify: `docs/wix/architecture.md:54`
- Modify: `docs/wix/cutover-runbook.md:46`
- Test: `tests/unit/wix-ground-school.test.ts`, `tests/unit/refund.test.ts`, `tests/unit/catalog-integrity.test.ts`

**Interfaces:**
- Consumes: none (first task).
- Produces:
  - `export type GroundSchoolOfferingId = GroundSchoolCourseId | 'ppl-oral';` in `types/index.ts`
  - `export const GROUND_SCHOOL_OFFERING_IDS: readonly GroundSchoolOfferingId[] = ['ppl', 'ifr', 'cpl', 'ppl-oral'];` in `lib/ground-school/constants.ts`
  - `export const GROUND_SCHOOL_ORAL_PREP = { id: 'ppl-oral', acsCode: 'FAA-S-ACS-6C', sessionCount: 3, hoursPerSession: 2, totalHours: 6, hourlyRateIls: 500, tuitionIls: 3_000 } as const;` in `lib/ground-school/constants.ts`
  - `export function getGroundSchoolOfferingTuitionIls(offeringId: GroundSchoolOfferingId): number` in `lib/ground-school/constants.ts`
  - `wixGroundSchoolProductId(courseId?: GroundSchoolOfferingId): string` and `isWixGroundSchoolProductId(id?: string | null): boolean` in `lib/wix/catalog.ts`

- [ ] **Step 1: Provision the `₪3,000` Oral Exam Prep product on SimDream-Staging via `wix_mcp`**

Use `wix_mcp` (`CallWixSiteAPI`, siteId `317b0c6d-6608-499a-bb3c-b1c37650e460`) to inspect an existing Ground School product (`a71327ea-74db-4e7d-951c-f8576768e80a`) for exact Stores schema parity, then create the new product `"FAA Private Pilot Oral Exam Preparation (6h · 1-on-1)"` (`price: 3000`, `currency: ILS`, `productType: digital` or matching existing GS product type, `visible: true`) and read back its assigned UUID.

- [ ] **Step 2: Write failing unit tests for `ppl-oral` constants, Wix checkout/inquiry, and `/refund` lookup**

In `tests/unit/catalog-integrity.test.ts`, assert `GROUND_SCHOOL_ORAL_PREP` matches `{ id: 'ppl-oral', acsCode: 'FAA-S-ACS-6C', sessionCount: 3, hoursPerSession: 2, totalHours: 6, hourlyRateIls: 500, tuitionIls: 3_000 }` and `tuitionIls === totalHours * hourlyRateIls`.
In `tests/unit/wix-ground-school.test.ts`, assert:
  - `createGroundSchoolWixCheckout({ ...base, courseId: 'ppl-oral' })` resolves `amountIls: 3000`, uses `wixGroundSchoolProductId('ppl-oral')`, and stamps `course=ppl-oral/FAA-S-ACS-6C` and `6h / 3x2h` in Cart V2 `note`.
  - `WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID` env override works via `wixGroundSchoolProductId('ppl-oral')`.
  - `submitGroundSchoolWixInquiry({ ...base, courseId: 'ppl-oral' })` tags `pathway` with `PPL-ORAL (FAA-S-ACS-6C)`.
  - `groundSchoolCheckoutSchema` and `groundSchoolInquirySchema` accept `'ppl-oral'` and reject `'invalid-track'`.
In `tests/unit/refund.test.ts`, assert `isWixGroundSchoolProductId(wixGroundSchoolProductId('ppl-oral')) === true` and refund lookup for a `3000` ILS `ppl-oral` order returns `{ status: 'matched', paidIls: 3000, detectedProductKind: 'pro_flight' }`.

- [ ] **Step 3: Run targeted tests to verify they fail**

Run: `npx vitest run tests/unit/catalog-integrity.test.ts tests/unit/wix-ground-school.test.ts tests/unit/refund.test.ts`
Expected: FAIL (missing `GROUND_SCHOOL_ORAL_PREP` / `'ppl-oral'` not in enum/catalog).

- [ ] **Step 4: Implement types, constants, validation, Wix catalog/checkout/inquiry adapters, and env/doc updates**

- `types/index.ts`: add `export type GroundSchoolOfferingId = GroundSchoolCourseId | 'ppl-oral';`.
- `lib/ground-school/constants.ts`, `lib/ground-school/index.ts`, `lib/data/ground-school.ts`: export `GROUND_SCHOOL_OFFERING_IDS`, `GROUND_SCHOOL_ORAL_PREP`, and `getGroundSchoolOfferingTuitionIls(offeringId)`.
- `lib/validation.ts`: widen `courseId` in `groundSchoolInquirySchema` and `groundSchoolCheckoutSchema` to `z.enum(['ppl', 'ifr', 'cpl', 'ppl-oral']).default('ppl')`.
- `lib/wix/catalog.ts`: type `WIX_GROUND_SCHOOL_PRODUCT_IDS` and `GROUND_SCHOOL_PRODUCT_ENV_KEYS` with `GroundSchoolOfferingId`, add `'ppl-oral'` with the newly provisioned SimDream-Staging UUID (`// gitleaks:allow public Wix Stores product UUID`) and `'WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID'`, and iterate `GROUND_SCHOOL_OFFERING_IDS` inside `isWixGroundSchoolProductId`.
- `lib/wix/ground-school.ts`: accept `GroundSchoolOfferingId` in `GroundSchoolWixInquiryInput`, format `courseTag` / `cartNote` cleanly for `'ppl-oral'` using `GROUND_SCHOOL_ORAL_PREP` (without indexing `GROUND_SCHOOL_COURSES['ppl-oral']`), and return `amountIls: getGroundSchoolOfferingTuitionIls(offeringId)`.
- Update `.env.example`, `docs/wix/architecture.md`, and `docs/wix/cutover-runbook.md` to document `WIX_GROUND_SCHOOL_PPL_ORAL_PRODUCT_ID` and `ppl-oral`.

- [ ] **Step 5: Run tests + docs verify**

Run: `npx vitest run tests/unit/catalog-integrity.test.ts tests/unit/wix-ground-school.test.ts tests/unit/refund.test.ts && npm run docs:verify`
Expected: All PASS.

- [ ] **Step 6: Commit**

Commit staged files with `feat(ground-school): add FAA Private Pilot Oral Exam Prep SSoT, Wix Staging product, checkout & refund wiring`.

---

### Task 2: 7-Locale `oralPrep` Copy & Generated i18n Namespace Bundles

**Files:**
- Modify: `lib/ground-school/copy/types.ts:1-128`
- Modify: `lib/ground-school/copy/he.ts`
- Modify: `lib/ground-school/copy/en.ts`
- Modify: `lib/ground-school/copy/ru.ts`
- Modify: `lib/ground-school/copy/fr.ts`
- Modify: `lib/ground-school/copy/ar.ts`
- Modify: `lib/ground-school/copy/es.ts`
- Modify: `lib/ground-school/copy/de.ts`
- Generated: `public/data/i18n/ns/ground-school/*.json` (via `npm run i18n:generate`)
- Test: `tests/unit/i18n-audit.test.ts`

**Interfaces:**
- Consumes: `GROUND_SCHOOL_ORAL_PREP`, `GROUND_SCHOOL_INSTRUCTOR` from Task 1 (`lib/ground-school/constants.ts`).
- Produces: `GroundSchoolCopy['oralPrep']: GroundSchoolOralPrepCopy` in `lib/ground-school/copy/types.ts`:
  ```ts
  export interface GroundSchoolOralPrepCopy {
    badge: string;
    title: string;
    subtitle: string;
    priceCardLabel: string;
    hourlyRateNote: string;
    sessionsMeta: string;
    deliveryMeta: string;
    primaryCta: string;
    inquiryCta: string;
    sessionsTitle: string;
    sessions: Array<{ sessionTag: string; title: string; description: string }>; // length 3
    whyUsTitle: string;
    benefits: Array<{ title: string; description: string }>; // length 5
    checkoutOptionLabel: string;
    checkoutTitle: string;
    checkoutSubtitle: string;
    tuitionLabel: string;
    tuitionDetail: string;
    disclosureNote: string;
  }
  ```

- [ ] **Step 1: Read relevant `simdream-copy-i18n` reference sheets before authoring copy**

Read `.agents/skills/simdream-copy-i18n/references/native-aviation-localization.md` and `references/hebrew-operational-ste.md` so all 7 locales match SimDream's operational ground-school register.

- [ ] **Step 2: Write failing audit assertions in `tests/unit/i18n-audit.test.ts`**

Assert across all 7 locales of `GROUND_SCHOOL_COPY`:
- `oralPrep.sessions` has length `3` and `oralPrep.benefits` has length `5`, all non-empty.
- `oralPrep` contains zero `"wix"`, zero `"guarantee"` / pass-guarantee claims, zero bare `"PHAK"`/`"ACS"` jargon leaks without explanation in non-English locales, zero Eastern Arabic-Indic digits (`[\u0660-\u0669]`) in `ar`, zero Hebrew characters (`[\u0590-\u05FF]`) in `ar`, and zero Arabic characters (`[\u0600-\u06FF]`) in `he`.
- `oralPrep` pricing strings reference `GROUND_SCHOOL_ORAL_PREP.hourlyRateIls` (`500`) and `GROUND_SCHOOL_ORAL_PREP.totalHours` (`6`).

- [ ] **Step 3: Run `i18n-audit.test.ts` to verify failure**

Run: `npx vitest run tests/unit/i18n-audit.test.ts`
Expected: FAIL (`oralPrep` undefined).

- [ ] **Step 4: Extend `GroundSchoolCopy` and author native 7-locale `oralPrep` copy**

- Add `GroundSchoolOralPrepCopy` to `lib/ground-school/copy/types.ts` and add `oralPrep: GroundSchoolOralPrepCopy` to `GroundSchoolCopy`.
- Populate `oralPrep` in `he.ts`, `en.ts`, `ru.ts`, `fr.ts`, `ar.ts`, `es.ts`, `de.ts` using registry constants (`GROUND_SCHOOL_ORAL_PREP`) for numbers (`3`, `2`, `6`, `500`, `3,000`), keeping every file `<= 400` lines (if any locale file approaches 400 lines, split `oralPrep` cleanly into `lib/ground-school/copy/oral-prep/{he,en,ru,fr,ar,es,de}.ts` and import it into each locale's `GroundSchoolCopy` object — note existing locale files are ~358 lines, so splitting `lib/ground-school/copy/oral-prep/{he,en,ru,fr,ar,es,de}.ts` guarantees every single file stays well under 400 lines!).
- Run `npm run i18n:generate` to regenerate `public/data/i18n/ns/ground-school/*.json`.

- [ ] **Step 5: Run `i18n-audit.test.ts` and `lint`**

Run: `npx vitest run tests/unit/i18n-audit.test.ts && npm run lint`
Expected: All PASS.

- [ ] **Step 6: Commit**

Commit staged TS copy modules + regenerated `public/data/i18n/ns/ground-school/*.json` with `feat(i18n): add 7-locale FAA Private Pilot Oral Exam Prep copy`.

---

### Task 3: `GroundSchoolOralPrepSection` Component + `/ground-school` Checkout & Inquiry Integration

**Files:**
- Modify: `components/ground-school/format-tuition.ts:1-22`
- Create: `components/ground-school/GroundSchoolOralPrepSection.tsx` (`<= 220` lines)
- Modify: `components/ground-school/GroundSchoolView.tsx:1-122`
- Modify: `components/ground-school/GroundSchoolRegistrationSection.tsx:1-81`
- Modify: `components/ground-school/GroundSchoolCheckoutCard.tsx:1-229`
- Modify: `components/ground-school/GroundSchoolInquiryCard.tsx:1-180`
- Test: `tests/unit/daylight-slate-overrides.test.ts`, `tests/unit/worker-bundle-rules.test.ts`, `tests/unit/wix-ground-school.test.ts`

**Interfaces:**
- Consumes: `GroundSchoolOfferingId`, `GROUND_SCHOOL_OFFERING_IDS`, `GROUND_SCHOOL_ORAL_PREP`, `getGroundSchoolOfferingTuitionIls` (Task 1); `GroundSchoolCopy['oralPrep']` (Task 2).
- Produces:
  - `formatGroundSchoolTuition(language: Language, offeringId?: GroundSchoolOfferingId): string` and `formatGroundSchoolIls(language: Language, amountIls: number): string` in `components/ground-school/format-tuition.ts`
  - `GroundSchoolOralPrepSection({ copy, language, onSelectCheckout, onSelectInquiry }: GroundSchoolOralPrepSectionProps)` in `components/ground-school/GroundSchoolOralPrepSection.tsx`

- [ ] **Step 1: Write failing unit tests for tuition formatting and `GroundSchoolOralPrepSection` rendering**

Add unit test in `tests/unit/wix-ground-school.test.ts` verifying:
- `formatGroundSchoolTuition('he', 'ppl-oral')`, `formatGroundSchoolTuition('en', 'ppl-oral')`, and `formatGroundSchoolTuition('ar', 'ppl-oral')` format `3,000` ILS with Western Latin digits in `ar`.
- Server-rendering `GroundSchoolOralPrepSection` in `'en'`, `'he'`, and `'ar'` renders `id="oral-exam-prep"`, the `₪3,000` total, `3` session items, `5` benefit cards, `data-ui-control="button"` CTAs, and zero Hebrew characters in `'ar'`.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/wix-ground-school.test.ts`
Expected: FAIL (`GroundSchoolOralPrepSection` missing / `'ppl-oral'` unsupported in `formatGroundSchoolTuition`).

- [ ] **Step 3: Implement `format-tuition.ts`, `GroundSchoolOralPrepSection.tsx`, and wire `checkoutOfferingId` across `/ground-school`**

- `components/ground-school/format-tuition.ts`: accept `GroundSchoolOfferingId` via `getGroundSchoolOfferingTuitionIls(offeringId)` and export `formatGroundSchoolIls(language, amountIls)` for formatting `GROUND_SCHOOL_ORAL_PREP.hourlyRateIls` (`₪500`).
- `components/ground-school/GroundSchoolOralPrepSection.tsx`: build accessible `<section id="oral-exam-prep" aria-labelledby="ground-school-oral-prep-title">` with:
  - Turnkey Price Card (`formatGroundSchoolTuition(language, 'ppl-oral')`, `hourlyRateNote`, `sessionsMeta`, `deliveryMeta`, `GROUND_SCHOOL_INSTRUCTOR`, primary `Button` invoking `onSelectCheckout`, secondary `Button` invoking `onSelectInquiry`).
  - 3-column responsive `<ol>` for `oralPrep.sessions` (`FAA-S-ACS-6C` 3-session blueprint).
  - 5-card responsive `<ol>` for `oralPrep.benefits` (matching `GroundSchoolWhyUsSection` visual rhythm using only `html[data-ui="brand"]`-overridden slate/sky/emerald/amber classes).
  - Muted DPE disclosure footer (`oralPrep.disclosureNote`).
- `components/ground-school/GroundSchoolView.tsx`:
  - Keep `courseId: GroundSchoolCourseId` (`'ppl' | 'ifr' | 'cpl'`) for hero/syllabus/materials.
  - Add `checkoutOfferingId: GroundSchoolOfferingId` (default `'ppl'`, initialized to `'ppl-oral'` when `?course=ppl-oral` is present in URL without crashing `resolveGroundSchoolCopy`).
  - `selectCourse(next)` updates both `courseId` and `checkoutOfferingId` + `?course=`.
  - `selectCheckoutOffering(next)` updates `checkoutOfferingId` (and also `courseId` if `next !== 'ppl-oral'`) + `?course=`.
  - `handleSelectOralCheckout` / `handleSelectOralInquiry` set `checkoutOfferingId = 'ppl-oral'`, update `?course=ppl-oral`, and scroll smoothly to `#register-checkout` / `#enrollment`.
  - Render `<GroundSchoolOralPrepSection ... />` right above `<GroundSchoolRegistrationSection ... />`.
- `components/ground-school/GroundSchoolRegistrationSection.tsx`, `GroundSchoolCheckoutCard.tsx`, `GroundSchoolInquiryCard.tsx`:
  - Accept `offeringId?: GroundSchoolOfferingId` (preserving backward-compatible `courseId?: GroundSchoolOfferingId` prop if called in tests) and `onSelectOffering?: (id: GroundSchoolOfferingId) => void`.
  - Render all 4 `GROUND_SCHOOL_OFFERING_IDS` pills in `GroundSchoolCheckoutCard` (`copy.courseTabs[id].tabLabel` for written tracks, `copy.oralPrep.checkoutOptionLabel` for `'ppl-oral'`, with `data-testid={`ground-school-checkout-${id}`}`).
  - When `'ppl-oral'` is active, display `copy.oralPrep.checkoutTitle`, `copy.oralPrep.checkoutSubtitle`, `copy.oralPrep.tuitionLabel`, `copy.oralPrep.tuitionDetail`, and `formatGroundSchoolTuition(language, 'ppl-oral')`.

- [ ] **Step 4: Run unit & invariant checks**

Run: `npx vitest run tests/unit/wix-ground-school.test.ts tests/unit/daylight-slate-overrides.test.ts tests/unit/worker-bundle-rules.test.ts && npm run lint`
Expected: All PASS (0 slate-override gaps, 0 Worker bundle leaks, 0 TS errors).

- [ ] **Step 5: Commit**

Commit staged UI & test files with `feat(ground-school): add GroundSchoolOralPrepSection and ppl-oral checkout/inquiry flow`.

---

### Task 4: SEO (`Course` JSON-LD, Keywords), 7-Locale `page-faqs` & `public/llms.txt`

**Files:**
- Modify: `lib/seo/page-faqs/types.ts:60-94`
- Modify: `lib/seo/page-faqs/{he,en,ru,fr,ar,es,de}.ts`
- Modify: `lib/seo/locales/{he,en,ru,fr,ar,es,de}.ts` (append localized oral-exam keywords to `groundSchool.keywords` only)
- Modify: `lib/seo/page-structured-data-nodes.ts:78-155`
- Modify: `lib/seo/llms-txt.ts:32-38,93-130,220-265`
- Generated: `public/data/i18n/ns/page-faqs/*.json` (via `npm run i18n:generate`), `public/llms.txt` (via `npm run llms:generate`)
- Test: `tests/unit/seo-integrity.test.ts`, `tests/unit/llms-txt.test.ts`, `tests/unit/i18n-audit.test.ts`

**Interfaces:**
- Consumes: `GROUND_SCHOOL_ORAL_PREP`, `GROUND_SCHOOL_INSTRUCTOR` (Task 1).
- Produces:
  - `PAGE_FAQ_FACTS.{gsPplOralPrice, gsPplOralHourlyRate, gsPplOralHours, gsPplOralSessions}` in `lib/seo/page-faqs/types.ts`
  - `#course-ppl-oral` `Course` JSON-LD node inside `buildGroundSchoolCoursesNode` (`courseCode: 'FAA-S-ACS-6C'`, `price: '3000'`, `ILS`)
  - Updated `public/llms.txt` and `public/data/i18n/ns/page-faqs/*.json`

- [ ] **Step 1: Write failing unit assertions in `tests/unit/seo-integrity.test.ts` and `tests/unit/llms-txt.test.ts`**

- In `tests/unit/seo-integrity.test.ts`:
  - Add `GROUND_SCHOOL_ORAL_PREP.tuitionIls` (`3000`) and `GROUND_SCHOOL_ORAL_PREP.hourlyRateIls` (`500`) to `knownPrices`.
  - Assert `buildGroundSchoolCoursesNode('en', ...)` emits 4 `Course` items including `#course-ppl-oral` with `courseCode: 'FAA-S-ACS-6C'` and `offers.price: '3000'`.
- In `tests/unit/llms-txt.test.ts`:
  - Assert `public/llms.txt` contains `FAA Private Pilot Oral Exam Preparation`, `FAA-S-ACS-6C`, `₪3,000`, and `₪500/hour`.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx vitest run tests/unit/seo-integrity.test.ts tests/unit/llms-txt.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `PAGE_FAQ_FACTS`, 7-locale oral-prep FAQ & keywords, `Course` JSON-LD, and `llms.txt`**

- `lib/seo/page-faqs/types.ts`: expose `gsPplOralPrice`, `gsPplOralHourlyRate`, `gsPplOralHours`, `gsPplOralSessions` derived from `GROUND_SCHOOL_ORAL_PREP`.
- `lib/seo/page-faqs/{he,en,ru,fr,ar,es,de}.ts`: add 1 concise, direct-answer Oral Exam Prep FAQ entry to `groundSchool.faqs` referencing `PAGE_FAQ_FACTS.gsPplOral*` and DPE disclaimer.
- `lib/seo/locales/{he,en,ru,fr,ar,es,de}.ts`: append 2 native Private Pilot Oral Exam keywords to `groundSchool.keywords` (leaving `title` and `description` untouched per design).
- `lib/seo/page-structured-data-nodes.ts`: append the 4th `ListItem` (`#course-ppl-oral`, `@type: 'Course'`, `courseCode: GROUND_SCHOOL_ORAL_PREP.acsCode`, `price: String(GROUND_SCHOOL_ORAL_PREP.tuitionIls)`, `ILS`, `instructor` Edan A. Eisenberg) inside `buildGroundSchoolCoursesNode`.
- `lib/seo/llms-txt.ts`: add the turnkey Oral Exam Prep line under Ground School and reference oral exam prep in the Occasion & Buyer-Intent Quick-Match table.
- Run `npm run i18n:generate && npm run llms:generate`.

- [ ] **Step 4: Run SEO, llms.txt & i18n audit tests**

Run: `npx vitest run tests/unit/seo-integrity.test.ts tests/unit/llms-txt.test.ts tests/unit/i18n-audit.test.ts && npm run lint`
Expected: All PASS.

- [ ] **Step 5: Commit**

Commit staged SEO/FAQ/`llms.txt` files with `feat(seo): add FAA Private Pilot Oral Exam Prep Course JSON-LD, 7-locale FAQ, and llms.txt coverage`.

---

### Task 5: Playwright E2E, a11y, Usability Verification & PR Delivery

**Files:**
- Modify: `tests/e2e/seo-contract.spec.ts`
- Add repo copies of approved spec & plan: `docs/superpowers/specs/2026-12-19-faa-ppl-oral-exam-prep-design.md`, `docs/superpowers/plans/2026-12-19-faa-ppl-oral-exam-prep.md`

**Interfaces:**
- Consumes: All deliverables from Tasks 1–4.
- Produces: Verified green PR merged to `main` with post-merge `Verify` (incl. Wix immutable preview) and `Prepare semantic release` green.

- [ ] **Step 1: Extend `tests/e2e/seo-contract.spec.ts` for `#oral-exam-prep`, `#course-ppl-oral` JSON-LD, and `?course=ppl-oral`**

Add assertions verifying:
- `/ground-school` Course JSON-LD includes `FAA-S-ACS-6C` (`3000` ILS) alongside `PAR`, `IRA`, `CAX`.
- `/ground-school?course=ppl-oral` renders visible `#oral-exam-prep` section and pre-selects `[data-testid="ground-school-checkout-ppl-oral"]` (`aria-pressed="true"`) with `3,000` formatted in `#register-checkout`.
- Non-JS SSR `GET /en/ground-school` includes English Oral Exam Prep heading and `FAA-S-ACS-6C` in initial HTML.

- [ ] **Step 2: Run full local verification gates**

Run:
1. `npm run lint`
2. `npm run docs:verify`
3. `GIT_CONFIG_GLOBAL=/dev/null npm run check:unused-exports`
4. `npm run test:quick`
5. `npm run test:build`
6. `PW_PORT=3815 npx playwright test --project=chromium tests/e2e/seo-contract.spec.ts --project=usability tests/usability/i18n.spec.ts --project=a11y --grep "ground-school"`

Expected: 0 errors, 0 unused exports, 100% Vitest + Playwright E2E/usability/a11y PASS (0 axe violations).

- [ ] **Step 3: Commit E2E + docs, push `devel/faa-ppl-oral-exam-prep`, open PR with squash auto-merge, and monitor to 100% green**

- Push branch, open PR via `gh pr create`, arm `gh pr merge <PR#> --auto --squash --delete-branch`.
- Monitor PR `Verify` (including Wix Worker budget, Vitest, E2E, Web quality) → squash merge → post-merge `main` `Verify` (including Wix immutable preview + live smoke check) → downstream `Prepare semantic release` to 100% green.
- Clean up temporary worktree & branch after merge.
