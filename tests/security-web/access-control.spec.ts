import { expect, test } from '../support/e2e';

test.describe('retired admin routes do not exist', () => {
  for (const path of ['/admin', '/admin/bookings', '/admin/vouchers', '/admin/workshops']) {
    test(`returns 404 for ${path}`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(404);
    });
  }
});

test.describe('member APIs in production', () => {
  test('ignores the x-simdream-demo-email header on /api/my-bookings (401)', async ({ request }) => {
    const response = await request.get('/api/my-bookings', { headers: { 'x-simdream-demo-email': 'pilot@simdream.co.il' } });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: 'Authentication required.' });
  });

  test('fails closed (401) for a Bearer token it cannot verify', async ({ request }) => {
    const response = await request.get('/api/my-bookings', { headers: { authorization: 'Bearer forged.jwt.token' } });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: 'Authentication required.' });
  });
});

test.describe('public form CSRF defence', () => {
  for (const path of ['/api/workshops', '/api/ground-school/inquiries', '/api/contact', '/api/refund-requests']) {
    test(`refuses cross-origin POST ${path} with 403`, async ({ request }) => {
      const response = await request.post(path, {
        headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
        data: {},
      });
      expect(response.status()).toBe(403);
    });
  }
});
