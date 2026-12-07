import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, bearer } from '../support/http';
import {
  BOOKING_DATE,
  IDENTITIES,
  IDENTITY_HEADERS,
  MEMBER_TOKENS,
  MEMBERS,
  PRODUCTION_ORIGIN,
  readRaw,
  type Identity,
} from './security-helpers';

type Policy = 'public' | 'public-same-origin' | 'member' | 'cron';
type RouteName = keyof TestApp['routes'];
type Method = 'GET' | 'POST';

interface RouteCase {
  label: string;
  route: RouteName;
  method: Method;
  policy: Policy;
  allowedStatus: number;
  path: string;
  body?: unknown;
  env?: Record<string, string>;
}

const TEST_CRON_SECRET = 'test-cron-secret-0000000000000000';

const ROUTES: RouteCase[] = [
  { label: 'GET /api/loyalty/account', route: 'loyaltyAccount', method: 'GET', policy: 'member', allowedStatus: 200, path: '/api/loyalty/account' },
  { label: 'GET /api/loyalty/referral', route: 'loyaltyReferral', method: 'GET', policy: 'member', allowedStatus: 200, path: '/api/loyalty/referral' },
  {
    label: 'GET /api/wix/loyalty/health',
    route: 'wixLoyaltyHealth',
    method: 'GET',
    policy: 'cron',
    allowedStatus: 200,
    path: '/api/wix/loyalty/health',
    env: { WIX_LOYALTY_CRON_SECRET: TEST_CRON_SECRET },
  },
  { label: 'GET /api/my-bookings', route: 'myBookings', method: 'GET', policy: 'member', allowedStatus: 200, path: '/api/my-bookings' },
  { label: 'GET /api/packages', route: 'packages', method: 'GET', policy: 'public', allowedStatus: 200, path: '/api/packages' },
  { label: 'GET /api/reviews', route: 'reviews', method: 'GET', policy: 'public', allowedStatus: 200, path: '/api/reviews' },
  { label: 'GET /api/slots', route: 'slots', method: 'GET', policy: 'public', allowedStatus: 200, path: `/api/slots?date=${BOOKING_DATE}&duration=60` },
  {
    label: 'POST /api/workshops',
    route: 'workshops',
    method: 'POST',
    policy: 'public-same-origin',
    allowedStatus: 201,
    path: '/api/workshops',
    body: {
      companyName: 'Matrix Corp',
      contactName: 'Matrix Contact',
      email: 'contact@matrix.test',
      phone: '+972501234567',
      teamSize: 6,
      primaryGoal: 'leadership',
    },
  },
  {
    label: 'POST /api/ground-school/inquiries',
    route: 'groundSchoolInquiries',
    method: 'POST',
    policy: 'public-same-origin',
    allowedStatus: 201,
    path: '/api/ground-school/inquiries',
    body: {
      fullName: 'Matrix Candidate',
      email: 'candidate@matrix.test',
      phone: '+972501234567',
      pathway: 'faa',
      modality: 'hybrid',
      consent: true,
    },
  },
];

type Outcome = { allowed: true } | { allowed: false; status: number };

function expectedOutcome(route: RouteCase, identity: Identity): Outcome {
  switch (route.policy) {
    case 'public':
    case 'public-same-origin':
      return { allowed: true };
    case 'member':
      if (identity === 'verified member') return { allowed: true };
      return { allowed: false, status: identity === 'unverified member' ? 403 : 401 };
    case 'cron':
      return { allowed: false, status: 401 };
  }
}

afterEach(() => {
  vi.doUnmock('@/lib/wix/member-bookings');
});

const MATRIX = ROUTES.flatMap((route) =>
  IDENTITIES.map((identity) => ({ route, identity, label: route.label, outcome: expectedOutcome(route, identity) }))
);

describe('authorization matrix (route x method x identity)', () => {
  it.each(MATRIX)('$label as $identity', async ({ route, identity, outcome }) => {
    vi.doMock('@/lib/wix/member-bookings', () => ({ listWixMemberBookings: vi.fn().mockResolvedValue([]) }));
    const app = await loadApp({ members: MEMBERS, ...(route.env ? { env: route.env } : {}) });
    const mod = (await app.routes[route.route]()) as Record<string, (req: Request) => Promise<Response>>;
    const response = await readRaw(
      await mod[route.method](apiRequest(route.path, { method: route.method, body: route.body, headers: IDENTITY_HEADERS[identity] }))
    );

    if (outcome.allowed) {
      expect(response.status, response.text.slice(0, 200)).toBe(route.allowedStatus);
      expect(response.json).not.toHaveProperty('error');
      return;
    }

    expect(response.status, response.text.slice(0, 200)).toBe(outcome.status);
    expect(response.json).toMatchObject({ error: expect.any(String) });
  });
});

describe('identity provider failure & production rules', () => {
  it('fails closed (401) when a Bearer token cannot be verified by Wix', async () => {
    const app = await loadApp();
    const { GET } = await app.routes.myBookings();

    const response = await readRaw(await GET(apiRequest('/api/my-bookings', { headers: bearer(MEMBER_TOKENS.a) })));

    expect(response.status).toBe(401);
    expect(response.json).toEqual({ error: 'Authentication required.' });
  });

  it('ignores x-simdream-demo-email on /api/my-bookings in production (401)', async () => {
    const app = await loadApp({ env: { NODE_ENV: 'production', NEXT_PUBLIC_APP_URL: PRODUCTION_ORIGIN } });
    const { GET } = await app.routes.myBookings();

    const response = await readRaw(
      await GET(apiRequest('/api/my-bookings', { headers: { 'x-simdream-demo-email': 'pilot@simdream.co.il' } }))
    );

    expect(response.status).toBe(401);
    expect(response.json).toEqual({ error: 'Authentication required.' });
  });
});

describe('extended public & Wix API CSRF coverage', () => {
  const CROSS_ORIGIN_HEADERS = {
    origin: 'https://evil.example',
    'sec-fetch-site': 'cross-site',
  };

  it.each([
    ['POST /api/checkout', () => import('@/app/api/checkout/route'), '/api/checkout', {}],
    ['POST /api/contact', () => import('@/app/api/contact/route'), '/api/contact', { name: 'A', email: 'a@b.test', subject: 'Hi', message: 'Hello world!' }],
    ['POST /api/refund-requests', () => import('@/app/api/refund-requests/route'), '/api/refund-requests', {}],
    ['POST /api/workshops', () => import('@/app/api/workshops/route'), '/api/workshops', {}],
    ['POST /api/ground-school/inquiries', () => import('@/app/api/ground-school/inquiries/route'), '/api/ground-school/inquiries', {}],
    ['POST /api/subscriptions/checkout', () => import('@/app/api/subscriptions/checkout/route'), '/api/subscriptions/checkout', { planId: 'pro-interview-3x90' }],
    ['POST /api/loyalty/convert-coupon', () => import('@/app/api/loyalty/convert-coupon/route'), '/api/loyalty/convert-coupon', { amountIls: 100 }],
    ['POST /api/loyalty/referral/claim', () => import('@/app/api/loyalty/referral/claim/route'), '/api/loyalty/referral/claim', { referralCode: 'CREW-REF-test.sig', friendEmail: 'friend@test.example', friendPhone: '052-123-4567' }],
    ['POST /api/wix/birthday/claim', () => import('@/app/api/wix/birthday/claim/route'), '/api/wix/birthday/claim', {}],
    ['POST /api/wix/loyalty/claim', () => import('@/app/api/wix/loyalty/claim/route'), '/api/wix/loyalty/claim', {}],
    ['POST /api/wix/loyalty/reconcile-holds', () => import('@/app/api/wix/loyalty/reconcile-holds/route'), '/api/wix/loyalty/reconcile-holds', {}],
    ['POST /api/wix/bookings/checkout', () => import('@/app/api/wix/bookings/checkout/route'), '/api/wix/bookings/checkout', {}],
    ['POST /api/wix/vouchers/verify', () => import('@/app/api/wix/vouchers/verify/route'), '/api/wix/vouchers/verify', { code: 'TEST123' }],
  ])('blocks cross-origin browser requests on %s with 403', async (_label, loadRoute, path, body) => {
    await loadApp();
    const mod = (await loadRoute()) as { POST: (req: Request) => Promise<Response> };
    const { NextRequest } = await import('next/server');
    const req = new NextRequest(`http://localhost:3000${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...CROSS_ORIGIN_HEADERS },
      body: JSON.stringify(body),
    });
    const res = await mod.POST(req);
    expect(res.status).toBe(403);
  });
});
