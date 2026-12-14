import { reverseOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { handleLoyaltyOrderWebhook } from '@/lib/wix/loyalty-webhooks';

export const dynamic = 'force-dynamic';

/**
 * Receives Wix Webhooks V2 `ORDER_CANCELED` / `ORDER_REFUNDED` RS256-signed compact JWTs
 * or HMAC-signed CLI Custom App events and idempotently restores spent Flight Credits and revokes earned credits.
 */
export function POST(request: Request) {
  return handleLoyaltyOrderWebhook(request, {
    expectedEventTypes: ['order_canceled', 'order_refunded'],
    ignoredBody: { action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 },
    disabledError: 'Crew Club order reversal webhook is not enabled.',
    unavailableError: 'Crew Club order reversal is temporarily unavailable.',
    failureLogLabel: 'Wix loyalty order-reversed webhook failed',
    handle: reverseOrderLoyalty,
  });
}
