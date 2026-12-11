import { NextResponse } from 'next/server';
// First among the birthday modules so this route shares the birthday server chunk
// instead of duplicating it in the Wix worker (tests/unit/worker-bundle-rules.test.ts).
import { getWixBirthdayPricingProviderConfig } from '@/lib/wix/birthday-pricing-server';
import { readTextBody } from '@/lib/http/read-json-body';
import { getWixLoyaltyWebhookConfig, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { reverseOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { verifyWixLoyaltyWebhookRequest } from '@/lib/wix/loyalty-webhooks';

export const dynamic = 'force-dynamic';

const WEBHOOK_MAX_BODY_BYTES = 64 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * Receives Wix Webhooks V2 `ORDER_CANCELED` / `ORDER_REFUNDED` RS256-signed compact JWTs
 * and idempotently restores spent Flight Credits and revokes earned credits for the order.
 */
export async function POST(request: Request) {
  const read = await readTextBody(request, { maxBytes: WEBHOOK_MAX_BODY_BYTES });
  if (!read.ok) {
    read.response.headers.set('Cache-Control', 'private, no-store');
    return read.response;
  }

  const webhookConfig = getWixLoyaltyWebhookConfig();
  const pricingConfig = getWixBirthdayPricingProviderConfig();
  if (!isWixLoyaltyFlagEnabled() || (!webhookConfig && !pricingConfig?.claimSecret)) {
    return NextResponse.json(
      { error: 'Crew Club order reversal webhook is not enabled.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const event = await verifyWixLoyaltyWebhookRequest({
    rawBody: read.text,
    headers: request.headers,
    webhookConfig,
    claimSecret: pricingConfig?.claimSecret,
    claimFieldId: pricingConfig?.claimFieldId,
  });
  if (!event) {
    return NextResponse.json(
      { error: 'Invalid Wix loyalty webhook signature or payload.' },
      { status: 401, headers: PRIVATE_NO_STORE }
    );
  }
  if (event.eventType !== 'order_canceled' && event.eventType !== 'order_refunded') {
    return NextResponse.json(
      { action: 'ignored-event-type', restoredIls: 0, revokedIls: 0 },
      { status: 200, headers: PRIVATE_NO_STORE }
    );
  }

  try {
    const result = await reverseOrderLoyalty(event, { claimSecret: pricingConfig?.claimSecret });
    return NextResponse.json(result, { status: 200, headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Wix loyalty order-reversed webhook failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club order reversal is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
