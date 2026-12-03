import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadApp } from '../support/app';
import { apiRequest, readJson } from '../support/http';
import { HONEYPOT_FIELD } from '@/lib/security/honeypot';

const REQUEST = {
  clientRequestId: '8d7f8f2e-9c41-4b0e-a8c1-0a1b2c3d4e5f',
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
};

type ServerModule = typeof import('@/lib/refund/server');

const behaviour: { submit: () => Promise<never> } = {
  submit: async () => {
    throw new Error('unset');
  },
};

async function loadRoute() {
  vi.resetModules();
  vi.doMock('@/lib/refund/server', async (importOriginal) => ({
    ...(await importOriginal<ServerModule>()),
    submitRefundRequest: () => behaviour.submit(),
  }));
  await loadApp();
  const route = await import('@/app/api/refund-requests/route');
  const server = await import('@/lib/refund/server');
  return { route, RefundUnavailableError: server.RefundUnavailableError };
}

let logged: unknown[][];
beforeEach(() => {
  logged = [];
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    logged.push(args);
  });
});
afterEach(() => {
  vi.doUnmock('@/lib/refund/server');
  vi.restoreAllMocks();
});

describe('POST /api/refund-requests when the service fails', () => {
  async function submitWith(makeError: (classes: { RefundUnavailableError: new () => Error }) => unknown) {
    const { route, RefundUnavailableError } = await loadRoute();
    behaviour.submit = async () => {
      throw makeError({ RefundUnavailableError });
    };
    return readJson<{ error: string; contact?: unknown }>(
      await route.POST(apiRequest('/api/refund-requests', { body: { ...REQUEST, clientRequestId: crypto.randomUUID() } }))
    );
  }

  it('answers 503 with the desk contact and no log line when email delivery is unavailable', async () => {
    const response = await submitWith(({ RefundUnavailableError }) => new RefundUnavailableError());

    expect(response.status).toBe(503);
    expect(response.body.error).toContain('Nothing was sent');
    expect(response.body.contact).toBeTruthy();
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(logged).toEqual([]);
  });

  it('answers 503 and logs only the error name for an unexpected failure', async () => {
    const response = await submitWith(() => new TypeError('connect ECONNREFUSED dana@pilots.test'));

    expect(response.status).toBe(503);
    expect(response.body.contact).toBeTruthy();
    expect(logged).toEqual([['Refund request failed', 'TypeError']]);
    expect(JSON.stringify(logged)).not.toContain('dana@pilots.test');
  });

  it('answers 503 and logs "unknown" when something that is not an Error is thrown', async () => {
    const response = await submitWith(() => 'a plain string');

    expect(response.status).toBe(503);
    expect(logged).toEqual([['Refund request failed', 'unknown']]);
  });
});
