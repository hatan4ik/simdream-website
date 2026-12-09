'use client';

import { isWixBrowserClientConfigured } from './member-client-config';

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
