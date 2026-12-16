'use client';

import wixManagedProject from '../../wix.config.json';

export const WIX_MEMBER_TOKENS_KEY = 'simdream_wix_member_tokens';
export const WIX_MEMBER_OAUTH_DATA_KEY = 'simdream_wix_member_oauth_data';
export const WIX_MEMBER_SESSION_CHANGED_EVENT = 'simdream:wix-member-session-changed';

const TEST_SANDBOX_WIX_CLIENT_ID = '00000000-0000-4000-8000-000000000000';

const sandboxMode =
  process.env.NEXT_PUBLIC_SANDBOX_RUNTIME ||
  (process.env.NEXT_DIST_DIR === '.next-test'
    ? 'test'
    : process.env.ALLOW_IN_MEMORY_STORE === 'true'
      ? 'local'
      : '');

const clientId =
  process.env.NEXT_PUBLIC_WIX_CLIENT_ID ||
  (sandboxMode === 'test'
    ? TEST_SANDBOX_WIX_CLIENT_ID
    : sandboxMode === 'local'
      ? undefined
      : process.env.NODE_ENV === 'production' && typeof wixManagedProject.appId === 'string'
        ? wixManagedProject.appId
        : undefined);

/** Public Wix client-id resolved for the browser without importing `@wix/sdk`. */
export function getWixBrowserClientId(): string | undefined {
  return clientId;
}

/** Public client-id guard for flows that can run as either a member or an anonymous visitor. */
export function isWixBrowserClientConfigured(): boolean {
  return Boolean(clientId);
}

/**
 * Checks synchronously whether this tab holds a stored Wix member token so anonymous
 * visitors on public pages skip downloading the `@wix/sdk` bundle on mount.
 */
export function hasStoredWixMemberSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(WIX_MEMBER_TOKENS_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as {
      accessToken?: { value?: unknown };
      refreshToken?: { value?: unknown; role?: unknown };
    };
    // `@wix/sdk` sets `TokenRole.MEMBER = "member"` (lowercase); compare case-insensitively.
    if (typeof parsed.refreshToken?.role !== 'string' || parsed.refreshToken.role.toLowerCase() !== 'member') {
      return false;
    }
    return Boolean(
      (typeof parsed.accessToken?.value === 'string' && parsed.accessToken.value) ||
        (typeof parsed.refreshToken?.value === 'string' && parsed.refreshToken.value)
    );
  } catch {
    return false;
  }
}

/**
 * Resolves the active Wix Member OAuth bearer token when browser Wix auth is
 * configured, lazily importing `@wix/sdk` only when needed.
 */
export async function getWixMemberBearerToken(): Promise<string | null> {
  if (!isWixBrowserClientConfigured()) return null;
  const { getWixMemberAccessToken } = await import('./member-client');
  return getWixMemberAccessToken();
}

/**
 * Returns `{ Authorization: 'Bearer ...' }` for authenticated member API calls,
 * or an empty header record when signed out or running without Wix browser auth.
 */
export async function getWixMemberAuthHeaders(): Promise<Record<string, string>> {
  const token = await getWixMemberBearerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Clears a rejected Wix member session and notifies listeners when browser Wix auth is configured. */
export async function clearUnauthorizedWixSession(): Promise<void> {
  if (!isWixBrowserClientConfigured()) return;
  const { clearWixMemberSession, notifyWixMemberSessionChanged } = await import('./member-client');
  clearWixMemberSession();
  notifyWixMemberSessionChanged();
}
