import { fulfillDigitalGiftCardOrderPaid } from '@/lib/wix/gift-card-fulfillment';
import { fulfillGiftCertificateOrderPaid } from '@/lib/wix/gift-certificate-fulfillment';
import { settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { handleLoyaltyOrderWebhook } from '@/lib/wix/loyalty-webhooks';
import { recordOrderPaidTraceability } from '@/lib/wix/promo-traceability-orders';

export const dynamic = 'force-dynamic';

/**
 * Receives Wix Webhooks V2 `ORDER_PAID` RS256-signed compact JWTs or HMAC-signed CLI
 * Custom App events. Always fulfills Flight Gift Certificate line items when Wix is
 * configured; Crew Club loyalty settlement remains gated on `WIX_LOYALTY_ENABLED`.
 */
export function POST(request: Request) {
  return handleLoyaltyOrderWebhook(request, {
    expectedEventTypes: ['order_paid'],
    ignoredBody: { action: 'ignored-event-type', earnedIls: 0 },
    disabledError: 'Crew Club order settlement webhook is not enabled.',
    unavailableError: 'Crew Club order settlement is temporarily unavailable.',
    failureLogLabel: 'Wix loyalty order-paid webhook failed',
    handle: async (event, opts) => {
      if (!opts.loyaltyEnabled) {
        await fulfillGiftCertificateOrderPaid(event, undefined, { siteOrigin: opts.requestOrigin });
        await fulfillDigitalGiftCardOrderPaid(event, undefined, { siteOrigin: opts.requestOrigin });
        await recordOrderPaidTraceability({ event });
        return { action: 'loyalty-disabled', earnedIls: 0 };
      }
      return settlePaidOrderLoyalty(event, { ...opts, siteOrigin: opts.requestOrigin });
    },
  });
}
