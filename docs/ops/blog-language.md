# Blog languages, routes and Wix blog queries

How a blog article reaches the visitor in the right language, which PRs built each part, how it fails, and what guards it. Read this before touching `lib/wix/blog.ts`, `components/blog/`, `lib/blog/`, `app/(public)/post/`, `app/(public)/blog/` or the blog entries of `proxy.ts` and `lib/i18n/locale-routing.ts`.

## Languages and routes

Seven languages: `he` (the master, default), `en`, `ru`, `fr`, `es`, `ar`, `de` (`BLOG_SEO_LANGS` in `lib/data/blog-short-slugs.ts`). 41 articles, each a group of seven posts that share one Wix `translationId`.

| URL | What it is |
| :--- | :--- |
| `/blog`, `/en/blog`, `/ru/blog`, ... | The index. `app/(public)/blog/page.tsx` SSRs localized articles directly via `resolveRequestLanguage()` + `listWixBlogPosts({ language: initialLanguage })` projected through `toBlogIndexPost()` (PR `#632`), paired with `<BlogCardIconSprite />` and `.sd-bc*` semantic rules so `/en/blog` (`220 KB`) and `/blog` (`245 KB`) stay comfortably under the `260 KB` Staging SSR payload budget. `BlogIndexView.tsx` skips the redundant mount fetch when `lang === initialLanguage` (PR `#622`), only fetching `GET /api/blog?language=<code>` on client language switches or mismatched initial posts. `generateMetadata()` emits localized title, description, self-referencing canonical, `hreflang` alternates, and `og:locale` per request locale (PR `#490`). The visible URL locale wins over the saved language (#187, #188). |
| `/post/<shortSlug>` | The Hebrew article. `<shortSlug>` is ASCII, from `SHORT_SLUG_BY_TID` (`lib/data/blog-short-slugs.ts`). |
| `/post/<lang>/<shortSlug>` | The translation. Legacy long slugs answer a 301 to the short URL (#183). |

Code: `lib/wix/blog.ts` (the Wix reads, local fallback, and fallback warning logs), `lib/wix/blog-schema.ts` (the zod shape of a Wix post and of a query response), `lib/blog/language-sync.ts` (the article language state machine). `lib/data/blog-slug-map.json` (copied to `public/data/blog-slug-map.json` by `npm run i18n:generate` for Worker runtime loading) maps each `translationId` to the Wix slug of every language plus `localSlug` (the Hebrew article in `public/data/blog-posts.json`), category, cover and CTA.

## Where each part came from

| PR | Established |
| :--- | :--- |
| #76, #79 | The 39 Hebrew articles, `/post/[slug]`, UTF-8 worker output so Hebrew survives the bundle |
| #84, #85 | Article JSON-LD (BlogPosting, breadcrumbs), `llms.txt` from the registries |
| #91, #93, #95 | The Wix translations (scripts only: `language: 'he'` on masters, 3-step publish) |
| #97 | The slug map, `GET /api/blog?lang=`, `BlogPostLanguageSync`, hreflang |
| #99 | The API parameter is `language`; `lang` stays an alias (`lang` is reserved by Wix) |
| #183 | Short canonical URLs, 301s from legacy slugs, six-language SEO, `x-default`, noindex plus a Hebrew canonical when `hasTranslatedBody` is false |
| #187, #188 | `/en`, `/ru`, ... locale URLs; the path locale beats localStorage; localized blog hero |
| #195 | German |
| #306 | Locale-constrained queries and the mismatched-language guard (also introduced the `$hasSome` regression, fixed in #324) |
| #322 | The language-sync navigation loop (`lib/blog/language-sync.ts`) |
| #324 | `slug $eq` in the post query |
| #441, #442 | Localized related-articles aside canonical paths and heading |
| Round 10 (`v1.42.x`) | Bounded per-isolate `wixBlogPostCache` (5m hit / 2m miss, max 200 entries) and 404 scanner-probe short-circuit in `lib/wix/blog.ts` |
| #488, #491 (`v1.46.2`) | Cursor pagination in `listWixBlogPosts()` (`MAX_BLOG_PAGES = 10`, up to 500 posts / 20 s deadline) and Cloudflare `ASSETS` static-JSON fallback via `lib/data/static-json-loader.ts` (with warning logs) |
| #490 | Localized `generateMetadata()` across all 16 `SeoPageKey` routes (later 17 with `/accessibility`; `/blog` + 15 other routes including `/crew-club`; `lib/seo/locales/*`, `lib/seo/request-locale.ts`) and localized `BreadcrumbList` URLs (`lib/seo/blog-structured-data.ts`) |
| #622 | Direct SSR of localized `/<lang>/blog` articles via `resolveRequestLanguage()` + `listWixBlogPosts({ language: initialLanguage })`, skipping redundant mount fetch in `BlogIndexView.tsx` when `lang === initialLanguage` (`tests/unit/blog-ssr-and-seo.test.ts`), plus locale-prefixed `/:lang/blog/:slug` 301s and the 9th i18n JSON namespace (`subscription-passes`) |
| #632 | `BlogIndexPost` / `toBlogIndexPost()` SSR & `GET /api/blog` projection (stripping `contentNodes`, `siblingSlugs`, `translationId`, SEO fields), `<BlogCardIconSprite />` shared SVG sprite, and `.sd-bc*` semantic CSS rules — trimming `/en/blog` SSR from `319 KB` → `220 KB` and keeping `/blog` (`245 KB`) comfortably under the `260 KB` Staging SSR payload budget (`tests/unit/blog-ssr-and-seo.test.ts`) |
| #640 | Western Latin Arabic digits (`ar-u-nu-latn` in `BlogCard.tsx`), RTL `.sd-bc-tag` letter-spacing & Clean Studio `.sd-bc` theme CSS (`app/globals.css`), brand-safe `purple` category badge (`lib/data/blog-categories.ts`), trimmed search handling (`BlogIndexView.tsx`), and the 10th i18n JSON namespace (`hero-spotlight`, SSR-served from `app/page.tsx`) |

## Wix queries (verified on the live API, 2026-11-24)

Endpoint used by the code: `https://www.wixapis.com/blog/v3/posts/query` (the reference shows `/v3/posts/query`; both answer alike). The body is `{ query: { filter, cursorPaging }, fieldsets }`.

| Query | Result |
| :--- | :--- |
| list: `language $eq` plus `cursorPaging` | accepted |
| post: `slug $eq` plus `language $eq` | accepted, one post in that language for all seven languages |
| `slug $hasSome` | **HTTP 400**, "Field 'blogSeo.slug' is using non allowed operator '$hasSome'" |
| `language $hasSome` | **HTTP 400** |
| `slug $in`, `language $in` | accepted |

The Wix reference lists `$hasSome` for `slug`, but the live API rejects it. Never change an operator from the reference alone: run the exact body first as an anonymous visitor (read-only). The OAuth client id is the public `appId` in `wix.config.json`: `POST https://www.wixapis.com/oauth2/token` with `{ "clientId": "<appId>", "grantType": "anonymous" }`, then `POST` the query with the returned `access_token` in the `Authorization` header. Keep requests few and slow.

### Per-isolate post cache & scanner-probe short-circuit (`lib/wix/blog.ts`, Round 10)

To avoid redundant upstream Wix Blog v3 calls and protect the Worker against 404 scanner traffic, `resolveBlogPost()` applies two lightweight guards before hitting Wix:

- **Scanner-probe short-circuit:** Unknown slugs (not present in `blog-slug-map.json` or short/legacy slug maps) that are empty, exceed 180 characters, or end with a file-extension pattern (`/\.[a-z0-9]{1,8}$/i`, e.g. `.php`, `.env`, `.xml`) return `undefined` (404) immediately without calling Wix Blog v3.
- **Bounded `wixBlogPostCache` & 60s outage backoff:** Per-isolate `createTtlCache` capped at **200 entries** (`createTtlCache({ maxEntries: 200 })`; expired entries are purged first, then the oldest entry on overflow). Successful Wix post lookups are cached for **5 minutes** (`WIX_BLOG_LIST_CACHE_TTL_MS = 300_000` ms), confirmed `NO_SLUG` 404 misses are negative-cached for **2 minutes** (`WIX_BLOG_POST_MISS_TTL_MS = 120_000` ms), and upstream list failures activate a **60-second** per-isolate `wixBlogRetryAfterMs` backoff so non-Hebrew requests serve the local fallback immediately instead of stalling 8s. `resetWixBlogListCacheForTests()` clears caches and backoff.

## Fallbacks, and why they must be loud

`resolveBlogPost` and `listWixBlogPosts` fall back to the local Hebrew articles when Wix is unreachable, answers with an unexpected shape, or has no post in the language. The fallback labels the post with the requested language and `hasTranslatedBody: false`, which makes the article page noindex with a canonical pointing at the Hebrew page. Every fallback now logs one line with the language and the reason (`console.warn`, no request data). A rejected query once served every translation in Hebrew for hours with no signal.

## Language synchronisation on an article

`components/blog/BlogPostLanguageSync.tsx` is one effect over `lib/blog/language-sync.ts`:

1. The article wins on arrival: if the saved site language differs from the article's, the site language is switched to the article's. No navigation.
2. Only a language the visitor picks afterwards navigates, once, to the translation (`siblingPaths`, then `siblingSlugs`).

The state machine keeps a "correction requested, not landed yet" state. Without it the second effect saw the stale language in the commit that corrected it and bounced between the article and its translation (41 navigations in 3 s, #322).

## Guards

| Guard | File |
| :--- | :--- |
| Query shapes, per-language resolution, `$eq` only, logged fallbacks | `tests/unit/wix-blog.test.ts` |
| Language-sync decisions, simulated render by render | `tests/unit/blog-multilingual.test.ts` |
| The loop, in three browsers | `tests/e2e/language-theme.spec.ts` (`blog article language sync`) |
| Path locale extraction, hero localization | `tests/unit/blog-multilingual.test.ts` |
| `/<lang>/blog` SSR localized article render, mount-fetch dedup, and `toBlogIndexPost` payload-budget stripping (`< 25 KB` serialized `initialPosts`, `< 70 KB` 41-card HTML) | `tests/unit/blog-ssr-and-seo.test.ts` |
| hreflang, `x-default`, noindex fallback, 301s | `tests/unit/blog-ssr-and-seo.test.ts` |
| A translated article: English title, `en-US` JSON-LD, self canonical, hreflang for 7 languages plus `x-default`; an untranslated one is noindex with the Hebrew canonical | `tests/unit/blog-multilingual.test.ts` |
| The URL language beats the saved one (`selectPreferredLanguage`: path, then routed, then saved, then server language) | `tests/unit/language-preference.test.ts` |
| Every language of two articles, the language-sync loop and both blog indexes on the deployed staging site, in a real Chromium | `wix-release.yml` (`verify-deployed-tag`) runs `npm run test:staging:content` automatically in CI after every publish (`npm run test:staging:content:docker` available for local ad-hoc runs) |
| Every mapped group has all seven languages on live Wix | `tests/unit/blog-multilingual.test.ts` (logic, fake responses) and the nightly job (live) |
| Article JSON-LD and breadcrumbs | `tests/unit/blog-ssr-and-seo.test.ts`, `tests/e2e/seo-contract.spec.ts` |
| API route | `tests/integration/public-feeds-api.test.ts` |
| A translated article after a Wix publish | the shared smoke check `scripts/wix-deploy-smoke.sh` (called by `ci.yml` and `wix-release.yml`) |

## Live contract check (nightly)

`npm run wix:check-blog-languages` (`scripts/check-wix-blog-languages.ts`, pure logic in `lib/wix/blog-language-contract.ts`) proves against the LIVE Wix API, as an anonymous visitor and read-only, that every translation group in `lib/data/blog-slug-map.json` has exactly one post per language with that slug (41 groups x 7 languages = 287 checks in 14 requests: one `slug $in` batch per language plus the exact `slug $eq` plus `language $eq` body the resolver sends). It reports `missing`, `wrong-language`, `duplicate`, `http-error`, `truncated`, `no-slug` and `not-checked`, paces requests 600 ms apart, stops at the first HTTP 429 and never prints the token; any finding exits 1. The `wix-blog-languages` job in `.github/workflows/nightly.yml` runs it every night, so a rejected operator or a post removed from Wix is caught within a day even when nothing is released. It does not run on pull requests (network, and Wix owns the data), so the post-publish smoke check remains the gate for a release.

## Known gaps

- A rejected Wix operator is caught by the nightly job and the post-publish smoke check, not before merge: no pull-request check talks to Wix.
- The sandbox browser tests cannot see translated articles (the test sandbox blanks the Wix ids, `SANDBOX_ENV`). A real browser verifies them automatically in CI after every publish via `wix-release.yml` (`verify-deployed-tag` runs `npm run test:staging:content` + `npm run wix:check-blog-languages`, with `npm run test:staging:content:docker` available for local ad-hoc runs). The render itself is covered by `tests/unit/blog-multilingual.test.ts` (mocked English post) and the live data by the nightly check.
- The proxy locale header (#187) is covered only by e2e.
- Article pages now emit `<article lang={lang}>`, localize `BlogPosting.author.name` / `description` (`he` vs. non-`he`), support named authors (`simdream-captains`, `edan-eisenberg`), render deterministic H2 anchor IDs + Table of Contents (`>= 3` H2s), optional Quick Answer and visible FAQ (`FAQPage` JSON-LD only when rendered), category service-hub links, `ground_school`/`workshops` CTAs, and an RSS 2.0 feed at `/rss.xml`.
- Metadata (`<title>`, `<meta description>`, canonical, `hreflang`, `og:locale`, and JSON-LD `BreadcrumbList` URLs) is now localized on the server for all 17 `SeoPageKey` routes (`/blog` + 16 other routes including `/crew-club` and `/accessibility`) via `generateMetadata()` and `lib/seo/request-locale.ts` (PR `#490`). Both `/<lang>/blog` (PR `#622`) and the routes backed by the **20** SSR-registered `COPY_NAMESPACES` (`SSR_COPY_NAMESPACES`: `pro`, `subscriptions`, `subscription-passes`, `about`, `fear-of-flying`, `experiences`, `hero-spotlight`, `home-readouts`, `ground-school`, `crew-club`, `points-guide`, `offers`, `contact`, `legal-consent`, `legal-pages`, `accessibility`, `booking-scheduler`, `page-faqs`, `blog-cta`, `world-tour-80` — part of the **26** `COPY_NAMESPACES` / **182** per-locale JSON bundles + `7` root = **`189`** JSON files in `lib/i18n/namespace-registry.ts` after PRs `#658`–`#923`) now SSR localized copy asynchronously from static JSON via `getServerLocaleBundle()` / `getServerNamespaceCopy()` / `lib/data/static-json-loader.ts` and `listWixBlogPosts({ language: initialLanguage })` (with `public/data/blog-slug-map.json` also offloaded off the Worker in PR `#700`), while the **6** client-only namespaces (`consent`, `dashboard-vouchers`, `crew-club-member`, `crew-club-phase2`, `refund`, `media-release`) and remaining client-heavy widgets hydrate copy client-side via `useNamespaceCopy()` / `LanguageProvider` so non-Hebrew locales stay out of `.wix-worker/worker.js`.
