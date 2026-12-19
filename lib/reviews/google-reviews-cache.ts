import 'server-only';

import { createTtlCache, type TtlCache } from '@/lib/cache/ttl-cache';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { AVAILABILITY_TOTAL_TIMEOUT_MS, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  configuredBusinessProfileConfig,
  fetchBusinessProfileReviewsPage,
  resetBusinessProfileAuthForTests,
  type GoogleBusinessProfileConfig,
} from './google-business-profile-source';
import {
  buildLocalizedReviews,
  configuredPlacesKey,
  configuredTranslationKey,
  fetchNewestGoogleReviews,
  GoogleReviewsSourceError,
  translateWrittenReviewsForLanguage,
  type GoogleReview,
  type StoredReviewsSnapshot,
  type WrittenGoogleReview,
} from './google-reviews-source';
import type { ReviewLanguage } from './review-language';
import { snapshotWindowId } from './snapshot-window';

export type { GoogleReview, StoredReviewsSnapshot } from './google-reviews-source';

/**
 * `GET /api/reviews` reads Google at most once per process per 06:00/17:00 Israel window
 * (`snapshotWindowId()`), serving cached translations until the next boundary and guarding
 * boundary refreshes with a short cooldown so concurrent visitors serve the previous window
 * without sharing cross-request Promises (prohibited in Cloudflare `workerd`).
 *
 * When Google Business Profile OAuth credentials are configured, reviews paginate cleanly
 * (`?page=1..25`, 50 GBP reviews per page) with lazy per-(page, language) Cloud Translation
 * caching so visitors can scroll through every review without timing out cold workers.
 * Otherwise it falls back to legacy Place Details (`GOOGLE_PLACES_API_KEY`, newest 5 reviews).
 * shortcut: per-isolate window cache, upgrade to Wix Data/KV if multi-isolate quota matters.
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
  /** True when another page of older reviews can be requested via `?page=<nextPage>`. */
  hasMore: boolean;
  /** Next 1-based page number to request, or null when all available reviews have been served. */
  nextPage: number | null;
  /** False when Cloud Translation was configured but failed or was skipped due to in-flight cooldown. */
  translationsComplete?: boolean;
}

/** Upper bound on paginated GBP pages per window (25 × 50 = 1,250 reviews). */
export const MAX_REVIEWS_PAGES = 25;
/** LRU cap on cached `(language:page)` translations per GBP window. */
export const MAX_TRANSLATED_GBP_PAGES = 28;

/** Cooldown after a live Google API or Translation error so outages do not hammer Google on every visitor request. */
const LIVE_ERROR_RETRY_BACKOFF_MS = 5 * 60_000;
/** Short stampede guard while a boundary refresh is in progress (serves previous window to concurrent callers). */
const LIVE_INFLIGHT_COOLDOWN_MS = 15_000;
/** Skip at most 3 consecutive star-only GBP pages when assembling one logical page of written reviews. */
const MAX_EMPTY_GBP_SKIPS = 3;
/** Advance at most 2 uncached GBP pages per request so deep `?page=N` cold starts never stall a Worker. */
const MAX_UNCACHED_GBP_PAGES_PER_REQUEST = 2;

interface RawGbpPage {
  written: WrittenGoogleReview[];
  nextPageToken: string | null;
}

interface TranslatedGbpPage {
  reviews: GoogleReview[];
  translationsComplete: boolean;
  translationFailure: string | null;
  retryAfterMs: number;
}

interface GbpWindowState {
  windowId: string;
  fetchedAt: string;
  overallRating: number;
  totalReviewsCount: number;
  rawPages: RawGbpPage[];
  exhausted: boolean;
  translatedPages: TtlCache<string, TranslatedGbpPage>;
  translationCooldownUntilMs: Map<string, number>;
}

let liveWindow: { windowId: string; sealed: boolean; snapshot: StoredReviewsSnapshot } | null = null;
let liveRetryAfterMs = 0;

let gbpWindow: GbpWindowState | null = null;
let gbpRetryAfterMs = 0;

/** Parses an optional `?page=` query parameter into a bounded 1-based page number. */
export function parseReviewsPage(raw: string | null | undefined): number {
  if (!raw || !/^\d{1,3}$/.test(raw.trim())) return 1;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, MAX_REVIEWS_PAGES);
}

function unavailableSnapshot(now: number, language: ReviewLanguage, reason: string): GoogleReviewsSnapshot {
  return {
    lastUpdated: new Date(now).toISOString(),
    source: reason,
    language,
    overallRating: 0,
    totalReviewsCount: 0,
    directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
    reviews: [],
    hasMore: false,
    nextPage: null,
  };
}

function toPlacesSnapshot(stored: StoredReviewsSnapshot, language: ReviewLanguage, page: number): GoogleReviewsSnapshot {
  return {
    lastUpdated: stored.fetchedAt,
    source: stored.source,
    language,
    overallRating: stored.overallRating,
    totalReviewsCount: stored.totalReviewsCount,
    directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
    reviews: page === 1 ? (stored.reviewsByLanguage[language] ?? []) : [],
    hasMore: false,
    nextPage: null,
    translationsComplete: stored.translationsComplete !== false,
  };
}

function errorDetail(error: unknown): string {
  if (error instanceof GoogleReviewsSourceError) return error.message;
  return error instanceof Error ? error.name : 'unknown';
}

async function fetchNextNonEmptyGbpPage(
  config: GoogleBusinessProfileConfig,
  startToken: string | null,
  nowMs: number,
  deadlineMs: number
): Promise<{ overallRating: number; totalReviewsCount: number; page: RawGbpPage } | null> {
  let token = startToken;
  let overallRating = 0;
  let totalReviewsCount = 0;
  for (let skip = 0; skip <= MAX_EMPTY_GBP_SKIPS; skip += 1) {
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) return null;
    const fetched = await fetchBusinessProfileReviewsPage({
      config,
      pageToken: token,
      now: new Date(nowMs),
      timeoutMs: Math.min(UPSTREAM_READ_TIMEOUT_MS, Math.max(1, remainingMs)),
    });
    if (fetched.overallRating > 0) overallRating = fetched.overallRating;
    if (fetched.totalReviewsCount > 0) totalReviewsCount = fetched.totalReviewsCount;
    token = fetched.nextPageToken;
    if (fetched.written.length > 0 || !token) {
      return { overallRating, totalReviewsCount, page: { written: fetched.written, nextPageToken: token } };
    }
  }
  return { overallRating, totalReviewsCount, page: { written: [], nextPageToken: token } };
}

async function ensureGbpPage(
  config: GoogleBusinessProfileConfig,
  windowId: string,
  targetPage: number,
  nowMs: number
): Promise<GbpWindowState | null> {
  // Keep advancing an active GBP window across a 06:00/17:00 rollover until page=1 opens the new window.
  const reuseWindow = Boolean(gbpWindow && (gbpWindow.windowId === windowId || targetPage > 1));
  if (reuseWindow && gbpWindow) {
    if (targetPage <= gbpWindow.rawPages.length || gbpWindow.exhausted || gbpRetryAfterMs > nowMs) return gbpWindow;
  } else if (gbpRetryAfterMs > nowMs) {
    return gbpWindow;
  }
  // Guard cold starts, boundary refreshes, and same-window pagination against concurrent stampedes.
  gbpRetryAfterMs = nowMs + LIVE_INFLIGHT_COOLDOWN_MS;

  const deadlineMs = Date.now() + AVAILABILITY_TOTAL_TIMEOUT_MS;
  const working: GbpWindowState = reuseWindow && gbpWindow
    ? gbpWindow
    : {
        windowId,
        fetchedAt: new Date(nowMs).toISOString(),
        overallRating: 0,
        totalReviewsCount: 0,
        rawPages: [],
        exhausted: false,
        translatedPages: createTtlCache<string, TranslatedGbpPage>({ maxEntries: MAX_TRANSLATED_GBP_PAGES, ttlMs: Infinity }),
        translationCooldownUntilMs: new Map(),
      };

  try {
    // Walk at most MAX_UNCACHED_GBP_PAGES_PER_REQUEST uncached pages per request so a cold
    // Cloudflare isolate stays within budget and never locks out the window for 5m on partial progress.
    const boundedTarget = Math.min(targetPage, MAX_REVIEWS_PAGES);
    let fetchedThisRequest = 0;
    while (working.rawPages.length < boundedTarget && !working.exhausted) {
      if (fetchedThisRequest >= MAX_UNCACHED_GBP_PAGES_PER_REQUEST) break;
      const nextIndex = working.rawPages.length;
      const prevToken = nextIndex === 0 ? null : working.rawPages[nextIndex - 1]?.nextPageToken ?? null;
      if (nextIndex > 0 && !prevToken) {
        working.exhausted = true;
        break;
      }
      const result = await fetchNextNonEmptyGbpPage(config, prevToken, nowMs, deadlineMs);
      if (!result) {
        if (working.rawPages.length > 0) break;
        throw new GoogleReviewsSourceError('Google Business Profile pagination exceeded time budget.');
      }
      if (result.overallRating > 0) working.overallRating = result.overallRating;
      if (result.totalReviewsCount > 0) working.totalReviewsCount = result.totalReviewsCount;
      working.rawPages[nextIndex] = result.page;
      fetchedThisRequest += 1;
      if (!result.page.nextPageToken || working.rawPages.length >= MAX_REVIEWS_PAGES) working.exhausted = true;
    }
    gbpWindow = working;
    gbpRetryAfterMs = 0;
    return gbpWindow;
  } catch (error: unknown) {
    if (working.rawPages.length > 0) gbpWindow = working;
    gbpRetryAfterMs = nowMs + LIVE_ERROR_RETRY_BACKOFF_MS;
    console.warn('Google Business Profile reviews read failed; serving previous window if any', errorDetail(error));
    return working.rawPages.length > 0 ? working : gbpWindow;
  }
}

function emptyGbpSnapshot(
  lastUpdated: string,
  windowId: string,
  language: ReviewLanguage,
  totalReviewsCount = 0
): GoogleReviewsSnapshot {
  return {
    lastUpdated,
    source: `Google Business Profile API (${windowId} Israel window)`,
    language,
    overallRating: 0,
    totalReviewsCount,
    directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
    reviews: [],
    hasMore: false,
    nextPage: null,
  };
}

async function resolveGbpSnapshot(
  config: GoogleBusinessProfileConfig,
  language: ReviewLanguage,
  page: number,
  nowMs: number
): Promise<GoogleReviewsSnapshot | null> {
  const windowId = snapshotWindowId(new Date(nowMs));
  const state = await ensureGbpPage(config, windowId, page, nowMs);
  if (!state || state.rawPages.length === 0) {
    return page > 1 ? emptyGbpSnapshot(new Date(nowMs).toISOString(), windowId, language) : null;
  }

  const rawPage = state.rawPages[page - 1];
  if (!rawPage) {
    const canAdvance =
      !state.exhausted &&
      gbpRetryAfterMs <= nowMs &&
      state.rawPages.length > 0 &&
      state.rawPages.length < MAX_REVIEWS_PAGES &&
      Boolean(state.rawPages[state.rawPages.length - 1]?.nextPageToken);
    return {
      ...emptyGbpSnapshot(state.fetchedAt, state.windowId, language, state.totalReviewsCount),
      ...(canAdvance ? { overallRating: state.overallRating, hasMore: true, nextPage: state.rawPages.length + 1 } : {}),
    };
  }
  const hasMore = page < MAX_REVIEWS_PAGES && (page < state.rawPages.length || rawPage.nextPageToken !== null);
  const nextPage = hasMore ? page + 1 : null;

  const cacheKey = `${language}:${page}`;
  let entry = state.translatedPages.get(cacheKey);
  if (entry && (entry.translationsComplete || entry.retryAfterMs > nowMs)) {
    state.translatedPages.set(cacheKey, entry);
  } else {
    const translationKey = configuredTranslationKey();
    const cooldownUntil = state.translationCooldownUntilMs.get(cacheKey) ?? 0;
    if (translationKey && cooldownUntil > nowMs) {
      entry = entry ?? {
        reviews: buildLocalizedReviews(rawPage.written, language, new Map()),
        translationsComplete: false,
        translationFailure: 'Cloud Translation refresh in progress.',
        retryAfterMs: cooldownUntil,
      };
    } else {
      if (translationKey) {
        state.translationCooldownUntilMs.set(cacheKey, nowMs + LIVE_INFLIGHT_COOLDOWN_MS);
      }
      const translated = await translateWrittenReviewsForLanguage({
        written: rawPage.written,
        language,
        translationKey,
      });
      entry = {
        reviews: translated.reviews,
        translationsComplete: !translationKey || translated.translationsComplete,
        translationFailure: translated.translationFailure,
        retryAfterMs: translated.translationsComplete ? 0 : nowMs + LIVE_ERROR_RETRY_BACKOFF_MS,
      };
      state.translatedPages.set(cacheKey, entry);
      state.translationCooldownUntilMs.delete(cacheKey);
    }
  }

  const translationNote = configuredTranslationKey()
    ? entry.translationFailure
      ? '; originals only, Cloud Translation unavailable'
      : '; translations by Google Cloud Translation'
    : '';

  return {
    lastUpdated: state.fetchedAt,
    source: `Google Business Profile API (Location: ${config.locationId})${translationNote} (${state.windowId} Israel window)`,
    language,
    overallRating: state.overallRating,
    totalReviewsCount: state.totalReviewsCount,
    directReviewsUrl: FACILITY_INFO.googleReviewsDirectUrl,
    reviews: entry.reviews,
    hasMore,
    nextPage,
    translationsComplete: entry.translationsComplete,
  };
}

async function livePlacesWindowSnapshot(now: number): Promise<StoredReviewsSnapshot | null> {
  const key = configuredPlacesKey();
  if (!key) return null;
  const windowId = snapshotWindowId(new Date(now));
  if (liveWindow?.windowId === windowId && liveWindow.sealed) return liveWindow.snapshot;
  if (liveRetryAfterMs > now) return liveWindow?.snapshot ?? null;
  liveRetryAfterMs = now + LIVE_INFLIGHT_COOLDOWN_MS;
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
    console.warn('Google reviews window read failed; serving the previous window if any', errorDetail(error));
    return liveWindow?.snapshot ?? null;
  }
}

/**
 * Serves cached newest-first Google reviews in the page language. Uses Google Business Profile API
 * (full paginated reviews) when configured, falling back to legacy Place Details (newest 5) when
 * GBP is unset or unavailable on a cold start. Never throws.
 */
export async function getCachedGoogleReviews(
  language: ReviewLanguage = 'en',
  page = 1
): Promise<GoogleReviewsSnapshot> {
  const now = Date.now();
  const safePage = Number.isInteger(page) && page >= 1 ? Math.min(page, MAX_REVIEWS_PAGES) : 1;

  const gbpConfig = configuredBusinessProfileConfig();
  if (gbpConfig) {
    const gbpSnapshot = await resolveGbpSnapshot(gbpConfig, language, safePage, now);
    if (gbpSnapshot) return gbpSnapshot;
  }

  const live = await livePlacesWindowSnapshot(now);
  if (live) return toPlacesSnapshot(live, language, safePage);

  if (!gbpConfig && !configuredPlacesKey()) {
    return unavailableSnapshot(now, language, 'GOOGLE_PLACES_API_KEY is not configured; no review data is served.');
  }
  return unavailableSnapshot(now, language, 'Google refused the reviews read for this window; no review data is served until the next window.');
}

/** Test seam. Clears the in-process reviews window and GBP OAuth caches between unit tests. */
export function resetGoogleReviewsCacheForTests(): void {
  liveWindow = null;
  liveRetryAfterMs = 0;
  gbpWindow = null;
  gbpRetryAfterMs = 0;
  resetBusinessProfileAuthForTests();
}
