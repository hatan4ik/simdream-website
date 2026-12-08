import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { MAIL_ENV } from '../reliability/helpers';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';

const REFERENCE = /^RF-[A-HJ-NP-Z2-9]{6}$/;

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
    sessionTime: '18:30',
    reason: 'change_of_plans',
    message: 'I cannot make it that evening.',
    acceptedTruth: true,
    acceptedRules: true,
    [HONEYPOT_FIELD]: '',
    ...overrides,
  };
}

async function routes() {
  const [submit, server] = await Promise.all([
    import('@/app/api/refund-requests/route'),
    import('@/lib/refund/server'),
  ]);
  server.resetRefundRequestsForTests();
  return {
    post: async (body: unknown, headers: Record<string, string> = {}) =>
      readJson<Record<string, unknown>>(await submit.POST(apiRequest('/api/refund-requests', { body, headers }))),
  };
}

let sent: Array<{ to: string; replyTo?: string; subject: string; html: string }>;
function mockMail(failures: { staff?: boolean; customer?: boolean } = {}) {
  sent = [];
  const send = vi.fn(async (message: { to: string; replyTo?: string; subject: string; html: string }) => {
    const toStaff = message.to === 'desk@simdream.co.il';
    if ((toStaff && failures.staff) || (!toStaff && failures.customer)) throw new Error('SendGrid responded 503 for secret@example.test');
    sent.push(message);
    return [{ statusCode: 202 }, {}];
  });
  vi.doMock('@/lib/sendgrid-transport', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/sendgrid-transport')>();
    return { ...actual, sendSendgridMail: send };
  });
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});
afterEach(() => vi.doUnmock('@/lib/sendgrid-transport'));

describe('POST /api/refund-requests', () => {
  it('returns a readable reference and likely outcome, never issuing a refund', async () => {
    await loadApp();
    const api = await routes();

    const response = await api.post(submission());

    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.body.reference).toMatch(REFERENCE);
    expect(response.body).toMatchObject({
      duplicate: false,
      acknowledged: false,
      evaluation: { outcome: 'full_refund_possible', clauses: ['4.3', '4.1'], alsoPossible: ['reschedule_free'], urgent: false },
    });
  });

  it('returns the same reference for a retry with the same clientRequestId', async () => {
    await loadApp();
    const api = await routes();
    const body = submission();

    const first = await api.post(body);
    const second = await api.post(body);

    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({ reference: first.body.reference, duplicate: true });
  });

  it('flags a session inside 48 hours as urgent', async () => {
    await loadApp();
    const api = await routes();

    const response = await api.post(submission({ sessionDate: '2026-11-02', sessionTime: '10:00' }));

    expect(response.body.evaluation).toMatchObject({ urgent: true });
  });

  describe('rejects what it should', () => {
    it('rejects a filled honeypot with a generic 400 without emailing the desk or leaking the field name', async () => {
      mockMail();
      await loadApp({ env: MAIL_ENV });
      const api = await routes();

      const response = await api.post(submission({ [HONEYPOT_FIELD]: 'https://spam.example' }));

      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.body.error).toBe('Invalid request.');
      expect(response.body.fields).toBeUndefined();
      expect(JSON.stringify(response.body)).not.toContain(HONEYPOT_FIELD);
      expect(sent).toEqual([]);
    });

    it.each([
      { name: 'an invalid email', overrides: { email: 'dana-at-pilots' }, field: 'email' },
      { name: 'a missing truth declaration', overrides: { acceptedTruth: false }, field: 'acceptedTruth' },
      { name: 'a missing rules acknowledgement', overrides: { acceptedRules: undefined }, field: 'acceptedRules' },
      { name: 'a short phone number', overrides: { phone: '12' }, field: 'phone' },
      { name: 'a blank name', overrides: { contactName: '   ' }, field: 'contactName' },
      { name: 'an unknown reason', overrides: { reason: 'because' }, field: 'reason' },
      { name: 'a voucher reason on a flight', overrides: { reason: 'gift_voucher' }, field: 'reason' },
      { name: 'an impossible session date', overrides: { sessionDate: '2026-02-30' }, field: 'sessionDate' },
      { name: 'a session time without a date', overrides: { sessionDate: undefined }, field: 'sessionDate' },
      { name: 'a malformed client request id', overrides: { clientRequestId: 'not-a-uuid' }, field: 'clientRequestId' },
      { name: 'an unsupported language', overrides: { language: 'xx' }, field: 'language' },
      { name: 'a message over 1,000 characters', overrides: { message: 'x'.repeat(1_001) }, field: 'message' },
      { name: 'an order reference with markup', overrides: { orderReference: '<script>' }, field: 'orderReference' },
    ])('answers 400 for $name', async ({ overrides, field }) => {
      await loadApp();
      const api = await routes();

      const response = await api.post(submission(overrides));

      expect(response.status).toBe(400);
      expect(Object.keys(response.body.fields as object)).toContain(field);
    });

    it('answers 403 to a cross-origin browser request', async () => {
      await loadApp();
      const api = await routes();
      expect((await api.post(submission(), { origin: 'https://evil.example' })).status).toBe(403);
      expect((await api.post(submission(), { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
      expect((await api.post(submission(), { origin: 'http://localhost:3000' })).status).toBe(201);
    });

    it('answers 415 without a JSON content type, 413 for a huge body and 400 for broken JSON', async () => {
      await loadApp();
      const submit = await import('@/app/api/refund-requests/route');
      const send = async (init: { rawBody: string; headers?: Record<string, string> }) =>
        (await submit.POST(apiRequest('/api/refund-requests', { ...init, method: 'POST' }))).status;

      expect(await send({ rawBody: '{}', headers: { 'content-type': 'text/plain' } })).toBe(415);
      expect(await send({ rawBody: JSON.stringify({ pad: 'x'.repeat(20_000) }), headers: { 'content-type': 'application/json' } })).toBe(413);
      expect(await send({ rawBody: '{not json', headers: { 'content-type': 'application/json' } })).toBe(400);
    });
  });

  it('throttles a fifth request in an hour from the same email with 429 and Retry-After', async () => {
    await loadApp();
    const api = await routes();
    for (let index = 0; index < 4; index += 1) expect((await api.post(submission())).status).toBe(201);

    const response = await api.post(submission());

    expect(response.status).toBe(429);
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});

describe('email', () => {
  it('emails the desk (Reply-To the customer) and does not relay third-party acknowledgement emails for unverified submissions', async () => {
    mockMail();
    await loadApp({ env: MAIL_ENV });
    const api = await routes();

    const response = await api.post(submission({ language: 'fr', contactName: 'Zoé <b>Pilot</b>' }));

    expect(response.status).toBe(201);
    expect(response.body.acknowledged).toBe(false);
    const staff = sent.find((mail) => mail.to === 'desk@simdream.co.il');
    const customer = sent.find((mail) => mail.to === 'dana@pilots.test');
    expect(staff?.replyTo).toBe('dana@pilots.test');
    expect(staff?.subject).toContain(String(response.body.reference));
    expect(staff?.html).toContain('Nothing has been refunded or changed');
    expect(staff?.html).not.toContain('<b>Pilot</b>');
    expect(customer).toBeUndefined();
  });

  it('writes Arabic and Hebrew acknowledgements right to left for verified requests without emailing unverified callers', async () => {
    mockMail();
    await loadApp({ env: MAIL_ENV });
    const api = await routes();
    await api.post(submission({ language: 'ar', email: 'ar@pilots.test' }));
    await api.post(submission({ language: 'he', email: 'he@pilots.test' }));
    expect(sent.filter((mail) => mail.to !== 'desk@simdream.co.il')).toEqual([]);

    const { sendRefundAcknowledgement } = await import('@/lib/refund/refund-notify');
    const verifiedBase = {
      id: 'RF-VER123',
      reference: 'RF-VER123',
      clientRequestId: crypto.randomUUID(),
      productKind: 'flight' as const,
      reason: 'change_of_plans' as const,
      orderReference: 'WIX-10234',
      contactName: 'Dana Pilot',
      phone: '+972501234567',
      sessionDate: '2026-11-20',
      sessionTime: '18:30',
      verification: 'verified' as const,
      verifiedOrderId: 'ord-1',
      orderDate: '2026-11-01',
      packageTitle: 'Captain 60',
      message: null,
      priority: 'normal' as const,
      evaluation: {} as never,
      status: 'new' as const,
      submittedAt: '2026-11-01T08:00:00.000Z',
      staffNotifiedAt: null,
      customerAcknowledgedAt: null,
    };
    await sendRefundAcknowledgement({ ...verifiedBase, language: 'ar', email: 'ar@pilots.test' });
    await sendRefundAcknowledgement({ ...verifiedBase, language: 'he', email: 'he@pilots.test' });
    for (const to of ['ar@pilots.test', 'he@pilots.test']) {
      expect(sent.find((mail) => mail.to === to)?.html).toContain('<div dir="rtl"');
    }
  });

  it('answers 201 with acknowledged: false on unverified submissions even if customer mail would fail', async () => {
    mockMail({ customer: true });
    await loadApp({ env: MAIL_ENV });
    const api = await routes();

    const response = await api.post(submission());

    expect(response.status).toBe(201);
    expect(response.body.acknowledged).toBe(false);
  });

  it('honours REFUND_NOTIFY_EMAIL for the team inbox', async () => {
    mockMail();
    await loadApp({ env: { ...MAIL_ENV, REFUND_NOTIFY_EMAIL: 'refunds@simdream.test' } });
    const api = await routes();
    await api.post(submission());
    expect(sent.some((mail) => mail.to === 'refunds@simdream.test')).toBe(true);
    expect(sent.some((mail) => mail.to === 'desk@simdream.co.il')).toBe(false);
  });

  it('keeps personal data out of the logs when mail fails', async () => {
    mockMail({ staff: true, customer: true });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await loadApp({ env: MAIL_ENV });
    const api = await routes();

    expect((await api.post(submission())).status).toBe(503);

    const logged = JSON.stringify([...errors.mock.calls, ...vi.mocked(console.info).mock.calls]);
    for (const secret of ['dana@pilots.test', 'secret@example.test', 'Dana Pilot', '+972501234567', 'WIX-10234', 'cannot make it']) {
      expect(logged.toLowerCase()).not.toContain(secret.toLowerCase());
    }
  });
});
