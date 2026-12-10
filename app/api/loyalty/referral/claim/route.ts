import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { getWixLoyaltyReferralSecret, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { extractBearerToken } from '@/lib/wix/loyalty-cron-auth';
import { claimWingmanFriendCoupon, WingmanReferralError } from '@/lib/wix/loyalty-referral';
import { isWixNativeReferralCode } from '@/lib/wix/wix-referral-program';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 4 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const claimReferralSchema = z.object({
  referralCode: z.string().trim().min(1).max(256),
  friendName: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  friendEmail: z.string().trim().email().max(254),
  friendPhone: z
    .string()
    .trim()
    .min(7)
    .max(40)
    .refine((value) => value.replace(/\D/g, '').length >= 7, 'Valid phone number required.'),
});

function mapReferralErrorStatus(error: WingmanReferralError): number {
  if (error.code === 'invalid-code') return 400;
  if (error.code === 'self-referral' || error.code === 'existing-customer' || error.code === 'annual-cap') {
    return 409;
  }
  return 503;
}

/**
 * Claims a single-use ₪50 Wingman friend coupon for a strictly first-time SimDream pilot
 * using a signed Wingman referral code.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) {
    crossOrigin.headers.set('Cache-Control', 'private, no-store');
    return crossOrigin;
  }

  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-referral-claim-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many referral claim attempts. Please wait and try again.' },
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
      { error: 'Wingman referrals are temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, requireJsonContentType: true });
  if (!body.ok) {
    body.response.headers.set('Cache-Control', 'private, no-store');
    return body.response;
  }

  const parsed = claimReferralSchema.safeParse(body.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Provide a valid Wingman referral code, email address, and phone number.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  const secret = getWixLoyaltyReferralSecret();
  if (!isWixNativeReferralCode(parsed.data.referralCode) && !secret) {
    return NextResponse.json(
      { error: 'Wingman referrals are temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }

  const memberAccessToken = extractBearerToken(request);
  try {
    const result = await claimWingmanFriendCoupon({
      referralCode: parsed.data.referralCode,
      friendEmail: parsed.data.friendEmail,
      friendPhone: parsed.data.friendPhone,
      ...(parsed.data.friendName ? { friendName: parsed.data.friendName } : {}),
      ...(secret ? { secret } : {}),
      ...(memberAccessToken ? { memberAccessToken } : {}),
    });
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch (error) {
    if (error instanceof WingmanReferralError) {
      const status = mapReferralErrorStatus(error);
      if (status >= 500) {
        console.error('Wingman referral claim upstream error', error.code, error.status);
      }
      return NextResponse.json(
        { error: status >= 500 ? 'Wingman referrals are temporarily unavailable.' : error.message, code: error.code },
        { status, headers: PRIVATE_NO_STORE }
      );
    }
    console.error('Wingman referral claim failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Wingman referrals are temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
