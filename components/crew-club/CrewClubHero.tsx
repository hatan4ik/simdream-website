'use client';

import React from 'react';
import Link from 'next/link';
import { Award, Infinity as InfinityIcon, Plane, Zap } from 'lucide-react';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import { useNamespaceCopyForLanguage } from '@/lib/i18n/use-namespace-copy';
import type { CrewClubCopy } from '@/lib/loyalty/crew-club-copy';
import { POINTS_GUIDE_COPY_HE, type PointsGuideCopy } from '@/lib/loyalty/points-guide-he';
import { BidiText } from '@/components/ui/BidiText';

const chipClass =
  'inline-flex min-h-11 items-center rounded-full border border-slate-700 bg-slate-900/60 px-4 text-sm font-medium text-slate-200 transition-colors hover:border-sky-400 hover:text-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400';

export function CrewClubHero({ copy, guideCopy }: { copy: CrewClubCopy; guideCopy?: PointsGuideCopy }) {
  const localHref = useLocalizedInternalHref();
  const { language } = useLanguage();
  const guide = useNamespaceCopyForLanguage(
    'points-guide',
    language,
    guideCopy ? undefined : 'he',
    guideCopy ?? POINTS_GUIDE_COPY_HE
  );
  const checkoutHighlight = guide.highlights.find((item) => item.id === 'checkout');

  return (
    <section className="text-center max-w-4xl mx-auto space-y-6" data-crew-club-hero>
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300 text-xs sm:text-sm font-medium">
        <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          <BidiText text={copy.heroEyebrow} />
        </span>
      </div>

      <h1 className="text-3xl sm:text-5xl font-semibold text-white tracking-tight leading-[1.15]">
        <BidiText text={copy.heroTitle} />
      </h1>

      <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-3xl mx-auto">
        <BidiText text={copy.heroLead} />
      </p>

      {/* Compact 3-stat value strip: Earn · Value in ₪ · Never Expire */}
      <div
        className="grid gap-3 sm:grid-cols-3 text-start"
        data-crew-club-never-expire
      >
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3.5 flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-400">
            <Plane className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-bold text-white">
              <BidiText text={copy.earnEquationLabel} />
            </p>
            <p className="text-xs text-slate-400 leading-snug">
              <BidiText text={copy.currencyBonusBadge} />
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3.5 flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-400">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-bold text-white">
              <BidiText text={checkoutHighlight?.badge ?? '10 pts = ₪1'} />
            </p>
            <p className="text-xs text-slate-400 leading-snug">
              <BidiText text={guide.bestValueBadge} />
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3.5 flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-orange-500/30 bg-orange-500/10 text-orange-500">
            <InfinityIcon className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-bold text-white">
              <BidiText text={copy.neverExpireBadge} />
            </p>
            <p className="text-xs text-slate-400 leading-snug">
              <BidiText text={copy.neverExpireNote} />
            </p>
          </div>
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

      {/* Jump links in exact DOM section order: Earn -> Redeem -> Ranks -> Wingman -> FAQ */}
      <ul className="flex flex-wrap justify-center gap-2 pt-2">
        <li>
          <a href="#earn" className={chipClass}>
            {copy.jumpEarn}
          </a>
        </li>
        <li>
          <a href="#redeem" className={chipClass}>
            {copy.jumpRedeem}
          </a>
        </li>
        <li>
          <a href="#ranks" className={chipClass}>
            {copy.jumpRanks}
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
