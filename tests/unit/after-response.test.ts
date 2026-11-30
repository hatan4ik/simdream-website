import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REPO_ROOT } from './_support/source';

// Non-critical, one-shot work (the voucher-funded confirmation email) runs after the response so a Worker
// that ends the request cannot cut it off. It never carries payment state: the Stripe webhook keeps awaiting
// its own email so a failure there still triggers Stripe's redelivery.

const nextAfter = vi.hoisted(() => vi.fn());
vi.mock('next/server', () => ({ after: nextAfter }));

import { runAfterResponse, runBoundedBestEffort } from '@/lib/booking/after-response';

afterEach(() => {
  nextAfter.mockReset();
  vi.restoreAllMocks();
});

describe('runAfterResponse', () => {
  it('schedules the task with after() and does not run it before the response', () => {
    nextAfter.mockImplementation(() => undefined);
    const task = vi.fn().mockResolvedValue(undefined);

    runAfterResponse(task, 'booking confirmation');

    expect(nextAfter).toHaveBeenCalledTimes(1);
    expect(task).not.toHaveBeenCalled();
  });

  it('logs and swallows a failure of the scheduled task, naming it, never the booking', async () => {
    nextAfter.mockImplementation((callback: () => Promise<void>) => callback());
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    runAfterResponse(() => Promise.reject(new Error('sendgrid down')), 'booking confirmation');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(error).toHaveBeenCalledWith(expect.stringContaining('booking confirmation'), expect.any(Error));
  });

  it('runs the task at once, as before, when there is no request scope to schedule it in', async () => {
    nextAfter.mockImplementation(() => {
      throw new Error('`after` was called outside a request scope.');
    });
    const task = vi.fn().mockResolvedValue(undefined);

    runAfterResponse(task, 'booking confirmation');
    await Promise.resolve();

    expect(task).toHaveBeenCalledTimes(1);
  });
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
