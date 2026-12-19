import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getBearerToken } from '@/lib/auth/request-auth';
import { PRIVATE_NO_STORE, withPrivateJsonPost } from '@/lib/http/api-route';
import { blankToUndefined } from '@/lib/validation';
import { getWixLoyaltyReferralSecret, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { claimWingmanFriendCoupon, WingmanReferralError } from '@/lib/wix/loyalty-referral';
import { isWixNativeReferralCode } from '@/lib/wix/wix-referral-program';

export const dynamic = 'force-dynamic';

const claimReferralSchema = z.object({
  referralCode: z.string().trim().min(1).max(256),
  friendName: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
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
  if (error.code === 'self-referral' || error.code === 'existing-customer' || error.code === 'annual-cap') return 409;
  return 503;
}

/** Claims a single-use ₪50 Wingman friend coupon for a strictly first-time SimDream pilot. */
export function POST(request: Request) {
  return withPrivateJsonPost(
    request,
    {
      scope: 'wix-loyalty-referral-claim-ip',
      tooManyMessage: 'Too many referral claim attempts. Please wait and try again.',
      checkReady: () =>
        isWixLoyaltyFlagEnabled()
          ? null
          : NextResponse.json({ error: 'Wingman referrals are temporarily unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE }),
      schema: claimReferralSchema,
      invalidBodyMessage: 'Provide a valid Wingman referral code, email address, and phone number.',
      rejectHoneypot: true,
      extraRules: (data) => [
        {
          scope: 'wix-loyalty-referral-code',
          subject: data.referralCode.trim().toLowerCase(),
          limit: 15,
          windowSeconds: 86_400,
        },
      ],
    },
    async ({ data, json }) => {
      const secret = getWixLoyaltyReferralSecret();
      if (!isWixNativeReferralCode(data.referralCode) && !secret) {
        return json({ error: 'Wingman referrals are temporarily unavailable.' }, 503);
      }
      const memberAccessToken = getBearerToken(request);
      try {
        const result = await claimWingmanFriendCoupon({
          referralCode: data.referralCode,
          friendEmail: data.friendEmail,
          friendPhone: data.friendPhone,
          ...(data.friendName ? { friendName: data.friendName } : {}),
          ...(secret ? { secret } : {}),
          ...(memberAccessToken ? { memberAccessToken } : {}),
        });
        return json(result);
      } catch (error) {
        if (error instanceof WingmanReferralError) {
          const status = mapReferralErrorStatus(error);
          if (status >= 500) console.error('Wingman referral claim upstream error', error.code, error.status);
          return json(
            { error: status >= 500 ? 'Wingman referrals are temporarily unavailable.' : error.message, code: error.code },
            status
          );
        }
        console.error('Wingman referral claim failed', error instanceof Error ? error.name : 'unknown');
        return json({ error: 'Wingman referrals are temporarily unavailable.' }, 503);
      }
    }
  );
}
