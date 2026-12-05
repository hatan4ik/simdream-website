import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSendgridConfiguredNow, sendSendgridMail } from '@/lib/sendgrid-transport';

describe('sendgrid-transport', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('evaluates SENDGRID_API_KEY lazily at call time', () => {
    vi.stubEnv('SENDGRID_API_KEY', '');
    expect(isSendgridConfiguredNow()).toBe(false);
    vi.stubEnv('SENDGRID_API_KEY', 'SG.fixture-key');
    expect(isSendgridConfiguredNow()).toBe(true);
  });

  it('strips newlines from email subjects to avoid SendGrid 400 errors', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-value');
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);

    await sendSendgridMail({
      to: 'desk@simdream.co.il',
      from: 'info@simdream.co.il',
      subject: 'Workshop\r\nAcme\nAviation',
      html: '<p>Hello</p>',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0]![1].body)) as { subject: string };
    expect(body.subject).toBe('Workshop Acme Aviation');
  });

  it('trims trailing newlines from SENDGRID_API_KEY in Authorization header', async () => {
    vi.stubEnv('SENDGRID_API_KEY', 'SG.test-key-with-newline\n');
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);

    expect(isSendgridConfiguredNow()).toBe(true);
    await sendSendgridMail({
      to: 'pilot@example.com',
      from: 'support@simdream.co.il',
      subject: 'Test',
      html: '<p>Hi</p>',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer SG.test-key-with-newline' }),
      })
    );
  });
});
