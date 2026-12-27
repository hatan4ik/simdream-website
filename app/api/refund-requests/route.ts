import { NextResponse } from 'next/server';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { readJsonBody } from '@/lib/http/read-json-body';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleRequest } from '@/lib/security/throttle';
import { validationError } from '@/lib/validation';
import {
  refundDeskContact,
  refundSubmissionSchema,
  RefundInProgressError,
  RefundUnavailableError,
  submitRefundRequest,
} from '@/lib/refund/server';

export const runtime = 'nodejs';

/**
 * Public refund request endpoint. Answers 201 only when delivered to the operations inbox
 * (or recorded in dev/sandbox memory); answers 503 with desk contact otherwise.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, { maxBytes: 16 * 1024, requireJsonContentType: true });
  if (!read.ok) return read.response;

  if (isHoneypotFilled(read.body)) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: PRIVATE_NO_STORE });
  }

  const parsed = refundSubmissionSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400, headers: PRIVATE_NO_STORE });

  const limited = await throttleRequest(request, 'refund-submit-ip', {
    extraRules: [{ scope: 'refund-submit-email', subject: parsed.data.email.toLowerCase(), limit: 4, windowSeconds: 60 * 60 }],
    tooManyMessage: 'Too many requests. Please wait and try again.',
    unavailableMessage: 'Refund requests are temporarily unavailable. Please try again shortly.',
    errorLogLabel: 'Refund request rate limiter failed.',
    sequential: true,
  });
  if (limited) return limited;

  try {
    const receipt = await submitRefundRequest(parsed.data);
    return NextResponse.json(receipt, { status: 201, headers: PRIVATE_NO_STORE });
  } catch (error) {
    if (error instanceof RefundInProgressError) {
      return NextResponse.json(
        { error: 'This refund request is already being processed. Please wait a moment and try again.' },
        { status: 409, headers: { ...PRIVATE_NO_STORE, 'Retry-After': '5' } }
      );
    }
    if (!(error instanceof RefundUnavailableError)) {
      console.error('Refund request failed', error instanceof Error ? error.name : 'unknown');
    }
    return NextResponse.json(
      { error: 'Refund requests are temporarily unavailable. Nothing was sent.', contact: refundDeskContact() },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
