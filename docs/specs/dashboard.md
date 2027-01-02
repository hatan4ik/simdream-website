# SimDream Member Flight Deck (`/dashboard`) Reproduction Specification

This specification is the architectural blueprint for reproducing the **SimDream Member Flight Deck (`/dashboard`)** with exact Pure Wix Headless fidelity, security boundaries, 3-theme support (including Cockpit Night tones), and 7-language internationalization.

> **Back-office operations notice:** All custom `/admin` and `/api/admin/*` routes are **retired**. Staff booking operations, calendar management, Pricing Plans, coupons, gift cards, and CRM workflows run natively in the **Wix Dashboard**.

---

## Master AI Agent Prompt

> **Instructions for AI Agent**:
> You are tasked with implementing or reproducing the **Member Flight Deck (`/dashboard`)** for **Sim Dream LTD** (`simdream.co.il`), a Boeing 737 Flight Simulation Center in Tel Aviv, running on **Pure Wix Headless**.
>
> The Member Flight Deck is the customer-facing portal for authenticated Wix Site Members to view their upcoming flight missions, active Wix Pricing Plan subscriptions (`WixMemberSubscriptionPanel` in `compact` mode), **SimDream Crew Club** loyalty hub (`MemberCrewClubPanel`), and historical flight log.
>
> Follow the exact Pure Wix Headless authentication flow (Wix Site Members OAuth PKCE), `GET /api/my-bookings` projection (Wix Bookings Reader V2 + Wix Calendar V3 `memberId/me`), stale-session `401` cleanup, 4 mapped localized error keys, 3 interface themes (Clean Studio default with auto Night Shift → Squadron, Brand Daylight, Cockpit Night with Squadron/Cobalt tones; Classic retired in `#986`), and 7 languages (`he`, `en`, `ru`, `fr`, `ar`, `es`, `de`) detailed below. Do **not** build `/admin` routes, `paidSpend` KPIs, or Stripe receipt controls.

---

## 1. High-Level Member Flight Deck Topology

```mermaid
flowchart TD
    Member(["Authenticated Wix Site Member"]) --> OAuth["Wix Site Members OAuth (PKCE)<br/>useAuth() • /wix/members/callback • lib/wix/member-callback-return.ts"]
    OAuth -->|Bearer Member Access Token| API["GET /api/my-bookings<br/>(Verified Wix Member + confirmed email)"]
    API --> Reader["Wix Bookings Reader V2<br/>(Member extended bookings)"]
    API --> Calendar["Wix Calendar V3<br/>(/events/memberId/me)"]
    Reader --> Merge["lib/wix/member-bookings.ts<br/>Deduplicated Mission Projection"]
    Calendar --> Merge
    Merge --> FlightDeck["Member Flight Deck (/dashboard)<br/>Pilot Command Header • Upcoming Missions (paginated)<br/>Compact Flight Tracks • Tabbed Crew Club Hub • Flight Log History"]
    OAuth --> SubPanel["WixMemberSubscriptionPanel (compact)<br/>Active Wix Pricing Plan Orders & Covered-Session Links"]
    OAuth --> LoyaltyAPI["GET /api/loyalty/account?include=referral,vouchers<br/>POST /api/loyalty/convert-coupon & convert-gift-card"]
    LoyaltyAPI --> CrewClub["MemberCrewClubPanel<br/>Wallet & Rewards • Wingman Referrals • Points Activity"]
    API -.->|HTTP 401| ClearSession["clearUnauthorizedWixSession()<br/>(lib/wix/member-client-config.ts)"]
```

Back-office staff operations (bookings CRUD, vouchers/gift cards, Pricing Plans, corporate inquiries) are handled directly in the **Wix Dashboard** rather than in Next.js `/admin` routes.

---

## 2. Member Flight Deck (`/dashboard`) Implementation Specification

### A. Route & Component Architecture
- **Layout**: [`app/dashboard/layout.tsx`](../../app/dashboard/layout.tsx)
  - Client component (`'use client'`) inside the shared site shell (`Navbar` + `Footer` carry the official logo, language switcher, theme switcher, and Cockpit tone switcher).
  - Renders the sticky (`lg:sticky lg:top-24`) left Pilot Sidebar with pilot display name, LTR-isolated truncated email, active-flyer status badge (proportional font, never `font-mono` in RTL), localized navigation links (`useLocalizedInternalHref()` for `/dashboard`, `/book`, `/gifts`, inside `<nav aria-label=... data-dashboard-nav="">` excluded from global header-glass rules), and `Sign Out` button.
- **Page & Client View**: [`app/dashboard/page.tsx`](../../app/dashboard/page.tsx) renders [`components/dashboard/DashboardView.tsx`](../../components/dashboard/DashboardView.tsx) (`'use client'`; `dashboard-vouchers` copy hydrates client-side via `useNamespaceCopy('dashboard-vouchers')` after PR `#673` removed it from `server-namespace.ts` to keep non-Hebrew member copy out of the Worker bundle).
  - `DashboardView.tsx` consumes `useAuth()`, `useLanguage()`, and `useLocalizedInternalHref()`.
  - Uses `lib/wix/member-client-config.ts` (`getWixMemberAuthHeaders`, `hasStoredWixMemberSession`, `isWixBrowserClientConfigured`, `clearUnauthorizedWixSession`) which lazily imports `lib/wix/member-client.ts` only on HTTP `401` cleanup so anonymous visitors on other routes do not pay the Wix SDK bundle cost.
  - Unauthenticated state renders an inline sign-in prompt card linking to `/login` (and a loading card while auth resolves).
  - Date filtering uses Israeli calendar time (`israelToday()` from `lib/scheduler/israel-clock.ts`, timezone `Asia/Jerusalem`).
  - Pilot-first vertical hierarchy:
    1. **Compact Pilot Command Header** with inline telemetry pills (`upcomingBookings.length`, `bookings.length`), `<bdi dir="ltr">` email, and the page's sole `primary` CTA (`Book next mission`) — **no `paidSpend` KPI** and **no Stripe receipt or boarding-pass buttons**.
    2. **Upcoming Missions** (`<section aria-labelledby="upcoming-missions-heading">`) with inline `loadError` alert and clean 5-row pagination (`Show all ({count})` / `Show fewer`).
    3. **Active Flight Tracks** via [`components/wix/WixMemberSubscriptionPanel.tsx`](../../components/wix/WixMemberSubscriptionPanel.tsx) (`compact` prop — omits duplicate `Sign out`, redundant member name, and verbose signup blurb; non-Hebrew copy offloaded to the `subscriptions` JSON namespace via `useOptionalNamespaceCopy('subscriptions')` in `#747`).
    4. **SimDream Crew Club Hub** via [`components/crew-club/MemberCrewClubPanel.tsx`](../../components/crew-club/MemberCrewClubPanel.tsx) (3-stat summary strip with direct checkout link, BiDi-safe `<bdi dir="ltr">` rank fractions, inline `MemberRankPerksBar`, and accessible 3-tab segmented workspace: `Wallet & Rewards` [`MemberVouchersTracker` displaying active/pending Loyalty Vouchers, received-vs-sent Digital Gift Cards, and `#738`/`#747` `SDGC-*` Flight Gift Certificates (`giftCertificates` merged into `GET /api/loyalty/account?include=vouchers`, with live Coupons V2 sync via `queryWixCouponsByCodes()` `#1074`, `{ $date }` unwrapping via `readWixDateIso()` `#1077`, 1-click `/book?package=<pkg>&code=...` slug redeem links, and collapsible native `<details>` `Past & used ({count})` section via `pastItemsLabel` `#1074`) + 2-card `MemberVoucherConverter` for Coupons vs. ₪200 Friend Gift Card], `Wingman Referrals` [`MemberWingmanReferralCard` + `WingmanInviteComposer`], and `Points Activity` [`MemberLedgerList`]).
    5. **Flight Log History** (`<section aria-labelledby="flight-history-heading">`) with 5-row pagination, sentence-case status badges (all 5 `BookingStatusKey` states including `completed` and `paymentStatus === 'refunded'`), and `receiptNotice` / `guestBookingsNotice`.

### B. Data Model & State Machine
```typescript
type DashboardErrorKey =
  | 'loadFailed'
  | 'emailNotConfirmed'
  | 'authRequired'
  | 'bookingDataUnavailable';

type BookingStatusKey =
  | 'cancelled'
  | 'refunded'
  | 'paymentPending'
  | 'completed'
  | 'confirmed';

interface DashboardState {
  bookings: Booking[];
  loading: boolean;
  loadError: DashboardErrorKey | null;
}

// Derived states via useMemo (using israelToday() in Asia/Jerusalem):
// 0. activeBookings: bookings with status !== 'cancelled' (canceled flights are removed from both API and dashboard lists)
// 1. upcomingBookings: active bookings with bookingDate >= today && status !== 'completed' (sorted ascending)
// 2. historyBookings: remaining active past/completed bookings (sorted descending by date/time)
// Live refresh: auto-revalidates on window focus / visibilitychange (throttled >= 10s) plus a manual Refresh button.
```

### C. Security Invariants (Fail-Closed & Verified Wix Member Identity)
1. **Verified Wix Site Members OAuth Only**: `app/wix/members/callback/page.tsx` delegates the PKCE code exchange and return-path validation (`completeWixMemberCallback` + `safeWixCallbackReturnPath`) to `lib/wix/member-callback-return.ts`. `GET /api/my-bookings` (`app/api/my-bookings/route.ts`) enforces per-IP rate limiting (`wix-my-bookings-ip`), validates the Bearer token via `requireAuthenticatedUser()` (`lib/auth/request-auth.ts` → `lib/wix/member-auth.ts`) against Wix Members' current-member endpoint, and requires `emailVerified === true`. `lib/wix/member-auth.ts` returns `null` (`401`) only on malformed tokens or Wix `401`/`403`, and throws `WixMemberAuthUnavailableError` (`503`) on transient Wix 5xx/429/network/timeout errors so `/dashboard` never logs out members on transient Wix hiccups (returning `401` if unauthenticated, `403` if email is unconfirmed, `503` if Wix upstream is unavailable, all with `Cache-Control: private, no-store`).
2. **Stale Session Cleanup on `401`**: When `GET /api/my-bookings` returns HTTP `401` and Wix browser client is configured, `components/dashboard/DashboardView.tsx` immediately calls `clearUnauthorizedWixSession()` (`lib/wix/member-client-config.ts`, shared with booking checkout/loyalty hooks) so expired or revoked member tokens are cleared from `sessionStorage` and listeners are notified.
3. **Combined Wix Bookings Reader V2 + Calendar V3 Projection**: `listWixMemberBookings()` in `lib/wix/member-bookings.ts` queries Wix Bookings Reader V2 (when reader credentials are configured) alongside Wix Calendar V3 (`https://www.wixapis.com/calendar/v3/events/memberId/me`), strictly scoped to the verified member's immutable ID / contact / confirmed email — never a browser-supplied email or member ID.
4. **No Price/Receipt Fabrication on Wix Projections**: For `booking.source === 'wix'` records, the dashboard displays status, reference, localized package title (plus any saved on-request route title), Israel date/time, and duration — hiding total price and omitting any Stripe receipt or local boarding-pass action because Wix Calendar/Reader projections are not statutory tax invoices.

### D. Localized Error Key Mapping (4 Keys)
Server errors from `GET /api/my-bookings` are mapped strictly to the 4 localization keys in `t.member.dashboard.errors` so raw English server text never leaks into other languages (any unknown or network failure falls back to `loadFailed`):

| Server Error Message | Localized Error Key |
| :--- | :--- |
| `Confirm your email address to access member purchases.` | `emailNotConfirmed` |
| `Authentication required.` | `authRequired` |
| `Booking data is temporarily unavailable.` | `bookingDataUnavailable` |
| *(Any other HTTP error or network/JSON exception)* | `loadFailed` |

### E. Date Formatting Across 7 Languages
Use `INTL_DATE_LOCALES` / `getLocalizedDateFormatter()` (`lib/i18n/calendar-presentation.ts`, `LocalizedRecord<string>`) with local-calendar date construction (never UTC midnight parsing) so mission dates never shift across timezones:
- `he`: `'he-IL'` (RTL)
- `en`: `'en-GB'`
- `ru`: `'ru-RU'`
- `fr`: `'fr-FR'`
- `ar`: `'ar-u-nu-latn'` (RTL text with Latin telemetry digits)
- `es`: `'es-ES'`
- `de`: `'de-DE'`

---

## 3. Design System & 3-Theme Styling Tokens

The Member Flight Deck inherits the site's three interface themes (`lib/theme/ui-theme-context.tsx`, `app/globals.css`) and Cockpit Night's two active palette tones (`data-cockpit-tone`, `classic` retired in `#986`):

| Theme / Tone | `<html>` attributes | Canvas / Surfaces | Primary & Accent Tokens |
| :--- | :--- | :--- | :--- |
| **Clean Studio (default; auto Night Shift → Squadron)** | `data-ui="brand" data-look="studio"` | Canvas `#ffffff`, wells `#f5f5f7`, hairlines `rgba(0,0,0,0.08)`, ink `#1d1d1f` | Layered on Brand Daylight tokens with Apple-style pill buttons & typography |
| **SimDream Day (Brand Daylight)** | `data-ui="brand"` | Canvas `#f8fafc`, cards `#ffffff`, wells `#f1f5f9`, ink `#0f172a` | Cerulean `sky-700` (`#136c91`) for text, `sky-400` (`#56B9E9`) primary button; orange `orange-700` (`#cb3200`) for small text |
| **Cockpit Night — Cobalt Navy** | `data-ui="cockpit" data-cockpit-tone="cobalt"` | Chrome `#091428`, canvas `#0C1A33`, card `#13264A`, well `#1B335E` | Brand orange `#FF5500` primary button with `#091428` dark navy label (5.74:1 AA) |
| **Cockpit Night — Squadron Mid-Navy** | `data-ui="cockpit" data-cockpit-tone="squadron"` | Chrome `#0C1D38`, canvas `#102547`, card `#17325E`, well `#21437A` | Brand orange `#FF5500` primary button with `#0C1D38` dark navy label (5.25:1 AA) |

All aviation references, booking codes, email addresses, and `HH:MM–HH:MM IST/IDT` time spans (resolved dynamically for `Asia/Jerusalem` winter/summer time via `israelTimeZoneLabel()`) stay isolated left-to-right (`dir="ltr"`) in RTL locales (`he`, `ar`).

---

## 4. 7-Language Translation Schema (`lib/i18n/`)

Every customer-facing string on the Member Flight Deck resolves via `useLanguage().t.member.dashboard` and `t.member.dashboardNav` across all 7 languages (`'he' | 'en' | 'ru' | 'fr' | 'ar' | 'es' | 'de'`):

```typescript
t.member.dashboard: {
  secureBadge: string;
  defaultPilotName: string;
  bookNextMission: string;
  signInTitle: string;
  signInSubtitle: string;
  signInCta: string;
  loadingFlightDeck: string;
  loadingReservations: string;
  loadingHistory: string;
  upcomingHeading: string;
  historyHeading: string;
  scheduledCount: string;           // uses {count} placeholder
  verifiedHistoryBadge: string;
  pilotInCommandBadge: string;
  receiptNotice: string;
  paymentReceipt: string;
  guestBookingsNotice: string;
  durationMinutes: string;          // uses {minutes} placeholder
  noUpcoming: string;
  bookCockpitSlot: string;
  noHistory: string;
  stats: {
    upcomingLabel: string;
    recordsLabel: string;
  };
  status: {
    confirmed: string;
    completed: string;
    paymentPending: string;
    cancelled: string;
    refunded: string;
  };
  errors: Record<DashboardErrorKey, string>; // loadFailed, emailNotConfirmed, authRequired, bookingDataUnavailable
}
```

---

## 5. Acceptance & Automated Verification Suite

To verify that the Member Flight Deck matches the production standard, run:

```bash
# 1. Typecheck & Unit/Integration verification (incl. Crew Club dashboard UI)
npm run typecheck
npm run test:quick
npx vitest run tests/unit/crew-club-ui-contracts.test.ts

# 2. Member area E2E, i18n & responsive usability checks
npx playwright test tests/e2e/navigation.spec.ts --project=chromium
npx playwright test tests/usability/i18n.spec.ts tests/usability/responsive.spec.ts --project=usability

# 3. Accessibility audit (0 axe color-contrast violations baseline across all themes/tones)
npx playwright test tests/a11y/public-routes.spec.ts --project=a11y
```
