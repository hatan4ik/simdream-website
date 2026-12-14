import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PRIVATE_NO_STORE, withPrivateJsonPost } from '@/lib/http/api-route';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { checkGuestLoyaltyBenefits } from '@/lib/wix/loyalty-guest-benefits';

export const dynamic = 'force-dynamic';

const EMPTY_BENEFITS = { hasBenefits: false, benefitKinds: [] as string[] };
const blankToUndefined = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value);

const guestBenefitsSchema = z
  .object({
    email: z.preprocess(blankToUndefined, z.string().trim().email().max(254).optional()),
    phone: z.preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .max(40)
        .refine((value) => value.replace(/\D/g, '').length >= 7, 'Valid phone number required.')
        .optional()
    ),
  })
  .refine((data) => Boolean(data.email || data.phone), 'Provide a valid email address or phone number.');

/**
 * Privacy-preserving guest checkout nudge: checks whether an entered email or phone
 * matches a SimDream Crew Club member with Flight Points, active vouchers, or rank perks,
 * returning only boolean/kind flags (never PII, balances, or codes).
 */
export function POST(request: Request) {
  return withPrivateJsonPost(
    request,
    {
      scope: 'wix-loyalty-guest-benefits-ip',
      tooManyMessage: 'Too many benefit check requests. Please wait and try again.',
      checkReady: () => (isWixLoyaltyFlagEnabled() ? null : NextResponse.json(EMPTY_BENEFITS, { headers: PRIVATE_NO_STORE })),
      schema: guestBenefitsSchema,
      invalidBodyMessage: 'Provide a valid email address or phone number.',
    },
    async ({ data, json }) => {
      try {
        return json(await checkGuestLoyaltyBenefits(data));
      } catch {
        return json(EMPTY_BENEFITS);
      }
    }
  );
}
