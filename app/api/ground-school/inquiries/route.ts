import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin-guard';
import { store } from '@/lib/db/store';
import { readJsonBody } from '@/lib/http/read-json-body';
import { sendGroundSchoolInquiryEmail } from '@/lib/sendgrid';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import { throttlePublicInquiry } from '@/lib/security/public-inquiry-throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import {
  adminGroundSchoolInquiryPatchSchema,
  groundSchoolInquirySchema,
  validationError,
} from '@/lib/validation';

/** A full request (every field at its limit, non-Latin script) is under 7 KiB. */
const INQUIRY_MAX_BODY_BYTES = 16 * 1024;
/** Admin requests come from an authenticated operator, so they get a looser cap. */
const ADMIN_MAX_BODY_BYTES = 64 * 1024;
const NO_STORE = { 'Cache-Control': 'no-store' };

/** Private dispatch view; public callers can only submit a new request. */
export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    return NextResponse.json(await store.getGroundSchoolInquiries(), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Ground School inquiry lookup failed', error);
    return NextResponse.json({ error: 'Ground School inquiries are temporarily unavailable.' }, { status: 503 });
  }
}

/**
 * This accepts a request for cohort details, never payment or a claimed seat.
 * It is separately throttled because it contains contact information.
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

  const { consent: _consent, ...inquiryData } = parsed.data;
  try {
    const inquiry = await store.createGroundSchoolInquiry(inquiryData);
    return NextResponse.json({ id: inquiry.id, status: inquiry.status }, { status: 201, headers: NO_STORE });
  } catch (error) {
    // On Wix Managed Hosting (no Supabase configured), fall back to Dispatch email delivery.
    if (error instanceof Error && error.name === 'PersistenceError') {
      const delivery = await sendGroundSchoolInquiryEmail(inquiryData);
      if (delivery.success) {
        return NextResponse.json({ id: crypto.randomUUID(), status: 'new' }, { status: 201, headers: NO_STORE });
      }
    }
    // Fixed text only: storage or transport errors may echo submitted contact details.
    console.error('Ground School inquiry creation failed.');
    return NextResponse.json({ error: 'Unable to send your enrollment request right now.' }, { status: 503, headers: NO_STORE });
  }
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const read = await readJsonBody(request, { maxBytes: ADMIN_MAX_BODY_BYTES });
  if (!read.ok) return read.response;

  const parsed = adminGroundSchoolInquiryPatchSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400 });

  try {
    const inquiry = await store.updateGroundSchoolInquiryStatus(parsed.data.id, parsed.data.status);
    if (!inquiry) return NextResponse.json({ error: 'Inquiry not found.' }, { status: 404 });
    return NextResponse.json(inquiry, { headers: NO_STORE });
  } catch (error) {
    console.error('Ground School inquiry update failed', error);
    return NextResponse.json({ error: 'Unable to update inquiry.' }, { status: 503 });
  }
}
