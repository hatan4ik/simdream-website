import { hmacSha256Digests } from './birthday-claim.ts';

const DEFAULT_SITE_ORIGIN = 'https://headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
const FORWARD_TIMEOUT_MS = 8_000;

export type ForwardedOrderEventType = 'order_paid' | 'order_canceled' | 'order_refunded';

/**
 * Forwards a Wix eCommerce order lifecycle event from the Wix CLI app to the
 * SimDream Next.js loyalty webhook endpoint, signed with HMAC-SHA-256 using
 * `WIX_BIRTHDAY_CLAIM_SECRET` and a Unix-second timestamp replay guard.
 */
export async function forwardSimDreamOrderEvent(
  eventType: ForwardedOrderEventType,
  order: unknown
): Promise<void> {
  if (!order || typeof order !== 'object') return;
  const secret = process.env.WIX_BIRTHDAY_CLAIM_SECRET?.trim();
  if (!secret || secret.length < 32) {
    console.warn('[simdream-order-webhook] WIX_BIRTHDAY_CLAIM_SECRET missing; skipping forward');
    return;
  }

  const origin = (process.env.SIMDREAM_SITE_ORIGIN?.trim() || DEFAULT_SITE_ORIGIN).replace(/\/+$/, '');
  const path =
    eventType === 'order_paid'
      ? '/api/wix/loyalty/webhooks/order-paid'
      : '/api/wix/loyalty/webhooks/order-reversed';
  const rawBody = JSON.stringify({ eventType, order });
  const timestamp = String(Math.floor(Date.now() / 1_000));
  const { base64url: signature } = await hmacSha256Digests(secret, `${timestamp}.${rawBody}`);

  try {
    const response = await fetch(`${origin}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SimDream-Webhook-Timestamp': timestamp,
        'X-SimDream-Webhook-Signature': signature,
      },
      body: rawBody,
      signal: AbortSignal.timeout(FORWARD_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.warn(`[simdream-order-webhook] ${eventType} forward returned HTTP ${response.status}`);
    }
  } catch (err) {
    console.warn(
      `[simdream-order-webhook] ${eventType} forward failed:`,
      err instanceof Error ? err.name : 'unknown'
    );
  }
}
