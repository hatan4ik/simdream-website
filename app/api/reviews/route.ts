import { NextResponse } from 'next/server';
import { getCachedGoogleReviews, parseReviewsPage } from '@/lib/reviews/google-reviews-cache';
import { isReviewLanguage } from '@/lib/reviews/review-language';
import { shouldUseSharedRateLimit } from '@/lib/security/client-address';
import { consumeRateLimit, rateLimitClientAddress, rateLimitHeaders } from '@/lib/security/rate-limit';

export const revalidate = 60; // Shared freshness: the data refreshes twice a day (06:00 and 17:00 Israel time).

/**
 * `?language=` selects the language Google translated the review texts into; it is part of the URL,
 * not a header, so the shared cache keeps one entry per language. `lang` is kept as a legacy alias.
 * `?page=` (1-based, bounded) paginates full Google Business Profile reviews when configured.
 * `getCachedGoogleReviews` reads Google at most once per isolate per 06:00/17:00 Israel window.
 */
export async function GET(request: Request) {
  const client = rateLimitClientAddress(request);
  const rate = await consumeRateLimit({
    scope: 'reviews-ip',
    subject: client,
    limit: shouldUseSharedRateLimit(client) ? 300 : 60,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many reviews requests. Please wait and try again.' },
      { status: 429, headers: rateLimitHeaders(rate) }
    );
  }

  const { searchParams } = new URL(request.url);
  const requested = searchParams.get('language') ?? searchParams.get('lang');
  const language = isReviewLanguage(requested) ? requested : 'en';
  const page = parseReviewsPage(searchParams.get('page'));
  const data = await getCachedGoogleReviews(language, page);
  const { translationsComplete, ...publicSnapshot } = data;
  const cacheControl =
    data.reviews.length === 0 || translationsComplete === false
      ? 'no-store'
      : data.totalReviewsCount > 0
        ? 'public, s-maxage=1800, stale-while-revalidate=3600'
        : 'public, s-maxage=60, stale-while-revalidate=30';
  return NextResponse.json(publicSnapshot, {
    headers: {
      'Cache-Control': cacheControl,
    },
  });
}
