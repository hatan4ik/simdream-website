import { NextResponse } from 'next/server';
import { isProduction } from '@/lib/config/server-env';
import { handlePublicInquiry, NO_STORE } from '@/lib/http/api-route';
import { deliverSignedMediaRelease } from '@/lib/media-release/email';
import { mediaReleaseSubmissionSchema } from '@/lib/media-release/schema';

export const runtime = 'nodejs';

const MAX_MEDIA_RELEASE_BODY_BYTES = 256 * 1024;

/**
 * Records a standalone signed Media Release & Waiver (`/media-release`) by emailing
 * a timestamped archival copy (with inline PNG signature attachments) via SendGrid.
 * Fails closed (`503`) in production if delivery is unavailable.
 */
export function POST(request: Request) {
  return handlePublicInquiry(request, {
    maxBytes: MAX_MEDIA_RELEASE_BODY_BYTES,
    schema: mediaReleaseSubmissionSchema,
    scope: 'media-release-submit-ip',
    tooManyMessage: 'Too many submissions. Please wait and try again later.',
    unavailableMessage: 'Media release submission is temporarily unavailable. Please try again later.',
    rateLimitErrorLog: 'Media release rate limiter failed.',
    deliveryErrorMessage: 'Unable to record your signed release right now. Please try again or notify our team.',
    allowLocalSimulation: 'non-prod-only',
    acceptResponse: (result) =>
      NextResponse.json(
        result
          ? { accepted: true, referenceId: result.referenceId, signedAtIso: result.signedAtIso }
          : {
              accepted: true,
              referenceId: !isProduction && process.env.ALLOW_IN_MEMORY_STORE === 'true' ? 'SD-MR-LOCAL-PREVIEW' : 'SD-MR-ACCEPTED',
              signedAtIso: new Date().toISOString(),
            },
        { status: 202, headers: NO_STORE }
      ),
    deliver: deliverSignedMediaRelease,
  });
}
