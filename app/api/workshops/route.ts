import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin-guard';
import { store } from '@/lib/db/store';
import { readJsonBody } from '@/lib/http/read-json-body';
import { sendWorkshopInquiryEmail } from '@/lib/sendgrid';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import { throttlePublicInquiry } from '@/lib/security/public-inquiry-throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { adminWorkshopPatchSchema, validationError, workshopInquirySchema } from '@/lib/validation';

/** A real inquiry is a few hundred bytes; anything past this is not a form submission. */
const WORKSHOP_MAX_BODY_BYTES = 8 * 1024;
/** Admin requests come from an authenticated operator, so they get a looser cap. */
const ADMIN_MAX_BODY_BYTES = 64 * 1024;
const NO_STORE = { 'Cache-Control': 'no-store' };

function inquiryAccepted(id: string, status: string) {
  return NextResponse.json({ id, status }, { status: 201, headers: NO_STORE });
}

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    return NextResponse.json(await store.getCorporateInquiries(), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Corporate inquiry lookup failed', error);
    return NextResponse.json({ error: 'Corporate inquiries are temporarily unavailable.' }, { status: 503 });
  }
}

/**
 * Public corporate lead form. Guards, in order: a capped body, same-origin, the honeypot, the
 * schema, then the per-client allowance, so malformed or hostile requests cost the store nothing
 * and a person's typo never spends their allowance.
 */
export async function POST(request: Request) {
  const read = await readJsonBody(request, { maxBytes: WORKSHOP_MAX_BODY_BYTES, requireJsonContentType: true });
  if (!read.ok) return read.response;

  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  // A script that filled the hidden field gets the answer a real lead gets, so it learns nothing.
  // One fixed, data-free line makes a false positive (a browser that filled it) observable.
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

  try {
    const inquiry = await store.createCorporateInquiry(parsed.data);
    return inquiryAccepted(inquiry.id, inquiry.status);
  } catch (error) {
    // On Wix Managed Hosting (no Supabase configured), fall back to Dispatch email delivery.
    // Still fails closed with 503 if SendGrid is also unavailable or rejects delivery.
    if (error instanceof Error && error.name === 'PersistenceError') {
      const delivery = await sendWorkshopInquiryEmail(parsed.data);
      if (delivery.success) return inquiryAccepted(crypto.randomUUID(), 'new');
    }
    // Fixed text only: the store's error can carry the submitted email or phone.
    console.error('Corporate inquiry creation failed.');
    return NextResponse.json({ error: 'Unable to submit your inquiry right now.' }, { status: 503, headers: NO_STORE });
  }
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const read = await readJsonBody(request, { maxBytes: ADMIN_MAX_BODY_BYTES });
  if (!read.ok) return read.response;
  const parsed = adminWorkshopPatchSchema.safeParse(read.body);
  if (!parsed.success) return NextResponse.json(validationError(parsed.error), { status: 400 });

  try {
    const updated = await store.updateInquiryStatus(parsed.data.id, parsed.data.status);
    if (!updated) return NextResponse.json({ error: 'Inquiry not found.' }, { status: 404 });
    return NextResponse.json(updated, { headers: NO_STORE });
  } catch (error) {
    console.error('Corporate inquiry update failed', error);
    return NextResponse.json({ error: 'Unable to update inquiry.' }, { status: 503 });
  }
}
