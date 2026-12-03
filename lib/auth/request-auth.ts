import 'server-only';

import type { VerifiedMemberIdentity } from './member-ownership';
import { getWixMemberIdentity } from '@/lib/wix/member-auth';

export type AuthenticatedUser = VerifiedMemberIdentity & { provider: 'wix' };

export function getBearerToken(request: Request): string | null {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length).trim() : '';
  return token || null;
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
