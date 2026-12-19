'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, CalendarPlus, CheckCircle2, Clock, Plane, RotateCcw, ShieldCheck } from 'lucide-react';
import { Button, buttonClassName } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { MemberCrewClubPanel } from '@/components/crew-club/MemberCrewClubPanel';
import { WixMemberSubscriptionPanel } from '@/components/wix/WixMemberSubscriptionPanel';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage, type Language } from '@/lib/i18n/language-context';
import { getLocalizedDateFormatter } from '@/lib/i18n/calendar-presentation';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE } from '@/lib/loyalty/dashboard-vouchers-he';
import { CALENDAR_ACTION_COPY, downloadFlightBookingIcs } from '@/lib/booking/calendar-ics';
import { israelToday } from '@/lib/scheduler/israel-clock';
import { sanitizePackageTitle } from '@/lib/scheduler/mission-calculator';
import {
  clearUnauthorizedWixSession,
  getWixMemberAuthHeaders,
  hasStoredWixMemberSession,
  isWixBrowserClientConfigured,
} from '@/lib/wix/member-client-config';
import type { Booking } from '@/types';
import { formatDate } from '@/lib/utils';

/** Keys of `t.member.dashboard.errors`. Errors are held as keys so they re-render in the active language. */
type DashboardErrorKey =
  | 'loadFailed'
  | 'emailNotConfirmed'
  | 'authRequired'
  | 'bookingDataUnavailable';

/** Keys of `t.member.dashboard.status`. */
type BookingStatusKey = 'cancelled' | 'refunded' | 'paymentPending' | 'completed' | 'confirmed';

const INITIAL_VISIBLE_BOOKINGS = 5;

/**
 * The exact English messages returned by `/api/my-bookings`, mapped to localized copy. An unknown or
 * missing message falls back to the generic error so raw server text never reaches a non-English visitor.
 */
const BOOKINGS_API_ERRORS: ReadonlyMap<string, DashboardErrorKey> = new Map([
  ['Confirm your email address to access member purchases.', 'emailNotConfirmed'],
  ['Authentication required.', 'authRequired'],
  ['Booking data is temporarily unavailable.', 'bookingDataUnavailable'],
]);

function apiErrorKey(
  known: ReadonlyMap<string, DashboardErrorKey>,
  data: { error?: unknown; code?: unknown } | null,
  fallback: DashboardErrorKey
): DashboardErrorKey {
  if (data?.code === 'emailNotConfirmed') return 'emailNotConfirmed';
  return (typeof data?.error === 'string' && known.get(data.error)) || fallback;
}

const ISRAEL_TZ_NAME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jerusalem',
  timeZoneName: 'short',
});

function israelTimeZoneLabel(ymd: string): 'IST' | 'IDT' {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return 'IST';
  const noonUtc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  const tzPart = ISRAEL_TZ_NAME_FORMATTER.formatToParts(noonUtc).find((part) => part.type === 'timeZoneName')?.value ?? '';
  return tzPart === 'IDT' || tzPart === 'GMT+3' || tzPart === 'UTC+3' ? 'IDT' : 'IST';
}

function formatMissionDate(ymd: string, language: Language): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return formatDate(ymd);
  // Local calendar date, not UTC midnight, so the day never shifts (same rule as formatDate).
  const localDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return getLocalizedDateFormatter(language, { weekday: 'short', month: 'short' }).format(localDate);
}

function bookingStatusKey(booking: Booking): BookingStatusKey {
  if (booking.paymentStatus === 'refunded') return 'refunded';
  if (booking.status === 'cancelled') return 'cancelled';
  if (booking.status === 'pending') return 'paymentPending';
  if (booking.status === 'completed') return 'completed';
  return 'confirmed';
}

function bookingStatusVariant(booking: Booking): 'sky' | 'amber' | 'emerald' | 'slate' {
  if (booking.paymentStatus === 'refunded' || booking.status === 'cancelled') return 'slate';
  if (booking.status === 'pending') return 'amber';
  if (booking.status === 'completed') return 'emerald';
  return 'sky';
}

export function DashboardView() {
  const { user, isLoading: authLoading } = useAuth();
  const { t, language, localizedPackages } = useLanguage();
  const localHref = useLocalizedInternalHref();
  const copy = t.member.dashboard;
  const listCopy = useNamespaceCopy('dashboard-vouchers', 'he', DASHBOARD_VOUCHERS_COPY_HE);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<DashboardErrorKey | null>(null);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const packageTitles = useMemo(
    () => new Map(localizedPackages.map((pkg) => [pkg.id, sanitizePackageTitle(pkg.title)])),
    [localizedPackages]
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadUserData() {
      if (!user) {
        if (active) {
          setBookings([]);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setLoadError(null);
      try {
        const headers = await getWixMemberAuthHeaders();
        if (!active || controller.signal.aborted) return;
        if (isWixBrowserClientConfigured() && !headers.Authorization) {
          if (!hasStoredWixMemberSession()) {
            const { notifyWixMemberSessionChanged } = await import('@/lib/wix/member-client');
            notifyWixMemberSessionChanged();
            if (active) {
              setBookings([]);
              setLoadError('authRequired');
            }
          } else if (active) {
            setBookings([]);
            setLoadError('bookingDataUnavailable');
          }
          return;
        }

        const response = await fetch('/api/my-bookings', {
          headers,
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await response.json().catch(() => null);
        if (!active || controller.signal.aborted) return;
        if (!response.ok) {
          if (response.status === 401) {
            await clearUnauthorizedWixSession();
          }
          if (active) {
            setBookings([]);
            setLoadError(apiErrorKey(BOOKINGS_API_ERRORS, data, 'loadFailed'));
          }
          return;
        }
        if (active) setBookings(Array.isArray(data) ? data : []);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        // Network or session failure: browser error text is not localizable, so show the generic message.
        if (active) {
          setBookings([]);
          setLoadError('loadFailed');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadUserData();
    return () => {
      active = false;
      controller.abort();
    };
  }, [user?.id]);

  const { upcomingBookings, historyBookings } = useMemo(() => {
    const today = israelToday();
    const upcoming = bookings
      .filter((booking) => booking.bookingDate >= today && booking.status !== 'cancelled' && booking.status !== 'completed')
      .sort((a, b) => `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`));
    const upcomingIds = new Set(upcoming.map((booking) => booking.id));
    const history = bookings
      .filter((booking) => !upcomingIds.has(booking.id))
      .sort((a, b) => `${b.bookingDate}${b.startTime}`.localeCompare(`${a.bookingDate}${a.startTime}`));
    return { upcomingBookings: upcoming, historyBookings: history };
  }, [bookings]);

  if (!authLoading && !user) {
    return (
      <Card className="p-10 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-white">{copy.signInTitle}</h1>
        <p className="text-sm text-slate-400">{copy.signInSubtitle}</p>
        <Link
          href={localHref('/login')}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'md')}
        >
          {copy.signInCta}
        </Link>
      </Card>
    );
  }

  if (authLoading || !user) {
    return <Card className="p-10 text-center text-sm text-slate-400">{copy.loadingFlightDeck}</Card>;
  }

  const actionCopy = CALENDAR_ACTION_COPY[language] ?? CALENDAR_ACTION_COPY.he;

  const renderBooking = (booking: Booking, showUpcomingActions = false) => {
    const resolvedTitle = packageTitles.get(booking.packageId) ?? booking.packageTitle;
    const refundParams = new URLSearchParams({ ref: booking.bookingReference, intent: 'reschedule', date: booking.bookingDate, time: booking.startTime });
    const handleAddCalendar = () => downloadFlightBookingIcs({ date: booking.bookingDate, startTime: booking.startTime, durationMinutes: booking.durationMinutes, title: resolvedTitle, bookingReference: booking.bookingReference });
    return (
      <article
        key={booking.id}
        className="p-4 sm:p-5 rounded-xl border border-slate-800 bg-slate-900/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sd-card-lift"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={bookingStatusVariant(booking)}>{copy.status[bookingStatusKey(booking)]}</Badge>
            <span className="text-xs font-mono text-sky-400 font-bold" dir="ltr">{booking.bookingReference}</span>
          </div>
          <h3 className="text-base font-bold text-white">{resolvedTitle}</h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 tabular-nums">
            <span>{formatMissionDate(booking.bookingDate, language)}</span>
            <span className="font-mono" dir="ltr">{booking.startTime}–{booking.endTime} {israelTimeZoneLabel(booking.bookingDate)}</span>
            <span>{copy.durationMinutes.replace('{minutes}', String(booking.durationMinutes))}</span>
          </div>
        </div>
        {showUpcomingActions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAddCalendar}
              className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{actionCopy.addToCalendar}</span>
            </button>
            <Link
              href={localHref(`/refund?${refundParams.toString()}`)}
              className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-sky-400 hover:border-sky-500/40 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{actionCopy.rescheduleOrCancel}</span>
            </Link>
          </div>
        )}
      </article>
    );
  };

  const displayName = user.fullName || copy.defaultPilotName;
  const visibleUpcoming = showAllUpcoming ? upcomingBookings : upcomingBookings.slice(0, INITIAL_VISIBLE_BOOKINGS);
  const visibleHistory = showAllHistory ? historyBookings : historyBookings.slice(0, INITIAL_VISIBLE_BOOKINGS);

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sd-panel-lift">
        <div className="space-y-2 min-w-0">
          <span className="text-xs font-medium text-sky-400">{copy.secureBadge}</span>
          <h1 className="text-2xl font-semibold text-white">{t.nav.logbook}</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            <bdi className="font-medium text-slate-200">{displayName}</bdi>
            {' · '}
            <bdi dir="ltr">{user.email}</bdi>
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-950/60 px-3 py-1 text-xs text-slate-300">
              <span className="font-mono font-bold text-sky-400 tabular-nums">{upcomingBookings.length}</span>
              <span>{copy.stats.upcomingLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-950/60 px-3 py-1 text-xs text-slate-300">
              <span className="font-mono font-bold text-white tabular-nums">{bookings.length}</span>
              <span>{copy.stats.recordsLabel}</span>
            </span>
          </div>
        </div>
        <Link
          href={localHref('/book')}
          data-ui-control="button"
          data-button-variant="primary"
          className={buttonClassName('primary', 'sm', 'whitespace-nowrap shrink-0 self-start sm:self-center')}
        >
          <Plane className="w-4 h-4 -rotate-45" aria-hidden="true" />
          <span>{copy.bookNextMission}</span>
        </Link>
      </header>

      <section aria-labelledby="upcoming-missions-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="upcoming-missions-heading" className="text-lg font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{copy.upcomingHeading}</span>
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">{copy.scheduledCount.replace('{count}', String(upcomingBookings.length))}</span>
        </div>
        {loadError && (
          <div role="alert" className="p-4 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 text-sm">{copy.errors[loadError]}</div>
        )}
        {loading ? (
          <Card className="p-6 text-center text-sm text-slate-400">{copy.loadingReservations}</Card>
        ) : upcomingBookings.length === 0 ? (
          <Card className="p-6 text-center space-y-3">
            <p className="text-slate-400 text-sm">{copy.noUpcoming}</p>
            <Link
              href={localHref('/book')}
              data-ui-control="button"
              data-button-variant="outline"
              className={buttonClassName('outline', 'sm')}
            >
              {copy.bookCockpitSlot}
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {visibleUpcoming.map((booking) => renderBooking(booking, true))}
            {upcomingBookings.length > INITIAL_VISIBLE_BOOKINGS && (
              <div className="pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAllUpcoming((prev) => !prev)}>
                  {showAllUpcoming
                    ? listCopy.showFewerLabel
                    : listCopy.showAllLabel.replace('{count}', String(upcomingBookings.length))}
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      <WixMemberSubscriptionPanel language={language} compact />

      <MemberCrewClubPanel vouchersCopy={listCopy} />

      <section aria-labelledby="flight-history-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="flight-history-heading" className="text-lg font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{copy.historyHeading}</span>
          </h2>
          <Badge variant="emerald"><ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> {copy.verifiedHistoryBadge}</Badge>
        </div>
        <p className="text-xs text-slate-400">{copy.receiptNotice}</p>
        {loading ? (
          <Card className="p-6 text-center text-sm text-slate-400">{copy.loadingHistory}</Card>
        ) : historyBookings.length === 0 ? (
          <Card className="p-6 text-center text-sm text-slate-400">{copy.noHistory}</Card>
        ) : (
          <div className="space-y-3">
            {visibleHistory.map((booking) => renderBooking(booking, false))}
            {historyBookings.length > INITIAL_VISIBLE_BOOKINGS && (
              <div className="pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAllHistory((prev) => !prev)}>
                  {showAllHistory
                    ? listCopy.showFewerLabel
                    : listCopy.showAllLabel.replace('{count}', String(historyBookings.length))}
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      <Card className="p-4 text-xs text-slate-400 flex gap-3">
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{copy.guestBookingsNotice}</p>
      </Card>
    </div>
  );
}
