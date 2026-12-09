import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { checkGuestLoyaltyBenefits } from '@/lib/wix/loyalty-guest-benefits';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 4 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };
const EMPTY_BENEFITS = { hasBenefits: false, benefitKinds: [] as string[] };

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const guestBenefitsSchema = z
  .object({
    email: z.preprocess(emptyToUndefined, z.string().trim().email().max(254).optional()),
    phone: z.preprocess(
      emptyToUndefined,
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
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) {
    crossOrigin.headers.set('Cache-Control', 'private, no-store');
    return crossOrigin;
  }

  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-guest-benefits-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many benefit check requests. Please wait and try again.' },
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
    return NextResponse.json(EMPTY_BENEFITS, { headers: PRIVATE_NO_STORE });
  }

  const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, requireJsonContentType: true });
  if (!body.ok) {
    body.response.headers.set('Cache-Control', 'private, no-store');
    return body.response;
  }

  const parsed = guestBenefitsSchema.safeParse(body.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Provide a valid email address or phone number.' },
      { status: 400, headers: PRIVATE_NO_STORE }
    );
  }

  try {
    const result = await checkGuestLoyaltyBenefits(parsed.data);
    return NextResponse.json(result, { headers: PRIVATE_NO_STORE });
  } catch {
    return NextResponse.json(EMPTY_BENEFITS, { headers: PRIVATE_NO_STORE });
  }
}
