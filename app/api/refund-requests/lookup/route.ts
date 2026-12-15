import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isCalendarDate } from '@/lib/utils';
import { validationError } from '@/lib/validation';
import {
  checkOrderReference,
  normalizeOrderReference,
} from '@/lib/refund/validation';
import {
  lookupWixOrderForRefund,
  readRefundJson,
  refundClientAddress,
  rejectCrossOrigin,
  throttleRefundRequest,
} from '@/lib/refund/server';

export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

const refundLookupSchema = z.object({
  orderReference: z
    .string()
    .transform(normalizeOrderReference)
    .refine((value) => checkOrderReference(value) === null, 'Enter the invoice or order number.'),
  orderDate: z
    .string()
    .trim()
    .refine(isCalendarDate, 'Use a real calendar date (YYYY-MM-DD).'),
});

/**
 * Privacy-preserving Chapter 4 order lookup.
 * Requires BOTH invoice/order number AND exact purchase date (Israel calendar), returns ZERO PII,
 * and collapses unknown order vs. mismatched date into `{ status: 'not_found' }`.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readRefundJson(request);
  if ('error' in read) return read.error;

  const parsed = refundLookupSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });
  }

  const limited = await throttleRefundRequest([
    { scope: 'refund-lookup-ip', subject: refundClientAddress(request), limit: 20, windowSeconds: 60 * 60 },
  ]);
  if (limited) return limited;

  const result = await lookupWixOrderForRefund(parsed.data.orderReference, parsed.data.orderDate);
  return NextResponse.json(result, { status: 200, headers: NO_STORE });
}
