<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
# SimDream Engineering & Product Rules (`AGENTS.md`)

Authoritative working contract and invariants for **Sim Dream LTD** (`simdream.co.il`, Tel Aviv) — a Pure Wix Headless + SendGrid Next.js 16 / React 19 / TypeScript strict Boeing 737 MAX flight simulation platform.

Read [`docs/STATE.md`](docs/STATE.md) and [`docs/adr/README.md`](docs/adr/README.md) before starting work. Never retype facts owned by code registries or specialized specs; link to the Single Source of Truth below.

---

## 1. Task Contract & Limits

- **Branches:** Always cut `devel/<topic>` from a freshly fetched `origin/main` (`git fetch origin && git switch -c devel/<topic> origin/main`). Never work, commit, or push on `main`. Commit and push only when asked; finish via PR.
- **Concurrent sessions:** Another agent may edit this checkout. Check `git status` before writing and never revert files you did not edit.
- **Budgets & dependencies:** Keep source files `<= 400` lines, keep the Cloudflare/Wix Worker `< 14.00 MiB` (never override the guard), and do not add dependencies without an explicit reason.
- **Modularity & cohesion:** Organize features as folder modules with a single public `index.ts` — UI in `components/<feature>/`, React hooks in `components/<feature>/hooks/`, pure rules and thin I/O adapters in `lib/<feature>/`. Extend modules via documented optional props, not by editing component internals.
- **Browser support:** Use Baseline Widely available web features without polyfills; treat Newly/Limited availability APIs as progressive enhancement only.

---

## 2. Non-Negotiable Product & Safety Invariants

### Wix, Backend & Runtime Safety
- **Live site is read-only:** Only **SimDream-Staging** (metasite `317b0c6d-6608-499a-bb3c-b1c37650e460`) is writable. Never mutate the live `simdream.co.il` Editor site or retired site `4c5e1c7a-163c-48ce-8278-cdc42e4deed4`.
- **Use `wix_mcp`:** Always use Wix MCP tools for Wix API/platform docs, site reads, and operations — never `curl` or terminal scripts against `wixapis.com` when an equivalent MCP tool exists.
- **Fail-closed production:** Pure Wix Headless (Bookings, Cart V2, Gift Cards, Pricing Plans, Coupons, Loyalty V1, Referral V1, Blog V3, Site Members OAuth) + SendGrid v3. Production never falls back to local timetables or simulated mail; browser returns to `/book/success` never prove payment; server prices/durations/slots are authoritative.
- **Worker `workerd` & bundle discipline:** Never share `fetch()` Promises across requests (use plain-value per-isolate TTL caches and `cancelResponseBody()`). Because SSR renders Hebrew by default, large non-Hebrew copy lives in `*Intl` modules loaded via `next/dynamic(..., { ssr: false })`; never import `lib/i18n/translations.ts` values from Server Components or `lib/seo/*`.

### Brand, Themes, Accessibility & Copy
- **Brand identity & logo:** Render the official `simdream.co.il` logo only through [`components/brand/BrandLogo.tsx`](components/brand/BrandLogo.tsx) (orange plane + cerulean wordmark). The header shows the logo alone (no tagline beneath it, never mirrored in RTL). Use Tailwind's `sky-*` (cerulean) and `orange-*` tokens from `app/globals.css`; no off-brand blues/cyans.
- **Three themes & three Cockpit tones:** `brand` (SimDream Day, default), `cockpit` (Cockpit Night: `classic`, `cobalt`, `squadron` tones), and `studio` (Clean Studio layered on `brand`). Maintain **WCAG 2.x AA contrast** (0 axe violations): `orange-500` never carries white text; every slate background/gradient class used in source needs an `html[data-ui="brand"]` override in `app/globals.css` (`tests/unit/daylight-slate-overrides.test.ts`).
- **Action buttons:** [`components/ui/Button.tsx`](components/ui/Button.tsx) (and `buttonClassName()` with both `data-ui-control="button"` and `data-button-variant`) owns the Apple-style 980px pill geometry. Primary fill is cerulean everywhere except Cobalt/Squadron tones, where it is `orange-500` with dark chrome-navy ink. Never nest `<Link><Button>`, pass `font-bold`/`shadow-*` overrides, or apply `.sd-card-lift` to buttons.
- **Internal platform debranding:** Never expose the word `"Wix"` in customer-facing copy across any of the 7 locales (sole exception: mandatory third-party sub-processor disclosure in `/privacy-policy`).
- **Aviation authenticity & 5 Value Pillars:** Present SimDream as an authentic 1:1 Boeing 737 MAX 3DoF motion simulator coached 1-on-1 by active airline captains (not an arcade ride, logged flight hours, or clinical medical therapy; captain-only Fear of Flying is aviation coaching & graduated exposure, while clinical CBT applies only with the optional Licensed CBT Therapist Co-Lead or customer's own therapist per `/rules#fear-of-flying` Cl. 9.2–9.3). Keep pilot age `10+` on `/about` and `/rules` (not `/`), and preserve 2 free jumpseats on all flight packages.
- **Google reviews bar:** Renders exclusively in the header utility bar (`LiveMetarBar.tsx`, never a home carousel), newest first, via `GET /api/reviews?language=` (never `?lang=`). **Never edit `lib/reviews/last-known-rating.json` by hand** (weekly CI owns it).

### Multilingual (7 Languages) & RTL/Bidi
- **7 locales (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`):** Hebrew (`he`, default) and Arabic (`ar`) are RTL; all others LTR. Use Western Latin digits (`ar-u-nu-latn`) where telemetry/metrics appear.
- **Zero `isRTL ? he : en` text hacks:** Resolve all text from typed 7-locale dictionaries (`LocalizedRecord<T>`). Reserve `isRTL` strictly for layout/alignment. Never mix Hebrew (`\u0590-\u05FF`) and Arabic (`\u0600-\u06FF`) scripts.
- **Telemetry isolation:** Wrap METAR strings, radio frequencies, ICAO codes, dates/times, prices, and booking references in `<bdi dir="ltr">` (`BidiText`).
- **Generated i18n bundles:** **Never hand-edit `public/data/i18n/**/*.json`**. Edit `lib/i18n/translations.ts`, `lib/i18n/de.ts`, or namespace sources (`lib/i18n/namespace-registry.ts`) and run `npm run i18n:generate`.

### Routing, Booking & Legal Contracts
- **Adaptive `/book` flows:** PRO (`training`) runs a noise-free 2-step flow (`addons = []`). Fear of Flying (`fear_of_flying`) runs a calm 2-step flow with zero recreational add-ons, allowing only the optional native Licensed CBT Therapist Co-Lead (`addon-cbt-therapist`, `+₪350`) via `isAddonAllowedForPackage()`. Recreational runs 3 steps (or 2-step 90m/₪850 World Trio fast-track from `/experiences`), capped at `MAX_MISSION_ADDONS = 2` (Extra Seat excluded) with promotional tier bump-ups and Option A grid switching. Never hide 0-slot packages from the DOM; render open slots only with actionable recovery (`Check Next Day`, duration switches); enforce the 1-year booking horizon.
- **Unlisted `/refund` (§14ט(ב)(4)):** Keep `/refund` `noindex, nofollow` and out of Navbar, sitemap, `llms.txt`, structured data, and `robots.txt`; surface it in the Footer as the statutory §14ט(ב)(4) cancellation link (`Cancel Transaction / ביטול עסקה`).
- **Legal clauses & consent:** `/rules` follows the counsel-drafted 24-chapter `2026.12.2` structure (Chapters 1–23 + Chapter 24 Crew Club). Load legal bodies dynamically from `lib/legal/content/*` (Hebrew SSR via `public/data/legal/*.he.json`, non-Hebrew client-only). Any legal/consent wording change must bump `LEGAL_DOCUMENT_VERSION` / `CONSENT_VERSION` in `lib/legal/versions.ts`. Keep one unchecked checkout checkbox covering Terms, Cancellation Policy, and Privacy Policy — never bundle mandatory commercial filming consent (Clauses 15.3–15.6).
- **Registry-backed SEO:** Never hand-type prices, hours, or ratings in metadata, JSON-LD, or `public/llms.txt` — derive from registries; emit `FaqPageJsonLd` only beside a visible FAQ.

---

## 3. Single Source of Truth Index

| Domain Fact | Authoritative File |
| :--- | :--- |
| Flight packages, prices, durations, add-ons (22: 21 consumer + 1 FoF CBT), jumpseats | [`lib/catalog/flight-catalog.ts`](lib/catalog/flight-catalog.ts), [`lib/catalog/flight-addons-expansion.ts`](lib/catalog/flight-addons-expansion.ts) |
| Flight tracks (4 consumer + 2 PRO subscriptions) | [`lib/data/subscription-passes.ts`](lib/data/subscription-passes.ts) |
| World Trio routes & scenario adventures (36 trios: 18 bookable + 18 on-request [8×60m + 10×90m], 10 adventures) | [`lib/data/experience-routes.ts`](lib/data/experience-routes.ts), [`lib/data/experience-routes-meta.ts`](lib/data/experience-routes-meta.ts), [`lib/data/on-request-route-index.ts`](lib/data/on-request-route-index.ts) |
| Facility address, hours, phone, WhatsApp, socials | [`lib/config/facility-info.ts`](lib/config/facility-info.ts) |
| Brand colour scales, themes, Cockpit tones, CSS rules | [`app/globals.css`](app/globals.css), [`lib/theme/ui-theme-context.tsx`](lib/theme/ui-theme-context.tsx) |
| Permanent 301 redirects & Next.js build config | [`next.config.mjs`](next.config.mjs) |
| Edge CSP nonces, locale rewrites, preview headers | [`proxy.ts`](proxy.ts) |
| Environment variables (complete inventory) | [`.env.example`](.env.example) |
| Live release, active work, owner blockers | [`docs/STATE.md`](docs/STATE.md) |
| Architecture decisions, working rules, open items | [`docs/adr/README.md`](docs/adr/README.md) |
| System topology, Mermaid flows, module map | [`ARCHITECTURE.md`](ARCHITECTURE.md) |
| Testing strategy, suites, quality gates | [`TESTING.md`](TESTING.md) |
| Security policy & disclosure | [`SECURITY.md`](SECURITY.md) |
| Scheduler, Dashboard, Calendar i18n, Crew Club specs | [`docs/specs/scheduler.md`](docs/specs/scheduler.md), [`docs/specs/dashboard.md`](docs/specs/dashboard.md), [`docs/specs/calendar-i18n.md`](docs/specs/calendar-i18n.md), [`docs/specs/loyalty.md`](docs/specs/loyalty.md), [`docs/specs/slot-utilization-study.md`](docs/specs/slot-utilization-study.md) |
| Wix Headless integration, pricing SPI & cutover | [`docs/wix/architecture.md`](docs/wix/architecture.md), [`docs/wix/cutover-runbook.md`](docs/wix/cutover-runbook.md) |
| Wix CLI Custom App (pricing, validations, order webhooks) | [`wix-apps/sim-dream-birthday-pricing/`](wix-apps/sim-dream-birthday-pricing/) |
| CI/CD, reviews, blog languages, booking QA, bundle ops | [`docs/ops/ci-cd.md`](docs/ops/ci-cd.md), [`docs/ops/google-reviews.md`](docs/ops/google-reviews.md), [`docs/ops/blog-language.md`](docs/ops/blog-language.md), [`docs/ops/booking-qa.md`](docs/ops/booking-qa.md), [`docs/ops/client-bundle.md`](docs/ops/client-bundle.md) |
| Copy, art direction & wave-audit skills | [`.agents/skills/simdream-copy-i18n/SKILL.md`](.agents/skills/simdream-copy-i18n/SKILL.md), [`.agents/skills/simdream-marketing-art-direction/SKILL.md`](.agents/skills/simdream-marketing-art-direction/SKILL.md), [`.agents/skills/simdream-wave-audit/SKILL.md`](.agents/skills/simdream-wave-audit/SKILL.md) |

---

## 4. Verification Gates

Run before reporting any code change complete (never claim done on a red check):

```bash
npm run lint          # Strict TypeScript typecheck + type-hygiene check
npm run docs:verify   # Single-Source-of-Truth docs & byte-budget check
npm run test:quick    # lint + releases:verify + docs:verify + all 4 Vitest projects with coverage
npm run build         # Production Next.js compile (0 errors)
```

Before calling a feature complete, run `npm run test:all` (full Vitest + Playwright + axe suite; see [`TESTING.md`](TESTING.md)). After touching Wix catalog/services, run `npm run wix:smoke`. After a Wix staging publish, verify with `npm run test:staging:content:docker`.
