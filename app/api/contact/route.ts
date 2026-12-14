import { NextResponse } from 'next/server';
import { handlePublicInquiry } from '@/lib/http/api-route';
import { sendContactInquiryEmail } from '@/lib/sendgrid';
import { contactInquirySchema } from '@/lib/validation';

export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Sends a public Dispatch inquiry. The response intentionally contains no
 * recipient, transport, or provider details and only succeeds after delivery.
 */
export function POST(request: Request) {
  return handlePublicInquiry(request, {
    maxBytes: 8 * 1024,
    schema: contactInquirySchema,
    scope: 'contact-inquiry-ip',
    tooManyMessage: 'Too many messages. Please wait and try again later.',
    unavailableMessage: 'Messages are temporarily unavailable. Please try again later.',
    rateLimitErrorLog: 'Contact inquiry rate limiter failed.',
    deliveryErrorMessage: 'Unable to deliver your message right now. Please try again later.',
    acceptResponse: () => NextResponse.json({ accepted: true }, { status: 202, headers: NO_STORE }),
    deliver: sendContactInquiryEmail,
  });
}
