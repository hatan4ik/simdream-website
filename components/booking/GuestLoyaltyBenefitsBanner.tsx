'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Award } from 'lucide-react';
import { BidiText } from '@/components/crew-club/BidiText';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';
import { formatGuestBenefitKinds, getGuestBenefitsCopy } from '@/lib/loyalty/guest-benefits-copy';
import { isWixBrowserClientConfigured } from '@/lib/wix/member-client-config';
import type { GuestLoyaltyBenefits } from './hooks/use-guest-loyalty-benefits';

interface GuestLoyaltyBenefitsBannerProps {
  guestBenefits?: GuestLoyaltyBenefits;
}

/**
 * Shown on `/book` (both Guided Wizard and Express Shop) only when a signed-out
 * guest's entered email or phone matches existing Crew Club benefits, letting
 * them sign in and return straight back to their booking.
 */
export function GuestLoyaltyBenefitsBanner({ guestBenefits }: GuestLoyaltyBenefitsBannerProps) {
  const { startWixMemberSignIn } = useAuth();
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const [signingIn, setSigningIn] = useState(false);

  if (!guestBenefits?.hasBenefits || guestBenefits.benefitKinds.length === 0) return null;

  const copy = getGuestBenefitsCopy(language);
  const kindsText = formatGuestBenefitKinds(guestBenefits.benefitKinds, copy);
  const bodyText = copy.body.replace('{kinds}', kindsText);

  const currentBookPath =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : localHref('/book');
  const loginFallbackHref = localHref(`/login?returnTo=${encodeURIComponent(currentBookPath)}`);
  const canStartDirectSignIn = isWixBrowserClientConfigured();

  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await startWixMemberSignIn(currentBookPath);
    } catch {
      setSigningIn(false);
      if (typeof window !== 'undefined') {
        window.location.assign(loginFallbackHref);
      }
    }
  };

  return (
    <div
      data-guest-loyalty-benefits-banner
      role="status"
      aria-live="polite"
      className="rounded-xl border border-sky-500/30 bg-slate-900/60 p-3.5 space-y-2.5"
    >
      <div className="space-y-1.5">
        <Badge variant="sky">
          <Award className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{copy.badge}</span>
        </Badge>
        <p className="text-sm font-semibold text-white">
          <BidiText text={copy.title} />
        </p>
        <p className="text-xs text-slate-300 leading-relaxed">
          <BidiText text={bodyText} />
        </p>
      </div>

      {canStartDirectSignIn ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          isLoading={signingIn}
          onClick={() => void handleSignIn()}
        >
          <span>{signingIn ? copy.signingInLabel : copy.signInCta}</span>
        </Button>
      ) : (
        <Link
          href={loginFallbackHref}
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'sm')}
        >
          <span>{copy.signInCta}</span>
        </Link>
      )}
    </div>
  );
}
