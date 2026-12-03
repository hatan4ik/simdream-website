import { vi } from 'vitest';
import { generateKantorovichSlots } from '@/lib/scheduler/kantorovich-engine';
import type { TestApp } from '../support/app';
import { apiRequest, readJson, type JsonResponse } from '../support/http';

/** Makes lib/sendgrid use the (mocked) SendGrid transport instead of simulation mode. */
export const MAIL_ENV: Record<string, string> = { SENDGRID_API_KEY: 'SG.qa-reliability-transport-key' };

/** Package per flight duration, for picking whichever departure is open. */
export const PACKAGE_FOR_DURATION: Record<number, string> = {
  30: 'pkg-discovery-30',
  45: 'pkg-promo-45',
  60: 'pkg-captain-60',
  90: 'pkg-ultimate-90',
};

export interface CheckoutResponseBody {
  kind?: 'wix-gift-card';
  url?: string;
  error?: string;
  fields?: Record<string, string>;
}

export async function postCheckout(
  app: TestApp,
  body: Record<string, unknown>,
  headers?: Record<string, string>
): Promise<JsonResponse<CheckoutResponseBody>> {
  const { POST } = await app.routes.checkout();
  return readJson<CheckoutResponseBody>(await POST(apiRequest('/api/checkout', { body, headers })));
}

export function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

export async function isSlotAvailable(_app: TestApp, date: string, durationMinutes: number, startTime: string) {
  const slots = generateKantorovichSlots(date, durationMinutes, []);
  return slots.some((slot) => slot.startTime === startTime && slot.available);
}

/** First open departure on a date across durations, optionally restricted to a time window. */
export async function findOpenDeparture(
  _app: TestApp,
  date: string,
  window: { after?: string; before?: string } = {}
) {
  for (const duration of Object.keys(PACKAGE_FOR_DURATION).map(Number)) {
    const slots = generateKantorovichSlots(date, duration, []);
    const open = slots.find(
      (slot) =>
        slot.available &&
        (window.after === undefined || slot.startTime > window.after) &&
        (window.before === undefined || slot.startTime < window.before)
    );
    if (open) return { slot: open, packageId: PACKAGE_FOR_DURATION[duration], durationMinutes: duration };
  }
  throw new Error(`No open departure on ${date} within ${JSON.stringify(window)}`);
}

export interface MailProbe {
  failNext(count: number): void;
  sentCount(): number;
}

/**
 * Replaces the SendGrid HTTP transport (`@/lib/sendgrid-transport`) so the real lib/sendgrid
 * code runs end to end. Call before loadApp, pass MAIL_ENV, and `vi.doUnmock('@/lib/sendgrid-transport')`
 * after the test.
 */
export function mockMailTransport(): MailProbe {
  const delivered: Array<{ to: string; subject: string }> = [];
  let failures = 0;
  const send = vi.fn(async (message: { to?: unknown; subject?: unknown }) => {
    if (failures > 0) {
      failures -= 1;
      throw new Error('SendGrid responded 503 Service Unavailable');
    }
    delivered.push({ to: String(message.to), subject: String(message.subject) });
  });
  vi.doMock('@/lib/sendgrid-transport', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/sendgrid-transport')>();
    return { ...actual, sendSendgridMail: send };
  });
  return {
    failNext: (count) => {
      failures = count;
    },
    sentCount: () => delivered.length,
  };
}
