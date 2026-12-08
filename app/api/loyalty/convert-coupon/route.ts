import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import {
  convertWixLoyaltyCreditsToCoupon,
  WixLoyaltyDuplicateConversionError,
  WixLoyaltyInsufficientBalanceError,
} from '@/lib/wix/loyalty-coupon-convert';
import { WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 4 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice('Bearer '.length).trim() : '';
  return token || null;
}

const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(64)
  .regex(/^[A-Za-z0-9:_-]+$/)
  .optional();

const convertCouponSchema = z.union([
  z.object({
    scope: z.literal('flight').optional(),
    amountIls: z.literal(200),
    idempotencyKey: idempotencyKeySchema,
  }),
  z.object({
    scope: z.literal('plan'),
    amountIls: z.literal(800),
    idempotencyKey: idempotencyKeySchema,
  }),
]);

/**
 * Converts a verified member's Crew Club Flight Credits into a single-use,
 * transferable Wix promo coupon:
 * - ₪200 Flight Voucher (`scope: 'flight'`, `CREW-XXXXXXXX`, Bookings, min ₪450)
 * - ₪800 Flight Track Voucher (`scope: 'plan'`, `CREW-PLAN-XXXXXXXX`, Pricing Plans, min ₪2,500)
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) {
    crossOrigin.headers.set('Cache-Control', 'private, no-store');
    return crossOrigin;
  }

  let authenticated;
  try {
    authenticated = await requireAuthenticatedUser(request);
  } catch (error) {
    if (error instanceof WixMemberAuthUnavailableError) {
      return NextResponse.json(
        { error: 'Member authentication is temporarily unavailable.' },
        { status: 503, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Crew Club convert auth failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club voucher conversion is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }
  if (!authenticated.emailVerified) {
    return NextResponse.json(
      { error: 'Confirm your email address to convert Flight Credits.' },
      { status: 403, headers: PRIVATE_NO_STORE }
    );
  }

  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-convert-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many voucher conversion attempts. Please wait and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(throttle.retryAfterSeconds),
          ...PRIVATE_NO_STORE,
        },
      }
    );
  }

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json(
      { error: 'Crew Club voucher conversion is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, requireJsonContentType: true });
  if (!body.ok) {
    body.response.headers.set('Cache-Control', 'private, no-store');
    return body.response;
  }

  const parsed = convertCouponSchema.safeParse(body.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Choose a valid voucher option (₪200 Flight Voucher or ₪800 Plan Voucher).' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated.contactId) {
    return NextResponse.json(
      { error: 'Insufficient Flight Credits for this voucher tier.' },
      { status: 409, headers: PRIVATE_NO_STORE }
    );
  }

  const memberAccessToken = extractBearerToken(request);
  try {
    const result = await convertWixLoyaltyCreditsToCoupon({
      memberId: authenticated.id,
      contactId: authenticated.contactId,
      scope: parsed.data.scope ?? 'flight',
      amountIls: parsed.data.amountIls,
      ...(parsed.data.idempotencyKey ? { idempotencyKey: parsed.data.idempotencyKey } : {}),
      ...(memberAccessToken ? { memberAccessToken } : {}),
    });
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    if (error instanceof WixLoyaltyDuplicateConversionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    if (error instanceof WixLoyaltyInsufficientBalanceError) {
      return NextResponse.json(
        { error: 'Insufficient Flight Credits for this voucher tier.' },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Crew Club coupon conversion failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club voucher conversion is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
