'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CalendarPlus, CheckCircle2, ExternalLink, Loader2, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandLogo';
import { GuestCrewClubPrompt } from '@/components/booking/GuestCrewClubPrompt';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { buttonClassName } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  CALENDAR_ACTION_COPY,
  downloadFlightBookingIcs,
  israelWallTimeToUtcDate,
  readPendingFlightCalendar,
  type FlightCalendarInviteInput,
} from '@/lib/booking/calendar-ics';
import { FACILITY_INFO } from '@/lib/config/facility-info';
import { useLanguage } from '@/lib/i18n/language-context';
import type { Language } from '@/lib/i18n/translations';

const ARRIVE_EARLY_MINUTES = FACILITY_INFO.requirements.arriveEarlyMinutes;
const LATE_THRESHOLD_MINUTES = FACILITY_INFO.requirements.lateThresholdMinutes;
const ARRIVAL_NOTICE: Record<Language, string> = {
  he: `גרשון ש"ץ 36, תל אביב-יפו. נא להגיע ${ARRIVE_EARLY_MINUTES} דקות לפני שעת ההמראה (איחור מעל ${LATE_THRESHOLD_MINUTES} דקות עלול לקצר את משך הטיסה ללא החזר).`,
  en: `Gershon Shatz St 36, Tel Aviv-Yafo. Please arrive ${ARRIVE_EARLY_MINUTES} minutes before departure (arriving more than ${LATE_THRESHOLD_MINUTES} minutes late may shorten flight time without refund).`,
  ru: `ул. Гершона Шаца, 36, Тель-Авив-Яффо. Просим прибыть за ${ARRIVE_EARLY_MINUTES} минут до вылета (опоздание более чем на ${LATE_THRESHOLD_MINUTES} минут может сократить время в кабине без возврата оплаты).`,
  fr: `36 rue Gershon Shatz, Tel-Aviv-Jaffa. Merci d'arriver ${ARRIVE_EARLY_MINUTES} minutes avant le départ (un retard de plus de ${LATE_THRESHOLD_MINUTES} minutes peut réduire la durée du vol sans remboursement).`,
  es: `Calle Gershon Shatz 36, Tel Aviv-Yafo. Llega ${ARRIVE_EARLY_MINUTES} minutos antes de la salida (llegar más de ${LATE_THRESHOLD_MINUTES} minutos tarde puede acortar el vuelo sin reembolso).`,
  ar: `شارع غرشون شاتس 36، تل أبيب-يافا. يُرجى الوصول قبل ${ARRIVE_EARLY_MINUTES} دقائق من موعد الإقلاع (التأخير لأكثر من ${LATE_THRESHOLD_MINUTES} دقائق قد يقلّص مدة الرحلة دون استرداد).`,
  de: `Gershon Shatz St 36, Tel Aviv-Jaffa. Bitte erscheinen Sie ${ARRIVE_EARLY_MINUTES} Minuten vor Abflug (bei mehr als ${LATE_THRESHOLD_MINUTES} Minuten Verspätung kann die Flugzeit ohne Erstattung verkürzt werden).`,
};

const VERIFICATION_NOTE: Record<Language, string> = {
  he: 'אישור התשלום והמועד הרשמי נשלח למייל שלכם ומופיע באזור האישי (״הטיסות שלי״). עמוד חזרה זה אינו מהווה אישור תשלום כשלעצמו.',
  en: 'Official payment and slot confirmation is sent by email and displayed in My Bookings. This return page alone does not constitute proof of payment.',
  ru: 'Официальное подтверждение оплаты и выбранного времени придёт на email и появится в личном кабинете (раздел «Предстоящие полёты»). Сама по себе эта страница подтверждением оплаты не служит.',
  fr: 'La confirmation officielle du paiement et du créneau est envoyée par e-mail et visible dans « Mes vols ». Cette page de retour seule ne constitue pas une preuve de paiement.',
  es: 'La confirmación oficial del pago y del horario se envía por correo electrónico y figura en «Mis vuelos». Esta página de retorno por sí sola no constituye comprobante de pago.',
  ar: 'يُرسل التأكيد الرسمي للدفع والموعد عبر البريد الإلكتروني ويظهر في «رحلاتي». هذه الصفحة وحدها لا تُعد إثباتاً للدفع.',
  de: 'Die offizielle Zahlungs- und Terminbestätigung wird per E-Mail versendet und erscheint unter „Meine Flüge“. Diese Rückkehrseite allein gilt nicht als Zahlungsnachweis.',
};

function BookingSuccessContent() {
  const searchParams = useSearchParams();
  const { t, language } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const bookingReference = searchParams.get('ref')?.trim() || '';
  const queryDate = searchParams.get('date')?.trim() || '';
  const queryTime = searchParams.get('time')?.trim() || '';
  const queryDuration = Number(searchParams.get('duration') || '60');
  const hasValidQuerySlot = Boolean(queryDate && queryTime && israelWallTimeToUtcDate(queryDate, queryTime));
  const [calendarInvite, setCalendarInvite] = useState<FlightCalendarInviteInput | null>(() =>
    hasValidQuerySlot
      ? {
          date: queryDate,
          startTime: queryTime,
          durationMinutes: Number.isFinite(queryDuration) && queryDuration > 0 ? queryDuration : 60,
          bookingReference: bookingReference || undefined,
        }
      : null
  );

  useEffect(() => {
    if (hasValidQuerySlot) {
      setCalendarInvite({
        date: queryDate,
        startTime: queryTime,
        durationMinutes: Number.isFinite(queryDuration) && queryDuration > 0 ? queryDuration : 60,
        bookingReference: bookingReference || undefined,
      });
      return;
    }
    const pending = readPendingFlightCalendar();
    if (pending) {
      setCalendarInvite({ ...pending, bookingReference: bookingReference || undefined });
    }
  }, [bookingReference, hasValidQuerySlot, queryDate, queryDuration, queryTime]);

  const calendarLabel = (CALENDAR_ACTION_COPY[language] ?? CALENDAR_ACTION_COPY.he).addToCalendar;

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
              <p className="font-bold text-white text-lg">SimDream</p>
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

        <div className="space-y-4">
          <div className="flex items-start gap-2 text-xs text-slate-300">
            <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{ARRIVAL_NOTICE[language] ?? ARRIVAL_NOTICE.en}</span>
          </div>

          <p data-testid="booking-success-verification-note" className="text-xs text-slate-400 leading-relaxed">
            {VERIFICATION_NOTE[language] ?? VERIFICATION_NOTE.en}
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {calendarInvite && (
              <button
                type="button"
                data-testid="booking-success-add-calendar"
                onClick={() => downloadFlightBookingIcs({ ...calendarInvite, language })}
                className="inline-flex min-h-11 sm:min-h-0 items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-mono font-semibold transition-colors cursor-pointer"
              >
                <CalendarPlus aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                <span>{calendarLabel}</span>
              </button>
            )}
            <a
              href={FACILITY_INFO.wazeNavigationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono font-semibold transition-colors"
            >
              <Navigation aria-hidden="true" className="w-3.5 h-3.5 text-sky-400" />
              <span>Waze</span>
            </a>
            <a
              href={FACILITY_INFO.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-mono font-semibold transition-colors"
            >
              <span>Google Maps</span>
              <ExternalLink aria-hidden="true" className="w-3.5 h-3.5" />
            </a>
            <a
              href={FACILITY_INFO.contact.phoneHref}
              dir="ltr"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono font-semibold transition-colors"
            >
              <Phone aria-hidden="true" className="w-3.5 h-3.5 text-sky-400" />
              <span>{FACILITY_INFO.contact.phoneDisplay}</span>
            </a>
            <a
              href={FACILITY_INFO.contact.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-semibold transition-colors"
            >
              <MessageCircle aria-hidden="true" className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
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
