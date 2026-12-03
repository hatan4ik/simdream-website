'use client';

import React, { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import confetti from 'canvas-confetti';
import { CheckCircle2, MapPin } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandLogo';
import { buttonClassName } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useLanguage } from '@/lib/i18n/language-context';

function BookingSuccessContent() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const bookingReference = searchParams.get('ref')?.trim() || '';

  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    void confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
  }, []);

  return (
    <div className="flex-1 w-full min-w-0 py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-10 text-center">
      <div className="space-y-4">
        <div className="w-16 h-16 rounded-full border flex items-center justify-center mx-auto bg-emerald-500/20 border-emerald-500/40 text-emerald-400">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <Badge variant="emerald">{t.bookingSuccess.badge}</Badge>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          {t.bookingSuccess.title}
        </h1>
        <p className="text-slate-300 text-sm sm:text-base max-w-lg mx-auto">
          {t.bookingSuccess.subtitle}
        </p>
      </div>

      <div className="rounded-2xl border-2 border-sky-500/40 bg-gradient-to-br from-slate-900 via-slate-950 to-sky-950/70 p-6 sm:p-8 text-left rtl:text-right shadow-2xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-800 pb-6 gap-4">
          <div className="flex items-center gap-3">
            <BrandMark className="w-10 h-10 shrink-0" />
            <div>
              <p className="font-black text-white text-lg">SIM DREAM LTD</p>
              <p className="text-[10px] font-mono text-sky-400 uppercase">{t.bookingSuccess.manifestBadge}</p>
            </div>
          </div>
          {bookingReference && (
            <div className="text-left sm:text-right rtl:text-right sm:rtl:text-left">
              <p className="text-[10px] font-mono text-slate-400 uppercase">{t.bookingSuccess.clearanceRef}</p>
              <p className="text-xl font-black text-sky-400 font-mono" dir="ltr">{bookingReference}</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-300">
          <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
          <span>Gershon Shatz St 36, Tel Aviv-Yafo. Please arrive 15 minutes before departure.</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <Link
          href="/dashboard"
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'lg', 'w-full sm:w-auto')}
        >
          {t.nav.logbook}
        </Link>
        <Link
          href="/book"
          data-ui-control="button"
          data-button-variant="outline"
          className={buttonClassName('outline', 'lg', 'w-full sm:w-auto')}
        >
          {t.nav.bookFlight}
        </Link>
      </div>
    </div>
  );
}

export default function BookingSuccessPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-slate-400 font-mono text-sm">Loading confirmation…</div>}>
      <BookingSuccessContent />
    </Suspense>
  );
}
