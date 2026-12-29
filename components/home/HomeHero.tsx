'use client';

import React from 'react';
import Link from 'next/link';
import { Award, ChevronLeft, ChevronRight } from 'lucide-react';
import { BidiText } from '@/components/ui/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { HomeHeroSpotlight } from '@/components/home/HomeHeroSpotlight';
import type { HeroSpotlightNamespaceCopy } from '@/components/home/home-hero-spotlight-specs';
import {
  HOME_READOUTS_NAMESPACE_COPY_HE,
  type HomeReadoutsNamespaceCopy,
} from '@/components/home/home-readouts-he';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';

interface HomeHeroProps {
  initialLanguage?: Language;
  initialHeroSpotlightCopy?: HeroSpotlightNamespaceCopy;
  initialHomeReadoutsCopy?: HomeReadoutsNamespaceCopy;
}

export function HomeHero({
  initialLanguage,
  initialHeroSpotlightCopy,
  initialHomeReadoutsCopy,
}: HomeHeroProps) {
  const { t, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const crewClub = useNamespaceCopy(
    'home-readouts',
    initialHomeReadoutsCopy ? (initialLanguage ?? 'he') : 'he',
    initialHomeReadoutsCopy ?? HOME_READOUTS_NAMESPACE_COPY_HE
  ).crewClubPromo;
  const ArrowIcon = isRTL ? ChevronLeft : ChevronRight;

  return (
    <section className="relative overflow-hidden px-4 sm:px-6 lg:px-8 pt-4 pb-[calc(var(--consent-banner-offset,0px)+2.5rem)] sm:pt-12 sm:pb-16 lg:py-12 xl:py-12 short-desktop:py-6 hud-grid">
      {/* Subtle atmospheric cockpit backdrop */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-950/20 via-slate-950/80 to-aviation-darkest pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-10 xl:gap-12 items-center">
        <div className="lg:col-span-7 xl:col-span-6 text-center lg:text-start space-y-3 sm:space-y-5 short-desktop:space-y-4">
          {/* Telemetry pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-slate-900/90 border border-sky-500/30 text-[11px] sm:text-xs font-mono text-sky-400">
            <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" aria-hidden="true" />
            <span>{t.hero.badge}</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-[1.65rem] sm:text-4xl xl:text-5xl 2xl:text-6xl short-desktop:lg:text-4xl short-desktop:xl:text-5xl font-bold tracking-tight text-white leading-[1.14]">
            {t.hero.titlePart1}{' '}
            <span className="text-sky-400">
              {t.hero.titleHighlight}
            </span>{' '}
            {t.hero.titlePart2}
          </h1>

          {/* Subtitle */}
          <p className="max-w-2xl mx-auto lg:mx-0 text-sm sm:text-lg xl:text-xl text-slate-300 font-normal leading-snug sm:leading-relaxed">
            {t.hero.subtitle}
          </p>

          {/* Hero CTAs: single semantic links with buttonClassName (no nested Button in Link) */}
          <div className="flex flex-row flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3.5 pt-0.5 sm:pt-2 short-desktop:pt-0">
            <Link
              href={localHref('/book')}
              className={buttonClassName('primary', 'lg')}
              data-ui-control="button"
              data-button-variant="primary"
            >
              {t.hero.bookFlight}
            </Link>
            <Link
              href={localHref('/gifts')}
              className={buttonClassName('outline', 'lg')}
              data-ui-control="button"
              data-button-variant="outline"
            >
              {t.cta.buyVoucher}
            </Link>
            <Link
              href={localHref('/about')}
              className={buttonClassName('ghost', 'md')}
              data-ui-control="button"
              data-button-variant="ghost"
            >
              {t.hero.cockpitSpecs}
            </Link>
          </div>

          {/* Compact Crew Club hero callout */}
          <Link
            href={localHref('/crew-club')}
            data-home-crew-club
            className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-start transition-colors hover:border-sky-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 max-w-2xl mx-auto lg:mx-0"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Award className="h-4 w-4 text-orange-400 shrink-0" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-medium text-slate-200 leading-snug">
                <BidiText text={crewClub.title} />
              </span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 text-xs sm:text-sm font-semibold text-sky-400 whitespace-nowrap">
              <span>{crewClub.cta}</span>
              <ArrowIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            </span>
          </Link>
        </div>

        {/* Flight Deck Spotlight Carousel (9 slides, 4.5s auto-rotation, real Tel Aviv 737 MAX photography) */}
        <div className="lg:col-span-5 xl:col-span-6 w-full max-w-4xl mx-auto lg:max-w-none text-start">
          <HomeHeroSpotlight
            initialLanguage={initialLanguage}
            initialCopy={initialHeroSpotlightCopy}
          />
        </div>
      </div>
    </section>
  );
}
