import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  configuredBusinessProfileConfig,
  fetchBusinessProfileReviewsPage,
  parseBusinessProfileComment,
} from '@/lib/reviews/google-business-profile-source';
import { getCachedGoogleReviews, MAX_TRANSLATED_GBP_PAGES, resetGoogleReviewsCacheForTests } from '@/lib/reviews/google-reviews-cache';
import { fetchNewestGoogleReviews, GoogleReviewsSourceError, sortNewestFirst } from '@/lib/reviews/google-reviews-source';
import { REVIEW_LANGUAGES } from '@/lib/reviews/review-language';
import { MAX_TRANSLATE_SEGMENTS_PER_REQUEST, translateTexts } from '@/lib/reviews/review-translation';
import { snapshotWindowId } from '@/lib/reviews/snapshot-window';
import { fetchRating, PLACE_ID, runCli } from '../../scripts/refresh-google-rating.mjs';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';
import { jsonResponse, makeGoogleReview, stubNoopFetch } from './_support/wix-mock-harness';

function resetPlacesCache(placesKey = 'test-google-places-key') {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('GOOGLE_PLACES_API_KEY', placesKey);
  resetGoogleReviewsCacheForTests();
}

const seconds = (iso: string) => Date.parse(iso) / 1000;
const LEGACY_RELEVANCE_ORDER = {
  status: 'OK',
  result: {
    rating: 4.9,
    user_ratings_total: 127,
    reviews: [
      makeGoogleReview({ author_name: 'Ari', author_url: 'https://www.google.com/maps/contrib/1', profile_photo_url: 'https://lh3.googleusercontent.com/a/ari=s128', relative_time_description: '2 months ago', text: 'Older five-star feedback.', time: seconds('2026-09-01T10:00:00Z') }),
      makeGoogleReview({ author_name: 'Noam', profile_photo_url: 'http://insecure.example/photo.jpg', rating: 4, text: 'Four-star feedback, translated.', time: seconds('2026-11-01T10:00:00Z'), original_language: 'iw', translated: true }),
      makeGoogleReview({ author_name: 'Maya', author_url: 'javascript:alert(1)', relative_time_description: 'a week ago', text: 'Comentario de cinco estrellas más reciente.', time: seconds('2026-10-01T10:00:00Z'), language: 'es', original_language: 'es' }),
      makeGoogleReview({ author_name: 'Hidden', relative_time_description: 'today', text: '', time: seconds('2026-11-05T10:00:00Z'), language: undefined, original_language: undefined, translated: undefined }),
    ],
  },
};
const LEGACY_ORIGINALS = {
  ...LEGACY_RELEVANCE_ORDER,
  result: {
    ...LEGACY_RELEVANCE_ORDER.result,
    reviews: LEGACY_RELEVANCE_ORDER.result.reviews.map((r) =>
      r.author_name === 'Noam' ? { ...r, text: 'משוב של ארבעה כוכבים.', language: 'iw', translated: false } : r
    ),
  },
};

const detectedTag = (text: string): string =>
  /[\u0590-\u05FF]/.test(text) ? 'iw' : /[\u0400-\u04FF]/.test(text) ? 'ru' : /[áéíóúñ]/.test(text) ? 'es' : 'en';

const translatePayload = (body: { q: string[]; target: string }) =>
  jsonResponse({
    data: {
      translations: body.q.map((text) => {
        const detected = detectedTag(text);
        const same = (detected === 'iw' ? 'he' : detected) === body.target;
        return { translatedText: same ? text : `[${body.target}] ${text}`, detectedSourceLanguage: detected };
      }),
    },
  });

const googleFetch = (originals: unknown = LEGACY_ORIGINALS, translate?: (body: { q: string[]; target: string }) => Response) =>
  vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
    if (new URL(String(input)).hostname === 'translation.googleapis.com') {
      const body = JSON.parse(String(init?.body)) as { q: string[]; target: string };
      return Promise.resolve(translate ? translate(body) : translatePayload(body));
    }
    return Promise.resolve(jsonResponse(originals));
  });

const gbpReview = (reviewId: string, displayName: string, comment: string, updateTime = '2026-11-10T10:00:00Z', extra: Record<string, unknown> = {}) => ({
  reviewId, reviewer: { displayName }, starRating: 'FIVE', comment, updateTime, ...extra,
});
const gbpPage = (reviews: Array<Record<string, unknown>>, nextPageToken?: string, averageRating = 5, totalReviewCount = 455) => ({
  averageRating, totalReviewCount, ...(nextPageToken ? { nextPageToken } : {}), reviews,
});
const TWO_GBP_PAGES = () => [
  gbpPage([gbpReview('r-p1', 'Yael', 'טיסה מדהימה!')], 'page-1'),
  gbpPage([gbpReview('r-p2', 'Dan', 'חוויה מעולה!', '2026-11-09T10:00:00Z')]),
];

function stubGbpEnv(overrides: Partial<Record<string, string>> = {}) {
  for (const [k, v] of Object.entries({
    GOOGLE_BUSINESS_PROFILE_CLIENT_ID: 'simdream-gbp-client-id',
    GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET: 'simdream-gbp-client-secret-notareal',
    GOOGLE_BUSINESS_PROFILE_REFRESH_TOKEN: 'simdream-gbp-refresh-token-notareal',
    GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID: 'accounts/10123456789',
    GOOGLE_BUSINESS_PROFILE_LOCATION_ID: 'locations/9876543210',
    GOOGLE_PLACES_API_KEY: '',
    GOOGLE_TRANSLATE_API_KEY: 'test-translate-key',
    ...overrides,
  })) if (v !== undefined) vi.stubEnv(k, v);
}

function gbpFetch(
  pages: Array<{ reviews: Array<Record<string, unknown>>; averageRating?: number; totalReviewCount?: number; nextPageToken?: string }>,
  options: { failFirstReviewsWith401?: boolean; oauthStatus?: number } = {}
) {
  let tokenCalls = 0; let reviewsCalls = 0;
  return vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === 'oauth2.googleapis.com') {
      tokenCalls += 1;
      if (options.oauthStatus && options.oauthStatus !== 200) return Promise.resolve(jsonResponse({ error: 'invalid_grant' }, options.oauthStatus));
      return Promise.resolve(jsonResponse({ access_token: `access-token-${tokenCalls}`, expires_in: 3600 }));
    }
    if (url.hostname === 'mybusiness.googleapis.com') {
      if (options.failFirstReviewsWith401 && ++reviewsCalls === 1) return Promise.resolve(jsonResponse({ error: { status: 'UNAUTHENTICATED' } }, 401));
      const token = url.searchParams.get('pageToken');
      return Promise.resolve(jsonResponse(pages[token ? Number(token.replace('page-', '')) : 0] ?? gbpPage([])));
    }
    if (url.hostname === 'translation.googleapis.com') return Promise.resolve(translatePayload(JSON.parse(String(init?.body)) as { q: string[]; target: string }));
    return Promise.resolve(jsonResponse(LEGACY_ORIGINALS));
  });
}

function setupGbpPages(pages: Parameters<typeof gbpFetch>[0], options: Parameters<typeof gbpFetch>[1] & { env?: Partial<Record<string, string>> } = {}) {
  const { env, ...fetchOpts } = options;
  stubGbpEnv(env);
  const fetchImpl = gbpFetch(pages, fetchOpts);
  const spy = stubFetchRoutes([], (url, init) => fetchImpl(url, init)).spy;
  resetGoogleReviewsCacheForTests();
  return spy;
}

const callsMatching = (spy: ReturnType<typeof vi.fn>, needle: string) => spy.mock.calls.filter(([u]) => String(u).includes(needle));

afterEach(() => {
  resetGoogleReviewsCacheForTests();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Google reviews source (legacy Place Details newest first + Cloud Translation)', () => {
  it('sorts newest first without mutation, fetches untranslated once, translates per language, drops star-only, and handles fallbacks/errors', async () => {
    const relevanceOrdered = [
      { id: 'older-five-star', publishedAt: '2026-09-01T10:00:00.000Z', rating: 5, characterCount: 400 },
      { id: 'newest-four-star', publishedAt: '2026-11-01T10:00:00.000Z', rating: 4, characterCount: 10 },
      { id: 'newer-five-star', publishedAt: '2026-10-01T10:00:00.000Z', rating: 5, characterCount: 50 },
      { id: 'undated', publishedAt: '', rating: 5, characterCount: 900 },
    ];
    expect(sortNewestFirst(relevanceOrdered).map((r) => r.id)).toEqual(['newest-four-star', 'newer-five-star', 'older-five-star', 'undated']);
    expect(relevanceOrdered[0]?.id).toBe('older-five-star');

    const fetchImpl = googleFetch();
    const snapshot = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl, now: new Date('2026-11-09T04:00:00Z') });
    expect(fetchImpl).toHaveBeenCalledTimes(1 + REVIEW_LANGUAGES.length);
    const [places, ...translations] = fetchImpl.mock.calls;
    const placesUrl = new URL(String(places[0]));
    expect(placesUrl.origin + placesUrl.pathname).toBe('https://maps.googleapis.com/maps/api/place/details/json');
    expect([
      placesUrl.searchParams.get('place_id'), placesUrl.searchParams.get('fields'), placesUrl.searchParams.get('reviews_sort'),
      placesUrl.searchParams.get('reviews_no_translations'), placesUrl.searchParams.get('key'), placesUrl.searchParams.get('language'),
    ]).toEqual([FACILITY_INFO.placeId, 'reviews,rating,user_ratings_total', 'newest', 'true', 'test-key', null]);

    expect(translations.map(([url, init]) => {
      const parsed = new URL(String(url));
      expect(parsed.origin + parsed.pathname).toBe('https://translation.googleapis.com/language/translate/v2');
      expect(parsed.searchParams.get('key')).toBe('test-key');
      expect(init?.method).toBe('POST');
      const body = JSON.parse(String(init?.body)) as { q: string[]; target: string; format: string };
      expect(body.format).toBe('text');
      expect(body.q.length).toBeGreaterThan(0);
      return body.target;
    })).toEqual([...REVIEW_LANGUAGES]);
    expect(snapshot).toMatchObject({ fetchedAt: '2026-11-09T04:00:00.000Z', overallRating: 4.9, totalReviewsCount: 127, source: expect.stringMatching(/reviews_sort=newest.*Cloud Translation/) });

    const { reviewsByLanguage } = snapshot;
    for (const language of REVIEW_LANGUAGES) expect(reviewsByLanguage[language].map((r) => r.publishedAt)).toEqual(['2026-11-01T10:00:00.000Z', '2026-10-01T10:00:00.000Z', '2026-09-01T10:00:00.000Z']);
    const [noam, maya, ari] = reviewsByLanguage.en;
    expect(noam).toMatchObject({ author: 'Noam', quote: '[en] משוב של ארבעה כוכבים.', language: 'en', original: { text: 'משוב של ארבעה כוכבים.', language: 'he' }, authorUrl: null, authorPhotoUrl: null, relativeTime: 'a day ago', characterCount: '[en] משוב של ארבעה כוכבים.'.length });
    expect(ari).toMatchObject({ quote: 'Older five-star feedback.', language: 'en', original: null, authorUrl: 'https://www.google.com/maps/contrib/1', authorPhotoUrl: 'https://lh3.googleusercontent.com/a/ari=s128' });
    expect(maya).toMatchObject({ quote: '[en] Comentario de cinco estrellas más reciente.', language: 'en', original: { text: 'Comentario de cinco estrellas más reciente.', language: 'es' } });
    expect(reviewsByLanguage.es[1]).toMatchObject({ author: 'Maya', quote: 'Comentario de cinco estrellas más reciente.', language: 'es', original: null });
    expect(reviewsByLanguage.he[0]).toMatchObject({ author: 'Noam', quote: 'משוב של ארבעה כוכבים.', language: 'he', original: null });
    expect(reviewsByLanguage.he[2]).toMatchObject({ author: 'Ari', quote: '[he] Older five-star feedback.', language: 'he', original: { text: 'Older five-star feedback.', language: 'en' } });
    expect(reviewsByLanguage.he.map((r) => r.id)).toEqual(reviewsByLanguage.en.map((r) => r.id));
    expect(noam.id).toMatch(/^google-\d+-[0-9a-z]+$/);

    // 403 translation fallback, missing translationKey, iw/yi/untagged normalization & status errors
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const refusedFetch = googleFetch(LEGACY_ORIGINALS, () => jsonResponse({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'Cloud Translation API has not been used' } }, 403));
    const refused = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: refusedFetch });
    expect(refusedFetch).toHaveBeenCalledTimes(2);
    for (const lang of REVIEW_LANGUAGES) expect(refused.reviewsByLanguage[lang].map((r) => [r.quote, r.language, r.original])).toEqual([['משוב של ארבעה כוכבים.', 'he', null], ['Comentario de cinco estrellas más reciente.', 'es', null], ['Older five-star feedback.', 'en', null]]);
    expect(refused.source).toMatch(/originals only, Cloud Translation unavailable/);
    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/translation unavailable/i), expect.stringMatching(/403 PERMISSION_DENIED/));

    const noKeyFetch = googleFetch();
    expect((await fetchNewestGoogleReviews({ key: 'test-key', translationKey: null, fetchImpl: noKeyFetch })).reviewsByLanguage.fr.map((r) => r.original)).toEqual([null, null, null]);
    expect(noKeyFetch).toHaveBeenCalledTimes(1);

    const tagged = await fetchNewestGoogleReviews({
      key: 'test-key',
      fetchImpl: googleFetch({
        status: 'OK',
        result: {
          reviews: [
            { author_name: 'Noam', rating: 5, text: 'ביקורת בעברית.', time: seconds('2026-11-03T10:00:00Z'), language: 'yi' },
            { author_name: 'Eli', rating: 5, text: 'עוד ביקורת בעברית.', time: seconds('2026-11-02T10:00:00Z') },
            { author_name: 'Dana', text: 'Sparse but real.' }, { author_name: '  ', text: 'No author, dropped.', time: 1 },
          ],
        },
      }),
    });
    expect(tagged).toMatchObject({ overallRating: 0, totalReviewsCount: 0 });
    expect(tagged.reviewsByLanguage.en).toMatchObject([
      { quote: '[en] ביקורת בעברית.', original: { text: 'ביקורת בעברית.', language: 'he' } },
      { quote: '[en] עוד ביקורת בעברית.', original: { text: 'עוד ביקורת בעברית.', language: 'he' } },
      { quote: 'Sparse but real.', original: null, publishedAt: '', relativeTime: '', rating: 0, authorUrl: null, authorPhotoUrl: null },
    ]);
    expect(tagged.reviewsByLanguage.he.slice(0, 2)).toMatchObject([{ author: 'Noam', quote: 'ביקורת בעברית.', original: null }, { author: 'Eli', quote: 'עוד ביקורת בעברית.', original: null }]);

    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: vi.fn().mockResolvedValue(jsonResponse({})) })).rejects.toThrow('Google Places answered no status.');
    const deniedFetch = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse({ status: 'REQUEST_DENIED', error_message: 'API not enabled' })));
    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: deniedFetch })).rejects.toBeInstanceOf(GoogleReviewsSourceError);
    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: deniedFetch })).rejects.toThrow(/REQUEST_DENIED/);
  });
});

describe('Google reviews cache (stored snapshot)', () => {
  it('returns zeros without key, caches per 06:00/17:00 Israel window, retains prior window on failure, and redacts API keys', async () => {
    const fetchImpl = googleFetch();
    const fetchSpy = stubFetchRoutes([], (url, init) => fetchImpl(url, init)).spy;
    resetPlacesCache('');
    expect(await getCachedGoogleReviews('he')).toMatchObject({ language: 'he', overallRating: 0, totalReviewsCount: 0, directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl, reviews: [], source: expect.stringMatching(/GOOGLE_PLACES_API_KEY/i) });
    expect(fetchSpy).not.toHaveBeenCalled();

    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    resetPlacesCache();
    const [hebrew, english] = [await getCachedGoogleReviews('he'), await getCachedGoogleReviews('en')];
    await getCachedGoogleReviews('ar');
    expect(fetchSpy).toHaveBeenCalledTimes(1 + REVIEW_LANGUAGES.length);
    expect(hebrew).toMatchObject({ language: 'he', overallRating: 4.9, totalReviewsCount: 127 });
    expect(hebrew.reviews.map((r) => r.publishedAt)).toEqual(['2026-11-01T10:00:00.000Z', '2026-10-01T10:00:00.000Z', '2026-09-01T10:00:00.000Z']);
    expect(english.source).toMatch(/2026-11-09T06 Israel window/);

    vi.setSystemTime(new Date('2026-11-09T14:59:00Z'));
    await getCachedGoogleReviews('en');
    expect(fetchSpy).toHaveBeenCalledTimes(1 + REVIEW_LANGUAGES.length);
    vi.setSystemTime(new Date('2026-11-09T15:00:00Z'));
    expect((await getCachedGoogleReviews('en')).source).toMatch(/2026-11-09T17 Israel window/);
    expect(fetchSpy).toHaveBeenCalledTimes(2 * (1 + REVIEW_LANGUAGES.length));

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchSpy.mockResolvedValue(new Response('temporarily unavailable', { status: 503 }));
    vi.setSystemTime(new Date('2026-11-10T09:00:00Z'));
    expect((await getCachedGoogleReviews('en')).totalReviewsCount).toBe(127);

    resetPlacesCache();
    expect(await getCachedGoogleReviews('en')).toMatchObject({ overallRating: 0, totalReviewsCount: 0, reviews: [], source: expect.stringMatching(/refused/) });

    const secretKey = 'SUPER_SECRET_PLACES_KEY_999';
    warnSpy.mockClear();
    stubFetchSequence([new TypeError(`fetch failed for https://maps.googleapis.com/maps/api/place/details/json?key=${secretKey}`)]);
    resetPlacesCache(secretKey);
    expect((await getCachedGoogleReviews('en')).totalReviewsCount).toBe(0);
    const logged = warnSpy.mock.calls.flat().map(String).join(' ');
    expect(logged).not.toContain(secretKey);
    expect(logged).toContain('Google Places request failed.');
  });

  it('backs off for 5 minutes on error or incomplete translations, then retries/seals, and guards concurrent stampedes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    const errFetch = stubFetchRoutes([], () => new Response('outage', { status: 503 })).spy;
    resetPlacesCache();

    await getCachedGoogleReviews('en');
    vi.advanceTimersByTime(4 * 60_000);
    await getCachedGoogleReviews('en'); await getCachedGoogleReviews('he');
    expect(errFetch).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000 + 1);
    await getCachedGoogleReviews('en');
    expect(errFetch).toHaveBeenCalledTimes(2);

    let failTranslations = true;
    const txImpl = googleFetch(LEGACY_ORIGINALS, (body) =>
      failTranslations ? jsonResponse({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'disabled' } }, 403) : translatePayload(body)
    );
    const txFetch = stubFetchRoutes([], (url, init) => txImpl(url, init)).spy;
    resetPlacesCache();
    expect(await getCachedGoogleReviews('en')).toMatchObject({ totalReviewsCount: 127, source: expect.stringMatching(/originals only/) });
    const callsAfterFirst = txFetch.mock.calls.length;
    vi.advanceTimersByTime(2 * 60_000);
    await getCachedGoogleReviews('en');
    expect(txFetch).toHaveBeenCalledTimes(callsAfterFirst);
    failTranslations = false;
    vi.advanceTimersByTime(3 * 60_000 + 1);
    expect((await getCachedGoogleReviews('en')).source).toMatch(/Cloud Translation/);
    const callsAfterSealed = txFetch.mock.calls.length;
    vi.advanceTimersByTime(10 * 60_000);
    await getCachedGoogleReviews('en');
    expect(txFetch).toHaveBeenCalledTimes(callsAfterSealed);

    // Concurrent stampede guards (cold-start + boundary rollover)
    const baseFetch = googleFetch();
    let releaseCold!: () => void; let releaseBoundary!: () => void; let placesCalls = 0;
    stubFetchRoutes([
      ['/place/details/json', (input, init) => {
        if (++placesCalls === 1) return new Promise<Response>((r) => { releaseCold = () => r(baseFetch(input, init)); });
        if (placesCalls === 2) return new Promise<Response>((r) => { releaseBoundary = () => r(baseFetch(input, init)); });
        return baseFetch(input, init);
      }],
    ], (input, init) => baseFetch(input, init));
    vi.setSystemTime(new Date('2026-11-09T09:00:00Z'));
    resetPlacesCache();
    const coldFirst = getCachedGoogleReviews('en');
    expect((await getCachedGoogleReviews('en')).reviews).toEqual([]);
    expect(placesCalls).toBe(1);
    releaseCold();
    expect((await coldFirst).totalReviewsCount).toBe(127);

    vi.setSystemTime(new Date('2026-11-09T15:00:00Z'));
    const bFirst = getCachedGoogleReviews('en');
    expect((await getCachedGoogleReviews('en')).source).toMatch(/2026-11-09T06 Israel window/);
    expect(placesCalls).toBe(2);
    releaseBoundary();
    expect((await bFirst).source).toMatch(/2026-11-09T17 Israel window/);
  });
});

describe('Google Business Profile paginated reviews', () => {
  it.each([
    ['(Translated by Google) Amazing cockpit!\n\n(Original)\nקוקפיט מדהים!', 'קוקפיט מדהים!'],
    ['Amazing cockpit!\n\n(Original)\nקוקפיט מדהים!', 'קוקפיט מדהים!'],
    ['חוויה בלתי נשכחת\n\n(Translated by Google)\nUnforgettable experience', 'חוויה בלתי נשכחת'],
    ['Plain English review.', 'Plain English review.'], ['   ', ''],
  ])('parseBusinessProfileComment strips wrappers (%#)', (raw, expected) => {
    expect(parseBusinessProfileComment(raw)).toBe(expected);
  });

  it('validates GBP resource IDs, paginates skipping star-only, refreshes 401 OAuth, falls back to Places, and chunks translations by 50', async () => {
    stubGbpEnv();
    expect(configuredBusinessProfileConfig()).toMatchObject({ accountId: '10123456789', locationId: '9876543210' });
    stubGbpEnv({ GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID: '../bad/path' });
    expect(configuredBusinessProfileConfig()).toBeNull();

    const fetchSpy = setupGbpPages([
      gbpPage([
        { reviewId: 'r-newest', reviewer: { displayName: 'Yael', profilePhotoUrl: 'https://lh3.googleusercontent.com/a/yael=s128' }, starRating: 'FIVE', comment: '(Translated by Google) Incredible flight!\n\n(Original)\nטיסה מדהימה!', updateTime: '2026-11-10T10:00:00Z' },
        { reviewId: 'r-star-only', reviewer: { displayName: 'Silent' }, starRating: 'FIVE', updateTime: '2026-11-09T10:00:00Z' },
      ], 'page-1'),
      gbpPage([{ reviewId: 'r-silent-2', reviewer: { displayName: 'Quiet' }, starRating: 'FIVE' }], 'page-2'),
      gbpPage([{ reviewId: 'r-older', reviewer: { isAnonymous: true, profilePhotoUrl: 'http://evil.example/a.jpg' }, starRating: 'FOUR', comment: 'Great captain mentorship.', createTime: '2026-10-01T10:00:00Z' }]),
    ]);
    const p1He = await getCachedGoogleReviews('he', 1);
    expect(p1He).toMatchObject({ overallRating: 5, totalReviewsCount: 455, hasMore: true, nextPage: 2, reviews: [{ id: 'gbp-r-newest', author: 'Yael', authorPhotoUrl: 'https://lh3.googleusercontent.com/a/yael=s128', rating: 5, quote: 'טיסה מדהימה!', language: 'he', original: null }] });
    expect((await getCachedGoogleReviews('en', 1)).reviews[0]).toMatchObject({ id: 'gbp-r-newest', quote: '[en] טיסה מדהימה!', language: 'en', original: { text: 'טיסה מדהימה!', language: 'he' } });
    expect(await getCachedGoogleReviews('en', 2)).toMatchObject({ overallRating: 5, totalReviewsCount: 455, hasMore: false, nextPage: null, reviews: [{ id: 'gbp-r-older', author: 'Google user', authorPhotoUrl: null, rating: 4, quote: 'Great captain mentorship.', language: 'en', original: null }] });
    expect(callsMatching(fetchSpy, 'oauth2.googleapis.com')).toHaveLength(1);
    expect(callsMatching(fetchSpy, 'mybusiness.googleapis.com')).toHaveLength(3);

    const retryFetch = setupGbpPages([gbpPage([gbpReview('r-ok', 'Dan', 'Smooth landing.', '2026-11-11T10:00:00Z')], undefined, 4.9)], { failFirstReviewsWith401: true, env: { GOOGLE_PLACES_API_KEY: 'fallback-places-key' } });
    expect((await getCachedGoogleReviews('en', 1)).reviews[0]?.id).toBe('gbp-r-ok');
    expect(callsMatching(retryFetch, 'oauth2.googleapis.com')).toHaveLength(2);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setupGbpPages([], { oauthStatus: 400, env: { GOOGLE_PLACES_API_KEY: 'fallback-places-key' } });
    expect(await getCachedGoogleReviews('en', 1)).toMatchObject({ totalReviewsCount: 127, source: expect.stringMatching(/reviews_sort=newest/) });
    expect(warnSpy.mock.calls.flat().map(String).join(' ')).not.toMatch(/simdream-gbp-client-secret|simdream-gbp-refresh-token/);

    const seenBatchSizes: number[] = [];
    const texts = Array.from({ length: MAX_TRANSLATE_SEGMENTS_PER_REQUEST + 12 }, (_, i) => `ביקורת ${i + 1}`);
    const results = await translateTexts({
      key: 'test-key', texts, target: 'en',
      fetchImpl: vi.fn((_url: string, init?: RequestInit) => { const b = JSON.parse(String(init?.body)) as { q: string[]; target: string }; seenBatchSizes.push(b.q.length); return Promise.resolve(translatePayload(b)); }),
    });
    expect(seenBatchSizes).toEqual([MAX_TRANSLATE_SEGMENTS_PER_REQUEST, 12]);
    expect([results.length, results[0]?.text, results.at(-1)?.text]).toEqual([texts.length, '[en] ביקורת 1', `[en] ביקורת ${texts.length}`]);
  });

  it('guards GBP concurrency, walks cold ?page=2+ isolates, caps LRU translatedPages (28), and rolls over windows', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-10T09:00:00Z') });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    stubGbpEnv();
    const baseFetch = gbpFetch(TWO_GBP_PAGES());
    let releaseP1!: () => void; let releaseP2!: () => void; let releaseDe!: () => void;
    let p1Calls = 0; let p2Calls = 0; let deCalls = 0;
    stubFetchRoutes([
      [(url) => new URL(url).hostname === 'mybusiness.googleapis.com', (input, init) => {
        const tok = new URL(input).searchParams.get('pageToken');
        if (!tok && ++p1Calls === 1) return new Promise<Response>((r) => { releaseP1 = () => r(baseFetch(input, init)); });
        if (tok === 'page-1' && ++p2Calls === 1) return new Promise<Response>((r) => { releaseP2 = () => r(baseFetch(input, init)); });
        return baseFetch(input, init);
      }],
      [(url, init) => new URL(url).hostname === 'translation.googleapis.com' && (JSON.parse(String(init?.body)) as { target: string }).target === 'de' && deCalls === 0, (input, init) => {
        deCalls += 1;
        return new Promise<Response>((r) => { releaseDe = () => r(baseFetch(input, init)); });
      }],
    ], (input, init) => baseFetch(input, init));
    resetGoogleReviewsCacheForTests();

    const p1First = getCachedGoogleReviews('he', 1); await Promise.resolve(); await Promise.resolve();
    expect((await getCachedGoogleReviews('he', 1)).reviews).toEqual([]); expect(p1Calls).toBe(1); releaseP1();
    expect((await p1First).reviews).toHaveLength(1);

    const p2First = getCachedGoogleReviews('he', 2); await Promise.resolve(); await Promise.resolve();
    expect(await getCachedGoogleReviews('he', 2)).toMatchObject({ reviews: [], totalReviewsCount: 455 }); expect(p2Calls).toBe(1); releaseP2();
    expect((await p2First).reviews).toHaveLength(1);

    const deFirst = getCachedGoogleReviews('de', 2); await Promise.resolve();
    const deConc = await getCachedGoogleReviews('de', 2);
    expect([deCalls, deConc.translationsComplete, deConc.reviews[0]?.quote]).toEqual([1, false, 'חוויה מעולה!']);
    releaseDe();
    expect(await deFirst).toMatchObject({ source: expect.stringMatching(/Cloud Translation/), reviews: [expect.objectContaining({ quote: '[de] חוויה מעולה!' })] });
    expect(await getCachedGoogleReviews('de', 2)).toMatchObject({ translationsComplete: true, reviews: [expect.objectContaining({ quote: '[de] חוויה מעולה!' })] });
    expect(deCalls).toBe(1);

    // Cold ?page=2+ sequential walk, exhaustion, page-2 failure & incomplete translations
    let failPage2 = false; let failTranslation = false;
    const walkBase = gbpFetch(TWO_GBP_PAGES());
    const walkSpy = stubFetchRoutes([
      [(url) => new URL(url).hostname === 'mybusiness.googleapis.com' && new URL(url).searchParams.get('pageToken') === 'page-1' && failPage2, () => new Response('gateway timeout', { status: 504 })],
      [(url) => new URL(url).hostname === 'translation.googleapis.com' && failTranslation, () => jsonResponse({ error: { code: 503, status: 'UNAVAILABLE' } }, 503)],
    ], (input, init) => walkBase(input, init)).spy;
    resetGoogleReviewsCacheForTests();
    const coldP2 = await getCachedGoogleReviews('he', 2);
    expect(coldP2).toMatchObject({ overallRating: 5, totalReviewsCount: 455, hasMore: false, nextPage: null });
    expect(coldP2.reviews.map((r) => r.id)).toEqual(['gbp-r-p2']);
    expect((await getCachedGoogleReviews('he', 1)).reviews.map((r) => r.id)).toEqual(['gbp-r-p1']);
    expect(await getCachedGoogleReviews('he', 25)).toMatchObject({ reviews: [], totalReviewsCount: 455, hasMore: false, nextPage: null });
    expect(callsMatching(walkSpy, 'mybusiness.googleapis.com')).toHaveLength(2);

    resetGoogleReviewsCacheForTests(); walkSpy.mockClear();
    expect(await getCachedGoogleReviews('en', 25)).toMatchObject({ reviews: [], totalReviewsCount: 455, hasMore: false, nextPage: null });
    expect(callsMatching(walkSpy, 'mybusiness.googleapis.com')).toHaveLength(2);

    resetGoogleReviewsCacheForTests();
    expect((await getCachedGoogleReviews('he', 1)).reviews).toHaveLength(1);
    failPage2 = true;
    expect(await getCachedGoogleReviews('he', 2)).toMatchObject({ reviews: [], totalReviewsCount: 455 });
    const callsAfterFailedP2 = walkSpy.mock.calls.length;
    expect((await getCachedGoogleReviews('he', 1)).reviews).toHaveLength(1);
    expect(walkSpy).toHaveBeenCalledTimes(callsAfterFailedP2);
    failTranslation = true;
    expect(await getCachedGoogleReviews('en', 1)).toMatchObject({ translationsComplete: false, reviews: [expect.anything()] });

    // LRU eviction at MAX_TRANSLATED_GBP_PAGES (28) + 17:00 window rollover
    const lruPages = Array.from({ length: 5 }, (_, idx) => gbpPage([gbpReview(`r-lru-${idx + 1}`, `Pilot ${idx + 1}`, `טיסה מדהימה ${idx + 1}`, `2026-11-0${9 - idx}T10:00:00Z`)], idx < 4 ? `page-${idx + 1}` : undefined));
    const lruBase = gbpFetch(lruPages);
    const translatedCalls: string[] = [];
    stubFetchRoutes([
      [(url) => new URL(url).hostname === 'translation.googleapis.com', (input, init) => {
        const b = JSON.parse(String(init?.body)) as { target: string; q: string[] };
        translatedCalls.push(`${b.target}:${b.q[0]}`);
        return lruBase(input, init);
      }],
    ], (input, init) => lruBase(input, init));
    resetGoogleReviewsCacheForTests();
    expect(MAX_TRANSLATED_GBP_PAGES).toBe(28);
    for (let p = 1; p <= 4; p += 1) for (const lang of ['en', 'ru', 'fr', 'ar', 'es', 'de'] as const) await getCachedGoogleReviews(lang, p);
    const beforePromote = translatedCalls.length;
    await getCachedGoogleReviews('en', 1);
    expect(translatedCalls.length).toBe(beforePromote);
    for (const lang of ['en', 'ru', 'fr', 'ar', 'es'] as const) await getCachedGoogleReviews(lang, 5);
    const afterEvict = translatedCalls.length;
    await getCachedGoogleReviews('en', 1);
    expect(translatedCalls.length).toBe(afterEvict);
    await getCachedGoogleReviews('ru', 1);
    expect([translatedCalls.length, translatedCalls.at(-1)]).toEqual([afterEvict + 1, 'ru:טיסה מדהימה 1']);

    vi.setSystemTime(new Date('2026-11-10T14:55:00Z'));
    setupGbpPages([gbpPage([gbpReview('r-before-rollover', 'Yael', 'First page before rollover.')], 'page-1'), gbpPage([gbpReview('r-after-rollover-p2', 'Noam', 'Second page fetched after 17:00 rollover.', '2026-11-09T10:00:00Z')])]);
    expect(await getCachedGoogleReviews('en', 1)).toMatchObject({ hasMore: true, nextPage: 2, reviews: [expect.objectContaining({ id: 'gbp-r-before-rollover' })] });
    vi.setSystemTime(new Date('2026-11-10T15:05:00Z'));
    expect(await getCachedGoogleReviews('en', 2)).toMatchObject({ overallRating: 5, hasMore: false, nextPage: null, reviews: [expect.objectContaining({ id: 'gbp-r-after-rollover-p2' })] });
    expect(await getCachedGoogleReviews('en', 5)).toMatchObject({ reviews: [], overallRating: 0 });
    expect(await getCachedGoogleReviews('en', 1)).toMatchObject({ source: expect.stringContaining('2026-11-10T17 Israel window'), reviews: [expect.objectContaining({ id: 'gbp-r-before-rollover' })] });
  });

  it('clamps GBP per-page timeoutMs, advances at most 2 uncached pages per request, and avoids 5-minute lockout on partial progress', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-10T09:00:00Z') });
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const singleFetch = gbpFetch([gbpPage([gbpReview('r-t1', 'Avi', 'Great sim.')])]);
    await fetchBusinessProfileReviewsPage({
      config: { clientId: 'c', clientSecret: 's', refreshToken: 'r', accountId: '1', locationId: '2' },
      fetchImpl: singleFetch,
      timeoutMs: 1234,
    });
    expect(timeoutSpy).toHaveBeenCalledWith(1234);

    const fivePages = Array.from({ length: 5 }, (_, idx) =>
      gbpPage(
        [gbpReview(`r-cap-${idx + 1}`, `Pilot ${idx + 1}`, `טיסה ${idx + 1}`, `2026-11-0${9 - idx}T10:00:00Z`)],
        idx < 4 ? `page-${idx + 1}` : undefined
      )
    );
    const capFetch = setupGbpPages(fivePages);

    // Cold ?page=5 advances at most 2 uncached pages and returns hasMore: true, nextPage: 3 without 5-min lockout
    const coldDeep = await getCachedGoogleReviews('he', 5);
    expect(callsMatching(capFetch, 'mybusiness.googleapis.com')).toHaveLength(2);
    expect(coldDeep).toMatchObject({
      reviews: [],
      overallRating: 5,
      totalReviewsCount: 455,
      hasMore: true,
      nextPage: 3,
    });

    // Immediate follow-up (0ms later, NO 5-minute lockout!) advances pages 3 and 4
    const nextStep = await getCachedGoogleReviews('he', 4);
    expect(callsMatching(capFetch, 'mybusiness.googleapis.com')).toHaveLength(4);
    expect(nextStep).toMatchObject({
      overallRating: 5,
      totalReviewsCount: 455,
      hasMore: true,
      nextPage: 5,
      reviews: [expect.objectContaining({ id: 'gbp-r-cap-4' })],
    });
  });
});

describe('Google reviews snapshot window (Israel wall clock)', () => {
  it.each([
    ['2026-11-09T03:59:59Z', '2026-11-08T17'], ['2026-11-09T04:00:00Z', '2026-11-09T06'],
    ['2026-11-09T14:59:59Z', '2026-11-09T06'], ['2026-11-09T15:00:00Z', '2026-11-09T17'],
    ['2026-11-09T21:59:59Z', '2026-11-09T17'], ['2026-11-09T22:00:00Z', '2026-11-09T17'],
    ['2026-07-01T02:59:59Z', '2026-06-30T17'], ['2026-07-01T03:00:00Z', '2026-07-01T06'],
    ['2026-07-01T14:00:00Z', '2026-07-01T17'], ['2026-03-27T03:30:00Z', '2026-03-27T06'],
    ['2026-03-27T21:30:00Z', '2026-03-27T17'], ['2026-10-25T04:30:00Z', '2026-10-25T06'],
  ])('%s → %s', (iso, expected) => {
    expect(snapshotWindowId(new Date(iso))).toBe(expected);
  });

  it('gives every instant in one window the same id and changes exactly at boundaries', () => {
    const ids = new Set<string>();
    for (let m = 0; m < 24 * 60; m += 1) ids.add(snapshotWindowId(new Date(Date.UTC(2026, 10, 9, 0, m))));
    expect([...ids]).toEqual(['2026-11-08T17', '2026-11-09T06', '2026-11-09T17']);
  });
});

describe('refresh-google-rating CLI & Places API (New) fetcher', () => {
  const SCRIPT = fileURLToPath(new URL('../../scripts/refresh-google-rating.mjs', import.meta.url));
  const STUB = fileURLToPath(new URL('./_support/stub-places-fetch.mjs', import.meta.url));
  const respond = (body: unknown, status = 200) => Promise.resolve(jsonResponse(body, status));
  const fileText = (overallRating: number, totalReviewsCount: number) => `{\n  "overallRating": ${overallRating},\n  "totalReviewsCount": ${totalReviewsCount}\n}\n`;
  const invokeCli = async (env: Record<string, string>, fetchImpl?: () => Promise<Response>) => {
    let stdout = ''; let stderr = '';
    const status = await runCli({ env, fetchImpl, stdout: (c) => { stdout += c; }, stderr: (l) => { stderr += `${l}\n`; } });
    return { status, stdout, stderr };
  };

  it('fetches rating/count with field mask, rounds decimals, skips missing key, rejects HTTP/malformed payloads, and runs cleanly as CLI', async () => {
    const fetchImpl = vi.fn().mockReturnValue(respond({ rating: 5, userRatingCount: 422 }));
    await fetchRating({ key: 'test-key', fetchImpl });
    expect(PLACE_ID).toBe(FACILITY_INFO.placeId);
    expect(fetchImpl).toHaveBeenCalledWith(`https://places.googleapis.com/v1/places/${FACILITY_INFO.placeId}`, { headers: { 'X-Goog-Api-Key': 'test-key', 'X-Goog-FieldMask': 'rating,userRatingCount' } });

    await expect(fetchRating({ key: 'k', fetchImpl: () => respond({ rating: 4.9, userRatingCount: 423, ignored: 'x' }) })).resolves.toBe(fileText(4.9, 423));
    for (const [rating, expected] of [[4.86, 4.9], [4.04, 4], [4.96, 5], [4.9, 4.9]] as const) {
      await expect(fetchRating({ key: 'k', fetchImpl: () => respond({ rating, userRatingCount: 500 }) })).resolves.toBe(fileText(expected, 500));
    }
    const noopFetch = stubNoopFetch();
    for (const key of [undefined, '']) await expect(fetchRating({ key, fetchImpl: noopFetch })).resolves.toBe('');
    expect(noopFetch).not.toHaveBeenCalled();
    await expect(fetchRating({ key: 'bad', fetchImpl: () => respond({ error: { message: 'API key not valid.' } }, 403) })).rejects.toThrow(/HTTP 403.*API key not valid/);
    for (const payload of [{}, { rating: 4.8 }, { userRatingCount: 10 }, { rating: '4.8', userRatingCount: 10 }, { rating: 4.8, userRatingCount: '10' }, { rating: 4.8, userRatingCount: 10.5 }, { rating: 5, userRatingCount: 0 }, { rating: 5, userRatingCount: -3 }, { rating: 0, userRatingCount: 10 }, { rating: 5.4, userRatingCount: 10 }, { rating: -1, userRatingCount: 10 }, { rating: null, userRatingCount: 10 }, null]) {
      await expect(fetchRating({ key: 'k', fetchImpl: () => respond(payload) })).rejects.toThrow();
    }
    expect(readFileSync(SCRIPT, 'utf8')).not.toMatch(/node:fs|writeFile|readFile/);

    // Real Node subprocess smoke + in-process CLI exit codes
    const proc = spawnSync(process.execPath, ['--import', STUB, SCRIPT], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH ?? '', NODE_ENV: 'test', STUB_PLACES_STATUS: '200', STUB_PLACES_BODY: '{"rating":4.86,"userRatingCount":500}', GOOGLE_PLACES_API_KEY: 'k' },
    });
    expect({ status: proc.status, stdout: proc.stdout, stderr: proc.stderr }).toEqual({ status: 0, stdout: fileText(4.9, 500), stderr: '' });
    expect(await invokeCli({})).toMatchObject({ status: 0, stdout: '', stderr: expect.stringMatching(/^::notice::GOOGLE_PLACES_API_KEY is not set/) });
    expect(await invokeCli({ GOOGLE_PLACES_API_KEY: 'k' }, () => Promise.resolve(new Response('nope', { status: 500 })))).toMatchObject({ status: 1, stdout: '', stderr: expect.stringContaining('::error::Places API answered HTTP 500: nope') });
    expect(await invokeCli({ GOOGLE_PLACES_API_KEY: 'k' }, () => respond({ rating: 5, userRatingCount: 0 }))).toMatchObject({ status: 1, stdout: '', stderr: expect.stringContaining('::error::Unexpected Places payload') });
  });
});
