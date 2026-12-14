import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PRIVATE_NO_STORE, withPrivateJsonPost } from '@/lib/http/api-route';
import { FRIEND_GIFTCARD_CONVERSION_ILS } from '@/lib/loyalty/loyalty-rules';
import { WixLoyaltyUpstreamError } from '@/lib/wix/loyalty';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { WixLoyaltyInsufficientBalanceError } from '@/lib/wix/loyalty-coupon-convert';
import { convertWixLoyaltyCreditsToGiftCard, WixGiftCardDuplicateError } from '@/lib/wix/loyalty-gift-card-convert';
import { emptyToUndefined } from '@/lib/wix/schemas';

export const dynamic = 'force-dynamic';

const blankToUndefined = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value);

const convertGiftCardSchema = z.object({
  amountIls: z.literal(FRIEND_GIFTCARD_CONVERSION_ILS),
  friendName: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
  friendEmail: z.preprocess(blankToUndefined, z.string().trim().email().max(254).optional()),
  personalMessage: z.preprocess(blankToUndefined, z.string().trim().max(300).optional()),
  idempotencyKey: z.string().trim().min(8).max(64).regex(/^[A-Za-z0-9:_-]+$/),
});

/** Converts 2,200 Flight Points into a never-expiring ₪200 Wix Friend Gift Card (unlimited conversions). */
export function POST(request: Request) {
  return withPrivateJsonPost(
    request,
    {
      scope: 'wix-loyalty-convert-ip',
      tooManyMessage: 'Too many gift card conversion attempts. Please wait and try again.',
      auth: {
        logContext: 'Crew Club gift card auth failed',
        unavailableError: 'Crew Club gift card conversion is temporarily unavailable.',
        unverifiedError: 'Confirm your email address to convert Flight Points.',
      },
      checkReady: () =>
        isWixLoyaltyFlagEnabled()
          ? null
          : NextResponse.json({ error: 'Crew Club gift card conversion is temporarily unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE }),
      schema: convertGiftCardSchema,
      invalidBodyMessage: 'Provide valid details for the ₪200 Friend Gift Card conversion.',
    },
    async ({ data, user, json }) => {
      if (!user.contactId) {
        return json({ error: 'Insufficient Flight Points for a ₪200 Friend Gift Card.', code: 'insufficient-balance' }, 409);
      }
      if (!data.friendEmail && !emptyToUndefined(user.email)) {
        return json({ error: 'Provide a recipient email address for the ₪200 Friend Gift Card.' }, 400);
      }
      try {
        const result = await convertWixLoyaltyCreditsToGiftCard({
          memberId: user.id,
          contactId: user.contactId,
          ...(user.email ? { senderEmail: user.email } : {}),
          ...(user.fullName ? { senderName: user.fullName } : {}),
          ...(data.friendName ? { friendName: data.friendName } : {}),
          ...(data.friendEmail ? { friendEmail: data.friendEmail } : {}),
          ...(data.personalMessage ? { personalMessage: data.personalMessage } : {}),
          idempotencyKey: data.idempotencyKey,
        });
        return json(result);
      } catch (error) {
        if (error instanceof WixGiftCardDuplicateError) return json({ error: error.message, code: error.code }, 409);
        if (error instanceof WixLoyaltyInsufficientBalanceError) {
          return json({ error: error.message, code: 'insufficient-balance' }, 409);
        }
        if (error instanceof WixLoyaltyUpstreamError && error.status === 409) {
          return json({ error: 'Your Flight Points balance changed. Please try again.' }, 409);
        }
        console.error('Crew Club gift card conversion failed', error instanceof Error ? error.name : 'unknown');
        return json({ error: 'Crew Club gift card conversion is temporarily unavailable.' }, 503);
      }
    }
  );
}
