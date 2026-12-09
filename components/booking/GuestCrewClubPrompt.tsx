'use client';

import Link from 'next/link';
import { Award } from 'lucide-react';
import { BidiText } from '@/components/crew-club/BidiText';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedCopy } from '@/lib/i18n/use-localized-copy';
import { loadCrewClubMemberCopy } from '@/lib/loyalty/load-member-copy';
import { CREW_CLUB_MEMBER_COPY_EN } from '@/lib/loyalty/member-copy/en';

/**
 * Post-booking Crew Club invitation shown only to signed-out guests on `/book/success`.
 * Never claims credits were automatically granted without a member account.
 */
export function GuestCrewClubPrompt() {
  const { user, isLoading } = useAuth();
  if (isLoading || user) return null;
  return <GuestCrewClubPromptCard />;
}

function GuestCrewClubPromptCard() {
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useLocalizedCopy(language, 'en', CREW_CLUB_MEMBER_COPY_EN, loadCrewClubMemberCopy).success;

  return (
    <section
      aria-label={copy.title}
      data-guest-crew-club-prompt
      className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-start space-y-4"
    >
      <div className="space-y-2">
        <Badge variant="sky">
          <Award className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{copy.badge}</span>
        </Badge>
        <h2 className="text-lg sm:text-xl font-bold text-white">{copy.title}</h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          <BidiText text={copy.subtitle} />
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={localHref('/login')}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'sm')}
        >
          {copy.signInCta}
        </Link>
        <Link
          href={localHref('/crew-club')}
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'sm')}
        >
          {copy.learnMoreCta}
        </Link>
      </div>
    </section>
  );
}
