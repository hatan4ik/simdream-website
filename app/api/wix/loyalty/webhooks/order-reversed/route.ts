import { NextResponse } from 'next/server';
import { readTextBody } from '@/lib/http/read-json-body';
import {
  getWixLoyaltyClaimFieldId,
  getWixLoyaltyCliWebhookSecret,
  getWixLoyaltyWebhookConfig,
  isWixLoyaltyFlagEnabled,
} from '@/lib/wix/loyalty-config';
import { reverseOrderLoyalty } from '@/lib/wix/loyalty-settlement';
import { verifyWixLoyaltyWebhookRequest } from '@/lib/wix/loyalty-webhooks';

export const dynamic = 'force-dynamic';

const WEBHOOK_MAX_BODY_BYTES = 64 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * Receives Wix Webhooks V2 `ORDER_CANCELED` / `ORDER_REFUNDED` RS256-signed compact JWTs
 * or HMAC-signed CLI Custom App events and idempotently restores spent Flight Credits and revokes earned credits.
 */
export async function POST(request: Request) {
  const read = await readTextBody(request, { maxBytes: WEBHOOK_MAX_BODY_BYTES });
  if (!read.ok) {
    read.response.headers.set('Cache-Control', 'private, no-store');
    return read.response;
  }

  const webhookConfig = getWixLoyaltyWebhookConfig();
  const claimSecret = getWixLoyaltyCliWebhookSecret() ?? undefined;
  const claimFieldId = getWixLoyaltyClaimFieldId();
  if (!isWixLoyaltyFlagEnabled() || (!webhookConfig && !claimSecret)) {
    return NextResponse.json(
      { error: 'Crew Club order reversal webhook is not enabled.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const event = await verifyWixLoyaltyWebhookRequest({
    rawBody: read.text,
    headers: request.headers,
    webhookConfig,
    claimSecret,
    claimFieldId,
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
    const result = await reverseOrderLoyalty(event, { claimSecret, claimFieldId });
    return NextResponse.json(result, { status: 200, headers: PRIVATE_NO_STORE });
  } catch (error) {
    console.error('Wix loyalty order-reversed webhook failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club order reversal is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
