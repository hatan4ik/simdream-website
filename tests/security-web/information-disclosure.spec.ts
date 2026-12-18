import { get } from 'node:http';
import { expect, PUBLIC_ROUTES, test } from '../support/e2e';
import { internalDetailsIn } from '../support/http';

/** GET with the request target sent byte-for-byte, without URL normalization or redirect following. */
function rawGet(baseURL: string, path: string): Promise<{ status: number; location: string | null }> {
  const { hostname, port } = new URL(baseURL);
  return new Promise((resolve, reject) => {
    get({ hostname, port, path }, (response) => {
      response.resume();
      resolve({ status: response.statusCode ?? 0, location: response.headers.location ?? null });
    }).on('error', reject);
  });
}

test.describe('error responses', () => {
  test('the not-found page answers 404 without stack traces or source paths', async ({ page }) => {
    const response = await page.goto('/security-web-route-that-does-not-exist');

    expect(response?.status()).toBe(404);
    await expect(page.locator('[data-not-found]')).toBeVisible();
    expect(internalDetailsIn((await response?.text()) ?? '')).toEqual([]);
    expect(internalDetailsIn(await page.locator('body').innerText())).toEqual([]);
  });

  const API_ERRORS: Array<{ label: string; send: (request: import('@playwright/test').APIRequestContext) => Promise<import('@playwright/test').APIResponse>; status: number }> = [
    {
      label: 'malformed JSON to /api/checkout',
      status: 400,
      send: (request) => request.post('/api/checkout', { headers: { 'content-type': 'application/json' }, data: '{"kind":' }),
    },
    {
      label: 'schema-invalid checkout',
      status: 400,
      send: (request) => request.post('/api/checkout', { data: { kind: 'voucher', amountIls: { $ne: null } } }),
    },
    { label: 'invalid slot query', status: 400, send: (request) => request.get('/api/slots?date=%3Cscript%3E&duration=999') },
    {
      label: 'malformed JSON to /api/workshops',
      status: 400,
      send: (request) => request.post('/api/workshops', { headers: { 'content-type': 'application/json' }, data: '\u0000' }),
    },
    {
      label: 'schema-invalid /api/refund-requests/lookup',
      status: 400,
      send: (request) =>
        request.post('/api/refund-requests/lookup', {
          data: { orderReference: '#10042', orderDate: 'not-a-date', email: 'not-an-email' },
        }),
    },
  ];

  test('malformed and schema-invalid API requests return JSON 400 errors without internals', async ({ request }) => {
    for (const { label, send, status } of API_ERRORS) {
      const response = await send(request);
      const text = await response.text();

      expect(response.status(), label).toBe(status);
      expect(response.headers()['content-type'], label).toContain('application/json');
      expect(JSON.parse(text), label).toMatchObject({ error: expect.any(String) });
      expect(internalDetailsIn(text), label).toEqual([]);
    }
  });
});

test.describe('files that must never be served', () => {
  const SENSITIVE_PATHS = [
    '/.env',
    '/.env.local',
    '/.env.example',
    '/.git/HEAD',
    '/.git/config',
    '/package.json',
    '/next.config.mjs',
    '/tsconfig.json',
    '/proxy.ts',
    '/lib/db/schema.sql',
    '/.next/BUILD_ID',
    '/.next/server/app/api/checkout/route.js',
    '/_next/static/..%2f..%2f.env.local',
    '/_next/static/%2e%2e/%2e%2e/package.json',
  ];

  test('never serves dotfiles, config, source, or traversal paths (404)', async ({ request }) => {
    for (const path of SENSITIVE_PATHS) {
      const response = await request.get(path, { maxRedirects: 0 });
      const body = await response.text();

      expect(response.status(), path).toBe(404);
      expect(body, path).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY|STRIPE_SECRET_KEY|"dependencies"|ref: refs\/|CREATE TABLE|\[core\]/);
    }
  });
});

test.describe('disabled image optimizer (/_next/image)', () => {
  const REMOTE_SOURCES = [
    'https://example.com/logo.png',
    'http://example.com/logo.png',
    '//evil.example/logo.png',
    'http://169.254.169.254/latest/meta-data/',
    'http://127.0.0.1:22/',
    'file:///etc/passwd',
  ];

  test('does not expose a remote-fetching optimizer for any external or metadata URL', async ({ request }) => {
    for (const source of REMOTE_SOURCES) {
      const response = await request.get(`/_next/image?url=${encodeURIComponent(source)}&w=64&q=75`);

      // Wix OpenNext does not ship Next's image-optimizer worker. The frontend
      // intentionally emits direct static asset URLs, so this endpoint must not
      // exist at all (and therefore cannot become an SSRF fetch proxy).
      expect(response.status(), source).toBe(404);
      expect(response.headers()['content-type'] ?? '', source).not.toMatch(/^image\//);
    }
  });
});

test.describe('robots.txt', () => {
  /** Google's matching rule for User-agent "*": the longest matching path rule wins; Allow wins ties. */
  function isCrawlable(robots: string, path: string): boolean {
    const groups: Array<{ agents: string[]; rules: Array<{ allow: boolean; prefix: string }> }> = [];
    let current: (typeof groups)[number] | undefined;
    let lastWasAgent = false;
    for (const rawLine of robots.split('\n')) {
      const [rawField, ...rest] = rawLine.split('#')[0].split(':');
      const field = rawField.trim().toLowerCase();
      const value = rest.join(':').trim();
      if (field === 'user-agent') {
        if (!current || !lastWasAgent) {
          current = { agents: [], rules: [] };
          groups.push(current);
        }
        current.agents.push(value.toLowerCase());
        lastWasAgent = true;
      } else if ((field === 'allow' || field === 'disallow') && current) {
        if (value) current.rules.push({ allow: field === 'allow', prefix: value });
        lastWasAgent = false;
      } else if (field) {
        lastWasAgent = false;
      }
    }
    const rules = groups.filter((group) => group.agents.includes('*')).flatMap((group) => group.rules);
    const matches = rules.filter((rule) => path.startsWith(rule.prefix));
    if (matches.length === 0) return true;
    const best = matches.sort((a, b) => b.prefix.length - a.prefix.length || Number(b.allow) - Number(a.allow))[0];
    return best.allow;
  }

  test('keeps admin routes and API endpoints out of crawling while leaving /book crawlable', async ({ request }) => {
    const response = await request.get('/robots.txt');
    const robots = await response.text();

    expect(response.status()).toBe(200);
    for (const path of ['/admin', '/admin/bookings', '/admin/vouchers', '/api/bookings', '/api/checkout', '/api/my-bookings']) {
      expect(isCrawlable(robots, path), path).toBe(false);
    }
    expect(isCrawlable(robots, '/book'), 'public booking page stays crawlable').toBe(true);
  });
});

test.describe('cookies', () => {
  test('public pages and APIs set no cookies (nothing to steal or fixate)', async ({ request }) => {
    const paths = [...PUBLIC_ROUTES, '/api/packages', '/api/reviews', '/dashboard'];
    const setCookies: string[] = [];
    for (const path of paths) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBeLessThan(400);
      setCookies.push(
        ...response
          .headersArray()
          .filter((header) => header.name.toLowerCase() === 'set-cookie')
          .map((header) => `${path}: ${header.value}`)
      );
    }

    expect(setCookies).toEqual([]);
  });

  test('a public browsing session and saved language preference remain cookie-free', async ({ page, context }) => {
    for (const path of ['/', '/book', '/login', '/gifts']) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
    }
    expect(await context.cookies()).toEqual([]);

    // Staying on /gifts, verify a saved language preference stays browser-local and never creates a cookie.
    await page.evaluate(() => localStorage.setItem('simdream_lang', 'ar'));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe('redirects', () => {
  test('legacy aliases redirect permanently on the same origin even with a hostile forwarded host', async ({ request, baseURL }) => {
    for (const { alias, destination } of [
      { alias: '/simulator', destination: '/pro' },
      { alias: '/training', destination: '/pro' },
      { alias: '/aerophobia', destination: '/fear-of-flying' },
    ]) {
      const response = await request.get(alias, {
        maxRedirects: 0,
        headers: { 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' },
      });
      const location = response.headers()['location'] ?? '';

      expect(response.status(), alias).toBe(308);
      expect(new URL(location, baseURL).origin, alias).toBe(new URL(baseURL ?? '').origin);
      expect(new URL(location, baseURL).pathname, alias).toBe(destination);
    }
  });

  // Protocol-relative and backslash paths are classic open-redirect vectors: each must either stay a
  // same-origin path redirect or simply not exist. Sent verbatim, since WHATWG URL parsing (fetch,
  // APIRequestContext) would rewrite "\" and "%2e%2e" before they reach the server.
  const OFFSITE_LOOKING_PATHS: Array<{ path: string; status: number; location: string | null }> = [
    { path: '//evil.example/', status: 308, location: '/evil.example/' },
    { path: '///evil.example', status: 308, location: '/evil.example' },
    { path: '//evil.example/%2e%2e', status: 308, location: '/' },
    { path: '/\\evil.example', status: 308, location: '/evil.example' },
    { path: '/\\/evil.example', status: 308, location: '/evil.example' },
    { path: '/%2F%2Fevil.example', status: 404, location: null },
    { path: '/%5Cevil.example', status: 404, location: null },
  ];

  test('never redirects protocol-relative or backslash paths to another site', async ({ baseURL }) => {
    for (const { path, status, location } of OFFSITE_LOOKING_PATHS) {
      const response = await rawGet(baseURL ?? '', path);

      expect(response.status, path).toBe(status);
      expect(response.location, path).toBe(location);
    }
  });
});

// Absorbed from access-control.spec.ts
test.describe('access control: retired admin routes, member API auth & public form CSRF', () => {
  test('returns 404 for retired admin routes', async ({ request }) => {
    for (const path of ['/admin', '/admin/bookings', '/admin/vouchers', '/admin/workshops']) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(404);
    }
  });

  test('fails closed (401) on /api/my-bookings for spoofed demo-email headers and unverifiable Bearer tokens', async ({ request }) => {
    for (const headers of [
      { 'x-simdream-demo-email': 'pilot@simdream.co.il' },
      { authorization: 'Bearer forged.jwt.token' },
    ] as Array<Record<string, string>>) {
      const response = await request.get('/api/my-bookings', { headers });
      expect(response.status()).toBe(401);
      expect(await response.json()).toEqual({ error: 'Authentication required.' });
    }
  });

  test('refuses cross-origin POST requests on public forms with 403', async ({ request }) => {
    for (const path of [
      '/api/workshops',
      '/api/ground-school/inquiries',
      '/api/ground-school/checkout',
      '/api/contact',
      '/api/refund-requests',
      '/api/refund-requests/lookup',
    ]) {
      const response = await request.post(path, {
        headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
        data: {},
      });
      expect(response.status(), path).toBe(403);
    }
  });
});
