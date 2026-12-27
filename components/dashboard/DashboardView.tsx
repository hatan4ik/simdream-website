'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Calendar, CalendarPlus, CheckCircle2, Clock, Plane, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { Button, buttonClassName } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { useLocalizedInternalHref } from '@/components/layout/navbar/use-localized-internal-href';
import { MemberCrewClubPanel } from '@/components/crew-club/MemberCrewClubPanel';
import { WixMemberSubscriptionPanel } from '@/components/wix/WixMemberSubscriptionPanel';
import { useAuth } from '@/lib/auth/auth-context';
import { useLanguage, type Language } from '@/lib/i18n/language-context';
import { getLocalizedDateFormatter } from '@/lib/i18n/calendar-presentation';
import { useNamespaceCopy } from '@/lib/i18n/use-namespace-copy';
import { DASHBOARD_VOUCHERS_COPY_HE } from '@/lib/loyalty/dashboard-vouchers-he';
import { CALENDAR_ACTION_COPY, downloadFlightBookingIcs } from '@/lib/booking/calendar-ics';
import { israelTimeZoneLabel, israelToday } from '@/lib/scheduler/israel-clock';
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
type DashboardErrorKey = 'loadFailed' | 'emailNotConfirmed' | 'authRequired' | 'bookingDataUnavailable';

/** Keys of `t.member.dashboard.status`. */
type BookingStatusKey = 'cancelled' | 'refunded' | 'paymentPending' | 'completed' | 'confirmed';

const INITIAL_VISIBLE_BOOKINGS = 5;
export const DASHBOARD_AUTO_REFRESH_MIN_INTERVAL_MS = 10_000;

export function shouldAutoRefreshBookings(lastLoadedAtMs: number, nowMs: number, isLoading: boolean, lastAttemptAtMs = 0): boolean {
  const refMs = Math.max(lastLoadedAtMs, lastAttemptAtMs);
  return !isLoading && refMs > 0 && nowMs - refMs >= DASHBOARD_AUTO_REFRESH_MIN_INTERVAL_MS;
}

export function partitionDashboardBookings(bookings: readonly Booking[], today: string) {
  const active = bookings.filter((booking) => booking.status !== 'cancelled');
  const upcomingBookings = active
    .filter((booking) => booking.bookingDate >= today && booking.status !== 'completed')
    .sort((a, b) => `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`));
  const upcomingIds = new Set(upcomingBookings.map((booking) => booking.id));
  const historyBookings = active
    .filter((booking) => !upcomingIds.has(booking.id))
    .sort((a, b) => `${b.bookingDate}${b.startTime}`.localeCompare(`${a.bookingDate}${a.startTime}`));
  return { upcomingBookings, historyBookings, activeCount: active.length };
}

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
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<DashboardErrorKey | null>(null);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const lastLoadedAtRef = useRef(0);
  const lastAttemptAtRef = useRef(0);
  const inFlightRef = useRef(false);
  const activeAbortRef = useRef<AbortController | null>(null);

  const packageTitles = useMemo(
    () => new Map(localizedPackages.map((pkg) => [pkg.id, sanitizePackageTitle(pkg.title)])),
    [localizedPackages]
  );

  const loadUserData = useCallback(async (background = false) => {
    activeAbortRef.current?.abort();
    if (!user?.id) {
      lastLoadedAtRef.current = 0;
      lastAttemptAtRef.current = 0;
      setBookings([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const controller = new AbortController();
    activeAbortRef.current = controller;
    inFlightRef.current = true;
    lastAttemptAtRef.current = Date.now();
    if (background) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    try {
      const headers = await getWixMemberAuthHeaders();
      if (controller.signal.aborted) return;
      if (isWixBrowserClientConfigured() && !headers.Authorization) {
        if (!hasStoredWixMemberSession()) {
          const { notifyWixMemberSessionChanged } = await import('@/lib/wix/member-client');
          notifyWixMemberSessionChanged();
          setBookings([]);
          setLoadError('authRequired');
        } else {
          setBookings([]);
          setLoadError('bookingDataUnavailable');
        }
        return;
      }

      const response = await fetch('/api/my-bookings', { headers, cache: 'no-store', signal: controller.signal });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 401) await clearUnauthorizedWixSession();
        if (!background) setBookings([]);
        setLoadError(apiErrorKey(BOOKINGS_API_ERRORS, data, 'loadFailed'));
        return;
      }
      setBookings(Array.isArray(data) ? data : []);
      lastLoadedAtRef.current = Date.now();
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      if (!background) setBookings([]);
      setLoadError('loadFailed');
    } finally {
      if (activeAbortRef.current === controller) {
        inFlightRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [user?.id]);

  useEffect(() => {
    void loadUserData(false);
    return () => { activeAbortRef.current?.abort(); };
  }, [loadUserData]);

  useEffect(() => {
    if (!user?.id) return;
    const refreshIfStale = () => {
      if (document.visibilityState === 'visible' && shouldAutoRefreshBookings(lastLoadedAtRef.current, Date.now(), inFlightRef.current, lastAttemptAtRef.current)) {
        void loadUserData(lastLoadedAtRef.current > 0);
      }
    };
    window.addEventListener('focus', refreshIfStale);
    document.addEventListener('visibilitychange', refreshIfStale);
    return () => {
      window.removeEventListener('focus', refreshIfStale);
      document.removeEventListener('visibilitychange', refreshIfStale);
    };
  }, [user?.id, loadUserData]);

  const { upcomingBookings, historyBookings, activeCount } = useMemo(
    () => partitionDashboardBookings(bookings, israelToday()),
    [bookings]
  );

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
    return <Card role="status" aria-live="polite" className="p-10 text-center text-sm text-slate-400">{copy.loadingFlightDeck}</Card>;
  }

  const actionCopy = CALENDAR_ACTION_COPY[language] ?? CALENDAR_ACTION_COPY.he;

  const renderBooking = (booking: Booking, showUpcomingActions = false) => {
    const resolvedTitle = packageTitles.get(booking.packageId) ?? booking.packageTitle;
    const refundParams = new URLSearchParams({ ref: booking.bookingReference, intent: 'reschedule', date: booking.bookingDate, time: booking.startTime });
    const handleAddCalendar = () => downloadFlightBookingIcs({ date: booking.bookingDate, startTime: booking.startTime, durationMinutes: booking.durationMinutes, title: resolvedTitle, bookingReference: booking.bookingReference, language });
    return (
      <article
        key={booking.id}
        className="p-4 sm:p-5 rounded-xl border border-slate-800 bg-slate-900/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sd-card-lift"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={bookingStatusVariant(booking)}>{copy.status[bookingStatusKey(booking)]}</Badge>
            <bdi dir="ltr" className="text-xs font-mono text-sky-400 font-bold">{booking.bookingReference}</bdi>
          </div>
          <h3 className="text-base font-bold text-white">{resolvedTitle}</h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 tabular-nums">
            <span>{formatMissionDate(booking.bookingDate, language)}</span>
            <bdi dir="ltr" className="font-mono">{booking.startTime}–{booking.endTime} {israelTimeZoneLabel(booking.bookingDate)}</bdi>
            <span>{copy.durationMinutes.replace('{minutes}', String(booking.durationMinutes))}</span>
          </div>
        </div>
        {showUpcomingActions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAddCalendar}
              className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{actionCopy.addToCalendar}</span>
            </button>
            <Link
              href={localHref(`/refund?${refundParams.toString()}`)}
              className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-sky-400 hover:border-sky-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors"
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
              <span className="font-mono font-bold text-white tabular-nums">{activeCount}</span>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="upcoming-missions-heading" className="text-lg font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{copy.upcomingHeading}</span>
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 tabular-nums">{copy.scheduledCount.replace('{count}', String(upcomingBookings.length))}</span>
            <button
              type="button"
              onClick={() => void loadUserData(true)}
              disabled={loading || refreshing}
              aria-busy={refreshing}
              className="inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:text-sky-400 hover:border-sky-500/40 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{listCopy.refreshBookingsLabel}</span>
            </button>
          </div>
        </div>
        {loadError && (
          <ErrorAlert icon={false} className="p-4">
            {copy.errors[loadError]}
          </ErrorAlert>
        )}
        {loading ? (
          <Card role="status" aria-live="polite" className="p-6 text-center text-sm text-slate-400">{copy.loadingReservations}</Card>
        ) : !loadError && upcomingBookings.length === 0 ? (
          <Card className="p-6 text-center space-y-3">
            <p className="text-slate-400 text-sm">{copy.noUpcoming}</p>
            <Link href={localHref('/book')} data-ui-control="button" data-button-variant="outline" className={buttonClassName('outline', 'sm')}>
              {copy.bookCockpitSlot}
            </Link>
          </Card>
        ) : upcomingBookings.length > 0 ? (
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
        ) : null}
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
          <Card role="status" aria-live="polite" className="p-6 text-center text-sm text-slate-400">{copy.loadingHistory}</Card>
        ) : !loadError && historyBookings.length === 0 ? (
          <Card className="p-6 text-center text-sm text-slate-400">{copy.noHistory}</Card>
        ) : historyBookings.length > 0 ? (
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
        ) : null}
      </section>

      <Card className="p-4 text-xs text-slate-400 flex gap-3">
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{copy.guestBookingsNotice}</p>
      </Card>
    </div>
  );
}
