import 'server-only';

import { NextResponse } from 'next/server';
import type { VerifiedMemberIdentity } from './member-ownership';
import { getWixMemberIdentity, WixMemberAuthUnavailableError } from '@/lib/wix/member-auth';

export type AuthenticatedUser = VerifiedMemberIdentity & { provider: 'wix' };

const PRIVATE_NO_STORE = { 'Cache-Control': 'private, no-store' };

interface RequireVerifiedMemberMessages {
  logContext: string;
  unavailableError: string;
  unverifiedError: string;
  unverifiedCode?: string;
}

type RequireVerifiedMemberResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse };

export function getBearerToken(request: Request): string | null {
  const authorization = request.headers.get('authorization')?.trim() ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);
  return match?.[1] ?? null;
}

/**
 * Constant-time string comparison via SHA-256 digests and XOR accumulation so
 * secret length and prefix mismatches cannot leak via response timing.
 */
export async function constantTimeSecretEqual(candidate: string, expected: string): Promise<boolean> {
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

/** Returns true iff the request carries a Bearer token matching `cronSecret` in constant time. */
export async function isAuthorizedLoyaltyCronRequest(
  request: Request,
  cronSecret: string | null | undefined
): Promise<boolean> {
  if (!cronSecret) return false;
  const bearer = getBearerToken(request);
  return Boolean(bearer && (await constantTimeSecretEqual(bearer, cronSecret)));
}

/**
 * Resolves the signed-in Wix Site Member via Wix's current-member endpoint.
 * Tokens are never decoded or trusted locally.
 */
export async function requireAuthenticatedUser(request: Request): Promise<AuthenticatedUser | null> {
  const token = getBearerToken(request);
  if (!token) return null;
  const identity = await getWixMemberIdentity(token);
  return identity ? { ...identity, provider: 'wix' } : null;
}

/**
 * Authenticates a Wix Site Member and enforces `emailVerified`, returning a ready
 * `private, no-store` JSON error response (401 / 403 / 503) on failure.
 */
export async function requireVerifiedMember(
  request: Request,
  messages: RequireVerifiedMemberMessages,
  authenticate: (req: Request) => Promise<AuthenticatedUser | null> = requireAuthenticatedUser
): Promise<RequireVerifiedMemberResult> {
  let authenticated: AuthenticatedUser | null;
  try {
    authenticated = await authenticate(request);
  } catch (error) {
    if (typeof WixMemberAuthUnavailableError === 'function' && error instanceof WixMemberAuthUnavailableError) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Member authentication is temporarily unavailable.' },
          { status: 503, headers: PRIVATE_NO_STORE }
        ),
      };
    }
    console.error(messages.logContext, error instanceof Error ? error.name : 'unknown');
    return {
      ok: false,
      response: NextResponse.json(
        { error: messages.unavailableError },
        { status: 503, headers: PRIVATE_NO_STORE }
      ),
    };
  }

  if (!authenticated) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: PRIVATE_NO_STORE }),
    };
  }
  if (!authenticated.emailVerified) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: messages.unverifiedError, ...(messages.unverifiedCode ? { code: messages.unverifiedCode } : {}) },
        { status: 403, headers: PRIVATE_NO_STORE }
      ),
    };
  }
  return { ok: true, user: authenticated };
}
