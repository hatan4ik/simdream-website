import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, readJson, TEST_ORIGIN } from '../support/http';
import type { RateLimitRule } from '@/lib/security/rate-limit';

// The route's own limiter, spied on so a test can make its store unavailable.
const limiter = vi.hoisted(() => ({
  consume: vi.fn(),
  actual: null as null | typeof import('@/lib/security/rate-limit'),
}));
vi.mock('@/lib/security/rate-limit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/security/rate-limit')>();
  limiter.actual = actual;
  return { ...actual, consumeRateLimit: limiter.consume };
});

const pricing = vi.hoisted(() => ({
  getConfig: vi.fn(),
  issueClaim: vi.fn(),
  calculate: vi.fn(),
  verifyBooking: vi.fn(),
  wixAvailability: vi.fn(),
  providerEnabled: vi.fn(),
  enforceable: vi.fn(),
}));

vi.mock('@/lib/wix/birthday-pricing-server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/wix/birthday-pricing-server')>();
  return {
    ...actual,
    getWixBirthdayPricingProviderConfig: pricing.getConfig,
    issueWixBirthdayPricingClaim: pricing.issueClaim,
    calculateWixBookingPrice: pricing.calculate,
    isWixBirthdayPricingProviderEnabled: pricing.providerEnabled,
  };
});
vi.mock('@/lib/wix/birthday-pricing-provider-auth', () => ({
  verifiedWixBirthdayPricingBooking: pricing.verifyBooking,
}));
vi.mock('@/lib/wix/config', () => ({ isWixAvailabilityAdapterEnabled: pricing.wixAvailability }));
vi.mock('@/lib/discounts/birthday', () => ({
  isBirthdayDiscountEnforceableOnActivePath: pricing.enforceable,
}));

import { POST as issueClaim } from '@/app/api/wix/birthday/claim/route';
import { POST as calculatePrice } from '@/app/api/wix/birthday-pricing/v1/calculate-price/route';
import { GET as capabilities } from '@/app/api/offers/capabilities/route';
import { z } from 'zod';
import {
  createWixBirthdayClaimRequester,
  isWixBirthdayClaimEmail,
  requestWixBirthdayPricingClaim,
  WIX_BIRTHDAY_CLAIM_REUSE_MS,
  WixBirthdayClaimContactError,
} from '@/lib/booking/client/wix-birthday-claim';
import { WIX_EMAIL_PATTERN } from '@/lib/wix/checkout-prefill';
import { parseWixBirthdayClaimRequest } from '@/lib/wix/birthday-pricing-server';
import { RateLimitUnavailableError } from '@/lib/security/rate-limit';

const config = {
  claimFieldId: 'a4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  claimSecret: 'birthday-pricing-secret-that-is-longer-than-thirty-two-bytes',
  providerAppId: 'b4722fd-b7a0-4df0-b01d-b9b81f01bd11',
  providerPublicKey: '-----BEGIN PUBLIC KEY-----\nkey\n-----END PUBLIC KEY-----',
};

const SELECTION = { packageId: 'pkg-captain-60', birthDate: '1990-11-25', flightDate: '2026-11-13' };
const CLAIM_REQUEST = { ...SELECTION, email: '  Captain@Example.com ', phone: '050-123 4567' };
const ISSUED = { ok: true, applied: true, fieldId: config.claimFieldId, token: 'opaque-proof' };

function claimRequest(body: unknown = CLAIM_REQUEST, address: string | null = '203.0.113.7'): Request {
  return apiRequest('/api/wix/birthday/claim', { body, headers: address ? { 'x-forwarded-for': address } : {} });
}

async function claimStatuses(requests: Request[]): Promise<number[]> {
  const statuses: number[] = [];
  for (const request of requests) statuses.push((await issueClaim(request)).status);
  return statuses;
}

beforeEach(() => {
  vi.resetAllMocks();
  limiter.consume.mockImplementation((rule: RateLimitRule) => limiter.actual!.consumeRateLimit(rule));
  limiter.actual!.resetInMemoryRateLimitsForTests();
  pricing.getConfig.mockReturnValue(config);
  pricing.issueClaim.mockResolvedValue(ISSUED);
  pricing.wixAvailability.mockReturnValue(false);
  pricing.providerEnabled.mockReturnValue(false);
  pricing.enforceable.mockReturnValue(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /api/wix/birthday/claim', () => {
  it.each<{ name: string; setup?: () => void; req: () => Request; status: number; body: Record<string, unknown>; cacheControl?: string; expectNotIssued?: boolean }>([
    { name: 'unconfigured provider (503)', setup: () => { pricing.getConfig.mockReturnValue(null); }, req: () => apiRequest('/api/wix/birthday/claim', { body: {} }), status: 503, body: { error: 'Birthday pricing is temporarily unavailable.' }, cacheControl: 'private, no-store', expectNotIssued: true },
    { name: 'missing content-type (415)', req: () => apiRequest('/api/wix/birthday/claim', { rawBody: JSON.stringify(CLAIM_REQUEST) }), status: 415, body: { error: 'Send the request as application/json.' }, cacheControl: 'private, no-store', expectNotIssued: true },
    { name: 'text/plain body (415)', req: () => apiRequest('/api/wix/birthday/claim', { rawBody: JSON.stringify(CLAIM_REQUEST), headers: { 'content-type': 'text/plain' } }), status: 415, body: { error: 'Send the request as application/json.' }, cacheControl: 'private, no-store', expectNotIssued: true },
    { name: 'oversized body (413)', req: () => claimRequest({ ...CLAIM_REQUEST, padding: 'x'.repeat(8 * 1024) }), status: 413, body: { error: 'Request body is too large.' }, cacheControl: 'private, no-store', expectNotIssued: true },
    { name: 'malformed JSON (400)', req: () => apiRequest('/api/wix/birthday/claim', { rawBody: '{', headers: { 'content-type': 'application/json' } }), status: 400, body: { error: 'Invalid JSON request body.' }, cacheControl: 'private, no-store', expectNotIssued: true },
    { name: 'missing email (400)', req: () => { const { email: _e, ...rest } = CLAIM_REQUEST; return claimRequest(rest); }, status: 400, body: { error: 'Use a valid birthday, flight selection and email.' }, expectNotIssued: true },
    { name: 'invalid email (400)', req: () => claimRequest({ ...CLAIM_REQUEST, email: 'not-an-email' }), status: 400, body: { error: 'Use a valid birthday, flight selection and email.' }, expectNotIssued: true },
    { name: 'blank packageId (400)', req: () => claimRequest({ ...CLAIM_REQUEST, packageId: '' }), status: 400, body: { error: 'Use a valid birthday, flight selection and email.' }, expectNotIssued: true },
    { name: 'non-qualifying date (200 applied:false)', setup: () => { pricing.issueClaim.mockResolvedValueOnce({ ok: true, applied: false }); }, req: () => claimRequest(), status: 200, body: { applied: false } },
    { name: 'issuer outage (503)', setup: () => { pricing.issueClaim.mockRejectedValueOnce(new Error('unavailable')); }, req: () => claimRequest(), status: 503, body: { error: 'Birthday pricing is temporarily unavailable.' } },
  ])('handles $name', async ({ setup, req, status, body, cacheControl, expectNotIssued }) => {
    setup?.();
    const response = await readJson<Record<string, unknown>>(await issueClaim(req()));
    expect(response).toMatchObject({ status, body });
    if (cacheControl) expect(response.headers.get('cache-control')).toBe(cacheControl);
    if (expectNotIssued) {
      expect(pricing.issueClaim).not.toHaveBeenCalled();
      expect(limiter.consume).not.toHaveBeenCalled();
    }
  });

  it('normalizes email & phone for issuer, refuses ineligible dates, and returns opaque proof without DOB', async () => {
    pricing.issueClaim.mockResolvedValueOnce({ ok: false, reason: 'invalid-birthday' });
    expect(await readJson(await issueClaim(claimRequest()))).toMatchObject({
      status: 400, body: { error: 'Use a valid birthday, flight selection and email.' },
    });
    expect(pricing.issueClaim).toHaveBeenCalledWith({ ...SELECTION, email: 'captain@example.com', phone: '050-123 4567' }, { config });

    const ok = await readJson<{ applied: boolean; fieldId: string; token: string }>(await issueClaim(claimRequest()));
    expect(ok).toMatchObject({ status: 200, body: { applied: true, fieldId: config.claimFieldId, token: 'opaque-proof' } });
    expect(ok.headers.get('cache-control')).toBe('private, no-store');
    expect(JSON.stringify(ok.body)).not.toContain('1990');
  });
});

describe('POST /api/wix/birthday/claim issuance limits', () => {
  // A fixed clock 30 seconds into a window, so no test straddles a window boundary.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-15T12:00:30.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('enforces per-IP (10/10m), per-email case-insensitive (5/1h), and shared unknown-client (60/10m) ceilings', async () => {
    const ipReqs = Array.from({ length: 11 }, (_, index) => claimRequest({ ...CLAIM_REQUEST, email: `pilot${index}@example.com` }));
    expect(await claimStatuses(ipReqs.slice(0, 10))).toEqual(Array(10).fill(200));
    const refusedIp = await readJson<{ error: string }>(await issueClaim(ipReqs[10]!));
    expect(refusedIp).toMatchObject({ status: 429, body: { error: 'Too many birthday pricing requests. Please wait and try again.' } });
    expect([refusedIp.headers.get('retry-after'), refusedIp.headers.get('cache-control')]).toEqual(['570', 'no-store']);
    expect(pricing.issueClaim).toHaveBeenCalledTimes(10);
    expect((await issueClaim(claimRequest({ ...CLAIM_REQUEST, email: 'pilot10@example.com' }, '198.51.100.9'))).status).toBe(200);

    limiter.actual!.resetInMemoryRateLimitsForTests();
    pricing.issueClaim.mockClear();
    const emails = ['captain@example.com', ' CAPTAIN@example.com', 'Captain@Example.com ', 'captain@EXAMPLE.com', 'captain@example.com'];
    expect(await claimStatuses(emails.map((email, index) => claimRequest({ ...CLAIM_REQUEST, email }, `203.0.113.${index + 1}`)))).toEqual(Array(5).fill(200));
    const refusedEmail = await issueClaim(claimRequest(CLAIM_REQUEST, '203.0.113.99'));
    expect([refusedEmail.status, refusedEmail.headers.get('retry-after')]).toEqual([429, '3570']);
    expect(pricing.issueClaim).toHaveBeenCalledTimes(5);

    limiter.actual!.resetInMemoryRateLimitsForTests();
    const sharedReqs = Array.from({ length: 61 }, (_, index) => claimRequest({ ...CLAIM_REQUEST, email: `anon${index}@example.com` }, null));
    expect(await claimStatuses(sharedReqs.slice(0, 60))).toEqual(Array(60).fill(200));
    expect((await issueClaim(sharedReqs[60]!)).status).toBe(429);
  });

  it.each([
    ['RateLimitUnavailableError', new RateLimitUnavailableError()],
    ['unexpected limiter error', new Error('driver exploded')],
  ] as const)('fails closed (503, no-store) without logging PII on %s', async (_label, err) => {
    limiter.consume.mockRejectedValue(err);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await readJson<{ error: string }>(await issueClaim(claimRequest()));
    expect(response).toMatchObject({ status: 503, body: { error: 'Birthday pricing is temporarily unavailable.' } });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(pricing.issueClaim).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(log.mock.calls[0], Object.getOwnPropertyNames(new Error()));
    for (const secret of ['203.0.113.7', 'captain@example.com', 'Captain@Example.com', '050-123 4567', '1990-11-25']) {
      expect(logged).not.toContain(secret);
    }
  });
});

describe('browser birthday claim request', () => {
  const FIELD = { fieldId: config.claimFieldId, token: 'opaque-proof' };
  const INPUT = { ...SELECTION, pilotEmail: ' Captain@Example.com ', pilotPhone: '050-123 4567' };

  function issuingFetch() {
    const fetchMock = vi.fn(async (_input: string, _init?: RequestInit) => Response.json({ applied: true, ...FIELD }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('sends the normalized email and the phone, which the route hands to the issuer', async () => {
    const fetchMock = vi.fn((input: string, init?: RequestInit) => issueClaim(new Request(new URL(input, TEST_ORIGIN), init)));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      requestWixBirthdayPricingClaim({ ...SELECTION, pilotEmail: ' Captain@Example.com ', pilotPhone: ' 050-123 4567 ' }, 'pricing failed')
    ).resolves.toEqual({ fieldId: config.claimFieldId, token: 'opaque-proof' });
    expect(fetchMock).toHaveBeenCalledWith('/api/wix/birthday/claim', expect.objectContaining({ method: 'POST' }));
    expect(pricing.issueClaim).toHaveBeenCalledWith({ ...SELECTION, email: 'captain@example.com', phone: '050-123 4567' }, { config });
  });

  it('throws the given message unless a claim was issued, and keeps no failed answer', async () => {
    const requester = createWixBirthdayClaimRequester();
    for (const response of [
      Response.json({ error: 'Too many birthday pricing requests. Please wait and try again.' }, { status: 429 }),
      Response.json({ applied: false }),
      new Response('not json', { status: 200 }),
    ]) {
      vi.stubGlobal('fetch', vi.fn(async () => response));
      await expect(requester.request({ ...SELECTION, pilotEmail: 'a@example.com' }, 'pricing failed')).rejects.toThrow('pricing failed');
    }
    // None of those answers was kept: the next request asks again and gets the claim.
    const fetchMock = issuingFetch();
    await expect(requester.request({ ...SELECTION, pilotEmail: 'a@example.com' }, 'pricing failed')).resolves.toEqual(FIELD);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks once for many drafts while the package, flight date, birthday and contact are unchanged', async () => {
    const fetchMock = issuingFetch();
    const requester = createWixBirthdayClaimRequester({ now: () => 0 });
    // Five drafts (a changed slot, notes or applied code), with the email typed in other letter cases.
    const results = await Promise.all(
      ['  Captain@Example.com ', 'captain@example.com', 'CAPTAIN@EXAMPLE.COM', 'Captain@example.com', 'captain@Example.com'].map((pilotEmail) =>
        requester.request({ ...INPUT, pilotEmail }, 'pricing failed')
      )
    );
    expect(results).toEqual(Array(5).fill(FIELD));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Each changed input asks for a new claim.
    const changes = [
      { pilotEmail: 'other@example.com' },
      { pilotPhone: '052-765 4321' },
      { birthDate: '1990-11-26' },
      { packageId: 'pkg-ultimate-90' },
      { flightDate: '2026-11-14' },
    ];
    for (const [index, change] of changes.entries()) {
      await requester.request({ ...INPUT, ...change }, 'pricing failed');
      expect(fetchMock, JSON.stringify(change)).toHaveBeenCalledTimes(index + 2);
    }
    const bodies = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as Record<string, string>);
    expect(bodies[1]).toMatchObject({ email: 'other@example.com' });
  });

  it('asks again once the kept claim is no longer comfortably unexpired', async () => {
    const fetchMock = issuingFetch();
    let now = 1_000_000;
    const requester = createWixBirthdayClaimRequester({ now: () => now });
    expect(WIX_BIRTHDAY_CLAIM_REUSE_MS).toBeLessThanOrEqual(5 * 60 * 1_000);

    await requester.request(INPUT, 'pricing failed');
    now += WIX_BIRTHDAY_CLAIM_REUSE_MS - 1;
    await requester.request(INPUT, 'pricing failed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    now += 1;
    await requester.request(INPUT, 'pricing failed');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('refuses to ask for a claim with an email the route would refuse', async () => {
    const fetchMock = issuingFetch();
    const requester = createWixBirthdayClaimRequester();
    for (const pilotEmail of ['', '   ', 'not-an-email', 'pilot@localhost']) {
      await expect(requester.request({ ...INPUT, pilotEmail }, 'pricing failed')).rejects.toBeInstanceOf(WixBirthdayClaimContactError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('checks the email by the same rule as the claim route', () => {
    // The route validates with zod's email(); the browser carries the same pattern.
    expect(WIX_EMAIL_PATTERN.source).toBe(z.regexes.email.source);
    const samples = [
      'captain@example.com',
      '  Captain@Example.com ',
      'first.last+tag@sub.example.co.il',
      "o'neil@example.org",
      'pilot@localhost',
      'a@b',
      'a@b.c',
      '.lead@example.com',
      'two..dots@example.com',
      'no-at-sign',
      'space in@example.com',
      `${'a'.repeat(243)}@example.com`,
      `${'a'.repeat(242)}@example.com`,
      '',
    ];
    for (const email of samples) {
      expect(isWixBirthdayClaimEmail(email), email).toBe(parseWixBirthdayClaimRequest({ ...SELECTION, email }) !== null);
    }
  });
});

describe('POST /api/wix/birthday-pricing/v1/calculate-price', () => {
  const postCalc = (rawBody = 'signed-wix-jwt') =>
    calculatePrice(apiRequest('/api/wix/birthday-pricing/v1/calculate-price', { rawBody }));

  it('returns the provider price only for a priceable booking', async () => {
    const booking = { bookedEntity: { slot: { serviceId: 'service' } } };
    pricing.verifyBooking.mockResolvedValue(booking);
    pricing.calculate.mockResolvedValue({ ok: true, calculatedPrice: 807, birthdayApplied: true });
    const response = await readJson<{ calculatedPrice: number }>(await postCalc());
    expect(response).toMatchObject({ status: 200, body: { calculatedPrice: 807 } });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(pricing.calculate).toHaveBeenCalledWith(booking, { config });
  });

  it.each<{ name: string; setup: () => void; status: number; error: string }>([
    { name: 'unauthenticated request', setup: () => { pricing.verifyBooking.mockResolvedValue(null); }, status: 401, error: 'Invalid Wix pricing-provider request.' },
    {
      name: 'off-grid departure',
      setup: () => {
        pricing.verifyBooking.mockResolvedValue({ bookedEntity: { slot: { serviceId: 'service' } } });
        pricing.calculate.mockResolvedValue({ ok: false, code: 'off-grid-departure' });
      },
      status: 400, error: 'Wix booking could not be priced.',
    },
    {
      name: 'unsupported service',
      setup: () => { pricing.verifyBooking.mockResolvedValue({}); pricing.calculate.mockResolvedValue({ ok: false, code: 'unsupported-service' }); },
      status: 400, error: 'Wix booking could not be priced.',
    },
    {
      name: 'calculator outage',
      setup: () => { pricing.verifyBooking.mockResolvedValue({}); pricing.calculate.mockRejectedValue(new Error('offline')); },
      status: 503, error: 'Pricing provider is temporarily unavailable.',
    },
    {
      name: 'non-Error calculator throw',
      setup: () => { pricing.verifyBooking.mockResolvedValue({}); pricing.calculate.mockRejectedValue('offline-raw'); },
      status: 503, error: 'Pricing provider is temporarily unavailable.',
    },
    { name: 'missing provider config', setup: () => { pricing.getConfig.mockReturnValue(null); }, status: 503, error: 'Pricing provider is not configured.' },
  ])('maps $name to HTTP $status', async ({ setup, status, error }) => {
    setup();
    const response = await readJson<{ error: string; calculatedPrice?: number }>(await postCalc('signed'));
    expect(response).toMatchObject({ status, body: { error } });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.body.calculatedPrice).toBeUndefined();
  });

  it('returns 413 with Cache-Control: private, no-store on oversized raw body and 403 on cross-origin claim', async () => {
    const res = await calculatePrice(
      new Request('https://simdream.co.il/api/wix/birthday-pricing/v1/calculate-price', {
        method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'x'.repeat(70 * 1024),
      })
    );
    expect(res.status).toBe(413);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(pricing.verifyBooking).not.toHaveBeenCalled();

    const crossOrigin = await issueClaim(
      new Request('https://simdream.co.il/api/wix/birthday/claim', {
        method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{}',
      })
    );
    expect(crossOrigin.status).toBe(403);
  });
});

describe('GET /api/offers/capabilities', () => {
  it('reports false when Wix availability is off and passes through the dynamic provider capability when on', async () => {
    pricing.wixAvailability.mockReturnValueOnce(false).mockReturnValueOnce(true);
    pricing.providerEnabled.mockReturnValue(true);
    pricing.enforceable.mockReturnValueOnce(true);

    const offline = await readJson<{ birthdayDiscountEnforceable: boolean; wixBirthdayPricingProviderEnabled: boolean }>(await capabilities());
    const wix = await readJson<{ birthdayDiscountEnforceable: boolean; wixBirthdayPricingProviderEnabled: boolean }>(await capabilities());

    expect(offline).toMatchObject({ status: 200, body: { birthdayDiscountEnforceable: false, wixBirthdayPricingProviderEnabled: false } });
    expect(wix).toMatchObject({ status: 200, body: { birthdayDiscountEnforceable: true, wixBirthdayPricingProviderEnabled: true } });
    expect(offline.headers.get('cache-control')).toContain('s-maxage=60');
    expect(pricing.enforceable).toHaveBeenCalledTimes(1);
    expect(pricing.enforceable).toHaveBeenCalledWith({ wixAuthoritative: true, wixPathCanEnforce: true });
  });
});
