'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { UserProfile } from '@/types';
import {
  hasStoredWixMemberSession,
  isWixBrowserClientConfigured,
  WIX_MEMBER_OAUTH_DATA_KEY,
  WIX_MEMBER_SESSION_CHANGED_EVENT,
  WIX_MEMBER_TOKENS_KEY,
} from '@/lib/wix/member-client-config';
import { userProfileFromWixMember } from '@/lib/wix/member-profile';

const loadWixMemberClient = () => import('@/lib/wix/member-client');
const WIX_LOGOUT_TIMEOUT_MS = 3_000;

function clearStoredWixTokens(): void {
  try {
    window.sessionStorage.removeItem(WIX_MEMBER_TOKENS_KEY);
    window.sessionStorage.removeItem(WIX_MEMBER_OAUTH_DATA_KEY);
  } catch {
    // Ignore restricted browser storage.
  }
}

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  /** Starts Wix's native Site Members sign-in or sign-up journey. */
  startWixMemberSignIn: (returnPath?: string) => Promise<void>;
  /**
   * Reads the authenticated Wix member profile into the shared UI session.
   * The OAuth callback awaits this before returning the visitor to the Flight
   * Deck, preventing a successful Wix login from briefly rendering as guest.
   */
  refreshWixMemberSession: () => Promise<UserProfile | null>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const requestSeqRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshWixMemberSession = useCallback(async (): Promise<UserProfile | null> => {
    const seq = ++requestSeqRef.current;
    const isCurrent = () => isMountedRef.current && seq === requestSeqRef.current;

    if (!isWixBrowserClientConfigured()) return null;
    if (!hasStoredWixMemberSession()) {
      if (isCurrent()) setUser(null);
      return null;
    }
    const wix = await loadWixMemberClient();
    if (!isCurrent()) return null;
    try {
      const client = wix.getWixMemberClient();
      const accessToken = await wix.getWixMemberAccessToken();
      if (!isCurrent()) return null;
      if (!accessToken || !client.auth.loggedIn()) {
        setUser(null);
        return null;
      }
      const result = await client.members.getCurrentMember({ fieldsets: ['FULL'] });
      if (!isCurrent()) return null;
      const profile = userProfileFromWixMember(result.member);
      if (!profile) {
        setUser(null);
        return null;
      }
      setUser(profile);
      return profile;
    } catch (err: unknown) {
      wix.clearIfWixSessionRejected(err);
      if (isCurrent()) setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    if (!isWixBrowserClientConfigured()) {
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    const refreshWixMember = () => {
      if (!active || !isMountedRef.current) return;
      setIsLoading(true);
      const pending = refreshWixMemberSession();
      const seq = requestSeqRef.current;
      void pending.then((profile) => {
        if (!active || !isMountedRef.current || seq !== requestSeqRef.current) return;
        if (!profile) setUser(null);
        setIsLoading(false);
      });
    };
    refreshWixMember();
    window.addEventListener(WIX_MEMBER_SESSION_CHANGED_EVENT, refreshWixMember);
    return () => {
      active = false;
      window.removeEventListener(WIX_MEMBER_SESSION_CHANGED_EVENT, refreshWixMember);
    };
  }, [refreshWixMemberSession]);

  const startWixMemberSignIn = async (returnPath = '/dashboard'): Promise<void> => {
    if (!isWixBrowserClientConfigured()) throw new Error('Wix member authentication is not configured.');
    const target = new URL(returnPath, window.location.origin);
    if (target.origin !== window.location.origin) throw new Error('Invalid member return path.');
    const wix = await loadWixMemberClient();
    const client = wix.getWixMemberClient();
    const redirectUri = `${window.location.origin}/wix/members/callback`;
    const oAuthData = client.auth.generateOAuthData(redirectUri, target.href);
    window.sessionStorage.setItem(WIX_MEMBER_OAUTH_DATA_KEY, JSON.stringify(oAuthData));
    const { authUrl } = await client.auth.getAuthUrl(oAuthData);
    window.location.assign(authUrl);
  };

  const logout = () => {
    requestSeqRef.current += 1;
    const hadUser = Boolean(user);
    setUser(null);
    setIsLoading(false);
    if (!isWixBrowserClientConfigured() || (!hasStoredWixMemberSession() && !hadUser)) return;
    const returnHref = window.location.href;
    // Guarantee tokens never survive if the visitor navigates away before logout settles.
    const onPageHide = () => clearStoredWixTokens();
    window.addEventListener?.('pagehide', onPageHide, { once: true });
    void loadWixMemberClient()
      .then(async (wix) => {
        let logoutUrl: string | undefined;
        try {
          const client = wix.getWixMemberClient();
          if (client.auth.loggedIn()) {
            let timer: ReturnType<typeof setTimeout> | undefined;
            try {
              const result = await Promise.race([
                client.auth.logout(returnHref),
                new Promise<null>((resolve) => {
                  timer = setTimeout(() => resolve(null), WIX_LOGOUT_TIMEOUT_MS);
                }),
              ]);
              logoutUrl = result?.logoutUrl;
            } finally {
              if (timer !== undefined) clearTimeout(timer);
            }
          }
        } catch {
          // Fall through to local session cleanup below.
        } finally {
          window.removeEventListener?.('pagehide', onPageHide);
          wix.clearWixMemberSession();
          wix.notifyWixMemberSessionChanged();
        }
        if (logoutUrl) {
          window.location.assign(logoutUrl);
        }
      })
      .catch(() => {
        window.removeEventListener?.('pagehide', onPageHide);
        clearStoredWixTokens();
      });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        startWixMemberSignIn,
        refreshWixMemberSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
