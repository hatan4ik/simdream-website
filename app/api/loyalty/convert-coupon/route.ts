import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getBearerToken } from '@/lib/auth/request-auth';
import { PRIVATE_NO_STORE, withPrivateJsonPost } from '@/lib/http/api-route';
import { PLAN_VOUCHER_CONVERSION_TIERS, PROMOCODE_CONVERSION_TIERS } from '@/lib/loyalty/loyalty-rules';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import {
  convertWixLoyaltyCreditsToCoupon,
  WixLoyaltyDuplicateConversionError,
  WixLoyaltyInsufficientBalanceError,
  WixLoyaltyTierMismatchError,
} from '@/lib/wix/loyalty-coupon-convert';

export const dynamic = 'force-dynamic';

const idempotencyKeySchema = z.string().trim().min(8).max(128).regex(/^[A-Za-z0-9:_-]+$/);
const flightAmountSchema = z.number().int().refine(
  (value) => (PROMOCODE_CONVERSION_TIERS as readonly number[]).includes(value),
  'Unsupported flight voucher tier'
);
const planAmountSchema = z.number().int().refine(
  (value) => (PLAN_VOUCHER_CONVERSION_TIERS as readonly number[]).includes(value),
  'Unsupported flight track voucher tier'
);

const convertCouponSchema = z.union([
  z.object({ scope: z.literal('flight').optional(), amountIls: flightAmountSchema.optional(), idempotencyKey: idempotencyKeySchema }),
  z.object({ scope: z.literal('plan'), amountIls: planAmountSchema.optional(), idempotencyKey: idempotencyKeySchema }),
]);

/** Converts a verified member's Crew Club Flight Points into a single-use native Wix Loyalty Coupon. */
export function POST(request: Request) {
  return withPrivateJsonPost(
    request,
    {
      scope: 'wix-loyalty-convert-ip',
      tooManyMessage: 'Too many voucher conversion attempts. Please wait and try again.',
      auth: {
        logContext: 'Crew Club convert auth failed',
        unavailableError: 'Crew Club voucher conversion is temporarily unavailable.',
        unverifiedError: 'Confirm your email address to convert Flight Points.',
      },
      checkReady: () =>
        isWixLoyaltyFlagEnabled()
          ? null
          : NextResponse.json({ error: 'Crew Club voucher conversion is temporarily unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE }),
      schema: convertCouponSchema,
      invalidBodyMessage: 'Choose a valid Crew Club Flight Voucher or Flight Track Voucher option.',
    },
    async ({ data, user, json }) => {
      if (!user.contactId) return json({ error: 'Insufficient Flight Points for this voucher tier.' }, 409);
      const memberAccessToken = getBearerToken(request);
      try {
        const result = await convertWixLoyaltyCreditsToCoupon({
          memberId: user.id,
          contactId: user.contactId,
          scope: data.scope ?? 'flight',
          amountIls: data.amountIls,
          idempotencyKey: data.idempotencyKey,
          memberAccessToken,
          customerEmail: user.email,
          customerName: user.fullName,
        });
        return json(result);
      } catch (error) {
        if (error instanceof WixLoyaltyDuplicateConversionError || error instanceof WixLoyaltyTierMismatchError) {
          return json({ error: error.message, code: error.code }, 409);
        }
        if (error instanceof WixLoyaltyInsufficientBalanceError) {
          return json({ error: 'Insufficient Flight Points for this voucher tier.' }, 409);
        }
        console.error('Crew Club coupon conversion failed', error instanceof Error ? error.name : 'unknown');
        return json({ error: 'Crew Club voucher conversion is temporarily unavailable.' }, 503);
      }
    }
  );
}
