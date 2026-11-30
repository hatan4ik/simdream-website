import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/http/read-json-body';
import { sendContactInquiryEmail } from '@/lib/sendgrid';
import { contactInquirySchema, validationError } from '@/lib/validation';
import {
  consumeRateLimit,
  rateLimitClientAddress,
  rateLimitHeaders,
  RateLimitUnavailableError,
} from '@/lib/security/rate-limit';

export const runtime = 'nodejs';

const CONTACT_MAX_BODY_BYTES = 8 * 1024;
const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Sends a public Dispatch inquiry. The response intentionally contains no
 * recipient, transport, or provider details and only succeeds after delivery.
 */
export async function POST(request: Request) {
  const decoded = await readJsonBody(request, {
    maxBytes: CONTACT_MAX_BODY_BYTES,
    requireJsonContentType: true,
  });
  if (!decoded.ok) return decoded.response;

  const parsed = contactInquirySchema.safeParse(decoded.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });

  try {
    const decision = await consumeRateLimit({
      scope: 'contact-inquiry-ip',
      subject: rateLimitClientAddress(request),
      limit: 5,
      windowSeconds: 60 * 60,
    });
    if (!decision.allowed) {
      return NextResponse.json(
        { error: 'Too many messages. Please wait and try again later.' },
        { status: 429, headers: rateLimitHeaders(decision) }
      );
    }
  } catch (error) {
    if (!(error instanceof RateLimitUnavailableError)) console.error('Contact inquiry rate limiter failed.');
    return NextResponse.json({ error: 'Messages are temporarily unavailable. Please try again later.' }, { status: 503, headers: NO_STORE });
  }

  const delivery = await sendContactInquiryEmail(parsed.data);
  if (!delivery.success) {
    return NextResponse.json(
      { error: 'Unable to deliver your message right now. Please try again later.' },
      { status: 503, headers: NO_STORE }
    );
  }

  return NextResponse.json({ accepted: true }, { status: 202, headers: NO_STORE });
}
