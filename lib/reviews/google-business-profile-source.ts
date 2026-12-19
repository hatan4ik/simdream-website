import 'server-only';

import { AUTH_READ_TIMEOUT_MS, cancelResponseBody, UPSTREAM_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import {
  GOOGLE_AUTHOR_PHOTO_HOSTS,
  GoogleReviewsSourceError,
  isPlaceholderEnvValue,
  safeHttpsUrl,
  type FetchLike,
  type WrittenGoogleReview,
} from './google-reviews-source';

/**
 * Official Google Business Profile API (v4) paginated reviews reader.
 *
 * Unlike Google Places API (which caps every location at 5 reviews with no pagination), the
 * verified business owner's Google Business Profile API (`accounts.locations.reviews.list`)
 * returns every review in reverse chronological order (`orderBy=updateTime desc`, up to 50 per
 * page) with `nextPageToken` pagination.
 *
 * Access tokens are cached in a plain-value per-isolate record (zero cross-request Promise
 * sharing for Cloudflare Workers `workerd` safety) with a 60-second expiry margin and a single
 * automatic 401 refresh retry.
 */
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_GBP_REVIEWS_BASE_URL = 'https://mybusiness.googleapis.com/v4';
const GBP_REVIEWS_PAGE_SIZE = 50;

const TOKEN_REFRESH_MARGIN_MS = 60_000;
const RESOURCE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export interface GoogleBusinessProfileConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  accountId: string;
  locationId: string;
}

interface GoogleOAuthTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface BusinessProfileReviewer {
  displayName?: string;
  profilePhotoUrl?: string;
  isAnonymous?: boolean;
}

interface BusinessProfileReview {
  reviewId?: string;
  name?: string;
  reviewer?: BusinessProfileReviewer;
  starRating?: 'STAR_RATING_UNSPECIFIED' | 'ONE' | 'TWO' | 'THREE' | 'FOUR' | 'FIVE' | string;
  comment?: string;
  createTime?: string;
  updateTime?: string;
}

interface BusinessProfileReviewsResponse {
  reviews?: BusinessProfileReview[];
  averageRating?: number;
  totalReviewCount?: number;
  nextPageToken?: string;
  error?: { code?: number; status?: string; message?: string };
}

interface BusinessProfileReviewsPage {
  overallRating: number;
  totalReviewsCount: number;
  written: WrittenGoogleReview[];
  nextPageToken: string | null;
}

let cachedToken: { token: string; expiresAtMs: number; scopeKey: string } | null = null;

function normalizeResourceSegment(raw: string | undefined, prefix: string): string | null {
  if (isPlaceholderEnvValue(raw)) return null;
  const trimmed = raw!.trim();
  const stripped = trimmed.startsWith(prefix) ? trimmed.slice(prefix.length) : trimmed;
  return RESOURCE_ID_PATTERN.test(stripped) ? stripped : null;
}

/** Reads and validates the five server-only Google Business Profile env vars, or returns null when not configured. */
export function configuredBusinessProfileConfig(): GoogleBusinessProfileConfig | null {
  const clientId = process.env.GOOGLE_BUSINESS_PROFILE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GOOGLE_BUSINESS_PROFILE_REFRESH_TOKEN?.trim();
  const accountId = normalizeResourceSegment(process.env.GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID, 'accounts/');
  const locationId = normalizeResourceSegment(process.env.GOOGLE_BUSINESS_PROFILE_LOCATION_ID, 'locations/');
  if (
    !clientId ||
    !clientSecret ||
    !refreshToken ||
    !accountId ||
    !locationId ||
    isPlaceholderEnvValue(clientId) ||
    isPlaceholderEnvValue(clientSecret) ||
    isPlaceholderEnvValue(refreshToken)
  ) {
    return null;
  }
  return { clientId, clientSecret, refreshToken, accountId, locationId };
}

function tokenScopeKey(config: GoogleBusinessProfileConfig): string {
  return `${config.clientId}:${config.accountId}:${config.locationId}`;
}

async function mintBusinessProfileAccessToken(
  config: GoogleBusinessProfileConfig,
  fetchImpl: FetchLike,
  nowMs: number,
  forceRefresh = false,
  timeoutMs?: number
): Promise<string> {
  const scopeKey = tokenScopeKey(config);
  if (!forceRefresh && cachedToken && cachedToken.scopeKey === scopeKey && cachedToken.expiresAtMs - TOKEN_REFRESH_MARGIN_MS > nowMs) {
    return cachedToken.token;
  }

  const effectiveAuthTimeoutMs =
    timeoutMs !== undefined ? Math.max(1, Math.min(AUTH_READ_TIMEOUT_MS, Math.floor(timeoutMs))) : AUTH_READ_TIMEOUT_MS;

  let response: Response;
  try {
    const body = new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
      grant_type: 'refresh_token',
    });
    response = await fetchImpl(GOOGLE_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      cache: 'no-store',
      signal: AbortSignal.timeout(effectiveAuthTimeoutMs),
    });
  } catch {
    throw new GoogleReviewsSourceError('Google Business Profile OAuth token request failed.');
  }

  const payload = (await response.json().catch(() => ({}))) as GoogleOAuthTokenResponse;
  if (!response.ok || typeof payload.access_token !== 'string' || !payload.access_token.trim()) {
    const code = typeof payload.error === 'string' && payload.error ? ` ${payload.error}` : '';
    throw new GoogleReviewsSourceError(`Google Business Profile OAuth returned ${response.status}${code}.`);
  }

  const expiresInSec = typeof payload.expires_in === 'number' && Number.isFinite(payload.expires_in) && payload.expires_in > 0
    ? payload.expires_in
    : 3600;
  const token = payload.access_token.trim();
  cachedToken = { token, expiresAtMs: nowMs + expiresInSec * 1000, scopeKey };
  return token;
}

const STAR_RATING_MAP: Record<string, number> = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
};

/**
 * Extracts the reviewer's clean original text from a Google Business Profile `comment` string.
 * GBP sometimes concatenates an English auto-translation and an `(Original)` block:
 * - `(Translated by Google) <en>\n\n(Original)\n<original>`
 * - `<en>\n\n(Original)\n<original>`
 * - `<original>\n\n(Translated by Google)\n<en>`
 */
export function parseBusinessProfileComment(raw: string | undefined): string {
  if (!raw) return '';
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';

  const originalMarker = /\n*\(Original\)\s*/i;
  const originalMatch = originalMarker.exec(normalized);
  if (originalMatch) {
    const afterOriginal = normalized.slice(originalMatch.index + originalMatch[0].length).trim();
    if (afterOriginal) return afterOriginal;
  }

  const translatedMarker = /\n*\(Translated by Google\)\s*/i;
  const translatedMatch = translatedMarker.exec(normalized);
  if (translatedMatch) {
    const beforeTranslated = normalized.slice(0, translatedMatch.index).trim();
    if (beforeTranslated) return beforeTranslated;
    const afterTranslated = normalized.slice(translatedMatch.index + translatedMatch[0].length).trim();
    if (afterTranslated) return afterTranslated;
  }

  return normalized;
}

function stableGbpReviewId(review: BusinessProfileReview, publishedAt: string): string {
  const rawId = review.reviewId?.trim() || review.name?.split('/').pop()?.trim();
  if (rawId && /^[A-Za-z0-9_-]{1,128}$/.test(rawId)) {
    return `gbp-${rawId}`;
  }
  let hash = 5381;
  const basis = `${review.reviewer?.displayName ?? ''}:${publishedAt}:${(review.comment ?? '').slice(0, 64)}`;
  for (const char of basis) hash = ((hash * 33) ^ char.charCodeAt(0)) >>> 0;
  return `gbp-${hash.toString(36)}`;
}

function normalizeIsoTimestamp(value: string | undefined): string {
  if (!value) return '';
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : '';
}

function businessProfileReviewsUrl(config: GoogleBusinessProfileConfig, pageToken?: string | null): string {
  const url = new URL(
    `${GOOGLE_GBP_REVIEWS_BASE_URL}/accounts/${encodeURIComponent(config.accountId)}/locations/${encodeURIComponent(config.locationId)}/reviews`
  );
  url.searchParams.set('pageSize', String(GBP_REVIEWS_PAGE_SIZE));
  url.searchParams.set('orderBy', 'updateTime desc');
  if (pageToken) url.searchParams.set('pageToken', pageToken);
  return url.toString();
}

async function readBusinessProfilePageRaw(
  config: GoogleBusinessProfileConfig,
  pageToken: string | null,
  fetchImpl: FetchLike,
  nowMs: number,
  timeoutMs?: number
): Promise<BusinessProfileReviewsResponse> {
  const url = businessProfileReviewsUrl(config, pageToken);
  const effectiveTimeoutMs =
    timeoutMs !== undefined ? Math.max(1, Math.min(UPSTREAM_READ_TIMEOUT_MS, Math.floor(timeoutMs))) : UPSTREAM_READ_TIMEOUT_MS;
  let token = await mintBusinessProfileAccessToken(config, fetchImpl, nowMs, false, effectiveTimeoutMs);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response: Response;
    try {
      response = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(effectiveTimeoutMs),
      });
    } catch {
      throw new GoogleReviewsSourceError('Google Business Profile reviews request failed.');
    }

    if (response.status === 401 && attempt === 0) {
      await cancelResponseBody(response);
      cachedToken = null;
      token = await mintBusinessProfileAccessToken(config, fetchImpl, nowMs, true, effectiveTimeoutMs);
      continue;
    }

    let payload: BusinessProfileReviewsResponse;
    try {
      payload = (await response.json()) as BusinessProfileReviewsResponse;
    } catch {
      throw new GoogleReviewsSourceError(
        response.ok
          ? 'Google Business Profile returned an unreadable payload.'
          : `Google Business Profile returned ${response.status}.`
      );
    }

    if (!response.ok) {
      const status = payload.error?.status ? ` ${payload.error.status}` : '';
      const message = payload.error?.message ? `: ${payload.error.message}` : '';
      throw new GoogleReviewsSourceError(`Google Business Profile returned ${response.status}${status}${message}.`);
    }
    return payload;
  }

  throw new GoogleReviewsSourceError('Google Business Profile returned 401 after token refresh.');
}

/**
 * Fetches one page (up to 50 reviews, newest first) from Google Business Profile API v4.
 * Star-only reviews (empty comment) are dropped from `written` while aggregate totals stay exact.
 */
export async function fetchBusinessProfileReviewsPage({
  config,
  pageToken = null,
  fetchImpl = fetch,
  now = new Date(),
  timeoutMs,
}: {
  config: GoogleBusinessProfileConfig;
  pageToken?: string | null;
  fetchImpl?: FetchLike;
  now?: Date;
  timeoutMs?: number;
}): Promise<BusinessProfileReviewsPage> {
  const payload = await readBusinessProfilePageRaw(config, pageToken, fetchImpl, now.getTime(), timeoutMs);

  const written: WrittenGoogleReview[] = (payload.reviews ?? [])
    .map((review): WrittenGoogleReview | null => {
      const text = parseBusinessProfileComment(review.comment);
      if (!text) return null;
      const author = review.reviewer?.isAnonymous
        ? 'Google user'
        : review.reviewer?.displayName?.trim() || 'Google user';
      const publishedAt = normalizeIsoTimestamp(review.updateTime) || normalizeIsoTimestamp(review.createTime);
      const rating = STAR_RATING_MAP[review.starRating ?? ''] ?? 0;
      return {
        id: stableGbpReviewId(review, publishedAt),
        author,
        authorUrl: null,
        authorPhotoUrl: safeHttpsUrl(review.reviewer?.profilePhotoUrl, GOOGLE_AUTHOR_PHOTO_HOSTS),
        rating,
        relativeTime: '',
        publishedAt,
        text,
        language: null,
      };
    })
    .filter((review): review is WrittenGoogleReview => review !== null);

  const nextPageToken = typeof payload.nextPageToken === 'string' && payload.nextPageToken.trim()
    ? payload.nextPageToken.trim()
    : null;

  return {
    overallRating: typeof payload.averageRating === 'number' && Number.isFinite(payload.averageRating) ? payload.averageRating : 0,
    totalReviewsCount:
      typeof payload.totalReviewCount === 'number' && Number.isFinite(payload.totalReviewCount) ? payload.totalReviewCount : 0,
    written,
    nextPageToken,
  };
}

/** Test seam. Clears the in-process Google Business Profile OAuth token cache. */
export function resetBusinessProfileAuthForTests(): void {
  cachedToken = null;
}
