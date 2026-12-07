'use client';

import React from 'react';
import Link from 'next/link';
import { Award, Infinity as InfinityIcon } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import type { CrewClubCopy } from '@/lib/loyalty/crew-club-copy';
import { BidiText } from './BidiText';

const chipClass =
  'inline-flex min-h-11 items-center rounded-full border border-slate-700 bg-slate-900/60 px-4 text-sm font-medium text-slate-200 transition-colors hover:border-sky-400 hover:text-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400';

export function CrewClubHero({ copy }: { copy: CrewClubCopy }) {
  const localHref = useLocalizedInternalHref();

  return (
    <section className="text-center max-w-4xl mx-auto space-y-6" data-crew-club-hero>
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300 text-xs sm:text-sm font-semibold tracking-wide">
        <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{copy.heroEyebrow}</span>
      </div>

      <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-[1.15]">
        <BidiText text={copy.heroTitle} />
      </h1>

      <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-3xl mx-auto">
        <BidiText text={copy.heroLead} />
      </p>

      <div
        className="mx-auto max-w-2xl rounded-2xl border border-orange-500/30 bg-gradient-to-br from-slate-900/80 to-slate-950 px-5 py-4 text-start flex items-start gap-3.5"
        data-crew-club-never-expire
      >
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/10 text-orange-500">
          <InfinityIcon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-sm sm:text-base font-bold text-white">{copy.neverExpireBadge}</p>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            <BidiText text={copy.neverExpireNote} />
          </p>
        </div>
      </div>

      <div className="flex flex-row flex-wrap items-center justify-center gap-3 pt-1">
        <Link
          href={localHref('/book')}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'lg')}
        >
          {copy.bookCta}
        </Link>
        <Link
          href={localHref('/dashboard')}
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'lg')}
        >
          {copy.dashboardCta}
        </Link>
      </div>

      <ul className="flex flex-wrap justify-center gap-2 pt-2">
        <li>
          <a href="#earn" className={chipClass}>
            {copy.jumpEarn}
          </a>
        </li>
        <li>
          <a href="#ranks" className={chipClass}>
            {copy.jumpRanks}
          </a>
        </li>
        <li>
          <a href="#redeem" className={chipClass}>
            {copy.jumpRedeem}
          </a>
        </li>
        <li>
          <a href="#wingman" className={chipClass}>
            {copy.jumpWingman}
          </a>
        </li>
        <li>
          <a href="#faq" className={chipClass}>
            {copy.jumpFaq}
          </a>
        </li>
      </ul>
    </section>
  );
}
