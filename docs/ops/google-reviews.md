# Google Reviews Bar & Header Column

Binding operational rules for [`components/layout/LiveMetarBar.tsx`](../../components/layout/LiveMetarBar.tsx), [`components/layout/navbar/`](../../components/layout/navbar/), [`components/home/HomeHeroSpotlight.tsx`](../../components/home/HomeHeroSpotlight.tsx) (Slide 2 aggregate), [`lib/reviews/`](../../lib/reviews/), and [`app/api/reviews/route.ts`](../../app/api/reviews/route.ts).

## 1. Header Layout & Placement

- **Single centred column:** The utility bar (`LiveMetarBar.tsx`) and navbar share one `max-w-7xl` column. Reviews and quick links form one centred cluster rather than sitting at opposite edges (guarded by `tests/unit/google-reviews-hook.test.ts`, `tests/unit/google-reviews-cache.test.ts`, and `tests/usability/responsive.spec.ts`).
- **Single review-list placement only:** Individual Google review texts and the chronological dropdown remain **exclusively** in the header utility bar (`LiveMetarBar.tsx`)—zero home-page review-text carousel or duplicate review copy. As a strictly scoped aggregate social-proof exception, [`HomeHeroSpotlight.tsx`](../../components/home/HomeHeroSpotlight.tsx) (Slide 2, PR `#629`) shares `useGoogleReviewsFeed()`'s single deduplicated aggregate `overallRating` + `totalReviewsCount` + `directReviewsUrl` (reading `LAST_KNOWN_GOOGLE_RATING` until live `/api/reviews` resolves; never hand-typed). On `/fear-of-flying`, [`FearTestimonialsSection.tsx`](../../components/fear-of-flying/FearTestimonialsSection.tsx) (`#881`) also displays 3 static verified customer review screenshots with 7-locale summaries.
- **Responsive phone chrome:**
  - From `360px` up to `md`, the WhatsApp action sits beside Book in the navbar so the utility bar fits the rating, social icons, and language selector on one row without overlap. Below `360px` and from `md` up, WhatsApp sits in the utility bar.
  - The footer is visible on phones with collapsible `FooterCollapsibleColumn` `<details>` link columns and a compact legal bottom bar (`#984`; `FooterLegalDrawer` and duplicate column legal links remain `hidden md:block`), while `MobileAboutGroup` keeps "Cookie settings" (`ConsentSettingsLink`) accessible in the mobile menu.
  - Header markup, IDs, and test hooks live in `components/layout/navbar/`; never grow `Navbar.tsx` past 400 lines.

## 2. Review Display & Google Policy Requirements

When live review data is available:

- **Rating row:** Large numeric score, five stars filled proportionally, and a localized count (e.g., `4.9 ★★★★★ 127 reviews`).
- **Chronological dropdown:** Clicking opens a scrollable dropdown sorted strictly **newest first** (`sortNewestFirst()`), never Google's "most relevant" order. Star-only reviews are dropped.
- **Attribution & notices:** Each review shows Google's author attribution (avatar, name, optional profile link), publish date and relative time, Google's translation into the page language with a **"Show original"** switch and **"Translated by Google"** notice, plus the ordering notice and Google review-policy link.
- **Query parameter (`language`, never `lang`):** Requests call `GET /api/reviews?language=<lang>&page=<n>`. Wix Multilingual owns `?lang=` on Wix hosting and 301-strips `?lang=he`, which would serve English to Hebrew visitors. `lang` stays only as a read-only legacy alias on `/api/reviews` and `/api/blog`.

## 3. Caching & Rate Limits

- **Twice-daily Israel window:** [`lib/reviews/google-reviews-cache.ts`](../../lib/reviews/google-reviews-cache.ts) (`getCachedGoogleReviews(language, page)`) caches results in a plain-value per-isolate `06:00` / `17:00` Israel window (`lib/reviews/snapshot-window.ts`). No cross-request Promise sharing (`workerd` I/O safety).
- **Boundary protection & backoff:**
  - A 15-second concurrent boundary-refresh cooldown (`LIVE_INFLIGHT_COOLDOWN_MS`) serves the previous window to concurrent callers instead of fanning out.
  - A window seals only when Cloud Translation succeeds for every configured language (`translationsComplete !== false`); otherwise, or on upstream error, a 5-minute retry backoff (`LIVE_ERROR_RETRY_BACKOFF_MS`) activates while retaining the previous window.
- **HTTP caching & throttling (`app/api/reviews/route.ts`):**
  - Throttled under `reviews-ip` in `lib/security/throttle.ts` (`60/1m` per IP, `300/1m` shared; `#710`).
  - Returns `Cache-Control: public, s-maxage=1800, stale-while-revalidate=3600` when populated and translated; returns `Cache-Control: no-store` when `reviews.length === 0` or `translationsComplete === false`.
  - Cold-isolate requests for `?page=2+` walk pages sequentially up to `Math.min(targetPage, MAX_REVIEWS_PAGES)` bounded by `deadlineMs` (`#710`) so multi-isolate Workers fulfill paginated loads without returning `overallRating: 0`.
- **Credential redaction:** Upstream errors throw sanitized `GoogleReviewsSourceError` instances that strip `?key=...` query strings and OAuth secrets before logging.

## 4. Data Sources & Translation

### Primary: Google Business Profile API v4 (full-scroll pagination)

Active when all five server-only OAuth env vars are set (`GOOGLE_BUSINESS_PROFILE_CLIENT_ID`, `GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET`, `GOOGLE_BUSINESS_PROFILE_REFRESH_TOKEN`, `GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID`, `GOOGLE_BUSINESS_PROFILE_LOCATION_ID`):

- [`lib/reviews/google-business-profile-source.ts`](../../lib/reviews/google-business-profile-source.ts) calls `GET https://mybusiness.googleapis.com/v4/accounts/{accountId}/locations/{locationId}/reviews?pageSize=50&orderBy=updateTime%20desc` using a plain-value per-isolate OAuth token cache (60s expiry margin, single 401 retry).
- Strips inline `(Translated by Google) / (Original)` wrappers to preserve original text, skips up to 3 consecutive star-only pages, and paginates up to `MAX_REVIEWS_PAGES = 25` (1,250 reviews).
- Translations run lazily per `(page, language)` via Google Cloud Translation Basic v2 (`lib/reviews/review-translation.ts`, chunked at 50 segments/request) and are cached per window (LRU-28).
- In the browser, `LiveMetarBar` loads page 1 on mount, appends subsequent pages via `IntersectionObserver` (gated on `!loadMoreFailed` to stop auto-refire loops on failure or zero-row pages, `#710`) plus an accessible `Load more reviews` button (`data-google-reviews-load-more`), and closes the dropdown on outside `pointerdown` clicks (`#710`).
- **One-time owner setup:** After GBP API approval, run `node scripts/google-business-profile-auth.mjs` locally with the SimDream GBP owner account to mint the refresh token and discover Account/Location IDs, then set the five env vars via `wix env set`.

### Fallback: Legacy Place Details API (newest 5 reviews)

Active when GBP credentials are unset (or fail on cold start) and `GOOGLE_PLACES_API_KEY` is configured:

- [`lib/reviews/google-reviews-source.ts`](../../lib/reviews/google-reviews-source.ts) calls legacy Place Details with `reviews_sort=newest` and `fields=reviews,rating,user_ratings_total` (Places API (New) returns only 5 relevance-ranked reviews with no sort option).
- Because Google Places never translates reviews (passing a language only filters by it), [`lib/reviews/review-translation.ts`](../../lib/reviews/review-translation.ts) translates non-matching reviews via Cloud Translation Basic v2 (`format: text`, mapping `iw`/`yi` → `he`). `GOOGLE_TRANSLATE_API_KEY` optionally overrides `GOOGLE_PLACES_API_KEY`. If translation fails, originals are served as written.

## 5. Last-Known Aggregate Fallback

When no Google credentials are configured or the first cold-start read fails:

- The utility bar (and `HomeHeroSpotlight.tsx` Slide 2 via `useGoogleReviewsFeed()`) renders the five filled stars, grade, and count as a plain link to the Google profile using `LAST_KNOWN_GOOGLE_RATING` from [`lib/reviews/last-known-rating.json`](../../lib/reviews/last-known-rating.json) (two numbers only—never store review text).
- **Never edit `last-known-rating.json` by hand or hard-code its numbers in tests.** [`.github/workflows/google-rating-refresh.yml`](../../.github/workflows/google-rating-refresh.yml) runs `scripts/refresh-google-rating.mjs` weekly against Places API (New) (`rating,userRatingCount`), regenerates `public/llms.txt`, and opens a rolling `automation/google-rating` PR.
- Live Google numbers always replace the fallback on load, and `tests/a11y/public-routes.spec.ts` holds `/` (including the header utility bar) to zero axe violations across themes.
