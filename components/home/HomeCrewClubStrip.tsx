'use client';

import React from 'react';
import Link from 'next/link';
import { Award } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import { CREW_CLUB_PROMO_COPY } from '@/lib/loyalty/crew-club-promo-copy';

/** Compact single-row Crew Club callout strip on the home page between Featured Packages and CTA Ribbon. */
export function HomeCrewClubStrip() {
  const { language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = CREW_CLUB_PROMO_COPY[language] ?? CREW_CLUB_PROMO_COPY.en;

  return (
    <section
      aria-labelledby="home-crew-club-title"
      data-home-crew-club
      className="py-8 sm:py-10 bg-slate-950 border-t border-slate-900"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 sd-panel-lift px-5 py-5 sm:px-7 sm:py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/10 text-orange-400">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="home-crew-club-title" className="text-lg sm:text-xl font-bold text-white leading-snug">
                  {copy.title}
                </h2>
                <span className="inline-flex rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                  {copy.badge}
                </span>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                {copy.body}
              </p>
            </div>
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
      </div>
    </section>
  );
}
