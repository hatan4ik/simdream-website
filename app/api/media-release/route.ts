import { NextResponse } from 'next/server';
import { isProduction } from '@/lib/config/server-env';
import { readJsonBody } from '@/lib/http/read-json-body';
import { deliverSignedMediaRelease } from '@/lib/media-release/email';
import { mediaReleaseSubmissionSchema } from '@/lib/media-release/schema';
import { isHoneypotFilled } from '@/lib/security/honeypot';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleRequest } from '@/lib/security/throttle';
import { isSendgridConfiguredNow } from '@/lib/sendgrid-transport';
import { validationError } from '@/lib/validation';

export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;
const MAX_MEDIA_RELEASE_BODY_BYTES = 256 * 1024;

/**
 * Records a standalone signed Media Release & Waiver (`/media-release`) by emailing
 * a timestamped archival copy (with inline PNG signature attachments) via SendGrid.
 * Fails closed (`503`) in production if delivery is unavailable.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const read = await readJsonBody(request, {
    maxBytes: MAX_MEDIA_RELEASE_BODY_BYTES,
    requireJsonContentType: true,
  });
  if (!read.ok) return read.response;

  if (isHoneypotFilled(read.body)) {
    return NextResponse.json(
      { accepted: true, referenceId: 'SD-MR-ACCEPTED', signedAtIso: new Date().toISOString() },
      { status: 202, headers: NO_STORE }
    );
  }

  const parsed = mediaReleaseSubmissionSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(validationError(parsed.error), { status: 400, headers: NO_STORE });
  }

  const limited = await throttleRequest(request, 'media-release-submit-ip', {
    tooManyMessage: 'Too many submissions. Please wait and try again later.',
    unavailableMessage: 'Media release submission is temporarily unavailable. Please try again later.',
    errorLogLabel: 'Media release rate limiter failed.',
  });
  if (limited) return limited;

  if (!isSendgridConfiguredNow() && !isProduction && process.env.ALLOW_IN_MEMORY_STORE === 'true') {
    return NextResponse.json(
      { accepted: true, referenceId: 'SD-MR-LOCAL-PREVIEW', signedAtIso: new Date().toISOString() },
      { status: 202, headers: NO_STORE }
    );
  }

  try {
    const result = await deliverSignedMediaRelease(parsed.data);
    if (result.success) {
      return NextResponse.json(
        { accepted: true, referenceId: result.referenceId, signedAtIso: result.signedAtIso },
        { status: 202, headers: NO_STORE }
      );
    }
  } catch {
    // Fixed text only below: upstream errors must never echo submitted personal details.
  }

  return NextResponse.json(
    { error: 'Unable to record your signed release right now. Please try again or notify our team.' },
    { status: 503, headers: NO_STORE }
  );
}
