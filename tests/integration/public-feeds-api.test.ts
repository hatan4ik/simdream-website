import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { timeToMinutes } from '@/lib/scheduler/kantorovich-engine';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import {
  DURATION_KEYS,
  errorBody,
  expectContract,
  packageList,
  reviewsSnapshot,
  simulatorPackage,
  slotList,
  slotsWithEfficiency,
  type FlightSlotContract,
} from './contracts';

afterEach(() => {
  vi.doUnmock('@/lib/wix');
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

  it('rate limits bursts per IP (blog-read-ip: 120/1m) with 429 and Cache-Control: no-store', async () => {
    resetInMemoryRateLimitsForTests();
    const app = await loadApp({ reuseModules: true });
    const { GET } = await app.routes.blog();
    const ip = { 'x-forwarded-for': '203.0.113.88' };

    for (let i = 0; i < 120; i += 1) {
      expect((await GET(apiRequest('/api/blog', { headers: ip }))).status).toBe(200);
    }
    const throttled = await readJson(await GET(apiRequest('/api/blog', { headers: ip })));
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('cache-control')).toBe('no-store');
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

// ---------------------------------------------------------------------------
// GET /api/slots & GET /api/packages
// ---------------------------------------------------------------------------

const EMPTY_DAY = { friday: '2026-12-11', saturday: '2026-12-12', sunday: '2026-12-13' } as const;
const RESERVED_MINUTES: Record<number, number> = { 20: 45, 30: 45, 45: 60, 60: 75, 90: 105, 120: 150 };
const SLOTS_PARAMETER_ERROR = 'Use a valid YYYY-MM-DD date and supported duration.';

/** Operating window from AGENTS.md, derived independently of the scheduler. */
function operatingWindow(date: string): { open: number; close: number; weekday: number } {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { open: 9 * 60, close: 24 * 60, weekday };
}

async function slotsResponse(app: TestApp, query: string) {
  const { GET } = await app.routes.slots();
  return readJson(await GET(apiRequest(`/api/slots${query}`)));
}

async function getSlots(app: TestApp, date: string, duration: number): Promise<FlightSlotContract[]> {
  const response = await slotsResponse(app, `?date=${date}&duration=${duration}`);
  if (response.status !== 200) throw new Error(`GET /api/slots returned ${response.status}`);
  return expectContract(slotList, response.body);
}

async function packagesResponse(app: TestApp, query = '') {
  const { GET } = await app.routes.packages();
  return readJson(await GET(apiRequest(`/api/packages${query}`)));
}

describe('GET /api/slots', () => {
  it('returns contract-valid slots matching duration/buffer and defaults to 60 minutes when omitted', async () => {
    const app = await loadApp({ reuseModules: true });

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);
    expect(response.status).toBe(200);
    const slots = expectContract(slotList, response.body);
    expect(slots.some((slot) => slot.available)).toBe(true);
    for (const slot of slots) {
      expect(slot).toMatchObject({ date: EMPTY_DAY.sunday, durationMinutes: 60, totalReservedMinutes: 75 });
      expect(timeToMinutes(slot.endTime) - timeToMinutes(slot.startTime)).toBe(60);
      expect(timeToMinutes(slot.reservedEndTime) - timeToMinutes(slot.startTime)).toBe(75);
    }

    const defaulted = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}`);
    expect(defaulted.status).toBe(200);
    expect([...new Set(expectContract(slotList, defaulted.body).map((slot) => slot.durationMinutes))]).toEqual([60]);
  });

  it.each([
    { name: 'a missing date', query: '?duration=60', exactError: SLOTS_PARAMETER_ERROR },
    { name: 'an unpadded date', query: '?date=2026-12-1&duration=60', exactError: SLOTS_PARAMETER_ERROR },
    { name: 'a date with a time part', query: '?date=2026-12-13T10:00&duration=60', exactError: SLOTS_PARAMETER_ERROR },
    { name: 'an unsupported duration', query: `?date=${EMPTY_DAY.sunday}&duration=25`, exactError: SLOTS_PARAMETER_ERROR },
    { name: 'the workshop duration', query: `?date=${EMPTY_DAY.sunday}&duration=240`, exactError: SLOTS_PARAMETER_ERROR },
    { name: 'a non-numeric duration', query: `?date=${EMPTY_DAY.sunday}&duration=abc`, exactError: SLOTS_PARAMETER_ERROR },
    { name: 'a zero duration', query: `?date=${EMPTY_DAY.sunday}&duration=0`, exactError: SLOTS_PARAMETER_ERROR },
    { name: 'a calendar-invalid date (API-7)', query: '?date=2026-02-30&duration=60', exactError: undefined },
    { name: 'a corporate package', query: `?date=${EMPTY_DAY.sunday}&duration=60&packageId=pkg-corporate-crm`, exactError: undefined },
  ])('rejects $name with 400', async ({ query, exactError }) => {
    const app = await loadApp({ reuseModules: true });
    const response = await slotsResponse(app, query);

    expect(response.status).toBe(400);
    const body = expectContract(errorBody, response.body);
    if (exactError) expect(body.error).toBe(exactError);
  });

  it('adds duration availability & authority flag when includeEfficiency=true and matches per-duration slot lists', async () => {
    const app = await loadApp({ reuseModules: true });
    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60&includeEfficiency=true`);

    expect(response.status).toBe(200);
    const body = expectContract(slotsWithEfficiency, response.body);
    expect(body.wixBookingsAuthoritative).toBe(false);
    expect(body.slots).toEqual(await getSlots(app, EMPTY_DAY.sunday, 60));

    for (const key of DURATION_KEYS) {
      const open = (await getSlots(app, EMPTY_DAY.sunday, Number(key))).filter((slot) => slot.available);
      expect(body.durationAvailability[key], `duration ${key}`).toEqual({
        availableCount: open.length,
        minPriceIls: open.length ? Math.min(...open.map((slot) => slot.dynamicPriceIls)) : 0,
      });
    }
  });

  it('marks every Saturday 45-minute promo departure unavailable because the promotion runs Sun–Tue only', async () => {
    const app = await loadApp({ reuseModules: true });
    const response = await slotsResponse(app, `?date=${EMPTY_DAY.saturday}&duration=45&includeEfficiency=true`);

    const { slots, durationAvailability } = expectContract(slotsWithEfficiency, response.body);
    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) {
      expect(slot).toMatchObject({ available: false, disabledReason: 'promo_days_only', isPrimeTime: true });
    }
    expect(durationAvailability['45']).toEqual({ availableCount: 0, minPriceIls: 0 });
  });

  it.each([
    [60, '15:45', { available: true, reservedEndTime: '17:00' }],
    [30, '16:15', { available: true, smartRecommendation: 'zero_waste_fit', blockPeriod: 'afternoon', reservedEndTime: '17:00' }],
  ] as const)('keeps Friday %im closing departure %s open in the extended window', async (duration, startTime, expected) => {
    const app = await loadApp({ reuseModules: true });
    const closer = (await getSlots(app, EMPTY_DAY.friday, duration)).find((slot) => slot.startTime === startTime);
    expect(closer).toMatchObject(expected);
  });

  it('only offers open departures inside the operating window of their weekday (property)', async () => {
    const app = await loadApp({ reuseModules: true });
    const firstEmptyDay = Date.UTC(2026, 11, 8);
    // 328 days after 8 Dec 2026 is 1 Nov 2027, the last day of the one-year horizon from DEFAULT_TEST_NOW.
    const date = fc
      .integer({ min: 0, max: 328 })
      .map((offset) => new Date(firstEmptyDay + offset * 86_400_000).toISOString().slice(0, 10));
    const duration = fc.constantFrom(30, 45, 60, 90, 120);

    await fc.assert(
      fc.asyncProperty(date, duration, async (day, minutes) => {
        const slots = await getSlots(app, day, minutes);
        const { open, close, weekday } = operatingWindow(day);
        const offered = slots.filter((slot) => slot.available);
        const promoForbidden = minutes === 45 && weekday > 2;

        expect(offered.length > 0).toBe(!promoForbidden);
        for (const slot of offered) {
          expect(slot.date).toBe(day);
          expect(slot.totalReservedMinutes).toBe(RESERVED_MINUTES[minutes]);
          expect(timeToMinutes(slot.startTime)).toBeGreaterThanOrEqual(open);
          expect(timeToMinutes(slot.startTime) + slot.totalReservedMinutes).toBeLessThanOrEqual(close);
          if (minutes === 45) {
            expect(timeToMinutes(slot.startTime)).toBeGreaterThanOrEqual(10 * 60);
            expect(timeToMinutes(slot.startTime)).toBeLessThanOrEqual(18 * 60);
          }
        }
      }),
      { numRuns: 120 }
    );
  });

  it('serves the last day of the one-year horizon and rejects the day after it', async () => {
    const app = await loadApp({ reuseModules: true });

    const last = await slotsResponse(app, '?date=2027-11-01&duration=60');
    const beyond = await slotsResponse(app, '?date=2027-11-02&duration=60');

    expect(last.status).toBe(200);
    expect(beyond.status).toBe(400);
    expect(expectContract(errorBody, beyond.body).error).toBe(
      'Flights can be booked up to one year ahead. Please choose an earlier date.'
    );
  });

  it('lists departures that already left today (Israel time) as unavailable (API-3)', async () => {
    const app = await loadApp({ now: '2026-12-13T16:00:00+02:00', reuseModules: true });

    const slots = await getSlots(app, '2026-12-13', 30);

    const elapsed = slots.filter((slot) => slot.startTime < '16:00');
    expect(elapsed.length).toBeGreaterThan(0);
    expect(elapsed.filter((slot) => slot.available).map((slot) => slot.startTime)).toEqual([]);
  });

  it('fails closed with 503 in production without live Wix availability credentials', async () => {
    const app = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '' } });

    const response = await slotsResponse(app, `?date=${EMPTY_DAY.sunday}&duration=60`);

    expect(response.status).toBe(503);
    expectContract(errorBody, response.body);
  });
});

describe('GET /api/packages', () => {
  it('lists the whole catalogue under the package contract with unique ids and slugs', async () => {
    const app = await loadApp({ reuseModules: true });
    const response = await packagesResponse(app);

    expect(response.status).toBe(200);
    const packages = expectContract(packageList, response.body);
    expect(packages.map((pkg) => pkg.id)).toEqual(app.seed.SIMULATOR_PACKAGES.map((pkg) => pkg.id));
    expect(new Set(packages.map((pkg) => pkg.slug)).size).toBe(packages.length);
  });

  it.each(['recreational', 'training', 'fear_of_flying', 'corporate'] as const)(
    'filters the catalogue by category=%s',
    async (category) => {
      const app = await loadApp({ reuseModules: true });
      const response = await packagesResponse(app, `?category=${category}`);

      expect(response.status).toBe(200);
      const packages = expectContract(packageList, response.body);
      const expected = app.seed.SIMULATOR_PACKAGES.filter((pkg) => pkg.category === category).map((pkg) => pkg.id);
      expect(expected.length).toBeGreaterThan(0);
      expect(packages.map((pkg) => pkg.id)).toEqual(expected);
      if (category === 'training') {
        expect(packages.map((pkg) => [pkg.durationMinutes, pkg.priceIls])).toEqual([
          [60, 950],
          [90, 1285],
          [120, 1710],
        ]);
      }
    }
  );

  it.each([
    { label: 'unknown category returns empty list', query: '?category=spaceflight', status: 200, assert: (body: unknown) => expect(body).toEqual([]) },
    {
      label: 'known slug returns single package',
      query: '?slug=captains-command-60',
      status: 200,
      assert: (body: unknown) => expect(expectContract(simulatorPackage, body)).toMatchObject({ id: 'pkg-captain-60', durationMinutes: 60 }),
    },
    {
      label: 'unknown slug returns 404',
      query: '?slug=concorde-supersonic',
      status: 404,
      assert: (body: unknown) => expect(expectContract(errorBody, body).error).toBe('Package not found'),
    },
  ])('$label', async ({ query, status, assert }) => {
    const app = await loadApp({ reuseModules: true });
    const response = await packagesResponse(app, query);
    expect(response.status).toBe(status);
    assert(response.body);
  });
});
