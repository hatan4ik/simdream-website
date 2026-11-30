import 'server-only';

import { after } from 'next/server';

/**
 * Runs non-critical, one-shot work after the HTTP response, so a Worker that ends the request cannot cut it
 * off. Use it only for work that may fail without changing the outcome (an informational email). It must
 * never carry payment or reservation state: those keep their durable, retried paths (the Stripe webhook
 * awaits its own email so a failure triggers Stripe's redelivery).
 *
 * A failure is logged under `label` and never rethrown. Outside a request scope (a script, a test) `after()`
 * throws, and the task runs at once instead, which is how it behaved before it was scheduled.
 */
export function runAfterResponse(task: () => Promise<unknown>, label: string): void {
  const guarded = async () => {
    try {
      await task();
    } catch (error) {
      console.error(`Background task failed: ${label}`, error);
    }
  };
  try {
    after(guarded);
  } catch {
    void guarded();
  }
}

const DEFAULT_BEST_EFFORT_TIMEOUT_MS = 3_000;

/**
 * Awaits a non-critical one-shot task (such as a confirmation email for an already-confirmed
 * voucher booking) up to `timeoutMs` before returning, so runtimes without a durable
 * `waitUntil` ExecutionContext (such as Wix Managed Hosting's Worker runner) do not drop
 * the email when the HTTP response flushes. Failures and timeouts are logged, never thrown.
 */
export async function runBoundedBestEffort(
  task: () => Promise<unknown>,
  label: string,
  timeoutMs = DEFAULT_BEST_EFFORT_TIMEOUT_MS
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const guarded = (async () => {
    try {
      await task();
    } catch (error) {
      console.error(`Best-effort task failed: ${label}`, error);
    }
  })();
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      console.warn(`Best-effort task timed out after ${timeoutMs}ms: ${label}`);
      resolve();
    }, timeoutMs);
  });
  try {
    await Promise.race([guarded, deadline]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
