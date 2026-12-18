# SimDream Winning SEO & AEO Engine — Design Specification

**Date:** 2026-12-18
**Status:** Ready for Approval (builder-reviewed)
**Planned Repo Path:** `docs/superpowers/specs/2026-12-18-seo-aeo-winning-engine-design.md`
**Reference Standard:** `sanity-io/agent-toolkit@seo-aeo-best-practices` (Technical SEO, Structured Data, E-E-A-T, AEO) + `AGENTS.md`

---

## 1. Intent & Why

SimDream already has strong baseline technical SEO plumbing on `main` (PRs `#777`, `#780`, `#784` delivered 7-language `hreflang`, self-canonicals, 1200×630 progressive JPEG OG cards, AI-crawler-friendly `robots.txt`, honest `sitemap.ts` `lastmod`, `PageJsonLd`, RSS feed, and blog TOC/AEO markup).

What is still missing is **commercial search-intent dominance and AI answer-engine citation share (Google Organic, Google AI Overviews, ChatGPT, Perplexity)** across every SimDream revenue vertical in all 7 supported locales (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`), especially for high-intent non-branded buyer queries that currently have near-zero coverage in SimDream's SEO/AEO layer:

- **Pilot for a Day & Local Discovery:** *"pilot for a day / טייס ליום אחד"*, *"things to do near me / Tel Aviv"*, *"best attraction in Israel"*, Montefiore / Azrieli / HaShalom / Red Line proximity.
- **Gifting Engine:** *"best gift for men / spouse / partner / family"*, *"original gift"*, *"last-minute gift"* (instant-email 2-year flight certificate / 5-year digital gift card).
- **Fear of Flying:** *"fear of flying / aerophobia / פחד טיסה / חרדת טיסה"* (captain coaching ₪690 + optional Licensed CBT Therapist Co-Lead +₪350).
- **Same-Day & Affordable Flight Demand:** Honest capture of *"last minute / affordable flight experience"* intent via **same-day instant online booking (open daily 09:00–24:00)**, **instant last-minute digital gift vouchers**, and **"fly to 24,000+ destinations from ₪450 / ₪490 Daytime Special — no passport, 2 free cockpit guests"**.
- **Pro, FAA Ground School & Corporate B2B:** Airline screening prep (El Al, Arkia, Israir, Wizz Air), FAA Ground School (PPL / IFR / CPL from Israel), and Tel Aviv executive CRM workshops.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Win high-intent non-branded commercial queries & AI citations** across all 6 core money pages (`/experiences`, `/gifts`, `/fear-of-flying`, `/ground-school`, `/pro`, `/workshops`) plus `/`, `/offers`, `/contact`, and `public/llms.txt`.
2. **Ship visible, direct-answer 7-locale FAQs + synced `FAQPage` JSON-LD** on all 6 revenue pages that lack them today, reusing the existing `FaqAccordion` component (zero duplicate JSON-LD logic).
3. **Eliminate non-JS AI crawler language blindness** by server-rendering localized namespace copy on `/ground-school`, `/offers`, `/crew-club`, and `/contact` (via `getServerNamespaceCopy`, keeping 7-locale TS copy out of the Cloudflare/Wix Worker bundle).
4. **Upgrade `public/llms.txt` & Knowledge Graph completeness** so AI answer engines have authoritative, registry-derived facts for FAA Ground School (PPL/IFR/CPL), Gift-by-Recipient & Last-Minute Vouchers, Tel Aviv "near me" landmarks, and complete entity schemas on `/experiences`, `/pro`, `/offers`, and `/blog`.
5. **Connect revenue pages into topical authority clusters** via compact, localized "Related Flight Deck Guides" link blocks pointing to canonical Flight Deck Journal articles.
6. **Zero breakage:** 100% pass across TypeScript strict lint, `docs:verify`, `check:unused-exports`, full Vitest suite (including `seo-integrity.test.ts` and `i18n-audit.test.ts`), Cloudflare/Wix Worker `< 14.00 MiB` budget, production build, and Playwright (`a11y` 0 axe violations, `usability`, `chromium`).

### Non-Goals
- Creating new standalone campaign URLs (`/pilot-for-a-day`, `/gifts/for-men`, etc.) in this wave — reserved for a future hub-and-spoke wave only after Search Console shows demand beyond existing pages.
- Editing Wix CMS blog post bodies (`public/data/blog-posts.json` / `public/data/blog-seo.json`) in the same PR while another concurrent session is actively publishing 41 blog articles on `devel/blog-publish-41-articles`.
- Adding external SEO libraries or third-party scripts.
- Modifying the live `simdream.co.il` Wix Editor site or any checkout/pricing logic.

### Anti-Goals (What Would Make This a Failure)
- **Misleading airline-ticket bait:** Never claim or imply SimDream sells commercial airline flights or Ben Gurion flight tickets. Every "last minute / affordable" message must truthfully describe **same-day simulator booking**, **instant-email gift vouchers**, or **flying 24,000+ destinations in a 1:1 Boeing 737 MAX simulator from ₪450**.
- **Unverified or clinical claims:** Never violate `FORBIDDEN_CLINICAL` in SEO metadata (no claiming captain-only Fear of Flying is medical therapy; keep clinical CBT strictly tied to the optional Licensed CBT Therapist Co-Lead or guest's own therapist per `/rules#fear-of-flying`). Never mention `"Wix"` in customer-facing copy. Never use bare `PHAK` in Ground School copy. Never hand-type prices, hours, or ratings — derive from registries.
- **Hidden/cloaked FAQ markup:** Never emit `FAQPage` JSON-LD without visibly rendering the exact same Q&As via `FaqAccordion`.
- **Worker bundle bloat:** Never import 7-locale copy dictionaries into Server Components or `lib/seo/*` runtime paths that bloat `.wix-worker/worker.js` past `< 14.00 MiB`.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **A. Full-Funnel SEO + AEO Upgrade on Existing Money Pages** | Sharpen 7-locale intent metadata, add visible `FaqAccordion` + synced `FAQPage` JSON-LD on 6 money pages, enable SSR namespace hydration on remaining pages, enrich `PageJsonLd` + `llms.txt`, and add "Related Guides" internal-link clusters. | Concentrates ranking authority onto already-indexed URLs; zero route bloat or cannibalization; minimal bundle impact; clean 2-PR delivery. | **Selected** |
| **B. Approach A + Dedicated Campaign Landing Pages** | Everything in A plus 5+ new standalone routes (`/pilot-for-a-day`, `/things-to-do-tel-aviv`, `/gifts/for-men`, etc.) × 7 locales (35+ new URLs). | Strongest exact-URL match for long-tail keywords, but adds heavy 7-locale maintenance and risks cannibalizing `/`, `/experiences`, and `/gifts`. | Deferred (Phase 2 if GSC justifies) |
| **C. Invisible Technical/Data Layer Only** | Metadata, JSON-LD, SSR, and `llms.txt` only — no visible FAQs or internal-link blocks. | Zero UI surface area, but forfeits `FAQPage` schema (requires visible Q&As) and direct-answer AEO extractability. | Rejected |

---

## 4. Detailed Design (Approach A)

### Workstream 1: Search-Intent Metadata & Direct-Answer Copy Framing (All 7 Locales)
- **Files:** `lib/seo/locales/{he,en,ru,fr,ar,es,de}.ts`, `lib/seo/locales/types.ts`
- **Changes:**
  - Keep every price, duration, hour, age, and discount strictly derived from `SEO_REGISTRY_FACTS` (extending `types.ts` with Ground School registry constants from `GROUND_SCHOOL_COURSES` so PPL/IFR/CPL tuition & durations are never hand-typed in metadata!).
  - Sharpen page `title`, `description`, and `keywords` across all 7 locales to naturally capture high-intent commercial phrasing without keyword stuffing or breaking uniqueness/length invariants (`title > 15` chars, `description > 60` chars, target `title <= 65–70` chars & `description ~145–160` chars):
    - `home`: Boeing 737 MAX simulator in Tel Aviv + **"Pilot for a Day / טייס ליום אחד"** + top Tel Aviv attraction, same-day booking, 2 free cockpit guests.
    - `experiences`: Compare flight packages from ₪450 (`Discovery 30m`, `Daytime Special 45m` ₪490, `Captain's Command 60m` ₪690, `90m`, `120m`) + **"Pilot for a Day"** + 24,000+ global airports without a passport.
    - `vouchers` (`/gifts`): **"Original & Last-Minute Gift for Men, Spouse, Partner & Family"** (`מתנה מקורית לגבר, לבן/בת זוג ולמשפחה · שובר מיידי למייל ברגע האחרון`), highlighting 60-second instant email delivery, 2-year Flight Certificates, and 5-year Digital Gift Cards.
    - `offers`: **"Best Deals & Same-Day Value"** — Daytime Special ₪490, Birthday 10–15% off, Flight Track 20–30% savings, instant gift cards.
    - `fearOfFlying`: **"Overcome Fear of Flying in Tel Aviv"** — calm 1-on-1 Boeing 737 MAX cockpit coaching with an airline captain (₪690) + optional Licensed CBT Therapist Co-Lead (+₪350), preserving `FORBIDDEN_CLINICAL` compliance in metadata.
    - `contact`: **"Flight Simulator Near Me in Central Tel Aviv"** — Gershon Shatz 36 (Montefiore, 4 min from Yehudit Light Rail, 9 min from Azrieli / HaShalom Train), open daily 09:00–24:00, parking & directions.
    - `workshops`, `pro`, `groundSchool`: Keep crisp buyer-intent phrasing aligned with corporate CRM team-building in Tel Aviv, El Al/Arkia/Israir/Wizz airline screening prep, and FAA PPL/IFR/CPL Ground School in Israel.

### Workstream 2: Visible Direct-Answer AEO FAQs + Synced `FAQPage` JSON-LD (6 Revenue Pages)
- **Pattern:** Reuse existing `components/ui/FaqAccordion.tsx` (which renders native `<details name="faq">` and synced `FaqPageJsonLd` from the exact same `faqs` array).
- **Bundle & i18n discipline:** Put the 7-locale FAQ copy in a dedicated pure-JSON namespace **`page-faqs`** registered in `lib/i18n/namespace-registry.ts` and `ServerCopyNamespace` in `lib/i18n/server-namespace.ts`, generated into `public/data/i18n/ns/page-faqs/{he,en,ru,fr,ar,es,de}.json` via `npm run i18n:generate`.
  - Why one dedicated `page-faqs` namespace instead of bloating each page's existing copy file? Keeps every source file `<= 400` lines, keeps 7-locale copy out of the client and Worker bundles, enables instant SSR hydration in all 7 languages via `getServerNamespaceCopy('page-faqs', initialLanguage)`, and works cleanly even for `'use client'` pages (`/gifts`, `/workshops`) via thin server-page wrappers (matching `/experiences`, `/pro`, `/fear-of-flying`)!
- **6 Target Pages & High-Intent Direct-Answer Q&As (4–5 concise, fact-locked Q&As per page, answered in 40–70 words each for AI Overview extraction):**
  1. **`/experiences` (`experiences`):**
     - Can a complete beginner be a "pilot for a day" with zero flight experience?
     - What is the most affordable flight package and can I book same-day / last-minute? (₪450 Discovery 30m, ₪490 Sun–Tue Daytime Special 45m, open 09:00–24:00 with instant confirmation)
     - Can my spouse, kids, or friends come inside the cockpit? (Age 10+, up to 2 free jumpseat guests, 1–2 pilots alternating on 90m/120m)
     - Which airports can I fly to without leaving Tel Aviv? (24,000+ airports + 36 curated World Trio routes)
     - Where in Tel Aviv is SimDream located and how do I reach it? (Gershon Shatz 36, Montefiore — 4 min Yehudit Red Line, 9 min HaShalom/Azrieli)
  2. **`/gifts` (`vouchers`):**
     - Is a Boeing 737 flight voucher a good gift for men, a spouse/partner, or a family? (Covers men, couples/anniversary, family ages 10+, 2 free jumpseat guests)
     - Can I buy a last-minute gift and receive it right away? (Instant digital email delivery in seconds + print-ready PDF option, hide-price toggle)
     - What is the difference between a Flight Gift Certificate and a Digital Gift Card? (Price-locked session valid 2 years vs. flexible NIS credit ₪50–₪1,000 valid 5 years)
     - Does the recipient need to pick a date now, and can they choose their own airports?
  3. **`/fear-of-flying` (`fearOfFlying`):**
     - How does a Boeing 737 MAX simulator session help overcome fear of flying? (Demystifying cabin sounds, turbulence physics, and cockpit redundancy with a calm active airline captain)
     - Is the session aviation coaching or clinical therapy — and can a CBT therapist join? (Clearly distinguishes captain-only aviation coaching ₪690 from optional Licensed CBT Therapist Co-Lead +₪350 or bringing your own therapist in the free jumpseat per `/rules#fear-of-flying`)
     - Will I be forced to fly through storms or turbulence? (No — 5-level gradual exposure ladder at the guest's pace, pause anytime)
     - Can a partner or family member join me in the cockpit for support? (Yes, up to 2 free jumpseat guests)
  4. **`/ground-school` (`groundSchool`):**
     - Which FAA Ground School tracks do you offer and what do they cost? (PPL 8w/60h ₪5,400, IFR 6w/50h ₪4,500, CPL 4w/40h ₪3,600 — registry-derived)
     - Can I attend online, in Tel Aviv, or hybrid — and do I need prior flight hours?
     - Why study FAA Ground School in Israel instead of flying abroad for classroom theory? (20 years instruction, aviation English mastery, weak-spot diagnostics, save thousands on travel/hotels)
     - Does this course issue an FAA license or replace a flight school? (Honest statutory disclosure matching `/ground-school` policy)
  5. **`/pro` (`pro`):**
     - Which airline simulator screenings can I prepare for at SimDream? (El Al, Arkia, Israir, Wizz Air, Ryanair, European carriers — Raw Data, V1 cuts, single-engine ILS, CRM)
     - Which PRO duration or multi-session track should I choose (60/90/120 PRO vs. 3×90 / 5×60)?
     - Are PRO sessions logged as official FAA/EASA/CAAI simulator hours? (Honest disclosure: preparation & proficiency coaching, not logged FTD/FFS credit)
     - Can two pilots practice Multi-Crew Cooperation (MCC) together?
  6. **`/workshops` (`workshops`):**
     - What happens during a Corporate CRM Leadership Workshop in the Boeing 737 cockpit? (Executive decision-making, communication under pressure, debriefs led by active captains)
     - How many participants can attend and what are the pricing formats? (Half-day 4h up to 10 participants derived from `pkg-corporate-crm` at ₪4,500; full-day executive summit derived from a new non-bookable `WORKSHOP_TIERS` constant in `lib/workshops/tiers.ts` at ₪8,500 — **builder-check call:** do NOT add full-day to `SIMULATOR_PACKAGES`, preserving Wix catalog parity and site-wide `LocalBusiness.priceRange`)
     - Do team members need aviation background, and can workshops be held in Hebrew or English?
     - Where is the venue and is parking/public transit convenient for corporate teams?
- **Visual & Accessibility Guarantees:**
  - `FaqAccordion` uses `useBidiText` so RTL (`he`, `ar`) answers isolate LTR aviation/price/ICAO tokens cleanly in `<bdi dir="ltr">`.
  - Verified in both `brand` (SimDream Day) and `cockpit` themes with 0 axe WCAG 2.x AA violations.
  - Update `tests/unit/seo-integrity.test.ts` accordion allowlist to verify all 8 `FaqAccordion` consumers (`crew-club`, `subscriptions`, plus the 6 new pages) pass verbatim visible Q&As into `FaqPageJsonLd`.

### Workstream 3: Non-JS AI-Crawler SSR Parity & Page Wrapper Upgrades
- **Problem:** AI retrieval crawlers (`ChatGPT-User`, `PerplexityBot`, `Claude-User`, `OAI-SearchBot`) do **not** execute client JavaScript. Currently:
  - `/ground-school` renders `<GroundSchoolView />` with hardcoded `GROUND_SCHOOL_COPY_HE` on initial SSR even on `/en/ground-school`, `/ru/ground-school`, etc.
  - `/offers`, `/crew-club`, and `/contact` are also missing from `ServerCopyNamespace` in `lib/i18n/server-namespace.ts`.
  - `/gifts` and `/workshops` are `'use client'` page files directly, so they cannot pass server-resolved `initialLanguage` + `page-faqs` / related-guides props without a thin Server Component `page.tsx` wrapper (extracting the client view to `components/vouchers/GiftVouchersView.tsx` and `components/workshops/WorkshopsView.tsx`, matching `ExperiencesView`, `ProSessionsView`, `FearOfFlyingView`, `AboutExperienceView`).
- **Changes:**
  - Add `'ground-school'`, `'offers'`, `'crew-club'`, `'contact'`, `'page-faqs'`, and `'related-guides'` to `ServerCopyNamespace` in `lib/i18n/server-namespace.ts` (loads pre-generated static JSON on demand — **0 KiB** added to `.wix-worker/worker.js`!).
  - Pass `initialLanguage` + `initialCopy` + `initialFaqs` into `GroundSchoolView` from `app/(public)/ground-school/page.tsx` (and `initialFaqs` + `initialRelatedGuides` into all 6 revenue pages).
  - Refactor `app/(public)/gifts/page.tsx` and `app/(public)/workshops/page.tsx` into thin async Server Components (`<= 30` lines) delegating to `GiftVouchersView` and `WorkshopsView`, preserving all existing `data-testid` hooks, behavior, and `layout.tsx` metadata.

### Workstream 4: Rich Entity Graph (`PageJsonLd`), E-E-A-T Polish & `public/llms.txt` Upgrade
- **Files:** `lib/seo/page-structured-data.ts`, `lib/seo/blog-structured-data.ts`, `lib/seo/llms-txt.ts`, `public/llms.txt`
- **Changes:**
  1. **Complete `PageJsonLd` entity coverage (`lib/seo/page-structured-data.ts`):**
     - `/experiences`: Emit `ItemList` / `Service` of consumer Boeing 737 MAX flight packages (`SIMULATOR_PACKAGES`, localized URLs, registry prices) + World Trio routes summary.
     - `/pro`: Emit `Service` + `OfferCatalog` covering the 3 PRO single tiers (`60/90/120 PRO`) AND the 2 PRO multi-session tracks (`PRO_SUBSCRIPTION_PASSES_META`: `3×90`, `5×60`).
     - `/offers`: Emit `OfferCatalog` referencing Daytime Special, Birthday Discount, Flight Tracks, and Gift Certificates.
     - `/blog`: Emit `Blog` / `CollectionPage` node linked to `#localbusiness` and `/rss.xml`.
     - `/ground-school`: Add `inLanguage: ['he', 'en', 'ru', 'fr', 'ar', 'es', 'de']`, `educationalLevel`, and clean course names (removing raw `PAR`/`IRA`/`CAX` clutter from consumer-visible titles while keeping `courseCode: meta.examCode` in structured data).
  2. **E-E-A-T Author Type Accuracy & `SpeakableSpecification` (`lib/seo/blog-structured-data.ts`, `lib/seo/page-structured-data.ts`):**
     - Emit `@type: 'Organization'` when `author.id === 'simdream-captains'` (team/editorial collective, matching Google's E-E-A-T structured-data rule) and `@type: 'Person'` when `author.id === 'edan-eisenberg'` (named human CFI/CFII/MEI with `jobTitle`, `knowsAbout`, and `worksFor: { '@id': '#localbusiness' }`).
     - **`SpeakableSpecification` DOM contract (builder-check call):** Never invent new visible summary boxes and never emit dangling CSS selectors:
       - Add `data-faq-section` directly on `components/ui/FaqAccordion.tsx`'s `<section>` and `data-aeo-summary` on `BlogPostPageView.tsx`'s existing `quickAnswer` `<aside>`.
       - On `BlogPosting`, emit `speakable.cssSelector` conditionally from elements actually rendered on that post (`['h1', ...(hasQuickAnswer ? ['[data-aeo-summary]'] : []), ...(hasFaq ? ['[data-faq-section]'] : [])]`).
       - On commercial pages, emit a `WebPage` node with `speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '[data-faq-section]'] }` strictly on routes rendering `<FaqAccordion>` (`subscriptions` & `crewClub` in PR 1; the 6 newly FAQ-enabled revenue pages in **PR 2**).
  3. **Upgrade `lib/seo/llms-txt.ts` & regenerate `public/llms.txt` (`npm run llms:generate`):**
     - Add **FAA Ground School (PPL, IFR, CPL)** section derived from `GROUND_SCHOOL_COURSES` and `GROUND_SCHOOL_INSTRUCTOR` (tuition ₪5,400 / ₪4,500 / ₪3,600, weeks, classroom hours, delivery formats, non-approved-school disclosure).
     - Add **Occasion & Buyer-Intent Quick-Match Matrix** for AI assistants ("Pilot for a Day", "Best Gift for Men / Spouse / Family", "Last-Minute Instant Gift", "Same-Day Booking in Central Tel Aviv", "Fear of Flying Coaching vs. CBT Co-Lead", "Corporate CRM Team Building", "Airline Interview Prep").
     - Ensure `llms.txt` stays deterministic (no timestamps) and passes `tests/unit/seo-integrity.test.ts` drift check.

### Workstream 5: Topical Authority Internal-Link Clusters ("Related Flight Deck Guides")
- **Component:** Create a small, reusable, accessible component `components/seo/RelatedGuidesSection.tsx` (`<= 90` lines) rendered cleanly at the bottom of the 6 revenue pages (right below `FaqAccordion`).
- **Data:** A static typed mapping (`lib/seo/related-guides.ts`) of **strictly 3 curated canonical blog short slugs per commercial page** (18 links total, `grid-cols-1 md:grid-cols-3`, verified against `getAllBlogPosts()` by unit test so no dead slug can ever ship), resolved in the active visitor language via `blogPostPath(slug, language)` with localized titles/descriptions from `getLocalizedBlogSeo` on the server (zero client bundle bloat).
  - `/experiences` → `boeing-737-simulator-beginners`, `flight-simulator-session-duration`, `choose-airport-flight-simulator`
  - `/gifts` → `how-to-buy-flight-voucher`, `birthday-gift-for-men-flight`, `couples-flight-simulator-date`
  - `/fear-of-flying` → `overcome-fear-of-flying-methods`, `fly-simulator-no-experience`, `does-autopilot-land-alone` *(builder-check call: if `fear-of-flying-cbt-exposure-737` is present in `getAllBlogPosts()` after the concurrent blog wave lands, prefer it over `does-autopilot-land-alone`)*
  - `/pro` → `airline-interview-simulator-prep`, `airline-pilot-interview-tips`, `engine-failure-takeoff-737-guide`
  - `/ground-school` → `aircraft-systems-guide`, `program-fmc-route-boeing-737`, `crosswind-landing-practice-737` *(builder-check call: if `faa-private-pilot-ground-school-israel` is present in `getAllBlogPosts()` after the concurrent blog wave lands, prefer it over `crosswind-landing-practice-737`)*
  - `/workshops` → `corporate-team-building-flight-sim`, `flight-simulator-tel-aviv-guide`, `home-vs-pro-flight-simulator`
  - **Non-Hebrew link indexability (builder-check call):** Emit localized `/post/<lang>/<slug>` links across all 7 locales immediately — untranslated posts already gracefully canonicalize to Hebrew via `buildBlogPostMetadata` and automatically become indexable as the concurrent Wix Blog V3 multilingual wave lands.
- **SEO & AEO Impact:** Passes internal authority directly between high-converting commercial pages and deep informational Flight Deck Journal articles in all 7 languages, strengthening Google topical clusters and giving AI crawlers a clear semantic graph.

---

## 5. Rollout, Isolation & Verification Plan

### Concurrency & Branch Isolation
- Because another agent is currently editing `devel/blog-publish-41-articles` in the primary checkout, all implementation will run inside a **fresh isolated git worktree** cut from freshly fetched `origin/main` (e.g., `devel/seo-aeo-winning-engine`), leaving the primary checkout 100% untouched.
- Split delivery into **2 clean, focused PRs** (or 1 cohesive PR if diff stays crisp and reviewable):
  - **PR 1 (Data, SSR & Knowledge Graph Foundation):** Intent-driven 7-locale metadata (`lib/seo/locales/*`), `PageJsonLd` extensions (`/experiences`, `/pro`, `/offers`, `/blog`, `/ground-school`), `blog-structured-data.ts` Organization vs. Person author fix, `ServerCopyNamespace` SSR upgrades (`/ground-school`, `/offers`, `/crew-club`, `/contact`), `llms.txt` Ground School + Buyer-Intent Matrix upgrade + unit test updates.
  - **PR 2 (Visible AEO FAQs & Topical Authority Clusters):** `page-faqs` 7-locale namespace + `FaqAccordion` wired into all 6 revenue pages (with thin Server Component wrappers for `/gifts` and `/workshops`), `RelatedGuidesSection` topic-cluster internal links across all 6 pages, generated i18n JSON bundles, unit & Playwright E2E/a11y verification.

### Verification Gates (Before Every PR & Merge)
- `npm run i18n:generate` + `npm run llms:generate`
- `npm run lint` (strict TS + type hygiene)
- `npm run docs:verify`
- `npm run check:unused-exports` (0 unused exports)
- `npm run test` (all Vitest unit, integration, security, reliability suites — including `seo-integrity.test.ts`, `blog-ssr-and-seo.test.ts`, `i18n-audit.test.ts`, `worker-bundle-rules.test.ts`)
- `npm run test:build` (production Next.js compile, 0 errors)
- Playwright `a11y` (0 axe violations in both `brand` and `cockpit`), `usability`, and `chromium` on all 6 modified pages + `seo-contract.spec.ts`
- Monitor PR CI checks, merge, post-merge `main` `Verify` (including Cloudflare/Wix Worker `< 14.00 MiB` budget & immutable preview), and `Prepare semantic release` all the way to 100% green.

---

## 6. Left to the Builder
- Exact file splitting of `lib/seo/page-faqs/` (e.g., per-locale files `he.ts`..`de.ts` to keep every file well under the 400-line ceiling).
- Exact Tailwind spacing/divider styling for `RelatedGuidesSection` matching existing `Card` + daylight `html[data-ui="brand"]` slate override rules (`tests/unit/daylight-slate-overrides.test.ts`).
- Whether `RelatedGuidesSection` resolves localized blog titles on the server via `getLocalizedBlogSeo` + `blogPostPath` (recommended — zero duplicate copy to maintain!) or via a static namespace.
