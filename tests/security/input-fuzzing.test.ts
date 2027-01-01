import * as fc from 'fast-check';
import { NextRequest } from 'next/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetInMemoryRateLimitsForTests } from '@/lib/security/rate-limit';
import { DEFAULT_TEST_NOW, loadApp, validConsentBody, voucherCheckoutBody, type TestApp } from '../support/app';
import { apiRequest, bearer, TEST_ORIGIN } from '../support/http';
import { IN_MEMORY_STORE_ENV, SANDBOX_ENV } from '../support/test-env';
import { makePricingProviderEnv } from '../unit/_support/loyalty-fixtures';
import {
  MEMBER_TOKENS,
  MEMBERS,
  expectNoPrototypePollution,
  expectSafeApiResponse,
  propertyOptions,
  readRaw,
} from './security-helpers';

const FUZZ_RUNS = process.env.FAST_CHECK_EXHAUSTIVE === '1' ? 100 : 50;

type RouteName = keyof TestApp['routes'];
type Handler = (request: Request, context?: unknown) => Promise<Response>;

const IMPOSSIBLE_DATES = ['2026-13-45', '2026-02-30', '2026-11-31', '2026-00-00', '0000-00-00', '9999-99-99'];

const HOSTILE_STRINGS = [
  "' OR '1'='1' --",
  "'; DROP TABLE bookings; --",
  '" OR ""="',
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  'javascript:alert(1)',
  '{{7*7}}',
  '${7*7}',
  '../../../../etc/passwd',
  '%00',
  '\u0000',
  '‮‭',
  '\ud800',
  '😀🛫',
  '__proto__',
  'constructor',
  'NaN',
  'Infinity',
  'null',
  ...IMPOSSIBLE_DATES,
];

const hugeString = fc.integer({ min: 10_000, max: 70_000 }).map((length) => 'A'.repeat(length));

const hostileString: fc.Arbitrary<string> = fc.oneof(
  fc.constantFrom(...HOSTILE_STRINGS),
  fc.string({ unit: 'binary', maxLength: 80 }),
  hugeString
);

const hostileValue: fc.Arbitrary<unknown> = fc.oneof(
  hostileString,
  fc.jsonValue({ maxDepth: 4 }),
  fc.constantFrom(Number.MAX_SAFE_INTEGER, -1, 0, 1e308, -1e308, 1e-308, 0.30000000000000004),
  fc.array(hostileString, { maxLength: 8 })
);

const DANGEROUS_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'isAdmin', 'role'];

function serializeWithOverrides(valid: Record<string, unknown>, overrides: Array<[string, unknown]>): string {
  const replaced = new Set(overrides.map(([key]) => key));
  const entries = [
    ...Object.entries(valid).filter(([key]) => !replaced.has(key)),
    ...overrides,
  ].map(([key, value]) => `${JSON.stringify(key)}:${JSON.stringify(value)}`);
  return `{${entries.join(',')}}`;
}

function prototypePollutionPayloads(valid: Record<string, unknown>): string[] {
  const base = JSON.stringify(valid).slice(1, -1);
  return [
    `{"__proto__":{"polluted":"yes","isAdmin":true},${base}}`,
    `{"constructor":{"prototype":{"polluted":"yes"}},${base}}`,
    `{${base},"__proto__":{"polluted":"yes"}}`,
    `[{"__proto__":{"polluted":"yes"}}]`,
  ];
}

function rawBodies(valid: Record<string, unknown>): fc.Arbitrary<string> {
  const keys = [...Object.keys(valid), ...DANGEROUS_KEYS];
  const nestable = Object.keys(valid);
  return fc.oneof(
    { arbitrary: fc.json({ maxDepth: 5 }), weight: 2 },
    { arbitrary: fc.string({ unit: 'binary', maxLength: 200 }), weight: 1 },
    {
      arbitrary: fc
        .array(fc.tuple(fc.constantFrom(...keys), hostileValue), { minLength: 1, maxLength: 4 })
        .map((overrides) => serializeWithOverrides(valid, overrides)),
      weight: 5,
    },
    {
      arbitrary: fc
        .tuple(fc.constantFrom(...nestable), fc.integer({ min: 200, max: 4_000 }), fc.constantFrom('[', '{"a":'))
        .map(([key, depth, opener]) => {
          const closer = opener === '[' ? ']' : '}';
          const nested = `${opener.repeat(depth)}${opener === '[' ? '' : '1'}${closer.repeat(depth)}`;
          return JSON.stringify(valid).replace(`${JSON.stringify(key)}:${JSON.stringify(valid[key])}`, `${JSON.stringify(key)}:${nested}`);
        }),
      weight: 1,
    },
    { arbitrary: fc.constantFrom(...prototypePollutionPayloads(valid)), weight: 1 }
  );
}

interface JsonEndpoint {
  label: string;
  path: string;
  route?: RouteName;
  load?: () => Promise<Record<string, unknown>>;
  method: 'POST';
  useNextRequest?: boolean;
  env?: Record<string, string>;
  headers?: Record<string, string>;
  valid: () => Record<string, unknown>;
}

const BIRTHDAY_PROVIDER_FUZZ_ENV = makePricingProviderEnv();
const LOYALTY_RECONCILE_FUZZ_CRON_SECRET = 'fuzz-loyalty-reconcile-cron-secret-32-bytes-minimum';
const LOYALTY_REFERRAL_FUZZ_SECRET = 'fuzz-loyalty-referral-signing-secret-32-bytes-minimum';

let sharedApp: TestApp;
const loadedJsonHandlers = new Map<string, Handler>();
const loadedQueryHandlers = new Map<RouteName, Handler>();

beforeAll(async () => {
  sharedApp = await loadApp({ reuseModules: true, members: MEMBERS });
  for (const ep of JSON_ENDPOINTS) {
    const mod = ep.route ? await sharedApp.routes[ep.route]() : await ep.load!();
    loadedJsonHandlers.set(ep.label, (mod as Record<string, unknown>)[ep.method] as Handler);
  }
  for (const ep of QUERY_ENDPOINTS) {
    loadedQueryHandlers.set(ep.route, await handlerFor(sharedApp, ep.route, 'GET'));
  }
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(DEFAULT_TEST_NOW) });
  for (const [name, value] of Object.entries({ ...SANDBOX_ENV, ...IN_MEMORY_STORE_ENV })) vi.stubEnv(name, value);
  resetInMemoryRateLimitsForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const JSON_ENDPOINTS: JsonEndpoint[] = [
  { label: 'POST /api/checkout (gift voucher)', path: '/api/checkout', route: 'checkout', method: 'POST', valid: () => voucherCheckoutBody() },
  {
    label: 'POST /api/workshops (inquiry)',
    path: '/api/workshops',
    route: 'workshops',
    method: 'POST',
    valid: () => ({
      companyName: 'Fuzz Corp',
      contactName: 'Fuzz Contact',
      email: 'fuzz@corp.test',
      phone: '+972501234567',
      teamSize: 8,
      targetDate: '2026-12-01',
      primaryGoal: 'leadership',
      message: 'hello',
    }),
  },
  {
    label: 'POST /api/ground-school/inquiries',
    path: '/api/ground-school/inquiries',
    route: 'groundSchoolInquiries',
    method: 'POST',
    valid: () => ({
      fullName: 'Fuzz Candidate',
      email: 'fuzz@corp.test',
      phone: '+972501234567',
      pathway: 'faa',
      modality: 'hybrid',
      consent: true,
    }),
  },
  {
    label: 'POST /api/ground-school/checkout',
    path: '/api/ground-school/checkout',
    route: 'groundSchoolCheckout',
    method: 'POST',
    valid: () => ({
      fullName: 'Fuzz Candidate',
      email: 'fuzz@corp.test',
      phone: '+972501234567',
      pathway: 'faa',
      modality: 'hybrid',
      consent: validConsentBody('en'),
    }),
  },
  {
    label: 'POST /api/refund-requests',
    path: '/api/refund-requests',
    load: () => import('@/app/api/refund-requests/route'),
    method: 'POST',
    valid: () => ({
      clientRequestId: '11111111-1111-4111-8111-111111111111',
      language: 'en',
      orderReference: 'SD-737-123456',
      contactName: 'Fuzz Pilot',
      email: 'fuzz@corp.test',
      phone: '+972501234567',
      productKind: 'flight',
      reason: 'change_of_plans',
      acceptedTruth: true,
      acceptedRules: true,
    }),
  },
  {
    label: 'POST /api/refund-requests/lookup',
    path: '/api/refund-requests/lookup',
    route: 'refundRequestsLookup',
    method: 'POST',
    valid: () => ({
      orderReference: '#10042',
      orderDate: '2026-11-01',
      email: 'fuzz@corp.test',
    }),
  },
  {
    label: 'POST /api/contact',
    path: '/api/contact',
    load: () => import('@/app/api/contact/route'),
    method: 'POST',
    valid: () => ({
      name: 'Fuzz Pilot',
      email: 'fuzz@corp.test',
      phone: '+972501234567',
      subject: 'general',
      message: 'Question about simulator availability.',
    }),
  },
  {
    label: 'POST /api/subscriptions/checkout',
    path: '/api/subscriptions/checkout',
    load: () => import('@/app/api/subscriptions/checkout/route'),
    method: 'POST',
    useNextRequest: true,
    valid: () => ({
      planId: 'pass-cadet-3',
      language: 'en',
    }),
  },
  {
    label: 'POST /api/wix/birthday/claim',
    path: '/api/wix/birthday/claim',
    load: () => import('@/app/api/wix/birthday/claim/route'),
    method: 'POST',
    env: BIRTHDAY_PROVIDER_FUZZ_ENV,
    valid: () => ({
      packageId: 'pkg-captain-60',
      birthDate: '1990-11-25',
      flightDate: '2026-11-13',
      email: 'fuzz@corp.test',
      phone: '+972501234567',
    }),
  },
  {
    label: 'POST /api/wix/bookings/checkout',
    path: '/api/wix/bookings/checkout',
    load: () => import('@/app/api/wix/bookings/checkout/route'),
    method: 'POST',
    valid: () => ({
      packageId: 'pkg-captain-60',
      bookingDate: '2026-12-10',
      startTime: '10:00',
      addonIds: [],
    }),
  },
  {
    label: 'POST /api/wix/vouchers/verify',
    path: '/api/wix/vouchers/verify',
    load: () => import('@/app/api/wix/vouchers/verify/route'),
    method: 'POST',
    valid: () => ({
      code: 'SAVE15',
    }),
  },
  {
    label: 'POST /api/loyalty/convert-coupon',
    path: '/api/loyalty/convert-coupon',
    load: () => import('@/app/api/loyalty/convert-coupon/route'),
    method: 'POST',
    env: { WIX_LOYALTY_ENABLED: 'true' },
    headers: bearer(MEMBER_TOKENS.a),
    valid: () => ({
      amountIls: 100,
      idempotencyKey: 'fuzz-convert-1234',
    }),
  },
  {
    label: 'POST /api/wix/loyalty/claim',
    path: '/api/wix/loyalty/claim',
    load: () => import('@/app/api/wix/loyalty/claim/route'),
    method: 'POST',
    env: { ...BIRTHDAY_PROVIDER_FUZZ_ENV, WIX_LOYALTY_ENABLED: 'true' },
    headers: bearer(MEMBER_TOKENS.a),
    valid: () => ({
      packageId: 'pkg-captain-60',
      flightDate: '2026-11-15',
      startTime: '11:00',
      redeemIls: 100,
      email: 'fuzz@corp.test',
      phone: '+972501234567',
    }),
  },
  {
    label: 'POST /api/loyalty/referral/claim',
    path: '/api/loyalty/referral/claim',
    load: () => import('@/app/api/loyalty/referral/claim/route'),
    method: 'POST',
    env: {
      WIX_LOYALTY_ENABLED: 'true',
      WIX_LOYALTY_REFERRAL_SECRET: LOYALTY_REFERRAL_FUZZ_SECRET,
    },
    valid: () => ({
      referralCode: 'CREW-REF-fuzz.signature',
      friendEmail: 'fuzz.friend@corp.test',
      friendPhone: '+972521234567',
    }),
  },
  {
    label: 'POST /api/wix/loyalty/reconcile-holds',
    path: '/api/wix/loyalty/reconcile-holds',
    load: () => import('@/app/api/wix/loyalty/reconcile-holds/route'),
    method: 'POST',
    env: {
      WIX_LOYALTY_ENABLED: 'true',
      WIX_LOYALTY_CRON_SECRET: LOYALTY_RECONCILE_FUZZ_CRON_SECRET,
    },
    headers: bearer(LOYALTY_RECONCILE_FUZZ_CRON_SECRET),
    valid: () => ({
      contactId: 'contact-fuzz-1',
    }),
  },
];

async function handlerFor(app: TestApp, route: RouteName, method: string): Promise<Handler> {
  const mod = (await app.routes[route]()) as Record<string, unknown>;
  return mod[method] as Handler;
}

describe('JSON endpoint fuzzing', () => {
  it.each(JSON_ENDPOINTS)(
    '$label never answers malformed or hostile JSON with a 500, a leak or prototype pollution',
    async ({ label, path, method, useNextRequest, env, headers: extraHeaders, valid }) => {
      if (env) for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
      const handler = loadedJsonHandlers.get(label)!;
      const validBody = valid();

      await fc.assert(
        fc.asyncProperty(rawBodies(validBody), async (rawBody) => {
          resetInMemoryRateLimitsForTests();
          const headers = { 'content-type': 'application/json', origin: TEST_ORIGIN, ...extraHeaders };
          const req = useNextRequest
            ? new NextRequest(new URL(path, TEST_ORIGIN), { method, headers, body: rawBody })
            : apiRequest(path, { method, rawBody, headers });
          const response = await readRaw(await handler(req));
          expectSafeApiResponse(response);
          expectNoPrototypePollution();
        }),
        propertyOptions(FUZZ_RUNS)
      );
    },
    60_000
  );
});

const queryValue: fc.Arbitrary<string> = fc.oneof(
  fc.constantFrom(...HOSTILE_STRINGS),
  fc.string({ unit: 'binary', maxLength: 80 }),
  fc.integer({ min: 2_000, max: 20_000 }).map((length) => '9'.repeat(length))
);

const regexValidDate = fc.oneof(fc.stringMatching(/^\d{4}-\d{2}-\d{2}$/), fc.constantFrom(...IMPOSSIBLE_DATES));

interface QueryEndpoint {
  label: string;
  route: RouteName;
  query: fc.Arbitrary<Record<string, string>>;
}

const QUERY_ENDPOINTS: QueryEndpoint[] = [
  {
    label: 'GET /api/slots',
    route: 'slots',
    query: fc.record({
      date: fc.oneof(regexValidDate, queryValue),
      duration: fc.oneof(fc.constantFrom('20', '30', '45', '60', '90', '120', '60abc', '-60', '1e3', '0x3c'), queryValue),
      includeEfficiency: fc.constantFrom('true', 'false', '', 'TRUE'),
    }),
  },
  {
    label: 'GET /api/packages',
    route: 'packages',
    query: fc.record({ category: queryValue, slug: queryValue }, { requiredKeys: [] }),
  },
];

describe('query parameter fuzzing', () => {
  it.each(QUERY_ENDPOINTS)(
    '$label never answers hostile query parameters with a 500 or a leak',
    async ({ route, query }) => {
      const handler = loadedQueryHandlers.get(route)!;

      await fc.assert(
        fc.asyncProperty(query, async (params) => {
          const path = `/api/${route}?${new URLSearchParams(params).toString()}`;
          const response = await readRaw(await handler(apiRequest(path)));
          expectSafeApiResponse(response);
        }),
        propertyOptions(FUZZ_RUNS)
      );
    },
    60_000
  );
});

describe('calendar date validation', () => {
  it('rejects an impossible calendar date (2026-13-45) on GET /api/slots with 400 (SEC-1)', async () => {
    const { GET } = await sharedApp.routes.slots();

    const response = await readRaw(await GET(apiRequest('/api/slots?date=2026-13-45&duration=60')));

    expect(response.status).toBe(400);
    expect(response.json).toMatchObject({ error: expect.any(String) });
  });

  it('rejects a workshop inquiry with an impossible target date with 400 (SEC-1)', async () => {
    const { POST } = await sharedApp.routes.workshops();

    const response = await readRaw(
      await POST(
        apiRequest('/api/workshops', {
          body: {
            companyName: 'Date Corp',
            contactName: 'Date Contact',
            email: 'date@corp.test',
            phone: '+972501234567',
            teamSize: 4,
            targetDate: '2026-02-30',
            primaryGoal: 'leadership',
          },
        })
      )
    );

    expect(response.status).toBe(400);
  });
});
