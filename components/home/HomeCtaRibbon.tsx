'use client';

import React from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { HOME_CLOSING_SPREAD_MEDIA } from '@/lib/media/home-editorial-media';

export function HomeCtaRibbon() {
  const { t } = useLanguage();
  const localHref = useLocalizedInternalHref();

  return (
    <section
      data-home-cta-ribbon
      className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-slate-950 border-t border-slate-900 relative overflow-hidden"
    >
      <div className="max-w-6xl mx-auto rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch sd-panel-lift">
        <div className="lg:col-span-6 px-6 py-10 sm:px-10 sm:py-12 lg:px-12 lg:py-14 flex flex-col justify-center items-center lg:items-start text-center lg:text-start space-y-5">
          <Badge variant="sky">{t.cta.badge}</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.18]">
            {t.cta.title}
          </h2>
          <p className="text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed">
            {t.cta.subtitle}
          </p>
          <div className="flex flex-row flex-wrap items-center justify-center lg:justify-start gap-3 sm:gap-4 pt-2">
            <Link
              href={localHref('/book')}
              className={buttonClassName('primary', 'lg')}
              data-ui-control="button"
              data-button-variant="primary"
            >
              {t.cta.bookFlight}
            </Link>
            <Link
              href={localHref('/gifts')}
              className={buttonClassName('outline', 'lg')}
              data-ui-control="button"
              data-button-variant="outline"
            >
              {t.cta.buyVoucher}
            </Link>
          </div>
        </div>

        <div
          data-home-closing-media
          className="lg:col-span-6 relative aspect-[16/9] lg:aspect-auto lg:min-h-[340px] border-t lg:border-t-0 lg:border-s border-slate-800 overflow-hidden"
        >
          <img
            src={HOME_CLOSING_SPREAD_MEDIA.imageSrc}
            alt=""
            aria-hidden="true"
            width={HOME_CLOSING_SPREAD_MEDIA.width}
            height={HOME_CLOSING_SPREAD_MEDIA.height}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
        </div>
      </div>
    </section>
  );
}
