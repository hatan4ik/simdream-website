import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { errorBody, expectContract } from './contracts';

type Handler = (request: Request) => Promise<Response>;

interface CappedRoute {
  label: string;
  method: 'POST';
  path: string;
  maxBytes: number;
  handler: (app: TestApp) => Promise<Handler>;
}

const KIB = 1024;
const TOO_LARGE = { error: 'Request body is too large.' };
const pick = (module: Record<string, unknown>, method: string) => module[method] as Handler;

const CAPPED_ROUTES: CappedRoute[] = [
  { label: 'POST /api/checkout', method: 'POST', path: '/api/checkout', maxBytes: 16 * KIB, handler: async (app) => pick(await app.routes.checkout(), 'POST') },
  {
    label: 'POST /api/contact',
    method: 'POST',
    path: '/api/contact',
    maxBytes: 8 * KIB,
    handler: async () => pick(await import('@/app/api/contact/route'), 'POST'),
  },
  {
    label: 'POST /api/workshops',
    method: 'POST',
    path: '/api/workshops',
    maxBytes: 8 * KIB,
    handler: async (app) => pick(await app.routes.workshops(), 'POST'),
  },
  {
    label: 'POST /api/ground-school/inquiries',
    method: 'POST',
    path: '/api/ground-school/inquiries',
    maxBytes: 16 * KIB,
    handler: async (app) => pick(await app.routes.groundSchoolInquiries(), 'POST'),
  },
  {
    label: 'POST /api/ground-school/checkout',
    method: 'POST',
    path: '/api/ground-school/checkout',
    maxBytes: 16 * KIB,
    handler: async (app) => pick(await app.routes.groundSchoolCheckout(), 'POST'),
  },
  {
    label: 'POST /api/refund-requests',
    method: 'POST',
    path: '/api/refund-requests',
    maxBytes: 16 * KIB,
    handler: async () => pick(await import('@/app/api/refund-requests/route'), 'POST'),
  },
  {
    label: 'POST /api/refund-requests/lookup',
    method: 'POST',
    path: '/api/refund-requests/lookup',
    maxBytes: 16 * KIB,
    handler: async (app) => pick(await app.routes.refundRequestsLookup(), 'POST'),
  },
  {
    label: 'POST /api/subscriptions/checkout',
    method: 'POST',
    path: '/api/subscriptions/checkout',
    maxBytes: 16 * KIB,
    handler: async () => {
      const post = pick(await import('@/app/api/subscriptions/checkout/route'), 'POST');
      return (request) => post(new NextRequest(request));
    },
  },
  {
    label: 'POST /api/wix/bookings/checkout',
    method: 'POST',
    path: '/api/wix/bookings/checkout',
    maxBytes: 16 * KIB,
    handler: async () => pick(await import('@/app/api/wix/bookings/checkout/route'), 'POST'),
  },
  {
    label: 'POST /api/wix/vouchers/verify',
    method: 'POST',
    path: '/api/wix/vouchers/verify',
    maxBytes: 4 * KIB,
    handler: async () => pick(await import('@/app/api/wix/vouchers/verify/route'), 'POST'),
  },
];

function paddedJson(bytes: number): string {
  const empty = JSON.stringify({ padding: '' });
  return JSON.stringify({ padding: 'x'.repeat(bytes - empty.length) });
}

function request(route: CappedRoute, rawBody: string, headers: Record<string, string> = {}): Request {
  return apiRequest(route.path, { method: route.method, rawBody, headers: { 'content-type': 'application/json', ...headers } });
}

describe.each(CAPPED_ROUTES)('$label body cap ($maxBytes bytes)', (route) => {
  it('refuses a body one byte over the cap with 413, whether sent or only declared', async () => {
    const app = await loadApp({ reuseModules: true });
    const handler = await route.handler(app);

    const sent = await readJson(await handler(request(route, paddedJson(route.maxBytes + 1))));
    const declared = await readJson(await handler(request(route, '{}', { 'content-length': String(route.maxBytes + 1) })));

    for (const response of [sent, declared]) {
      expect(response.status).toBe(413);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(expectContract(errorBody, response.body)).toEqual(TOO_LARGE);
    }
  });

  it('passes a body of exactly the cap on to the route’s own validation', async () => {
    const app = await loadApp({ reuseModules: true });
    const handler = await route.handler(app);
    const atCap = paddedJson(route.maxBytes);
    expect(new TextEncoder().encode(atCap).byteLength).toBe(route.maxBytes);

    const response = await readJson(await handler(request(route, atCap)));

    expect(response.status).toBe(400);
    expect(response.body).not.toEqual(TOO_LARGE);
  });
});
