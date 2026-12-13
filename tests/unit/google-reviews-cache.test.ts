import { afterEach, describe, expect, it, vi } from 'vitest';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { REVIEW_LANGUAGES } from '@/lib/reviews/review-language';
import { snapshotWindowId } from '@/lib/reviews/snapshot-window';

async function loadCache(placesKey = 'test-google-places-key') {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('GOOGLE_PLACES_API_KEY', placesKey);
  delete (globalThis as { __simDreamReviewsSnapshotV1?: unknown }).__simDreamReviewsSnapshotV1;
  return import('@/lib/reviews/google-reviews-cache');
}

async function loadSource() {
  vi.resetModules();
  return import('@/lib/reviews/google-reviews-source');
}

const seconds = (iso: string) => Date.parse(iso) / 1000;

/**
 * A legacy Place Details answer in Google's *relevance* order (as if `reviews_sort=newest` had been
 * ignored), as Google would return it for `language=en`: the newest review is second, a star-only
 * review (no text) is last, and one review is Google's translation of a Hebrew original.
 */
const LEGACY_RELEVANCE_ORDER = {
  status: 'OK',
  result: {
    rating: 4.9,
    user_ratings_total: 127,
    reviews: [
      {
        author_name: 'Ari',
        author_url: 'https://www.google.com/maps/contrib/1',
        profile_photo_url: 'https://lh3.googleusercontent.com/a/ari=s128',
        rating: 5,
        relative_time_description: '2 months ago',
        text: 'Older five-star feedback.',
        time: seconds('2026-09-01T10:00:00Z'),
        language: 'en',
        original_language: 'en',
        translated: false,
      },
      {
        author_name: 'Noam',
        profile_photo_url: 'http://insecure.example/photo.jpg',
        rating: 4,
        relative_time_description: 'a day ago',
        text: 'Four-star feedback, translated.',
        time: seconds('2026-11-01T10:00:00Z'),
        language: 'en',
        // Google still tags Hebrew with the legacy code "iw" (as on the live listing).
        original_language: 'iw',
        translated: true,
      },
      {
        author_name: 'Maya',
        author_url: 'javascript:alert(1)',
        rating: 5,
        relative_time_description: 'a week ago',
        text: 'Comentario de cinco estrellas más reciente.',
        time: seconds('2026-10-01T10:00:00Z'),
        language: 'es',
        original_language: 'es',
        translated: false,
      },
      { author_name: 'Hidden', rating: 5, relative_time_description: 'today', text: '', time: seconds('2026-11-05T10:00:00Z') },
    ],
  },
};

/** The same answer with `reviews_no_translations=true`: Noam's text as written. */
const LEGACY_ORIGINALS = {
  ...LEGACY_RELEVANCE_ORDER,
  result: {
    ...LEGACY_RELEVANCE_ORDER.result,
    reviews: LEGACY_RELEVANCE_ORDER.result.reviews.map((review) =>
      review.author_name === 'Noam' ? { ...review, text: 'משוב של ארבעה כוכבים.', language: 'iw', translated: false } : review
    ),
  },
};

const HEBREW = /[\u0590-\u05FF]/;
const CYRILLIC = /[\u0400-\u04FF]/;

/** What Google would detect for a text: Hebrew as its legacy tag `iw`, Cyrillic as `ru`, else `en`. */
function detectedTag(text: string): string {
  return HEBREW.test(text) ? 'iw' : CYRILLIC.test(text) ? 'ru' : /[áéíóúñ]/.test(text) ? 'es' : 'en';
}

/**
 * Answers like Google: the legacy Place Details originals for the one Places read, and a Cloud
 * Translation payload (`[<target>] <text>` per segment, with the detected source tag) for every
 * translation request. `translate` can replace the translation answer, e.g. with a 403.
 */
function googleFetch(originals: unknown = LEGACY_ORIGINALS, translate?: (body: { q: string[]; target: string }) => Response) {
  return vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === 'translation.googleapis.com') {
      const body = JSON.parse(String(init?.body)) as { q: string[]; target: string };
      if (translate) return Promise.resolve(translate(body));
      // Like Google: a text already in the target language comes back unchanged.
      const translations = body.q.map((text) => {
        const detected = detectedTag(text);
        const same = (detected === 'iw' ? 'he' : detected) === body.target;
        return { translatedText: same ? text : `[${body.target}] ${text}`, detectedSourceLanguage: detected };
      });
      return Promise.resolve(new Response(JSON.stringify({ data: { translations } }), { status: 200 }));
    }
    return Promise.resolve(new Response(JSON.stringify(originals), { status: 200 }));
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Google reviews source (legacy Place Details newest first + Cloud Translation)', () => {
  it('re-orders a relevance-ordered answer newest first, by publish time alone', async () => {
    const { sortNewestFirst } = await loadSource();
    const relevanceOrdered = [
      { id: 'older-five-star', publishedAt: '2026-09-01T10:00:00.000Z', rating: 5, characterCount: 400 },
      { id: 'newest-four-star', publishedAt: '2026-11-01T10:00:00.000Z', rating: 4, characterCount: 10 },
      { id: 'newer-five-star', publishedAt: '2026-10-01T10:00:00.000Z', rating: 5, characterCount: 50 },
      { id: 'undated', publishedAt: '', rating: 5, characterCount: 900 },
    ];

    const sorted = sortNewestFirst(relevanceOrdered);

    expect(sorted.map((review) => review.id)).toEqual(['newest-four-star', 'newer-five-star', 'older-five-star', 'undated']);
    expect(relevanceOrdered.map((review) => review.id)[0]).toBe('older-five-star'); // the input is not mutated
  });

  it('reads the newest reviews once, untranslated, and asks Cloud Translation once per page language', async () => {
    const { fetchNewestGoogleReviews } = await loadSource();
    const fetchImpl = googleFetch();

    const snapshot = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl, now: new Date('2026-11-09T04:00:00Z') });

    // Every page language has at least one review written in another language, so six translation requests.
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
  });

  it('stores every language newest first with the translation and the text as written, dropping star-only reviews', async () => {
    const { fetchNewestGoogleReviews } = await loadSource();

    const { reviewsByLanguage } = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: googleFetch() });

    for (const language of REVIEW_LANGUAGES) {
      expect(reviewsByLanguage[language].map((review) => review.publishedAt)).toEqual([
        '2026-11-01T10:00:00.000Z',
        '2026-10-01T10:00:00.000Z',
        '2026-09-01T10:00:00.000Z',
      ]);
    }
    const [noam, maya, ari] = reviewsByLanguage.en;
    expect(noam).toMatchObject({
      author: 'Noam',
      quote: '[en] משוב של ארבעה כוכבים.',
      language: 'en',
      original: { text: 'משוב של ארבעה כוכבים.', language: 'he' }, // Google's `iw` tag reads as Hebrew
      authorUrl: null,
      authorPhotoUrl: null, // http, not https
      relativeTime: 'a day ago',
      characterCount: '[en] משוב של ארבעה כוכבים.'.length,
    });
    expect(ari).toMatchObject({
      quote: 'Older five-star feedback.',
      language: 'en',
      original: null, // written in English: nothing to switch to
      authorUrl: 'https://www.google.com/maps/contrib/1',
      authorPhotoUrl: 'https://lh3.googleusercontent.com/a/ari=s128',
    });
    expect(maya).toMatchObject({ quote: '[en] Comentario de cinco estrellas más reciente.', language: 'en', original: { text: 'Comentario de cinco estrellas más reciente.', language: 'es' } });
    expect(reviewsByLanguage.es[1]).toMatchObject({ author: 'Maya', quote: 'Comentario de cinco estrellas más reciente.', language: 'es', original: null });
    // In Hebrew, Noam's review is the original and the others are translated.
    expect(reviewsByLanguage.he[0]).toMatchObject({ author: 'Noam', quote: 'משוב של ארבעה כוכבים.', language: 'he', original: null });
    expect(reviewsByLanguage.he[2]).toMatchObject({ author: 'Ari', quote: '[he] Older five-star feedback.', language: 'he', original: { text: 'Older five-star feedback.', language: 'en' } });
    // The same review has the same id in every language, so the "Show original" state follows it.
    expect(reviewsByLanguage.he.map((review) => review.id)).toEqual(reviewsByLanguage.en.map((review) => review.id));
    expect(noam.id).toMatch(/^google-\d+-[0-9a-z]+$/);
  });

  it('serves the originals, untranslated, when Cloud Translation refuses, and says so in the source', async () => {
    const { fetchNewestGoogleReviews } = await loadSource();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetchImpl = googleFetch(LEGACY_ORIGINALS, () =>
      new Response(JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'Cloud Translation API has not been used' } }), { status: 403 })
    );

    const snapshot = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(2); // one Places read, one refused translation, then no more attempts
    for (const language of REVIEW_LANGUAGES) {
      expect(snapshot.reviewsByLanguage[language].map((review) => [review.quote, review.language, review.original])).toEqual([
        ['משוב של ארבעה כוכבים.', 'he', null],
        ['Comentario de cinco estrellas más reciente.', 'es', null],
        ['Older five-star feedback.', 'en', null],
      ]);
    }
    expect(snapshot.source).toMatch(/originals only, Cloud Translation unavailable/);
    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/translation unavailable/i), expect.stringMatching(/403 PERMISSION_DENIED/));
  });

  it('serves the originals and makes a single request when no translation key is configured', async () => {
    const { fetchNewestGoogleReviews } = await loadSource();
    const fetchImpl = googleFetch();

    const snapshot = await fetchNewestGoogleReviews({ key: 'test-key', translationKey: null, fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(snapshot.reviewsByLanguage.fr.map((review) => review.original)).toEqual([null, null, null]);
  });

  it("maps Google's iw and yi tags to Hebrew and lets Google detect the language of an untagged review", async () => {
    const { fetchNewestGoogleReviews } = await loadSource();
    const originals = {
      status: 'OK',
      result: {
        reviews: [
          { author_name: 'Noam', rating: 5, text: 'ביקורת בעברית.', time: seconds('2026-11-03T10:00:00Z'), language: 'yi' }, // Google mislabels Hebrew as Yiddish
          { author_name: 'Eli', rating: 5, text: 'עוד ביקורת בעברית.', time: seconds('2026-11-02T10:00:00Z') }, // no language tag at all
          { author_name: 'Dana', text: 'Sparse but real.' }, // no time, no rating, no links
          { author_name: '  ', text: 'No author, dropped.', time: 1 },
        ],
      },
    };

    const snapshot = await fetchNewestGoogleReviews({ key: 'test-key', fetchImpl: googleFetch(originals) });

    expect(snapshot).toMatchObject({ overallRating: 0, totalReviewsCount: 0 });
    const [noam, eli, dana] = snapshot.reviewsByLanguage.en;
    expect(noam).toMatchObject({ quote: '[en] ביקורת בעברית.', language: 'en', original: { text: 'ביקורת בעברית.', language: 'he' } });
    expect(eli).toMatchObject({ quote: '[en] עוד ביקורת בעברית.', language: 'en', original: { text: 'עוד ביקורת בעברית.', language: 'he' } }); // detected
    expect(dana).toMatchObject({ quote: 'Sparse but real.', language: 'en', original: null, publishedAt: '', relativeTime: '', rating: 0, authorUrl: null, authorPhotoUrl: null });
    // Hebrew page: Noam is served as written; untagged Eli is sent to Google, comes back unchanged and counts as Hebrew.
    expect(snapshot.reviewsByLanguage.he[0]).toMatchObject({ author: 'Noam', quote: 'ביקורת בעברית.', language: 'he', original: null });
    expect(snapshot.reviewsByLanguage.he[1]).toMatchObject({ author: 'Eli', quote: 'עוד ביקורת בעברית.', language: 'he', original: null });
    expect(snapshot.reviewsByLanguage.en).toHaveLength(3);
  });

  it('refuses an answer without a result or status', async () => {
    const { fetchNewestGoogleReviews } = await loadSource();
    const fetchImpl = vi.fn().mockImplementation(() => Promise.resolve(new Response('{}', { status: 200 })));

    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl })).rejects.toThrow('Google Places answered no status.');
  });

  it('refuses a Google error status without inventing data', async () => {
    const { fetchNewestGoogleReviews, GoogleReviewsSourceError } = await loadSource();
    const fetchImpl = vi.fn().mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ status: 'REQUEST_DENIED', error_message: 'API not enabled' }), { status: 200 }))
    );

    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl })).rejects.toBeInstanceOf(GoogleReviewsSourceError);
    await expect(fetchNewestGoogleReviews({ key: 'test-key', fetchImpl })).rejects.toThrow(/REQUEST_DENIED/);
  });
});

describe('Google reviews cache (stored snapshot)', () => {
  it('without a Places key and without a stored snapshot it reports zeros and no reviews, never calling Google', async () => {
    const fetchSpy = googleFetch();
    vi.stubGlobal('fetch', fetchSpy);
    const { getCachedGoogleReviews } = await loadCache('');

    const snapshot = await getCachedGoogleReviews('he');

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(snapshot).toMatchObject({
      language: 'he',
      overallRating: 0,
      totalReviewsCount: 0,
      directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
      reviews: [],
    });
    expect(snapshot.source).toMatch(/GOOGLE_PLACES_API_KEY/i);
  });

  it('without a stored snapshot it reads Google once per 06:00/17:00 Israel window and serves newest first', async () => {
    const fetchSpy = googleFetch();
    vi.stubGlobal('fetch', fetchSpy);
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') }); // 11:00 Israel: the 06:00 window
    const { getCachedGoogleReviews } = await loadCache();

    const hebrew = await getCachedGoogleReviews('he');
    const english = await getCachedGoogleReviews('en');
    await getCachedGoogleReviews('ar');

    // One read for the whole window (originals + the six languages), served from cache thereafter.
    expect(fetchSpy).toHaveBeenCalledTimes(1 + REVIEW_LANGUAGES.length);
    expect(hebrew).toMatchObject({ language: 'he', overallRating: 4.9, totalReviewsCount: 127 });
    expect(hebrew.reviews.map((review) => review.publishedAt)).toEqual([
      '2026-11-01T10:00:00.000Z',
      '2026-10-01T10:00:00.000Z',
      '2026-09-01T10:00:00.000Z',
    ]);
    expect(english.source).toMatch(/2026-11-09T06 Israel window/);

    vi.setSystemTime(new Date('2026-11-09T14:59:00Z')); // 16:59 Israel: same window, no new read
    await getCachedGoogleReviews('en');
    expect(fetchSpy).toHaveBeenCalledTimes(1 + REVIEW_LANGUAGES.length);

    vi.setSystemTime(new Date('2026-11-09T15:00:00Z')); // 17:00 Israel: the next window reads again
    const evening = await getCachedGoogleReviews('en');
    expect(fetchSpy).toHaveBeenCalledTimes(2 * (1 + REVIEW_LANGUAGES.length));
    expect(evening.source).toMatch(/2026-11-09T17 Israel window/);
    vi.useRealTimers();
  });

  it('keeps the previous window when Google refuses the next read, and reports zeros only when it never answered', async () => {
    const fetchSpy = googleFetch();
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    const { getCachedGoogleReviews } = await loadCache();

    expect((await getCachedGoogleReviews('en')).totalReviewsCount).toBe(127);
    fetchSpy.mockResolvedValue(new Response('temporarily unavailable', { status: 503 }));
    vi.setSystemTime(new Date('2026-11-09T15:00:00Z'));
    expect((await getCachedGoogleReviews('en')).totalReviewsCount).toBe(127);

    const cold = await loadCache();
    const empty = await cold.getCachedGoogleReviews('en');
    expect(empty).toMatchObject({ overallRating: 0, totalReviewsCount: 0, reviews: [] });
    expect(empty.source).toMatch(/refused/);
    vi.useRealTimers();
  });

  it('redacts API key from network rejections so ?key=SECRET never leaks to console.warn', async () => {
    const secretKey = 'SUPER_SECRET_PLACES_KEY_999';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetchSpy = vi
      .fn()
      .mockRejectedValue(
        new TypeError(`fetch failed for https://maps.googleapis.com/maps/api/place/details/json?key=${secretKey}`)
      );
    vi.stubGlobal('fetch', fetchSpy);

    const { getCachedGoogleReviews } = await loadCache(secretKey);
    const snapshot = await getCachedGoogleReviews('en');

    expect(snapshot.totalReviewsCount).toBe(0);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = warnSpy.mock.calls.flat().map(String).join(' ');
    expect(logged).not.toContain(secretKey);
    expect(logged).toContain('Google Places request failed.');
  });

  it('backs off for 5 minutes after a live error so outages do not hammer Google, then retries', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    const fetchSpy = vi.fn().mockResolvedValue(new Response('outage', { status: 503 }));
    vi.stubGlobal('fetch', fetchSpy);
    const { getCachedGoogleReviews } = await loadCache();

    await getCachedGoogleReviews('en');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Within 5 minutes: served from backoff without calling Google again.
    vi.advanceTimersByTime(4 * 60_000);
    await getCachedGoogleReviews('en');
    await getCachedGoogleReviews('he');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // After 5 minutes: retries Google once.
    vi.advanceTimersByTime(60_000 + 1);
    await getCachedGoogleReviews('en');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('leaves the window unsealed when translationsComplete is false and retries after backoff', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    let failTranslations = true;
    const fetchSpy = googleFetch(LEGACY_ORIGINALS, (body) => {
      if (failTranslations) {
        return new Response(JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'disabled' } }), {
          status: 403,
        });
      }
      const translations = body.q.map((text) => ({ translatedText: `[${body.target}] ${text}`, detectedSourceLanguage: 'iw' }));
      return new Response(JSON.stringify({ data: { translations } }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchSpy);
    const { getCachedGoogleReviews } = await loadCache();

    const first = await getCachedGoogleReviews('en');
    expect(first.totalReviewsCount).toBe(127);
    expect(first.source).toMatch(/originals only/);
    const callsAfterFirst = fetchSpy.mock.calls.length;

    // During 5-min backoff: serves originals without retrying.
    vi.advanceTimersByTime(2 * 60_000);
    await getCachedGoogleReviews('en');
    expect(fetchSpy).toHaveBeenCalledTimes(callsAfterFirst);

    // After 5-min backoff: retries and seals the window with translations.
    failTranslations = false;
    vi.advanceTimersByTime(3 * 60_000 + 1);
    const retried = await getCachedGoogleReviews('en');
    expect(retried.source).toMatch(/Cloud Translation/);
    const callsAfterSealed = fetchSpy.mock.calls.length;

    // Now sealed: stays cached for the rest of the window.
    vi.advanceTimersByTime(10 * 60_000);
    await getCachedGoogleReviews('en');
    expect(fetchSpy).toHaveBeenCalledTimes(callsAfterSealed);
    vi.useRealTimers();
  });

  it('guards boundary refresh against concurrent stampede by serving the previous window during cooldown', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    const baseFetch = googleFetch();
    let releaseBoundaryFetch: (() => void) | null = null;
    let placesCalls = 0;
    const fetchSpy = vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/place/details/json')) {
        placesCalls += 1;
        if (placesCalls === 2) {
          return new Promise<Response>((resolve) => {
            releaseBoundaryFetch = () => resolve(baseFetch(input, init));
          });
        }
      }
      return baseFetch(input, init);
    });
    vi.stubGlobal('fetch', fetchSpy);
    const { getCachedGoogleReviews } = await loadCache();

    // Populate 06:00 window
    await getCachedGoogleReviews('en');
    expect(placesCalls).toBe(1);

    // Cross into 17:00 window with two concurrent visitors
    vi.setSystemTime(new Date('2026-11-09T15:00:00Z'));
    const firstBoundaryReq = getCachedGoogleReviews('en');
    const secondConcurrent = await getCachedGoogleReviews('en');

    // Second concurrent visitor immediately got the previous window without triggering a 2nd Places call
    expect(placesCalls).toBe(1 + 1);
    expect(secondConcurrent.source).toMatch(/2026-11-09T06 Israel window/);

    releaseBoundaryFetch!();
    const refreshed = await firstBoundaryReq;
    expect(refreshed.source).toMatch(/2026-11-09T17 Israel window/);
    vi.useRealTimers();
  });

  it('guards live Places cold starts against concurrent stampedes', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-09T09:00:00Z') });
    const baseFetch = googleFetch();
    let releaseColdFetch: (() => void) | null = null;
    let placesCalls = 0;
    const fetchSpy = vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/place/details/json')) {
        placesCalls += 1;
        if (placesCalls === 1) {
          return new Promise<Response>((resolve) => {
            releaseColdFetch = () => resolve(baseFetch(input, init));
          });
        }
      }
      return baseFetch(input, init);
    });
    vi.stubGlobal('fetch', fetchSpy);
    const { getCachedGoogleReviews } = await loadCache();

    const firstReq = getCachedGoogleReviews('en');
    const secondConcurrent = await getCachedGoogleReviews('en');

    expect(placesCalls).toBe(1);
    expect(secondConcurrent.reviews).toEqual([]);

    releaseColdFetch!();
    const populated = await firstReq;
    expect(populated.totalReviewsCount).toBe(127);
    vi.useRealTimers();
  });
});

describe('Google Business Profile paginated reviews', () => {
  function stubGbpEnv(overrides: Partial<Record<string, string>> = {}) {
    const base: Record<string, string> = {
      GOOGLE_BUSINESS_PROFILE_CLIENT_ID: 'simdream-gbp-client-id',
      GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET: 'simdream-gbp-client-secret-notareal',
      GOOGLE_BUSINESS_PROFILE_REFRESH_TOKEN: 'simdream-gbp-refresh-token-notareal',
      GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID: 'accounts/10123456789',
      GOOGLE_BUSINESS_PROFILE_LOCATION_ID: 'locations/9876543210',
      GOOGLE_PLACES_API_KEY: '',
      GOOGLE_TRANSLATE_API_KEY: 'test-translate-key',
      ...overrides,
    };
    for (const [key, value] of Object.entries(base)) {
      if (value !== undefined) vi.stubEnv(key, value);
    }
  }

  function gbpFetch(
    pages: Array<{
      reviews: Array<Record<string, unknown>>;
      averageRating?: number;
      totalReviewCount?: number;
      nextPageToken?: string;
    }>,
    options: { failFirstReviewsWith401?: boolean; oauthStatus?: number } = {}
  ) {
    let tokenCalls = 0;
    let reviewsCalls = 0;
    return vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.hostname === 'oauth2.googleapis.com') {
        tokenCalls += 1;
        if (options.oauthStatus && options.oauthStatus !== 200) {
          return Promise.resolve(new Response(JSON.stringify({ error: 'invalid_grant' }), { status: options.oauthStatus }));
        }
        return Promise.resolve(
          new Response(JSON.stringify({ access_token: `access-token-${tokenCalls}`, expires_in: 3600 }), { status: 200 })
        );
      }
      if (url.hostname === 'mybusiness.googleapis.com') {
        reviewsCalls += 1;
        if (options.failFirstReviewsWith401 && reviewsCalls === 1) {
          return Promise.resolve(new Response(JSON.stringify({ error: { status: 'UNAUTHENTICATED' } }), { status: 401 }));
        }
        const token = url.searchParams.get('pageToken');
        const index = token ? Number(token.replace('page-', '')) : 0;
        const page = pages[index] ?? { reviews: [], averageRating: 5, totalReviewCount: 455 };
        return Promise.resolve(new Response(JSON.stringify(page), { status: 200 }));
      }
      if (url.hostname === 'translation.googleapis.com') {
        const body = JSON.parse(String(init?.body)) as { q: string[]; target: string };
        const translations = body.q.map((text) => {
          const detected = detectedTag(text);
          const same = (detected === 'iw' ? 'he' : detected) === body.target;
          return { translatedText: same ? text : `[${body.target}] ${text}`, detectedSourceLanguage: detected };
        });
        return Promise.resolve(new Response(JSON.stringify({ data: { translations } }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify(LEGACY_ORIGINALS), { status: 200 }));
    });
  }

  it('strips inline (Translated by Google) / (Original) wrappers and validates GBP resource IDs', async () => {
    vi.resetModules();
    const { parseBusinessProfileComment, configuredBusinessProfileConfig } = await import(
      '@/lib/reviews/google-business-profile-source'
    );

    expect(parseBusinessProfileComment('(Translated by Google) Amazing cockpit!\n\n(Original)\nקוקפיט מדהים!')).toBe(
      'קוקפיט מדהים!'
    );
    expect(parseBusinessProfileComment('Amazing cockpit!\n\n(Original)\nקוקפיט מדהים!')).toBe('קוקפיט מדהים!');
    expect(parseBusinessProfileComment('חוויה בלתי נשכחת\n\n(Translated by Google)\nUnforgettable experience')).toBe(
      'חוויה בלתי נשכחת'
    );
    expect(parseBusinessProfileComment('Plain English review.')).toBe('Plain English review.');
    expect(parseBusinessProfileComment('   ')).toBe('');

    stubGbpEnv();
    expect(configuredBusinessProfileConfig()).toMatchObject({
      accountId: '10123456789',
      locationId: '9876543210',
    });

    stubGbpEnv({ GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID: '../bad/path' });
    expect(configuredBusinessProfileConfig()).toBeNull();
  });

  it('paginates GBP reviews across pages, skips star-only pages, and caches translations lazily per (page, language)', async () => {
    stubGbpEnv();
    const fetchSpy = gbpFetch([
      {
        averageRating: 5,
        totalReviewCount: 455,
        nextPageToken: 'page-1',
        reviews: [
          {
            reviewId: 'r-newest',
            reviewer: { displayName: 'Yael', profilePhotoUrl: 'https://lh3.googleusercontent.com/a/yael=s128' },
            starRating: 'FIVE',
            comment: '(Translated by Google) Incredible flight!\n\n(Original)\nטיסה מדהימה!',
            updateTime: '2026-11-10T10:00:00Z',
          },
          {
            reviewId: 'r-star-only',
            reviewer: { displayName: 'Silent' },
            starRating: 'FIVE',
            updateTime: '2026-11-09T10:00:00Z',
          },
        ],
      },
      // Page index 1 is star-only: the cache auto-skips to page index 2.
      {
        averageRating: 5,
        totalReviewCount: 455,
        nextPageToken: 'page-2',
        reviews: [{ reviewId: 'r-silent-2', reviewer: { displayName: 'Quiet' }, starRating: 'FIVE' }],
      },
      {
        averageRating: 5,
        totalReviewCount: 455,
        reviews: [
          {
            reviewId: 'r-older',
            reviewer: { isAnonymous: true, profilePhotoUrl: 'http://evil.example/a.jpg' },
            starRating: 'FOUR',
            comment: 'Great captain mentorship.',
            createTime: '2026-10-01T10:00:00Z',
          },
        ],
      },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    vi.resetModules();
    const { getCachedGoogleReviews, resetGoogleReviewsCacheForTests } = await import('@/lib/reviews/google-reviews-cache');
    resetGoogleReviewsCacheForTests();

    // Page 1 in Hebrew: Yael's review is already Hebrew (detected by script), so 0 Cloud Translation calls!
    const page1He = await getCachedGoogleReviews('he', 1);
    expect(page1He).toMatchObject({
      overallRating: 5,
      totalReviewsCount: 455,
      hasMore: true,
      nextPage: 2,
    });
    expect(page1He.reviews).toHaveLength(1);
    expect(page1He.reviews[0]).toMatchObject({
      id: 'gbp-r-newest',
      author: 'Yael',
      authorPhotoUrl: 'https://lh3.googleusercontent.com/a/yael=s128',
      rating: 5,
      quote: 'טיסה מדהימה!',
      language: 'he',
      original: null,
    });

    // Page 1 in English: reuses cached raw GBP page 1 (no new GBP/OAuth fetch) and translates Yael to English.
    const page1En = await getCachedGoogleReviews('en', 1);
    expect(page1En.reviews[0]).toMatchObject({
      id: 'gbp-r-newest',
      quote: '[en] טיסה מדהימה!',
      language: 'en',
      original: { text: 'טיסה מדהימה!', language: 'he' },
    });

    // Page 2 in English: skips the star-only GBP page and lands on the final written page (hasMore=false).
    const page2En = await getCachedGoogleReviews('en', 2);
    expect(page2En).toMatchObject({
      overallRating: 5,
      totalReviewsCount: 455,
      hasMore: false,
      nextPage: null,
    });
    expect(page2En.reviews).toHaveLength(1);
    expect(page2En.reviews[0]).toMatchObject({
      id: 'gbp-r-older',
      author: 'Google user',
      authorPhotoUrl: null,
      rating: 4,
      quote: 'Great captain mentorship.',
      language: 'en',
      original: null,
    });

    const oauthCalls = fetchSpy.mock.calls.filter(([u]) => String(u).includes('oauth2.googleapis.com'));
    const gbpCalls = fetchSpy.mock.calls.filter(([u]) => String(u).includes('mybusiness.googleapis.com'));
    expect(oauthCalls).toHaveLength(1);
    expect(gbpCalls).toHaveLength(3); // page 0, skipped star-only page 1, final page 2
  });

  it('refreshes the GBP OAuth access token once on 401 and falls back to Places on cold-start GBP failure', async () => {
    stubGbpEnv({ GOOGLE_PLACES_API_KEY: 'fallback-places-key' });
    const retryFetch = gbpFetch(
      [
        {
          averageRating: 4.9,
          totalReviewCount: 455,
          reviews: [
            { reviewId: 'r-ok', reviewer: { displayName: 'Dan' }, starRating: 'FIVE', comment: 'Smooth landing.', createTime: '2026-11-11T10:00:00Z' },
          ],
        },
      ],
      { failFirstReviewsWith401: true }
    );
    vi.stubGlobal('fetch', retryFetch);
    vi.resetModules();
    const { getCachedGoogleReviews, resetGoogleReviewsCacheForTests } = await import('@/lib/reviews/google-reviews-cache');
    resetGoogleReviewsCacheForTests();

    const recovered = await getCachedGoogleReviews('en', 1);
    expect(recovered.reviews[0]?.id).toBe('gbp-r-ok');
    expect(retryFetch.mock.calls.filter(([u]) => String(u).includes('oauth2.googleapis.com'))).toHaveLength(2);

    // Cold-start OAuth 400 failure must redact secrets and fall back to Places API when configured.
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failedOauthFetch = gbpFetch([], { oauthStatus: 400 });
    vi.stubGlobal('fetch', failedOauthFetch);
    resetGoogleReviewsCacheForTests();

    const fallback = await getCachedGoogleReviews('en', 1);
    expect(fallback.totalReviewsCount).toBe(127);
    expect(fallback.source).toMatch(/reviews_sort=newest/);
    const logged = warnSpy.mock.calls.flat().map(String).join(' ');
    expect(logged).not.toContain('simdream-gbp-client-secret');
    expect(logged).not.toContain('simdream-gbp-refresh-token');
  });

  it('chunks Cloud Translation requests into batches of at most 50 segments', async () => {
    vi.resetModules();
    const { translateTexts, MAX_TRANSLATE_SEGMENTS_PER_REQUEST } = await import('@/lib/reviews/review-translation');
    const seenBatchSizes: number[] = [];
    const fetchImpl = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { q: string[]; target: string };
      seenBatchSizes.push(body.q.length);
      return Promise.resolve(
        new Response(
          JSON.stringify({
            data: { translations: body.q.map((text) => ({ translatedText: `[${body.target}] ${text}`, detectedSourceLanguage: 'iw' })) },
          }),
          { status: 200 }
        )
      );
    });

    const texts = Array.from({ length: MAX_TRANSLATE_SEGMENTS_PER_REQUEST + 12 }, (_, i) => `ביקורת ${i + 1}`);
    const results = await translateTexts({ key: 'test-key', texts, target: 'en', fetchImpl });

    expect(seenBatchSizes).toEqual([MAX_TRANSLATE_SEGMENTS_PER_REQUEST, 12]);
    expect(results).toHaveLength(texts.length);
    expect(results[0].text).toBe('[en] ביקורת 1');
    expect(results[results.length - 1].text).toBe(`[en] ביקורת ${texts.length}`);
  });

  it('guards GBP cold starts, concurrent page-2 pagination, and per-(language:page) Cloud Translation calls', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-10T09:00:00Z') });
    try {
      stubGbpEnv();
      const baseFetch = gbpFetch([
        {
          averageRating: 5,
          totalReviewCount: 455,
          nextPageToken: 'page-1',
          reviews: [
            {
              reviewId: 'r-p1',
              reviewer: { displayName: 'Yael' },
              starRating: 'FIVE',
              comment: 'טיסה מדהימה!',
              updateTime: '2026-11-10T10:00:00Z',
            },
          ],
        },
        {
          averageRating: 5,
          totalReviewCount: 455,
          reviews: [
            {
              reviewId: 'r-p2',
              reviewer: { displayName: 'Dan' },
              starRating: 'FIVE',
              comment: 'חוויה מעולה!',
              updateTime: '2026-11-09T10:00:00Z',
            },
          ],
        },
      ]);

      let releasePage1: (() => void) | null = null;
      let releasePage2: (() => void) | null = null;
      let releaseDeTranslate: (() => void) | null = null;
      let gbpPage1Calls = 0;
      let gbpPage2Calls = 0;
      let deTranslateCalls = 0;

      const fetchSpy = vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        if (url.hostname === 'mybusiness.googleapis.com') {
          const token = url.searchParams.get('pageToken');
          if (!token) {
            gbpPage1Calls += 1;
            if (gbpPage1Calls === 1) {
              return new Promise<Response>((resolve) => {
                releasePage1 = () => resolve(baseFetch(input, init));
              });
            }
          } else if (token === 'page-1') {
            gbpPage2Calls += 1;
            if (gbpPage2Calls === 1) {
              return new Promise<Response>((resolve) => {
                releasePage2 = () => resolve(baseFetch(input, init));
              });
            }
          }
        }
        if (url.hostname === 'translation.googleapis.com') {
          const body = JSON.parse(String(init?.body)) as { target: string };
          if (body.target === 'de') {
            deTranslateCalls += 1;
            if (deTranslateCalls === 1) {
              return new Promise<Response>((resolve) => {
                releaseDeTranslate = () => resolve(baseFetch(input, init));
              });
            }
          }
        }
        return baseFetch(input, init);
      });

      vi.stubGlobal('fetch', fetchSpy);
      vi.resetModules();
      const { getCachedGoogleReviews, resetGoogleReviewsCacheForTests } = await import('@/lib/reviews/google-reviews-cache');
      resetGoogleReviewsCacheForTests();

      // 1. Cold start stampede guard
      const p1First = getCachedGoogleReviews('he', 1);
      await Promise.resolve();
      await Promise.resolve();
      const p1Concurrent = await getCachedGoogleReviews('he', 1);
      expect(p1Concurrent.reviews).toEqual([]);
      expect(gbpPage1Calls).toBe(1);
      releasePage1!();
      expect((await p1First).reviews).toHaveLength(1);

      // 2. Concurrent pagination (page 2) stampede guard
      const p2First = getCachedGoogleReviews('he', 2);
      await Promise.resolve();
      await Promise.resolve();
      const p2Concurrent = await getCachedGoogleReviews('he', 2);
      expect(p2Concurrent.reviews).toEqual([]);
      expect(p2Concurrent.totalReviewsCount).toBe(455);
      expect(gbpPage2Calls).toBe(1);
      releasePage2!();
      expect((await p2First).reviews).toHaveLength(1);

      // 3. Concurrent per-(language:page) Cloud Translation guard
      const deFirst = getCachedGoogleReviews('de', 2);
      await Promise.resolve();
      const deConcurrent = await getCachedGoogleReviews('de', 2);
      expect(deTranslateCalls).toBe(1);
      expect(deConcurrent.reviews[0]?.quote).toBe('חוויה מעולה!');
      expect(deConcurrent.source).toMatch(/originals only/);

      releaseDeTranslate!();
      const deTranslated = await deFirst;
      expect(deTranslated.reviews[0]?.quote).toBe('[de] חוויה מעולה!');
      expect(deTranslated.source).toMatch(/Cloud Translation/);

      // Subsequent request hits cached German translation without calling Google Translation again
      const deCached = await getCachedGoogleReviews('de', 2);
      expect(deCached.reviews[0]?.quote).toBe('[de] חוויה מעולה!');
      expect(deCached.translationsComplete).toBe(true);
      expect(deConcurrent.translationsComplete).toBe(false);
      expect(deTranslateCalls).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('refuses cold ?page=25 crawls, preserves cached page 1 on page-2 failure, and marks incomplete translations', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-10T09:00:00Z') });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      stubGbpEnv();
      let failPage2 = false;
      let failTranslation = false;
      const baseFetch = gbpFetch([
        {
          averageRating: 5,
          totalReviewCount: 455,
          nextPageToken: 'page-1',
          reviews: [
            {
              reviewId: 'r-p1',
              reviewer: { displayName: 'Yael' },
              starRating: 'FIVE',
              comment: 'טיסה מדהימה!',
              updateTime: '2026-11-10T10:00:00Z',
            },
          ],
        },
        {
          averageRating: 5,
          totalReviewCount: 455,
          reviews: [
            {
              reviewId: 'r-p2',
              reviewer: { displayName: 'Dan' },
              starRating: 'FIVE',
              comment: 'חוויה מעולה!',
              updateTime: '2026-11-09T10:00:00Z',
            },
          ],
        },
      ]);

      const fetchSpy = vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        if (url.hostname === 'mybusiness.googleapis.com' && url.searchParams.get('pageToken') === 'page-1' && failPage2) {
          return Promise.resolve(new Response('gateway timeout', { status: 504 }));
        }
        if (url.hostname === 'translation.googleapis.com' && failTranslation) {
          return Promise.resolve(new Response(JSON.stringify({ error: { code: 503, status: 'UNAVAILABLE' } }), { status: 503 }));
        }
        return baseFetch(input, init);
      });
      vi.stubGlobal('fetch', fetchSpy);
      vi.resetModules();
      const { getCachedGoogleReviews, resetGoogleReviewsCacheForTests } = await import('@/lib/reviews/google-reviews-cache');
      resetGoogleReviewsCacheForTests();

      // 1. Cold ?page=25 must make zero GBP calls and return empty snapshot cleanly.
      const coldJump = await getCachedGoogleReviews('en', 25);
      expect(coldJump.reviews).toEqual([]);
      expect(coldJump.hasMore).toBe(false);
      expect(coldJump.nextPage).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();

      // 2. Populate page 1; jumping directly to page 25 still makes zero additional GBP calls.
      const page1 = await getCachedGoogleReviews('he', 1);
      expect(page1.reviews).toHaveLength(1);
      const callsAfterPage1 = fetchSpy.mock.calls.length;
      const warmJump = await getCachedGoogleReviews('he', 25);
      expect(warmJump.reviews).toEqual([]);
      expect(warmJump.totalReviewsCount).toBe(455);
      expect(fetchSpy).toHaveBeenCalledTimes(callsAfterPage1);

      // 3. Page 2 failure must preserve cached page 1 without refetching page 1.
      failPage2 = true;
      const failedPage2 = await getCachedGoogleReviews('he', 2);
      expect(failedPage2.reviews).toEqual([]);
      expect(failedPage2.totalReviewsCount).toBe(455);
      const callsAfterFailedPage2 = fetchSpy.mock.calls.length;

      const cachedPage1 = await getCachedGoogleReviews('he', 1);
      expect(cachedPage1.reviews).toHaveLength(1);
      expect(fetchSpy).toHaveBeenCalledTimes(callsAfterFailedPage2);

      // 4. Transient Cloud Translation failure sets translationsComplete: false so CDN returns no-store.
      failTranslation = true;
      const untranslatedEn = await getCachedGoogleReviews('en', 1);
      expect(untranslatedEn.reviews).toHaveLength(1);
      expect(untranslatedEn.translationsComplete).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('caps translatedPages per GBP window at MAX_TRANSLATED_GBP_PAGES (28) with LRU eviction and hit promotion', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-10T09:00:00Z') });
    try {
      stubGbpEnv();
      const pages = Array.from({ length: 5 }, (_, idx) => ({
        averageRating: 5,
        totalReviewCount: 455,
        ...(idx < 4 ? { nextPageToken: `page-${idx + 1}` } : {}),
        reviews: [
          {
            reviewId: `r-lru-${idx + 1}`,
            reviewer: { displayName: `Pilot ${idx + 1}` },
            starRating: 'FIVE',
            comment: `טיסה מדהימה ${idx + 1}`,
            updateTime: `2026-11-0${9 - idx}T10:00:00Z`,
          },
        ],
      }));
      const baseFetch = gbpFetch(pages);
      const translatedCalls: string[] = [];
      const fetchSpy = vi.fn().mockImplementation((input: string | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        if (url.hostname === 'translation.googleapis.com') {
          const body = JSON.parse(String(init?.body)) as { target: string; q: string[] };
          translatedCalls.push(`${body.target}:${body.q[0]}`);
        }
        return baseFetch(input, init);
      });
      vi.stubGlobal('fetch', fetchSpy);
      vi.resetModules();
      const {
        getCachedGoogleReviews,
        MAX_TRANSLATED_GBP_PAGES,
        resetGoogleReviewsCacheForTests,
      } = await import('@/lib/reviews/google-reviews-cache');
      resetGoogleReviewsCacheForTests();
      expect(MAX_TRANSLATED_GBP_PAGES).toBe(28);

      const langs = ['en', 'ru', 'fr', 'ar', 'es', 'de'] as const;
      // Fill 28 distinct (language:page) entries: 4 pages × 6 foreign languages = 24, plus 4 on page 5 = 28.
      for (let page = 1; page <= 4; page += 1) {
        for (const lang of langs) {
          await getCachedGoogleReviews(lang, page);
        }
      }
      // Touch `en:1` (the oldest entry) so LRU promotes it above `ru:1`.
      const callsBeforePromote = translatedCalls.length;
      await getCachedGoogleReviews('en', 1);
      expect(translatedCalls.length).toBe(callsBeforePromote);

      // Add 5 more entries on page 5 (24 + 5 = 29 > 28): evicts `ru:1` (now oldest), NOT `en:1`.
      for (const lang of ['en', 'ru', 'fr', 'ar', 'es'] as const) {
        await getCachedGoogleReviews(lang, 5);
      }
      const callsAfterEviction = translatedCalls.length;

      // `en:1` was promoted so it is still cached (0 extra translation calls).
      await getCachedGoogleReviews('en', 1);
      expect(translatedCalls.length).toBe(callsAfterEviction);

      // `ru:1` was evicted so requesting it re-translates once.
      await getCachedGoogleReviews('ru', 1);
      expect(translatedCalls.length).toBe(callsAfterEviction + 1);
      expect(translatedCalls[translatedCalls.length - 1]).toBe('ru:טיסה מדהימה 1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps advancing page=2 seamlessly across a 06:00/17:00 Israel window rollover and returns overallRating=0 on unavailable pages', async () => {
    // 14:55 UTC = 16:55 Israel time (UTC+2 in November), 5 minutes before the 17:00 rollover.
    vi.useFakeTimers({ now: new Date('2026-11-10T14:55:00Z') });
    try {
      stubGbpEnv();
      const fetchSpy = gbpFetch([
        {
          averageRating: 5,
          totalReviewCount: 455,
          nextPageToken: 'page-1',
          reviews: [
            {
              reviewId: 'r-before-rollover',
              reviewer: { displayName: 'Yael' },
              starRating: 'FIVE',
              comment: 'First page before rollover.',
              updateTime: '2026-11-10T10:00:00Z',
            },
          ],
        },
        {
          averageRating: 5,
          totalReviewCount: 455,
          reviews: [
            {
              reviewId: 'r-after-rollover-p2',
              reviewer: { displayName: 'Noam' },
              starRating: 'FIVE',
              comment: 'Second page fetched after 17:00 rollover.',
              updateTime: '2026-11-09T10:00:00Z',
            },
          ],
        },
      ]);
      vi.stubGlobal('fetch', fetchSpy);
      vi.resetModules();
      const { getCachedGoogleReviews, resetGoogleReviewsCacheForTests } = await import('@/lib/reviews/google-reviews-cache');
      resetGoogleReviewsCacheForTests();

      const page1 = await getCachedGoogleReviews('en', 1);
      expect(page1.reviews.map((r) => r.id)).toEqual(['gbp-r-before-rollover']);
      expect(page1.hasMore).toBe(true);
      expect(page1.nextPage).toBe(2);

      // Cross 17:00 Israel time into the next window (15:05 UTC = 17:05 IST).
      vi.setSystemTime(new Date('2026-11-10T15:05:00Z'));

      // Load More (page=2) continues seamlessly on the active cursor instead of dead-ending.
      const page2 = await getCachedGoogleReviews('en', 2);
      expect(page2.overallRating).toBe(5);
      expect(page2.reviews.map((r) => r.id)).toEqual(['gbp-r-after-rollover-p2']);
      expect(page2.hasMore).toBe(false);
      expect(page2.nextPage).toBeNull();

      // Requesting a non-existent page returns overallRating=0 so the client hook never clobbers pagination state.
      const missingPage = await getCachedGoogleReviews('en', 5);
      expect(missingPage.reviews).toEqual([]);
      expect(missingPage.overallRating).toBe(0);

      // A fresh page=1 request opens the new 17:00 Israel window.
      const freshPage1 = await getCachedGoogleReviews('en', 1);
      expect(freshPage1.source).toContain('2026-11-10T17 Israel window');
      expect(freshPage1.reviews.map((r) => r.id)).toEqual(['gbp-r-before-rollover']);
    } finally {
      vi.useRealTimers();
    }
  });
});

// ---------------------------------------------------------------------------
// Google reviews snapshot window (Israel wall clock)
// ---------------------------------------------------------------------------

describe('Google reviews snapshot window (Israel wall clock)', () => {
  // Israel standard time is UTC+2 (winter); daylight time is UTC+3 (last Friday of March to the last Sunday of October).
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
    for (let minutes = 0; minutes < 24 * 60; minutes += 1) {
      ids.add(snapshotWindowId(new Date(Date.UTC(2026, 10, 9, 0, minutes))));
    }
    // 2026-11-09 UTC spans Israel 02:00 of the 9th to 02:00 of the 10th: previous evening, morning, evening.
    expect([...ids]).toEqual(['2026-11-08T17', '2026-11-09T06', '2026-11-09T17']);
  });
});
