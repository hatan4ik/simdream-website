'use client';

import React from 'react';
import Link from 'next/link';
import { Award, CheckCircle2 } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import type { OffersNamespaceCopy } from '@/lib/offers/offers-copy';
import { OFFERS_NAMESPACE_COPY_HE } from '@/lib/offers/offers-he';

interface CrewClubBannerProps {
  language: Language;
  copy?: OffersNamespaceCopy['crewClubPromo'];
}

/** Featured Crew Club callout on /offers, sitting cleanly between Birthday and Saluting Our Heroes. */
export function CrewClubBanner({ language, copy: providedCopy }: CrewClubBannerProps) {
  const localHref = useLocalizedInternalHref();
  const fallbackNamespace = useNamespaceCopyForLanguage(
    'offers',
    language,
    providedCopy ? undefined : 'he',
    providedCopy ? { ...OFFERS_NAMESPACE_COPY_HE, crewClubPromo: providedCopy } : OFFERS_NAMESPACE_COPY_HE
  );
  const copy = providedCopy ?? fallbackNamespace.crewClubPromo;

  return (
    <section
      id="crew-club"
      aria-labelledby="offers-crew-club-title"
      data-offers-crew-club
      className="scroll-mt-28 rounded-2xl border border-sky-500/25 bg-slate-900/80 p-6 sm:p-8 space-y-5 sd-panel-lift"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/20 px-3 py-1 text-xs font-medium text-sky-300">
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              <BidiText text={copy.badge} />
            </span>
          </div>
          <h2 id="offers-crew-club-title" className="text-2xl sm:text-3xl font-bold text-white leading-[1.2]">
            <BidiText text={copy.offersTitle} />
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            <BidiText text={copy.offersBody} />
          </p>
        </div>
        <Link
          href={localHref('/crew-club')}
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'md', 'shrink-0 self-start md:self-center')}
        >
          {copy.offersCta}
        </Link>
      </div>

      <ul className="grid gap-3 sm:grid-cols-3 border-t border-slate-800 pt-4">
        {copy.offersHighlights.map((highlight) => (
          <li
            key={highlight}
            className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs sm:text-sm text-slate-200 leading-snug"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
            <span>
              <BidiText text={highlight} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
