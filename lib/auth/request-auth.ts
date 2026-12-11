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
      response: NextResponse.json({ error: messages.unverifiedError }, { status: 403, headers: PRIVATE_NO_STORE }),
    };
  }
  return { ok: true, user: authenticated };
}
