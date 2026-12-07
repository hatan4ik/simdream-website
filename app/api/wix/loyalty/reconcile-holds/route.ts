import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { readJsonBody } from '@/lib/http/read-json-body';
import { rejectCrossOrigin } from '@/lib/security/same-origin';
import { throttleWixCheckoutStart } from '@/lib/wix/checkout-start-throttle';
import { getWixLoyaltyAccountByContactId } from '@/lib/wix/loyalty';
import { getWixLoyaltyCronSecret, isWixLoyaltyFlagEnabled } from '@/lib/wix/loyalty-config';
import { reconcileExpiredLoyaltyHolds } from '@/lib/wix/loyalty-hold-reconcile';
import { WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 4 * 1024;
const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

const cronReconcileBodySchema = z.object({
  contactId: z.string().trim().min(1).max(128),
});

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization')?.trim();
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() || null;
}

/**
 * Constant-time string comparison via SHA-256 digests and XOR accumulation so
 * secret length and prefix mismatches cannot leak via response timing.
 */
async function constantTimeSecretEqual(candidate: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(candidate)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const bytesA = new Uint8Array(digestA);
  const bytesB = new Uint8Array(digestB);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i]! ^ bytesB[i]!;
  }
  return diff === 0;
}

/**
 * Releases abandoned Crew Club Flight Credit checkout holds past the 20-minute TTL.
 * Accepts either a scheduled cron Bearer secret (`WIX_LOYALTY_CRON_SECRET` + `{ contactId }`)
 * or a same-origin verified member Bearer token (reconciling that member's own contact only).
 */
export async function POST(request: Request) {
  const throttle = await throttleWixCheckoutStart(request, 'wix-loyalty-reconcile-ip');
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'Too many Crew Club reconciliation requests. Please wait and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(throttle.retryAfterSeconds),
          ...PRIVATE_NO_STORE,
        },
      }
    );
  }

  const cronSecret = getWixLoyaltyCronSecret();
  const bearer = extractBearerToken(request);
  const isCronAuthorized = Boolean(cronSecret && bearer && (await constantTimeSecretEqual(bearer, cronSecret)));

  let targetContactId: string;

  if (isCronAuthorized) {
    if (!isWixLoyaltyFlagEnabled()) {
      return NextResponse.json(
        { error: 'Crew Club hold reconciliation is not enabled.' },
        { status: 503, headers: PRIVATE_NO_STORE }
      );
    }
    const body = await readJsonBody(request, { maxBytes: MAX_BODY_BYTES, requireJsonContentType: true });
    if (!body.ok) {
      body.response.headers.set('Cache-Control', 'private, no-store');
      return body.response;
    }
    const parsed = cronReconcileBodySchema.safeParse(body.body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Provide a valid contactId to reconcile.' },
        { status: 400, headers: PRIVATE_NO_STORE }
      );
    }
    targetContactId = parsed.data.contactId;
  } else {
    const crossOrigin = rejectCrossOrigin(request);
    if (crossOrigin) {
      crossOrigin.headers.set('Cache-Control', 'private, no-store');
      return crossOrigin;
    }

    let authenticated;
    try {
      authenticated = await requireAuthenticatedUser(request);
    } catch (error) {
      if (error instanceof WixMemberAuthUnavailableError) {
        return NextResponse.json(
          { error: 'Member authentication is temporarily unavailable.' },
          { status: 503, headers: PRIVATE_NO_STORE }
        );
      }
      console.error('Crew Club reconcile auth failed', error instanceof Error ? error.name : 'unknown');
      return NextResponse.json(
        { error: 'Crew Club hold reconciliation is temporarily unavailable.' },
        { status: 503, headers: PRIVATE_NO_STORE }
      );
    }

    if (!authenticated) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE });
    }
    if (!authenticated.emailVerified) {
      return NextResponse.json(
        { error: 'Confirm your email address to manage Crew Club credits.' },
        { status: 403, headers: PRIVATE_NO_STORE }
      );
    }
    if (!isWixLoyaltyFlagEnabled()) {
      return NextResponse.json(
        { error: 'Crew Club hold reconciliation is not enabled.' },
        { status: 503, headers: PRIVATE_NO_STORE }
      );
    }
    if (!authenticated.contactId?.trim()) {
      return NextResponse.json(
        { releasedCount: 0, releasedIls: 0, balanceIls: 0 },
        { headers: PRIVATE_NO_STORE }
      );
    }
    targetContactId = authenticated.contactId.trim();
  }

  try {
    const account = await getWixLoyaltyAccountByContactId(targetContactId);
    if (!account) {
      return NextResponse.json(
        { releasedCount: 0, releasedIls: 0, balanceIls: 0 },
        { headers: PRIVATE_NO_STORE }
      );
    }
    const result = await reconcileExpiredLoyaltyHolds(account);
    return NextResponse.json(
      {
        releasedCount: result.releasedCount,
        releasedIls: result.releasedIls,
        balanceIls: result.updatedBalanceIls,
      },
      { headers: PRIVATE_NO_STORE }
    );
  } catch (error) {
    console.error('Crew Club hold reconciliation failed', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json(
      { error: 'Crew Club hold reconciliation is temporarily unavailable.' },
      { status: 503, headers: PRIVATE_NO_STORE }
    );
  }
}
