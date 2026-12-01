import 'server-only';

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
