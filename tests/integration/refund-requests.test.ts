import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';
import { loadApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { makeRefundSubmission } from '../unit/_support/refund-fixtures';

const MAIL_ENV: Record<string, string> = { SENDGRID_API_KEY: 'SG.qa-reliability-transport-key' };

const REFERENCE = /^RF-[A-HJ-NP-Z2-9]{6}$/;
const PRODUCTION = { NODE_ENV: 'production', ALLOW_IN_MEMORY_STORE: '', NEXT_PUBLIC_APP_URL: 'https://qa.simdream.test' };

function submission(overrides: Record<string, unknown> = {}) {
  return {
    ...makeRefundSubmission({
      clientRequestId: crypto.randomUUID(),
      orderReference: 'WIX-10234',
      contactName: 'Dana Pilot',
      email: 'dana@pilots.test',
      phone: '+972501234567',
      sessionDate: '2026-11-20',
      sessionTime: '18:30',
      message: 'I cannot make it that evening.',
    }),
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

async function postDirectly(body: unknown) {
  const { POST } = await import('@/app/api/refund-requests/route');
  return readJson<Record<string, unknown>>(await POST(apiRequest('/api/refund-requests', { body })));
}

let sent: Array<{ to: string; replyTo?: string; subject: string; html: string }>;
async function mockMail(failures: { staff?: boolean; customer?: boolean } = {}) {
  sent = [];
  const sendgridTransport = await import('@/lib/sendgrid-transport');
  const send = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockImplementation(
    async (message: Parameters<typeof sendgridTransport.sendSendgridMail>[0]) => {
      const to = typeof message.to === 'string' ? message.to : '';
      const toStaff = to === 'desk@simdream.co.il';
      if ((toStaff && failures.staff) || (!toStaff && failures.customer)) {
        throw new Error('SendGrid responded 503 for secret@example.test');
      }
      sent.push({
        to,
        replyTo: typeof message.replyTo === 'string' ? message.replyTo : undefined,
        subject: message.subject,
        html: message.html,
      });
    }
  );
  return { sent, send };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.doUnmock('@/lib/refund/server');
});

describe('POST /api/refund-requests', () => {
  it('returns a readable reference and likely outcome, never issuing a refund', async () => {
    await loadApp({ reuseModules: true });
    const api = await routes();

    const response = await api.post(submission());

    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.body.reference).toMatch(REFERENCE);
    expect(response.body).toMatchObject({
      duplicate: false,
      acknowledged: false,
      evaluation: {
        outcome: 'full_refund_possible',
        clauses: ['4.3', '4.10', '4.23', '4.12'],
        alsoPossible: ['reschedule_free'],
        urgent: false,
      },
    });
  });

  it('computes net refund and includes Chapter 4 metadata in staff email when orderDate, paidIls, and §14C1 are provided', async () => {
    await loadApp({ reuseModules: true, env: MAIL_ENV });
    await mockMail();
    const api = await routes();

    const response = await api.post(
      submission({
        productKind: 'pro_flight',
        purchaseChannel: 'distance',
        extendedConsumerRight: true,
        hadStaffConversation: true,
        orderDate: '2026-10-15',
        paidIls: 950,
        sessionDate: '2026-11-20',
        sessionTime: '18:30',
      })
    );

    expect(response.status).toBe(201);
    expect(response.body.evaluation).toMatchObject({
      outcome: 'full_refund_possible',
      clauses: ['4.5', '4.20', '4.10', '4.23', '4.12'],
      cancellationFeeIls: 47.5,
      estimatedNetRefundIls: 902.5,
    });
    const staff = sent.find((mail) => mail.to === 'desk@simdream.co.il');
    expect(staff?.html).toContain('pro_flight');
    expect(staff?.html).toContain('2026-10-15');
    expect(staff?.html).toContain('₪950');
    expect(staff?.html).toContain('₪902.50');
    expect(staff?.html).toContain('Clause 4.20');
  });

  it('computes Chapter 7 subscription pro-rata refund in API and staff email, and rejects invalid PRO 30m duration', async () => {
    await loadApp({ reuseModules: true, env: MAIL_ENV });
    await mockMail();
    const api = await routes();

    const ok = await api.post(
      submission({
        productKind: 'subscription',
        reason: 'subscription',
        orderDate: '2026-10-25',
        paidIls: 2750,
        sessionDate: undefined,
        sessionTime: undefined,
        subscription: { audience: 'consumer', sessionMinutes: 60, usedSessionsCount: 2 },
      })
    );
    expect(ok.status).toBe(201);
    expect(ok.body.evaluation).toMatchObject({
      outcome: 'subscription_prorata',
      cancellationFeeIls: 100,
      estimatedNetRefundIls: 1270,
    });
    const staff = sent.find((mail) => mail.to === 'desk@simdream.co.il');
    expect(staff?.html).toContain('Consumer · 60m · 2 used');
    expect(staff?.html).toContain('₪1,270');

    const bad = await api.post(
      submission({
        productKind: 'subscription',
        reason: 'subscription',
        sessionDate: undefined,
        sessionTime: undefined,
        subscription: { audience: 'pro', sessionMinutes: 30, usedSessionsCount: 0 },
      })
    );
    expect(bad.status).toBe(400);
  });

  it('returns the same reference for a retry with the same clientRequestId', async () => {
    await loadApp({ reuseModules: true });
    const api = await routes();
    const body = submission();

    const first = await api.post(body);
    const second = await api.post(body);

    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({ reference: first.body.reference, duplicate: true });
  });

  it('flags a session inside 48 hours as urgent', async () => {
    await loadApp({ reuseModules: true });
    const api = await routes();

    const response = await api.post(submission({ sessionDate: '2026-11-02', sessionTime: '10:00' }));

    expect(response.body.evaluation).toMatchObject({ urgent: true });
  });

  describe('rejects what it should', () => {
    it('rejects a filled honeypot with a generic 400 without emailing the desk or leaking the field name', async () => {
      await loadApp({ reuseModules: true, env: MAIL_ENV });
      await mockMail();
      const api = await routes();

      const response = await api.post(submission({ [HONEYPOT_FIELD]: 'https://spam.example' }));

      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(response.body.error).toBe('Invalid request.');
      expect(response.body.fields).toBeUndefined();
      expect(JSON.stringify(response.body)).not.toContain(HONEYPOT_FIELD);
      expect(sent).toEqual([]);
    });

    it.each<[string, Record<string, unknown>, string]>([
      ['an invalid email', { email: 'dana-at-pilots' }, 'email'],
      ['a missing truth declaration', { acceptedTruth: false }, 'acceptedTruth'],
      ['a missing rules acknowledgement', { acceptedRules: undefined }, 'acceptedRules'],
      ['a short phone number', { phone: '12' }, 'phone'],
      ['a blank name', { contactName: '   ' }, 'contactName'],
      ['an unknown reason', { reason: 'because' }, 'reason'],
      ['a voucher reason on a flight', { reason: 'gift_voucher' }, 'reason'],
      ['an impossible session date', { sessionDate: '2026-02-30' }, 'sessionDate'],
      ['a session time without a date', { sessionDate: undefined }, 'sessionDate'],
      ['a malformed client request id', { clientRequestId: 'not-a-uuid' }, 'clientRequestId'],
      ['an unsupported language', { language: 'xx' }, 'language'],
      ['a message over 1,000 characters', { message: 'x'.repeat(1_001) }, 'message'],
      ['an order reference with markup', { orderReference: '<script>' }, 'orderReference'],
    ])('answers 400 for %s', async (_name, overrides, field) => {
      await loadApp({ reuseModules: true });
      const response = await (await routes()).post(submission(overrides));
      expect(response.status).toBe(400);
      expect(Object.keys(response.body.fields as object)).toContain(field);
    });

    it('accepts a statutory cancellation request without orderReference (Clause 4.21)', async () => {
      await loadApp({ reuseModules: true, env: MAIL_ENV });
      await mockMail();
      const response = await (await routes()).post(submission({ orderReference: '   ', orderDate: undefined }));
      expect(response.status).toBe(201);
      expect(response.body.reference).toBeTruthy();
      const staff = sent.find((mail) => mail.to === 'desk@simdream.co.il');
      expect(staff?.html).toContain('not provided');
    });

    it('answers 403 to a cross-origin browser request', async () => {
      await loadApp({ reuseModules: true });
      const api = await routes();
      expect((await api.post(submission(), { origin: 'https://evil.example' })).status).toBe(403);
      expect((await api.post(submission(), { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
      expect((await api.post(submission(), { origin: 'http://localhost:3000' })).status).toBe(201);
    });

    it('answers 415 without a JSON content type, 413 for a huge body and 400 for broken JSON', async () => {
      await loadApp({ reuseModules: true });
      const submit = await import('@/app/api/refund-requests/route');
      const send = async (init: { rawBody: string; headers?: Record<string, string> }) =>
        (await submit.POST(apiRequest('/api/refund-requests', { ...init, method: 'POST' }))).status;

      expect(await send({ rawBody: '{}', headers: { 'content-type': 'text/plain' } })).toBe(415);
      expect(await send({ rawBody: JSON.stringify({ pad: 'x'.repeat(20_000) }), headers: { 'content-type': 'application/json' } })).toBe(413);
      expect(await send({ rawBody: '{not json', headers: { 'content-type': 'application/json' } })).toBe(400);
    });
  });

  it('throttles a fifth request in an hour from the same email with 429 and Retry-After', async () => {
    await loadApp({ reuseModules: true });
    const api = await routes();
    for (let index = 0; index < 4; index += 1) expect((await api.post(submission())).status).toBe(201);

    const response = await api.post(submission());

    expect(response.status).toBe(429);
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});

describe('email', () => {
  it.each<[string, Record<string, string>, { staff?: boolean; customer?: boolean }, Record<string, unknown>, string]>([
    ['French caller with HTML escaped name', MAIL_ENV, {}, { language: 'fr', contactName: 'Zoé <b>Pilot</b>' }, 'desk@simdream.co.il'],
    ['Arabic caller (no customer relay)', MAIL_ENV, {}, { language: 'ar', email: 'ar@pilots.test' }, 'desk@simdream.co.il'],
    ['Hebrew caller (no customer relay)', MAIL_ENV, {}, { language: 'he', email: 'he@pilots.test' }, 'desk@simdream.co.il'],
    ['customer mail failure ignored on unverified submission', MAIL_ENV, { customer: true }, {}, 'desk@simdream.co.il'],
    ['custom REFUND_NOTIFY_EMAIL override', { ...MAIL_ENV, REFUND_NOTIFY_EMAIL: 'refunds@simdream.test' }, {}, {}, 'refunds@simdream.test'],
  ])('emails only the team inbox for %s', async (_label, env, mailFailures, overrides, expectedInbox) => {
    await loadApp({ reuseModules: true, env });
    await mockMail(mailFailures);
    const response = await (await routes()).post(submission(overrides));

    expect(response.status).toBe(201);
    expect(response.body.acknowledged).toBe(false);
    expect(sent.map((m) => m.to)).toEqual([expectedInbox]);
    const staff = sent[0]!;
    expect(staff.replyTo).toBe((overrides.email as string | undefined) ?? 'dana@pilots.test');
    expect(staff.subject).toContain(String(response.body.reference));
    expect(staff.html).toContain('Nothing has been refunded or changed');
    expect(staff.html).not.toContain('<b>Pilot</b>');
  });

  it('keeps personal data out of the logs when mail fails', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await loadApp({ reuseModules: true, env: MAIL_ENV });
    await mockMail({ staff: true, customer: true });
    expect((await (await routes()).post(submission())).status).toBe(503);

    const logged = JSON.stringify([...errors.mock.calls, ...vi.mocked(console.info).mock.calls]).toLowerCase();
    for (const secret of ['dana@pilots.test', 'secret@example.test', 'dana pilot', '+972501234567', 'wix-10234', 'cannot make it']) {
      expect(logged).not.toContain(secret);
    }
  });
});

describe('production fail-closed and delivery', () => {
  it('answers 503 with desk contact when SendGrid is unconfigured or staff mail fails in production', async () => {
    // Fresh module load so module-scoped `isProduction` evaluates under NODE_ENV=production.
    await loadApp({ env: PRODUCTION });
    const sendgridTransport = await import('@/lib/sendgrid-transport');
    const send = vi.spyOn(sendgridTransport, 'sendSendgridMail').mockResolvedValue(undefined);

    const unconfigured = await postDirectly(submission());
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.body).toEqual({
      error: 'Refund requests are temporarily unavailable. Nothing was sent.',
      contact: { email: 'desk@simdream.co.il', phone: '+972-55-507-1307', whatsapp: 'https://wa.me/972555071307' },
    });
    expect(unconfigured.body).not.toHaveProperty('reference');
    expect(send).not.toHaveBeenCalled();

    await loadApp({ reuseModules: true, env: { ...PRODUCTION, ...MAIL_ENV } });
    await mockMail({ staff: true });
    const staffFail = await postDirectly(submission());
    expect(staffFail.status).toBe(503);
    expect(staffFail.body).not.toHaveProperty('reference');
  });

  it('throttles abuse with 429 and deduplicates retries by clientRequestId in production', async () => {
    await loadApp({ reuseModules: true, env: { ...PRODUCTION, ...MAIL_ENV } });
    const { sent: prodSent } = await mockMail();
    const body = submission({ email: 'dedup@pilots.test' });

    const first = await postDirectly(body);
    const second = await postDirectly(body);
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ acknowledged: false, duplicate: false });
    expect(String(first.body.reference)).toMatch(REFERENCE);
    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({ reference: first.body.reference, duplicate: true });
    expect(prodSent.map((mail) => mail.to)).toEqual(['desk@simdream.co.il']);

    for (let i = 0; i < 4; i += 1) expect((await postDirectly(submission())).status).toBe(201);
    expect((await postDirectly(submission())).status).toBe(429);
  });
});

describe('POST /api/refund-requests when the service fails', () => {
  let logged: unknown[][];

  beforeEach(() => {
    logged = [];
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { logged.push(args); });
  });

  it.each<
    [string, (c: { RefundUnavailableError: new () => Error }) => unknown, unknown[][], boolean]
  >([
    ['unavailable email delivery', ({ RefundUnavailableError }) => new RefundUnavailableError(), [], true],
    ['unexpected TypeError (logs name only, no PII)', () => new TypeError('connect ECONNREFUSED dana@pilots.test'), [['Refund request failed', 'TypeError']], false],
    ['non-Error throwable (logs "unknown")', () => 'a plain string', [['Refund request failed', 'unknown']], false],
  ])('answers 503 for %s', async (_label, makeError, expectedLog, checkErrorText) => {
    await loadApp({ reuseModules: true });
    const [route, service] = await Promise.all([import('@/app/api/refund-requests/route'), import('@/lib/refund/service')]);
    vi.spyOn(service, 'submitRefundRequest').mockRejectedValueOnce(makeError({ RefundUnavailableError: service.RefundUnavailableError }));

    const response = await readJson<{ error: string; contact?: unknown }>(
      await route.POST(apiRequest('/api/refund-requests', { body: submission() }))
    );
    expect(response.status).toBe(503);
    expect(response.body.contact).toBeTruthy();
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    if (checkErrorText) expect(response.body.error).toContain('Nothing was sent');
    expect(logged).toEqual(expectedLog);
    expect(JSON.stringify(logged)).not.toContain('dana@pilots.test');
  });
});

describe('POST /api/refund-requests/lookup', () => {
  async function lookupPost(body: unknown, headers: Record<string, string> = {}) {
    const { POST } = await import('@/app/api/refund-requests/lookup/route');
    return readJson<Record<string, unknown>>(await POST(apiRequest('/api/refund-requests/lookup', { body, headers })));
  }

  it('validates orderReference + orderDate + email, rejects cross-origin, and returns unavailable gracefully without credentials', async () => {
    await loadApp({ reuseModules: true });

    expect((await lookupPost({ orderReference: '#10042', orderDate: '2026-11-01', email: 'dana@pilots.test' }, { origin: 'https://evil.example' })).status).toBe(403);
    for (const [body, field] of [
      [{ orderReference: '#10042', email: 'dana@pilots.test' }, 'orderDate'],
      [{ orderReference: '#10042', orderDate: '2026-11-01' }, 'email'],
      [{ orderReference: '#10042', orderDate: '2026-11-01', email: 'not-an-email' }, 'email'],
      [{ orderReference: '', orderDate: '2026-11-01', email: 'dana@pilots.test' }, 'orderReference'],
      [{ orderReference: '<script>', orderDate: '2026-11-01', email: 'dana@pilots.test' }, 'orderReference'],
    ] as const) {
      const res = await lookupPost(body);
      expect(res.status).toBe(400);
      expect(Object.keys(res.body.fields as object)).toContain(field);
    }

    const ok = await lookupPost({ orderReference: '#10042', orderDate: '2026-11-01', email: 'dana@pilots.test' });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe('private, no-store');
    expect(ok.body).toEqual({ status: 'unavailable' });
  });

  it('returns matched non-PII facts and enforces per-order (10/hr) and per-IP (20/hr) throttling', async () => {
    await loadApp({ reuseModules: true });
    const wixOrderLookup = await import('@/lib/refund/wix-order-lookup');
    const matched = {
      status: 'matched' as const, orderNumber: '10042', orderDate: '2026-11-01', paidIls: 690,
      alreadyRefundedIls: 0, alreadyCanceled: false, detectedProductKind: 'flight' as const, sessionDate: '2026-11-20', sessionTime: '18:30',
    };
    vi.spyOn(wixOrderLookup, 'lookupWixOrderForRefund').mockResolvedValue(matched);

    const ipHeader = { 'x-forwarded-for': '203.0.113.88' };
    const first = await lookupPost({ orderReference: '#10042', orderDate: '2026-11-01', email: 'dana@pilots.test' }, ipHeader);
    expect(first.status).toBe(200);
    expect(first.body).toEqual(matched);

    // Per-order throttle caps #10042 / 10042 at 10 requests/hr across distinct IPs
    for (let i = 1; i < 10; i += 1) {
      expect((await lookupPost({ orderReference: i % 2 === 0 ? '#10042' : '10042', orderDate: '2026-11-01', email: 'dana@pilots.test' }, { 'x-forwarded-for': `203.0.113.${100 + i}` })).status).toBe(200);
    }
    expect((await lookupPost({ orderReference: '10042', orderDate: '2026-11-01', email: 'dana@pilots.test' }, { 'x-forwarded-for': '203.0.113.199' })).status).toBe(429);

    // Per-IP throttle caps 203.0.113.88 at 20 requests/hr across distinct orders (1 already used + 19 more = 20)
    for (let i = 1; i < 20; i += 1) {
      expect((await lookupPost({ orderReference: `#200${i}`, orderDate: '2026-11-01', email: 'dana@pilots.test' }, ipHeader)).status).toBe(200);
    }
    expect((await lookupPost({ orderReference: '#29999', orderDate: '2026-11-01', email: 'dana@pilots.test' }, ipHeader)).status).toBe(429);
  });
});
