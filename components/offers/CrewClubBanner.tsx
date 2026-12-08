'use client';

import React from 'react';
import Link from 'next/link';
import { Award } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/languages';
import { CREW_CLUB_PROMO_COPY } from '@/lib/loyalty/crew-club-promo-copy';

interface CrewClubBannerProps {
  language: Language;
}

/** Featured Crew Club callout on /offers, sitting cleanly between Birthday and the 2x2 More Offers grid. */
export function CrewClubBanner({ language }: CrewClubBannerProps) {
  const localHref = useLocalizedInternalHref();
  const copy = CREW_CLUB_PROMO_COPY[language] ?? CREW_CLUB_PROMO_COPY.en;

  return (
    <section
      id="crew-club"
      aria-labelledby="offers-crew-club-title"
      data-offers-crew-club
      className="scroll-mt-28 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 sd-panel-lift"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-300">
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.badge}</span>
          </div>
          <h2 id="offers-crew-club-title" className="text-xl sm:text-2xl font-bold text-white leading-snug">
            {copy.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {copy.body}
          </p>
        </div>
        <Link
          href={localHref('/crew-club')}
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'md', 'shrink-0 self-start md:self-center')}
        >
          {copy.cta}
        </Link>
      </div>
    </section>
  );
}
