'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandLogo';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';
import { useBfcacheReset } from '@/lib/ui/use-bfcache-reset';
import { safeWixCallbackReturnPath } from '@/lib/wix/member-callback-return';

/**
 * The Flight Deck has one customer identity authority: Wix Members. The Wix
 * login page owns email registration, recovery, and enabled social providers,
 * then returns through the PKCE callback at `/wix/members/callback`.
 */
export default function LoginPage() {
  const { t, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const { startWixMemberSignIn } = useAuth();
  const copy = t.member.login;
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const inFlightRef = useRef(false);

  useBfcacheReset(() => {
    inFlightRef.current = false;
    setIsLoading(false);
  });

  const beginSignIn = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsLoading(true);
    setHasError(false);
    try {
      const rawReturnTo = new URLSearchParams(window.location.search).get('returnTo');
      const returnPath = safeWixCallbackReturnPath(rawReturnTo, window.location.origin);
      await startWixMemberSignIn(returnPath);
    } catch {
      inFlightRef.current = false;
      setHasError(true);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6 lg:px-8 hud-grid">
      <Card className="w-full max-w-md space-y-6 border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-md">
        <div className="space-y-2 text-center">
          <BrandMark className="mx-auto h-14 w-14" />
          <h1 className="text-2xl font-bold text-white">{copy.signInTitle}</h1>
          <p className="text-xs text-slate-400">{copy.signInSubtitle}</p>
        </div>

        {hasError && (
          <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-950/40 p-3 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{copy.requestFailed}</span>
          </div>
        )}

        <div className="space-y-3">
          <Button type="button" size="md" isLoading={isLoading} onClick={() => void beginSignIn()} className="w-full">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{copy.signInSubmit}</span>
            <ArrowRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          </Button>
          {(() => {
            const [before, after = ''] = copy.guestLine.split('{link}');
            return (
              <p className="text-center text-xs text-slate-400">
                {before}
                <Link href={localHref('/book')} className="font-semibold text-sky-400 hover:text-sky-300 hover:underline">
                  {copy.guestLink}
                </Link>
                {after}
              </p>
            );
          })()}
        </div>
      </Card>
    </div>
  );
}
