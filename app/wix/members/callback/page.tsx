'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2 } from 'lucide-react';
import { completeWixMemberCallback } from '@/lib/wix/member-callback-return';
import { wixMemberOAuthStorageKey } from '@/lib/wix/member-client-config';
import { useAuth } from '@/lib/auth/auth-context';

export default function WixMemberCallbackPage() {
  const router = useRouter();
  const { refreshWixMemberSession } = useAuth();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    completeWixMemberCallback({
      getClient: async () => (await import('@/lib/wix/member-client')).getWixMemberClient(),
      storage: window.sessionStorage,
      storageKey: wixMemberOAuthStorageKey(),
      origin: window.location.origin,
      refreshWixMemberSession,
    })
      .then((destination) => {
        if (active) router.replace(destination);
      })
      .catch(() => {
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
