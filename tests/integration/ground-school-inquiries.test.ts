import { describe, expect, it, vi } from 'vitest';
import { loadApp, type TestApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { errorBody, expectContract, groundSchoolInquiryCreated, validationErrorBody } from './contracts';

function inquiryBody(overrides: Record<string, unknown> = {}) {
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

async function submit(app: TestApp, body: unknown, headers: Record<string, string> = { 'x-forwarded-for': '203.0.113.10' }) {
  const { POST } = await app.routes.groundSchoolInquiries();
  return readJson(await POST(apiRequest('/api/ground-school/inquiries', { body, headers })));
}

describe('POST /api/ground-school/inquiries (public cohort-details request)', () => {
  it('accepts a consented request in local test mode without accepting a price, payment or seat', async () => {
    const app = await loadApp();

    const response = await submit(app, inquiryBody({ fullName: '  Dana Candidate  ' }));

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
    const app = await loadApp();

    const response = await submit(app, inquiryBody(overrides));

    expect(response.status).toBe(400);
    expect(Object.keys(expectContract(validationErrorBody, response.body).fields)).toContain(field);
  });

  it('rejects malformed JSON before it can become a coordinator request', async () => {
    const app = await loadApp();
    const { POST } = await app.routes.groundSchoolInquiries();

    const response = await readJson(
      await POST(
        apiRequest('/api/ground-school/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          rawBody: '{',
        })
      )
    );

    expect(response.status).toBe(400);
    expect(expectContract(errorBody, response.body).error).toBe('Invalid JSON request body.');
  });

  it('throttles the sixth valid request from one client address', async () => {
    const app = await loadApp();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await submit(app, inquiryBody({ email: `candidate-${attempt}@example.test` }));
      expect(response.status).toBe(201);
    }

    const response = await submit(app, inquiryBody({ email: 'candidate-limited@example.test' }));

    expect(response.status).toBe(429);
    expect(expectContract(errorBody, response.body).error).toMatch(/too many/i);
    expect(response.headers.get('retry-after')).toMatch(/^\d+$/);
  });

  it('fails closed when SendGrid email delivery is unavailable in production', async () => {
    const app = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '' } });

    const response = await submit(app, inquiryBody());

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(expectContract(errorBody, response.body).error).toMatch(/unable to send|temporarily unavailable/i);
  });

  it('delivers via SendGrid in production', async () => {
    const app = await loadApp({ env: { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', SENDGRID_API_KEY: 'SG.fixture' } });
    const sendGroundSchoolInquiryEmail = vi.fn().mockResolvedValue({ success: true, message: 'Delivered.' });
    vi.doMock('@/lib/sendgrid', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/sendgrid')>()),
      sendGroundSchoolInquiryEmail,
    }));
    try {
      const response = await submit(app, inquiryBody());
      expect(response.status).toBe(201);
      expect(sendGroundSchoolInquiryEmail).toHaveBeenCalledTimes(1);
    } finally {
      vi.doUnmock('@/lib/sendgrid');
    }
  });

  it('fails closed without exposing an unexpected rate-limiter failure', async () => {
    const app = await loadApp();
    vi.doMock('@/lib/security/rate-limit', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/security/rate-limit')>();
      return { ...actual, consumeRateLimit: vi.fn().mockRejectedValue(new Error('rate limiter unavailable')) };
    });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const { POST } = await app.routes.groundSchoolInquiries();
      const response = await readJson(await POST(apiRequest('/api/ground-school/inquiries', { body: inquiryBody() })));

      expect(response.status).toBe(503);
      expect(expectContract(errorBody, response.body).error).toMatch(/temporarily unavailable/i);
      expect(consoleError).toHaveBeenCalledWith('Ground School rate limiter failed');
    } finally {
      consoleError.mockRestore();
      vi.doUnmock('@/lib/security/rate-limit');
    }
  });
});
