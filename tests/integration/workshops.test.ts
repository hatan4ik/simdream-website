import { describe, expect, it, vi } from 'vitest';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import { errorBody, expectContract, validationErrorBody, workshopCreated } from './contracts';

function inquiryBody(overrides: Record<string, unknown> = {}) {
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

async function submitInquiry(app: TestApp, body: unknown) {
  const { POST } = await app.routes.workshops();
  return readJson(await POST(apiRequest('/api/workshops', { body })));
}

async function submitRaw(app: TestApp, init: { rawBody?: string; body?: unknown; headers?: Record<string, string> }) {
  const { POST } = await app.routes.workshops();
  const headers = { 'x-forwarded-for': '203.0.113.11', ...init.headers };
  return readJson(await POST(apiRequest('/api/workshops', { method: 'POST', ...init, headers })));
}

describe('POST /api/workshops (public inquiry)', () => {
  it('accepts an inquiry with 201 and answers only its id and status', async () => {
    const app = await loadApp();

    const response = await submitInquiry(app, inquiryBody({ companyName: '  Contract Probe Ltd  ' }));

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
    const app = await loadApp();

    const response = await submitInquiry(app, inquiryBody(overrides));

    expect(response.status).toBe(400);
    expect(Object.keys(expectContract(validationErrorBody, response.body).fields)).toContain(field);
  });

  it('rejects a malformed JSON body with 400', async () => {
    const app = await loadApp();
    const { POST } = await app.routes.workshops();

    const response = await readJson(
      await POST(apiRequest('/api/workshops', { method: 'POST', rawBody: '{', headers: { 'content-type': 'application/json' } }))
    );

    expect(response.status).toBe(400);
    expect(expectContract(errorBody, response.body).error).toBe('Invalid JSON request body.');
  });
});

describe('POST /api/workshops abuse protection', () => {
  const TOO_LARGE = { error: 'Request body is too large.' };

  it('refuses a body over 8 KiB with 413 before it is parsed, whether declared or actual', async () => {
    const app = await loadApp();
    const oversized = JSON.stringify(inquiryBody({ message: 'x'.repeat(8_193) }));

    const actual = await submitRaw(app, { rawBody: oversized, headers: { 'content-type': 'application/json' } });
    const declared = await submitRaw(app, {
      rawBody: JSON.stringify(inquiryBody()),
      headers: { 'content-type': 'application/json', 'content-length': '8193' },
    });

    for (const response of [actual, declared]) {
      expect(response.status).toBe(413);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(expectContract(errorBody, response.body)).toEqual(TOO_LARGE);
    }
  });

  it('still takes a body of exactly 8 KiB', async () => {
    const app = await loadApp();
    const unpadded = JSON.stringify({ ...inquiryBody(), padding: '' });
    const padded = JSON.stringify({ ...inquiryBody(), padding: 'x'.repeat(8_192 - unpadded.length) });
    expect(new TextEncoder().encode(padded).byteLength).toBe(8_192);

    const response = await submitRaw(app, { rawBody: padded, headers: { 'content-type': 'application/json' } });

    expect(response.status).toBe(201);
  });

  it.each<{ name: string; headers: Record<string, string> }>([
    { name: 'no content type', headers: {} },
    { name: 'text/plain', headers: { 'content-type': 'text/plain' } },
    { name: 'a form encoding', headers: { 'content-type': 'application/x-www-form-urlencoded' } },
  ])('answers 415 no-store to a body sent with $name', async ({ headers }) => {
    const app = await loadApp();

    const response = await submitRaw(app, { rawBody: JSON.stringify(inquiryBody()), headers });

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
    const app = await loadApp();

    const response = await submitRaw(app, { body: inquiryBody(), headers });

    expect(response.status).toBe(403);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(expectContract(errorBody, response.body).error).toBe('Cross-origin requests are not allowed.');
  });

  it('answers a filled honeypot without spending allowance or logging PII', async () => {
    const app = await loadApp();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const trapped = await submitRaw(app, {
        body: inquiryBody({ companyName: 'Leaky Trap Ltd', [HONEYPOT_FIELD]: 'https://spam.example' }),
      });
      expect(trapped.status).toBe(201);
      expectContract(workshopCreated, trapped.body);
    }
    expect(warn).toHaveBeenCalledWith('Workshop inquiry honeypot tripped.');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Leaky Trap');

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await submitRaw(app, { body: inquiryBody({ email: `real-${attempt}@probe.test` }) })).status).toBe(201);
    }
    expect((await submitRaw(app, { body: inquiryBody() })).status).toBe(429);
  });

  it('fails closed with 503 when SendGrid is unavailable in production', async () => {
    const app = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '' } });

    const response = await submitRaw(app, { body: inquiryBody() });

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(expectContract(errorBody, response.body).error).toMatch(/unable to submit|temporarily unavailable/i);
  });

  it('delivers via SendGrid in production', async () => {
    const app = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', SENDGRID_API_KEY: 'SG.fixture' } });
    const sendWorkshopInquiryEmail = vi.fn().mockResolvedValue({ success: true, message: 'Delivered.' });
    vi.doMock('@/lib/sendgrid', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/sendgrid')>()),
      sendWorkshopInquiryEmail,
    }));
    try {
      const response = await submitRaw(app, { body: inquiryBody() });
      expect(response.status).toBe(201);
      expect(sendWorkshopInquiryEmail).toHaveBeenCalledTimes(1);
    } finally {
      vi.doUnmock('@/lib/sendgrid');
    }
  });
});
