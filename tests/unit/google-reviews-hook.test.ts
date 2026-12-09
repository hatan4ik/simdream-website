import { afterEach, describe, expect, it, vi } from 'vitest';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import lastKnown from '@/lib/reviews/last-known-rating.json';

// The fallback numbers are refreshed weekly by automation (google-rating-refresh.yml), so the
// expectations come from the data file; a refresh PR must never fail on a pinned number.
const { overallRating: KNOWN_RATING, totalReviewsCount: KNOWN_COUNT } = lastKnown;

const REVIEW = { id: 'r1', author: 'Maya', rating: 5, quote: 'Great flight.', relativeTime: 'a week ago', language: 'en' };

function feed(overrides: Record<string, unknown> = {}) {
  return { overallRating: 4.8, totalReviewsCount: 250, directReviewsUrl: 'https://google.test/reviews', reviews: [REVIEW], ...overrides };
}

/** A fresh module per test: the snapshot cache is module state, as it is on a real page load. */
async function loadHook(fetchImpl: ReturnType<typeof vi.fn>) {
  vi.resetModules();
  vi.stubGlobal('fetch', fetchImpl);
  return import('@/lib/reviews/use-google-reviews');
}

const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Google reviews browser data', () => {
  it('shows the labelled last-known rating, with no review texts, until Google data arrives', async () => {
    const { displaySnapshot, LAST_KNOWN_GOOGLE_RATING } = await loadHook(vi.fn());

    expect(LAST_KNOWN_GOOGLE_RATING).toEqual(lastKnown);
    expect(KNOWN_RATING).toBeGreaterThan(0);
    expect(Number.isInteger(KNOWN_COUNT) && KNOWN_COUNT > 0).toBe(true);
    expect(displaySnapshot()).toEqual({
      overallRating: KNOWN_RATING,
      totalReviewsCount: KNOWN_COUNT,
      directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
      reviews: [],
      live: false,
    });
  });

  it("replaces it with Google's numbers, marked live, as soon as the server returns them", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(respond(feed()));
    const { loadGoogleReviews, displaySnapshot } = await loadHook(fetchSpy);

    const loaded = await loadGoogleReviews();

    expect(loaded).toMatchObject({ overallRating: 4.8, totalReviewsCount: 250, live: true });
    expect(loaded?.reviews).toHaveLength(1);
    expect(displaySnapshot()).toBe(loaded);
    expect(fetchSpy).toHaveBeenCalledWith('/api/reviews?language=en', expect.objectContaining({ cache: 'no-store' }));
  });

  it('accepts a live rating and count that come without any review text', async () => {
    const { loadGoogleReviews } = await loadHook(vi.fn().mockResolvedValue(respond(feed({ reviews: [] }))));

    await expect(loadGoogleReviews()).resolves.toMatchObject({ overallRating: 4.8, totalReviewsCount: 250, reviews: [], live: true });
  });

  it('keeps the last-known rating when the server has no Google data or answers badly', async () => {
    const unusable = [
      respond({ overallRating: 0, totalReviewsCount: 0, directReviewsUrl: 'https://google.test/reviews', reviews: [] }),
      respond(feed({ overallRating: 0 })),
      respond(feed({ totalReviewsCount: 0 })),
      respond(feed({ directReviewsUrl: undefined })),
      respond(feed({ reviews: 'none' })),
      respond(null),
      respond('text'),
      respond({ error: 'Failed to retrieve Google reviews snapshot' }, 500),
    ];
    for (const response of unusable) {
      const { loadGoogleReviews, displaySnapshot } = await loadHook(vi.fn().mockResolvedValue(response));

      await expect(loadGoogleReviews()).resolves.toBeNull();
      expect(displaySnapshot()).toMatchObject({ overallRating: KNOWN_RATING, totalReviewsCount: KNOWN_COUNT, live: false });
    }
  });

  it('keeps the last-known rating when the request cannot be made at all', async () => {
    const { loadGoogleReviews, displaySnapshot } = await loadHook(vi.fn().mockRejectedValue(new Error('offline')));

    await expect(loadGoogleReviews()).resolves.toBeNull();
    expect(displaySnapshot()).toMatchObject({ totalReviewsCount: KNOWN_COUNT, live: false });
  });

  it('keeps the last good live numbers when a later refresh fails', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(respond(feed({ totalReviewsCount: 251 })))
      .mockResolvedValueOnce(respond({ error: 'down' }, 500));
    const { loadGoogleReviews, displaySnapshot } = await loadHook(fetchSpy);

    const first = await loadGoogleReviews();
    const refreshed = await loadGoogleReviews(true);

    expect(first).toMatchObject({ totalReviewsCount: 251, live: true });
    expect(refreshed).toBe(first);
    expect(displaySnapshot()).toBe(first);
  });

  it('shares one request between callers and reuses the loaded numbers until a refresh is forced', async () => {
    const fetchSpy = vi.fn().mockResolvedValueOnce(respond(feed())).mockResolvedValueOnce(respond(feed({ totalReviewsCount: 260 })));
    const { loadGoogleReviews } = await loadHook(fetchSpy);

    const [a, b] = await Promise.all([loadGoogleReviews(), loadGoogleReviews()]);
    expect(a).toBe(b);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await expect(loadGoogleReviews()).resolves.toBe(a);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await expect(loadGoogleReviews(true)).resolves.toMatchObject({ totalReviewsCount: 260, live: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('paginates older reviews with loadNextGoogleReviewsPage, deduplicating by id until exhausted', async () => {
    const page1 = feed({
      reviews: [REVIEW, { ...REVIEW, id: 'r2', author: 'Noam' }],
      hasMore: true,
      nextPage: 2,
    });
    const page2 = feed({
      reviews: [
        { ...REVIEW, id: 'r2', author: 'Noam' }, // duplicate boundary review
        { ...REVIEW, id: 'r3', author: 'Yael' },
      ],
      hasMore: false,
      nextPage: null,
    });
    const fetchSpy = vi.fn().mockResolvedValueOnce(respond(page1)).mockResolvedValueOnce(respond(page2));
    const { loadGoogleReviews, loadNextGoogleReviewsPage } = await loadHook(fetchSpy);

    const first = await loadGoogleReviews(false, 'en');
    expect(first?.reviews.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(first?.hasMore).toBe(true);
    expect(first?.nextPage).toBe(2);

    const second = await loadNextGoogleReviewsPage('en');
    expect(fetchSpy).toHaveBeenNthCalledWith(2, '/api/reviews?language=en&page=2', expect.objectContaining({ cache: 'no-store' }));
    expect(second?.reviews.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    expect(second?.hasMore).toBe(false);
    expect(second?.nextPage).toBeNull();

    // Once exhausted, calling loadNextGoogleReviewsPage makes no extra network request.
    await loadNextGoogleReviewsPage('en');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('preserves hasMore and nextPage when a pagination response returns overallRating=0', async () => {
    const page1 = feed({
      reviews: [REVIEW],
      hasMore: true,
      nextPage: 2,
    });
    const unavailablePage2 = {
      overallRating: 0,
      totalReviewsCount: 250,
      directReviewsUrl: 'https://google.test/reviews',
      reviews: [],
      hasMore: false,
      nextPage: null,
    };
    const fetchSpy = vi.fn().mockResolvedValueOnce(respond(page1)).mockResolvedValueOnce(respond(unavailablePage2));
    const { loadGoogleReviews, loadNextGoogleReviewsPage } = await loadHook(fetchSpy);

    await loadGoogleReviews(false, 'en');
    const afterEmpty = await loadNextGoogleReviewsPage('en');
    expect(afterEmpty?.hasMore).toBe(true);
    expect(afterEmpty?.nextPage).toBe(2);
    expect(afterEmpty?.reviews.map((r) => r.id)).toEqual(['r1']);
  });

  it('LiveMetarBar renders Western Latin digits (never Arabic-Indic ٠-٩) for Arabic review counts', async () => {
    vi.resetModules();
    vi.doMock('next/navigation', () => ({
      useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
      usePathname: () => '/',
      useSearchParams: () => new URLSearchParams(),
    }));
    try {
      const React = (await import('react')).default;
      const { renderToStaticMarkup } = await import('react-dom/server');
      const { LiveMetarBar } = await import('@/components/layout/LiveMetarBar');
      const { LanguageProvider } = await import('@/lib/i18n/language-context');
      const { MISSION_ADDONS_TRANSLATIONS, PROMO_45_TRANSLATIONS, translations } = await import(
        '@/lib/i18n/translations'
      );

      const html = renderToStaticMarkup(
        React.createElement(LanguageProvider, {
          initialLanguage: 'ar',
          initialBundle: {
            t: translations.ar,
            promo45: PROMO_45_TRANSLATIONS.ar,
            missionAddons: MISSION_ADDONS_TRANSLATIONS.ar,
          },
          children: React.createElement(LiveMetarBar),
        })
      );
      expect(html).toContain('data-google-review-count');
      expect(html).not.toMatch(/[٠-٩]/);
    } finally {
      vi.doUnmock('next/navigation');
      vi.resetModules();
    }
  });
});
