import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { scopeRule, throttleRequest } from '@/lib/security/throttle';
import { isCalendarDate } from '@/lib/utils';
import { validationError } from '@/lib/validation';
import {
  REFUND_FIELD_LIMITS as L,
  checkEmail,
  checkOrderReference,
  normalizeOrderReference,
} from '@/lib/refund/validation';
import {
  lookupWixOrderForRefund,
  parseWixOrderNumber,
} from '@/lib/refund/server';

export const runtime = 'nodejs';

const refundLookupSchema = z.object({
  orderReference: z
    .string()
    .transform(normalizeOrderReference)
    .refine((value) => value.length > 0 && checkOrderReference(value) === null, 'Enter the invoice or order number.'),
  orderDate: z
    .string()
    .trim()
    .refine(isCalendarDate, 'Use a real calendar date (YYYY-MM-DD).'),
  email: z
    .string()
    .trim()
    .max(L.emailMax)
    .refine((value) => checkEmail(value) === null, 'Enter a valid email address.'),
});

/**
 * Privacy-preserving Chapter 4 order lookup.
 * Requires invoice/order number, exact purchase date (Israel calendar), AND buyer email;
 * returns ZERO PII and collapses unknown order / mismatched date / mismatched email into `{ status: 'not_found' }`.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, { maxBytes: 16 * 1024, requireJsonContentType: true });
  if (!read.ok) return read.response;

  const parsed = refundLookupSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400, headers: PRIVATE_NO_STORE });
  }

  const orderSubject = parseWixOrderNumber(parsed.data.orderReference) ?? parsed.data.orderReference.toLowerCase();
  const limited = await throttleRequest(request, 'refund-lookup-ip', {
    extraRules: [scopeRule('refund-lookup-order', orderSubject)],
    tooManyMessage: 'Too many requests. Please wait and try again.',
    unavailableMessage: 'Refund requests are temporarily unavailable. Please try again shortly.',
    errorLogLabel: 'Refund request rate limiter failed.',
    sequential: true,
  });
  if (limited) return limited;

  const result = await lookupWixOrderForRefund(parsed.data.orderReference, parsed.data.orderDate, parsed.data.email);
  return NextResponse.json(result, { status: 200, headers: PRIVATE_NO_STORE });
}
