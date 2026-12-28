import { revokeDigitalGiftCardOrderReversed } from '@/lib/wix/gift-card-fulfillment';
import { revokeGiftCertificateOrderReversed } from '@/lib/wix/gift-certificate-fulfillment';
import { reverseOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { handleLoyaltyOrderWebhook } from '@/lib/wix/loyalty-webhooks';
import { recordOrderReversedTraceability } from '@/lib/wix/promo-traceability-orders';

export const dynamic = 'force-dynamic';

/**
 * Receives Wix Webhooks V2 `ORDER_CANCELED` / `ORDER_REFUNDED` RS256-signed compact JWTs
 * or HMAC-signed CLI Custom App events. Always revokes unredeemed Flight Gift Certificates
 * when Wix is configured; Crew Club loyalty reversal remains gated on `WIX_LOYALTY_ENABLED`.
 */
export function POST(request: Request) {
  return handleLoyaltyOrderWebhook(request, {
    expectedEventTypes: ['order_canceled', 'order_refunded'],
    ignoredBody: { action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 },
    disabledError: 'Crew Club order reversal webhook is not enabled.',
    unavailableError: 'Crew Club order reversal is temporarily unavailable.',
    failureLogLabel: 'Wix loyalty order-reversed webhook failed',
    handle: async (event, opts) => {
      if (!opts.loyaltyEnabled) {
        await revokeGiftCertificateOrderReversed(event);
        await revokeDigitalGiftCardOrderReversed(event);
        await recordOrderReversedTraceability(event, undefined, { strict: true });
        return { action: 'loyalty-disabled', restoredIls: 0, revokedIls: 0 };
      }
      return reverseOrderLoyalty(event, { ...opts, strictTraceability: true });
    },
  });
}
