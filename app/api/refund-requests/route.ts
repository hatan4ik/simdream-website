import { NextResponse } from 'next/server';
import { validationError } from '@/lib/validation';
import {
  readRefundJson,
  refundClientAddress,
  refundDeskContact,
  refundSubmissionSchema,
  rejectCrossOrigin,
  RefundUnavailableError,
  submitRefundRequest,
  throttleRefundRequest,
} from '@/lib/refund/server';

export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Public refund request endpoint. Answers 201 only when delivered to the operations inbox
 * (or recorded in dev/sandbox memory); answers 503 with desk contact otherwise.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readRefundJson(request);
  if ('error' in read) return read.error;

  const parsed = refundSubmissionSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });

  const limited = await throttleRefundRequest(request, [
    { scope: 'refund-submit-ip', subject: refundClientAddress(request), limit: 8, windowSeconds: 60 * 60 },
    { scope: 'refund-submit-email', subject: parsed.data.email.toLowerCase(), limit: 4, windowSeconds: 60 * 60 },
  ]);
  if (limited) return limited;

  try {
    const receipt = await submitRefundRequest(parsed.data);
    return NextResponse.json(receipt, { status: 201, headers: NO_STORE });
  } catch (error) {
    if (!(error instanceof RefundUnavailableError)) {
      console.error('Refund request failed', error instanceof Error ? error.name : 'unknown');
    }
    return NextResponse.json(
      { error: 'Refund requests are temporarily unavailable. Nothing was sent.', contact: refundDeskContact() },
      { status: 503, headers: NO_STORE }
    );
  }
}
