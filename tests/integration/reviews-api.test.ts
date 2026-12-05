import { describe, expect, it } from 'vitest';
import { loadApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { expectContract, reviewsSnapshot } from './contracts';

describe('GET /api/reviews', () => {
  it('serves the reviews payload publicly with a one-minute shared cache, and zeros without a Places key', async () => {
    const app = await loadApp();
    const { GET } = await app.routes.reviews();

    const response = await readJson(await GET(apiRequest('/api/reviews')));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, s-maxage=60, stale-while-revalidate=30');
    const snapshot = expectContract(reviewsSnapshot, response.body);
    expect(snapshot).toMatchObject({ language: 'en', overallRating: 0, totalReviewsCount: 0, reviews: [] });
  });

  it('normalizes the language query parameter and defaults unknown values to English', async () => {
    const app = await loadApp();
    const { GET } = await app.routes.reviews();

    const hebrew = await readJson(await GET(apiRequest('/api/reviews?language=he')));
    const fallback = await readJson(await GET(apiRequest('/api/reviews?language=zz')));

    expect(expectContract(reviewsSnapshot, hebrew.body).language).toBe('he');
    expect(expectContract(reviewsSnapshot, fallback.body).language).toBe('en');
  });
});
