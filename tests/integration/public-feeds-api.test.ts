import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { expectContract, reviewsSnapshot } from './contracts';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// GET /api/blog (multilingual blog catalog feed)
// ---------------------------------------------------------------------------

describe('GET /api/blog (multilingual blog catalog feed)', () => {
  it('serves the default Hebrew blog posts with public cache headers', async () => {
    const app = await loadApp({ reuseModules: true });
    const { GET } = await app.routes.blog();

    const response = await GET(apiRequest('/api/blog'));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('public');

    const body = (await readJson(response)).body as {
      posts: Array<{ id: string; title: string; slug: string; language: string }>;
      language: string;
      count: number;
    };

    expect(body.language).toBe('he');
    expect(body.count).toBeGreaterThan(0);
    expect(body.posts.length).toBe(body.count);
    expect(body.posts[0]?.slug).toBeTruthy();
    expect(body.posts[0]?.title).toBeTruthy();
  });

  it.each(['en', 'ru', 'fr', 'es', 'ar'] as const)(
    'accepts query parameter ?lang=%s and answers with matching language',
    async (lang) => {
      const app = await loadApp({ reuseModules: true });
      const { GET } = await app.routes.blog();

      const response = await GET(apiRequest(`/api/blog?lang=${lang}`));
      expect(response.status).toBe(200);

      const body = (await readJson(response)).body as {
        posts: Array<{ id: string; title: string; slug: string; language: string }>;
        language: string;
        count: number;
      };

      expect(body.language).toBe(lang);
      expect(body.count).toBeGreaterThan(0);
    }
  );

  it('falls back cleanly to default language on an unsupported language parameter', async () => {
    const app = await loadApp({ reuseModules: true });
    const { GET } = await app.routes.blog();

    const response = await GET(apiRequest('/api/blog?lang=unsupported_locale_123'));
    expect(response.status).toBe(200);

    const body = (await readJson(response)).body as {
      language: string;
      count: number;
    };

    expect(body.language).toBe('he');
    expect(body.count).toBeGreaterThan(0);
  });

  it('answers 503 with a generic no-store error when underlying blog resolution throws', async () => {
    const app = await loadApp({ reuseModules: true });
    const route = await app.routes.blog();

    // Simulate invalid request object causing an exception
    const response = await route.GET({} as Request);
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');

    const body = (await readJson(response)).body as { error: string; posts: unknown[] };
    expect(body.error).toBe('Blog articles are temporarily unavailable.');
    expect(body.error).not.toContain('Invalid URL');
    expect(body.posts).toEqual([]);
  });

  it('answers Cache-Control: no-store for ?language=en when serving degraded Hebrew fallback', async () => {
    const app = await loadApp({ reuseModules: true });
    const { GET } = await app.routes.blog();
    const res = await GET(new Request('https://simdream.co.il/api/blog?language=en'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});

// ---------------------------------------------------------------------------
// GET /api/reviews
// ---------------------------------------------------------------------------

describe('GET /api/reviews', () => {
  it('returns Cache-Control: no-store when reviews are empty (zeros without a Places key)', async () => {
    const app = await loadApp({ reuseModules: true });
    const { GET } = await app.routes.reviews();

    const response = await readJson(await GET(apiRequest('/api/reviews')));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const snapshot = expectContract(reviewsSnapshot, response.body);
    expect(snapshot).toMatchObject({ language: 'en', overallRating: 0, totalReviewsCount: 0, reviews: [] });
  });

  it('never pins empty pagination pages in the CDN even when totalReviewsCount > 0, and caches populated pages', async () => {
    const app = await loadApp({ reuseModules: true });
    const reviewsCache = await import('@/lib/reviews/google-reviews-cache');
    const baseSnapshot = {
      lastUpdated: '2026-11-09T09:00:00.000Z',
      source: 'Google Business Profile API',
      language: 'en' as const,
      overallRating: 5,
      totalReviewsCount: 455,
      directReviewsUrl: 'https://g.page/r/simdream/review',
      hasMore: false,
      nextPage: null,
    };
    vi.spyOn(reviewsCache, 'getCachedGoogleReviews')
      .mockResolvedValueOnce({ ...baseSnapshot, reviews: [] })
      .mockResolvedValueOnce({
        ...baseSnapshot,
        reviews: [
          {
            id: 'gbp-1',
            author: 'Dana',
            authorUrl: null,
            authorPhotoUrl: null,
            rating: 5,
            quote: 'Authentic Boeing 737 cockpit.',
            relativeTime: 'today',
            publishedAt: '2026-11-09T08:00:00.000Z',
            language: 'en' as const,
            original: null,
            characterCount: 29,
          },
        ],
      });

    const { GET } = await app.routes.reviews();

    const emptyPage = await readJson(await GET(apiRequest('/api/reviews?language=en&page=2')));
    expect(emptyPage.status).toBe(200);
    expect(emptyPage.headers.get('cache-control')).toBe('no-store');

    const populated = await readJson(await GET(apiRequest('/api/reviews?language=en&page=1')));
    expect(populated.status).toBe(200);
    expect(populated.headers.get('cache-control')).toBe('public, s-maxage=1800, stale-while-revalidate=3600');
  });

  it('returns Cache-Control: no-store when translationsComplete is false and omits the internal flag from JSON', async () => {
    const app = await loadApp({ reuseModules: true });
    const reviewsCache = await import('@/lib/reviews/google-reviews-cache');
    vi.spyOn(reviewsCache, 'getCachedGoogleReviews').mockResolvedValueOnce({
      lastUpdated: '2026-11-09T09:00:00.000Z',
      source: 'Google Business Profile API; originals only, Cloud Translation unavailable',
      language: 'en' as const,
      overallRating: 5,
      totalReviewsCount: 455,
      directReviewsUrl: 'https://g.page/r/simdream/review',
      hasMore: false,
      nextPage: null,
      translationsComplete: false,
      reviews: [
        {
          id: 'gbp-1',
          author: 'Dana',
          authorUrl: null,
          authorPhotoUrl: null,
          rating: 5,
          quote: 'חוויה מדהימה!',
          relativeTime: 'today',
          publishedAt: '2026-11-09T08:00:00.000Z',
          language: 'he' as const,
          original: null,
          characterCount: 13,
        },
      ],
    });

    const { GET } = await app.routes.reviews();

    const response = await readJson(await GET(apiRequest('/api/reviews?language=en&page=1')));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expectContract(reviewsSnapshot, response.body);
  });

  it('normalizes the language query parameter and defaults unknown values to English', async () => {
    const app = await loadApp({ reuseModules: true });
    const { GET } = await app.routes.reviews();

    const hebrew = await readJson(await GET(apiRequest('/api/reviews?language=he')));
    const fallback = await readJson(await GET(apiRequest('/api/reviews?language=zz')));

    expect(expectContract(reviewsSnapshot, hebrew.body).language).toBe('he');
    expect(expectContract(reviewsSnapshot, fallback.body).language).toBe('en');
  });

  it('accepts optional pagination query parameters safely and defaults invalid pages to 1', async () => {
    const app = await loadApp({ reuseModules: true });
    const { GET } = await app.routes.reviews();

    for (const query of ['?language=he&page=2', '?language=en&page=0', '?language=en&page=abc']) {
      const response = await readJson(await GET(apiRequest(`/api/reviews${query}`)));
      expect(response.status).toBe(200);
      const snapshot = expectContract(reviewsSnapshot, response.body);
      expect(snapshot.hasMore).toBe(false);
      expect(snapshot.nextPage).toBeNull();
    }
  });

  it('rate limits bursts per IP with 429, Retry-After, and Cache-Control: no-store', async () => {
    const app = await loadApp({ reuseModules: true });
    const { GET } = await app.routes.reviews();
    const ip = { 'x-forwarded-for': '203.0.113.77' };

    for (let i = 0; i < 60; i += 1) {
      expect((await GET(apiRequest('/api/reviews', { headers: ip }))).status).toBe(200);
    }
    const throttled = await readJson(await GET(apiRequest('/api/reviews', { headers: ip })));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('no-store');
    expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});
