import { NextResponse } from 'next/server';
import { handlePublicInquiry } from '@/lib/http/api-route';
import { sendWorkshopInquiryEmail } from '@/lib/sendgrid';
import { workshopInquirySchema } from '@/lib/validation';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Public corporate lead form delivered directly to Dispatch via SendGrid.
 * Guards, in order: same-origin, capped body, honeypot, schema, then rate limit.
 */
export function POST(request: Request) {
  return handlePublicInquiry(request, {
    maxBytes: 8 * 1024,
    schema: workshopInquirySchema,
    scope: 'workshop-inquiry-ip',
    tooManyMessage: 'Too many inquiries. Please wait and try again later.',
    unavailableMessage: 'Inquiries are temporarily unavailable. Please try again later.',
    rateLimitErrorLog: 'Workshop inquiry rate limiter failed.',
    deliveryErrorMessage: 'Unable to submit your inquiry right now.',
    deliveryErrorLog: 'Corporate inquiry delivery failed.',
    honeypotWarnLog: 'Workshop inquiry honeypot tripped.',
    allowLocalSimulation: true,
    acceptResponse: () => NextResponse.json({ id: crypto.randomUUID(), status: 'new' }, { status: 201, headers: NO_STORE }),
    deliver: sendWorkshopInquiryEmail,
  });
}
