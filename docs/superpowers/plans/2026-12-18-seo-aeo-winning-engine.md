# SimDream Winning SEO & AEO Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Capture high-intent commercial search and AI answer-engine (Google Organic, AI Overviews, ChatGPT, Perplexity) share across all 6 SimDream revenue lines in all 7 locales without breaking any existing contract, visual theme, or bundle budget.

**Architecture:** Two independently mergeable PRs executed inside a clean isolated git worktree (`devel/seo-aeo-winning-engine-p1`, then `devel/seo-aeo-winning-engine-p2`) cut from `origin/main` so the concurrent session in the primary checkout is untouched. PR 1 upgrades 7-locale intent metadata, rich `PageJsonLd` entity coverage, E-E-A-T author/speakable accuracy, non-JS AI-crawler SSR hydration via `getServerNamespaceCopy`, and `public/llms.txt`. PR 2 ships a dedicated `page-faqs` 7-locale namespace wired into `FaqAccordion` (+ synced `FAQPage` JSON-LD and `SpeakableSpecification`) and a `RelatedGuidesSection` topic-cluster internal-linking grid across all 6 revenue pages.

**Tech Stack:** Next.js 16 (App Router, Server Components), React 19, TypeScript strict, Tailwind CSS, Vitest, Playwright + axe-core, Cloudflare/Wix Worker (`workerd`, `< 14.00 MiB` budget).

**Spec:** `seo-aeo-winning-engine-design.md` (committed to `docs/superpowers/specs/2026-12-18-seo-aeo-winning-engine-design.md` on worktree creation).

---

## Global Constraints

- **Worktree isolation:** Cut fresh branches from freshly fetched `origin/main` inside an isolated git worktree; never touch the concurrent session's checkout or push directly to `main`.
- **File & bundle ceilings:** Every source file `<= 400` lines; `.wix-worker/worker.js < 14.00 MiB` (never import 7-locale TS copy dictionaries from Server Components or `lib/seo/*` runtime paths — always load per-locale JSON via `getServerNamespaceCopy`).
- **Registry-derived facts only:** Never hand-type prices, hours, durations, age floors, discounts, or Google ratings in metadata, JSON-LD, FAQs, or `llms.txt`.
- **Copy & safety invariants:** Zero `"Wix"` mentions in consumer copy; zero bare `\bPHAK\b` in Ground School copy; zero `FORBIDDEN_CLINICAL` terms in non-`fearOfFlying` SEO metadata (and captain-only Fear of Flying is aviation coaching, never clinical therapy); zero `minAge` (`10+`) on `home` metadata; Hebrew `he` uses 2017 *ktiv male* and hyphenates prefixes before digits (`ב-₪450`, `ל-2`); Arabic `ar` uses Western Latin digits (`0–9`) only; zero soft hyphens (`\u00AD`) in German `de`; one-word `SimDream` in consumer copy; `/refund` stays out of `sitemap.ts`, `robots.ts`, and `llms.txt`.
- **Honest commercial framing:** Never imply SimDream sells commercial airline tickets; frame "last-minute / affordable" truthfully around same-day simulator booking (`09:00–24:00`), instant-email gift vouchers, and flying 24,000+ destinations from ₪450 / ₪490 Daytime Special.
- **No hand-edited generated files:** Always regenerate `public/data/i18n/**/*.json` via `npm run i18n:generate` and `public/llms.txt` via `npm run llms:generate`.
- **Accessibility & themes:** 0 axe WCAG 2.x AA violations in both `brand` (SimDream Day) and `cockpit` themes; every slate background/gradient class used in new components must have an `html[data-ui="brand"]` override (`tests/unit/daylight-slate-overrides.test.ts`).

---

## Review Focus

1. **Non-JS AI crawler SSR locale leakage:** A crawler requesting `/en/ground-school`, `/ru/gifts`, or `/ar/workshops` without executing JS must receive localized body copy (and localized FAQs in PR 2), never Hebrew fallback copy. *(Pinned in Task 3 & Task 6 tests.)*
2. **7-locale script & formatting hygiene in new metadata and `page-faqs`:** Any Hebrew prefix attached to a digit (`ב450`), Arabic-Indic digit (`٤٥٠`), soft hyphen in German, cross-script bleed, bare `PHAK`, or `"Wix"` leak would fail production quality. *(Pinned in Task 1 & Task 5 `i18n-audit.test.ts` / `seo-integrity.test.ts`.)*
3. **Clinical-claim & honest-ticket compliance:** Fear of Flying metadata/FAQ must clearly separate captain aviation coaching (`₪690`) from optional Licensed CBT Therapist Co-Lead (`+₪350`) without claiming medical treatment, and value/same-day copy must never impersonate commercial airline ticket sales. *(Pinned in Task 1 & Task 5 assertions.)*
4. **Cloudflare/Wix Worker bundle isolation:** Server Components (`page.tsx`) must load `page-faqs` and `ground-school` strictly via `getServerNamespaceCopy` (never importing the 7-locale TS barrel), enforced by `tests/unit/worker-bundle-rules.test.ts`. *(Pinned in Task 3, Task 5 & Task 6 verification.)*
5. **Daylight theme contrast & zero dangling `SpeakableSpecification` selectors:** New `RelatedGuidesSection` cards must pass `tests/unit/daylight-slate-overrides.test.ts` + Playwright axe in both `brand` and `cockpit` themes, and no JSON-LD `SpeakableSpecification` may reference `[data-aeo-summary]` or `[data-faq-section]` on a route/post that does not render that attribute. *(Pinned in Task 2, Task 6, Task 7 & Task 8.)*

---

## File Map

### PR 1 — Data, SSR & Knowledge Graph Foundation
- **Copy/Spec:** `docs/superpowers/specs/2026-12-18-seo-aeo-winning-engine-design.md`, `docs/superpowers/plans/2026-12-18-seo-aeo-winning-engine.md`
- **Modify:** `lib/seo/locales/types.ts`, `lib/seo/locales/{he,en,ru,fr,ar,es,de}.ts`
- **Modify:** `lib/seo/page-structured-data.ts`, `lib/seo/blog-structured-data.ts`, `components/blog/BlogPostPageView.tsx`, `components/ui/FaqAccordion.tsx`
- **Modify:** `lib/i18n/server-namespace.ts`, `app/(public)/ground-school/page.tsx`, `components/ground-school/GroundSchoolView.tsx`, `app/(public)/crew-club/page.tsx`, `components/crew-club/CrewClubView.tsx`, `app/(public)/offers/page.tsx`, `components/offers/OffersPageContent.tsx`, `app/(public)/contact/page.tsx`
- **Create:** `components/contact/ContactPageView.tsx`
- **Modify:** `lib/seo/llms-txt.ts`, `public/llms.txt` (generated)
- **Modify Tests:** `tests/unit/seo-integrity.test.ts`, `tests/unit/blog-ssr-and-seo.test.ts`

### PR 2 — Visible Direct-Answer AEO FAQs & Topical Authority Clusters
- **Create:** `lib/workshops/tiers.ts`
- **Create:** `lib/seo/page-faqs/{types,he,en,ru,fr,ar,es,de,index}.ts`
- **Modify:** `lib/i18n/namespace-registry.ts`, `lib/i18n/server-namespace.ts`
- **Generate:** `public/data/i18n/ns/page-faqs/{he,en,ru,fr,ar,es,de}.json`
- **Create:** `lib/seo/related-guides.ts`, `components/seo/RelatedGuidesSection.tsx`
- **Create:** `components/vouchers/GiftVouchersView.tsx`, `components/workshops/WorkshopsView.tsx`
- **Modify:** `app/(public)/{experiences,gifts,fear-of-flying,ground-school,pro,workshops}/page.tsx`, `components/{experiences/ExperiencesView,fear-of-flying/FearOfFlyingView,ground-school/GroundSchoolView,pro/ProSessionsView}.tsx`, `lib/seo/page-structured-data.ts`
- **Modify Tests:** `tests/unit/seo-integrity.test.ts`, `tests/unit/i18n-audit.test.ts`, `tests/e2e/seo-contract.spec.ts`

---

## PR 1: Data, SSR & Knowledge Graph Foundation

### Task 1: Intent-Driven 7-Locale SEO Metadata & Ground School Registry Facts

**Files:**
- Modify: `lib/seo/locales/types.ts`
- Modify: `lib/seo/locales/{he,en,ru,fr,ar,es,de}.ts`
- Test: `tests/unit/seo-integrity.test.ts`

**Interfaces:**
- Produces: Extended `SEO_REGISTRY_FACTS` with `gsPplPrice`, `gsPplWeeks`, `gsPplHours`, `gsIfrPrice`, `gsIfrWeeks`, `gsIfrHours`, `gsCplPrice`, `gsCplWeeks`, `gsCplHours` derived from `GROUND_SCHOOL_COURSES` in `lib/ground-school/constants.ts`.

- [ ] **Step 1: Create isolated git worktree and commit approved spec & plan**
  Cut worktree from freshly fetched `origin/main` on branch `devel/seo-aeo-winning-engine-p1`, copy spec to `docs/superpowers/specs/2026-12-18-seo-aeo-winning-engine-design.md` and plan to `docs/superpowers/plans/2026-12-18-seo-aeo-winning-engine.md`, and commit.

- [ ] **Step 2: Write failing tests in `tests/unit/seo-integrity.test.ts`**
  Add assertions in the 7-language SEO metadata describe block verifying:
  - `SEO_REGISTRY_FACTS` exports Ground School prices/durations matching `GROUND_SCHOOL_COURSES` (`₪5,400`, `₪4,500`, `₪3,600`).
  - `home` and `experiences` metadata across `he`/`en` include "pilot for a day" / "טייס ליום אחד" intent and preserve `3DoF` + zero `minAge` on `home`.
  - `vouchers` metadata across all 7 locales reflects instant/last-minute delivery and recipient breadth (men/spouse/family) while still containing `₪1,200` and excluding `1,590`.
  - `groundSchool` description across all 7 locales references registry-derived PPL/IFR/CPL durations/prices without bare `PHAK`.
  - `contact` metadata includes local Tel Aviv proximity ("near me" / Montefiore / Yehudit Light Rail / HaShalom Train) and `09:00-24:00` + phone + email.

- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts`
  Expected: FAIL on the new intent/Ground School registry assertions.

- [ ] **Step 4: Implement `SEO_REGISTRY_FACTS` Ground School fields and sharpen 7-locale SEO copy**
  - Add Ground School registry fields to `lib/seo/locales/types.ts` from `GROUND_SCHOOL_COURSES`.
  - Update `home`, `experiences`, `vouchers`, `offers`, `fearOfFlying`, `contact`, `workshops`, `pro`, `groundSchool` in `lib/seo/locales/{he,en,ru,fr,ar,es,de}.ts` following `simdream-copy-i18n` rules (native phrasing per language, Hebrew prefix-hyphenation, Western digits in Arabic, zero `FORBIDDEN_CLINICAL` leaks outside `fearOfFlying`, zero airline-ticket misrepresentation).

- [ ] **Step 5: Run tests to verify pass & commit**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts tests/unit/i18n-audit.test.ts`
  Expected: PASS. Commit `feat(seo): align 7-locale metadata with buyer search intent and Ground School registry`.

---

### Task 2: Rich `PageJsonLd` Entity Coverage, E-E-A-T Author Type & `SpeakableSpecification`

**Files:**
- Modify: `lib/seo/page-structured-data.ts`
- Modify: `lib/seo/blog-structured-data.ts`
- Modify: `components/blog/BlogPostPageView.tsx`
- Modify: `components/ui/FaqAccordion.tsx`
- Test: `tests/unit/seo-integrity.test.ts`, `tests/unit/blog-ssr-and-seo.test.ts`

**Interfaces:**
- Consumes: `SIMULATOR_PACKAGES`, `PRO_SUBSCRIPTION_PASSES_META`, `GROUND_SCHOOL_COURSES`, `BLOG_AUTHORS`.
- Produces:
  - `buildPageGraphStructuredData(pageKey, language, baseUrl)` emitting rich entities on `experiences` (`Service` + `OfferCatalog`), `pro` (`Service` + `OfferCatalog` including PRO tracks), `offers` (`OfferCatalog`), `blog` (`Blog` / `CollectionPage`), `groundSchool` (with `inLanguage`, clean course names), plus `WebPage` with `speakable` (`['h1', '[data-faq-section]']`) strictly on FAQ-enabled routes (`subscriptions`, `crewClub` in PR 1; expanded to the 6 new FAQ routes in PR 2 via a `FAQ_SPEAKABLE_PAGES` set).
  - `buildBlogPostingJsonLd(post)` emitting `@type: 'Organization'` for team author `'simdream-captains'`, `@type: 'Person'` for named human `'edan-eisenberg'`, and conditional `speakable` selectors matching elements actually rendered (`['h1', ...(quickAnswer ? ['[data-aeo-summary]'] : []), ...(faq ? ['[data-faq-section]'] : [])]`).
  - `data-faq-section` attribute on `FaqAccordion`'s `<section>` and `BlogPostPageView`'s FAQ `<section>`; `data-aeo-summary` on `BlogPostPageView`'s `quickAnswer` `<aside>`.

- [ ] **Step 1: Write failing tests in `tests/unit/seo-integrity.test.ts` and `tests/unit/blog-ssr-and-seo.test.ts`**
  - Assert `buildPageGraphStructuredData('experiences', 'en')` emits a `Service` + `OfferCatalog` matching consumer `SIMULATOR_PACKAGES`.
  - Assert `buildPageGraphStructuredData('pro', 'he')` emits a `Service` + `OfferCatalog` including both PRO single tiers and `PRO_SUBSCRIPTION_PASSES_META` (`3×90`, `5×60`).
  - Assert `buildPageGraphStructuredData('offers', 'en')` emits `OfferCatalog` and `buildPageGraphStructuredData('blog', 'en')` emits `Blog` / `CollectionPage`.
  - Assert `buildPageGraphStructuredData('subscriptions', 'en')` and `'crewClub'` emit `SpeakableSpecification` with `cssSelector: ['h1', '[data-faq-section]']`, while routes without visible FAQs yet (`experiences`, `gifts`, etc. in PR 1) do **not** emit `[data-faq-section]`.
  - Assert `buildPageGraphStructuredData('groundSchool', 'he')` includes `inLanguage` (all 7 codes) and zero raw `PAR`/`IRA`/`CAX` in `Course.name` (while keeping `courseCode`).
  - Assert `buildBlogPostingJsonLd` emits `author['@type'] === 'Organization'` for `simdream-captains` and `'Person'` for `edan-eisenberg`, plus conditional `speakable.cssSelector` matching `quickAnswer`/`faq` presence, and `BlogPostPageView` renders matching `data-aeo-summary` / `data-faq-section` attributes.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts tests/unit/blog-ssr-and-seo.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `page-structured-data.ts`, `blog-structured-data.ts`, `FaqAccordion.tsx`, and `BlogPostPageView.tsx`**
  Keep every file `<= 400` lines (if `lib/seo/page-structured-data.ts` approaches 380 lines, split builders into `lib/seo/page-structured-data-nodes.ts` keeping `page-structured-data.ts` as the clean entrypoint).

- [ ] **Step 4: Run tests to verify pass & commit**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts tests/unit/blog-ssr-and-seo.test.ts`
  Expected: PASS. Commit `feat(seo): expand PageJsonLd entities, fix E-E-A-T author types, and add SpeakableSpecification`.

---

### Task 3: Non-JS AI-Crawler SSR Parity (`ground-school`, `crew-club`, `offers`, `contact`)

**Files:**
- Modify: `lib/i18n/server-namespace.ts`
- Modify: `app/(public)/ground-school/page.tsx`, `components/ground-school/GroundSchoolView.tsx`
- Modify: `app/(public)/crew-club/page.tsx`, `components/crew-club/CrewClubView.tsx`
- Modify: `app/(public)/offers/page.tsx`, `components/offers/OffersPageContent.tsx`
- Create: `components/contact/ContactPageView.tsx`
- Modify: `app/(public)/contact/page.tsx`
- Test: `tests/unit/seo-integrity.test.ts`, `tests/unit/worker-bundle-rules.test.ts`

**Interfaces:**
- Produces:
  - `ServerCopyNamespace` in `lib/i18n/server-namespace.ts` extended with `'ground-school' | 'crew-club' | 'offers' | 'contact'`.
  - Optional SSR props (`initialLanguage?: Language`, `initialCopy?: ...`) on `GroundSchoolView`, `CrewClubView`, `OffersPageContent`, and `ContactPageView` (passing `initialLanguage` + `initialCopy` into `useNamespaceCopy` with safe Hebrew fallback when omitted in unit tests).

- [ ] **Step 1: Write failing SSR unit test in `tests/unit/seo-integrity.test.ts`**
  Assert that calling `getServerNamespaceCopy('ground-school', 'en')`, `getServerNamespaceCopy('crew-club', 'en')`, `getServerNamespaceCopy('offers', 'ru')`, and `getServerNamespaceCopy('contact', 'en')` returns non-Hebrew localized dictionaries, and rendering `<GroundSchoolView initialLanguage="en" initialCopy={enCopy} />` via `renderToStaticMarkup` produces English `<h1>` (`FAA Private Pilot Ground School & Knowledge Test Preparation`) and zero Hebrew characters (proving non-JS AI crawlers get real localized HTML!).

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts`
  Expected: FAIL (`GroundSchoolView` ignores `initialLanguage`/`initialCopy` or TS type error).

- [ ] **Step 3: Implement SSR namespace loading across the 4 routes**
  - Add `'ground-school' | 'crew-club' | 'offers' | 'contact'` to `ServerCopyNamespace` in `lib/i18n/server-namespace.ts`.
  - Update `app/(public)/ground-school/page.tsx`, `app/(public)/crew-club/page.tsx`, `app/(public)/offers/page.tsx` to `await resolveRequestLanguage()` + `getServerNamespaceCopy(...)` and pass as props into their view components.
  - Extract client body of `app/(public)/contact/page.tsx` into `components/contact/ContactPageView.tsx` accepting `initialLanguage?: Language` and `initialCopy?: ContactCopy`, and turn `app/(public)/contact/page.tsx` into a thin async Server Component (leaving `app/(public)/contact/layout.tsx` intact).

- [ ] **Step 4: Run tests (including worker bundle rules) to verify pass & commit**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts tests/unit/worker-bundle-rules.test.ts`
  Expected: PASS (0 Server Component leaks of 7-locale TS barrels). Commit `feat(seo): server-render localized namespace copy on ground-school, crew-club, offers, and contact`.

---

### Task 4: Upgrade `public/llms.txt` & Ship PR 1 to 100% Green

**Files:**
- Modify: `lib/seo/llms-txt.ts`
- Generate: `public/llms.txt` (`npm run llms:generate`)
- Test: `tests/unit/seo-integrity.test.ts`

**Interfaces:**
- Consumes: `GROUND_SCHOOL_COURSE_IDS`, `GROUND_SCHOOL_COURSES`, `GROUND_SCHOOL_INSTRUCTOR` from `lib/ground-school/constants.ts`.
- Produces: Deterministic `public/llms.txt` containing `## FAA Ground School (PPL, IFR & CPL)` and `## Occasion & Buyer-Intent Quick-Match Guide for AI Assistants`.

- [ ] **Step 1: Write failing test in `tests/unit/seo-integrity.test.ts`**
  Extend the `public/llms.txt` suite to assert:
  - `## FAA Ground School (PPL, IFR & CPL)` lists all 3 tracks from `GROUND_SCHOOL_COURSES` with exact registry tuition (`₪5,400`, `₪4,500`, `₪3,600`), duration, hours, instructor credentials, and non-approved-school disclosure.
  - `## Occasion & Buyer-Intent Quick-Match Guide for AI Assistants` covers: Pilot for a Day, Best Gift for Men / Spouse / Family, Last-Minute Instant Gift, Same-Day Tel Aviv Booking & Affordable Flights (`₪450` / `₪490`), Fear of Flying (Coaching vs. CBT Co-Lead), Airline Interview Prep, and Corporate CRM Workshops.
  - All `₪` prices printed remain inside `knownPrices` and zero bare `\bPHAK\b` appears in `public/llms.txt`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Update `lib/seo/llms-txt.ts` and run `npm run llms:generate`**
  Add both sections cleanly using registry constants (zero timestamps, zero bare `PHAK`, honest positioning), then run `npm run llms:generate`.

- [ ] **Step 4: Run full PR 1 verification gates**
  Run:
  - `npm run lint && npm run docs:verify && npm run check:unused-exports && npm run test`
  - `npm run test:build`
  - Playwright `seo-contract.spec.ts` + targeted `a11y`/`chromium` on `/ground-school`, `/crew-club`, `/offers`, `/contact`
  Expected: 100% PASS, 0 errors, 0 unused exports, 0 axe violations.

- [ ] **Step 5: Commit, push PR 1, enable auto-merge, and monitor CI + post-merge `main` `Verify` + `Prepare semantic release` to 100% green.**

---

## PR 2: Visible Direct-Answer AEO FAQs & Topical Authority Clusters

*(Cut fresh branch `devel/seo-aeo-winning-engine-p2` from freshly fetched `origin/main` after PR 1 merges.)*

### Task 5: Shared Workshop Tiers Constant & 7-Locale `page-faqs` Namespace

**Files:**
- Create: `lib/workshops/tiers.ts`
- Create: `lib/seo/page-faqs/types.ts`
- Create: `lib/seo/page-faqs/{he,en,ru,fr,ar,es,de}.ts`
- Create: `lib/seo/page-faqs/index.ts`
- Modify: `lib/i18n/namespace-registry.ts`
- Modify: `lib/i18n/server-namespace.ts`
- Generate: `public/data/i18n/ns/page-faqs/{he,en,ru,fr,ar,es,de}.json` (`npm run i18n:generate`)
- Test: `tests/unit/i18n-audit.test.ts`

**Interfaces:**
- Produces:
  - `WORKSHOP_TIERS` in `lib/workshops/tiers.ts` (`halfDay` derived from `pkg-corporate-crm` at `₪4,500` / 4h / 10 guests; `fullDay` non-bookable inquiry tier at `₪8,500`).
  - `PageFaqKey = 'experiences' | 'vouchers' | 'fearOfFlying' | 'groundSchool' | 'pro' | 'workshops'`
  - `PageFaqSectionCopy = { eyebrow: string; title: string; subtitle: string; faqs: readonly { question: string; answer: string }[] }`
  - `PageFaqsNamespaceCopy = Record<PageFaqKey, PageFaqSectionCopy>`
  - Registered as `'page-faqs'` in `NamespaceCopyMap` and `ServerCopyNamespace`.

- [ ] **Step 1: Write failing audit test in `tests/unit/i18n-audit.test.ts`**
  Assert for all 7 locales (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`) across all 6 `PageFaqKey`s:
  - Exact structural parity against `en` (`4–5` non-empty Q&As per page).
  - Script purity (no Hebrew in non-`he`, no Arabic in non-`ar`), Western Latin digits only in `ar`, Hebrew prefix-hyphenation in `he`, zero soft hyphens (`\u00AD`) in `de`, zero `\bWix\b`, zero bare `\bPHAK\b`, zero two-word `Sim Dream` in customer-facing prose, and zero `FORBIDDEN_CLINICAL` false medical claims in `fearOfFlying` (captain-only session framed as aviation coaching; clinical CBT tied strictly to optional Licensed CBT Therapist Co-Lead / own therapist).

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/unit/i18n-audit.test.ts`
  Expected: FAIL (`page-faqs` module not found).

- [ ] **Step 3: Implement `lib/workshops/tiers.ts` and `lib/seo/page-faqs/*` (each file `<= 250` lines), wire into `namespace-registry.ts` and `server-namespace.ts`, and run `npm run i18n:generate`**
  Derive every price/duration/age/hour inside `page-faqs` from `SEO_REGISTRY_FACTS` and `WORKSHOP_TIERS` (zero hand-typed numbers). Write native, direct-answer 40–70 word answers per locale following `simdream-copy-i18n` guidelines.

- [ ] **Step 4: Run tests to verify pass & commit**
  Run: `npx vitest run tests/unit/i18n-audit.test.ts tests/unit/worker-bundle-rules.test.ts`
  Expected: PASS. Commit `feat(i18n): add 7-locale page-faqs AEO namespace and shared WORKSHOP_TIERS registry`.

---

### Task 6: Wire `FaqAccordion` + Commercial `SpeakableSpecification` into All 6 Revenue Pages

**Files:**
- Create: `components/vouchers/GiftVouchersView.tsx` (extracted from `app/(public)/gifts/page.tsx`)
- Create: `components/workshops/WorkshopsView.tsx` (extracted from `app/(public)/workshops/page.tsx`, consuming `WORKSHOP_TIERS`)
- Modify: `app/(public)/{experiences,gifts,fear-of-flying,ground-school,pro,workshops}/page.tsx`
- Modify: `components/{experiences/ExperiencesView,fear-of-flying/FearOfFlyingView,ground-school/GroundSchoolView,pro/ProSessionsView}.tsx`
- Modify: `lib/seo/page-structured-data.ts`
- Test: `tests/unit/seo-integrity.test.ts`

**Interfaces:**
- Consumes: `getServerNamespaceCopy('page-faqs', initialLanguage)`, `FaqAccordion`, `WORKSHOP_TIERS`.
- Produces: All 6 revenue pages SSR-render `<FaqAccordion useBidiText ... />` with localized `faqs` + synced `FaqPageJsonLd`, and `FAQ_SPEAKABLE_PAGES` in `lib/seo/page-structured-data.ts` expanded to all 8 FAQ-enabled routes (`subscriptions`, `crewClub`, `experiences`, `vouchers`, `fearOfFlying`, `groundSchool`, `pro`, `workshops`).

- [ ] **Step 1: Write failing tests in `tests/unit/seo-integrity.test.ts`**
  - Update the `FaqAccordion` consumer allowlist assertion (lines 191–194) to expect all 8 consumers (`CrewClubView`, `SubscriptionsView`, `ExperiencesView`, `GiftVouchersView`, `FearOfFlyingView`, `GroundSchoolView`, `ProSessionsView`, `WorkshopsView`).
  - Assert `buildPageGraphStructuredData(pageKey, lang)` emits `SpeakableSpecification` with `['h1', '[data-faq-section]']` for all 8 FAQ routes and NOT for routes without `FaqAccordion`.
  - Assert SSR `renderToStaticMarkup` of `GiftVouchersView` and `WorkshopsView` with English `initialLanguage="en"` + `initialFaqs` renders English FAQ questions and synced `FAQPage` JSON-LD verbatim.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Refactor `/gifts` & `/workshops` into thin Server Component wrappers + wire `FaqAccordion` into all 6 revenue views + expand `FAQ_SPEAKABLE_PAGES`**
  Keep every existing `data-testid`, checkout handler, and `layout.tsx` metadata 100% untouched. Use `useNamespaceCopy('page-faqs', initialLanguage, initialPageFaqs)` (or pass the single page's `PageFaqSectionCopy` slice + client hook fallback) so switching language in the Navbar updates the FAQs immediately!

- [ ] **Step 4: Run tests to verify pass & commit**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts tests/unit/daylight-slate-overrides.test.ts tests/unit/worker-bundle-rules.test.ts`
  Expected: PASS. Commit `feat(seo): add visible 7-locale AEO FAQs and SpeakableSpecification to 6 revenue pages`.

---

### Task 7: Topical Authority `RelatedGuidesSection` Across All 6 Revenue Pages

**Files:**
- Create: `lib/seo/related-guides.ts`
- Create: `components/seo/RelatedGuidesSection.tsx`
- Modify: `app/(public)/{experiences,gifts,fear-of-flying,ground-school,pro,workshops}/page.tsx`
- Modify: `components/{experiences/ExperiencesView,vouchers/GiftVouchersView,fear-of-flying/FearOfFlyingView,ground-school/GroundSchoolView,pro/ProSessionsView,workshops/WorkshopsView}.tsx`
- Test: `tests/unit/seo-integrity.test.ts`

**Interfaces:**
- Consumes: `getAllBlogPosts`, `getLocalizedBlogSeo`, `blogPostPath`, `PageFaqKey`.
- Produces:
  - `RelatedGuideCard = { slug: string; href: string; title: string; description: string }`
  - `getRelatedGuidesForPage(pageKey: PageFaqKey, language: Language): Promise<readonly RelatedGuideCard[]>` in `lib/seo/related-guides.ts` (server-side resolution from `blog-seo.json` + `getAllBlogPosts()` — prefers `fear-of-flying-cbt-exposure-737` on `fearOfFlying` and `faa-private-pilot-ground-school-israel` on `groundSchool` automatically when present in `getAllBlogPosts()`, always returning strictly 3 cards per page).
  - `RelatedGuidesSection({ guides, language }: { guides: readonly RelatedGuideCard[]; language: Language })` in `components/seo/RelatedGuidesSection.tsx` (`<= 90` lines, localized 7-language section heading/CTA label, WCAG AA contrast in both `brand` and `cockpit` themes, `sd-card-lift` cards with semantic `<nav aria-labelledby>`).

- [ ] **Step 1: Write failing tests in `tests/unit/seo-integrity.test.ts`**
  - Assert `getRelatedGuidesForPage(pageKey, lang)` returns exactly 3 non-empty `RelatedGuideCard` items for every `PageFaqKey` × every `Language`, that every `slug` exists in `getAllBlogPosts()`, and that `href` matches `blogPostPath(slug, lang)`.
  - Assert `renderToStaticMarkup(<RelatedGuidesSection guides={...} language="he" />)` renders 3 `<a href="...">` links with accessible heading and zero `"Wix"` mentions.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts`
  Expected: FAIL (`lib/seo/related-guides` not found).

- [ ] **Step 3: Implement `lib/seo/related-guides.ts` and `components/seo/RelatedGuidesSection.tsx`, and render below `FaqAccordion` on all 6 revenue pages**
  Ensure all Tailwind slate classes used inside `RelatedGuidesSection` already have `html[data-ui="brand"]` overrides in `app/globals.css`.

- [ ] **Step 4: Run tests to verify pass & commit**
  Run: `npx vitest run tests/unit/seo-integrity.test.ts tests/unit/daylight-slate-overrides.test.ts`
  Expected: PASS. Commit `feat(seo): add Related Flight Deck Guides topic-cluster links to 6 revenue pages`.

---

### Task 8: Full Verification Gate, Playwright E2E/A11y Audit & PR 2 Green Merge

**Files:**
- Modify: `tests/e2e/seo-contract.spec.ts`

- [ ] **Step 1: Extend `tests/e2e/seo-contract.spec.ts`**
  Add E2E checks verifying that `/experiences`, `/gifts`, `/fear-of-flying`, `/ground-school`, `/pro`, and `/workshops` each render:
  - Visible `FaqAccordion` (`[data-faq-section]`) with matching `FAQPage` JSON-LD.
  - `SpeakableSpecification` JSON-LD whose `cssSelector` elements actually exist in the rendered DOM.
  - 3 visible Related Flight Deck Guide links pointing to `/post/...`.
  - Non-Hebrew route `/en/ground-school` renders English H1 in initial SSR HTML (verified via `request.get('/en/ground-school')`).

- [ ] **Step 2: Run all local verification gates**
  - `npm run lint` (0 TS errors + type hygiene PASS)
  - `npm run docs:verify` (PASS)
  - `npm run check:unused-exports` (0 unused exports)
  - `npm run test` (100% Vitest PASS across all projects)
  - `npm run test:build` (production Next.js compile PASS)
  - Playwright `a11y` (0 axe violations across `brand` and `cockpit`), `usability`, `chromium` on all 6 revenue pages + `seo-contract.spec.ts`

- [ ] **Step 3: Commit, push PR 2, enable auto-merge, and monitor CI + post-merge `main` `Verify` (including Cloudflare/Wix Worker `< 14.00 MiB` budget & immutable preview) + `Prepare semantic release` to 100% green.**
- [ ] **Step 4: Clean up temporary git worktree after both PRs are merged and verified green.**
