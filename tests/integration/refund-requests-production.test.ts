import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { MAIL_ENV } from '../reliability/helpers';

const PRODUCTION = { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', NEXT_PUBLIC_APP_URL: 'https://qa.simdream.test' };

function submission(overrides: Record<string, unknown> = {}) {
  return {
    clientRequestId: crypto.randomUUID(),
    language: 'en',
    productKind: 'flight',
    orderReference: 'WIX-10234',
    contactName: 'Dana Pilot',
    email: 'dana@pilots.test',
    phone: '+972501234567',
    sessionDate: '2026-11-20',
    reason: 'change_of_plans',
    acceptedTruth: true,
    acceptedRules: true,
    ...overrides,
  };
}

async function post(body: unknown) {
  const { POST } = await import('@/app/api/refund-requests/route');
  return readJson<Record<string, unknown>>(await POST(apiRequest('/api/refund-requests', { body })));
}

function mockMail(options: { failStaff?: boolean } = {}) {
  const sent: Array<{ to: string; subject: string }> = [];
  const send = vi.fn(async (message: { to: string; subject: string }) => {
    if (options.failStaff && message.to === 'desk@simdream.co.il') throw new Error('SendGrid responded 503');
    sent.push(message);
    return [{ statusCode: 202 }, {}];
  });
  vi.doMock('@/lib/sendgrid-transport', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/sendgrid-transport')>();
    return { ...actual, sendSendgridMail: send };
  });
  return sent;
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.doUnmock('@/lib/sendgrid-transport');
});

describe('fail closed', () => {
  it('answers 503 with the desk contact and sends nothing when SendGrid is unconfigured in production', async () => {
    const send = vi.fn();
    vi.doMock('@/lib/sendgrid-transport', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/sendgrid-transport')>();
      return { ...actual, sendSendgridMail: send };
    });
    await loadApp({ env: PRODUCTION });

    const response = await post(submission());

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      error: 'Refund requests are temporarily unavailable. Nothing was sent.',
      contact: { email: 'desk@simdream.co.il', phone: '+972-55-507-1307', whatsapp: 'https://wa.me/972555071307' },
    });
    expect(response.body).not.toHaveProperty('reference');
    expect(send).not.toHaveBeenCalled();
  });

  it('answers 503 when staff email fails', async () => {
    mockMail({ failStaff: true });
    await loadApp({ env: { ...PRODUCTION, ...MAIL_ENV } });

    const response = await post(submission());

    expect(response.status).toBe(503);
    expect(response.body).not.toHaveProperty('reference');
  });

  it('throttles abuse with 429 in production', async () => {
    mockMail();
    await loadApp({ env: { ...PRODUCTION, ...MAIL_ENV } });
    for (let index = 0; index < 4; index += 1) expect((await post(submission())).status).toBe(201);
    expect((await post(submission())).status).toBe(429);
  });
});

describe('email delivery in production', () => {
  it('counts as received once the desk was emailed and deduplicates retries by clientRequestId', async () => {
    const sent = mockMail();
    await loadApp({ env: { ...PRODUCTION, ...MAIL_ENV } });
    const body = submission();

    const first = await post(body);
    const second = await post(body);

    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ acknowledged: true, duplicate: false });
    expect(String(first.body.reference)).toMatch(/^RF-[A-HJ-NP-Z2-9]{6}$/);
    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({ reference: first.body.reference, duplicate: true });
    expect(sent.map((mail) => mail.to).sort()).toEqual(['dana@pilots.test', 'desk@simdream.co.il']);
  });
});
