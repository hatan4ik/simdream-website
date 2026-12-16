'use client';

import { useEffect, useRef, useState } from 'react';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { useLanguage } from '@/lib/i18n/language-context';
import lastKnownRating from '@/lib/reviews/last-known-rating.json';
import type { ReviewLanguage } from '@/lib/reviews/review-language';

export interface LiveGoogleReview {
  id: string;
  author: string;
  authorUrl?: string | null;
  authorPhotoUrl?: string | null;
  rating: number;
  /** Review text in the page language (Google's translation, or the original when already that language). */
  quote: string;
  relativeTime: string;
  /** RFC 3339 publish time, when Google supplied one. */
  publishedAt?: string;
  language: ReviewLanguage;
  /** The text as written, when it differs from `quote`. */
  original?: { text: string; language: ReviewLanguage } | null;
}

type GoogleReviewsFeed = {
  overallRating: number;
  totalReviewsCount: number;
  directReviewsUrl: string;
  reviews: LiveGoogleReview[];
  hasMore?: boolean;
  nextPage?: number | null;
};

export interface LiveGoogleReviewsSnapshot extends GoogleReviewsFeed {
  /** True when the numbers came from Google through /api/reviews, false for the last-known rating below. */
  live: boolean;
}

/**
 * The aggregate shown on the Google listing (grade and count only, never review text). It is the
 * only thing shown while the server has no Google data (the Places key is not configured, or a
 * refresh failed), so the bar never draws an empty rating. It is never presented as a fresh fetch,
 * and Google's own numbers replace it as soon as /api/reviews returns them. The numbers live in
 * last-known-rating.json, which .github/workflows/google-rating-refresh.yml refreshes weekly from
 * the official Places API (New); do not edit them by hand.
 */
export const LAST_KNOWN_GOOGLE_RATING = lastKnownRating;

const LAST_KNOWN_SNAPSHOT: LiveGoogleReviewsSnapshot = {
  ...LAST_KNOWN_GOOGLE_RATING,
  directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
  reviews: [],
  live: false,
};

/** A tab left open is refreshed when it is shown again once its numbers are older than this. */
const STALE_AFTER_MS = 60_000;

// One snapshot per language: the review texts are translated by Google into the page language, so
// switching language asks the server again while the rating and count stay the same numbers.
const cachedSnapshots = new Map<ReviewLanguage, LiveGoogleReviewsSnapshot>();
const cachedAt = new Map<ReviewLanguage, number>();
const snapshotRequests = new Map<ReviewLanguage, Promise<LiveGoogleReviewsSnapshot | null>>();
const nextPageRequests = new Map<string, Promise<LiveGoogleReviewsSnapshot | null>>();

/** Clears module-scoped review caches between unit tests without reloading modules. */
export function resetGoogleReviewsHookForTests(): void {
  cachedSnapshots.clear();
  cachedAt.clear();
  snapshotRequests.clear();
  nextPageRequests.clear();
}

/** A feed is usable when Google supplied a rating and a count; the review texts may be absent. */
function isUsableFeed(value: unknown): value is GoogleReviewsFeed {
  if (!value || typeof value !== 'object') return false;
  const feed = value as Partial<GoogleReviewsFeed>;
  return (
    typeof feed.overallRating === 'number' &&
    feed.overallRating > 0 &&
    typeof feed.totalReviewsCount === 'number' &&
    feed.totalReviewsCount > 0 &&
    typeof feed.directReviewsUrl === 'string' &&
    Array.isArray(feed.reviews)
  );
}

/** The last good snapshot for this language, else for any language (the numbers are the same). */
function lastGoodSnapshot(language: ReviewLanguage): LiveGoogleReviewsSnapshot | null {
  return cachedSnapshots.get(language) ?? cachedSnapshots.values().next().value ?? null;
}

function normalizePagination(feed: GoogleReviewsFeed): { hasMore?: boolean; nextPage?: number | null } {
  if (feed.hasMore === true && typeof feed.nextPage === 'number' && Number.isInteger(feed.nextPage) && feed.nextPage > 1) {
    return { hasMore: true, nextPage: feed.nextPage };
  }
  if (typeof feed.hasMore === 'boolean' || feed.nextPage !== undefined) {
    return { hasMore: false, nextPage: null };
  }
  return {};
}

function mergeReviewsById(existing: readonly LiveGoogleReview[], incoming: readonly LiveGoogleReview[]): {
  merged: LiveGoogleReview[];
  addedCount: number;
} {
  const seen = new Set(existing.map((review) => review.id));
  const appended: LiveGoogleReview[] = [];
  for (const review of incoming) {
    if (!seen.has(review.id)) {
      seen.add(review.id);
      appended.push(review);
    }
  }
  return { merged: [...existing, ...appended], addedCount: appended.length };
}

/**
 * Fetch the public Google snapshot in the page language. A page load starts with an empty module
 * cache, so every open or refresh asks the server for the stored rating and review count (the
 * server never calls Google for a page view: it serves the twice-daily snapshot). One request and
 * one response per language; the header utility bar is the only reader. A failed request keeps
 * the last good numbers instead of blanking them.
 */
export async function loadGoogleReviews(force = false, language: ReviewLanguage = 'en'): Promise<LiveGoogleReviewsSnapshot | null> {
  const cached = cachedSnapshots.get(language);
  if (!force && cached) return cached;
  const inFlight = snapshotRequests.get(language);
  if (inFlight) return inFlight;

  // `language`, not `lang`: Wix Multilingual reserves `?lang=` on the Wix-hosted site and strips `?lang=he`.
  const request = fetch(`/api/reviews?language=${language}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
    .then(async (response) => {
      if (!response.ok) return lastGoodSnapshot(language);
      const data = await response.json();
      if (!isUsableFeed(data)) return lastGoodSnapshot(language);
      const snapshot: LiveGoogleReviewsSnapshot = { ...data, ...normalizePagination(data), live: true };
      cachedSnapshots.set(language, snapshot);
      cachedAt.set(language, Date.now());
      return snapshot;
    })
    .catch(() => lastGoodSnapshot(language))
    .finally(() => {
      snapshotRequests.delete(language);
    });
  snapshotRequests.set(language, request);

  return request;
}

/**
 * Loads the next page of older Google reviews (when backed by Google Business Profile pagination)
 * and appends unique reviews into the cached snapshot for `language`.
 */
export async function loadNextGoogleReviewsPage(language: ReviewLanguage = 'en'): Promise<LiveGoogleReviewsSnapshot | null> {
  const current = cachedSnapshots.get(language);
  if (!current?.hasMore || !current.nextPage) return current ?? null;
  const requestedPage = current.nextPage;
  const key = `${language}:${requestedPage}`;
  const inFlight = nextPageRequests.get(key);
  if (inFlight) return inFlight;

  const request = fetch(`/api/reviews?language=${language}&page=${requestedPage}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
    .then(async (response) => {
      const latest = cachedSnapshots.get(language) ?? current;
      if (!response.ok) return latest;
      const data = await response.json();
      if (!isUsableFeed(data)) return latest;
      const { merged, addedCount } = mergeReviewsById(latest.reviews, data.reviews);
      const pagination = normalizePagination(data);
      const hasMore = Boolean(
        pagination.hasMore &&
          typeof pagination.nextPage === 'number' &&
          pagination.nextPage > requestedPage &&
          addedCount > 0
      );
      const updated: LiveGoogleReviewsSnapshot = {
        ...latest,
        overallRating: data.overallRating,
        totalReviewsCount: data.totalReviewsCount,
        directReviewsUrl: data.directReviewsUrl,
        reviews: merged,
        hasMore,
        nextPage: hasMore ? (pagination.nextPage ?? null) : null,
        live: true,
      };
      cachedSnapshots.set(language, updated);
      return updated;
    })
    .catch(() => cachedSnapshots.get(language) ?? current)
    .finally(() => {
      nextPageRequests.delete(key);
    });
  nextPageRequests.set(key, request);

  return request;
}

/** What the bar shows right now: the newest snapshot, else the last good one, else the last-known rating. */
export function displaySnapshot(
  next: LiveGoogleReviewsSnapshot | null = null,
  language: ReviewLanguage = 'en'
): LiveGoogleReviewsSnapshot {
  return next ?? lastGoodSnapshot(language) ?? LAST_KNOWN_SNAPSHOT;
}

/**
 * Browser-facing Google review feed with incremental pagination (`loadMore`) for full-scroll
 * review browsing when Google Business Profile pagination is active.
 */
export function useGoogleReviewsFeed(): {
  snapshot: LiveGoogleReviewsSnapshot;
  loadingMore: boolean;
  loadMoreFailed: boolean;
  loadMore: () => void;
} {
  const { language, languageResolved } = useLanguage();
  const [snapshot, setSnapshot] = useState<LiveGoogleReviewsSnapshot>(() => displaySnapshot(null, language));
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const activeLanguageRef = useRef(language);
  activeLanguageRef.current = language;

  useEffect(() => {
    // Wait for the saved language: fetching for the server default and again for the visitor's
    // language would cost two Places lookups per page open.
    if (!languageResolved) return;
    let mounted = true;
    const apply = (nextSnapshot: LiveGoogleReviewsSnapshot | null) => {
      if (mounted) setSnapshot(displaySnapshot(nextSnapshot, language));
    };
    setLoadingMore(false);
    setLoadMoreFailed(false);
    setSnapshot(displaySnapshot(null, language));
    void loadGoogleReviews(false, language).then(apply);

    // Coming back to a tab that has been open for a while shows the current count again.
    const refreshWhenShown = () => {
      if (document.visibilityState !== 'visible' || Date.now() - (cachedAt.get(language) ?? 0) < STALE_AFTER_MS) return;
      void loadGoogleReviews(true, language).then(apply);
    };
    document.addEventListener('visibilitychange', refreshWhenShown);
    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', refreshWhenShown);
    };
  }, [language, languageResolved]);

  const loadMore = () => {
    if (!languageResolved || loadingMore || !snapshot.hasMore || !snapshot.nextPage) return;
    const requestedLanguage = language;
    const previousCount = snapshot.reviews.length;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    void loadNextGoogleReviewsPage(requestedLanguage)
      .then((updated) => {
        if (activeLanguageRef.current !== requestedLanguage) return;
        if (!updated) {
          setLoadMoreFailed(true);
          return;
        }
        const nextSnapshot = displaySnapshot(updated, requestedLanguage);
        setSnapshot(nextSnapshot);
        setLoadMoreFailed(nextSnapshot.reviews.length <= previousCount);
      })
      .finally(() => {
        if (activeLanguageRef.current === requestedLanguage) {
          setLoadingMore(false);
        }
      });
  };

  return { snapshot, loadingMore, loadMoreFailed, loadMore };
}
