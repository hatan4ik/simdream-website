import { NextResponse } from 'next/server';
// First among the birthday modules so this route shares the birthday server chunk
// instead of duplicating it in the Wix worker (tests/unit/worker-bundle-rules.test.ts).
import { getWixBirthdayPricingProviderConfig } from '@/lib/wix/birthday-pricing-server';
import { readTextBody } from '@/lib/http/read-json-body';
import { getWixLoyaltyWebhookConfig, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { settlePaidOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { verifyWixLoyaltyWebhookRequest } from '@/lib/wix/loyalty-webhooks';

export const dynamic = 'force-dynamic';

const WEBHOOK_MAX_BODY_BYTES = 64 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * Receives Wix Webhooks V2 `ORDER_PAID` RS256-signed compact JWTs and posts idempotent
 * Crew Club Flight Credit awards (or recognizes settled checkout holds).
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
      { error: 'Crew Club order settlement webhook is not enabled.' },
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
  if (event.eventType !== 'order_paid') {
    return NextResponse.json(
      { action: 'ignored-event-type', earnedIls: 0 },
      { status: 200, headers: PRIVATE_NO_STORE }
    );
  }

  try {
    const result = await settlePaidOrderLoyalty(event, { claimSecret: pricingConfig?.claimSecret });
    return NextResponse.json(result, { status: 200, headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Wix loyalty order-paid webhook failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club order settlement is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
