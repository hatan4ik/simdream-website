import { settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { handleLoyaltyOrderWebhook } from '@/lib/wix/loyalty-webhooks';

export const dynamic = 'force-dynamic';

/**
 * Receives Wix Webhooks V2 `ORDER_PAID` RS256-signed compact JWTs or HMAC-signed CLI
 * Custom App events and posts idempotent Crew Club Flight Credit awards (or recognizes settled checkout holds).
 */
export function POST(request: Request) {
  return handleLoyaltyOrderWebhook(request, {
    expectedEventTypes: ['order_paid'],
    ignoredBody: { action: 'ignored-event-type', earnedIls: 0 },
    disabledError: 'Crew Club order settlement webhook is not enabled.',
    unavailableError: 'Crew Club order settlement is temporarily unavailable.',
    failureLogLabel: 'Wix loyalty order-paid webhook failed',
    handle: settlePaidOrderLoyalty,
  });
}
