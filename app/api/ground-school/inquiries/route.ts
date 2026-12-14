import { NextResponse } from 'next/server';
import { handlePublicInquiry } from '@/lib/http/api-route';
import { sendGroundSchoolInquiryEmail } from '@/lib/sendgrid';
import { groundSchoolInquirySchema } from '@/lib/validation';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Public Ground School cohort-details request delivered directly to Dispatch via SendGrid.
 * Accepts a request for cohort details only — never payment or a claimed seat.
 */
export function POST(request: Request) {
  return handlePublicInquiry(request, {
    maxBytes: 16 * 1024,
    schema: groundSchoolInquirySchema,
    scope: 'ground-school-inquiry-ip',
    tooManyMessage: 'Too many enrollment requests. Please try again later.',
    unavailableMessage: 'Ground School enrollment requests are temporarily unavailable.',
    rateLimitErrorLog: 'Ground School rate limiter failed',
    deliveryErrorMessage: 'Unable to send your enrollment request right now.',
    deliveryErrorLog: 'Ground School inquiry delivery failed.',
    allowLocalSimulation: true,
    acceptResponse: () => NextResponse.json({ id: crypto.randomUUID(), status: 'new' }, { status: 201, headers: NO_STORE }),
    deliver: ({ consent: _consent, ...inquiryData }) => sendGroundSchoolInquiryEmail(inquiryData),
  });
}
