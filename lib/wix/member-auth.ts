import 'server-only';

import type { VerifiedMemberIdentity } from '@/lib/auth/member-ownership';
import { AUTH_READ_TIMEOUT_MS, cancelResponseBody } from '@/lib/http/timeouts';
import { fetchWixRest } from './http';
import { readWixMemberProfile } from './member-profile';

export type WixMemberIdentity = VerifiedMemberIdentity & { provider: 'wix' };

export class WixMemberAuthUnavailableError extends Error {
  constructor(message = 'Wix member identity verification is temporarily unavailable.') {
    super(message);
    this.name = 'WixMemberAuthUnavailableError';
  }
}

interface WixMemberApiResponse {
  member?: unknown;
}

/**
 * Verifies a short-lived member bearer token by asking Wix for the caller's own
 * member record. This is the server boundary for Wix identity: browser-supplied
 * email and member IDs are intentionally ignored.
 *
 * Returns `null` only when the token is malformed, Wix explicitly rejects it
 * with 401/403, or the response carries no immutable member `id`. Members with
 * an immutable `id` but no email are returned with `email: ''` and
 * `emailVerified: false` so routes return 403 instead of logging them out with
 * a bogus 401. Transient 5xx/429/network/timeout failures throw
 * `WixMemberAuthUnavailableError` so callers return 503.
 */
export async function getWixMemberIdentity(accessToken: string): Promise<WixMemberIdentity | null> {
  // OAuth member tokens are signed credentials, not short user identifiers.
  // Reject obviously malformed values before they can induce an outbound call.
  if (accessToken.length < 64 || accessToken.length > 8_192) return null;
  try {
    const response = await fetchWixRest('https://www.wixapis.com/members/v1/members/my?fieldSet=FULL', {
      // Wix SDK's OAuth strategy sends the access token itself in this header
      // (not a browser-style `Bearer` prefix). Keep that server-side contract
      // aligned with the authenticated Wix client.
      headers: { Authorization: accessToken },
      cache: 'no-store',
      timeoutMs: AUTH_READ_TIMEOUT_MS,
    });
    if (response.status === 401 || response.status === 403) {
      await cancelResponseBody(response);
      return null;
    }
    if (!response.ok) {
      await cancelResponseBody(response);
      throw new WixMemberAuthUnavailableError(`Wix member identity lookup failed (${response.status}).`);
    }
    const payload = (await response.json()) as WixMemberApiResponse;
    const member = readWixMemberProfile(payload.member);
    if (!member) return null;
    const email = member.email ?? '';
    return {
      id: member.id,
      ...(member.contactId ? { contactId: member.contactId } : {}),
      email,
      emailVerified: Boolean(email) && member.emailVerified,
      fullName: member.fullName,
      provider: 'wix',
    };
  } catch (error) {
    if (error instanceof WixMemberAuthUnavailableError) throw error;
    throw new WixMemberAuthUnavailableError();
  }
}
