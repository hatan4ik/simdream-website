import 'server-only';

import { FACILITY_INFO } from '@/lib/config/facility-info';
import {
  configuredPlacesKey,
  configuredTranslationKey,
  fetchNewestGoogleReviews,
  GoogleReviewsSourceError,
  type GoogleReview,
  type StoredReviewsSnapshot,
} from './google-reviews-source';
import type { ReviewLanguage } from './review-language';
import { snapshotWindowId } from './snapshot-window';

export type { GoogleReview, StoredReviewsSnapshot } from './google-reviews-source';

/**
 * `GET /api/reviews` reads Google at most once per process per 06:00/17:00 Israel window
 * (`snapshotWindowId()`), serving the cached translation until the next boundary and guarding
 * boundary refreshes with a short cooldown so concurrent visitors serve the previous window
 * without sharing cross-request Promises (prohibited in Cloudflare `workerd`).
 * shortcut: per-isolate window cache, upgrade to Wix Data/KV if multi-isolate Google Places quota matters.
 */
export interface GoogleReviewsSnapshot {
  /** When Google was last read for this snapshot. */
  lastUpdated: string;
  source: string;
  /** Language the review texts were requested in. */
  language: ReviewLanguage;
  overallRating: number;
  totalReviewsCount: number;
  directReviewsUrl: string;
  reviews: GoogleReview[];
}

let liveWindow: { windowId: string; sealed: boolean; snapshot: StoredReviewsSnapshot } | null = null;
let liveRetryAfterMs = 0;

/** Cooldown after a live Google Places or Translation error so outages do not hammer Google on every visitor request. */
const LIVE_ERROR_RETRY_BACKOFF_MS = 5 * 60_000;
/** Short stampede guard while a boundary refresh is in progress (serves previous window to concurrent callers). */
const LIVE_INFLIGHT_COOLDOWN_MS = 15_000;

function unavailableSnapshot(now: number, language: ReviewLanguage, reason: string): GoogleReviewsSnapshot {
  return {
    lastUpdated: new Date(now).toISOString(),
    source: reason,
    language,
    overallRating: 0,
    totalReviewsCount: 0,
    directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
    reviews: [],
  };
}

function toSnapshot(stored: StoredReviewsSnapshot, language: ReviewLanguage): GoogleReviewsSnapshot {
  return {
    lastUpdated: stored.fetchedAt,
    source: stored.source,
    language,
    overallRating: stored.overallRating,
    totalReviewsCount: stored.totalReviewsCount,
    directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
    reviews: stored.reviewsByLanguage[language] ?? [],
  };
}

async function liveWindowSnapshot(now: number): Promise<StoredReviewsSnapshot | null> {
  const key = configuredPlacesKey();
  if (!key) return null;
  const windowId = snapshotWindowId(new Date(now));
  if (liveWindow?.windowId === windowId && liveWindow.sealed) return liveWindow.snapshot;
  if (liveRetryAfterMs > now) return liveWindow?.snapshot ?? null;
  if (liveWindow) {
    liveRetryAfterMs = now + LIVE_INFLIGHT_COOLDOWN_MS;
  }
  const translationKey = configuredTranslationKey();
  try {
    const snapshot = await fetchNewestGoogleReviews({ key, translationKey, now: new Date(now) });
    const sealed = !translationKey || snapshot.translationsComplete !== false;
    liveRetryAfterMs = sealed ? 0 : now + LIVE_ERROR_RETRY_BACKOFF_MS;
    liveWindow = {
      windowId,
      sealed,
      snapshot: { ...snapshot, source: `${snapshot.source} (${windowId} Israel window)` },
    };
    return liveWindow.snapshot;
  } catch (error: unknown) {
    liveRetryAfterMs = now + LIVE_ERROR_RETRY_BACKOFF_MS;
    const detail =
      error instanceof GoogleReviewsSourceError
        ? error.message
        : error instanceof Error
          ? error.name
          : 'unknown';
    console.warn('Google reviews window read failed; serving the previous window if any', detail);
    return liveWindow?.snapshot ?? null;
  }
}

/**
 * Serves the cached newest-first Google reviews in the page language. Only with no Places key,
 * or when Google refuses the very first read, does it report zeros and no reviews, and the
 * browser then shows its labelled last-known rating instead. Never throws.
 */
export async function getCachedGoogleReviews(language: ReviewLanguage = 'en'): Promise<GoogleReviewsSnapshot> {
  const now = Date.now();
  const live = await liveWindowSnapshot(now);
  if (live) return toSnapshot(live, language);
  if (!configuredPlacesKey()) {
    return unavailableSnapshot(
      now,
      language,
      'GOOGLE_PLACES_API_KEY is not configured; no review data is served.'
    );
  }
  return unavailableSnapshot(
    now,
    language,
    'Google refused the reviews read for this window; no review data is served until the next window.'
  );
}

/** Test seam. Clears the in-process reviews window cache between unit tests. */
export function resetGoogleReviewsCacheForTests(): void {
  liveWindow = null;
  liveRetryAfterMs = 0;
}
