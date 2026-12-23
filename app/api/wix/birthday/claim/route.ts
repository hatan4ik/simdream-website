import { NextResponse } from 'next/server';
// First among the birthday modules, so this route shares the other birthday routes' server chunk
// instead of adding a second copy to the Wix worker (tests/unit/worker-bundle-rules.test.ts).
// Import sorters and "organize imports" must not move it below the other birthday imports.
import {
  getWixBirthdayPricingProviderConfig,
  issueWixBirthdayPricingClaim,
  parseWixBirthdayClaimRequest,
} from '@/lib/wix/birthday-pricing-server';
import { normalizeMemberEmail } from '@/lib/auth/member-ownership';
import { PRIVATE_NO_STORE } from '@/lib/http/api-route';
import { readJsonBody } from '@/lib/http/read-json-body';
import { throttleRequest } from '@/lib/security/throttle';
import { rejectCrossOrigin } from '@/lib/security/same-origin';

// Configuration is server-only and can change independently of a code build.
export const dynamic = 'force-dynamic';

const INVALID_REQUEST_MESSAGE = 'Use a valid birthday, flight selection and email.';
/** The browser sends a few hundred bytes of JSON; anything far larger is refused unread. */
const MAX_BODY_BYTES = 8 * 1024;

/**
 * Issues the opaque proof consumed by the Wix pricing provider, bound to the pilot's email (and
 * phone) and limited per client address and per email. The full date of birth exists only while
 * this request is evaluated and is never returned.
 */
export async function POST(request: Request) {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const config = getWixBirthdayPricingProviderConfig();
  if (!config) {
    return NextResponse.json({ error: 'Birthday pricing is temporarily unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE });
  }

  const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, requireJsonContentType: true });
  if (!body.ok) return body.response;
  const claimRequest = parseWixBirthdayClaimRequest(body.body);
  if (!claimRequest) return NextResponse.json({ error: INVALID_REQUEST_MESSAGE }, { status: 400, headers: PRIVATE_NO_STORE });

  const refusal = await throttleRequest(request, 'birthday-claim-ip', {
    tooManyMessage: 'Too many birthday pricing requests. Please wait and try again.',
    unavailableMessage: 'Birthday pricing is temporarily unavailable.',
    errorLogLabel: 'Birthday claim rate limiter failed',
    extraRules: [
      { scope: 'birthday-claim-identity', subject: normalizeMemberEmail(claimRequest.email), limit: 5, windowSeconds: 60 * 60 },
    ],
  });
  if (refusal) return refusal;

  try {
    const result = await issueWixBirthdayPricingClaim(claimRequest, { config });
    if (!result.ok) {
      return NextResponse.json({ error: INVALID_REQUEST_MESSAGE }, { status: 400, headers: PRIVATE_NO_STORE });
    }
    if (!result.applied) {
      return NextResponse.json({ applied: false }, { headers: PRIVATE_NO_STORE });
    }
    return NextResponse.json(
      {
        applied: true,
        fieldId: result.fieldId,
        token: result.token,
      },
      { headers: PRIVATE_NO_STORE }
    );
  } catch (error) {
    console.error('Wix birthday claim failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Birthday pricing is temporarily unavailable.' }, { status: 503, headers: PRIVATE_NO_STORE });
  }
}
