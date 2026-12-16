import { afterEach, describe, expect, it, vi } from 'vitest';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  configuredBusinessProfileConfig,
  parseBusinessProfileComment,
} from '@/lib/reviews/google-business-profile-source';
import {
  getCachedGoogleReviews,
  MAX_TRANSLATED_GBP_PAGES,
  resetGoogleReviewsCacheForTests,
} from '@/lib/reviews/google-reviews-cache';
import {
  fetchNewestGoogleReviews,
  GoogleReviewsSourceError,
  sortNewestFirst,
} from '@/lib/reviews/google-reviews-source';
import { REVIEW_LANGUAGES } from '@/lib/reviews/review-language';
import { MAX_TRANSLATE_SEGMENTS_PER_REQUEST, translateTexts } from '@/lib/reviews/review-translation';
import { snapshotWindowId } from '@/lib/reviews/snapshot-window';
import { jsonResponse, makeGoogleReview } from './_support/wix-mock-harness';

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

function googleFetch(originals: unknown = LEGACY_ORIGINALS, translate?: (body: { q: string[]; target: string }) => Response) {
  return vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === 'translation.googleapis.com') {
      const body = JSON.parse(String(init?.body)) as { q: string[]; target: string };
      return Promise.resolve(translate ? translate(body) : translatePayload(body));
    }
    return Promise.resolve(jsonResponse(originals));
  });
}

const gbpReview = (reviewId: string, displayName: string, comment: string, updateTime = '2026-11-10T10:00:00Z', extra: Record<string, unknown> = {}) => ({
  reviewId,
  reviewer: { displayName },
  starRating: 'FIVE',
  comment,
  updateTime,
  ...extra,
});

function stubGbpEnv(overrides: Partial<Record<string, string>> = {}) {
  const base: Record<string, string | undefined> = {
    GOOGLE_BUSINESS_PROFILE_CLIENT_ID: 'simdream-gbp-client-id',
    GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET: 'simdream-gbp-client-secret-notareal',
    GOOGLE_BUSINESS_PROFILE_REFRESH_TOKEN: 'simdream-gbp-refresh-token-notareal',
    GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID: 'accounts/10123456789',
    GOOGLE_BUSINESS_PROFILE_LOCATION_ID: 'locations/9876543210',
    GOOGLE_PLACES_API_KEY: '',
    GOOGLE_TRANSLATE_API_KEY: 'test-translate-key',
    ...overrides,
  };
  for (const [k, v] of Object.entries(base)) if (v !== undefined) vi.stubEnv(k, v);
}

function gbpFetch(
  pages: Array<{ reviews: Array<Record<string, unknown>>; averageRating?: number; totalReviewCount?: number; nextPageToken?: string }>,
  options: { failFirstReviewsWith401?: boolean; oauthStatus?: number } = {}
) {
  let tokenCalls = 0;
  let reviewsCalls = 0;
  return vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === 'oauth2.googleapis.com') {
      tokenCalls += 1;
      if (options.oauthStatus && options.oauthStatus !== 200) return Promise.resolve(jsonResponse({ error: 'invalid_grant' }, options.oauthStatus));
      return Promise.resolve(jsonResponse({ access_token: `access-token-${tokenCalls}`, expires_in: 3600 }));
    }
    if (url.hostname === 'mybusiness.googleapis.com') {
      reviewsCalls += 1;
      if (options.failFirstReviewsWith401 && reviewsCalls === 1) return Promise.resolve(jsonResponse({ error: { status: 'UNAUTHENTICATED' } }, 401));
      const token = url.searchParams.get('pageToken');
      const idx = token ? Number(token.replace('page-', '')) : 0;
      return Promise.resolve(jsonResponse(pages[idx] ?? { reviews: [], averageRating: 5, totalReviewCount: 455 }));
    }
    if (url.hostname === 'translation.googleapis.com') return Promise.resolve(translatePayload(JSON.parse(String(init?.body)) as { q: string[]; target: string }));
    return Promise.resolve(jsonResponse(LEGACY_ORIGINALS));
  });
}

function setupGbpPages(
  pages: Parameters<typeof gbpFetch>[0],
  options: Parameters<typeof gbpFetch>[1] & { env?: Partial<Record<string, string>> } = {}
) {
  const { env, ...fetchOpts } = options;
  stubGbpEnv(env);
  const fetchSpy = gbpFetch(pages, fetchOpts);
  vi.stubGlobal('fetch', fetchSpy);
  resetGoogleReviewsCacheForTests();
  return fetchSpy;
}

afterEach(() => {
  resetGoogleReviewsCacheForTests();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Google reviews source (legacy Place Details newest first + Cloud Translation)', () => {
  it('re-orders relevance-ordered reviews newest first without mutating input', () => {
    const relevanceOrdered = [
      { id: 'older-five-star', publishedAt: '2026-09-01T10:00:00.000Z', rating: 5, characterCount: 400 },
      { id: 'newest-four-star', publishedAt: '2026-11-01T10:00:00.000Z', rating: 4, characterCount: 10 },
      { id: 'newer-five-star', publishedAt: '2026-10-01T10:00:00.000Z', rating: 5, characterCount: 50 },
      { id: 'undated', publishedAt: '', rating: 5, characterCount: 900 },
    ];
    expect(sortNewestFirst(relevanceOrdered).map((r) => r.id)).toEqual(['newest-four-star', 'newer-five-star', 'older-five-star', 'undated']);
    expect(relevanceOrdered[0]?.id).toBe('older-five-star');
  });

  it('reads newest reviews once untranslated, translates per page language, drops star-only reviews, and preserves original text', async () => {
    const fetchImpl = googleFetch();
    const snapshot = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl, now: new Date('2026-11-09T04:00:00Z') });

    expect(fetchImpl).toHaveBeenCalledTimes(1 + REVIEW_LANGUAGES.length);
    const [places, ...translations] = fetchImpl.mock.calls;
    const placesUrl = new URL(String(places[0]));
    expect(placesUrl.origin + placesUrl.pathname).toBe('https://maps.googleapis.com/maps/api/place/details/json');
    expect(placesUrl.searchParams.get('place_id')).toBe(FACILITY_INFO.placeId);
    expect(placesUrl.searchParams.get('fields')).toBe('reviews,rating,user_ratings_total');
    expect(placesUrl.searchParams.get('reviews_sort')).toBe('newest');
    expect(placesUrl.searchParams.get('reviews_no_translations')).toBe('true');
    expect(placesUrl.searchParams.get('key')).toBe('test-key');
    expect(placesUrl.searchParams.get('language')).toBeNull();

    const targets = translations.map(([url, init]) => {
      const parsed = new URL(String(url));
      expect(parsed.origin + parsed.pathname).toBe('https://translation.googleapis.com/language/translate/v2');
      expect(parsed.searchParams.get('key')).toBe('test-key');
      expect(init?.method).toBe('POST');
      const body = JSON.parse(String(init?.body)) as { q: string[]; target: string; format: string };
      expect(body.format).toBe('text');
      expect(body.q.length).toBeGreaterThan(0);
      return body.target;
    });
    expect(targets).toEqual([...REVIEW_LANGUAGES]);
    expect(snapshot).toMatchObject({ fetchedAt: '2026-11-09T04:00:00.000Z', overallRating: 4.9, totalReviewsCount: 127 });
    expect(snapshot.source).toMatch(/reviews_sort=newest/);
    expect(snapshot.source).toMatch(/Cloud Translation/);

    const { reviewsByLanguage } = snapshot;
    for (const language of REVIEW_LANGUAGES) {
      expect(reviewsByLanguage[language].map((r) => r.publishedAt)).toEqual(['2026-11-01T10:00:00.000Z', '2026-10-01T10:00:00.000Z', '2026-09-01T10:00:00.000Z']);
    }
    const [noam, maya, ari] = reviewsByLanguage.en;
    expect(noam).toMatchObject({ author: 'Noam', quote: '[en] משוב של ארבעה כוכבים.', language: 'en', original: { text: 'משוב של ארבעה כוכבים.', language: 'he' }, authorUrl: null, authorPhotoUrl: null, relativeTime: 'a day ago', characterCount: '[en] משוב של ארבעה כוכבים.'.length });
    expect(ari).toMatchObject({ quote: 'Older five-star feedback.', language: 'en', original: null, authorUrl: 'https://www.google.com/maps/contrib/1', authorPhotoUrl: 'https://lh3.googleusercontent.com/a/ari=s128' });
    expect(maya).toMatchObject({ quote: '[en] Comentario de cinco estrellas más reciente.', language: 'en', original: { text: 'Comentario de cinco estrellas más reciente.', language: 'es' } });
    expect(reviewsByLanguage.es[1]).toMatchObject({ author: 'Maya', quote: 'Comentario de cinco estrellas más reciente.', language: 'es', original: null });
    expect(reviewsByLanguage.he[0]).toMatchObject({ author: 'Noam', quote: 'משוב של ארבעה כוכבים.', language: 'he', original: null });
    expect(reviewsByLanguage.he[2]).toMatchObject({ author: 'Ari', quote: '[he] Older five-star feedback.', language: 'he', original: { text: 'Older five-star feedback.', language: 'en' } });
    expect(reviewsByLanguage.he.map((r) => r.id)).toEqual(reviewsByLanguage.en.map((r) => r.id));
    expect(noam.id).toMatch(/^google-\d+-[0-9a-z]+$/);
  });

  it('serves originals untranslated on Cloud Translation 403 or missing translationKey, and normalizes iw/yi/untagged reviews', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const refusedFetch = googleFetch(LEGACY_ORIGINALS, () => jsonResponse({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'Cloud Translation API has not been used' } }, 403));
    const refused = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: refusedFetch });
    expect(refusedFetch).toHaveBeenCalledTimes(2);
    for (const lang of REVIEW_LANGUAGES) {
      expect(refused.reviewsByLanguage[lang].map((r) => [r.quote, r.language, r.original])).toEqual([
        ['משוב של ארבעה כוכבים.', 'he', null],
        ['Comentario de cinco estrellas más reciente.', 'es', null],
        ['Older five-star feedback.', 'en', null],
      ]);
    }
    expect(refused.source).toMatch(/originals only, Cloud Translation unavailable/);
    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/translation unavailable/i), expect.stringMatching(/403 PERMISSION_DENIED/));

    const noKeyFetch = googleFetch();
    const noKey = await fetchNewestGoogleReviews({ key: 'test-key', translationKey: null, fetchImpl: noKeyFetch });
    expect(noKeyFetch).toHaveBeenCalledTimes(1);
    expect(noKey.reviewsByLanguage.fr.map((r) => r.original)).toEqual([null, null, null]);

    const originals = {
      status: 'OK',
      result: {
        reviews: [
          { author_name: 'Noam', rating: 5, text: 'ביקורת בעברית.', time: seconds('2026-11-03T10:00:00Z'), language: 'yi' },
          { author_name: 'Eli', rating: 5, text: 'עוד ביקורת בעברית.', time: seconds('2026-11-02T10:00:00Z') },
          { author_name: 'Dana', text: 'Sparse but real.' },
          { author_name: '  ', text: 'No author, dropped.', time: 1 },
        ],
      },
    };
    const tagged = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: googleFetch(originals) });
    expect(tagged).toMatchObject({ overallRating: 0, totalReviewsCount: 0 });
    expect(tagged.reviewsByLanguage.en).toHaveLength(3);
    expect(tagged.reviewsByLanguage.en[0]).toMatchObject({ quote: '[en] ביקורת בעברית.', original: { text: 'ביקורת בעברית.', language: 'he' } });
    expect(tagged.reviewsByLanguage.en[1]).toMatchObject({ quote: '[en] עוד ביקורת בעברית.', original: { text: 'עוד ביקורת בעברית.', language: 'he' } });
    expect(tagged.reviewsByLanguage.en[2]).toMatchObject({ quote: 'Sparse but real.', original: null, publishedAt: '', relativeTime: '', rating: 0, authorUrl: null, authorPhotoUrl: null });
    expect(tagged.reviewsByLanguage.he[0]).toMatchObject({ author: 'Noam', quote: 'ביקורת בעברית.', original: null });
    expect(tagged.reviewsByLanguage.he[1]).toMatchObject({ author: 'Eli', quote: 'עוד ביקורת בעברית.', original: null });

    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: vi.fn().mockResolvedValue(jsonResponse({})) })).rejects.toThrow('Google Places answered no status.');
    const deniedFetch = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse({ status: 'REQUEST_DENIED', error_message: 'API not enabled' })));
    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: deniedFetch })).rejects.toBeInstanceOf(GoogleReviewsSourceError);
    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: deniedFetch })).rejects.toThrow(/REQUEST_DENIED/);
  });
});

describe('Google reviews cache (stored snapshot)', () => {
  it('returns zeros without key, caches per 06:00/17:00 Israel window, retains prior window on failure, and redacts API keys', async () => {
    const fetchSpy = googleFetch();
    vi.stubGlobal('fetch', fetchSpy);
    resetPlacesCache('');
    const noKey = await getCachedGoogleReviews('he');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(noKey).toMatchObject({ language: 'he', overallRating: 0, totalReviewsCount: 0, directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl, reviews: [] });
    expect(noKey.source).toMatch(/GOOGLE_PLACES_API_KEY/i);

    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    resetPlacesCache();
    const hebrew = await getCachedGoogleReviews('he');
    const english = await getCachedGoogleReviews('en');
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

    // Retains previous window when Google returns 503; cold start reports zeros
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchSpy.mockResolvedValue(new Response('temporarily unavailable', { status: 503 }));
    vi.setSystemTime(new Date('2026-11-10T09:00:00Z'));
    expect((await getCachedGoogleReviews('en')).totalReviewsCount).toBe(127);

    resetPlacesCache();
    const coldEmpty = await getCachedGoogleReviews('en');
    expect(coldEmpty).toMatchObject({ overallRating: 0, totalReviewsCount: 0, reviews: [] });
    expect(coldEmpty.source).toMatch(/refused/);

    // Redacts API key from network rejections
    const secretKey = 'SUPER_SECRET_PLACES_KEY_999';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    warnSpy.mockClear();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError(`fetch failed for https://maps.googleapis.com/maps/api/place/details/json?key=${secretKey}`)));
    resetPlacesCache(secretKey);
    expect((await getCachedGoogleReviews('en')).totalReviewsCount).toBe(0);
    const logged = warnSpy.mock.calls.flat().map(String).join(' ');
    expect(logged).not.toContain(secretKey);
    expect(logged).toContain('Google Places request failed.');
  });

  it('backs off for 5 minutes on error or incomplete translations, then retries and seals', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    const errFetch = vi.fn().mockResolvedValue(new Response('outage', { status: 503 }));
    vi.stubGlobal('fetch', errFetch);
    resetPlacesCache();

    await getCachedGoogleReviews('en');
    expect(errFetch).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(4 * 60_000);
    await getCachedGoogleReviews('en');
    await getCachedGoogleReviews('he');
    expect(errFetch).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000 + 1);
    await getCachedGoogleReviews('en');
    expect(errFetch).toHaveBeenCalledTimes(2);

    // Unsealed when translationsComplete is false -> retries after 5m backoff and seals
    let failTranslations = true;
    const txFetch = googleFetch(LEGACY_ORIGINALS, (body) =>
      failTranslations ? jsonResponse({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'disabled' } }, 403) : translatePayload(body)
    );
    vi.stubGlobal('fetch', txFetch);
    resetPlacesCache();

    const first = await getCachedGoogleReviews('en');
    expect(first.totalReviewsCount).toBe(127);
    expect(first.source).toMatch(/originals only/);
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
  });

  it('guards both cold-start and boundary refreshes against concurrent stampedes', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    const baseFetch = googleFetch();
    let releaseCold: (() => void) | null = null;
    let releaseBoundary: (() => void) | null = null;
    let placesCalls = 0;
    vi.stubGlobal('fetch', vi.fn((input: string | URL, init?: RequestInit) => {
      if (String(input).includes('/place/details/json')) {
        placesCalls += 1;
        if (placesCalls === 1) return new Promise<Response>((r) => { releaseCold = () => r(baseFetch(input, init)); });
        if (placesCalls === 2) return new Promise<Response>((r) => { releaseBoundary = () => r(baseFetch(input, init)); });
      }
      return baseFetch(input, init);
    }));
    resetPlacesCache();

    const coldFirst = getCachedGoogleReviews('en');
    const coldSecond = await getCachedGoogleReviews('en');
    expect(placesCalls).toBe(1);
    expect(coldSecond.reviews).toEqual([]);
    releaseCold!();
    expect((await coldFirst).totalReviewsCount).toBe(127);

    vi.setSystemTime(new Date('2026-11-09T15:00:00Z'));
    const bFirst = getCachedGoogleReviews('en');
    const bSecond = await getCachedGoogleReviews('en');
    expect(placesCalls).toBe(2);
    expect(bSecond.source).toMatch(/2026-11-09T06 Israel window/);
    releaseBoundary!();
    expect((await bFirst).source).toMatch(/2026-11-09T17 Israel window/);
  });
});

describe('Google Business Profile paginated reviews', () => {
  it.each([
    ['(Translated by Google) Amazing cockpit!\n\n(Original)\nקוקפיט מדהים!', 'קוקפיט מדהים!'],
    ['Amazing cockpit!\n\n(Original)\nקוקפיט מדהים!', 'קוקפיט מדהים!'],
    ['חוויה בלתי נשכחת\n\n(Translated by Google)\nUnforgettable experience', 'חוויה בלתי נשכחת'],
    ['Plain English review.', 'Plain English review.'],
    ['   ', ''],
  ])('parseBusinessProfileComment strips wrappers (%#)', (raw, expected) => {
    expect(parseBusinessProfileComment(raw)).toBe(expected);
  });

  it('validates GBP resource IDs', () => {
    stubGbpEnv();
    expect(configuredBusinessProfileConfig()).toMatchObject({ accountId: '10123456789', locationId: '9876543210' });
    stubGbpEnv({ GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID: '../bad/path' });
    expect(configuredBusinessProfileConfig()).toBeNull();
  });

  it('paginates GBP reviews, skips star-only pages, caches translations lazily, refreshes 401 OAuth, and falls back to Places', async () => {
    const fetchSpy = setupGbpPages([
      {
        averageRating: 5,
        totalReviewCount: 455,
        nextPageToken: 'page-1',
        reviews: [
          { reviewId: 'r-newest', reviewer: { displayName: 'Yael', profilePhotoUrl: 'https://lh3.googleusercontent.com/a/yael=s128' }, starRating: 'FIVE', comment: '(Translated by Google) Incredible flight!\n\n(Original)\nטיסה מדהימה!', updateTime: '2026-11-10T10:00:00Z' },
          { reviewId: 'r-star-only', reviewer: { displayName: 'Silent' }, starRating: 'FIVE', updateTime: '2026-11-09T10:00:00Z' },
        ],
      },
      { averageRating: 5, totalReviewCount: 455, nextPageToken: 'page-2', reviews: [{ reviewId: 'r-silent-2', reviewer: { displayName: 'Quiet' }, starRating: 'FIVE' }] },
      { averageRating: 5, totalReviewCount: 455, reviews: [{ reviewId: 'r-older', reviewer: { isAnonymous: true, profilePhotoUrl: 'http://evil.example/a.jpg' }, starRating: 'FOUR', comment: 'Great captain mentorship.', createTime: '2026-10-01T10:00:00Z' }] },
    ]);

    const p1He = await getCachedGoogleReviews('he', 1);
    expect(p1He).toMatchObject({ overallRating: 5, totalReviewsCount: 455, hasMore: true, nextPage: 2 });
    expect(p1He.reviews[0]).toMatchObject({ id: 'gbp-r-newest', author: 'Yael', authorPhotoUrl: 'https://lh3.googleusercontent.com/a/yael=s128', rating: 5, quote: 'טיסה מדהימה!', language: 'he', original: null });

    const p1En = await getCachedGoogleReviews('en', 1);
    expect(p1En.reviews[0]).toMatchObject({ id: 'gbp-r-newest', quote: '[en] טיסה מדהימה!', language: 'en', original: { text: 'טיסה מדהימה!', language: 'he' } });

    const p2En = await getCachedGoogleReviews('en', 2);
    expect(p2En).toMatchObject({ overallRating: 5, totalReviewsCount: 455, hasMore: false, nextPage: null });
    expect(p2En.reviews[0]).toMatchObject({ id: 'gbp-r-older', author: 'Google user', authorPhotoUrl: null, rating: 4, quote: 'Great captain mentorship.', language: 'en', original: null });
    expect(fetchSpy.mock.calls.filter(([u]) => String(u).includes('oauth2.googleapis.com'))).toHaveLength(1);
    expect(fetchSpy.mock.calls.filter(([u]) => String(u).includes('mybusiness.googleapis.com'))).toHaveLength(3);

    // 401 refresh + cold-start OAuth 400 fallback to Places with redacted secrets
    const retryFetch = setupGbpPages(
      [{ averageRating: 4.9, totalReviewCount: 455, reviews: [gbpReview('r-ok', 'Dan', 'Smooth landing.', '2026-11-11T10:00:00Z')] }],
      { failFirstReviewsWith401: true, env: { GOOGLE_PLACES_API_KEY: 'fallback-places-key' } }
    );
    expect((await getCachedGoogleReviews('en', 1)).reviews[0]?.id).toBe('gbp-r-ok');
    expect(retryFetch.mock.calls.filter(([u]) => String(u).includes('oauth2.googleapis.com'))).toHaveLength(2);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setupGbpPages([], { oauthStatus: 400, env: { GOOGLE_PLACES_API_KEY: 'fallback-places-key' } });
    const fallback = await getCachedGoogleReviews('en', 1);
    expect(fallback.totalReviewsCount).toBe(127);
    expect(fallback.source).toMatch(/reviews_sort=newest/);
    const logged = warnSpy.mock.calls.flat().map(String).join(' ');
    expect(logged).not.toContain('simdream-gbp-client-secret');
    expect(logged).not.toContain('simdream-gbp-refresh-token');
  });

  it('chunks Cloud Translation requests into batches of at most 50 segments', async () => {
    const seenBatchSizes: number[] = [];
    const fetchImpl = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { q: string[]; target: string };
      seenBatchSizes.push(body.q.length);
      return Promise.resolve(translatePayload(body));
    });
    const texts = Array.from({ length: MAX_TRANSLATE_SEGMENTS_PER_REQUEST + 12 }, (_, i) => `ביקורת ${i + 1}`);
    const results = await translateTexts({ key: 'test-key', texts, target: 'en', fetchImpl });
    expect(seenBatchSizes).toEqual([MAX_TRANSLATE_SEGMENTS_PER_REQUEST, 12]);
    expect(results).toHaveLength(texts.length);
    expect(results[0]?.text).toBe('[en] ביקורת 1');
    expect(results[results.length - 1]?.text).toBe(`[en] ביקורת ${texts.length}`);
  });

  it('guards GBP cold starts, concurrent page-2 pagination, and per-(language:page) Cloud Translation calls', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-10T09:00:00Z') });
    stubGbpEnv();
    const baseFetch = gbpFetch([
      { averageRating: 5, totalReviewCount: 455, nextPageToken: 'page-1', reviews: [gbpReview('r-p1', 'Yael', 'טיסה מדהימה!')] },
      { averageRating: 5, totalReviewCount: 455, reviews: [gbpReview('r-p2', 'Dan', 'חוויה מעולה!', '2026-11-09T10:00:00Z')] },
    ]);

    let releasePage1!: () => void;
    let releasePage2!: () => void;
    let releaseDe!: () => void;
    let p1Calls = 0;
    let p2Calls = 0;
    let deCalls = 0;
    vi.stubGlobal('fetch', vi.fn((input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.hostname === 'mybusiness.googleapis.com') {
        const tok = url.searchParams.get('pageToken');
        if (!tok && ++p1Calls === 1) return new Promise<Response>((r) => { releasePage1 = () => r(baseFetch(input, init)); });
        if (tok === 'page-1' && ++p2Calls === 1) return new Promise<Response>((r) => { releasePage2 = () => r(baseFetch(input, init)); });
      }
      if (url.hostname === 'translation.googleapis.com' && (JSON.parse(String(init?.body)) as { target: string }).target === 'de' && ++deCalls === 1) {
        return new Promise<Response>((r) => { releaseDe = () => r(baseFetch(input, init)); });
      }
      return baseFetch(input, init);
    }));
    resetGoogleReviewsCacheForTests();

    const p1First = getCachedGoogleReviews('he', 1);
    await Promise.resolve(); await Promise.resolve();
    expect((await getCachedGoogleReviews('he', 1)).reviews).toEqual([]);
    expect(p1Calls).toBe(1);
    releasePage1();
    expect((await p1First).reviews).toHaveLength(1);

    const p2First = getCachedGoogleReviews('he', 2);
    await Promise.resolve(); await Promise.resolve();
    expect(await getCachedGoogleReviews('he', 2)).toMatchObject({ reviews: [], totalReviewsCount: 455 });
    expect(p2Calls).toBe(1);
    releasePage2();
    expect((await p2First).reviews).toHaveLength(1);

    const deFirst = getCachedGoogleReviews('de', 2);
    await Promise.resolve();
    const deConcurrent = await getCachedGoogleReviews('de', 2);
    expect(deCalls).toBe(1);
    expect(deConcurrent).toMatchObject({ translationsComplete: false, source: expect.stringMatching(/originals only/) });
    expect(deConcurrent.reviews[0]?.quote).toBe('חוויה מעולה!');
    releaseDe();
    expect(await deFirst).toMatchObject({ source: expect.stringMatching(/Cloud Translation/), reviews: [expect.objectContaining({ quote: '[de] חוויה מעולה!' })] });
    expect(await getCachedGoogleReviews('de', 2)).toMatchObject({ translationsComplete: true, reviews: [expect.objectContaining({ quote: '[de] חוויה מעולה!' })] });
    expect(deCalls).toBe(1);
  });

  it('walks pages sequentially on cold ?page=2+ isolates, stops cleanly when exhausted, preserves page 1 on page-2 failure, and marks incomplete translations', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-10T09:00:00Z') });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    stubGbpEnv();
    let failPage2 = false;
    let failTranslation = false;
    const baseFetch = gbpFetch([
      { averageRating: 5, totalReviewCount: 455, nextPageToken: 'page-1', reviews: [gbpReview('r-p1', 'Yael', 'טיסה מדהימה!')] },
      { averageRating: 5, totalReviewCount: 455, reviews: [gbpReview('r-p2', 'Dan', 'חוויה מעולה!', '2026-11-09T10:00:00Z')] },
    ]);
    const fetchSpy = vi.fn((input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.hostname === 'mybusiness.googleapis.com' && url.searchParams.get('pageToken') === 'page-1' && failPage2) return Promise.resolve(new Response('gateway timeout', { status: 504 }));
      if (url.hostname === 'translation.googleapis.com' && failTranslation) return Promise.resolve(jsonResponse({ error: { code: 503, status: 'UNAVAILABLE' } }, 503));
      return baseFetch(input, init);
    });
    vi.stubGlobal('fetch', fetchSpy);
    resetGoogleReviewsCacheForTests();

    // Cold isolate receiving ?page=2 walks page 1 -> page 2 sequentially instead of returning overallRating=0.
    const coldPage2 = await getCachedGoogleReviews('he', 2);
    expect(coldPage2).toMatchObject({ overallRating: 5, totalReviewsCount: 455, hasMore: false, nextPage: null });
    expect(coldPage2.reviews.map((r) => r.id)).toEqual(['gbp-r-p2']);
    const gbpCallsAfterColdP2 = fetchSpy.mock.calls.filter(([u]) => String(u).includes('mybusiness.googleapis.com')).length;
    expect(gbpCallsAfterColdP2).toBe(2);
    // Page 1 was cached during the sequential walk and requesting past exhaustion makes zero extra GBP calls.
    expect((await getCachedGoogleReviews('he', 1)).reviews.map((r) => r.id)).toEqual(['gbp-r-p1']);
    expect(await getCachedGoogleReviews('he', 25)).toMatchObject({ reviews: [], totalReviewsCount: 455, hasMore: false, nextPage: null });
    expect(fetchSpy.mock.calls.filter(([u]) => String(u).includes('mybusiness.googleapis.com'))).toHaveLength(gbpCallsAfterColdP2);

    // Cold isolate requesting beyond available pages stops cleanly when nextPageToken runs out.
    resetGoogleReviewsCacheForTests();
    fetchSpy.mockClear();
    expect(await getCachedGoogleReviews('en', 25)).toMatchObject({ reviews: [], totalReviewsCount: 455, hasMore: false, nextPage: null });
    expect(fetchSpy.mock.calls.filter(([u]) => String(u).includes('mybusiness.googleapis.com'))).toHaveLength(2);

    // Warm isolate preserves cached page 1 on page-2 failure and marks incomplete translations.
    resetGoogleReviewsCacheForTests();
    expect((await getCachedGoogleReviews('he', 1)).reviews).toHaveLength(1);
    failPage2 = true;
    expect(await getCachedGoogleReviews('he', 2)).toMatchObject({ reviews: [], totalReviewsCount: 455 });
    const callsAfterFailedP2 = fetchSpy.mock.calls.length;
    expect((await getCachedGoogleReviews('he', 1)).reviews).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledTimes(callsAfterFailedP2);

    failTranslation = true;
    expect(await getCachedGoogleReviews('en', 1)).toMatchObject({ translationsComplete: false, reviews: [expect.anything()] });
  });

  it('caps translatedPages at MAX_TRANSLATED_GBP_PAGES (28) with LRU eviction and advances page=2 across window rollover', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-10T09:00:00Z') });
    stubGbpEnv();
    const pages = Array.from({ length: 5 }, (_, idx) => ({
      averageRating: 5,
      totalReviewCount: 455,
      ...(idx < 4 ? { nextPageToken: `page-${idx + 1}` } : {}),
      reviews: [gbpReview(`r-lru-${idx + 1}`, `Pilot ${idx + 1}`, `טיסה מדהימה ${idx + 1}`, `2026-11-0${9 - idx}T10:00:00Z`)],
    }));
    const baseFetch = gbpFetch(pages);
    const translatedCalls: string[] = [];
    vi.stubGlobal('fetch', vi.fn((input: string | URL, init?: RequestInit) => {
      if (new URL(String(input)).hostname === 'translation.googleapis.com') {
        const body = JSON.parse(String(init?.body)) as { target: string; q: string[] };
        translatedCalls.push(`${body.target}:${body.q[0]}`);
      }
      return baseFetch(input, init);
    }));
    resetGoogleReviewsCacheForTests();
    expect(MAX_TRANSLATED_GBP_PAGES).toBe(28);

    const langs = ['en', 'ru', 'fr', 'ar', 'es', 'de'] as const;
    for (let p = 1; p <= 4; p += 1) for (const lang of langs) await getCachedGoogleReviews(lang, p);
    const beforePromote = translatedCalls.length;
    await getCachedGoogleReviews('en', 1);
    expect(translatedCalls.length).toBe(beforePromote);
    for (const lang of ['en', 'ru', 'fr', 'ar', 'es'] as const) await getCachedGoogleReviews(lang, 5);
    const afterEvict = translatedCalls.length;
    await getCachedGoogleReviews('en', 1);
    expect(translatedCalls.length).toBe(afterEvict);
    await getCachedGoogleReviews('ru', 1);
    expect(translatedCalls.length).toBe(afterEvict + 1);
    expect(translatedCalls[translatedCalls.length - 1]).toBe('ru:טיסה מדהימה 1');

    // Window rollover at 17:00 Israel time
    vi.setSystemTime(new Date('2026-11-10T14:55:00Z'));
    vi.stubGlobal('fetch', gbpFetch([
      { averageRating: 5, totalReviewCount: 455, nextPageToken: 'page-1', reviews: [gbpReview('r-before-rollover', 'Yael', 'First page before rollover.')] },
      { averageRating: 5, totalReviewCount: 455, reviews: [gbpReview('r-after-rollover-p2', 'Noam', 'Second page fetched after 17:00 rollover.', '2026-11-09T10:00:00Z')] },
    ]));
    resetGoogleReviewsCacheForTests();

    expect(await getCachedGoogleReviews('en', 1)).toMatchObject({ hasMore: true, nextPage: 2, reviews: [expect.objectContaining({ id: 'gbp-r-before-rollover' })] });
    vi.setSystemTime(new Date('2026-11-10T15:05:00Z'));
    expect(await getCachedGoogleReviews('en', 2)).toMatchObject({ overallRating: 5, hasMore: false, nextPage: null, reviews: [expect.objectContaining({ id: 'gbp-r-after-rollover-p2' })] });
    expect(await getCachedGoogleReviews('en', 5)).toMatchObject({ reviews: [], overallRating: 0 });
    expect(await getCachedGoogleReviews('en', 1)).toMatchObject({ source: expect.stringContaining('2026-11-10T17 Israel window'), reviews: [expect.objectContaining({ id: 'gbp-r-before-rollover' })] });
  });
});

describe('Google reviews snapshot window (Israel wall clock)', () => {
  it.each([
    ['2026-11-09T03:59:59Z', '2026-11-08T17', 'winter, 05:59 Israel: still the previous evening window'],
    ['2026-11-09T04:00:00Z', '2026-11-09T06', 'winter, 06:00 Israel opens the morning window'],
    ['2026-11-09T14:59:59Z', '2026-11-09T06', 'winter, 16:59 Israel: still the morning window'],
    ['2026-11-09T15:00:00Z', '2026-11-09T17', 'winter, 17:00 Israel opens the evening window'],
    ['2026-11-09T21:59:59Z', '2026-11-09T17', 'winter, 23:59 Israel: evening window'],
    ['2026-11-09T22:00:00Z', '2026-11-09T17', 'winter, 00:00 Israel next day: evening window of the 9th'],
    ['2026-07-01T02:59:59Z', '2026-06-30T17', 'summer, 05:59 Israel: previous evening window'],
    ['2026-07-01T03:00:00Z', '2026-07-01T06', 'summer, 06:00 Israel opens the morning window'],
    ['2026-07-01T14:00:00Z', '2026-07-01T17', 'summer, 17:00 Israel opens the evening window'],
    ['2026-03-27T03:30:00Z', '2026-03-27T06', 'the day daylight time starts: 06:30 Israel is the morning window'],
    ['2026-03-27T21:30:00Z', '2026-03-27T17', 'spring-forward DST night: 00:30 IDT stays on previous civil day'],
    ['2026-10-25T04:30:00Z', '2026-10-25T06', 'the day daylight time ends: 06:30 Israel is the morning window'],
  ])('%s → %s (%s)', (iso, expected) => {
    expect(snapshotWindowId(new Date(iso))).toBe(expected);
  });

  it('gives every instant in one window the same id and changes exactly at the boundaries', () => {
    const ids = new Set<string>();
    for (let m = 0; m < 24 * 60; m += 1) ids.add(snapshotWindowId(new Date(Date.UTC(2026, 10, 9, 0, m))));
    expect([...ids]).toEqual(['2026-11-08T17', '2026-11-09T06', '2026-11-09T17']);
  });
});
