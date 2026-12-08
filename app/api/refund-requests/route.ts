import { NextResponse } from 'next/server';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import { validationError } from '@/lib/validation';
import {
  readRefundJson,
  refundClientAddress,
  refundDeskContact,
  refundSubmissionSchema,
  rejectCrossOrigin,
  RefundInProgressError,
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

  if (isHoneypotFilled(read.body)) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: NO_STORE });
  }

  const parsed = refundSubmissionSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });

  const limited = await throttleRefundRequest([
    { scope: 'refund-submit-ip', subject: refundClientAddress(request), limit: 8, windowSeconds: 60 * 60 },
    { scope: 'refund-submit-email', subject: parsed.data.email.toLowerCase(), limit: 4, windowSeconds: 60 * 60 },
  ]);
  if (limited) return limited;

  try {
    const receipt = await submitRefundRequest(parsed.data);
    return NextResponse.json(receipt, { status: 201, headers: NO_STORE });
  } catch (error) {
    if (error instanceof RefundInProgressError) {
      return NextResponse.json(
        { error: 'This refund request is already being processed. Please wait a moment and try again.' },
        { status: 409, headers: { ...NO_STORE, 'Retry-After': '5' } }
      );
    }
    if (!(error instanceof RefundUnavailableError)) {
      console.error('Refund request failed', error instanceof Error ? error.name : 'unknown');
    }
    return NextResponse.json(
      { error: 'Refund requests are temporarily unavailable. Nothing was sent.', contact: refundDeskContact() },
      { status: 503, headers: NO_STORE }
    );
  }
}
