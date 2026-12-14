import { afterEach, describe, expect, it, vi } from 'vitest';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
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

type InquiryEndpoint = {
  label: string;
  path: string;
  loadPost: (app: TestApp) => Promise<(req: Request) => Promise<Response>>;
  body: () => Record<string, unknown>;
};

const INQUIRY_ENDPOINTS: InquiryEndpoint[] = [
  {
    label: 'POST /api/workshops',
    path: '/api/workshops',
    loadPost: async (app) => (await app.routes.workshops()).POST,
    body: () => workshopBody(),
  },
  {
    label: 'POST /api/ground-school/inquiries',
    path: '/api/ground-school/inquiries',
    loadPost: async (app) => (await app.routes.groundSchoolInquiries()).POST,
    body: () => groundSchoolBody(),
  },
  {
    label: 'POST /api/contact',
    path: '/api/contact',
    loadPost: async () => (await import('@/app/api/contact/route')).POST,
    body: () => ({ ...CONTACT_BODY }),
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
  vi.doUnmock('@/lib/sendgrid');
  vi.doUnmock('@/lib/security/rate-limit');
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
  ])('answers 415 no-store to a body sent with $name', async ({ headers }) => {
    const app = await loadApp({ reuseModules: true });
    const response = await postRaw(endpoint, app, { rawBody: JSON.stringify(endpoint.body()), headers });

    expect(response.status).toBe(415);
    expect(response.headers.get('cache-control')).toBe('no-store');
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

  it('fails closed with 503 when SendGrid is unavailable in production and delivers when configured', async () => {
    const unconfigured = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '' } });
    const failRes = await postRaw(endpoint, unconfigured, { body: workshopBody() });
    expect(failRes.status).toBe(503);
    expect(failRes.headers.get('cache-control')).toBe('no-store');
    expect(expectContract(errorBody, failRes.body).error).toMatch(/unable to submit|temporarily unavailable/i);

    const configured = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', SENDGRID_API_KEY: 'SG.fixture' } });
    const sendWorkshopInquiryEmail = vi.fn().mockResolvedValue({ success: true, message: 'Delivered.' });
    vi.doMock('@/lib/sendgrid', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/sendgrid')>()),
      sendWorkshopInquiryEmail,
    }));
    const okRes = await postRaw(endpoint, configured, { body: workshopBody() });
    expect(okRes.status).toBe(201);
    expect(sendWorkshopInquiryEmail).toHaveBeenCalledTimes(1);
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

  it('throttles the sixth valid request from one client address', async () => {
    const app = await loadApp({ reuseModules: true });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await postRaw(endpoint, app, { body: groundSchoolBody({ email: `candidate-${attempt}@example.test` }) })).status).toBe(201);
    }

    const response = await postRaw(endpoint, app, { body: groundSchoolBody({ email: 'candidate-limited@example.test' }) });
    expect(response.status).toBe(429);
    expect(expectContract(errorBody, response.body).error).toMatch(/too many/i);
    expect(response.headers.get('retry-after')).toMatch(/^\d+$/);
  });

  it('fails closed in production without SendGrid, delivers when configured, and fails closed on rate-limiter errors', async () => {
    const unconfigured = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '' } });
    const failRes = await postRaw(endpoint, unconfigured, { body: groundSchoolBody() });
    expect(failRes.status).toBe(503);
    expect(failRes.headers.get('cache-control')).toBe('no-store');
    expect(expectContract(errorBody, failRes.body).error).toMatch(/unable to send|temporarily unavailable/i);

    const configured = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', SENDGRID_API_KEY: 'SG.fixture' } });
    const sendGroundSchoolInquiryEmail = vi.fn().mockResolvedValue({ success: true, message: 'Delivered.' });
    vi.doMock('@/lib/sendgrid', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/sendgrid')>()),
      sendGroundSchoolInquiryEmail,
    }));
    expect((await postRaw(endpoint, configured, { body: groundSchoolBody() })).status).toBe(201);
    expect(sendGroundSchoolInquiryEmail).toHaveBeenCalledTimes(1);
    vi.doUnmock('@/lib/sendgrid');

    const rlApp = await loadApp();
    vi.doMock('@/lib/security/rate-limit', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/security/rate-limit')>()),
      consumeRateLimit: vi.fn().mockRejectedValue(new Error('rate limiter unavailable')),
    }));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const rlRes = await postRaw(endpoint, rlApp, { body: groundSchoolBody() });
    expect(rlRes.status).toBe(503);
    expect(expectContract(errorBody, rlRes.body).error).toMatch(/temporarily unavailable/i);
    expect(consoleError).toHaveBeenCalledWith('Ground School rate limiter failed');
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
    vi.resetModules();
    const sendContactInquiryEmail = vi.fn(async () => options.result ?? { success: true, message: 'Delivered.' });
    class RateLimitUnavailableError extends Error {}
    const consumeRateLimit = vi.fn(async () => {
      if (options.rateFailure === 'unavailable') throw new RateLimitUnavailableError();
      if (options.rateFailure === 'unexpected') throw new Error('rate limiter connection reset');
      return options.rateDecision ?? { allowed: true, retryAfterSeconds: 1 };
    });
    vi.doMock('@/lib/sendgrid', () => ({ sendContactInquiryEmail }));
    vi.doMock('@/lib/security/rate-limit', () => ({
      consumeRateLimit,
      rateLimitClientAddress: () => '203.0.113.24',
      rateLimitHeaders: (decision: { retryAfterSeconds: number }) => ({
        'Retry-After': String(decision.retryAfterSeconds),
        'Cache-Control': 'no-store',
      }),
      RateLimitUnavailableError,
    }));
    const { POST } = await import('@/app/api/contact/route');
    const response = await readJson(await POST(apiRequest('/api/contact', { body })));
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
    expect(expectContract(errorBody, fail.response.body).error).toBe(
      'Unable to deliver your message right now. Please try again later.'
    );

    const throttled = await submitContactMocked(CONTACT_BODY, { rateDecision: { allowed: false, retryAfterSeconds: 321 } });
    expect(throttled.response.status).toBe(429);
    expect(throttled.response.headers.get('retry-after')).toBe('321');
    expect(throttled.sendContactInquiryEmail).not.toHaveBeenCalled();

    const unavailable = await submitContactMocked(CONTACT_BODY, { rateFailure: 'unavailable' });
    expect(unavailable.response.status).toBe(503);
    expect(unavailable.sendContactInquiryEmail).not.toHaveBeenCalled();

    const unexpected = await submitContactMocked(CONTACT_BODY, { rateFailure: 'unexpected' });
    expect(unexpected.response.status).toBe(503);
    expect(expectContract(errorBody, unexpected.response.body).error).toBe(
      'Messages are temporarily unavailable. Please try again later.'
    );
    expect(unexpected.sendContactInquiryEmail).not.toHaveBeenCalled();
  });

  it('cannot be evaded by rotating a spoofed leftmost x-forwarded-for entry with the real rate limiter', async () => {
    vi.resetModules();
    vi.doUnmock('@/lib/security/rate-limit');
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('RATE_LIMIT_CLIENT_IP_HEADER', '');
    vi.stubEnv('RATE_LIMIT_TRUSTED_PROXY_HOPS', '');
    const sendContactInquiryEmail = vi.fn(async () => ({ success: true, message: 'Delivered.' }));
    vi.doMock('@/lib/sendgrid', () => ({ sendContactInquiryEmail }));
    const { POST } = await import('@/app/api/contact/route');
    const send = (forwardedFor: string) =>
      POST(apiRequest('/api/contact', { body: CONTACT_BODY, headers: { 'x-forwarded-for': forwardedFor } }));

    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      statuses.push((await send(`198.51.100.${attempt}, 203.0.113.24`)).status);
    }
    expect(statuses).toEqual([202, 202, 202, 202, 202, 429]);
    expect(sendContactInquiryEmail).toHaveBeenCalledTimes(5);
    expect((await send('198.51.100.1, 203.0.113.25')).status).toBe(202);
  });
});
