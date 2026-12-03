'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2 } from 'lucide-react';
import type { OauthData } from '@wix/sdk';
import { wixMemberOAuthStorageKey } from '@/lib/wix/member-client-config';
import { useAuth } from '@/lib/auth/auth-context';

function safeReturnPath(value: unknown): string {
  if (typeof value !== 'string') return '/dashboard';
  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin) return '/dashboard';
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/dashboard';
  }
}

// Guard against React StrictMode double-effect consuming the one-time OAuth code/state twice.
let activeCallbackCompletion: Promise<string> | null = null;

export default function WixMemberCallbackPage() {
  const router = useRouter();
  const { refreshWixMemberSession } = useAuth();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const run =
      activeCallbackCompletion ??
      (activeCallbackCompletion = (async () => {
        const { getWixMemberClient } = await import('@/lib/wix/member-client');
        const client = getWixMemberClient();
        const raw = window.sessionStorage.getItem(wixMemberOAuthStorageKey());
        if (!raw) throw new Error('No Wix member login state was found.');
        const oAuthData = JSON.parse(raw) as OauthData;
        const returned = client.auth.parseFromUrl();
        if (returned.error) throw new Error(returned.errorDescription || returned.error);
        const tokens = await client.auth.getMemberTokens(returned.code, returned.state, oAuthData);
        client.auth.setTokens(tokens);
        window.sessionStorage.removeItem(wixMemberOAuthStorageKey());
        // Do not return to the app until the authenticated Wix profile has
        // reached the shared AuthProvider. This prevents an otherwise-successful
        // OAuth completion from appearing as a guest session outside checkout.
        const member = await refreshWixMemberSession();
        if (!member) throw new Error('Wix member profile could not be loaded.');
        // Pre-warm Wix-hosted checkout cookies without blocking navigation.
        void client.auth.sessions.syncToWixPages({ force: true }).catch(() => undefined);
        return safeReturnPath(oAuthData.originalUri);
      })());

    run
      .then((destination) => {
        activeCallbackCompletion = null;
        if (active) router.replace(destination);
      })
      .catch(() => {
        activeCallbackCompletion = null;
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [refreshWixMemberSession, router]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 text-center">
      <div className="space-y-4 text-slate-300">
        {failed ? (
          <>
            <AlertCircle className="mx-auto h-7 w-7 text-amber-400" />
            <p className="text-sm">Wix member sign-in could not be completed. Please try signing in again.</p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-full border border-sky-400/50 px-5 py-2 text-sm font-medium text-sky-400 hover:bg-sky-500/10"
            >
              Return to sign in
            </Link>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-sky-400" />
            <p className="text-sm">Completing your Wix member sign-in…</p>
          </>
        )}
      </div>
    </div>
  );
}
