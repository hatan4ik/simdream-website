'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight, Check } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { buttonClassName } from '@/components/ui/Button';
import { WorldTrioDialog } from '@/components/experiences/WorldTrioDialog';
import { WorldTrioTrigger } from '@/components/experiences/WorldTrioTrigger';
import type { WorldTrioModalCopy } from '@/components/experiences/world-trio-modal-he';
import { packageHasWorldTrio } from '@/lib/data/experience-routes-meta';
import { getWorldTourNavLabel } from '@/lib/data/world-tour-nav-label';
import { formatCurrency } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/languages';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';

interface HomeFeaturedPackagesProps {
  initialLanguage?: Language;
  initialWorldTrioModalCopy?: WorldTrioModalCopy;
}

export function HomeFeaturedPackages({
  initialLanguage,
  initialWorldTrioModalCopy,
}: HomeFeaturedPackagesProps = {}) {
  const { t, language, isRTL, localizedPackages } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const [trioDialogOpen, setTrioDialogOpen] = useState(false);
  const ssrModalCopy =
    initialWorldTrioModalCopy && (!initialLanguage || language === initialLanguage)
      ? initialWorldTrioModalCopy
      : undefined;
  const featuredPackages = localizedPackages.filter((pkg) => pkg.category === 'recreational');

  return (
    <section data-home-packages className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-aviation-darkest">
      <div className="max-w-7xl mx-auto space-y-12 sm:space-y-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <Badge variant="sky">{t.experiences.badge}</Badge>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.2] mt-2">
              {t.experiences.title}
            </h2>
            <p className="text-slate-400 text-base max-w-xl mt-2">
              {t.experiences.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={localHref('/experiences?category=recreational')}
              className={buttonClassName('secondary')}
              data-ui-control="button"
              data-button-variant="secondary"
            >
              <span>{t.experiences.viewAll}</span>
              <ChevronRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Link>
            <Link
              href={localHref('/experiences?category=world-tour')}
              className={buttonClassName('outline')}
              data-ui-control="button"
              data-button-variant="outline"
            >
              <span>{getWorldTourNavLabel(language)}</span>
              <ChevronRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {featuredPackages.map((pkg) => {
            const isFlagship = Boolean(pkg.featured);
            return (
              <Card
                key={pkg.id}
                data-package-card
                data-featured={isFlagship ? 'true' : 'false'}
                borderAccent={isFlagship ? 'orange' : 'none'}
                className={`flex flex-col justify-between relative overflow-hidden sd-card-lift ${
                  isFlagship
                    ? 'border-orange-500/80 ring-2 ring-orange-500/30 bg-slate-900/90'
                    : 'border-slate-800/80 bg-slate-900/50 hover:border-slate-700/80'
                }`}
              >
                <div className="space-y-5">
                  {/* The badge has its own row, so it cannot sit on the duration line or the title in any
                      language. Removing redundant inner card padding gives badges room to stay compact. */}
                  <div data-package-badge className="flex justify-end items-start min-h-7 md:min-h-[2.375rem]">
                    {pkg.badge && <Badge variant={isFlagship ? 'orange' : 'slate'}>{pkg.badge}</Badge>}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span data-package-eyebrow className={`text-xs font-mono font-semibold ${
                        isFlagship ? 'text-orange-400' : 'text-sky-400'
                      }`}>
                        {pkg.durationMinutes} {t.experiences.minutesTime}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight leading-snug">{pkg.title}</h3>
                  </div>

                  <p className="text-slate-400 text-sm leading-relaxed">{pkg.shortDesc}</p>

                  {/* Scannable Pricing & Duration Hero Focal Point */}
                  <div className="py-3 px-3.5 rounded-xl border border-slate-800 bg-slate-950/70">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <div className="flex items-baseline gap-1.5">
                        <bdi dir="ltr" className={`text-3xl sm:text-4xl xl:text-3xl font-bold font-mono tabular-nums tracking-tight ${
                          isFlagship ? 'text-white' : 'text-slate-100'
                        }`}>
                          {formatCurrency(pkg.priceIls)}
                        </bdi>
                        <span className="text-xs text-slate-400 font-mono">{t.experiences.perFlight}</span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono tabular-nums">
                        {t.experiences.approxUsd} <bdi dir="ltr">${pkg.priceUsd} USD</bdi>
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-2.5 pt-2 border-t border-slate-800 text-sm leading-relaxed text-slate-300">
                    {pkg.features.slice(0, 4).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <Check className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isFlagship ? 'text-orange-400' : 'text-sky-400'
                        }`} aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  {packageHasWorldTrio(pkg) && (
                    <WorldTrioTrigger
                      onOpen={() => setTrioDialogOpen(true)}
                      modalCopy={ssrModalCopy}
                    />
                  )}
                </div>

                <div className="pt-6">
                  <Link
                    href={localHref(`/book?package=${pkg.slug}`)}
                    className={buttonClassName(isFlagship ? 'primary' : 'outline', 'md', 'w-full')}
                    data-ui-control="button"
                    data-button-variant={isFlagship ? 'primary' : 'outline'}
                    data-cta-placement="home-featured-package"
                    data-cta-id={`home-book-${pkg.slug}`}
                  >
                    <span>
                      {t.experiences.bookThisFlight}
                      <span className="sr-only"> — {pkg.title}</span>
                    </span>
                    <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
      <WorldTrioDialog open={trioDialogOpen} onClose={() => setTrioDialogOpen(false)} />
    </section>
  );
}
