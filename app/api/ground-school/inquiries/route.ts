import { NextResponse } from 'next/server';
import { isProduction } from '@/lib/config/server-env';
import { readJsonBody } from '@/lib/http/read-json-body';
import { isSendgridConfiguredNow, sendGroundSchoolInquiryEmail } from '@/lib/sendgrid';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import { throttlePublicInquiry } from '@/lib/security/public-inquiry-throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { groundSchoolInquirySchema, validationError } from '@/lib/validation';

/** A full request (every field at its limit, non-Latin script) is under 7 KiB. */
const INQUIRY_MAX_BODY_BYTES = 16 * 1024;
const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Public Ground School cohort-details request delivered directly to Dispatch via SendGrid.
 * Accepts a request for cohort details only — never payment or a claimed seat.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, { maxBytes: INQUIRY_MAX_BODY_BYTES, requireJsonContentType: true });
  if (!read.ok) return read.response;
  if (isHoneypotFilled(read.body)) {
    return NextResponse.json({ id: crypto.randomUUID(), status: 'new' }, { status: 201, headers: NO_STORE });
  }

  const parsed = groundSchoolInquirySchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });

  const limited = await throttlePublicInquiry(request, {
    scope: 'ground-school-inquiry-ip',
    limit: 5,
    sharedFallbackLimit: 30,
    windowSeconds: 60 * 60,
    tooManyMessage: 'Too many enrollment requests. Please try again later.',
    unavailableMessage: 'Ground School enrollment requests are temporarily unavailable.',
    errorLogLabel: 'Ground School rate limiter failed',
  });
  if (limited) return limited;

  if (!isSendgridConfiguredNow() && (!isProduction || process.env.ALLOW_IN_MEMORY_STORE === 'true')) {
    return NextResponse.json({ id: crypto.randomUUID(), status: 'new' }, { status: 201, headers: NO_STORE });
  }

  const { consent: _consent, ...inquiryData } = parsed.data;
  try {
    const delivery = await sendGroundSchoolInquiryEmail(inquiryData);
    if (delivery.success) {
      return NextResponse.json({ id: crypto.randomUUID(), status: 'new' }, { status: 201, headers: NO_STORE });
    }
  } catch {
    // Fixed text only below: errors may echo submitted contact details.
  }
  console.error('Ground School inquiry delivery failed.');
  return NextResponse.json({ error: 'Unable to send your enrollment request right now.' }, { status: 503, headers: NO_STORE });
}
