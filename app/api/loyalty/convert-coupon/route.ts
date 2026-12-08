import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { readJsonBody } from '@/lib/http/read-json-body';
import { PLAN_VOUCHER_CONVERSION_TIERS, PROMOCODE_CONVERSION_TIERS } from '@/lib/loyalty/loyalty-rules';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { resolveMemberCrewClubSnapshot } from '@/lib/wix/loyalty';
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

const flightAmountSchema = z.number().int().refine(
  (value) => (PROMOCODE_CONVERSION_TIERS as readonly number[]).includes(value),
  'Unsupported flight voucher tier'
);
const planAmountSchema = z.number().int().refine(
  (value) => (PLAN_VOUCHER_CONVERSION_TIERS as readonly number[]).includes(value),
  'Unsupported flight track voucher tier'
);

const convertCouponSchema = z.union([
  z.object({
    scope: z.literal('flight').optional(),
    amountIls: flightAmountSchema.optional(),
    idempotencyKey: idempotencyKeySchema,
  }),
  z.object({
    scope: z.literal('plan'),
    amountIls: planAmountSchema.optional(),
    idempotencyKey: idempotencyKeySchema,
  }),
]);

/**
 * Converts a verified member's Crew Club Flight Points into a single-use,
 * transferable native Wix Loyalty Coupon:
 * - Tiered Flight Voucher (`scope: 'flight'`, ₪50/₪100/₪150/₪200, Bookings, min ₪450)
 * - Tiered Flight Track Voucher (`scope: 'plan'`, ₪200/₪400/₪650/₪800, Pricing Plans, min ₪2,500)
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
      { error: 'Choose a valid Crew Club Flight Voucher or Flight Track Voucher option.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated.contactId) {
    return NextResponse.json(
      { error: 'Insufficient Flight Points for this voucher tier.' },
      { status: 409, headers: PRIVATE_NO_STORE }
    );
  }

  const memberAccessToken = extractBearerToken(request);
  const rankId =
    parsed.data.amountIls === undefined
      ? (await resolveMemberCrewClubSnapshot(authenticated).catch(() => null))?.rank.id
      : undefined;
  try {
    const result = await convertWixLoyaltyCreditsToCoupon({
      memberId: authenticated.id,
      contactId: authenticated.contactId,
      scope: parsed.data.scope ?? 'flight',
      ...(parsed.data.amountIls !== undefined ? { amountIls: parsed.data.amountIls } : {}),
      ...(rankId ? { rankId } : {}),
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
        { error: 'Insufficient Flight Points for this voucher tier.' },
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
