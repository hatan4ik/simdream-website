import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REPO_ROOT } from './_support/source';
import { runBoundedBestEffort } from '@/lib/booking/after-response';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('runBoundedBestEffort', () => {
  it('awaits a fast task before resolving so Worker runtimes without durable waitUntil do not drop it', async () => {
    let completed = false;
    await runBoundedBestEffort(async () => {
      await Promise.resolve();
      completed = true;
    }, 'voucher booking confirmation email');

    expect(completed).toBe(true);
  });

  it('logs and swallows task failures without throwing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await runBoundedBestEffort(() => Promise.reject(new Error('sendgrid down')), 'voucher booking confirmation email');

    expect(error).toHaveBeenCalledWith(expect.stringContaining('voucher booking confirmation email'), expect.any(Error));
  });

  it('caps a stalled task at the timeout budget and logs a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await runBoundedBestEffort(() => new Promise(() => undefined), 'voucher booking confirmation email', 15);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('timed out after 15ms'));
  });
});

describe('checkout composition', () => {
  it('sends the voucher-funded confirmation through runBoundedBestEffort', () => {
    const source = readFileSync(path.join(REPO_ROOT, 'lib/booking/checkout-composition.ts'), 'utf8');
    expect(source).toMatch(/runBoundedBestEffort\(\(\) => sendBookingConfirmationEmail\(booking\)/);
  });
});
