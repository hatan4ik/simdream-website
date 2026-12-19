'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, MapPin } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandLogo';
import { GuestCrewClubPrompt } from '@/components/booking/GuestCrewClubPrompt';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/translations';

const ARRIVE_EARLY_MINUTES = FACILITY_INFO.requirements.arriveEarlyMinutes;
const ARRIVAL_NOTICE: Record<Language, string> = {
  he: `גרשון שץ 36, תל אביב-יפו. נא להגיע ${ARRIVE_EARLY_MINUTES} דקות לפני שעת ההמראה.`,
  en: `Gershon Shatz St 36, Tel Aviv-Yafo. Please arrive ${ARRIVE_EARLY_MINUTES} minutes before departure.`,
  ru: `ул. Гершон Шац 36, Тель-Авив-Яффо. Пожалуйста, приходите за ${ARRIVE_EARLY_MINUTES} минут до вылета.`,
  fr: `36 rue Gershon Shatz, Tel-Aviv-Jaffa. Merci d'arriver ${ARRIVE_EARLY_MINUTES} minutes avant le départ.`,
  es: `Calle Gershon Shatz 36, Tel Aviv-Yafo. Llega ${ARRIVE_EARLY_MINUTES} minutos antes de la salida.`,
  ar: `شارع غرشون شاتس 36، تل أبيب-يافا. يُرجى الوصول قبل ${ARRIVE_EARLY_MINUTES} دقائق من موعد الإقلاع.`,
  de: `Gershon Shatz St 36, Tel Aviv-Jaffa. Bitte erscheinen Sie ${ARRIVE_EARLY_MINUTES} Minuten vor Abflug.`,
};

function BookingSuccessContent() {
  const searchParams = useSearchParams();
  const { t, language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const bookingReference = searchParams.get('ref')?.trim() || '';

  return (
    <div className="flex-1 w-full min-w-0 py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-10 text-center">
      <div className="space-y-4">
        <div className="w-16 h-16 rounded-full border flex items-center justify-center mx-auto bg-emerald-500/20 border-emerald-500/40 text-emerald-400">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <Badge variant="emerald">{t.bookingSuccess.badge}</Badge>
        <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight">
          {t.bookingSuccess.title}
        </h1>
        <p className="text-slate-300 text-sm sm:text-base max-w-lg mx-auto">
          {t.bookingSuccess.subtitle}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 text-start shadow-lg space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-800 pb-6 gap-4">
          <div className="flex items-center gap-3">
            <BrandMark className="w-10 h-10 shrink-0" />
            <div>
              <p className="font-bold text-white text-lg">SIM DREAM LTD</p>
              <p className="text-xs font-mono text-sky-400">{t.bookingSuccess.manifestBadge}</p>
            </div>
          </div>
          {bookingReference && (
            <div className="text-start sm:text-end">
              <p className="text-xs font-mono text-slate-400">{t.bookingSuccess.clearanceRef}</p>
              <p className="text-xl font-bold text-sky-400 font-mono tabular-nums" dir="ltr">{bookingReference}</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-300">
          <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{ARRIVAL_NOTICE[language] ?? ARRIVAL_NOTICE.en}</span>
        </div>
      </div>

      <GuestCrewClubPrompt />

      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <Link
          href={localHref('/dashboard')}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'lg', 'w-full sm:w-auto')}
        >
          {t.nav.logbook}
        </Link>
        <Link
          href={localHref('/book')}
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
    <Suspense
      fallback={
        <div role="status" aria-busy="true" className="flex items-center justify-center py-24">
          <Loader2 className="h-7 w-7 animate-spin text-sky-400" aria-hidden="true" />
        </div>
      }
    >
      <BookingSuccessContent />
    </Suspense>
  );
}
