# Client bundle: what every page ships, and completed optimizations

[`docs/wix/architecture.md`](../wix/architecture.md) covers the Worker (server) bundle rules (`14 MiB` budget, `*Intl` client-only pattern). This note tracks browser JavaScript bundle optimizations and related Worker deduplication.

## Historical baseline (2026-11-26, `main` `595e33f`)

Measured by building with `npm run build`, serving with `npm run start:local`, saving a page's HTML, and summing the gzipped `/_next/static/chunks/*.js` script tags referenced by the page:

| Page | Baseline scripts | Baseline gzipped |
| :--- | :--- | :--- |
| `/` | 16 | 498 KiB |
| `/book` | 20 | 636 KiB |
| `/subscriptions` | 17 | 537 KiB |

At that baseline, three large chunks were shipped on every page even when unused:

1. All seven languages in `lib/i18n/translations.ts` (~142 KiB gzipped).
2. The Wix SDK (`@wix/sdk`, `redirects`, `members`, `pricing-plans`, ~61 KiB gzipped), statically imported by the root auth provider.
3. The legacy `@supabase/supabase-js` SDK (~56 KiB gzipped).

---

## Step 1 — Shipped & superseded: Supabase SDK removed (PR #437)

The initial step lazy-loaded the legacy `@supabase/supabase-js` SDK, cutting ~56 KiB gzipped from every route. In **PR #437**, Supabase was retired and removed entirely as part of the Pure Wix Headless cleanup — zero Supabase code or SDK ships to browsers or the Worker.

## Step 2 — Shipped (PR #409): per-language client i18n bundles

Translations were split into per-language client modules (`lib/i18n/`) so visitors download Hebrew (the SSR default) plus only their active language instead of all seven language tables on every page. Non-Hebrew dictionaries load on demand inside the existing pre-hydration hand-over without adding Suspense streaming regressions to the legal pages.

## Step 3 — Shipped (PR #404 / #438): lazy `@wix/sdk` via `lib/wix/member-client-config.ts`

`lib/wix/member-client-config.ts` holds the zero-SDK browser helpers (`getWixBrowserClientId()`, `isWixBrowserClientConfigured()`, `hasStoredWixMemberSession()`, storage keys, and session-change event names). Anonymous visitors on public pages skip downloading `@wix/sdk` on mount; the full `lib/wix/member-client.ts` SDK bundle is loaded dynamically via `import()` only when a stored Wix member session is detected or when the visitor invokes sign-in, checkout, or `/dashboard` data loading.

## Step 4 — Shipped (PR #427): lazy `AmazonFlightStorefront` via `next/dynamic`

On `/book`, `components/booking/BookingStorefrontView.tsx` loads `AmazonFlightStorefront` on demand via `next/dynamic(..., { loading: () => <BookingLoadingFallback /> })`, so visitors using the default guided booking wizard do not download the desktop Express Shop storefront bundle until they switch views.

## Server / Worker bundle companion note (PR #461)

In addition to the client bundle steps above, `next.config.mjs` configures `serverExternalPackages: ['zod']` (PR #461) to deduplicate `zod` into a single server copy inside the OpenNext / Wix Managed Hosting Cloudflare Worker bundle, keeping the Worker comfortably under its 14 MiB upload budget.
