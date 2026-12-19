import { hmacSha256Digests } from './birthday-claim';

const FORWARD_TIMEOUT_MS = 8_000;

export type ForwardedOrderEventType = 'order_paid' | 'order_canceled' | 'order_refunded';

/**
 * Classifies a Wix eCommerce payment status into a forwarded SimDream event.
 * Never forwards `'PARTIALLY_REFUNDED'` as a full reversal unless the order itself is `'CANCELED'`
 * (e.g., Israeli Consumer Protection Law §14ה cancellation with a 5% / ₪100 statutory fee).
 */
export function classifyPaymentStatusEvent(
  paymentStatus: unknown,
  orderStatus?: unknown
): ForwardedOrderEventType | null {
  const status = String(paymentStatus ?? '').trim().toUpperCase();
  if (status === 'PAID') return 'order_paid';
  if (status === 'FULLY_REFUNDED' || status === 'REFUNDED') return 'order_refunded';
  if (status === 'PARTIALLY_REFUNDED') {
    const normalizedOrderStatus = String(orderStatus ?? '').trim().toUpperCase();
    if (normalizedOrderStatus === 'CANCELED' || normalizedOrderStatus === 'CANCELLED') {
      return 'order_canceled';
    }
  }
  return null;
}

function resolveSiteOrigin(): string {
  const rawOrigin = process.env.SIMDREAM_SITE_ORIGIN?.trim();
  if (!rawOrigin) {
    throw new Error('[simdream-order-webhook] SIMDREAM_SITE_ORIGIN is not configured');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawOrigin);
  } catch {
    throw new Error('[simdream-order-webhook] SIMDREAM_SITE_ORIGIN must be a valid https:// origin');
  }
  if (
    parsed.protocol !== 'https:' ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    (parsed.pathname && parsed.pathname !== '/') ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error('[simdream-order-webhook] SIMDREAM_SITE_ORIGIN must be a valid https:// origin');
  }
  return parsed.origin;
}

/**
 * Forwards a Wix eCommerce order lifecycle event from the Wix CLI app to the
 * SimDream Next.js loyalty webhook endpoint, signed with HMAC-SHA-256 using
 * `WIX_BIRTHDAY_CLAIM_SECRET` and a Unix-second timestamp replay guard.
 *
 * Throws on configuration errors, network/timeout failures, or non-2xx HTTP
 * responses so Wix's event runner retries failed deliveries.
 */
export async function forwardSimDreamOrderEvent(
  eventType: ForwardedOrderEventType,
  order: unknown
): Promise<void> {
  if (!order || typeof order !== 'object') return;

  const secret = process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error('[simdream-order-webhook] WIX_BIRTHDAY_CLAIM_SECRET missing or shorter than 32 characters');
  }

  const origin = resolveSiteOrigin();
  const path =
    eventType === 'order_paid'
      ? '/api/wix/loyalty/webhooks/order-paid'
      : '/api/wix/loyalty/webhooks/order-reversed';
  const rawBody = JSON.stringify({ eventType, order });
  const timestamp = String(Math.floor(Date.now() / 1_000));
  const { base64url: signature } = await hmacSha256Digests(secret, `${timestamp}.${rawBody}`);

  let response: Response;
  try {
    response = await fetch(`${origin}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SimDream-Webhook-Timestamp': timestamp,
        'X-SimDream-Webhook-Signature': signature,
      },
      body: rawBody,
      signal: AbortSignal.timeout(FORWARD_TIMEOUT_MS),
    });
  } catch (err) {
    const reason = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    throw new Error(`[simdream-order-webhook] ${eventType} forward failed (${reason})`, { cause: err });
  }

  await response.body?.cancel().catch(() => {});
  if (!response.ok) {
    throw new Error(`[simdream-order-webhook] ${eventType} forward returned HTTP ${response.status}`);
  }
}
