import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import type { LocaleBundle } from '@/lib/i18n/locale-bundle';
import { LanguageProvider } from '@/lib/i18n/language-context';
import lastKnown from '@/lib/reviews/last-known-rating.json';
import {
  displaySnapshot,
  LAST_KNOWN_GOOGLE_RATING,
  loadGoogleReviews,
  loadNextGoogleReviewsPage,
  resetGoogleReviewsHookForTests,
} from '@/lib/reviews/use-google-reviews';
import { REPO_ROOT } from './_support/source';
import { stubFetchRoutes, stubFetchSequence } from './_support/fetch-stub';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

import { LiveMetarBar } from '@/components/layout/LiveMetarBar';

// The fallback numbers are refreshed weekly by automation (google-rating-refresh.yml), so the
// expectations come from the data file; a refresh PR must never fail on a pinned number.
const { overallRating: KNOWN_RATING, totalReviewsCount: KNOWN_COUNT } = lastKnown;

const REVIEW = { id: 'r1', author: 'Maya', rating: 5, quote: 'Great flight.', relativeTime: 'a week ago', language: 'en' };

function feed(overrides: Record<string, unknown> = {}) {
  return { overallRating: 4.8, totalReviewsCount: 250, directReviewsUrl: 'https://google.test/reviews', reviews: [REVIEW], ...overrides };
}

function resetWithFetch(fetchImpl: ReturnType<typeof vi.fn<typeof fetch>>) {
  resetGoogleReviewsHookForTests();
  return stubFetchRoutes([], (url, init) => fetchImpl(url, init)).spy;
}

const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  resetGoogleReviewsHookForTests();
});

afterEach(() => {
  resetGoogleReviewsHookForTests();
  vi.unstubAllGlobals();
});

describe('Google reviews browser data', () => {
  it('shows the labelled last-known rating, with no review texts, until Google data arrives', () => {
    resetWithFetch(vi.fn());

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
    resetWithFetch(fetchSpy);

    const loaded = await loadGoogleReviews();

    expect(loaded).toMatchObject({ overallRating: 4.8, totalReviewsCount: 250, live: true });
    expect(loaded?.reviews).toHaveLength(1);
    expect(displaySnapshot()).toBe(loaded);
    expect(fetchSpy).toHaveBeenCalledWith('/api/reviews?language=en', expect.objectContaining({ cache: 'no-store' }));
  });

  it('accepts a live rating and count that come without any review text', async () => {
    resetWithFetch(vi.fn().mockResolvedValue(respond(feed({ reviews: [] }))));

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
      resetWithFetch(vi.fn().mockResolvedValue(response));

      await expect(loadGoogleReviews()).resolves.toBeNull();
      expect(displaySnapshot()).toMatchObject({ overallRating: KNOWN_RATING, totalReviewsCount: KNOWN_COUNT, live: false });
    }
  });

  it('keeps the last-known rating when the request cannot be made at all', async () => {
    resetWithFetch(vi.fn().mockRejectedValue(new Error('offline')));

    await expect(loadGoogleReviews()).resolves.toBeNull();
    expect(displaySnapshot()).toMatchObject({ totalReviewsCount: KNOWN_COUNT, live: false });
  });

  it('keeps the last good live numbers when a later refresh fails', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(respond(feed({ totalReviewsCount: 251 })))
      .mockResolvedValueOnce(respond({ error: 'down' }, 500));
    resetWithFetch(fetchSpy);

    const first = await loadGoogleReviews();
    const refreshed = await loadGoogleReviews(true);

    expect(first).toMatchObject({ totalReviewsCount: 251, live: true });
    expect(refreshed).toBe(first);
    expect(displaySnapshot()).toBe(first);
  });

  it('shares one request between callers and reuses the loaded numbers until a refresh is forced', async () => {
    const fetchSpy = vi.fn().mockResolvedValueOnce(respond(feed())).mockResolvedValueOnce(respond(feed({ totalReviewsCount: 260 })));
    resetWithFetch(fetchSpy);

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
    resetWithFetch(fetchSpy);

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
    resetWithFetch(fetchSpy);

    await loadGoogleReviews(false, 'en');
    const afterEmpty = await loadNextGoogleReviewsPage('en');
    expect(afterEmpty?.hasMore).toBe(true);
    expect(afterEmpty?.nextPage).toBe(2);
    expect(afterEmpty?.reviews.map((r) => r.id)).toEqual(['r1']);
  });

  it('sets loadMoreFailed on failed or zero-add pagination so observers do not loop, and clears it on manual retry', async () => {
    vi.resetModules();
    const states: unknown[] = [];
    const refs: Array<{ current: unknown }> = [];
    let stateIdx = 0;
    let refIdx = 0;
    vi.doMock('react', () => ({
      useState: (init: unknown) => {
        const idx = stateIdx++;
        if (idx >= states.length) states.push(typeof init === 'function' ? (init as () => unknown)() : init);
        return [
          states[idx],
          (next: unknown) => {
            states[idx] = typeof next === 'function' ? (next as (prev: unknown) => unknown)(states[idx]) : next;
          },
        ];
      },
      useRef: (init: unknown) => {
        const idx = refIdx++;
        if (idx >= refs.length) refs.push({ current: init });
        return refs[idx];
      },
      useEffect: () => undefined,
    }));
    vi.doMock('@/lib/i18n/language-context', () => ({
      useLanguage: () => ({ language: 'en', languageResolved: true }),
    }));
    const waitDone = () => vi.waitFor(() => expect(render().loadingMore).toBe(false));
    let render!: () => ReturnType<(typeof import('@/lib/reviews/use-google-reviews'))['useGoogleReviewsFeed']>;
    try {
      const hookMod = await import('@/lib/reviews/use-google-reviews');
      hookMod.resetGoogleReviewsHookForTests();
      const fetchSpy = stubFetchSequence([
        respond(feed({ reviews: [REVIEW], hasMore: true, nextPage: 2 })),
        respond({ error: 'upstream down' }, 500),
        respond({ overallRating: 0, totalReviewsCount: 250, directReviewsUrl: 'https://google.test/reviews', reviews: [] }),
        respond(feed({ reviews: [{ ...REVIEW, id: 'r2', author: 'Noam' }], hasMore: false, nextPage: null })),
      ]).spy;

      await hookMod.loadGoogleReviews(false, 'en');
      render = () => {
        stateIdx = 0;
        refIdx = 0;
        return hookMod.useGoogleReviewsFeed();
      };

      expect(render().loadMoreFailed).toBe(false);

      // Failed HTTP 500 pagination sets loadMoreFailed=true while keeping hasMore=true for manual retry.
      render().loadMore();
      await waitDone();
      expect(render()).toMatchObject({ loadingMore: false, loadMoreFailed: true });
      expect(render().snapshot.hasMore).toBe(true);

      // Unusable empty payload (overallRating=0) also sets loadMoreFailed=true.
      render().loadMore();
      await waitDone();
      expect(render()).toMatchObject({ loadingMore: false, loadMoreFailed: true });

      // Manual retry that appends new reviews clears loadMoreFailed back to false.
      render().loadMore();
      await waitDone();
      expect(render()).toMatchObject({ loadingMore: false, loadMoreFailed: false });
      expect(render().snapshot.reviews.map((r) => r.id)).toEqual(['r1', 'r2']);
      expect(fetchSpy).toHaveBeenCalledTimes(4);
    } finally {
      vi.doUnmock('react');
      vi.doUnmock('@/lib/i18n/language-context');
      vi.resetModules();
    }
  });

  it('LiveMetarBar renders Western Latin digits (never Arabic-Indic ٠-٩) for Arabic review counts', () => {
    const arBundle = JSON.parse(readFileSync(path.join(REPO_ROOT, 'public/data/i18n/ar.json'), 'utf8')) as LocaleBundle;
    const html = renderToStaticMarkup(
      React.createElement(LanguageProvider, {
        initialLanguage: 'ar',
        initialBundle: arBundle,
        children: React.createElement(LiveMetarBar),
      })
    );
    expect(html).toContain('data-google-review-count');
    expect(html).not.toMatch(/[٠-٩]/);
  });
});
