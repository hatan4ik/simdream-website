'use client';

import React from 'react';
import Link from 'next/link';
import { Award, ChevronLeft, ChevronRight } from 'lucide-react';
import { BidiText } from '@/components/crew-club/BidiText';
import { buttonClassName } from '@/components/ui/Button';
import { CockpitMediaFrame } from '@/components/ui/CockpitMediaFrame';
import { HOME_HERO_MEDIA, pickLocalizedMediaText } from '@/lib/media/cockpit-media';
import { CREW_CLUB_PROMO_COPY } from '@/lib/loyalty/crew-club-promo-copy';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';

export function HomeHero() {
  const { t, language, isRTL } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const crewClub = CREW_CLUB_PROMO_COPY[language] ?? CREW_CLUB_PROMO_COPY.en;
  const ArrowIcon = isRTL ? ChevronLeft : ChevronRight;

  return (
    <section className="relative overflow-hidden px-4 sm:px-6 lg:px-8 pt-6 pb-[calc(var(--consent-banner-offset,0px)+3rem)] sm:pt-12 sm:pb-16 lg:py-12 xl:py-12 short-desktop:py-6 hud-grid">
      {/* Subtle atmospheric cockpit backdrop */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-950/20 via-slate-950/80 to-aviation-darkest pointer-events-none" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-sky-500/10 blur-[130px] rounded-full pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-center">
        <div className="lg:col-span-7 xl:col-span-6 text-center lg:text-start space-y-4 sm:space-y-5 short-desktop:space-y-4">
          {/* Telemetry pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-sky-500/30 text-[11px] sm:text-xs font-mono text-sky-400 backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" aria-hidden="true" />
            <span>{t.hero.badge}</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-5xl lg:text-4xl xl:text-5xl 2xl:text-6xl short-desktop:lg:text-4xl short-desktop:xl:text-5xl font-black tracking-tight text-white leading-[1.1]">
            {t.hero.titlePart1}{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-sky-200 to-sky-400">
              {t.hero.titleHighlight}
            </span>{' '}
            {t.hero.titlePart2}
          </h1>

          {/* Subtitle */}
          <p className="max-w-2xl mx-auto lg:mx-0 text-base sm:text-lg xl:text-xl text-slate-300 font-normal leading-relaxed">
            {t.hero.subtitle}
          </p>

          {/* Hero CTAs: single semantic links with buttonClassName (no nested Button in Link) */}
          <div className="flex flex-row flex-wrap items-center justify-center lg:justify-start gap-3 sm:gap-3.5 pt-1 sm:pt-2 short-desktop:pt-0">
            <Link
              href={localHref('/book')}
              className={buttonClassName('primary', 'lg')}
              data-ui-control="button"
              data-button-variant="primary"
            >
              {t.hero.bookFlight}
            </Link>
            <Link
              href={localHref('/about')}
              className={buttonClassName('outline', 'lg')}
              data-ui-control="button"
              data-button-variant="outline"
            >
              {t.hero.cockpitSpecs}
            </Link>
            <Link
              href={localHref('/vouchers')}
              className={buttonClassName('outline', 'lg')}
              data-ui-control="button"
              data-button-variant="outline"
            >
              {t.cta.buyVoucher}
            </Link>
          </div>

          {/* Compact Crew Club hero callout */}
          <Link
            href={localHref('/crew-club')}
            data-home-crew-club
            className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 text-start transition-colors hover:border-sky-500/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 max-w-2xl mx-auto lg:mx-0"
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

        {/* Authentic Tel Aviv 737 MAX visual anchor (poster-first static WebP, zero entrance delay) */}
        <div className="lg:col-span-5 xl:col-span-6 w-full max-w-4xl mx-auto lg:max-w-none text-start">
          <CockpitMediaFrame
            media={HOME_HERO_MEDIA}
            alt={pickLocalizedMediaText(HOME_HERO_MEDIA.alt, language)}
            caption={HOME_HERO_MEDIA.caption ? pickLocalizedMediaText(HOME_HERO_MEDIA.caption, language) : undefined}
            priority
          />
        </div>
      </div>
    </section>
  );
}
