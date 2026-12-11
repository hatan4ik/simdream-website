'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Clock, HeartHandshake, MessageCircle, ShieldCheck, Users } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CockpitMediaFrame } from '@/components/ui/CockpitMediaFrame';
import { FEAR_OF_FLYING_MEDIA, pickLocalizedMediaText } from '@/lib/media/cockpit-media';
import { formatCurrency } from '@/lib/utils';

const FEAR_OF_FLYING_PACKAGE_ID = 'pkg-fear-of-flying-90';

import type { FearCopy } from './fear-copy';

const STEP_ICONS = [MessageCircle, HeartHandshake, ShieldCheck] as const;

export interface FearOfFlyingViewProps {
  initialLanguage?: Language;
  initialCopy?: FearCopy;
}

export function FearOfFlyingView({ initialLanguage, initialCopy }: FearOfFlyingViewProps = {}) {
  const { language, isRTL, localizedPackages } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = useNamespaceCopy('fear-of-flying', initialLanguage, initialCopy);
  const pkg = localizedPackages.find((candidate) => candidate.id === FEAR_OF_FLYING_PACKAGE_ID);
  const bookHref = localHref(`/book?package=${pkg?.slug ?? 'fear-of-flying-course'}`);

  return (
    <div className="flex-1 w-full min-w-0 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-16 sm:space-y-20">
      {/* 1. CALM HERO: one message, one action */}
      <section className="text-center max-w-3xl mx-auto space-y-6 sm:space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/15 border border-sky-500/40 text-xs font-mono text-sky-300 font-medium">
          <HeartHandshake className="w-4 h-4 text-sky-400" />
          <span>{copy.badge}</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight leading-tight">{copy.title}</h1>

        <p className="text-slate-300 text-base sm:text-lg leading-relaxed">{copy.subtitle}</p>

        <div className="flex flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
          <Link
            href={bookHref}
            data-ui-control="button"
            data-button-variant="primary"
            className={buttonClassName('primary', 'lg')}
          >
            {copy.ctaBook}
          </Link>
          <a
            href="#how-it-works"
            data-ui-control="button"
            data-button-variant="outline"
            className={buttonClassName('outline', 'lg')}
          >
            {copy.ctaHow}
          </a>
        </div>

        <ul className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3.5 text-start">
          {copy.reassurance.map((item) => (
            <li
              key={item}
              className="p-3 rounded-xl border border-slate-800/80 bg-slate-900/60 flex items-center gap-2.5 text-xs sm:text-sm text-slate-200 font-semibold leading-tight sd-card-lift"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 1.5. CALM DAYLIGHT COCKPIT PROOF (static reassuring photo, zero scary alerts or autoplay) */}
      <section className="max-w-3xl mx-auto">
        <CockpitMediaFrame
          media={FEAR_OF_FLYING_MEDIA}
          alt={pickLocalizedMediaText(FEAR_OF_FLYING_MEDIA.alt, language)}
          caption={
            FEAR_OF_FLYING_MEDIA.caption
              ? pickLocalizedMediaText(FEAR_OF_FLYING_MEDIA.caption, language)
              : undefined
          }
        />
      </section>

      {/* 2. THE SESSION, STEP BY STEP */}
      <section id="how-it-works" className="space-y-8 scroll-mt-24">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">{copy.stepsTitle}</h2>
          <p className="text-slate-400 text-sm sm:text-base">{copy.stepsSubtitle}</p>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {copy.steps.map((step, index) => {
            const Icon = STEP_ICONS[index] ?? ShieldCheck;
            return (
              <li key={step.title}>
                <Card className="h-full p-5 sm:p-6 space-y-3 sd-card-lift">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-sky-500/15 border border-sky-500/40 text-sky-300 font-mono font-bold flex items-center justify-center text-sm">
                      {index + 1}
                    </span>
                    <Icon className="w-5 h-5 text-sky-400" />
                  </div>
                  <h3 className="text-lg font-bold text-white">{step.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{step.desc}</p>
                </Card>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 3. THE ONE PACKAGE: catalogue-authoritative price, duration and inclusions */}
      {pkg && (
        <section className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <Card className="lg:col-span-3 p-6 sm:p-8 space-y-5 sd-card-lift">
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">{pkg.title}</h2>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{pkg.description}</p>
            </div>
            <h3 className="text-sm font-mono font-semibold text-sky-300">{copy.includedTitle}</h3>
            <ul className="space-y-2.5">
              {pkg.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5 text-sm text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="lg:col-span-2 p-6 sm:p-8 space-y-5 border-sky-500/30 sd-card-lift">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-bold tabular-nums text-white" dir="ltr">
                {formatCurrency(pkg.priceIls)}
              </span>
              <span className="text-sm text-slate-400">{copy.perSession}</span>
            </div>
            <ul className="space-y-3 text-sm text-slate-200">
              <li className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>{copy.minutes.replace('{count}', String(pkg.durationMinutes))}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Users className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>{copy.companion}</span>
              </li>
            </ul>
            <Link
              href={bookHref}
              data-ui-control="button"
              data-button-variant="primary"
              className={buttonClassName('primary', 'lg', 'w-full')}
            >
              {copy.ctaBook}
            </Link>
          </Card>
        </section>
      )}

      {/* 4. WHO GUIDES YOU + HONEST SCOPE */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 sm:p-8 space-y-3 sd-card-lift">
          <h2 className="text-xl sm:text-2xl font-bold text-white">{copy.guideTitle}</h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.guideDesc}</p>
        </Card>
        <Card className="p-6 sm:p-8 space-y-3 border-slate-700 sd-card-lift">
          <ShieldCheck className="w-5 h-5 text-emerald-400" aria-hidden="true" />
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">{copy.honesty}</p>
        </Card>
      </section>

      {/* 5. FINAL CTA */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 sd-panel-lift">
        <div className="space-y-1 text-center md:text-start">
          <h2 className="text-xl sm:text-2xl font-bold text-white">{copy.finalTitle}</h2>
          <p className="text-slate-400 text-sm">{copy.finalDesc}</p>
        </div>
        <Link
          href={bookHref}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'lg', 'w-full md:w-auto')}
        >
          {copy.ctaBook}
          <ArrowRight className={`w-5 h-5 ${isRTL ? 'rotate-180' : ''}`} />
        </Link>
      </section>
    </div>
  );
}
