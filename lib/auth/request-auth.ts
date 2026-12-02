import 'server-only';

import { isProduction } from '@/lib/config/server-env';
import { getSupabaseAdmin } from '@/lib/db/supabase-admin';
import { AUTH_READ_TIMEOUT_MS } from '@/lib/http/timeouts';
import type { VerifiedMemberIdentity } from './member-ownership';
import { getWixMemberIdentity } from '@/lib/wix/member-auth';

export type AuthenticatedUser = VerifiedMemberIdentity & { provider?: 'supabase' | 'wix' };

export function getBearerToken(request: Request): string | null {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length).trim() : '';
  return token || null;
}

/**
 * A Supabase session token is a compact JWT: exactly three non-empty base64url segments. This reads the
 * shape only, to choose which provider to ask; it decodes nothing and trusts nothing. A token of any other
 * shape cannot be a Supabase one, so it is not sent there: a Wix member token of another shape then skips
 * one round trip and is never posted to another provider. A token of this shape is treated as before.
 */
const COMPACT_JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export async function requireAuthenticatedUser(request: Request): Promise<AuthenticatedUser | null> {
  const token = getBearerToken(request);
  if (!token) return null;
  const supabase = getSupabaseAdmin();
  if (supabase && COMPACT_JWT.test(token)) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const outcome = await Promise.race([
        supabase.auth.getUser(token),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), AUTH_READ_TIMEOUT_MS);
        }),
      ]);
      if (outcome && !outcome.error && outcome.data.user?.email) {
        const rawName = outcome.data.user.user_metadata?.full_name ?? outcome.data.user.user_metadata?.name;
        return {
          id: outcome.data.user.id,
          email: outcome.data.user.email,
          emailVerified: Boolean(outcome.data.user.email_confirmed_at),
          fullName: typeof rawName === 'string' ? rawName.trim().slice(0, 120) : undefined,
          provider: 'supabase',
        };
      }
    } catch {
      // Stalled or unreachable Supabase Auth degrades cleanly to Wix member check / guest.
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // Reached by a token Supabase did not verify, or one that cannot be a Supabase token at all.
  // A Wix token is never decoded or trusted locally. The Wix Members endpoint
  // resolves the caller's own profile before any data route uses its identity.
  return getWixMemberIdentity(token);
}

/** Local simulator only. It is deliberately unavailable in production. */
export function getDevelopmentDemoEmail(request: Request): string | null {
  if (isProduction) return null;
  const value = request.headers.get('x-simdream-demo-email')?.trim().toLowerCase();
  return value && value.includes('@') ? value : null;
}
