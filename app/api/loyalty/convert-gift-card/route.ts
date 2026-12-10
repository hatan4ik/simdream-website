import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { readJsonBody } from '@/lib/http/read-json-body';
import { FRIEND_GIFTCARD_CONVERSION_ILS } from '@/lib/loyalty/loyalty-rules';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { WixLoyaltyInsufficientBalanceError } from '@/lib/wix/loyalty-coupon-convert';
import {
  convertWixLoyaltyCreditsToGiftCard,
  WixGiftCardCooldownError,
  WixGiftCardDuplicateError,
} from '@/lib/wix/loyalty-gift-card-convert';
import { WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 4 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const convertGiftCardSchema = z.object({
  amountIls: z.literal(FRIEND_GIFTCARD_CONVERSION_ILS),
  friendName: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  friendEmail: z.preprocess(emptyToUndefined, z.string().trim().email().max(254).optional()),
  personalMessage: z.preprocess(emptyToUndefined, z.string().trim().max(300).optional()),
  idempotencyKey: z
    .string()
    .trim()
    .min(8)
    .max(64)
    .regex(/^[A-Za-z0-9:_-]+$/)
    .optional(),
});

/**
 * Converts 2,200 of a verified member's Crew Club Flight Points into a never-expiring
 * ₪200 Wix Friend Gift Card (unlimited conversions).
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) {
    crossOrigin.headers.set('Cache-Control', 'private, no-store');
    return crossOrigin;
  }

  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-convert-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many gift card conversion attempts. Please wait and try again.' },
      { status: 429, headers: { 'Retry-After': String(throttle.retryAfterSeconds), ...PRIVATE_NO_STORE } }
    );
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
    console.error('Crew Club gift card auth failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club gift card conversion is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
  }
  if (!authenticated.emailVerified) {
    return NextResponse.json(
      { error: 'Confirm your email address to convert Flight Points.' },
      { status: 403, headers: PRIVATE_NO_STORE }
    );
  }

  if (!isWixLoyaltyFlagEnabled()) {
    return NextResponse.json(
      { error: 'Crew Club gift card conversion is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, requireJsonContentType: true });
  if (!body.ok) {
    body.response.headers.set('Cache-Control', 'private, no-store');
    return body.response;
  }

  const parsed = convertGiftCardSchema.safeParse(body.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Provide valid details for the ₪200 Friend Gift Card conversion.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  if (!authenticated.contactId) {
    return NextResponse.json(
      { error: 'Insufficient Flight Points for a ₪200 Friend Gift Card.', code: 'insufficient-balance' },
      { status: 409, headers: PRIVATE_NO_STORE }
    );
  }
  if (!parsed.data.friendEmail && !authenticated.email?.trim()) {
    return NextResponse.json(
      { error: 'Provide a recipient email address for the ₪200 Friend Gift Card.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  try {
    const result = await convertWixLoyaltyCreditsToGiftCard({
      memberId: authenticated.id,
      contactId: authenticated.contactId,
      ...(authenticated.email ? { senderEmail: authenticated.email } : {}),
      ...(authenticated.fullName ? { senderName: authenticated.fullName } : {}),
      ...(parsed.data.friendName ? { friendName: parsed.data.friendName } : {}),
      ...(parsed.data.friendEmail ? { friendEmail: parsed.data.friendEmail } : {}),
      ...(parsed.data.personalMessage ? { personalMessage: parsed.data.personalMessage } : {}),
      ...(parsed.data.idempotencyKey ? { idempotencyKey: parsed.data.idempotencyKey } : {}),
    });
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    if (error instanceof WixGiftCardCooldownError) {
      return NextResponse.json(
        { error: error.message, code: error.code, nextEligibleAt: error.nextEligibleAt },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    if (error instanceof WixGiftCardDuplicateError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    if (error instanceof WixLoyaltyInsufficientBalanceError) {
      return NextResponse.json(
        { error: error.message, code: 'insufficient-balance' },
        { status: 409, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Crew Club gift card conversion failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club gift card conversion is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
