import { NextResponse } from 'next/server';
import { isProduction } from '@/lib/config/server-env';
import { readJsonBody } from '@/lib/http/read-json-body';
import { isSendgridConfiguredNow, sendWorkshopInquiryEmail } from '@/lib/sendgrid';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import { throttlePublicInquiry } from '@/lib/security/public-inquiry-throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { validationError, workshopInquirySchema } from '@/lib/validation';

/** A real inquiry is a few hundred bytes; anything past this is not a form submission. */
const WORKSHOP_MAX_BODY_BYTES = 8 * 1024;
const NO_STORE = { 'Cache-Control': 'no-store' };

function inquiryAccepted(id: string, status: string) {
  return NextResponse.json({ id, status }, { status: 201, headers: NO_STORE });
}

/**
 * Public corporate lead form delivered directly to Dispatch via SendGrid.
 * Guards, in order: same-origin, capped body, honeypot, schema, then rate limit.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, { maxBytes: WORKSHOP_MAX_BODY_BYTES, requireJsonContentType: true });
  if (!read.ok) return read.response;

  if (isHoneypotFilled(read.body)) {
    console.warn('Workshop inquiry honeypot tripped.');
    return inquiryAccepted(crypto.randomUUID(), 'new');
  }

  const parsed = workshopInquirySchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });

  const limited = await throttlePublicInquiry(request, {
    scope: 'workshop-inquiry-ip',
    limit: 5,
    sharedFallbackLimit: 30,
    windowSeconds: 60 * 60,
    tooManyMessage: 'Too many inquiries. Please wait and try again later.',
    unavailableMessage: 'Inquiries are temporarily unavailable. Please try again later.',
    errorLogLabel: 'Workshop inquiry rate limiter failed.',
  });
  if (limited) return limited;

  if (!isSendgridConfiguredNow() && (!isProduction || process.env.ALLOW_IN_MEMORY_STORE === 'true')) {
    return inquiryAccepted(crypto.randomUUID(), 'new');
  }

  try {
    const delivery = await sendWorkshopInquiryEmail(parsed.data);
    if (delivery.success) return inquiryAccepted(crypto.randomUUID(), 'new');
  } catch {
    // Fixed text only below: errors may echo submitted contact details.
  }
  console.error('Corporate inquiry delivery failed.');
  return NextResponse.json({ error: 'Unable to submit your inquiry right now.' }, { status: 503, headers: NO_STORE });
}
