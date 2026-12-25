import { NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { PRIVATE_NO_STORE, withPrivateJsonPost } from '@/lib/http/api-route';
import type { RateLimitRule } from '@/lib/security/rate-limit';
import { blankToUndefined } from '@/lib/validation';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { checkGuestLoyaltyBenefits } from '@/lib/wix/loyalty-guest-benefits';
import { canonicalPhoneDigits } from '@/lib/wix/loyalty-referral-wix';

export const dynamic = 'force-dynamic';

const EMPTY_BENEFITS = { hasBenefits: false, benefitKinds: [] as string[] };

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
      extraRules: (data) => {
        const rules: RateLimitRule[] = [];
        if (data.email) {
          rules.push({
            scope: 'wix-loyalty-guest-benefits-email',
            subject: normalizeMemberEmail(data.email),
            limit: 6,
            windowSeconds: 600,
          });
        }
        if (data.phone) {
          const phoneDigits = canonicalPhoneDigits(data.phone) || data.phone.replace(/\D/g, '');
          if (phoneDigits) {
            rules.push({
              scope: 'wix-loyalty-guest-benefits-phone',
              subject: phoneDigits,
              limit: 6,
              windowSeconds: 600,
            });
          }
        }
        return rules;
      },
    },
    async ({ data, json }) => {
      try {
        return json(await checkGuestLoyaltyBenefits(data));
      } catch (error) {
        console.warn('Guest loyalty benefits lookup failed', error instanceof Error ? error.name : 'unknown');
        return json(EMPTY_BENEFITS);
      }
    }
  );
}
