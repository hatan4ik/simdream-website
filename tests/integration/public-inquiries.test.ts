import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST as contactPost } from '@/app/api/contact/route';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import * as rateLimit from '@/lib/security/rate-limit';
import * as sendgrid from '@/lib/sendgrid';
import { resetManagedWixAppAuthForTests } from '@/lib/wix/managed-app-auth';
import { loadApp, validConsentBody, type TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { createWixMockRouter } from '../unit/_support/wix-mock-harness';
import {
  errorBody,
  expectContract,
  groundSchoolInquiryCreated,
  validationErrorBody,
  workshopCreated,
} from './contracts';

function workshopBody(overrides: Record<string, unknown> = {}) {
  return {
    companyName: 'Contract Probe Ltd',
    contactName: 'Dana Probe',
    email: 'dana@probe.test',
    phone: '+972501112233',
    teamSize: 8,
    targetDate: '2026-12-20',
    primaryGoal: 'team_communication',
    message: 'Leadership offsite for the platform team.',
    ...overrides,
  };
}

function groundSchoolBody(overrides: Record<string, unknown> = {}) {
  return {
    fullName: 'Dana Candidate',
    email: 'dana.candidate@example.test',
    phone: '+972501112233',
    pathway: 'faa',
    modality: 'hybrid',
    focusTopics: 'Weather charts and oral-answer practice.',
    consent: true,
    ...overrides,
  };
}

const CONTACT_BODY = {
  name: 'Dana Probe',
  email: 'dana@probe.test',
  phone: '+972501112233',
  subject: 'World Route or Adventure Request',
  message: 'Please help us plan a 90-minute flight experience.',
};

type SendgridInquiryFn = 'sendWorkshopInquiryEmail' | 'sendGroundSchoolInquiryEmail' | 'sendContactInquiryEmail';

type InquiryEndpoint = {
  label: string;
  path: string;
  loadPost: (app: TestApp) => Promise<(req: Request) => Promise<Response>>;
  body: (overrides?: Record<string, unknown>) => Record<string, unknown>;
  sendgridFn: SendgridInquiryFn;
  successStatus: number;
  unconfiguredErrorRe: RegExp;
  rateLimitErrorLog?: string;
};

const INQUIRY_ENDPOINTS: InquiryEndpoint[] = [
  {
    label: 'POST /api/workshops',
    path: '/api/workshops',
    loadPost: async (app) => (await app.routes.workshops()).POST,
    body: (o) => workshopBody(o),
    sendgridFn: 'sendWorkshopInquiryEmail',
    successStatus: 201,
    unconfiguredErrorRe: /unable to submit|temporarily unavailable/i,
  },
  {
    label: 'POST /api/ground-school/inquiries',
    path: '/api/ground-school/inquiries',
    loadPost: async (app) => (await app.routes.groundSchoolInquiries()).POST,
    body: (o) => groundSchoolBody(o),
    sendgridFn: 'sendGroundSchoolInquiryEmail',
    successStatus: 201,
    unconfiguredErrorRe: /unable to send|temporarily unavailable/i,
    rateLimitErrorLog: 'Ground School rate limiter failed',
  },
  {
    label: 'POST /api/contact',
    path: '/api/contact',
    loadPost: async () => (await import('@/app/api/contact/route')).POST,
    body: (o) => ({ ...CONTACT_BODY, ...o }),
    sendgridFn: 'sendContactInquiryEmail',
    successStatus: 202,
    unconfiguredErrorRe: /unable to deliver/i,
  },
];

async function postRaw(
  endpoint: InquiryEndpoint,
  app: TestApp,
  init: { rawBody?: string; body?: unknown; headers?: Record<string, string> }
) {
  const POST = await endpoint.loadPost(app);
  const headers = { 'x-forwarded-for': '203.0.113.11', ...init.headers };
  return readJson(await POST(apiRequest(endpoint.path, { method: 'POST', ...init, headers })));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each(INQUIRY_ENDPOINTS)('$label shared handlePublicInquiry guards', (endpoint) => {
  it('rejects malformed JSON with 400', async () => {
    const app = await loadApp({ reuseModules: true });
    const response = await postRaw(endpoint, app, { rawBody: '{', headers: { 'content-type': 'application/json' } });

    expect(response.status).toBe(400);
    expect(expectContract(errorBody, response.body).error).toBe('Invalid JSON request body.');
  });

  it.each<{ name: string; headers: Record<string, string> }>([
    { name: 'no content type', headers: {} },
    { name: 'text/plain', headers: { 'content-type': 'text/plain' } },
    { name: 'a form encoding', headers: { 'content-type': 'application/x-www-form-urlencoded' } },
  ])('answers 415 private, no-store to a body sent with $name', async ({ headers }) => {
    const app = await loadApp({ reuseModules: true });
    const response = await postRaw(endpoint, app, { rawBody: JSON.stringify(endpoint.body()), headers });

    expect(response.status).toBe(415);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(expectContract(errorBody, response.body).error).toBe('Send the request as application/json.');
  });

  it.each<{ name: string; headers: Record<string, string> }>([
    { name: 'a foreign Origin', headers: { origin: 'https://evil.example' } },
    { name: 'a lookalike Origin on another port', headers: { origin: 'http://localhost:4000' } },
    { name: 'an unparseable Origin', headers: { origin: 'not a url' } },
    { name: 'Sec-Fetch-Site: cross-site', headers: { 'sec-fetch-site': 'cross-site' } },
  ])('refuses a cross-site browser request ($name) with 403', async ({ headers }) => {
    const app = await loadApp({ reuseModules: true });
    const response = await postRaw(endpoint, app, { body: endpoint.body(), headers });

    expect(response.status).toBe(403);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(expectContract(errorBody, response.body).error).toBe('Cross-origin requests are not allowed.');
  });

  it('throttles the sixth valid request from one client address with 429', async () => {
    const app = await loadApp({ reuseModules: true });
    const sg = await import('@/lib/sendgrid');
    vi.spyOn(sg, endpoint.sendgridFn).mockResolvedValue({ success: true, message: 'Delivered.' });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await postRaw(endpoint, app, { body: endpoint.body({ email: `valid-${attempt}@example.test` }) })).status).toBe(endpoint.successStatus);
    }

    const limited = await postRaw(endpoint, app, { body: endpoint.body({ email: 'limited@example.test' }) });
    expect(limited.status).toBe(429);
    expect(expectContract(errorBody, limited.body).error).toMatch(/too many/i);
    expect(limited.headers.get('retry-after')).toMatch(/^\d+$/);
  });

  it('fails closed with 503 when SendGrid is unconfigured in production and delivers when configured', async () => {
    // NODE_ENV flip requires fresh module isolation on the unconfigured check.
    const unconfigured = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', SENDGRID_API_KEY: '' } });
    const failRes = await postRaw(endpoint, unconfigured, { body: endpoint.body() });
    expect(failRes.status).toBe(503);
    expect(failRes.headers.get('cache-control')).toBe('no-store');
    expect(expectContract(errorBody, failRes.body).error).toMatch(endpoint.unconfiguredErrorRe);

    const configured = await loadApp({ reuseModules: true, env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', SENDGRID_API_KEY: 'SG.fixture' } });
    const sg = await import('@/lib/sendgrid');
    const spy = vi.spyOn(sg, endpoint.sendgridFn).mockResolvedValue({ success: true, message: 'Delivered.' });
    const okRes = await postRaw(endpoint, configured, { body: endpoint.body() });
    expect(okRes.status).toBe(endpoint.successStatus);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('POST /api/workshops (public inquiry)', () => {
  const endpoint = INQUIRY_ENDPOINTS[0]!;

  it('accepts an inquiry with 201 and answers only its id and status', async () => {
    const app = await loadApp({ reuseModules: true });
    const response = await postRaw(endpoint, app, { body: workshopBody({ companyName: '  Contract Probe Ltd  ' }) });

    expect(response.status).toBe(201);
    expectContract(workshopCreated, response.body);
  });

  it.each([
    { name: 'a team of zero', overrides: { teamSize: 0 }, field: 'teamSize' },
    { name: 'a team larger than 500', overrides: { teamSize: 501 }, field: 'teamSize' },
    { name: 'a fractional team size', overrides: { teamSize: 2.5 }, field: 'teamSize' },
    { name: 'an unknown goal', overrides: { primaryGoal: 'fun' }, field: 'primaryGoal' },
    { name: 'an invalid email', overrides: { email: 'dana-at-probe' }, field: 'email' },
    { name: 'a too-short phone', overrides: { phone: '12' }, field: 'phone' },
    { name: 'a non-ISO target date', overrides: { targetDate: '20/12/2026' }, field: 'targetDate' },
    { name: 'a blank company name', overrides: { companyName: '  ' }, field: 'companyName' },
    { name: 'a message over 2,000 characters', overrides: { message: 'x'.repeat(2_001) }, field: 'message' },
  ])('rejects $name with 400 and a field error', async ({ overrides, field }) => {
    const app = await loadApp({ reuseModules: true });
    const response = await postRaw(endpoint, app, { body: workshopBody(overrides) });

    expect(response.status).toBe(400);
    expect(Object.keys(expectContract(validationErrorBody, response.body).fields)).toContain(field);
  });

  it('answers a filled honeypot without spending allowance or logging PII, then throttles after 5 real hits', async () => {
    const app = await loadApp({ reuseModules: true });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const trapped = await postRaw(endpoint, app, {
        body: workshopBody({ companyName: 'Leaky Trap Ltd', [HONEYPOT_FIELD]: 'https://spam.example' }),
      });
      expect(trapped.status).toBe(201);
      expectContract(workshopCreated, trapped.body);
    }
    expect(warn).toHaveBeenCalledWith('Workshop inquiry honeypot tripped.');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Leaky Trap');

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await postRaw(endpoint, app, { body: workshopBody({ email: `real-${attempt}@probe.test` }) })).status).toBe(201);
    }
    expect((await postRaw(endpoint, app, { body: workshopBody() })).status).toBe(429);
  });
});

describe('POST /api/ground-school/inquiries (public cohort-details request)', () => {
  const endpoint = INQUIRY_ENDPOINTS[1]!;

  it('accepts a consented request in local test mode without accepting a price, payment or seat', async () => {
    const app = await loadApp({ reuseModules: true });
    const response = await postRaw(endpoint, app, { body: groundSchoolBody({ fullName: '  Dana Candidate  ' }) });

    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expectContract(groundSchoolInquiryCreated, response.body);
  });

  it.each([
    { name: 'missing consent', overrides: { consent: false }, field: 'consent' },
    { name: 'an unknown pathway', overrides: { pathway: 'caa' }, field: 'pathway' },
    { name: 'an unknown format', overrides: { modality: 'remote' }, field: 'modality' },
    { name: 'an invalid email', overrides: { email: 'not-an-email' }, field: 'email' },
    { name: 'a blank name', overrides: { fullName: '  ' }, field: 'fullName' },
    { name: 'too much focus text', overrides: { focusTopics: 'x'.repeat(2_001) }, field: 'focusTopics' },
  ])('rejects $name with 400 and a field error', async ({ overrides, field }) => {
    const app = await loadApp({ reuseModules: true });
    const response = await postRaw(endpoint, app, { body: groundSchoolBody(overrides) });

    expect(response.status).toBe(400);
    expect(Object.keys(expectContract(validationErrorBody, response.body).fields)).toContain(field);
  });

  it('fails closed on rate-limiter errors', async () => {
    const app = await loadApp({ reuseModules: true });
    const rl = await import('@/lib/security/rate-limit');
    vi.spyOn(rl, 'consumeRateLimit').mockRejectedValueOnce(new Error('rate limiter unavailable'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const rlRes = await postRaw(endpoint, app, { body: groundSchoolBody() });
    expect(rlRes.status).toBe(503);
    expect(expectContract(errorBody, rlRes.body).error).toMatch(/temporarily unavailable/i);
    expect(consoleError).toHaveBeenCalledWith('Ground School rate limiter failed');
  });

  it('delivers via both SendGrid and Wix Forms + Contacts labeling, and degrades gracefully when one backend fails', async () => {
    resetManagedWixAppAuthForTests();
    const app = await loadApp({
      reuseModules: true,
      env: {
        NODE_ENV: 'production',
        ALLOW_IN_MEMORY_STORE: '',
        SENDGRID_API_KEY: 'SG.fixture',
        WIX_CLIENT_ID: 'wix-client-id',
        WIX_CLIENT_SECRET: 'wix-client-secret',
        WIX_CLIENT_INSTANCE_ID: 'wix-instance-id',
      },
    });
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const sg = await import('@/lib/sendgrid');
    vi.spyOn(sg, 'sendGroundSchoolInquiryEmail')
      .mockResolvedValueOnce({ success: true, message: 'Delivered.' })
      .mockResolvedValueOnce({ success: true, message: 'Delivered.' })
      .mockResolvedValueOnce({ success: false, message: 'Unavailable.' })
      .mockResolvedValueOnce({ success: false, message: 'Unavailable.' });
    let wixMode: 'ok' | 'fail' | 'no-contact' = 'ok';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/oauth2/token')) {
        return new Response(JSON.stringify({ access_token: 'app-token', expires_in: 3600 }), { status: 200 });
      }
      if (url.includes('/form-submission-service/v4/submissions')) {
        if (wixMode === 'fail') return new Response('Down', { status: 503 });
        return new Response(
          JSON.stringify({ submission: { id: 'sub-1', ...(wixMode === 'ok' ? { contactId: 'contact-1' } : {}) } }),
          { status: 200 }
        );
      }
      if (url.endsWith('/contacts/v4/labels')) {
        expect(init?.signal).toBeInstanceOf(AbortSignal);
        return new Response(JSON.stringify({ label: { key: 'custom.ground-school' } }), { status: 200 });
      }
      if (url.includes('/contacts/v4/contacts/contact-1/labels')) {
        expect(init?.signal).toBeInstanceOf(AbortSignal);
        return new Response(JSON.stringify({}), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });

    const bothOk = await postRaw(endpoint, app, { body: groundSchoolBody({ fullName: 'Dana' }), headers: { 'x-forwarded-for': '203.0.113.49' } });
    expect(bothOk.status).toBe(201);
    const calledUrls = fetchMock.mock.calls.map(([req]) => (typeof req === 'string' ? req : req.toString()));
    expect(calledUrls.some((u) => u.includes('/form-submission-service/v4/submissions'))).toBe(true);
    expect(calledUrls.some((u) => u.includes('/contacts/v4/contacts/contact-1/labels'))).toBe(true);
    const submissionCall = fetchMock.mock.calls.find(([req]) =>
      (typeof req === 'string' ? req : req.toString()).includes('/form-submission-service/v4/submissions')
    );
    const submissionPayload = JSON.parse(String((submissionCall?.[1] as RequestInit | undefined)?.body ?? '{}')) as {
      submission?: { submissions?: Record<string, string> };
    };
    expect(submissionPayload.submission?.submissions?.first_name).toBe('Dana');
    expect(submissionPayload.submission?.submissions?.last_name).toBeUndefined();

    wixMode = 'fail';
    expect((await postRaw(endpoint, app, { body: groundSchoolBody(), headers: { 'x-forwarded-for': '203.0.113.50' } })).status).toBe(201);
    expect(warnSpy).toHaveBeenCalledWith('Ground School Wix Form submission degraded; SendGrid delivery succeeded.');

    wixMode = 'no-contact';
    expect((await postRaw(endpoint, app, { body: groundSchoolBody(), headers: { 'x-forwarded-for': '203.0.113.51' } })).status).toBe(201);
    expect(warnSpy).toHaveBeenCalledWith('Ground School SendGrid notification degraded; Wix Form submission succeeded.');

    wixMode = 'fail';
    const bothFailed = await postRaw(endpoint, app, { body: groundSchoolBody(), headers: { 'x-forwarded-for': '203.0.113.52' } });
    expect(bothFailed.status).toBe(503);
    expect(bothFailed.headers.get('cache-control')).toBe('no-store');
    expect(expectContract(errorBody, bothFailed.body).error).toMatch(/unable to send/i);
  });
});

describe('POST /api/ground-school/checkout (Wix Cart V2 hosted registration payment)', () => {
  function checkoutBody(overrides: Record<string, unknown> = {}) {
    return {
      fullName: 'Dana Candidate',
      email: 'dana.candidate@example.test',
      phone: '+972501112233',
      pathway: 'faa',
      modality: 'hybrid',
      consent: validConsentBody('en'),
      ...overrides,
    };
  }

  async function submitCheckout(
    app: TestApp,
    body: unknown,
    headers: Record<string, string> = { 'x-forwarded-for': '203.0.113.11' }
  ) {
    const { POST } = await app.routes.groundSchoolCheckout();
    return readJson(await POST(apiRequest('/api/ground-school/checkout', { body, headers })));
  }

  it('rejects non-JSON (415), malformed JSON (400), missing consent (400), and unconfigured Wix Headless (503)', async () => {
    const app = await loadApp({ reuseModules: true });
    const { POST } = await app.routes.groundSchoolCheckout();

    expect((await readJson(await POST(apiRequest('/api/ground-school/checkout', {
      rawBody: JSON.stringify(checkoutBody()),
      headers: { 'content-type': 'text/plain', 'x-forwarded-for': '203.0.113.10' },
    })))).status).toBe(415);

    const malformed = await readJson(await POST(apiRequest('/api/ground-school/checkout', {
      rawBody: '{',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.10' },
    })));
    expect(malformed.status).toBe(400);
    expect(expectContract(errorBody, malformed.body).error).toBe('Invalid JSON request body.');

    const invalid = await submitCheckout(app, checkoutBody({ consent: { ...checkoutBody().consent, rulesAccepted: false } }));
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get('cache-control')).toBe('private, no-store');
    expect(Object.keys(expectContract(validationErrorBody, invalid.body).fields)).toContain('consent.rulesAccepted');

    const unavailable = await submitCheckout(app, checkoutBody());
    expect(unavailable.status).toBe(503);
    expect(unavailable.headers.get('cache-control')).toBe('private, no-store');
    expect(expectContract(errorBody, unavailable.body).error).toMatch(/temporarily unavailable/i);
  });

  it('creates a Wix Stores Cart V2 with customer & consent note, returns hosted checkout URL, and fails closed on consent patch failure', async () => {
    const app = await loadApp({ reuseModules: true, env: { NEXT_PUBLIC_WIX_CLIENT_ID: 'wix-visitor-client' } });
    let patchShouldFail = false;
    createWixMockRouter({
      oauthToken: 'visitor-token',
      routes: [
        { match: /\/ecom\/v2\/carts$/, method: 'POST', handle: { cart: { id: 'cart-gs-1' } } },
        {
          match: /\/ecom\/v2\/carts\/cart-gs-1$/,
          method: 'PATCH',
          handle: (call) => {
            if (patchShouldFail) return new Response('Upstream error', { status: 500 });
            const body = call.body as { cart?: { note?: string } };
            expect(body.cart?.note).toContain('Ground School (8w/60h)');
            expect(body.cart?.note).toContain('pathway=faa');
            return { cart: { id: 'cart-gs-1' } };
          },
        },
        { match: /\/ecom\/v1\/checkouts\/cart-gs-1$/, method: 'PATCH', handle: { checkout: { id: 'cart-gs-1' } } },
        { match: /\/ecom\/v2\/carts\/cart-gs-1\/get-checkout-url$/, method: 'POST', handle: { checkoutUrl: 'https://checkout.wix.com/gs-1' } },
      ],
    });

    const ok = await submitCheckout(app, checkoutBody());
    expect(ok.status).toBe(201);
    expect(ok.headers.get('cache-control')).toBe('private, no-store');
    expect(ok.body).toEqual({ kind: 'wix', url: 'https://checkout.wix.com/gs-1?lang=en', cartId: 'cart-gs-1', amountIls: 5_400 });

    patchShouldFail = true;
    const failedPatch = await submitCheckout(app, checkoutBody(), { 'x-forwarded-for': '203.0.113.12' });
    expect(failedPatch.status).toBe(503);
    expect(expectContract(errorBody, failedPatch.body).error).toMatch(/confirmation/i);

    const invalidPhone = await submitCheckout(app, checkoutBody({ phone: '123456' }), { 'x-forwarded-for': '203.0.113.13' });
    expect(invalidPhone.status).toBe(400);
    expect(invalidPhone.body).toMatchObject({ code: 'invalid_phone' });
  });

  it('rejects cross-origin requests (403), throttles bursts (429), and handles unexpected upstream errors safely (503)', async () => {
    const app = await loadApp({ reuseModules: true, env: { NEXT_PUBLIC_WIX_CLIENT_ID: 'wix-visitor-client' } });

    const crossOrigin = await submitCheckout(app, checkoutBody(), {
      'x-forwarded-for': '203.0.113.70',
      origin: 'https://evil.example',
      'sec-fetch-site': 'cross-site',
    });
    expect(crossOrigin.status).toBe(403);
    expect(crossOrigin.headers.get('cache-control')).toBe('private, no-store');

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const router = createWixMockRouter({
      oauthToken: 'visitor-token',
      routes: [{ match: /\/ecom\/v2\/carts$/, method: 'POST', handle: { cart: {} } }],
    });

    const unexpected = await submitCheckout(app, checkoutBody(), { 'x-forwarded-for': '203.0.113.71' });
    expect(unexpected.status).toBe(503);
    expect(expectContract(errorBody, unexpected.body).error).toMatch(/unable to open registration checkout/i);

    router.fetch.mockRejectedValueOnce('non-error-throw');
    expect((await submitCheckout(app, checkoutBody(), { 'x-forwarded-for': '203.0.113.72' })).status).toBe(503);

    for (let i = 0; i < 10; i += 1) await submitCheckout(app, checkoutBody(), { 'x-forwarded-for': '203.0.113.73' });
    expect((await submitCheckout(app, checkoutBody(), { 'x-forwarded-for': '203.0.113.73' })).status).toBe(429);
  });
});

describe('POST /api/contact', () => {
  async function submitContactMocked(
    body: unknown,
    options: {
      result?: { success: boolean; message: string };
      rateDecision?: { allowed: boolean; retryAfterSeconds: number };
      rateFailure?: 'unavailable' | 'unexpected';
    } = {}
  ) {
    await loadApp({ reuseModules: true });
    const sendContactInquiryEmail = vi
      .spyOn(sendgrid, 'sendContactInquiryEmail')
      .mockReset()
      .mockResolvedValue(options.result ?? { success: true, message: 'Delivered.' });
    vi.spyOn(rateLimit, 'rateLimitClientAddress').mockReset().mockReturnValue('203.0.113.24');
    const consumeRateLimit = vi
      .spyOn(rateLimit, 'consumeRateLimit')
      .mockReset()
      .mockImplementation(async () => {
        if (options.rateFailure === 'unavailable') throw new rateLimit.RateLimitUnavailableError();
        if (options.rateFailure === 'unexpected') throw new Error('rate limiter connection reset');
        return {
          allowed: options.rateDecision?.allowed ?? true,
          limit: 5,
          remaining: 4,
          retryAfterSeconds: options.rateDecision?.retryAfterSeconds ?? 1,
        };
      });
    const response = await readJson(await contactPost(apiRequest('/api/contact', { body })));
    return { response, sendContactInquiryEmail, consumeRateLimit };
  }

  it('delivers a valid inquiry, rejects invalid input, and hides provider or rate-limiter errors', async () => {
    const ok = await submitContactMocked({ ...CONTACT_BODY, name: '  Dana Probe  ' });
    expect(ok.response.status).toBe(202);
    expect(ok.response.body).toEqual({ accepted: true });
    expect(ok.sendContactInquiryEmail).toHaveBeenCalledWith({ ...CONTACT_BODY });

    const invalid = await submitContactMocked({ ...CONTACT_BODY, email: 'not-an-email' });
    expect(invalid.response.status).toBe(400);
    expect(Object.keys(expectContract(validationErrorBody, invalid.response.body).fields)).toContain('email');
    expect(invalid.sendContactInquiryEmail).not.toHaveBeenCalled();

    const fail = await submitContactMocked(CONTACT_BODY, { result: { success: false, message: 'provider socket ECONNRESET' } });
    expect(fail.response.status).toBe(503);
    expect(expectContract(errorBody, fail.response.body).error).toBe('Unable to deliver your message right now. Please try again later.');

    const throttled = await submitContactMocked(CONTACT_BODY, { rateDecision: { allowed: false, retryAfterSeconds: 321 } });
    expect(throttled.response.status).toBe(429);
    expect(throttled.response.headers.get('retry-after')).toBe('321');
    expect(throttled.sendContactInquiryEmail).not.toHaveBeenCalled();

    const unavailable = await submitContactMocked(CONTACT_BODY, { rateFailure: 'unavailable' });
    expect(unavailable.response.status).toBe(503);
    expect(unavailable.sendContactInquiryEmail).not.toHaveBeenCalled();

    const unexpected = await submitContactMocked(CONTACT_BODY, { rateFailure: 'unexpected' });
    expect(unexpected.response.status).toBe(503);
    expect(expectContract(errorBody, unexpected.response.body).error).toBe('Messages are temporarily unavailable. Please try again later.');
    expect(unexpected.sendContactInquiryEmail).not.toHaveBeenCalled();
  });

  it('cannot be evaded by rotating a spoofed leftmost x-forwarded-for entry with the real rate limiter', async () => {
    await loadApp({
      reuseModules: true,
      env: { VERCEL: '', RATE_LIMIT_CLIENT_IP_HEADER: '', RATE_LIMIT_TRUSTED_PROXY_HOPS: '' },
    });
    const sendContactInquiryEmail = vi
      .spyOn(sendgrid, 'sendContactInquiryEmail')
      .mockResolvedValue({ success: true, message: 'Delivered.' });
    const send = (forwardedFor: string) =>
      contactPost(apiRequest('/api/contact', { body: CONTACT_BODY, headers: { 'x-forwarded-for': forwardedFor } }));

    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      statuses.push((await send(`198.51.100.${attempt}, 203.0.113.24`)).status);
    }
    expect(statuses).toEqual([202, 202, 202, 202, 202, 429]);
    expect(sendContactInquiryEmail).toHaveBeenCalledTimes(5);
    expect((await send('198.51.100.1, 203.0.113.25')).status).toBe(202);
  });
});

// ---------------------------------------------------------------------------
// JSON body caps across all public POST routes (merged from json-body-caps.test.ts)
// ---------------------------------------------------------------------------

type CapHandler = (request: Request) => Promise<Response>;
interface CappedRoute { label: string; path: string; maxBytes: number; handler: (app: TestApp) => Promise<CapHandler>; }

const KIB = 1024;
const TOO_LARGE = { error: 'Request body is too large.' };
const pickPost = (mod: Record<string, unknown>) => mod.POST as CapHandler;

const CAPPED_ROUTES: CappedRoute[] = [
  { label: 'POST /api/checkout', path: '/api/checkout', maxBytes: 16 * KIB, handler: async (app) => pickPost(await app.routes.checkout()) },
  { label: 'POST /api/contact', path: '/api/contact', maxBytes: 8 * KIB, handler: async () => pickPost(await import('@/app/api/contact/route')) },
  { label: 'POST /api/workshops', path: '/api/workshops', maxBytes: 8 * KIB, handler: async (app) => pickPost(await app.routes.workshops()) },
  { label: 'POST /api/ground-school/inquiries', path: '/api/ground-school/inquiries', maxBytes: 16 * KIB, handler: async (app) => pickPost(await app.routes.groundSchoolInquiries()) },
  { label: 'POST /api/ground-school/checkout', path: '/api/ground-school/checkout', maxBytes: 16 * KIB, handler: async (app) => pickPost(await app.routes.groundSchoolCheckout()) },
  { label: 'POST /api/refund-requests', path: '/api/refund-requests', maxBytes: 16 * KIB, handler: async () => pickPost(await import('@/app/api/refund-requests/route')) },
  { label: 'POST /api/refund-requests/lookup', path: '/api/refund-requests/lookup', maxBytes: 16 * KIB, handler: async (app) => pickPost(await app.routes.refundRequestsLookup()) },
  {
    label: 'POST /api/subscriptions/checkout', path: '/api/subscriptions/checkout', maxBytes: 16 * KIB,
    handler: async () => {
      const post = pickPost(await import('@/app/api/subscriptions/checkout/route'));
      return (req) => post(new NextRequest(req));
    },
  },
  { label: 'POST /api/wix/bookings/checkout', path: '/api/wix/bookings/checkout', maxBytes: 16 * KIB, handler: async () => pickPost(await import('@/app/api/wix/bookings/checkout/route')) },
  { label: 'POST /api/wix/vouchers/verify', path: '/api/wix/vouchers/verify', maxBytes: 4 * KIB, handler: async () => pickPost(await import('@/app/api/wix/vouchers/verify/route')) },
];

const paddedJson = (bytes: number) => JSON.stringify({ padding: 'x'.repeat(bytes - JSON.stringify({ padding: '' }).length) });
const capReq = (route: CappedRoute, rawBody: string, headers: Record<string, string> = {}) =>
  apiRequest(route.path, { method: 'POST', rawBody, headers: { 'content-type': 'application/json', ...headers } });

describe.each(CAPPED_ROUTES)('$label body cap ($maxBytes bytes)', (route) => {
  it('refuses a body one byte over the cap with 413 (sent or declared) and passes exact cap to validation', async () => {
    const app = await loadApp({ reuseModules: true });
    const handler = await route.handler(app);

    for (const response of [
      await readJson(await handler(capReq(route, paddedJson(route.maxBytes + 1)))),
      await readJson(await handler(capReq(route, '{}', { 'content-length': String(route.maxBytes + 1) }))),
    ]) {
      expect(response.status).toBe(413);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(expectContract(errorBody, response.body)).toEqual(TOO_LARGE);
    }

    const atCap = paddedJson(route.maxBytes);
    expect(new TextEncoder().encode(atCap).byteLength).toBe(route.maxBytes);
    const exactRes = await readJson(await handler(capReq(route, atCap)));
    expect(exactRes.status).toBe(400);
    expect(exactRes.body).not.toEqual(TOO_LARGE);
  });
});
