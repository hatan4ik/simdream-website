# Sim Dream LTD — Boeing 737 MAX Flight Simulation Center

[![Framework](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![Backend](https://img.shields.io/badge/Wix-Headless-0C6EFC)](https://dev.wix.com/docs/go-headless)
[![Styling](https://img.shields.io/badge/Tailwind-CSS-38BDF8)](https://tailwindcss.com/)

Production storefront, adaptive flight booking engine, gifts & gift-card hub, Flight Tracks portal, SimDream Crew Club loyalty experience, and Member Flight Deck for **Sim Dream LTD** (`simdream.co.il`) — **Gershon Shatz St 36, Tel Aviv-Yafo, Israel** (`055-507-1307` • `desk@simdream.co.il`).

- **Staging Deployment (sole test target):** `https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com`
- **Live Architecture:** Pure **Wix Headless** (Bookings, eCommerce Cart V2, Gift Cards V1, Pricing Plans V2/V3, Coupons V2, Loyalty V1, Referral Program V1, Blog V3, Site Members PKCE OAuth, native **Wix Email Transmission V1** transactional email with SendGrid v3 fallback), deployed via `@opennextjs/cloudflare` on Wix Managed Hosting.

## Core Capabilities

- **Adaptive Booking Engine (`/book`):** Dual Guided 3-Step Wizard and Express Shop modes; noise-free 2-step flow for PRO airline-interview prep (`/pro`, `addons = []`) and calm 2-step flow for Fear of Flying (`/fear-of-flying`, optional native `+₪350` Licensed CBT Therapist Co-Lead only); capacity-preserving live Wix availability with zero-waste Kantorovich offline mode, promotional tier bump-ups (`MAX_MISSION_ADDONS = 2`), native Wix Bookings add-ons (`22/22`), and a 1-year booking horizon.
- **Commercial Offerings:** Consumer flights (`/experiences`), PRO assessment tiers (`/pro`), 8 multi-session Flight Tracks (6 consumer incl. 2 World Tour on `/subscriptions` + 2 PRO on `/pro#pro-tracks`), Flight Gift Certificates & Digital Gift Cards (`/gifts` with `301` redirects from `/vouchers`), Corporate CRM Workshops (`/workshops`), Ground School (`/ground-school`, online Cart V2 checkout + Wix Forms V4 inquiries), Offers & `BRAVO15` Heroes hub (`/offers`), multilingual Aviation Blog (`/blog`), and the unlisted §14ט(ב)(4) Footer cancellation & Chapters 4/6/7/20 Refund Request engine (`/refund`).
- **SimDream Crew Club & Flight Deck (`/crew-club`, `/dashboard`):** Option 1 Flight Points economy (`₪1 = 1 pt`, `10 pts = ₪1` at checkout), 24-month Crew Ranks, native Wix Loyalty Coupons V1, unlimited `₪200` Friend Gift Cards, Wingman Referrals (`₪50` friend coupon + 24h post-flight `₪100` Gift Card), and Wix Member session history.
- **7-Language Bidirectional UX & 3 Themes:** Native `he` (default, RTL), `ar` (RTL), `en`, `ru`, `fr`, `es`, `de` with `<bdi dir="ltr">` aviation telemetry isolation; **Clean Studio** (default; auto Night Shift → **Squadron**), **SimDream Day**, and **Cockpit Night** (`squadron` / `cobalt` tones; `classic` retired), held to 0 WCAG 2.x AA axe violations.
- **Live Operations & Reviews:** Real-time LLBG METAR & simulator status bar with twice-daily cached Google Reviews (Business Profile API v4 full-scroll pagination with Places API fallback), nonce-based CSP (`proxy.ts`), and fail-closed production guards.

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js 16 (App Router), React 19, TypeScript strict |
| Styling | Tailwind CSS v4 (`app/globals.css` semantic tokens) |
| Backend & Auth | Wix Headless (`@wix/sdk` browser PKCE OAuth only, REST via `fetchWithAuth` & `lib/wix/member-rest.ts`) + tracked Wix CLI Custom App (`wix-apps/sim-dream-birthday-pricing/`, `6` extensions incl. Customer Inspector & Reset; `v5.8.0` baseline) |
| Email & Reviews | Wix Email Transmission V1 (SendGrid v3 fallback), Google Business Profile API v4 / Places API / Cloud Translation v2 |
| Hosting & Runtime | Node 26 / npm 12, OpenNext Cloudflare Worker (`<= 14 MiB` budget) on Wix Managed Hosting |
| Quality | Vitest, Playwright (Chromium/Firefox/WebKit/mobile), axe-core, Node 26 load smoke, Lighthouse, Gitleaks, CodeQL |

## Quick Start

```bash
# Node.js >=26.0.0 <27 and npm >=12.0.0 required (.node-version)
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To test from a phone on LAN or a tunnel, start with `DEV_ALLOW_REMOTE_ORIGINS=true npm run dev` (never set in production).

### Offline Production Preview (`start:local`)

To run a production build locally without Wix or SendGrid credentials:

```bash
npm run build
npm run start:local
```

`start:local` sets `ALLOW_IN_MEMORY_STORE=true` (deterministic Kantorovich timetable + simulated mail). Plain `npm run start` runs fail-closed (`503` without live Wix/email configuration).

## Common Commands

| Command | Purpose |
| :--- | :--- |
| `npm run status` | Fast read-only snapshot of git state, PRs, CI, releases, and staging health |
| `npm run lint` | Strict TypeScript typecheck + type-hygiene check |
| `npm run docs:verify` | Single-Source-of-Truth docs & byte-budget verification |
| `npm run test:quick` | Run `lint`, `releases:verify`, `docs:verify`, and all 4 Vitest projects with coverage |
| `npm run test:all` | Full Vitest + Playwright + axe quality suite |
| `npm run build` | Production Next.js build |
| `npm run wix:build` | Build Cloudflare Worker artifact & enforce `14 MiB` budget + cookie guards |
| `npm run wix:smoke` | Read-only Wix catalog & availability reconciliation |
| `npm run wix:readiness` | Read-only Wix Headless & Crew Club readiness audit |
| `npm run i18n:generate` | Regenerate `public/data/i18n/**/*.json` (core + namespace bundles) after editing translation TS files |
| `npm run test:staging:content:docker` | Read-only Playwright verification of Wix Staging in Docker |

## Documentation

| Document | Scope |
| :--- | :--- |
| [`AGENTS.md`](AGENTS.md) | Engineering rules, product invariants & Single Source of Truth index |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | System topology, Mermaid sequence/flow diagrams & module ownership map |
| [`TESTING.md`](TESTING.md) | Automated quality framework, Playwright projects & CI verification |
| [`SECURITY.md`](SECURITY.md) | Security controls, vulnerability reporting & credential rules |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Branching, PR conventions & contributor workflow |
| [`docs/STATE.md`](docs/STATE.md) | Current release, active initiatives & owner blockers |
| [`docs/adr/README.md`](docs/adr/README.md) | Architecture Decision Records, working rules & open items |
| [`docs/specs/`](docs/specs/) | Scheduler, Dashboard, Calendar i18n, Crew Club Loyalty & slot study specs |
| [`docs/wix/`](docs/wix/) | Wix Headless architecture, pricing/validations SPI, CLI Custom App (`wix-apps/sim-dream-birthday-pricing/`) & cutover runbook |
| [`docs/ops/`](docs/ops/) | CI/CD delivery, Google reviews, blog languages, booking QA, client bundle ops & [World Tour fundraising kit](docs/ops/world-tour-fundraising-kit.md) |

## License

Proprietary — all rights reserved; see [`LICENSE`](LICENSE) (JSON-LD `copyrightHolder` / `usageInfo` metadata via `#920`).
