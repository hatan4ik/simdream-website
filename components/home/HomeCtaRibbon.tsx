'use client';

import React from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { useLanguage } from '@/lib/i18n/language-context';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';

export function HomeCtaRibbon() {
  const { t } = useLanguage();
  const localHref = useLocalizedInternalHref();

  return (
    <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-slate-950 border-t border-slate-900 relative overflow-hidden">
      <div className="max-w-5xl mx-auto rounded-2xl border border-slate-800 bg-slate-900/60 sd-panel-lift px-6 py-12 sm:px-12 sm:py-16 text-center space-y-6">
        <Badge variant="sky">{t.cta.badge}</Badge>
        <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.2]">
          {t.cta.title}
        </h2>
        <p className="text-slate-300 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
          {t.cta.subtitle}
        </p>
        <div className="flex flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2 sm:pt-4">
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
    </section>
  );
}
