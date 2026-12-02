import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/http/read-json-body';
import { sendContactInquiryEmail } from '@/lib/sendgrid';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import { throttlePublicInquiry } from '@/lib/security/public-inquiry-throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { contactInquirySchema, validationError } from '@/lib/validation';

export const runtime = 'nodejs';

const CONTACT_MAX_BODY_BYTES = 8 * 1024;
const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Sends a public Dispatch inquiry. The response intentionally contains no
 * recipient, transport, or provider details and only succeeds after delivery.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const decoded = await readJsonBody(request, {
    maxBytes: CONTACT_MAX_BODY_BYTES,
    requireJsonContentType: true,
  });
  if (!decoded.ok) return decoded.response;
  if (isHoneypotFilled(decoded.body)) {
    return NextResponse.json({ accepted: true }, { status: 202, headers: NO_STORE });
  }

  const parsed = contactInquirySchema.safeParse(decoded.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });

  const limited = await throttlePublicInquiry(request, {
    scope: 'contact-inquiry-ip',
    limit: 5,
    sharedFallbackLimit: 30,
    windowSeconds: 60 * 60,
    tooManyMessage: 'Too many messages. Please wait and try again later.',
    unavailableMessage: 'Messages are temporarily unavailable. Please try again later.',
    errorLogLabel: 'Contact inquiry rate limiter failed.',
  });
  if (limited) return limited;

  const delivery = await sendContactInquiryEmail(parsed.data);
  if (!delivery.success) {
    return NextResponse.json(
      { error: 'Unable to deliver your message right now. Please try again later.' },
      { status: 503, headers: NO_STORE }
    );
  }

  return NextResponse.json({ accepted: true }, { status: 202, headers: NO_STORE });
}
