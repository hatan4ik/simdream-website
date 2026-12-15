import { NextResponse } from 'next/server';
import { handlePublicInquiry } from '@/lib/http/api-route';
import { sendGroundSchoolInquiryEmail } from '@/lib/sendgrid';
import { groundSchoolInquirySchema } from '@/lib/validation';
import { submitGroundSchoolWixInquiry } from '@/lib/wix/ground-school';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Public Ground School cohort-details request with dual delivery:
 * 1. Records the submission in Wix Forms V4 + labels the CRM Contact ("Ground School") when Wix is configured.
 * 2. Sends a Dispatch notification via SendGrid.
 * Fails closed (503) if neither backend confirms delivery.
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
    deliver: async ({ consent: _consent, ...inquiryData }) => {
      const [sendgridOutcome, wixOutcome] = await Promise.all([
        sendGroundSchoolInquiryEmail(inquiryData),
        submitGroundSchoolWixInquiry(inquiryData),
      ]);
      if (wixOutcome.attempted && !wixOutcome.ok && sendgridOutcome.success) {
        console.warn('Ground School Wix Form submission degraded; SendGrid delivery succeeded.');
      }
      if (!sendgridOutcome.success && wixOutcome.ok) {
        console.warn('Ground School SendGrid notification degraded; Wix Form submission succeeded.');
      }
      return { success: sendgridOutcome.success || wixOutcome.ok };
    },
  });
}
