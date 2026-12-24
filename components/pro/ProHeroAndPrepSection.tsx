'use client';

import Link from 'next/link';
import { ArrowRight, Award, Compass, Gauge, Radio, ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { ProCopy } from './pro-copy';

interface ProHeroAndPrepSectionProps {
  copy: ProCopy;
  isRTL: boolean;
  localHref: (path: string) => string;
  priceForSlug: (slug: string) => string;
}

const PILLAR_ICONS = [Gauge, ShieldCheck, Compass, Users];

export function ProHeroAndPrepSection({
  copy,
  isRTL,
  localHref,
  priceForSlug,
}: ProHeroAndPrepSectionProps) {
  return (
    <>
      {/* 1. PROFESSIONAL TRAINING HERO WITH PROMINENT BOOK CTA */}
      <section className="text-center max-w-4xl mx-auto space-y-6 sm:space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs font-mono text-amber-300 font-bold">
          <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
          <span>{copy.heroBadge}</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight leading-[1.15]">
          {copy.heroTitle}
        </h1>

        <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-3xl mx-auto">
          {copy.heroSubtitle}
        </p>

        {/* Primary Booking & Information Actions */}
        <div className="flex flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
          <Link
            href={localHref('/book?package=airline-prep-90-pro')}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'lg')}
          >
            {copy.heroCtaPrimary}
          </Link>
          <a
            href="#why-prep"
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'lg')}
          >
            {copy.heroCtaSecondary}
          </a>
        </div>

        {/* Trust & Avionics Highlights Bar */}
        <div className="pt-4 grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3.5 max-w-4xl mx-auto text-start">
          <div className="p-3 rounded-xl border border-slate-800/80 bg-slate-900/60 flex items-center gap-2.5">
            <Compass className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="text-xs text-slate-200 font-semibold leading-tight">
              {copy.trustFMC}
            </span>
          </div>
          <div className="p-3 rounded-xl border border-slate-800/80 bg-slate-900/60 flex items-center gap-2.5">
            <Users className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="text-xs text-slate-200 font-semibold leading-tight">
              {copy.trustMentors}
            </span>
          </div>
          <div className="p-3 rounded-xl border border-slate-800/80 bg-slate-900/60 flex items-center gap-2.5">
            <Radio className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="text-xs text-slate-200 font-semibold leading-tight">
              {copy.trustIOS}
            </span>
          </div>
          <div className="p-3 rounded-xl border border-slate-800/80 bg-slate-900/60 flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="text-xs text-slate-200 font-semibold leading-tight">
              {copy.trustZeroNoise}
            </span>
          </div>
        </div>
      </section>

      {/* 2. WHY THEY NEED IT: HIGH-STAKES CHECKRIDE REALITY & EVALUATION DOMAINS */}
      <section id="why-prep" className="space-y-10 scroll-mt-24">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <Badge variant="amber">{copy.whyBadge}</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold text-white leading-[1.2]">
            {copy.whyHeading}
          </h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            {copy.whySubtitle}
          </p>
        </div>

        {/* Screening Reality Callout Box */}
        <div className="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-6 sm:p-7 flex flex-col sm:flex-row items-start gap-4 sd-panel-lift">
          <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-white">
              {copy.whyCalloutTitle}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {copy.whyCalloutDesc}
            </p>
          </div>
        </div>

        {/* The 4 Checkride Preparation Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {copy.whyPillars.map((pillar, idx) => {
            const IconComp = PILLAR_ICONS[idx] || Gauge;
            return (
              <Card
                key={idx}
                borderAccent="amber"
                className="p-6 sm:p-7 space-y-3.5 flex flex-col justify-between sd-card-lift"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <IconComp className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Compact Inline Quick-Book Strip */}
        <div className="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sd-panel-lift">
          <div className="space-y-1 text-start min-w-0">
            <h3 className="text-lg sm:text-xl font-bold text-white">
              {copy.bookDirectTitle}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {copy.bookDirectSubtitle}
            </p>
            <Link
              href={localHref('/experiences')}
              className="inline-flex items-center min-h-11 py-1 text-xs font-mono text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
            >
              {copy.recreationalLink}
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
            <Link
              href={localHref('/book?package=airline-prep-90-pro')}
              data-ui-control="button"
              data-button-variant="primary"
              className={buttonClassName('primary', 'md', 'w-full sm:w-auto')}
            >
              <span className="tabular-nums">{copy.bookDirectCta.replace('{price}', priceForSlug('airline-prep-90-pro'))}</span>
              <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={localHref('/book?package=airline-prep-60-pro')}
                data-ui-control="button"
                data-button-variant="secondary"
                className={buttonClassName('secondary', 'sm', 'font-mono text-xs')}
              >
                <span className="tabular-nums">{copy.bookDirect60.replace('{price}', priceForSlug('airline-prep-60-pro'))}</span>
              </Link>
              <Link
                href={localHref('/book?package=airline-assessment-prep')}
                data-ui-control="button"
                data-button-variant="secondary"
                className={buttonClassName('secondary', 'sm', 'font-mono text-xs')}
              >
                <span className="tabular-nums">{copy.bookDirect120.replace('{price}', priceForSlug('airline-assessment-prep'))}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
